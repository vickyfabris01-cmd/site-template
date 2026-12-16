import { Link } from 'react-router-dom'
import site from '../../../site.config.js'

export default function Home() {
  return (
    <section className="mx-auto max-w-2xl py-12 text-center">
      <h1 className="text-4xl font-bold">{site.name}</h1>
      <p className="mt-4 text-lg text-muted">{site.tagline}</p>
      <Link to="/contact" className="mt-8 inline-block rounded-brand bg-primary px-5 py-2.5 font-medium text-white hover:bg-primary-600">Contact us</Link>
    </section>
  )
}
