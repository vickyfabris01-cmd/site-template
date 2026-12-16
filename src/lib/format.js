export const formatDate = (value) =>
  value ? new Intl.DateTimeFormat('en-KE', { dateStyle: 'medium' }).format(new Date(value)) : ''
export const formatMoney = (value) =>
  new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES' }).format(value)
export const cx = (...classes) => classes.filter(Boolean).join(' ')
