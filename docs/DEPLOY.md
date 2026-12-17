# Deploy guide

Use one Supabase project, one Cloudflare Pages site and one Worker per client. You need Node 22.12 or newer.

## 1. Supabase
1. Create the project.
2. In the SQL editor run `supabase/01` to `09` in order, once each.
3. Run `seeds/default.sql`, then `seeds/business.sql` or `seeds/club.sql` if wanted.
4. For M-Pesa only, run `10_payments_mpesa.sql`.
5. Enable Google under Authentication → Providers, using an OAuth client from Google Cloud whose redirect URI is the one Supabase shows.
6. Optional: enable `pg_cron` and schedule the two jobs in the README.

Never run `supabase/tests/` on a real project.

## 2. Cloudflare Pages
1. Push the repo to GitHub and create a Pages project from it.
2. Build command `npm run build`, output directory `dist`.
3. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (never the service key).
4. Deploy and note the site address.
5. In Supabase → Authentication → URL configuration, set the Site URL and add `https://<site>/auth/callback`.
6. Sign in once, then run `select bootstrap_owner('you@example.com');` in the SQL editor.

## 3. Worker (files, email, M-Pesa)
The Worker needs R2 enabled on the Cloudflare account.
```bash
cd worker
npx wrangler login
npx wrangler r2 bucket create site-files
# edit wrangler.toml: name, bucket_name (both unique per site) and [vars]
npx wrangler deploy
npx wrangler secret put SUPABASE_SERVICE_KEY
```
`SITE_URL` must match the site address exactly, with no trailing slash.

Then set `VITE_WORKER_URL` in Pages and redeploy the site. On a custom Worker domain, add it to `connect-src` in `public/_headers`.

## 4. Email
1. Verify a sending domain with Resend or Brevo and set `EMAIL_FROM` to an address on it.
2. Add the secrets `WEBHOOK_SECRET` (long and random) and `RESEND_API_KEY` or `BREVO_API_KEY`.
3. In Supabase → Database → Webhooks: on insert into `notifications`, POST to `<worker>/notify` with header `x-webhook-secret`.

## 5. M-Pesa
1. Set `payments.mpesa: true` in `site.config.js`.
2. Add to `[vars]`: `MPESA_ENV=sandbox`, `MPESA_SHORTCODE`, `MPESA_TYPE` (`paybill` or `till`), `MPESA_TILL` for a till.
3. Add secrets `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`, `MPESA_PASSKEY`, `MPESA_CALLBACK_TOKEN` (long, random, URL-safe).
4. Redeploy, test in the sandbox, then switch to production credentials and `MPESA_ENV=production`.
5. On the Payments page, register the paybill/till URLs once.

## If something fails
| Problem | Check |
| --- | --- |
| Sign-in returns to the wrong place | Supabase URL configuration |
| Upload or payment blocked in the browser | `SITE_URL` and `connect-src` |
| Email stays `queued` | the database webhook and its secret |
| Payment stays `pending` | `npx wrangler tail` for callback errors |
