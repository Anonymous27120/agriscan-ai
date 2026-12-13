// src/components/SubscriptionGate.jsx
import { useState } from 'react'
import { useAuth, FREE_SCANS } from '../hooks/useAuth'
import PaymentSubmission from './PaymentSubmission'

function AuthForm() {
  const { signIn, signUp } = useAuth()
  const [mode, setMode] = useState('signin')
  const [form, setForm] = useState({ email: '', password: '', lastName: '', firstName: '', phone: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true); setError('')
    const refId = (location.hash.match(/ref=([a-f0-9-]+)/i) || [])[1] || null
    const { error: err } = mode === 'signin'
      ? await signIn(form.email, form.password)
      : await signUp(form.email, form.password, form.firstName, form.lastName, form.phone, refId)
    setLoading(false)
    if (err) setError(err.message)
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-sm mx-auto space-y-3 p-6">
      <h2 className="text-xl font-semibold text-center">
        {mode === 'signin' ? 'Connexion' : 'Créer un compte'}
      </h2>

      {mode === 'signup' && (
        <>
          <input placeholder="Nom" required value={form.lastName}
            onChange={e => setForm({ ...form, lastName: e.target.value })}
            className="w-full border rounded-lg px-3 py-2" />
          <input placeholder="Prénom" required value={form.firstName}
            onChange={e => setForm({ ...form, firstName: e.target.value })}
            className="w-full border rounded-lg px-3 py-2" />
          <input placeholder="Numéro de téléphone" required value={form.phone}
            onChange={e => setForm({ ...form, phone: e.target.value })}
            className="w-full border rounded-lg px-3 py-2" />
          <input type="email" placeholder="Adresse email" required value={form.email}
            onChange={e => setForm({ ...form, email: e.target.value })}
            className="w-full border rounded-lg px-3 py-2" />
          <input type="password" placeholder="Créez un mot de passe" required value={form.password}
            onChange={e => setForm({ ...form, password: e.target.value })}
            className="w-full border rounded-lg px-3 py-2" />
        </>
      )}
      {mode === 'signin' && (
        <>
          <input type="email" placeholder="Adresse email" required value={form.email}
            onChange={e => setForm({ ...form, email: e.target.value })}
            className="w-full border rounded-lg px-3 py-2" />
          <input type="password" placeholder="Mot de passe" required value={form.password}
            onChange={e => setForm({ ...form, password: e.target.value })}
            className="w-full border rounded-lg px-3 py-2" />
        </>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button disabled={loading} className="w-full bg-green-700 text-white rounded-lg py-2.5 font-medium disabled:opacity-50">
        {loading ? '...' : mode === 'signin' ? 'Valider' : "S'inscrire"}
      </button>

      <button type="button" onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
        className="w-full text-sm text-gray-500 underline">
        {mode === 'signin' ? "Pas de compte ? S'inscrire" : 'Déjà un compte ? Se connecter'}
      </button>
      <p className="text-xs text-center text-gray-400">{FREE_SCANS} analyses gratuites à la création du compte.</p>
    </form>
  )
}

export default function SubscriptionGate({ children }) {
  const { user, profile, subscription, loading, signOut, refreshSubscription } = useAuth()
  const [forceRenew, setForceRenew] = useState(false)

  if (loading) return <p className="text-center p-10 text-sm text-gray-500">Chargement…</p>
  if (!user) return <AuthForm />

  const freeLeft = subscription?.freeLeft ?? 0
  const showReminder = subscription?.active && !subscription?.hasActivePaid && !forceRenew

  if (!subscription?.active || forceRenew) {
    return (
      <div className="max-w-md mx-auto p-6 space-y-4">
        <div className="flex justify-between items-center">
          <p className="text-sm text-gray-500">Connecté</p>
          <button onClick={signOut} className="text-sm text-gray-500 underline">Déconnexion</button>
        </div>
        {forceRenew && (
          <button onClick={() => setForceRenew(false)} className="text-sm underline text-gray-500">
            ← Retour à l'application
          </button>
        )}
        <PaymentSubmission
          userId={user.id}
          firstName={profile?.first_name}
          lastName={profile?.last_name}
          phone={profile?.phone}
          freeLeft={freeLeft}
          hasActivePaid={subscription?.hasActivePaid}
          expiresAt={subscription?.expiresAt}
          onSubmitted={refreshSubscription}
        />
      </div>
    )
  }

  return (
    <>
      {showReminder && (
        <div className="max-w-md mx-auto px-4 pt-4">
          {freeLeft <= 2 && (
            <p className="text-center text-sm text-amber-700 mb-2">
              ⏰ Il vous reste {freeLeft} analyse{freeLeft > 1 ? 's' : ''} gratuite{freeLeft > 1 ? 's' : ''}
            </p>
          )}
          <button onClick={() => setForceRenew(true)}
            className="w-full py-4 rounded-xl text-white font-bold text-base bg-gradient-to-br from-amber-400 to-amber-600 shadow-lg animate-pulse">
            ⭐ Obtenir la version Pro
          </button>
        </div>
      )}
      {children}
    </>
  )
}
