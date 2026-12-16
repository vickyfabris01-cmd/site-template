export default function Spinner({ label = 'Loading' }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 p-8 text-muted">
      <span className="size-5 animate-spin rounded-full border-2 border-line border-t-primary" />
      {label}
    </div>
  )
}
