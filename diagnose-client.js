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

export async function diagnoseLeaf(file) {
  const imageBase64 = await fileToBase64(file)
  const { data: { session } } = await supabase.auth.getSession()
    const url = `${import.meta.env.VITE_SUPABASE_URL.replace(/\/+$/, '')}/functions/v1/diagnose`
  let res
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session?.access_token}`,
        apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
      },
      body: JSON.stringify({ imageBase64, mediaType: 'image/jpeg' }),
    })
    } catch (e) {
    const reach = await fetch(url, { mode: 'no-cors' }).then(() => 'joignable', () => 'injoignable')
    throw new Error(`${e.message} | serveur ${reach} | ${session ? 'session ok' : 'sans session'}`)
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok || data.error) throw new Error(`${res.status} ${data.error || ''} ${data.detail || ''}`)
  return data
}
