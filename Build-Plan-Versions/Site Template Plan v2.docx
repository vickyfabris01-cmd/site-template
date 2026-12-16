Site Template Plan v2

Vite + React + Tailwind v4 + Supabase + Cloudflare

Prepared 15 December 2026, updated 16 December 2026

Still plan only, with no files created. **Changed in this version:** JSDoc, Tailwind v4, brand in one file, email accepts both providers, an optional M-Pesa module covering STK Push and C2B paybill/till confirmations, and dark mode from the start.

# 1. Goals

1. **One template, many sites.** Clone it, run the setup, and change only site.config.js and the seed data.

2. **Roles, permissions and rules are data.** No site needs SQL edits to change who can do what.

3. **Human error is contained.** Protected actions can need approval, and every change can be reverted under the same rules.

4. **Security lives in the database.** The UI only reflects it and is never the only guard.

5. **Optional pieces are switches.** Email provider, M-Pesa and other modules work with what is provided and stay off otherwise.

# 2. Tech stack

| **Layer** | **Choice** |
| --- | --- |
| Build | Vite |
| UI | React 18, React Router |
| Styling | **Tailwind v4** (@tailwindcss/vite, CSS-first @theme, no tailwind.config.js, no PostCSS config) |
| Language | **JavaScript with JSDoc**, // @ts-check and jsconfig.json for editor type hints, no TypeScript build step |
| Data fetching | TanStack Query |
| Forms | React Hook Form + Zod |
| Backend | Supabase (Postgres, Auth with Google, Realtime) |
| Files | Cloudflare R2 through a Worker |
| Email | Worker with adapters for **Resend and Brevo** |
| Payments | Optional **M-Pesa (Daraja)** through the same Worker |
| Hosting | Cloudflare Pages |

# 3. Folder structure (“components in one place”)

site-template/

├─ index.html

├─ vite.config.js                  # react + tailwind + brand plugin

├─ jsconfig.json                   # JSDoc type checking

├─ package.json

├─ .env.example

├─ README.md

│

├─ site.config.js                  # THE ONLY place brand + site identity + switches live

│

├─ vite/

│  └─ brand-plugin.js              # reads site.config.js at build time, emits theme CSS + html meta

│

├─ src/

│  ├─ main.jsx

│  ├─ App.jsx

│  ├─ index.css                    # @import "tailwindcss"; no colours hard-coded here

│  ├─ types.js                     # JSDoc typedefs: Policy, ChangeRequest, AuditEntry, Module...

│  │

│  ├─ components/                  # EVERY component lives here

│  │  ├─ ui/                       # Button, Input, Select, Modal, Badge, Table, Tabs,

│  │  │                            # Toast, Spinner, EmptyState, ConfirmDialog

│  │  ├─ layout/                   # PublicLayout, AdminLayout, Sidebar, Topbar, Footer, ThemeToggle

│  │  ├─ auth/                     # LoginButton, ProtectedRoute, Can

│  │  ├─ data/                     # DataTable, RecordForm, FieldRenderer

│  │  ├─ governance/               # ApprovalCard, VoteButtons, RevertPreview,

│  │  │                            # HistoryTimeline, PolicyEditor, PendingBadge

│  │  ├─ notifications/            # NotificationBell, NotificationList, ChannelPrefs

│  │  ├─ files/                    # FileUploader, ImageGallery

│  │  ├─ payments/                 # MpesaPayButton, PaymentStatus, PaymentsTable  (optional)

│  │  └─ site/                     # Hero, EnquiryForm, Features, ContactBlock

│  │

│  ├─ pages/                       # thin: compose components, no logic

│  │  ├─ public/                   # Home, Contact, NotFound

│  │  ├─ auth/                     # Login, AuthCallback

│  │  └─ admin/                    # Dashboard, Approvals, History, Policies, Roles,

│  │                               # Users, Notifications, Payments, Settings, ModulePage

│  │

│  ├─ hooks/                       # useAuth, usePermissions, useGuardedMutation,

│  │                               # useApprovals, useHistory, useNotifications,

│  │                               # useUpload, useMpesa

│  ├─ lib/                         # supabase.js, api.js, permissions.js, format.js, errors.js

│  ├─ context/                     # AuthProvider, ThemeProvider, ToastProvider

│  └─ config/                      # modules.config.js, nav.config.js

│

├─ supabase/

│  ├─ 01_roles_permissions.sql

│  ├─ 02_profiles_auth.sql

│  ├─ 03_policies_engine.sql       # policies, change_sets, change_requests, approvals

│  ├─ 04_audit_log.sql             # log trigger, protect_table()

│  ├─ 05_revert_engine.sql         # modes, conflicts, grace, compensation

│  ├─ 06_ledger.sql                # compensating entries for cumulative data

│  ├─ 07_notifications.sql

│  ├─ 08_base_tables.sql           # enquiries, files, example module tables

│  ├─ 09_rls.sql

│  ├─ 10_payments_mpesa.sql        # OPTIONAL: payments, mpesa_transactions (STK + C2B)

│  ├─ seeds/

│  │  ├─ default.sql

│  │  ├─ club.sql                  # manager, member

│  │  └─ business.sql              # system_admin, user

│  └─ tests/                       # SQL scenario tests

│

├─ worker/

│  ├─ src/

│  │  ├─ index.js                  # router

│  │  ├─ auth.js                   # Supabase JWT verification

│  │  ├─ upload.js                 # R2 upload and serve

│  │  ├─ notify.js                 # picks an email provider

│  │  ├─ email/

│  │  │  ├─ resend.js

│  │  │  └─ brevo.js

│  │  └─ mpesa/                    # OPTIONAL

│  │     ├─ stkpush.js                # STK Push

│  │     ├─ callback.js               # STK result

│  │     └─ query.js                  # STK status fallback

│  └─ wrangler.toml

(worker/src/mpesa/ also holds c2b.js for validation and confirmation, and register.js for one-time URL registration.)

│

└─ public/                         # favicon, _headers, _redirects

Tailwind v4 removes tailwind.config.js and postcss.config.js. The only new build file is vite/brand-plugin.js.

# 4. Branding: one file, baked in at build time

Your concern was avoiding different theme tones loading when errors or network issues happen. The fix is that **nothing about the theme is ever fetched at runtime**. It comes from one file and is compiled into the CSS.

**site.config.js** holds the defaults, and each site replaces these values:

/** @type {import('./src/types').SiteConfig} */

export default {

  name: 'Site Name',

  tagline: 'Short line about the business',

  contact: { email: '', phone: '', whatsapp: '', address: '' },

 

  brand: {

    primary: '#2563eb',       // main colour

    accent: '#f59e0b',

    neutral: '#475569',

    danger: '#dc2626',

    success: '#16a34a',

    radius: '0.5rem',

    darkMode: { default: 'system' },   // 'light' | 'dark' | 'system'

    fontStack: 'ui-sans-serif, system-ui, sans-serif',

  },

 

  features: {

    enquiries: true,

    files: true,

    payments: { mpesa: false },   // switch on per site

    notifications: { inApp: true, email: true },

  },

}

**How it flows**

1. vite/brand-plugin.js imports site.config.js during the build.

2. It generates a Tailwind v4 @theme block, so classes like bg-primary and text-accent exist.

3. Shades (primary-50 to primary-900) are derived in CSS with color-mix() from the one base colour, so a site only supplies one hex per colour. Any shade can still be overridden by hand.

4. It also fills index.html (title, theme-color meta, favicon path) at build time.

5. Components use only semantic classes (bg-primary, text-neutral). No raw hex values anywhere else.

**Dark mode (included from the start)**

- It uses the same brand hex values. The brand plugin emits light and dark values for the semantic surface tokens (bg-surface, text-content, border-line), and derives dark shades with color-mix(). A site can override any of them.

- A data-theme attribute on the html element switches the set, through a Tailwind v4 @custom-variant dark. Components use the semantic tokens, so most need no dark: classes.

- ThemeToggle offers light, dark and system. The choice is saved in the browser.

- A tiny inline script in index.html applies the theme before first paint, so there is no flash of the wrong theme. The CSP in _headers allows it by hash.

**Result:** the theme is in the CSS bundle itself, so it renders the same offline, on slow networks, and when Supabase or the Worker fails. Fonts are a system stack by default, so no external font request can change the look. A site that wants a custom font self-hosts it in public/.

Replacing the brand for a new client means editing one file.

# 5. Config-driven modules (no code edits per site)

**modules.config.js** describes each admin module. A generic ModulePage renders list, create, edit, delete, history and revert from this:

export const modules = [

  {

    key: 'members',

    table: 'members',

    label: 'Members',

    permission: 'members.read',

    fields: [

      { name: 'full_name', type: 'text', required: true },

      { name: 'phone', type: 'phone' },

      { name: 'joined_on', type: 'date' },

    ],

    list: ['full_name', 'phone', 'joined_on'],

  },

]

**nav.config.js** ties each menu item to a permission. The sidebar shows only what the user may do.

Adding a section to a client site means one entry in modules.config.js plus one SQL line, select protect_table('members');.

# 6. Database engine (Supabase SQL)

All rules are rows, so they change without SQL edits.

| **Table** | **Purpose** |
| --- | --- |
| roles, permissions, role_permissions | roles are data |
| user_roles | multi-role per user (single-role sites have one row each) |
| profiles | created automatically on signup |
| policies | scope, mode (direct or approval), approver role, rule (all, percent, count), self-approval, expiry, revert settings |
| change_sets | groups one user action into one unit |
| change_requests | pending write, with a snapshot of eligible approvers |
| approvals | one vote per approver |
| audit_log | every change, with old and new data and its change set |
| ledger | event entries for cumulative data |
| notifications | internal inbox, also the trigger for external email |
| payments, mpesa_transactions | optional, only if M-Pesa is used |

**Key functions**

- has_permission(perm): the helper every RLS policy uses

- protect_table(name): attaches the generic trigger to a table

- submit_change(...): applies the write or creates a request, depending on the policy

- cast_vote(request_id, approve): records the vote, then checks the rule

- evaluate_request(request_id): applies the change once all, percent or count is met

- preview_revert(log_id): returns the exact list of changes that would be undone

- request_revert(log_id): creates a revert request with the preview attached

- revert_change(...): executes after approval, recomputes the preview first, and invalidates the request if it differs

**Revert design**

- Modes per policy: latest_only, selective (column-level conflict check), cascade

- on_conflict: block or cascade

- A grace period per policy, and a revert after the grace period also needs approval

- Cumulative tables use compensate: a reversal entry is added and old rows are never overwritten

- Dependent rows block the revert, or are included in the same approved request

- Reverts are logged, so a revert can itself be reverted

**Safeguards**

- Protected tables have no direct write policies for users, so changes only go through the functions

- security definer functions always check permissions inside

- The requester is excluded from approving unless the policy allows it

- Percent rounds up

- Requests expire, and stale requests (row changed since) are flagged

- policies and roles are themselves protected, so rules cannot be edited by one person alone

- A break-glass owner role so nobody gets locked out

# 7. Frontend behaviour

**Auth**

- Google sign-in through Supabase, then AuthCallback

- AuthProvider loads the session, profile and permission list once

- <ProtectedRoute permission="..."> and <Can permission="..."> hide what a user may not do

**Guarded writes**

- useGuardedMutation is the single path for every write. It calls submit_change and handles three results:

1. applied immediately, shown as “Saved”

2. sent for approval, shown as “Submitted for approval” with a pending badge on the record

3. denied, shown as a clear error

- This removes the silent “0 rows updated” problem

**Approvals page**

- Pending requests with the requester, a before/after diff, and votes so far

- Progress such as “2 of 3 managers approved (needs 60%)”

- Approve and reject buttons with a comment box

**History page**

- Timeline per record and per table

- The revert button opens RevertPreview, which lists everything that will be undone, then submits the request

- Disabled states explain why (“grace period ended, approval needed”)

**Policies page**

- A form-based PolicyEditor, with no JSON editing

- Saving follows the policy that protects the policies table

- A plain-English summary under each policy, e.g. “Changes to Members need 60% of Managers. Reverts allowed for 48 hours with approval.”

**Notifications**

- Bell icon with an unread count, updated live through Supabase Realtime

- Per-user channel preferences (in-app, email)

**Public site**

- Home, Contact, and an enquiry form that saves to Supabase and notifies the owner

- Content blocks driven by site.config.js

**Files**

- FileUploader asks the Worker for an upload with the Supabase JWT, and the Worker writes to R2, so keys never reach the browser

# 8. Cloudflare Worker

Routes:

- POST /upload: verifies the Supabase JWT, checks files.upload, writes to R2

- GET /file/:key: serves a file, with permission checks for private files

- POST /notify: receives the database webhook on a new notification row and sends email

- POST /pay/stkpush, POST /pay/stk/callback, GET /pay/status/:id, POST /pay/c2b/validation, POST /pay/c2b/confirmation, POST /pay/c2b/register: only active when M-Pesa is configured

Secrets live in Worker secrets, never in the frontend.

# 9. Email: accepts both providers, works with what is provided

notify.js chooses the provider at request time:

1. If EMAIL_PROVIDER is set (resend or brevo), use that one.

2. Otherwise use whichever key exists: RESEND_API_KEY or BREVO_API_KEY.

3. If both keys exist and nothing is set, Resend is used first.

4. If neither exists, email is skipped and logged. In-app notifications keep working.

Both adapters expose the same function, send({ to, subject, html, text }), so a new provider (SMS, WhatsApp) is one more file in worker/src/email/ or a sibling folder.

If a send fails, the failure is stored on the notification row (email_status, email_error) and retried a limited number of times. The approval process never waits on email.

# 10. M-Pesa module (optional)

**Switching it on:** set features.payments.mpesa: true in site.config.js, run 10_payments_mpesa.sql, and add the Daraja secrets to the Worker. With the switch off, the payments components are not rendered, the nav item is hidden, and the Worker routes return “not enabled”.

The one switch turns on both STK Push and C2B.

**Flow (STK Push)**

1. MpesaPayButton collects the phone number (validated and normalized to 2547XXXXXXXX) and the amount, then calls POST /pay/stkpush with the user’s JWT.

2. The Worker checks the permission, creates a payments row with status pending, and calls Daraja.

3. The customer approves on their phone.

4. Safaricom calls POST /pay/stk/callback. The Worker records the result, matches it by CheckoutRequestID, and updates the payment to paid or failed.

5. The frontend sees the change through Realtime and PaymentStatus updates. A fallback GET /pay/status/:id queries Daraja if the callback is delayed.

**Flow (C2B paybill/till confirmations)**

1. An owner registers the confirmation and validation URLs for the shortcode once, through POST /pay/c2b/register.

2. The customer pays from their M-Pesa menu to the paybill or till.

3. Safaricom calls POST /pay/c2b/confirmation. The Worker stores the raw payload and ignores a TransID it has already recorded.

4. Paybill: the account number (BillRefNumber) is matched to a payment reference. A match with the right amount is marked paid.

5. Anything that does not match, including till payments with no account number, is saved as unmatched. A user with payments.match links it to a record on the Payments page, under the payments policy.

- Validation is optional. Safaricom must enable it for the shortcode, so the flow never depends on it.

- Registered URLs must not contain words like “mpesa” or “safaricom”, which is why the routes start with /pay.

- The payer’s phone number may arrive masked or hashed, so matching never relies on it.

**Tables**

- payments: reference, amount, phone, purpose, status, linked record

- mpesa_transactions: channel (stk or c2b), raw request and callback payloads, CheckoutRequestID (STK only), receipt number (MpesaReceiptNumber or TransID, unique across both channels so one payment is never counted twice), account reference

- Successful payments also write an entry to the ledger

**Safeguards**

- Only the Worker updates payment status, using the service role key kept in Worker secrets, so the browser can never mark something paid

- Callbacks are idempotent (the same CheckoutRequestID or receipt number cannot be applied twice)

- The amount in the callback is checked against the pending payment

- An optional allowlist for Safaricom’s callback IPs, plus a secret token in the callback URLs, for both STK and C2B

- Sandbox and production are switched by one variable, MPESA_ENV

- **Refunds and reversals go through the approval and revert engine.** A refund is a compensating ledger entry that follows the policy for payments, such as “all owners must approve”, which fits your goal of containing human error

**Secrets needed:** consumer key, consumer secret, shortcode, passkey, callback URL.

# 11. Notifications flow

1. An event happens: approval requested, vote cast, approved, rejected, expiring soon, revert requested, grace period ending, payment received or failed

2. A database trigger inserts rows into notifications, one per recipient

3. The in-app bell updates through Realtime

4. A database webhook calls the Worker, which emails those who enabled email, through whichever provider is available

5. More channels are added as extra Worker handlers

# 12. Security checklist

- RLS enabled on every table, with none left open

- Only the anon key in the browser, never the service key

- Policies reference permissions, never role names

- Audit log is append-only (no update or delete for anyone)

- Approval and revert functions validate everything server-side

- Cloudflare _headers with CSP and standard security headers

- SQL tests cover every approval rule, every revert mode, the grace period, stale requests, permission failures, M-Pesa STK and C2B callback replays, and unmatched C2B payments

# 13. Build phases (numbered parts, full files in code blocks in chat)

| **Part** | **Contents** |
| --- | --- |
| 1 | Scaffold: Vite, Tailwind v4, site.config.js, brand plugin with light and dark tokens, router, folder structure, jsconfig.json, .env.example |
| 2 | SQL 01-02: roles, permissions, multi-role, profiles, signup trigger, has_permission |
| 3 | SQL 03-04: policies engine, change sets, requests, approvals, audit log, protect_table |
| 4 | SQL 05-06: revert engine, conflict checks, grace, ledger compensation |
| 5 | SQL 07-09: notifications, base tables, RLS, seeds, tests |
| 6 | Frontend core: UI components (light and dark), ThemeProvider, ThemeToggle, layouts, auth, Can, ProtectedRoute |
| 7 | Generic data layer: ModulePage, DataTable, RecordForm, useGuardedMutation |
| 8 | Governance UI: approvals, history, revert preview, policy editor |
| 9 | Notifications UI, public pages, file uploads |
| 10 | Worker core: auth, R2, notify, Resend and Brevo adapters, wrangler.toml |
| 11 | M-Pesa module (STK Push and C2B): SQL 10, Worker routes, URL registration, payment components, unmatched-payment matching, tests |
| 12 | Deploy guide, README, per-site setup checklist |

Per your preference, each part is delivered as full files in code blocks, not as files or zips, unless you ask otherwise.

# 14. Confirmed scope for the first version

1. **M-Pesa:** the module covers STK Push **and** C2B paybill/till confirmations.

2. **Dark mode:** included from the start, using the same brand tokens.

Say “go” and Part 1 starts.

Site Template Plan v2   |   Page