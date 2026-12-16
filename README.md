# Site template

Vite + React + Tailwind v4 + Supabase + Cloudflare. This delivery is **Parts 1–6**.

## Run it
```bash
npm install
cp .env.example .env     # add your Supabase URL and anon/publishable key
npm run dev
```
The public pages work without keys. Sign-in needs them.

## Set up a new Supabase project
1. In the SQL editor run, in order: `supabase/01` … `09` (run each once).
2. Run `supabase/seeds/default.sql`, then `club.sql` or `business.sql` if you want a preset.
3. Authentication → Providers: enable Google.
4. Authentication → URL configuration: add `http://localhost:5173/auth/callback` and your live `/auth/callback`.
5. Sign in to the site once, then in the SQL editor: `select bootstrap_owner('you@example.com');`
6. Optional, needs the pg_cron extension:
   ```sql
   select cron.schedule('expire-requests', '*/15 * * * *', 'select app.expire_requests()');
   select cron.schedule('warn-expiring', '0 * * * *', 'select app.notify_expiring()');
   ```

Do **not** run anything in `supabase/tests/` on Supabase.

## Brand a site
Edit `site.config.js` only. Restart `npm run dev` after changes.

## How writes work
The browser cannot write to protected tables. It calls:

| Function | Use |
| --- | --- |
| `submit_change(table, action, row_id, data)` | one change; returns `applied` or `pending` |
| `submit_changes(changes, label)` | several changes as one unit |
| `cast_vote(request_id, approve, comment)` | approve or reject |
| `preview_revert(log_id)` / `request_revert(log_id)` | undo an action |
| `submit_enquiry(name, contact, message)` | public form |

New module: create the table (with a `uuid` `id`), run `select protect_table('your_table');`, give roles the
`your_table.*` permissions, and add it to `src/config/modules.config.js`.

## Rules worth knowing
- A table with no policy changes directly (permission still required).
- Changes to roles and policies need all other owners. A sole owner is let through, and the change set is labelled `break-glass`.
- Deleting a record that others depend on is blocked. Delete the children in the same `submit_changes` call, children first.
- Approvers must still hold the approver role, and the requester must still be allowed, when the votes are counted.
- Ledger rows are never edited. A revert adds a mirror entry.
- The enquiry form allows 100 messages an hour site-wide. A bot can use that up, so add a CAPTCHA (e.g. Turnstile) with the form in Part 9.

## Database tests
Needs a local PostgreSQL (not Supabase) and a superuser: `bash supabase/tests/run.sh`.
It drops and recreates a database called `template_test`.

## Not built yet
| Part | Contents |
| --- | --- |
| 7 | Module pages, data table, forms, guarded-write hook, roles and users |
| 8 | Approvals, history, revert preview, policy editor |
| 9 | Notifications UI, enquiry form, uploads |
| 10 | Cloudflare Worker: R2, email (Resend/Brevo) |
| 11 | M-Pesa STK Push and C2B |
| 12 | Deploy guide and per-site checklist |

Admin menu items for Parts 7–9 show a placeholder. Email stays `queued` until Part 10.
