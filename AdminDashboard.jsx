// src/components/AdminDashboard.jsx
import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { PLANS } from './PaymentSubmission'
import { FREE_SCANS } from '../hooks/useAuth'

export default function AdminDashboard() {
  const [pending, setPending] = useState([])
  const [active, setActive] = useState([])
  const [soon, setSoon] = useState([])
  const [expired, setExpired] = useState([])
  const [allUsers, setAllUsers] = useState([])
  const [images, setImages] = useState({})
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)

    const { data: pend } = await supabase
      .from('payment_submissions')
      .select('id, plan_id, amount, momo_operator, momo_reference, proof_image_path, submitted_at, user_id, profiles(first_name, last_name, phone, email)')
      .eq('status', 'pending')
      .order('submitted_at', { ascending: true })
    setPending(pend || [])

    const urls = {}
    for (const p of pend || []) {
      if (p.proof_image_path) {
        const { data } = await supabase.storage.from('payment-proofs').createSignedUrl(p.proof_image_path, 3600)
        if (data) urls[p.id] = data.signedUrl
      }
    }
    setImages(urls)

    const { data: subs } = await supabase
      .from('subscriptions')
      .select('user_id, expires_at, profiles(first_name, last_name, phone, email)')
      .order('expires_at', { ascending: true })

    const now = Date.now(), FIVE = 5 * 86400000
    const seen = new Set()
    const act = [], sn = [], ex = []
    for (const s of subs || []) {
      if (seen.has(s.user_id)) continue
      seen.add(s.user_id)
      const msLeft = new Date(s.expires_at).getTime() - now
      if (msLeft <= 0) ex.push(s)
      else if (msLeft <= FIVE) sn.push(s)
      else act.push(s)
    }
    setActive(act); setSoon(sn); setExpired(ex)

    const { data: users } = await supabase
      .from('profiles').select('*').eq('is_admin', false).order('created_at', { ascending: false })
    setAllUsers(users || [])

    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  async function act(id, action) {
    setBusyId(id)
    const { error } = await supabase.rpc(action === 'validate' ? 'validate_payment' : 'reject_payment', {
      submission_id: id,
    })
    setBusyId(null)
    if (error) { alert('Erreur : ' + error.message); return }
    load()
  }

  async function deleteUser(userId) {
    if (!confirm('Supprimer définitivement ce compte ? Action irréversible.')) return
    const { data, error } = await supabase.functions.invoke('delete-user', { body: { userId } })
    if (error || data?.error) { alert('Erreur : ' + (data?.error || error.message)); return }
    load()
  }

  if (loading) return <p className="text-sm text-gray-500 p-4">Chargement…</p>

  const name = p => `${p?.first_name || ''} ${p?.last_name || ''}`.trim() || '—'
  const UserRow = ({ s }) => (
    <div className="border rounded-xl p-3 mb-2 bg-white">
      <b>{name(s.profiles)}</b>
      <p className="text-xs text-gray-500">{s.profiles?.phone || '—'} · {s.profiles?.email || '—'}</p>
      <p className="text-xs text-gray-500">Expire le {new Date(s.expires_at).toLocaleDateString('fr-FR')}</p>
    </div>
  )

  return (
    <div className="p-4 space-y-7 max-w-2xl mx-auto">
      <section>
        <h2 className="text-lg font-semibold mb-3">Demandes d'abonnement ({pending.length})</h2>
        {pending.length === 0 && <p className="text-sm text-gray-500">Aucune demande en attente.</p>}
        {pending.map(p => {
          const plan = PLANS.find(pl => pl.id === p.plan_id)
          return (
            <div key={p.id} className="border rounded-xl p-4 bg-white space-y-2 mb-3">
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-medium">{name(p.profiles)}</p>
                  <p className="text-xs text-gray-500">{p.profiles?.phone} · {p.profiles?.email}</p>
                  <p className="text-xs text-gray-500">{p.momo_operator} · {p.amount} FCFA{plan ? ` / ${plan.label}` : ''}{p.momo_reference ? ` · réf ${p.momo_reference}` : ''}</p>
                </div>
                <span className="text-xs text-gray-400">{new Date(p.submitted_at).toLocaleString('fr-FR')}</span>
              </div>
              {images[p.id] && <img src={images[p.id]} className="w-full rounded-lg border" alt="Capture de preuve" />}
              <div className="flex gap-2 pt-1">
                <button disabled={busyId === p.id} onClick={() => act(p.id, 'validate')}
                  className="flex-1 bg-green-700 text-white rounded-lg py-2 text-sm font-medium disabled:opacity-50">
                  ✓ Activer{plan ? ` (${plan.label})` : ''}
                </button>
                <button disabled={busyId === p.id} onClick={() => act(p.id, 'reject')}
                  className="flex-1 border rounded-lg py-2 text-sm font-medium text-red-600 disabled:opacity-50">
                  Rejeter
                </button>
              </div>
            </div>
          )
        })}
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-3">Abonnements actifs ({active.length})</h2>
        {active.length === 0 && <p className="text-sm text-gray-500">Aucun.</p>}
        {active.map(s => <UserRow key={s.user_id} s={s} />)}
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-3">Presque expirés — ≤5 jours ({soon.length})</h2>
        {soon.length === 0 && <p className="text-sm text-gray-500">Aucun.</p>}
        {soon.map(s => <UserRow key={s.user_id} s={s} />)}
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-3">Expirés ({expired.length})</h2>
        {expired.length === 0 && <p className="text-sm text-gray-500">Aucun.</p>}
        {expired.map(s => <UserRow key={s.user_id} s={s} />)}
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-3">Tous les comptes ({allUsers.length})</h2>
        {allUsers.map(u => (
          <div key={u.id} className="border rounded-xl p-3 mb-2 bg-white flex justify-between items-start">
            <div>
              <b>{name(u)}</b>
              <p className="text-xs text-gray-500">{u.phone || '—'} · {u.email || '—'}</p>
              <p className="text-xs text-gray-500">
                {`${Math.min(u.scans_used, FREE_SCANS + u.bonus_scans)}/${FREE_SCANS + u.bonus_scans} analyses gratuites utilisées`}
              </p>
            </div>
            <button onClick={() => deleteUser(u.id)}
              className="text-sm rounded-lg px-3 py-1.5 border text-red-600 border-red-300">
              Supprimer
            </button>
          </div>
        ))}
      </section>
    </div>
  )
}
