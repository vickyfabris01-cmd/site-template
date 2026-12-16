import { useState } from 'react'
import site from '../../../site.config.js'
import { supabase } from '../../lib/supabase.js'
import Input from '../../components/ui/Input.jsx'
import Button from '../../components/ui/Button.jsx'
import { errorMessage } from '../../lib/errors.js'

export default function Contact() {
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  async function send(e) {
    e.preventDefault()
    const form = e.currentTarget
    const v = Object.fromEntries(new FormData(form))
    if (!supabase) return setNote('The form is not set up yet.')
    setBusy(true)
    const { error } = await supabase.rpc('submit_enquiry', { p_name: v.name, p_contact: v.contact, p_message: v.message })
    setBusy(false)
    setNote(error ? errorMessage(error) : 'Message sent. Thank you.')
    if (!error) form.reset()
  }
  return (
    <section className="mx-auto max-w-xl space-y-4">
      <h1 className="text-2xl font-bold">Contact</h1>
      {Object.entries(site.contact).filter(([, v]) => v).map(([k, v]) => <p key={k}><span className="capitalize text-muted">{k}: </span>{v}</p>)}
      <form onSubmit={send} className="space-y-3">
        <Input name="name" label="Name" required maxLength={120} />
        <Input name="contact" label="Phone or email" required minLength={3} maxLength={160} />
        <Input name="message" label="Message" multiline required maxLength={4000} />
        <Button type="submit" loading={busy}>Send</Button>
        <p role="status">{note}</p>
      </form>
    </section>
  )
}
