// src/components/AgriScanApp.jsx
import { useState } from 'react'
import { diagnoseLeaf } from './diagnose-client'

export const DISEASES = [
  {id:'mildiou',name:'Mildiou',crop:'Tomate',emoji:'🍅',symptoms:['Taches brun-vert huileuses','Duvet blanc sous la feuille'],treatments:['Retirer les feuilles atteintes','Bouillie bordelaise préventive']},
  {id:'alternariose',name:'Alternariose',crop:'Tomate',emoji:'🍅',symptoms:['Taches brunes concentriques','Jaunissement des feuilles basses'],treatments:['Rotation des cultures','Fongicide à base de cuivre']},
  {id:'fletrissement',name:'Flétrissement bactérien',crop:'Tomate',emoji:'🍅',symptoms:['Flétrissement soudain','Tige brune à la coupe'],treatments:['Arracher les plants atteints','Éviter de replanter au même endroit']},
  {id:'oidium',name:'Oïdium',crop:'Tomate',emoji:'🍅',symptoms:['Poudre blanche sur les feuilles','Feuilles qui jaunissent et se dessèchent'],treatments:['Soufre mouillable en traitement','Aérer et espacer les plants']},
  {id:'tylcv',name:'Virus des feuilles en cuillère (TYLCV)',crop:'Tomate',emoji:'🍅',symptoms:['Feuilles jaunissantes enroulées en cuillère','Plants rabougris, faible production'],treatments:['Variétés résistantes','Lutter contre les mouches blanches vectrices']},
  {id:'rouille',name:'Rouille du maïs',crop:'Maïs',emoji:'🌽',symptoms:['Pustules orangées','Jaunissement progressif'],treatments:['Variétés résistantes','Rotation des cultures']},
  {id:'charbon',name:'Charbon du maïs',crop:'Maïs',emoji:'🌽',symptoms:['Galles grisâtres sur épis/tiges','Galles qui noircissent'],treatments:['Couper et brûler les galles','Éviter excès d\u2019azote']},
  {id:'striure',name:'Striure du maïs',crop:'Maïs',emoji:'🌽',symptoms:['Stries jaune-pâle le long des nervures','Plants rabougris'],treatments:['Variétés résistantes','Lutter contre les cicadelles']},
  {id:'helminthosporiose',name:'Helminthosporiose',crop:'Maïs',emoji:'🌽',symptoms:['Taches elliptiques gris-brun allongées','Taches qui se rejoignent sur la feuille'],treatments:['Variétés résistantes','Rotation avec une culture non céréalière']},
  {id:'pourriture_tige',name:'Pourriture des tiges',crop:'Maïs',emoji:'🌽',symptoms:['Tiges molles qui noircissent à la base','Plants qui versent'],treatments:['Améliorer le drainage du sol','Éviter les semis trop denses']},
  {id:'taches',name:'Cercosporiose',crop:'Manioc',emoji:'🌿',symptoms:['Taches brunes à halo jaune','Chute des vieilles feuilles'],treatments:['Éliminer feuilles tombées','Extrait de neem en pulvérisation']},
  {id:'mosaique',name:'Mosaïque africaine',crop:'Manioc',emoji:'🌿',symptoms:['Mosaïque jaune-vert','Feuilles déformées'],treatments:['Boutures saines certifiées','Lutter contre la mouche blanche']},
  {id:'bacteriose',name:'Bactériose (CBB)',crop:'Manioc',emoji:'🌿',symptoms:['Taches anguleuses imbibées d\u2019eau','Exsudat gommeux sur tige'],treatments:['Boutures saines uniquement','Désinfecter les outils de taille']},
  {id:'anthracnose',name:'Anthracnose du manioc',crop:'Manioc',emoji:'🌿',symptoms:['Chancres sur les tiges','Dessèchement des jeunes pousses'],treatments:['Tailler et détruire les parties atteintes','Utiliser des boutures saines']},
  {id:'cbsd',name:'Striure brune du manioc (CBSD)',crop:'Manioc',emoji:'🌿',symptoms:['Stries brunes sur les feuilles','Nécrose brune dans les racines'],treatments:['Boutures certifiées indemnes','Lutter contre la mouche blanche vectrice']},
  {id:'pourriture',name:'Pourriture brune des cabosses',crop:'Cacao',emoji:'🌰',symptoms:['Taches brunes sur la cabosse','Moisissure blanche, fèves noircies'],treatments:['Récolte régulière des cabosses mûres','Élagage pour aérer la cacaoyère']},
  {id:'mirides',name:'Dégâts de mirides',crop:'Cacao',emoji:'🌰',symptoms:['Taches noires nécrotiques','Écoulement de gomme aux piqûres'],treatments:['Traitement insecticide ciblé','Ombrage équilibré de la cacaoyère']},
  {id:'chancre',name:'Chancre du cacaoyer',crop:'Cacao',emoji:'🌰',symptoms:['Lésions brun-rougâtre suintantes sur le tronc','Écorce qui se fendille'],treatments:['Gratter et traiter au fongicide cuprique','Améliorer le drainage de la parcelle']},
  {id:'swollen_shoot',name:'Swollen shoot (CSSV)',crop:'Cacao',emoji:'🌰',symptoms:['Gonflement des tiges et racines','Nervures jaunes en chevrons sur jeunes feuilles'],treatments:['Arracher et détruire immédiatement les arbres atteints','Replanter des variétés tolérantes']},
]

const PRESET_IDS = ['mildiou','rouille','taches','mosaique','pourriture','swollen_shoot']

export default function AgriScanApp({ freeLeft, onScanUsed }) {
  const [tab, setTab] = useState('scan')
  const [sel, setSel] = useState(null)
  const [scanning, setScanning] = useState(false)
  const [result, setResult] = useState(null)
  const [aiError, setAiError] = useState('')
  const [log, setLog] = useState(() => { try { return JSON.parse(localStorage.getItem('as_scanlog')||'[]') } catch { return [] } })
  const [query, setQuery] = useState('')
  const [showPresets, setShowPresets] = useState(false)

  function logResult(r) {
    const nl = [{ ...r, date: Date.now() }, ...log].slice(0, 20)
    setLog(nl)
    try { localStorage.setItem('as_scanlog', JSON.stringify(nl)) } catch {}
  }

  function handleFile(e) {
    const file = e.target.files[0]
    if (!file) return
    setSel({ type: 'upload', file, previewUrl: URL.createObjectURL(file) })
  }

  async function scan() {
    if (!sel || scanning) return
    setScanning(true); setAiError(''); setResult(null)

    if (sel.type === 'preset') {
      await new Promise(r => setTimeout(r, 1200))
      const d = DISEASES.find(x => x.id === sel.id)
      const conf = Math.floor(85 + Math.random() * 12)
      const r = { kind: 'disease', name: d.name, crop: d.crop, emoji: d.emoji, conf, symptoms: d.symptoms, causes: [], treatments: d.treatments }
      setResult(r); logResult(r)
      setScanning(false); setTab('diag')
      return
    }

    try {
      const data = await diagnoseLeaf(sel.file) // appelle ton backend (aucun compte Claude requis)
      onScanUsed?.()
      if (!data.isPlant) {
        setResult({ kind: 'notplant', note: data.description })
      } else if (data.status === 'sain') {
        setResult({ kind: 'healthy', conf: data.confidence, note: data.description, plant: data.plant })
      } else if (data.status === 'indetermine' || !data.disease) {
        setResult({ kind: 'unknown', conf: data.confidence, note: data.description })
      } else {
        const r = { kind: 'disease', name: data.disease, crop: data.plant, part: data.part, conf: data.confidence, note: data.description, symptoms: data.symptoms || [], causes: data.causes || [], treatments: data.treatments || [] }
        setResult(r); logResult(r)
      }
    } catch (err) {
      setAiError('Analyse indisponible pour le moment. Réessaie dans un instant.')
    }
    setScanning(false); setTab('diag')
  }

  return (
    <div className="max-w-xl mx-auto p-4 pb-16">
      {freeLeft != null && (
        <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-800">
          Il vous reste {freeLeft} analyse{freeLeft > 1 ? 's' : ''} gratuite{freeLeft > 1 ? 's' : ''}.
        </div>
      )}
      <div className="flex gap-2 overflow-x-auto mb-4">
        {[['scan','Scanner'],['diag','Diagnostic'],['lib','Bibliothèque'],['dash','Dashboard']].map(([id,label]) => (
          <button key={id} onClick={() => setTab(id)}
            className={`px-3 py-1.5 rounded-full text-sm whitespace-nowrap border ${tab===id ? 'bg-green-700 text-white border-green-700' : 'border-gray-300 text-gray-600'}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'scan' && (
        <div>
          <h2 className="text-xl font-semibold mb-3">Scanner une plante</h2>
          <input type="file" accept="image/*" id="photoInput" className="hidden" onChange={handleFile} />
          {sel?.type === 'upload' ? (
            <div className="border rounded-xl p-4 text-center bg-white">
              <img src={sel.previewUrl} className="max-h-48 mx-auto rounded-lg" alt="À analyser" />
              <button onClick={() => setSel(null)} className="mt-3 text-sm underline text-gray-500">Retirer la photo</button>
            </div>
          ) : (
            <div onClick={() => document.getElementById('photoInput').click()}
              className="border-2 border-dashed border-amber-700/40 rounded-xl py-8 text-center cursor-pointer bg-white">
              <div className="text-3xl">📸</div>
              <p className="font-semibold mt-2">Ajoutez une photo (feuille, tige ou fruit)</p>
              <p className="text-sm text-gray-500">Prenez une photo ou choisissez dans la galerie</p>
            </div>
          )}

          <button disabled={!sel || scanning} onClick={scan}
            className="w-full mt-4 bg-green-700 text-white rounded-xl py-3 font-medium disabled:opacity-50">
            {scanning ? (sel?.type==='upload' ? 'Analyse IA en cours…' : 'Analyse en cours…') : 'Analyser'}
          </button>
          {scanning && sel?.type === 'upload' && <p className="text-xs text-gray-500 mt-2">Peut prendre jusqu'à 2 minutes.</p>}

          <button onClick={() => setShowPresets(!showPresets)} className="w-full mt-3 border rounded-xl py-2.5 text-sm">
            {showPresets ? 'Masquer les exemples de démo' : 'Voir des exemples de démo'}
          </button>
          {showPresets && (
            <div className="grid grid-cols-3 gap-2 mt-3">
              {PRESET_IDS.map(id => {
                const d = DISEASES.find(x => x.id === id)
                return (
                  <div key={id} onClick={() => setSel({ type: 'preset', id })}
                    className={`border-2 rounded-xl p-2 text-center cursor-pointer bg-white ${sel?.id===id ? 'border-green-700' : 'border-gray-200'}`}>
                    <div className="text-xl">{d.emoji}</div>
                    <div className="text-xs text-gray-500 mt-1">{d.name}</div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'diag' && (
        <div>
          <h2 className="text-xl font-semibold mb-3">Diagnostic</h2>
          {aiError && <div className="border border-red-300 bg-red-50 text-red-700 text-sm rounded-xl p-3 mb-3">{aiError}</div>}
          {!result ? (!aiError && <p className="text-sm text-gray-500">Scanne une plante pour voir le résultat ici.</p>) :
            result.kind === 'notplant' ? (
              <div className="border rounded-xl p-4 bg-white">
                <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-1 rounded-full">Photo non reconnue</span>
                <h3 className="font-semibold text-lg mt-2">Ce n'est pas une partie de plante</h3>
                <p className="text-sm text-gray-500 mt-1">{result.note || "Réessaie avec une photo nette de la partie atteinte (feuille, tige, fruit...)."}</p>
              </div>
            ) : result.kind === 'healthy' ? (
              <div className="border rounded-xl p-4 bg-white">
                <span className="text-xs font-semibold text-green-700 bg-green-50 px-2 py-1 rounded-full">{result.conf}% de confiance</span>
                <h3 className="font-semibold text-lg mt-2">✅ {result.plant ? `${result.plant} saine` : 'Plante saine'}</h3>
                <p className="text-sm text-gray-500 mt-1">{result.note || "Aucun signe de maladie détecté."}</p>
              </div>
            ) : result.kind === 'unknown' ? (
              <div className="border rounded-xl p-4 bg-white">
                <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-1 rounded-full">{result.conf}% de confiance</span>
                <h3 className="font-semibold text-lg mt-2">Symptômes non identifiés avec certitude</h3>
                <p className="text-sm text-gray-500 mt-1">{result.note || "Consulte un agronome local pour confirmer."}</p>
              </div>
            ) : (
              <div className="border rounded-xl p-4 bg-white">
                <p className="text-sm text-gray-500">{result.crop || 'Plante'}{result.part ? ` · ${result.part}` : ''}{result.emoji ? ` · ${result.emoji}` : ''}</p>
                <h3 className="font-semibold text-lg">{result.name}</h3>
                <span className="text-xs font-semibold text-green-700 bg-green-50 px-2 py-1 rounded-full">{result.conf}% de confiance</span>
                {result.note && <p className="text-sm text-gray-500 mt-2">{result.note}</p>}
                <div className="border-t my-3" />
                <p className="text-xs font-semibold text-gray-500 mb-1">Symptômes</p>
                <ul className="text-sm list-disc pl-5">{result.symptoms.map((s,i) => <li key={i}>{s}</li>)}</ul>
                {result.causes?.length > 0 && <>
                  <p className="text-xs font-semibold text-gray-500 mt-3 mb-1">Causes probables</p>
                  <ul className="text-sm list-disc pl-5">{result.causes.map((s,i) => <li key={i}>{s}</li>)}</ul>
                </>}
                <p className="text-xs font-semibold text-gray-500 mt-3 mb-1">Solutions recommandées</p>
                <ul className="text-sm list-disc pl-5">{result.treatments.map((s,i) => <li key={i}>{s}</li>)}</ul>
              </div>
            )}
        </div>
      )}

      {tab === 'lib' && (
        <div>
          <h2 className="text-xl font-semibold mb-1">Bibliothèque ({DISEASES.length} maladies)</h2>
          <p className="text-sm text-gray-500 mb-3">Le scanner IA peut en reconnaître bien d'autres, sur toute plante.</p>
          <input placeholder="Rechercher…" value={query} onChange={e => setQuery(e.target.value)}
            className="w-full border rounded-lg px-3 py-2 mb-3" />
          {DISEASES.filter(d => d.name.toLowerCase().includes(query.toLowerCase())).map(d => (
            <details key={d.id} className="border rounded-xl p-3 mb-2 bg-white">
              <summary className="cursor-pointer font-medium">{d.emoji} {d.name} — {d.crop}</summary>
              <p className="text-sm text-gray-500 mt-2">
                <b>Symptômes :</b> {d.symptoms.join(', ')}<br/>
                <b>Traitement :</b> {d.treatments.join(', ')}
              </p>
            </details>
          ))}
        </div>
      )}

      {tab === 'dash' && (
        <div>
          <h2 className="text-xl font-semibold mb-3">Dashboard</h2>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="border rounded-xl p-4 bg-white">
              <div className="text-2xl font-bold text-green-700">{log.length}</div>
              <div className="text-xs text-gray-500">Scans réalisés</div>
            </div>
            <div className="border rounded-xl p-4 bg-white">
              <div className="text-2xl font-bold text-green-700">{DISEASES.length}</div>
              <div className="text-xs text-gray-500">Maladies reconnues</div>
            </div>
          </div>
          <p className="text-sm text-gray-500 mb-2">Touchez un scan pour revoir son diagnostic.</p>
          {log.slice(0,8).map((l,i) => (
            <div key={i} onClick={() => { setResult(l); setTab('diag') }}
              className="flex justify-between border rounded-xl p-3 mb-2 bg-white text-sm cursor-pointer">
              <div><b>{l.name}</b><div className="text-gray-500">{l.crop}</div></div>
              <div className="text-gray-500">{l.conf}% ›</div>
            </div>
          ))}
          {log.length === 0 && <p className="text-sm text-gray-500">Aucun scan pour l'instant.</p>}
        </div>
      )}
    </div>
  )
}
