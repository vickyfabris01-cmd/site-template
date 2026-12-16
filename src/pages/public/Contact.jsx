import site from '../../../site.config.js'

// The enquiry form arrives in Part 9.
export default function Contact() {
  const rows = Object.entries(site.contact).filter(([, v]) => v)
  return (
    <section className="mx-auto max-w-xl">
      <h1 className="text-2xl font-bold">Contact</h1>
      {rows.length === 0 ? <p className="mt-4 text-muted">Add contact details in site.config.js.</p> : (
        <dl className="mt-4 space-y-2">
          {rows.map(([k, v]) => <div key={k}><dt className="text-sm text-muted capitalize">{k}</dt><dd>{v}</dd></div>)}
        </dl>
      )}
    </section>
  )
}
