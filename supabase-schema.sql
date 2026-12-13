-- ============================================================
-- AgriScan AI — schéma SaaS complet (prénom/nom, 5 analyses gratuites,
-- 4 formules, parrainage, suppression de compte)
-- À exécuter dans Supabase > SQL Editor, dans l'ordre
-- ============================================================

-- 1. PROFILS
create table public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  first_name text,
  last_name text,
  phone text,
  email text,
  scans_used integer not null default 0,
  bonus_scans integer not null default 0,
  referred_by uuid references auth.users(id),
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into public.profiles (id, first_name, last_name, phone, email, referred_by)
  values (
    new.id,
    new.raw_user_meta_data->>'first_name',
    new.raw_user_meta_data->>'last_name',
    new.raw_user_meta_data->>'phone',
    new.email,
    nullif(new.raw_user_meta_data->>'referred_by','')::uuid
  );
  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. ABONNEMENTS (créés uniquement après paiement validé)
create table public.subscriptions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  status text not null default 'active' check (status in ('active','expired')),
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index on public.subscriptions (user_id, expires_at desc);

-- 3. DEMANDES DE VALIDATION DE PAIEMENT MOMO
create table public.payment_submissions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  plan_id text not null default 'mois' check (plan_id in ('semaine','mois','trimestre','an')),
  amount numeric,
  momo_operator text,
  momo_reference text,
  proof_image_path text,
  status text not null default 'pending' check (status in ('pending','validated','rejected')),
  submitted_at timestamptz not null default now(),
  validated_at timestamptz,
  validated_by uuid references auth.users(id)
);
create index on public.payment_submissions (status, submitted_at);

-- ============================================================
-- SÉCURITÉ (Row Level Security)
-- ============================================================
alter table public.profiles enable row level security;
alter table public.subscriptions enable row level security;
alter table public.payment_submissions enable row level security;

create or replace function public.is_admin()
returns boolean language sql security definer stable as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

create policy "voir son propre profil" on public.profiles
  for select using (auth.uid() = id or public.is_admin());
create policy "modifier son propre profil" on public.profiles
  for update using (auth.uid() = id);

create policy "voir son abonnement" on public.subscriptions
  for select using (auth.uid() = user_id or public.is_admin());
create policy "admin gere les abonnements" on public.subscriptions
  for all using (public.is_admin());

create policy "soumettre sa preuve" on public.payment_submissions
  for insert with check (auth.uid() = user_id);
create policy "voir ses propres preuves" on public.payment_submissions
  for select using (auth.uid() = user_id or public.is_admin());
create policy "admin gere les preuves" on public.payment_submissions
  for update using (public.is_admin());

-- ============================================================
-- STORAGE : bucket privé pour les captures d'écran de preuve
-- ============================================================
insert into storage.buckets (id, name, public)
  values ('payment-proofs', 'payment-proofs', false)
  on conflict (id) do nothing;

create policy "upload sa propre preuve (storage)" on storage.objects
  for insert with check (
    bucket_id = 'payment-proofs' and (storage.foldername(name))[1] = auth.uid()::text
  );
create policy "voir sa preuve ou admin (storage)" on storage.objects
  for select using (
    bucket_id = 'payment-proofs'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

-- ============================================================
-- FONCTION : valider un paiement -> active l'abonnement, verse le bonus de parrainage
-- ============================================================
create or replace function public.validate_payment(submission_id uuid)
returns void language plpgsql security definer as $$
declare
  target_user uuid;
  chosen_plan text;
  plan_days int;
  referrer uuid;
begin
  if not public.is_admin() then
    raise exception 'Seul un administrateur peut valider un paiement';
  end if;

  select user_id, plan_id into target_user, chosen_plan
  from public.payment_submissions
  where id = submission_id and status = 'pending';

  if target_user is null then
    raise exception 'Demande introuvable ou déjà traitée';
  end if;

  plan_days := case chosen_plan
    when 'semaine' then 7
    when 'trimestre' then 90
    when 'an' then 365
    else 30
  end;

  update public.payment_submissions
    set status = 'validated', validated_at = now(), validated_by = auth.uid()
    where id = submission_id;

  insert into public.subscriptions (user_id, status, started_at, expires_at)
    values (target_user, 'active', now(), now() + (plan_days || ' days')::interval);

  select referred_by into referrer from public.profiles where id = target_user;
  if referrer is not null then
    update public.profiles set bonus_scans = bonus_scans + 3 where id = referrer;
  end if;
end;
$$;

create or replace function public.reject_payment(submission_id uuid)
returns void language plpgsql security definer as $$
begin
  if not public.is_admin() then
    raise exception 'Seul un administrateur peut rejeter un paiement';
  end if;
  update public.payment_submissions set status = 'rejected'
    where id = submission_id and status = 'pending';
end;
$$;

-- ============================================================
-- Pour te rendre admin après ta première inscription (remplace l'email) :
-- update public.profiles set is_admin = true
--   where id = (select id from auth.users where email = 'ton.email@exemple.com');
-- ============================================================
