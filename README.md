# Gurung Samaj Japan website

Static site (HTML/CSS/vanilla JS). No build step and no dependencies.

## Run locally
```
python3 -m http.server 8000     # then open http://localhost:8000
```
(A server is needed so `data/events.json` can be fetched.)

## Structure
Single scrolling page (`index.html`) with sections: Hero, About, Programs, Membership (multi-step), Events, Team, Gallery, Contact. Plus `privacy.html`, `terms.html`, `refund.html` (drafts) and `404.html`.

| Path | Purpose |
|---|---|
| `css/styles.css` | Styling; colours are CSS variables at the top |
| `js/config.js` | Contact details, feature flags, currency (JPY), API base URL — **edit the TODOs first** |
| `js/api.js` | The only place that talks to data/backends |
| `js/i18n.js`, `data/translate.json` | Nepali/English language switch and translations |
| `js/components.js` | Shared header/footer |
| `js/events.js`, `sections.js`, `forms.js` | Events list, team + gallery, membership/contact forms |
| `data/*.json` | Content: events, plans (fees), team, gallery |
| `assets/gallery/` | Put event photos here |

## Deploying
Upload the folder to any static host (Netlify, Cloudflare Pages, GitHub Pages, S3).
To receive form submissions without a backend, set `formEndpoint` in `js/config.js`
(e.g. a Formspree URL); otherwise forms open the visitor's email app.

## Member renewal verification

The renewal flow verifies a 12-digit membership number and email against a private
Cloudflare D1 database through the Worker in `worker/`. No member records belong in this
repository. Until the Worker is deployed, the database is populated, and its URL is set
in `js/config.js`, renewal verification will report that it is unavailable.

1. Install Node.js/npm, then authenticate with `npx wrangler login`.
2. From the repository root, run `npx wrangler d1 create gurungsamaj-members` and copy
   the returned database ID into `worker/wrangler.toml` in place of `REPLACE_WITH_DATABASE_ID`.
3. Change to `worker/` and apply the schema with
   `npx wrangler d1 migrations apply gurungsamaj-members --remote`.
4. Create `worker/private-data/members.sql` locally with `INSERT INTO members
   (membership_number, email) VALUES (...);` rows, then import it with
   `npx wrangler d1 execute gurungsamaj-members --remote --file=private-data/members.sql`.
   Keep this file private; the directory is git-ignored.
5. Set a random private rate-limit key with `npx wrangler secret put RATE_LIMIT_SECRET`,
   then deploy from `worker/` with `npx wrangler deploy`.
6. Copy the deployed Worker URL into `membershipApiBase` in `js/config.js` and publish
   the site. The Worker returns only whether the number/email pair matched.

## Path to dynamic (reservations + payments)
The site is prepared so pages don't change much:
1. **Backend**: build an API (Node/Express, Django, or a BaaS like Supabase/Firebase) exposing
   `GET /events`, `POST /reservations`, `POST /membership`, `POST /checkout`.
2. **Wire up**: set `apiBase` in `config.js`; implement `reserve()` and `createCheckout()` in `api.js`.
3. **Payments**: use a hosted checkout (Stripe Checkout / PayPal) so card data never touches your
   server; confirm payment via webhooks, never from the browser.
4. **Add pages**: `reserve.html` (linked from event cards once `features.reservations` is true),
   `login.html` (`features.memberLogin`), plus an admin area.
5. **Needed for real users**: HTTPS, privacy policy/GDPR consent, capacity checks done server-side
   (event `capacity` field already exists), and email confirmations.
6. If pages multiply, consider moving to a framework (Astro, Next.js) — the data layer in `api.js`
   and the content in `data/` port over directly.

## TODO before launch
Replace placeholder text, committee names, contact details, event addresses, add real photos.
