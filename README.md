# BLS · Next.js website

## Local development

Use Node.js 22, run `npm ci`, copy `.env.example` to `.env.local` and start `npm run dev`. Set `MAINTENANCE_MODE=false` to preview the new homepage and keep `PUBLISH_SITE=false`. Restart after changing environment settings. Maintenance mode shows the homepage with booking enquiries and redirects the other public pages home. Both preview and maintenance show the animated notice after the finished sections. Add new sections inside `HomeSections` in `app/(public)/page.tsx`. The notice disappears when the site goes live.

The App Router renders the public pages on each request. The homepage is in `app/(public)/page.tsx`. Film, audio, booking and drawer controls live in `components/site` and `app/(public)/Navbar.tsx`. Static media goes in `public/bliss`. See [credits](CREDITS.md) for source details.

Edit business details in the local or hosting environment. `config/site.ts` validates them and derives WhatsApp, call links and the display address. Empty email and street fields are optional for previews. Set `WEB_THEME` to `ivory` or `espresso` and `ADMIN_THEME` to `light` or `dark`. Browser theme choices apply to the website only.

Page descriptions and the illustrative treatment menu live in `config/content.ts`. The preview disables navbar links and search indexing. The published site uses only published Supabase rows. Keep credentials in ignored environment files, separate from deployment settings.

## Staging
Copy .env.example to .env.local. Use a fresh Supabase project. Review and apply supabase/001.sql via SQL editor. Disable public signups. Configure the project URL and publishable key only. Provision an owner through trusted Supabase Auth administration, complete verified TOTP enrollment in a trusted enrollment flow, and add the verified user UUID to bls_private.owners via SQL. Enrollment and password reset UI are pending. The owner screen only manages the owner's own sessions. Only the access token is stored in an HTTP-only cookie. Hard cap 15 minutes from session creation, no refresh. Revoke denies CRM access in the database, not a global Supabase token deletion. Apply active_owner() to all future privileged database operations. No real customer data until live MFA, password recovery, rate limiting, auditing and role checks pass.

## Release checklist
Replace sample text and gallery, verify services, address, brand, domain and phone. Set SITE_URL to the HTTPS origin, PHONE_E164 and STREET_ADDRESS. Set MAINTENANCE_MODE=false and PUBLISH_SITE=true only together with the verified production settings and rebuild. Verify canonicals, sitemap and structured data. GA4, Search Console, domain and hosting setup remain pending. Planned CRM modules are dashboard, appointments, customers, services, staff, reports and settings.

## Tests
npm run build and npm test for compilation and types. bash tests/session.sh requires local PostgreSQL tools and uses a disposable mock auth schema. With the preview production server on port 3478, run `MAINTENANCE_MODE=false node tests/preview.mjs` and `node tests/motion.mjs` with Chrome installed. For a maintenance build, run only `node tests/preview.mjs`.
