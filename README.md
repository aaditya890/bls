# BLS · first milestone
Run npm ci, npm run dev. The unconfigured preview has sample services and disabled admin sign-in. One business per deployment and Supabase project for now. Use independent WEB_THEME (clay/jade) and ADMIN_THEME (dark/light). Do not publish the preview.

## Staging
Copy .env.example to .env.local. Use a fresh Supabase project. Review and apply supabase/001.sql via SQL editor. Disable public signups. Configure the project URL and publishable key only. Provision an owner through trusted Supabase Auth administration, complete verified TOTP enrollment in a trusted enrollment flow, and add the verified user UUID to bls_private.owners via SQL. Enrollment and password reset UI are pending. The owner screen only manages the owner's own sessions. Only the access token is stored in an HTTP-only cookie. Hard cap 15 minutes from session creation, no refresh. Revoke denies CRM access in the database, not a global Supabase token deletion. Apply active_owner() to all future privileged database operations. No real customer data until live MFA, password recovery, rate limiting, auditing and role checks pass.

## Release checklist
Replace sample text and gallery, verify services, address, brand, domain and phone. Set SITE_URL to the HTTPS origin, PHONE_E164 and STREET_ADDRESS. Only set PUBLISH_SITE=true on the production deployment and rebuild. Verify canonicals, sitemap and structured data. GA4, Search Console, domain and hosting setup remain pending. Planned CRM modules are dashboard, appointments, customers, services, staff, reports and settings.

## Tests
npm run build and npm test for compilation and types. bash tests/session.sh requires local PostgreSQL tools and uses a disposable mock auth schema. With the preview production server on port 3478, run node tests/preview.mjs with Chrome installed.
