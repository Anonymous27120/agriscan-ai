// src/hooks/useAuth.js
import { useEffect, useState, useCallback } from 'react'
import { supabase } from './supabase-client''

export const FREE_SCANS = 5

export function useAuth() {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [subscription, setSubscription] = useState(null) // { active, hasActivePaid, expiresAt, freeLeft }
  const [loading, setLoading] = useState(true)

  const loadProfileAndSub = useCallback(async (authUser) => {
    if (!authUser) { setProfile(null); setSubscription(null); return }

    const { data: p } = await supabase
      .from('profiles').select('*').eq('id', authUser.id).single()
    setProfile(p)

    const { data: subs } = await supabase
      .from('subscriptions')
      .select('status,expires_at')
      .eq('user_id', authUser.id)
      .order('expires_at', { ascending: false })
      .limit(1)

    const latest = subs?.[0]
    const hasActivePaid = !!latest && latest.status === 'active' && new Date(latest.expires_at) > new Date()
    const freeLeft = Math.max(0, FREE_SCANS + (p?.bonus_scans || 0) - (p?.scans_used || 0))
    setSubscription({
      active: hasActivePaid || freeLeft > 0,
      hasActivePaid,
      expiresAt: latest?.expires_at ?? null,
      freeLeft,
    })
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      loadProfileAndSub(session?.user ?? null).finally(() => setLoading(false))
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      loadProfileAndSub(session?.user ?? null)
    })
    return () => listener.subscription.unsubscribe()
  }, [loadProfileAndSub])

  const signUp = (email, password, firstName, lastName, phone, referredBy) =>
    supabase.auth.signUp({
      email, password,
      options: { data: { first_name: firstName, last_name: lastName, phone, referred_by: referredBy || '' } }
    })

  const signIn = (email, password) =>
    supabase.auth.signInWithPassword({ email, password })

  const signOut = () => supabase.auth.signOut()

  const refreshSubscription = () => loadProfileAndSub(user)

  const incrementScan = async () => {
    if (!profile) return
    await supabase.from('profiles').update({ scans_used: (profile.scans_used || 0) + 1 }).eq('id', user.id)
    await loadProfileAndSub(user)
  }

  return { user, profile, subscription, loading, signUp, signIn, signOut, refreshSubscription, incrementScan }
}
