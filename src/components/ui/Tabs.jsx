import { cx } from '../../lib/format.js'

export default function Tabs({ tabs, value, onChange }) {
  return (
    <div className="flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((t) => (
        <button key={t.value} type="button" aria-pressed={t.value === value} onClick={() => onChange(t.value)}
          className={cx('-mb-px border-b-2 px-3 py-2 text-sm font-medium',
            t.value === value ? 'border-primary text-link' : 'border-transparent text-muted hover:text-content')}>
          {t.label}
        </button>
      ))}
    </div>
  )
}
