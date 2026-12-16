export default function CheckGrid({ title, options, isOn, onToggle, disabled }) {
  return (
    <fieldset disabled={disabled} className="rounded-brand border border-line p-3">
      <legend className="px-1 font-semibold">{title}</legend>
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {options.map((o) => (
          <label key={o.value} className="flex items-center gap-2">
            <input type="checkbox" checked={isOn(o.value)} onChange={() => onToggle(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
