// supabase/functions/delete-user/index.ts
// Déploiement : supabase functions deploy delete-user
// Utilise la clé service_role (SUPABASE_SERVICE_ROLE_KEY), déjà fournie
// automatiquement par Supabase dans les Edge Functions — ne la mets JAMAIS
// côté frontend.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

Deno.serve(async (req) => {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type' }
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  try {
    const authHeader = req.headers.get('Authorization') ?? ''
    const asUser = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: { user } } = await asUser.auth.getUser()
    if (!user) return new Response(JSON.stringify({ error: 'Non authentifié' }), { status: 401, headers: cors })

    const { data: profile } = await asUser.from('profiles').select('is_admin').eq('id', user.id).single()
    if (!profile?.is_admin) return new Response(JSON.stringify({ error: 'Non autorisé' }), { status: 403, headers: cors })

    const { userId } = await req.json()
    if (!userId) return new Response(JSON.stringify({ error: 'userId manquant' }), { status: 400, headers: cors })

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const { error } = await admin.auth.admin.deleteUser(userId)
    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: cors })

    return new Response(JSON.stringify({ ok: true }), { headers: { ...cors, 'content-type': 'application/json' } })
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: cors })
  }
})
