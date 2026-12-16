import { Link } from 'react-router-dom'
import EmptyState from '../../components/ui/EmptyState.jsx'

export default function NotFound() {
  return <EmptyState title="Page not found" action={<Link className="text-link underline" to="/">Go home</Link>} />
}
