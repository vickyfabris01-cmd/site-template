import EmptyState from '../../components/ui/EmptyState.jsx'

export default function ComingSoon({ title, part }) {
  return <EmptyState title={title} body={`This page is delivered in Part ${part}.`} />
}
