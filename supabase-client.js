// src/lib/supabase.js
import { createClient } from '@supabase/supabase-js'

// Crée un projet gratuit sur supabase.com, puis copie Project URL + anon key
// dans un fichier .env à la racine :
//   VITE_SUPABASE_URL=https://xxxx.supabase.co
//   VITE_SUPABASE_ANON_KEY=xxxx
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
)
