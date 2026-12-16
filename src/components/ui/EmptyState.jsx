export default function EmptyState({ title, body, action }) {
  return (
    <div className="mx-auto max-w-md p-10 text-center">
      <h2 className="text-lg font-semibold">{title}</h2>
      {body && <p className="mt-2 text-muted">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
