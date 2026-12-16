import site from '../../../site.config.js'

export default function Footer() {
  const details = [site.contact.email, site.contact.phone, site.contact.address].filter(Boolean)
  return (
    <footer className="border-t border-line px-4 py-6 text-center text-sm text-muted">
      {details.length > 0 && <p>{details.join(' · ')}</p>}
      <p>© {new Date().getFullYear()} {site.name}</p>
    </footer>
  )
}
