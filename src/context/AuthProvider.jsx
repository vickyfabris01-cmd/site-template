import { createContext, useCallback, useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase.js'

export const AuthContext = createContext(null)

async function loadAccount(userId) {
  const [profile, permissions] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).single(),
    supabase.rpc('my_permissions'),
  ])
  if (profile.error) throw profile.error
  if (permissions.error) throw permissions.error
  return { profile: profile.data, permissions: new Set(permissions.data) }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined) // undefined = still checking
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!supabase) { setSession(null); return }
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next)
      if (event === 'SIGNED_OUT') queryClient.clear()
    })
    return () => data.subscription.unsubscribe()
  }, [queryClient])

  const userId = session?.user?.id
  const account = useQuery({ queryKey: ['account', userId], queryFn: () => loadAccount(userId), enabled: !!userId })

  const signIn = useCallback(async () => {
    if (!supabase) throw new Error('Supabase is not configured. Add your keys to .env.')
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    })
    if (error) throw error
  }, [])
  const signInWithPassword = useCallback(async (email, password) => {
    if (!supabase) throw new Error('Supabase is not configured. Add your keys to .env.')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
  }, [])
  const signUp = useCallback(async (email, password) => {
    if (!supabase) throw new Error('Supabase is not configured. Add your keys to .env.')
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    })
    if (error) throw error
    return data
  }, [])
  const signOut = useCallback(() => supabase?.auth.signOut(), [])

  const value = {
    user: session?.user ?? null,
    profile: account.data?.profile ?? null,
    permissions: account.data?.permissions ?? new Set(),
    loading: session === undefined || (!!userId && account.isPending),
    error: account.error,
    retry: account.refetch,
    signIn,
    signInWithPassword,
    signUp,
    signOut,
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
