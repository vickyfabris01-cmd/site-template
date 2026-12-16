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
      {fields.map((f) => (
        <Input key={f.name} name={f.name} label={label(f.name)} type={types[f.type] ?? 'text'}
          multiline={f.type === 'textarea'} required={f.required} defaultValue={record?.[f.name] ?? ''} />
      ))}
    </form>
  )
}
