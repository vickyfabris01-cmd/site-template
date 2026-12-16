export function errorMessage(error) {
  if (!error) return ''
  if (/failed to fetch|network/i.test(error.message)) return 'Network problem. Check your connection and try again.'
  return error.message || 'Something went wrong.'
}
