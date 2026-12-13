# AgriScan AI — version finale à héberger

État à jour du projet (React/Vite + Supabase), aligné sur les dernières
améliorations testées dans l'Artefact de démo.

## Fichiers et où ils vont dans ton projet Vite

```
supabase-schema.sql           → à coller dans Supabase SQL Editor (pas dans le projet)
supabase-function-diagnose.ts → supabase/functions/diagnose/index.ts
supabase-client.js            → src/lib/supabase.js
diagnose-client.js            → src/lib/diagnose.js
useAuth.js                    → src/hooks/useAuth.js
PaymentSubmission.jsx         → src/components/PaymentSubmission.jsx
AdminDashboard.jsx            → src/components/AdminDashboard.jsx
SubscriptionGate.jsx          → src/components/SubscriptionGate.jsx
AgriScanApp.jsx               → src/components/AgriScanApp.jsx
App.jsx                       → src/App.jsx
```

## 1. Créer le projet Supabase
1. Compte gratuit sur supabase.com → "New project".
2. **SQL Editor** → colle tout `supabase-schema.sql` → Run.
   (crée les tables, la sécurité RLS, et le bucket Storage `payment-proofs`)
3. **Project Settings → API** → note l'URL du projet et la clé `anon public`.

## 2. Scaffolder le frontend
```bash
npm create vite@latest agriscan-saas -- --template react
cd agriscan-saas
npm install @supabase/supabase-js
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p
```
Dans `tailwind.config.js`, remplace `content: []` par :
```js
content: ["./index.html", "./src/**/*.{js,jsx}"],
```
Dans `src/index.css`, remplace tout le contenu par :
```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```
(sans Tailwind configuré, les composants fonctionnent mais s'affichent sans style)

`.env` à la racine :
```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=xxxx
```
Place les fichiers ci-dessus aux emplacements indiqués dans le tableau.

## 3. Déployer les fonctions serveur
```bash
supabase login
supabase link --project-ref ton-projet-ref
supabase functions deploy diagnose
supabase secrets set ANTHROPIC_API_KEY=sk-ant-...   # console.anthropic.com
supabase functions deploy delete-user
```
`delete-user` (supabase-function-delete-user.ts → supabase/functions/delete-user/index.ts)
utilise la clé `service_role`, déjà fournie automatiquement par Supabase à
chaque Edge Function — tu n'as rien à configurer de plus pour elle.

## 4. Te rendre admin
Inscris-toi une première fois sur l'app, puis dans Supabase SQL Editor :
```sql
update public.profiles set is_admin = true
  where id = (select id from auth.users where email = 'ton.email@exemple.com');
```

## 5. Lancer en local puis déployer
```bash
npm run dev     # test local
npm run build   # production
```
Dépose `dist/` sur Netlify ou Vercel, avec `VITE_SUPABASE_URL` et
`VITE_SUPABASE_ANON_KEY` dans les variables d'environnement
(la clé Anthropic reste uniquement dans les secrets Supabase).

## Ce qui est dedans
- Inscription (nom, prénom, téléphone, email, mot de passe) / connexion
- **5 analyses gratuites** par compte, puis paywall
- **4 formules** : 400 FCFA/semaine, 1500/mois, 4000/3 mois, 15000/an
- Paiement MoMo (numéro **+237 6 80 63 73 79**, nom **MARIE CHANTAL NGOALE EDJONGO**),
  preuve en capture d'écran stockée dans Supabase Storage
- Espace admin : demandes, actifs, presque expirés, expirés — nom/téléphone/email
- Scanner IA : reconnaît toute plante/maladie/ravageur (pas limité aux 19 de la
  bibliothèque), feuille/tige/fruit, diagnostic détaillé avec plusieurs solutions —
  fonctionne pour n'importe quel visiteur, aucun compte Claude requis
- Historique de scans cliquable pour revoir un diagnostic complet
- Parrainage : lien personnel, 3 analyses offertes au parrain quand son ami s'abonne
- Suppression de compte depuis l'espace admin (vraie suppression, via fonction serveur sécurisée)
- Page de paiement en 2 étapes (choix de la formule puis paiement) et bouton Pro mis en avant
