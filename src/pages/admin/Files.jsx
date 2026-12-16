import { useQueryClient } from '@tanstack/react-query'
import { useRows } from '../../hooks/useRows.js'
import { usePermissions } from '../../hooks/usePermissions.js'
import { useToast } from '../../context/ToastProvider.jsx'
import { supabase } from '../../lib/supabase.js'
import Table from '../../components/ui/Table.jsx'
import Button from '../../components/ui/Button.jsx'

const api = import.meta.env.VITE_WORKER_URL
const auth = async () => ({ Authorization: `Bearer ${(await supabase.auth.getSession()).data.session.access_token}` })

export default function Files() {
  const rows = useRows('files', 'created_at')
  const { can } = usePermissions()
  const toast = useToast()
  const client = useQueryClient()
  if (!api) return <p>Set VITE_WORKER_URL to turn on files.</p>

  async function upload(e) {
    e.preventDefault()
    const form = e.currentTarget
    try {
      const res = await fetch(`${api}/upload`, { method: 'POST', headers: await auth(), body: new FormData(form) })
      if (!res.ok) throw new Error(await res.text())
      form.reset()
      toast('Uploaded')
      client.invalidateQueries()
    } catch (err) { toast(err.message, 'danger') }
  }
  async function download(row) {
    try {
      const res = await fetch(`${api}/file/${row.key}`, { headers: await auth() })
      if (!res.ok) throw new Error(await res.text())
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(await res.blob()), download: row.name })
      a.click()
      URL.revokeObjectURL(a.href)
    } catch (err) { toast(err.message, 'danger') }
  }
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">Files</h1>
      {can('files.upload') && (
        <form onSubmit={upload} className="flex flex-wrap items-center gap-3">
          <input type="file" name="file" required aria-label="File" />
          <label><input type="checkbox" name="public" value="true" /> Public</label>
          <Button type="submit">Upload</Button>
        </form>
      )}
      <Table rows={rows.data ?? []} columns={[{ key: 'name', label: 'Name' },
        { key: 'get', label: '', render: (r) => <Button size="sm" variant="ghost" onClick={() => download(r)}>Download</Button> }]} />
    </section>
  )
}
