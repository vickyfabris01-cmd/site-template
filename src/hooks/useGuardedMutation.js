import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase.js'
import { useToast } from '../context/ToastProvider.jsx'
import { errorMessage } from '../lib/errors.js'

/** The single write path. Takes [{ table, action, row_id?, data? }]. */
export function useGuardedMutation() {
  const toast = useToast()
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (changes) => {
      const { data, error } = await supabase.rpc('submit_changes', { p_changes: changes })
      if (error) throw error
      return data
    },
    onSuccess: (result) => {
      toast(result.status === 'pending' ? 'Submitted for approval' : 'Saved')
      client.invalidateQueries()
    },
    onError: (error) => toast(errorMessage(error), 'danger'),
  })
}
