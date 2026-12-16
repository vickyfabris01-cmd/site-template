export default function Table({ columns, rows, rowKey = 'id', empty = 'Nothing here yet.' }) {
  if (!rows.length) return <p className="py-6 text-center text-muted">{empty}</p>
  return (
    <div className="overflow-x-auto rounded-brand border border-line">
      <table className="w-full text-left text-sm">
        <thead className="bg-surface-alt">
          <tr>{columns.map((c) => <th key={c.key} scope="col" className="px-3 py-2 font-semibold">{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[rowKey]} className="border-t border-line">
              {columns.map((c) => <td key={c.key} className="px-3 py-2">{c.render ? c.render(row) : row[c.key]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
