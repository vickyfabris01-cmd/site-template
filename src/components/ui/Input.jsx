import { useId } from 'react'
import { cx } from '../../lib/format.js'

export const fieldClass = 'w-full rounded-brand border border-line bg-surface px-3 py-2 text-content placeholder:text-muted'

export default function Input({ label, error, multiline = false, className, ...props }) {
  const id = useId()
  const Tag = multiline ? 'textarea' : 'input'
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">{label}</label>
      <Tag id={id} aria-invalid={!!error} aria-describedby={error ? `${id}-e` : undefined}
        className={cx(fieldClass, error && 'border-danger', className)} {...props} />
      {error && <p id={`${id}-e`} className="mt-1 text-sm text-danger dark:text-danger-300">{error}</p>}
    </div>
  )
}
