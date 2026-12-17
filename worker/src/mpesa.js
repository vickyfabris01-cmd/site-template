export async function mpesa(req, env, path, { db, allowed, reply }) {
  if (!env.MPESA_CONSUMER_KEY || !env.MPESA_CALLBACK_TOKEN) return reply('M-Pesa is not enabled', 404)
  const host = env.MPESA_ENV === 'production' ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke'
  const origin = new URL(req.url).origin
  const json = (data) => reply(JSON.stringify(data), 200, { 'Content-Type': 'application/json' })
  const rows = (q) => db(q).then((r) => r.json())

  async function daraja(endpoint, body) {
    const auth = btoa(`${env.MPESA_CONSUMER_KEY}:${env.MPESA_CONSUMER_SECRET}`)
    const { access_token } = await fetch(`${host}/oauth/v1/generate?grant_type=client_credentials`,
      { headers: { Authorization: `Basic ${auth}` } }).then((r) => r.json())
    return fetch(host + endpoint, { method: 'POST', body: JSON.stringify(body),
      headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' } }).then((r) => r.json())
  }
  function password() {
    const Timestamp = new Date(Date.now() + 3 * 3600e3).toISOString().replace(/\D/g, '').slice(0, 14) // Nairobi time
    return { BusinessShortCode: env.MPESA_SHORTCODE, Timestamp, Password: btoa(env.MPESA_SHORTCODE + env.MPESA_PASSKEY + Timestamp) }
  }
  async function settle(args) {
    const res = await db('rpc/mpesa_settle', { method: 'POST', body: JSON.stringify(args) })
    // a non-200 keeps the failure visible in Worker logs
    if (!res.ok) { console.error('settle', await res.text()); return reply('Error', 500) }
    return json({ ResultCode: 0, ResultDesc: 'Accepted' })
  }

  // Safaricom callbacks: protected by the secret token in the URL
  const [, , kind, action, token] = path.split('/')
  if (token !== undefined) {
    if (token !== env.MPESA_CALLBACK_TOKEN) return reply('No', 401)
    const body = await req.json()
    if (kind === 'stk') {
      const c = body.Body.stkCallback
      const meta = Object.fromEntries((c.CallbackMetadata?.Item ?? []).map((i) => [i.Name, i.Value]))
      return settle({ p_channel: 'stk', p_checkout: c.CheckoutRequestID, p_receipt: meta.MpesaReceiptNumber ?? null,
        p_amount: meta.Amount ?? null, p_account: null, p_ok: c.ResultCode === 0, p_raw: body })
    }
    if (action === 'validation') return json({ ResultCode: 0, ResultDesc: 'Accepted' })
    return settle({ p_channel: 'c2b', p_checkout: null, p_receipt: body.TransID, p_amount: Number(body.TransAmount),
      p_account: body.BillRefNumber ?? '', p_ok: true, p_raw: body })
  }

  if (path === '/pay/stkpush' && req.method === 'POST') {
    if (!(await allowed('payments.insert'))) return reply('Not allowed', 403)
    const input = await req.json()
    const phone = String(input.phone).replace(/\D/g, '').replace(/^0/, '254')
    const amount = Number(input.amount)
    if (!/^254[17]\d{8}$/.test(phone) || !Number.isInteger(amount) || amount < 1) return reply('Check the phone number and amount', 400)
    const [payment] = await db('payments', { method: 'POST', headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ phone, amount }) }).then((r) => r.json())
    const till = env.MPESA_TYPE === 'till'
    const result = await daraja('/mpesa/stkpush/v1/processrequest', { ...password(),
      TransactionType: till ? 'CustomerBuyGoodsOnline' : 'CustomerPayBillOnline',
      Amount: amount, PartyA: phone, PhoneNumber: phone, PartyB: till ? env.MPESA_TILL : env.MPESA_SHORTCODE,
      CallBackURL: `${origin}/pay/stk/callback/${env.MPESA_CALLBACK_TOKEN}`,
      AccountReference: payment.reference, TransactionDesc: 'Payment' })
    if (!result.CheckoutRequestID) {
      await db(`payments?id=eq.${payment.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'failed' }) })
      return reply(result.errorMessage ?? 'M-Pesa rejected the request', 502)
    }
    await db('mpesa_transactions', { method: 'POST', body: JSON.stringify({ payment_id: payment.id, channel: 'stk',
      checkout_id: result.CheckoutRequestID, account_ref: payment.reference }) })
    return json({ id: payment.id })
  }

  if (path.startsWith('/pay/status/')) {
    if (!(await allowed('payments.read'))) return reply('Not allowed', 403)
    const id = encodeURIComponent(path.slice('/pay/status/'.length))
    const [txn] = await rows(`mpesa_transactions?payment_id=eq.${id}&channel=eq.stk&select=*`)
    if (!txn) return reply('Not found', 404)
    // Report only: money is recorded from the callback, which carries the receipt
    const result = await daraja('/mpesa/stkpushquery/v1/query', { ...password(), CheckoutRequestID: txn.checkout_id })
    return json({ message: result.ResultDesc ?? 'Still processing' })
  }

  if (path === '/pay/c2b/register' && req.method === 'POST') {
    if (!(await allowed('payments.delete'))) return reply('Not allowed', 403)
    const url = (step) => `${origin}/pay/c2b/${step}/${env.MPESA_CALLBACK_TOKEN}`
    return json(await daraja('/mpesa/c2b/v1/registerurl', { ShortCode: env.MPESA_SHORTCODE, ResponseType: 'Completed',
      ConfirmationURL: url('confirmation'), ValidationURL: url('validation') }))
  }
  return reply('Not found', 404)
}
