// src/lib/diagnose.js
import { supabase } from './supabase'

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result.split(',')[1])
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

// Diagnostique une plante à partir d'une photo. Fonctionne pour n'importe quel
// utilisateur (pas besoin de compte Claude) : passe par ton backend Supabase,
// qui utilise ta propre clé API Anthropic.
export async function diagnoseLeaf(file) {
  const imageBase64 = await fileToBase64(file)
  const { data, error } = await supabase.functions.invoke('diagnose', {
    body: { imageBase64, mediaType: file.type },
  })
  if (error) throw error
  if (data?.error) throw new Error(data.error)
  await supabase.rpc('increment_scan') // compte cette analyse dans le quota gratuit
  return data // { isPlant, plant, part, status, disease, confidence, description, symptoms, causes, treatments }
}
