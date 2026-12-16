// src/lib/diagnose.js
import { supabase } from './supabase-client'

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const s = Math.min(1, 1024 / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = img.width * s
      c.height = img.height * s
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
      resolve(c.toDataURL('image/jpeg', 0.8).split(',')[1])
    }
    img.onerror = reject
    img.src = URL.createObjectURL(file)
  })
}

// Diagnostique une plante à partir d'une photo. Fonctionne pour n'importe quel
// utilisateur (pas besoin de compte Claude) : passe par ton backend Supabase,
// qui utilise ta propre clé API Anthropic.
export async function diagnoseLeaf(file) {
  const imageBase64 = await fileToBase64(file)
  const { data, error } = await supabase.functions.invoke('diagnose', {
    body: { imageBase64, mediaType: 'image/jpeg' },
  })
  if (error) throw error
  if (data?.error) throw new Error(data.error)
  return data // { isPlant, plant, part, status, disease, confidence, description, symptoms, causes, treatments }
}
