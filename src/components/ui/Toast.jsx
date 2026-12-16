import { cx } from '../../lib/format.js'

const tones = { neutral: 'border-l-neutral', success: 'border-l-success', danger: 'border-l-danger' }

export default function Toast({ message, tone, onClose }) {
  return (
    <div className={cx('flex max-w-sm items-start gap-3 rounded-brand border border-l-4 border-line bg-surface px-4 py-3 shadow-lg', tones[tone])}>
      <p className="text-sm">{message}</p>
      <button type="button" onClick={onClose} aria-label="Dismiss" className="text-muted">×</button>
    </div>
  )
}
