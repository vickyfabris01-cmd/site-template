import { mpesa } from './mpesa.js'

const MAX = 10 * 1024 * 1024

export default {
  async fetch(req, env) {
    const cors = { 'Access-Control-Allow-Origin': env.SITE_URL, 'Access-Control-Allow-Headers': 'Authorization, Content-Type', Vary: 'Origin' }
    const reply = (body, status = 200, headers = {}) => new Response(body, { status, headers: { ...cors, ...headers } })
    if (req.method === 'OPTIONS') return reply(null, 204)
    const { pathname } = new URL(req.url)

    // PostgREST call; pass the user's header to act as them, otherwise the service key
    const db = (path, init = {}, userAuth) => fetch(`${env.SUPABASE_URL}/rest/v1/${path}`, {
      ...init,
      headers: {
        apikey: userAuth ? env.SUPABASE_ANON_KEY : env.SUPABASE_SERVICE_KEY,
        Authorization: userAuth ?? `Bearer ${env.SUPABASE_SERVICE_KEY}`,
        'Content-Type': 'application/json', ...init.headers,
      },
    })
    const allowed = async (permission) => {
      const auth = req.headers.get('Authorization')
      if (!auth) return false
      const res = await db('rpc/has_permission', { method: 'POST', body: JSON.stringify({ needed: permission }) }, auth)
      return res.ok && (await res.json()) === true
    }

    if (req.method === 'POST' && pathname === '/upload') {
      if (!(await allowed('files.upload'))) return reply('Not allowed', 403)
      const user = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
        headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: req.headers.get('Authorization') },
      }).then((r) => r.json())
      const form = await req.formData()
      const file = form.get('file')
      if (!file?.size || file.size > MAX) return reply('Choose a file up to 10 MB', 400)
      const key = crypto.randomUUID()
      const type = file.type || 'application/octet-stream'
      await env.BUCKET.put(key, file.stream(), { httpMetadata: { contentType: type } })
      const res = await db('files', { method: 'POST', body: JSON.stringify({
        key, name: file.name, content_type: type, size_bytes: file.size,
        is_public: form.get('public') === 'true', uploaded_by: user.id }) })
      if (!res.ok) { await env.BUCKET.delete(key); return reply('Could not save the file', 500) }
      return reply('ok', 201)
    }

    if (req.method === 'GET' && pathname.startsWith('/file/')) {
      const key = pathname.slice(6)
      const [row] = await db(`files?key=eq.${encodeURIComponent(key)}&select=*`).then((r) => r.json())
      if (!row) return reply('Not found', 404)
      if (!row.is_public && !(await allowed('files.read'))) return reply('Not allowed', 403)
      const object = await env.BUCKET.get(key)
      if (!object) return reply('Not found', 404)
      return reply(object.body, 200, {
        'Content-Type': row.content_type, 'X-Content-Type-Options': 'nosniff',
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(row.name)}` })
    }

    if (req.method === 'POST' && pathname === '/notify') {
      if (!env.WEBHOOK_SECRET || req.headers.get('x-webhook-secret') !== env.WEBHOOK_SECRET) return reply('No', 401)
      const { record } = await req.json()
      const [n] = await db(`notifications?id=eq.${encodeURIComponent(record.id)}&email_status=eq.queued&select=*`).then((r) => r.json())
      if (!n) return reply('Nothing to send')
      const [person] = await db(`profiles?id=eq.${n.user_id}&select=email`).then((r) => r.json())
      const result = await send(env, { to: person?.email, subject: n.title, text: `${n.title}\n${env.SITE_URL}${n.link ?? ''}` })
      await db(`notifications?id=eq.${n.id}`, { method: 'PATCH', body: JSON.stringify(result) })
      return reply('ok')
    }
    if (pathname.startsWith('/pay/')) return mpesa(req, env, pathname, { db, allowed, reply })
    return reply('Not found', 404)
  },
}

async function send(env, { to, subject, text }) {
  const provider = env.EMAIL_PROVIDER || (env.RESEND_API_KEY ? 'resend' : env.BREVO_API_KEY ? 'brevo' : '')
  if (!provider || !to) return { email_status: 'skipped' }
  const [url, headers, body] = provider === 'brevo'
    ? ['https://api.brevo.com/v3/smtp/email', { 'api-key': env.BREVO_API_KEY },
       { sender: { email: env.EMAIL_FROM }, to: [{ email: to }], subject, textContent: text }]
    : ['https://api.resend.com/emails', { Authorization: `Bearer ${env.RESEND_API_KEY}` },
       { from: env.EMAIL_FROM, to, subject, text }]
  let error = ''
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      if (res.ok) return { email_status: 'sent', email_attempts: attempt }
      error = `${res.status} ${await res.text()}`
    } catch (e) { error = e.message }
  }
  return { email_status: 'failed', email_error: error.slice(0, 500), email_attempts: 3 }
}
