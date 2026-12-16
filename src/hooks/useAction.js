import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase.js'
import { useToast } from '../context/ToastProvider.jsx'
import { errorMessage } from '../lib/errors.js'

export function useAction() {
  const toast = useToast()
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ fn, args }) => {
      const { data, error } = await supabase.rpc(fn, args)
      if (error) throw error
      return data
    },
    onSuccess: (data) => toast(`Done${data ? `: ${data.status ?? data}` : ''}`),
    onError: (error) => toast(errorMessage(error), 'danger'),
    onSettled: () => client.invalidateQueries(),
  })
}
