import Select from '../ui/Select.jsx'
import Input from '../ui/Input.jsx'

const types = { phone: 'tel', date: 'date', number: 'number', email: 'email' }
const label = (name) => (name[0].toUpperCase() + name.slice(1)).replaceAll('_', ' ')

export default function RecordForm({ id, fields, record, onSubmit }) {
  function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    onSubmit(Object.fromEntries(fields.map((f) => [f.name, String(form.get(f.name)).trim() || null])))
  }
  return (
    <form id={id} onSubmit={submit} className="space-y-3">
      {fields.map((f) => f.options ? (
        <Select key={f.name} name={f.name} label={label(f.name)} options={f.options}
          defaultValue={String(record?.[f.name] ?? f.options[0]?.value ?? '')} />
      ) : (
        <Input key={f.name} name={f.name} label={label(f.name)} type={types[f.type] ?? 'text'}
          multiline={f.type === 'textarea'} required={f.required} defaultValue={record?.[f.name] ?? f.initial ?? ''} />
      ))}
    </form>
  )
}
