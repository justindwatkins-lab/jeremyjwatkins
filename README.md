# jeremyjwatkins.com

Website for *Proverbial Apologetics* by Jeremy J. Watkins. Built with Astro and hosted on Cloudflare Workers (free plan).

## What's in here
- **Pages:** Home, The Book, Articles (blog), About, Contact
- **Blog editor:** `/admin` — sign in, write, preview, publish, unpublish, delete
- **Newsletter signup** → saved in the database, confirmation email through Resend (double opt-in)
- **Contact form** → saved in the database and emailed to the contact address
- **Admin → Subscribers / Messages** — see signups and messages, download subscribers as CSV

## Things to fill in (all in `src/site.config.ts`)
- `contactEmail`, `newsletterFrom`, `replyTo` — currently dummy `@example.com` addresses
- `paperbackUrl`, `ebookUrl` — currently `#`
- Replace the placeholder PDFs in `public/downloads/` (`chapter-1.pdf`, `mat-reflections-study-sheet.pdf`)

## Cloudflare build settings
Workers & Pages → `jeremyjwatkins` → Settings → Build: **Build command** `npm run build`, **Deploy command** `npx wrangler deploy`. If a build fails on the Node version, add a build variable `NODE_VERSION` = `22`.

## One-time Cloudflare setup
1. **Admin password.** Workers & Pages → `jeremyjwatkins` → Settings → *Variables and Secrets* → Add → type **Secret**, name `ADMIN_PASSWORD`, value = a long password. Optionally add a second secret `SESSION_SECRET` (any long random text). Then redeploy (Deployments → Retry, or push any change).
2. **Database.** `wrangler.jsonc` asks Cloudflare to create a D1 database named `jeremyjwatkins-db` on the first deploy. Tables and the four sample articles are created automatically the first time the site is visited. If the first deploy fails with a database error, create it by hand: Storage & Databases → D1 → Create → name `jeremyjwatkins-db`; copy its ID into `wrangler.jsonc` as `"database_id": "..."` inside the `d1_databases` entry.
3. **Email (later, once the real domain exists).** In Resend, add and verify the domain, create an API key, then add it as a Secret named `RESEND_API_KEY`. Update `newsletterFrom` to an address on that domain. Until then, signups and messages are still saved and visible in Admin.

## Changing the web address later
When jeremyjwatkins.com is ready: Workers & Pages → `jeremyjwatkins` → Settings → Domains & Routes → Add → Custom domain. Then change `SITE_URL` in `wrangler.jsonc` to `https://jeremyjwatkins.com`.

## Running it on your own computer (optional)
Needs Node.js 22.12 or newer.
```
npm install
cp dev.vars.example .dev.vars     # then edit the password
npm run build && npx wrangler dev
```

## Notes
- Posts are written in simple Markdown; the editor has a toolbar and a Preview tab.
- Raw HTML typed into a post is shown as plain text (not run), for safety.
- Blog images are not supported yet (would need Cloudflare R2). Link to hosted images for now.

## Newsletters and pictures

- **Admin → Newsletters**: write in the same editor as blog posts, add pictures with the **Picture** button (resized automatically, stored in the database), Preview shows the email as readers see it, **Send test** emails one address, **Send newsletter** goes to every confirmed subscriber via a Resend broadcast.
- Before sending: set `mailingAddress` in `src/site.config.ts` (required in marketing email), verify the domain in Resend, and add the `RESEND_API_KEY` secret.
- Free Resend plan: 100 transactional emails/day (each new signup uses 2); broadcasts have no daily cap up to 1,000 contacts.
- Signup sources: `home-newsletter` (newsletter only) vs. the free-chapter forms (send the two PDFs from `public/downloads/` after confirmation).

## Unsubscribing

Every newsletter ends with an Unsubscribe link (Resend handles the page and stops further sends). To also remove the person from the Subscribers list in Admin, add a Resend webhook:
1. Resend → **Webhooks → Add Webhook**, URL `https://jeremyjwatkins.com/api/resend-webhook`, event **contact.updated**.
2. Copy its signing secret (starts with `whsec_`) and add it in Cloudflare as a Secret named `RESEND_WEBHOOK_SECRET`, then redeploy.
Admin → Subscribers also has a **Remove** button per person.

## Book link and click counting

The Amazon address lives in `src/site.config.ts` (`amazonUrl`). Every "Buy on Amazon" button points at `/go/amazon?from=<place>`, which records the click (time and button only, no personal data) and redirects to Amazon. Admin → **Book Clicks** shows totals and a 14-day chart. Counts clicks, not sales.
