// src/components/PaymentSubmission.jsx
import { useState } from 'react'
import { supabase } from '../supabase-client'

const MOMO_NUMBER = '+237 6 80 63 73 79'
const MOMO_NAME = 'MARIE CHANTAL NGOALE EDJONGO'
const MOMO_NUMBER_RAW = '237680637379'
export const PLANS = [
  { id: 'semaine', label: 'semaine', price: 400 },
  { id: 'mois', label: 'mois', price: 1500 },
  { id: 'trimestre', label: '3 mois', price: 4000 },
  { id: 'an', label: 'an', price: 15000 },
]

export default function PaymentSubmission({ userId, firstName, lastName, phone, freeLeft, hasActivePaid, expiresAt, onSubmitted }) {
  const [planId, setPlanId] = useState('mois')
  const [planConfirmed, setPlanConfirmed] = useState(false)
  const [operator, setOperator] = useState('MTN')
  const [reference, setReference] = useState('')
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const plan = PLANS.find(p => p.id === planId)
  const displayName = `${firstName || ''} ${lastName || ''}`.trim()
  const inviteLink = location.href.split('#')[0] + '#ref=' + userId

  let headline
  if (hasActivePaid) headline = `Actif jusqu'au ${new Date(expiresAt).toLocaleDateString('fr-FR')}`
  else if (freeLeft > 0) headline = `${freeLeft} analyse${freeLeft > 1 ? 's' : ''} gratuite${freeLeft > 1 ? 's' : ''} restante${freeLeft > 1 ? 's' : ''}`
  else headline = 'Vous avez utilisé vos analyses gratuites'

  function handleFile(e) {
    const f = e.target.files[0]
    if (!f) return
    setFile(f)
    setPreview(URL.createObjectURL(f))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!file) { setError("Ajoute la capture d'écran du SMS de confirmation."); return }
    setSending(true); setError('')

    const path = `${userId}/${Date.now()}_${file.name}`
    const { error: upErr } = await supabase.storage.from('payment-proofs').upload(path, file)
    if (upErr) { setSending(false); setError("Échec de l'envoi de l'image, réessaie."); return }

    const { error: insErr } = await supabase.from('payment_submissions').insert({
      user_id: userId,
      plan_id: planId,
      amount: plan.price,
      momo_operator: operator,
      momo_reference: reference || null,
      proof_image_path: path,
    })
    setSending(false)
    if (insErr) { setError("Échec de l'envoi, réessaie."); return }
    setDone(true)
    onSubmitted?.()
  }

  const waAdminText = encodeURIComponent(
    `Nouvelle demande d'abonnement AgriScan AI de ${displayName} (${phone || ''}) — formule ${plan.label}. Merci de vérifier la capture envoyée sur la plateforme.`
  )
  const waInviteText = encodeURIComponent(
    `J'utilise AgriScan AI pour diagnostiquer les maladies de mes plantes, essaie aussi : ${inviteLink}`
  )

  const inviteCard = (
    <div className="rounded-xl border border-green-700 bg-gradient-to-br from-green-50 to-green-100 p-5 mt-7">
      <p className="font-bold text-base mb-1">🎁 Parrainez un ami</p>
      <p className="text-sm text-gray-600 mb-3">Recevez 3 analyses gratuites dès qu'il s'abonne à son tour.</p>
      <a href={`https://wa.me/?text=${waInviteText}`} target="_blank" rel="noopener"
        className="block text-center bg-green-700 text-white font-medium rounded-lg py-3">
        📣 Inviter un ami
      </a>
    </div>
  )

  if (done) {
    return (
      <div className="space-y-3">
        <div className="p-5 rounded-xl bg-green-50 border border-green-200 text-green-800 text-sm">
          Preuve envoyée ✅ Ton abonnement sera activé dès validation par l'administrateur.
        </div>
        <p className="text-sm text-gray-500">Tu peux aussi prévenir l'administrateur directement :</p>
        <div className="flex gap-2">
          <a href={`https://wa.me/${MOMO_NUMBER_RAW}?text=${waAdminText}`} target="_blank" rel="noopener"
            className="flex-1 text-center border rounded-lg py-2 text-sm">WhatsApp</a>
          <a href={`sms:+${MOMO_NUMBER_RAW}?body=${waAdminText}`}
            className="flex-1 text-center border rounded-lg py-2 text-sm">SMS</a>
        </div>
        {inviteCard}
      </div>
    )
  }

  return (
    <div className="max-w-md">
      <div className="text-center mb-2">
        <h3 className="font-semibold text-lg">Passez à la version Pro</h3>
        <p className="text-sm text-gray-500">{headline}</p>
      </div>

      {!planConfirmed ? (
        <>
          <div className="grid grid-cols-2 gap-2 my-4">
            {PLANS.map(pl => (
              <div key={pl.id} onClick={() => setPlanId(pl.id)}
                className={`relative border-2 rounded-xl py-5 text-center cursor-pointer ${planId === pl.id ? 'border-green-700 bg-green-50' : 'border-gray-200 bg-white'}`}>
                {pl.id === 'mois' && (
                  <span className="absolute -top-2 left-1/2 -translate-x-1/2 bg-amber-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">Populaire</span>
                )}
                <div className="font-bold text-xl text-green-800">{pl.price}</div>
                <div className="text-xs text-gray-500">FCFA / {pl.label}</div>
              </div>
            ))}
          </div>

          <div className="bg-white border rounded-xl p-4 mb-4">
            <p className="font-bold mb-2">✨ Avec la version Pro</p>
            <ul className="text-sm list-disc pl-5 space-y-1">
              <li>Analyses illimitées</li>
              <li>IA capable de reconnaître toute plante, maladie ou ravageur</li>
              <li>Historique complet de vos scans</li>
              <li>Support administrateur prioritaire via WhatsApp</li>
            </ul>
          </div>

          <button onClick={() => setPlanConfirmed(true)}
            className="w-full py-4 rounded-xl bg-green-700 text-white font-bold text-base">
            Continuer avec {plan.label} — {plan.price} FCFA
          </button>
          {inviteCard}
        </>
      ) : (
        <>
          <div className="flex justify-between items-center bg-white border rounded-xl p-4 mb-4">
            <div>
              <p className="font-bold">Bouquet {plan.label}</p>
              <p className="text-sm text-gray-500">{plan.price} FCFA</p>
            </div>
            <button onClick={() => setPlanConfirmed(false)} className="text-sm border rounded-lg px-3 py-1.5">Changer</button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 bg-white border rounded-xl p-4">
            <div className="text-sm bg-amber-50 border border-amber-200 rounded-lg p-3">
              Transfère <b>{plan.price} FCFA</b> via Mobile Money au <b>{MOMO_NUMBER}</b><br />
              Nom affiché lors du transfert : <b>{MOMO_NAME}</b>
            </div>
            <div>
              <label className="text-sm font-medium block mb-1">Opérateur</label>
              <select value={operator} onChange={e => setOperator(e.target.value)} className="w-full border rounded-lg px-3 py-2">
                <option value="MTN">MTN MoMo</option>
                <option value="ORANGE">Orange Money</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium block mb-1">Référence de transaction (optionnel)</label>
              <input value={reference} onChange={e => setReference(e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="text-sm font-medium block mb-1">Capture d'écran du SMS de confirmation *</label>
              <input type="file" accept="image/*" onChange={handleFile} className="w-full" />
              {preview && <img src={preview} className="mt-2 max-h-48 rounded-lg border" alt="Preuve de paiement" />}
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button disabled={sending} type="submit" className="w-full bg-green-700 text-white rounded-lg py-3 font-bold disabled:opacity-50">
              {sending ? 'Envoi...' : 'Soumettre la preuve de paiement'}
            </button>
          </form>
          {inviteCard}
        </>
      )}
    </div>
  )
}
