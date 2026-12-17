# New site checklist

## Brand
- [ ] `site.config.js`: name, tagline (replace the placeholder), contact details, colours
- [ ] `public/favicon.svg`
- [ ] `worker/wrangler.toml`: Worker and bucket names

## Data and access
- [ ] SQL files and the chosen preset run
- [ ] First owner set, and a second owner added (a sole owner bypasses rule approvals)
- [ ] Roles and approval policies reviewed

## Before launch
- [ ] Sign in as a non-admin and confirm admin data is hidden
- [ ] Add, edit and delete a member; approve one change from a second account; revert it
- [ ] Send an enquiry from the public form
- [ ] Upload a private file and confirm it cannot be opened signed out
- [ ] A notification email arrives
- [ ] M-Pesa (if used): sandbox STK Push and C2B, then one small live payment
- [ ] Mobile layout and dark mode
- [ ] No service key or other secret in the repo or in any `VITE_` variable

## Known limits
- Only the `mpesa` switch in `features` works; `enquiries`, `files` and `notifications` do not hide anything yet.
- The enquiry form has no CAPTCHA (100 messages an hour, site-wide).
- No Safaricom IP allowlist. Reverting a ledger entry does not refund the customer.
