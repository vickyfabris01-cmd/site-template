import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase.js'

export function useRows(table, order) {
  return useQuery({
    queryKey: ['rows', table],
    queryFn: async () => {
      const { data, error } = await supabase.from(table).select('*').order(order, { ascending: !order.endsWith('_at') }).limit(500)
      if (error) throw error
      return data
    },
  })
}
