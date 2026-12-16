import { cx } from '../../lib/format.js'

const variants = {
  primary: 'bg-primary text-white hover:bg-primary-600',
  secondary: 'border border-line bg-surface text-content hover:bg-surface-alt',
  danger: 'bg-danger text-white hover:bg-danger-600',
  ghost: 'text-content hover:bg-surface-alt',
}
const sizes = { sm: 'px-3 py-1.5 text-sm', md: 'px-4 py-2' }

export default function Button({ variant = 'primary', size = 'md', loading = false, className, children, ...props }) {
  return (
    <button type="button" {...props} disabled={props.disabled || loading} aria-busy={loading || undefined}
      className={cx('inline-flex items-center justify-center gap-2 rounded-brand font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60',
        variants[variant], sizes[size], className)}>
      {loading ? 'Please wait…' : children}
    </button>
  )
}
