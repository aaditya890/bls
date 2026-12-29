# BLS · Next.js website

## Local development

Use Node.js 22, run `npm ci`, copy `.env.example` to `.env.local` and start `npm run dev`. Set `MAINTENANCE_MODE=false` to preview the new homepage and keep `PUBLISH_SITE=false`. Restart after changing environment settings. Maintenance mode shows the homepage with booking enquiries and redirects the other public pages home. Only maintenance mode shows the animated notice after the finished sections. Add new sections after the hero and before the notice in `app/(public)/page.tsx`. The notice disappears when the site goes live.

Next.js builds public HTML and the sitemap ahead of time. The first request after 60 seconds serves the existing page and triggers a background refresh. If the database is unavailable during refresh, the last successful page stays available. Newly published treatment URLs can render on demand. Set publishing, domain and Supabase configuration before building. Rebuild if these settings change. The homepage is in `app/(public)/page.tsx`. Film, audio, booking and drawer controls live in `components/site` and `app/(public)/Navbar.tsx`. Static media goes in `public/bliss`. See [credits](CREDITS.md) for source details.

Edit the public phone, street address and email in **Website Management**. The local or hosting environment provides defaults until you save an override. `config/site.ts` validates them and derives WhatsApp, call links and the display address. `CONTACT_EMAIL` is the spa inbox for enquiries and structured data. Set `WEB_THEME` to `ivory` or `espresso` and `ADMIN_THEME` to `light` or `dark`. Under **Settings & Permissions → Admin theme**, choose Ivory, Espresso, Forest, Sage or Midnight. The browser remembers that choice for the workspace alone.

Page descriptions and the preview of the printed treatment menu live in `config/content.ts`. Preview includes active navigation and blocks search indexing. Maintenance mode keeps the main navigation disabled. When configured, Supabase is the source of published services, ordered by `display_order`. The public menu has a 60-second cache. Visitors can see earlier prices until the background refresh completes. Booking forms start with the rendered menu and refresh the names and slugs from `/api/service-options` on opening or focus. The database checks the selected service at submission. The admin workspace and appointment requests remain dynamic. Without database credentials the printed menu is used only for local preview or explicit offline tests. Keep credentials in ignored environment files, separate from deployment settings.

## Supabase and owner access

Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` on the server. For an empty project apply the numbered files in `supabase/` in order. [004_service_preferences.sql](supabase/004_service_preferences.sql) adds categories, ordering, optional extended prices, and service selection for pending requests. It seeds the supplied price list without replacing existing records. Apply [007_workspace.sql](supabase/007_workspace.sql) after 006 for the eight-module workspace, payment recording, published website content and staff permissions. Then apply [008_admin_scale.sql](supabase/008_admin_scale.sql) for paginated lists, search indexes and booking retry protection. Apply [009_panel_hours.sql](supabase/009_panel_hours.sql) after 008 for the extended hours in the admin panel. Then apply [010_panel_records.sql](supabase/010_panel_records.sql) for record corrections and admin-only deletion. Apply [011_admin_visits.sql](supabase/011_admin_visits.sql) after 010 to assign codes to existing records, link expenses to reusable names and enable editable visit details. After 011, apply [admin customer visits](supabase/20261223170130_admin_customer_visits.sql) to enable completed visits from Customers, fixed room numbers and staff roles. Apply [admin dashboard activity](supabase/20261223174625_admin_dashboard_activity.sql) to add totals and the weekly chart to the existing dashboard query. Then apply [admin split payments](supabase/20261223180008_admin_split_payments.sql) for Cash + UPI at booking and collection. Apply [extra charges](supabase/20261225180000_extra_charges.sql) after all the others for the owner's extra charges; until it has run, the panel says they are not switched on. Apply [staff tab permissions](supabase/20261226190000_staff_tab_permissions.sql) last. It gives View, Add, Edit and Delete for every tab separately and lets the Admin make a staff login from the panel. A staff login keeps what it could already do, and nobody is given a delete. Then apply [extra charges for staff](supabase/20261227010000_staff_extra_charges.sql), which lets the Admin open extra charges to a staff login. Then apply [payments on the visit's day](supabase/20261227140000_payments_on_visit_day.sql), which counts the money of a visit written down late on the day of the visit. Then apply [guests without a number](supabase/20261227190000_guest_without_number.sql), which lets the panel save a guest who gave no phone number. Then apply [deleting paid visits](supabase/20261227200000_delete_paid_visits.sql), which lets the Admin delete a visit together with its payments and extra charges. Apply each migration only once. The website does not need a service role key.

### Owner sign-in

The owner signs in to the workspace with an email and password. Its address is `adminPath` in `app/admin/path.ts`. To move it, change that line and rename the folder of the same name in `app/` and in `public/`, the path in `next.config.mjs` and the artwork in `app/admin/admin.css`. The rest of the code and the tests read it from there. The public site never links to it and `robots.txt` does not name it, but this repository does, so the login is what protects it. Keep public signups disabled. Use a confirmed email-only user in Supabase Auth and keep `ADMIN_EMAIL` separate from the public `CONTACT_EMAIL`. Supabase Auth manages the password. Replace the temporary password in **Change password** before exposing the site publicly.

Apply [006_owner_password.sql](supabase/006_owner_password.sql) after 005. This retires the old email challenge functions and adds private device registration. For a new project, generate a random 32-byte server secret, encode it as hex and store that value only in `ADMIN_SESSION_KEY`. Configure the same secret on the servers that share this owner registration. A fresh installation fails closed until a matching owner is provisioned.

To provision the intended user, set `bls_private.owners.user_id` to the confirmed Auth UUID, `login_email` to the lowercase Auth email, `session_key_hash` to the SHA-256 digest of the exact UTF-8 environment value as bytea, and `enabled` to true. Disable previous owners explicitly. To retrieve the digest locally without printing the secret, use the following command in the project directory.

```sh
node --env-file=.env.local -e "console.log(require('node:crypto').createHash('sha256').update(process.env.ADMIN_SESSION_KEY).digest('hex'))"
```

Pass the hex digest to PostgreSQL with `decode('<digest>', 'hex')`. Keep the raw key out of SQL, source control, public environment variables and client code.

An active, registered password session is required to access the workspace. Admins have full access. Staff accounts have access to their own sessions and password plus the tabs granted by the Admin. The app uses an HTTP-only, SameSite Strict cookie with a 12-hour maximum lifetime and enables Secure in production. The cookie never outlives the access token, so set the Supabase Auth JWT expiry to 12 hours as well; a shorter token ends the session sooner. `public.panel_access()` holds the same 12-hour window in the database. The app keeps refresh tokens out of the browser. **Active sessions** lists each device with its sign-in time in India and the time its window closes. Signing in again from the same browser ends the session it replaces, so a device nobody is on never stays in the list. **Remove** blocks that session in the database immediately. A visible admin page checks access every minute and on focus, and **Active sessions** refreshes itself while it is open. **Change password** verifies the current password, saves a new one and signs out all sessions.

### Shared appointments

The website and the workspace use `public.appointments`. Public visitors provide a name, mobile number, date and time in India. They can also choose a service. Its slug is stored on the same appointment record and preselected for the owner to confirm or change. The `request_appointment` function creates a pending row with source `website`. It grants no read access to the table. Repeat requests for the same active phone and start time do not create additional rows. Each number can submit up to three new website requests per hour.

Choose **Review and confirm** for a pending request. Select a treatment and duration, check the time and link the matching customer. The `panel_book` function updates the existing appointment and retains the **User created** badge. **Add appointment** creates a booked row with source `admin` and an **Admin created** badge. Both paths link a customer and store the treatment, menu duration, agreed amount and visit times. Prices are stored in paise. Staff allocation and availability checks remain manual.

## Release checklist
Check the supplied room photos, review excerpts and Google profile details. Verify services, address, brand, domain and phone. Set SITE_URL to the HTTPS origin, PHONE_E164 and STREET_ADDRESS. Set MAINTENANCE_MODE=false and PUBLISH_SITE=true only together with the verified production settings and rebuild. Verify canonicals, sitemap and structured data. Use `https://blisssparaipur.com` as SITE_URL. Attach both apex names and both www names to the same project with valid TLS. Use the DNS records supplied by the host. The app redirects the .in and www hosts to the .com apex with HTTP 308 and preserves each path and query. Avoid configuring a conflicting www redirect at the host.

Use the server Supabase settings for the launch menu. For optional Google integration, set `GOOGLE_SITE_VERIFICATION` to the URL-prefix property's HTML verification token and `GA4_MEASUREMENT_ID` to the real G- ID. Both integrations stay off in preview and maintenance. DNS verification is separate for a domain property. Confirm domain ownership and submit `https://blisssparaipur.com/sitemap.xml` after launch.

`robots.txt` allows everything except `/api/`, names the canonical host and points at the sitemap. The production sitemap includes the five main pages, privacy and booking terms, and one URL per published treatment. The gallery entry lists the fifteen full-size WebP photographs. All photos appear inline on the gallery page. Each has a smaller `-preview.webp` file for phones up to 540px wide. Keep the images in `public/bliss/gallery` and the `spaces` list in `config/content.ts` in sync. The first three entries are the reception, hallway and suite. Set `wide` for landscape photos. Keep the homepage tour separate. Service links share their treatment photo. Check that the published catalogue matches the menu before launch. The initial catalogue has 17 services and 25 duration and price combinations.

Every entry carries the date of the build and a crawl hint. `next.config.mjs` writes the date into the build, not the running server, because search engines ignore a `lastmod` that moves every time they look or every time a server starts. Google ignores the crawl hints.

The home page targets body massage and spa packages in Raipur. The services page covers pricing, and individual pages cover the selected treatment and duration. Contact and gallery pages identify Mahoba Bazar, spelled as the Google Business Profile spells it. The street saved in **Website Management** overrides `STREET_ADDRESS` and is what visitors and search engines read, so spell the area the same way there; `tests/sections.mjs` says so when it does not. Keep the phone, street and opening hours consistent with the Google Business Profile. Check the live domain in Search Console and submit `/sitemap.xml` after deployment. [Google local search guidance](https://support.google.com/business/answer/7091?hl=en) and [sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) cover these checks.

### What the treatment pages say

`config/guides.ts` holds the text under each treatment: what to expect, who it suits and what to know beforehand. It is matched by slug, so a treatment added in the panel works without it and simply has no such section until one is written. Names, prices and durations always come from the published menu; keep them out of that file, and keep health promises out too. The same file groups the treatments for **Choosing your massage** under the menu.

The footer of every page links to every published treatment, and the home page links to them from the therapies and the packages. The questions on the home and contact pages are the printed booking notes in `config/content.ts` plus two that `questions` in `lib/site.ts` writes from the live menu and the saved address: what a massage costs and where the spa is.

### Share pictures

A link sent on WhatsApp or social media shows a 1200×630 picture from `public/bliss/share`, one per treatment and `home.jpg` for the rest. `node scripts/share-images.mjs` draws them from a site running on port 3478. Run it again when a treatment gets a new name or photo, or when the opening hours change. A treatment that has none shares its own photo.

### Structured data and local search

Published pages carry one `@graph` each. The home page describes the website, the `DaySpa` and the frequently asked questions. The spa record holds the name, street, Raipur and Chhattisgarh, the postcode, the map coordinates, the Google profile, the daily 11 AM to 10 PM hours, the accepted payment methods and a price range read from the published menu. Inner pages repeat the spa under the same `@id`, add a breadcrumb back to the home page, and describe themselves: the services page lists every published treatment as an offer, the gallery lists its photographs, and the contact page repeats the questions. Google stopped showing FAQ results in May 2026, so the questions are there for visitors and for assistants that read the page. Treatment pages keep their `Service` record, one offer per duration, and a three-step breadcrumb.

The spa record deliberately carries no `aggregateRating`. The stars and reviews on the page come from the Google Business Profile, and Google asks sites not to mark up reviews they did not collect themselves. The rating belongs on the Google listing, where it already shows in local results. `tests/seo.mjs` fails if a rating appears.

Each page also carries `geo.region`, `geo.placename`, `geo.position` and `ICBM` tags for local directories that never read JSON-LD. The coordinates, postcode, hours and rating live in `googleProfile` in `config/site.ts` and were taken from the Google listing. Update them there when the listing changes.

### Icons, manifest and the 404

`app/icon.svg` is the favicon that search results and browser tabs use, `app/apple-icon.png` is the 180px iOS home-screen icon, and `app/manifest.ts` serves `/manifest.webmanifest` so Android can install the site. The manifest points at `icon-192.png`, `icon-512.png` and `icon-maskable.png` in `public/bliss`. All of them are the Bliss "B" in `#ffe5bd` on `#382013`, taken from the mark in `components/site/Brand.tsx`. Regenerate the PNGs from the same path if the mark changes, and keep the maskable one smaller so Android can crop it to any shape.

A mistyped address answers HTTP 404 with `noindex`. Single-segment addresses and unknown treatment URLs reach `app/(public)/not-found.tsx`, which keeps the header, the footer and links to the menu, the rooms and the phone number. Anything deeper reaches `app/not-found.tsx`, which stands alone with no fonts or layout. Next streams the body of the first one to the browser, as it does for its own default 404 on a dynamic route, so `tests/seo.mjs` checks the status, the title and the `noindex` tag while `tests/pages.mjs` checks what the page says.

### Caching and headers

Files under `/bliss` are served with a thirty-day cache and a year of `stale-while-revalidate`, so returning visitors re-download no photography, film or audio. Their names stay the same across releases, so rename a file when a replacement has to reach everyone at once. Every response carries `X-Content-Type-Options: nosniff` and `Referrer-Policy: strict-origin-when-cross-origin`; the workspace keeps its stricter set. Set HSTS at the host, not here, and only once all four domain names serve valid TLS.

The home page asks for `/bliss/flow.jpg` up front. It is the poster of the first hero film and the largest thing painted above the fold, and a video poster is not found by the browser's preload scanner.

## Admin panel scope

Sign in to the workspace. The dashboard uses Raipur local time. Today’s appointments and the chart exclude cancellations and missed visits. **Completed today** opens the visits scheduled today with Completed status. Pending requests cover all dates. **Today’s revenue** is the money counted on today, the same figure as the last day of the money chart, extra charges included for whoever may see them.

| Module | Scope |
| --- | --- |
| Dashboard | Customer and appointment totals, seven days of appointments and completions, pending requests, today’s schedule and expenses, fourteen days of money collected against money spent, the payment mix and the top services of the last 30 days |
| Appointments | Shared website and manual bookings, source and status badges, customer lookup for repeat visits, and extra charges for the owner |
| Customers | Search by name or phone, view contact details, visit history and completed visit count |
| Services & Packages | Treatments, packages, durations, sessions in a package, prices and publication on the website |
| Staff Management | Add, view and edit staff profiles, assign appointments and optionally record salary and salary date |
| Expenses | Manage groups and expense names, record amounts, remarks and time in India |
| Website Management | Announcement bar, reviews and contact details only |
| Settings & Permissions | Account settings, active sessions and access for the two roles, Admin and Staff |

### Visits and payments

Use **Customers → Add customer & visit** or **Add revisit** to save a completed visit. Choose a start time up to the current minute in Raipur. Admins can enter past dates. Staff can enter visits for today. The out time defaults to 45 minutes later and can be edited. An earlier out time means the next day. Expand a customer row to see its actions. In Appointments and visit history, use the eye button after Status to view or manage a visit. In and out times use the 12-hour clock in IST. A +1 marks an exit on the next day.

Use **Appointments → Add appointment** for a visit on any date, past or ahead, or **Walk-in now**. A staff login can choose today or later. Any hour is accepted. Midnight belongs to the following calendar date. The public form still closes at 10 PM. Choosing a treatment fills the menu price. Adjust the amount for that visit as needed. Rooms run from 01 to 10. Only active staff with the Therapist job title appear in the therapist list.

**Payment type** has to be chosen on every new visit, on any date: Cash, UPI, Card or **Cash + UPI**. A visit with an amount of ₹0 needs none. **Not paid yet** is offered only when confirming a website request. The phone number is optional. A guest without one gets a customer record of their own, even when another guest has the same name, so pick a returning guest from the search. A website request always has a number. Enter Cash and UPI separately. Editing one leaves the other unchanged. If a ₹1,999 treatment was agreed at ₹1,800, enter ₹1,000 Cash and ₹800 UPI. Select **Use ₹1,800 as visit amount** or enter ₹1,800 in **Visit amount**. The menu price stays the same. Both receipts save together. The appointment row shows the agreed amount and the recorded Cash and UPI totals. Select the eye button for treatment and payment details. To enter a payment later, use **Record payment** on the appointment or in customer history. This records the outstanding balance against that visit. The panel does not charge customers or issue refunds. Cancelling a visit preserves its payments.

**Today’s schedule** on the dashboard has room for six visits. On a fuller day the ones still to come are shown first and the completed ones make room. **View all** opens the whole day.

The dashboard counts a payment on the day it was taken. When a visit is written down on a later day, a payment entered along with it that day counts on the day of the visit.

### Extra charges

What a guest pays on top of the treatment is an extra charge. In **Appointments** the owner, or a staff login with **Visit Plus**, types a short key in the search box to bring out a ₹ button beside every eye button. It opens the extra charges of that visit: add, edit or delete one as Cash, UPI or **Cash + UPI**, with the service amount, the extra charge and their total underneath. A dot marks a visit that already has one. **Hide extra charges**, beside the refresh button, puts the buttons away again. A second key opens a summary of every extra charge. It starts on all time, and narrows to today, the last 7 days or the last 30 days. Both keys are set in one line, `extraKeys` in `app/admin/Schedule.tsx`, and the tests read them from there. Begin a key with a symbol such as `/`, because the start of a key is never searched for, and do not let one key be the start of the other.

The keys keep the screen tidy at the counter and protect nothing. Access follows the login: every action in `app/admin/chargeActions.ts` and the row rule on `public.extra_charges` ask for the owner or for a permission of their own, so any other staff login sees no button, no amount and no summary even when it knows the keys. The Admin gives View, Add, Edit and Delete separately with **Visit Plus** under **Settings & Permissions**, where all four are off until they are ticked. In the database they are `charges`, `charges_add`, `charges_edit` and `charges_delete`. Anyone signed in as Admin is the owner here, so give each staff member a login of their own.

Extra charges are income and count in the owner's money collected, payment mix and top services, and in the same totals for a staff login with **Visit Plus**. The totals on any other staff login are the payments alone. A charge counts on the day of its visit, or on the day it is entered when the visit is still ahead. When the Admin deletes a visit, its extra charges go with it and leave these totals. A staff login cannot delete a visit that has any.

### Correcting entries

Use **Edit appointment** to correct the date, times, treatment, agreed amount, room or therapist. A price change leaves existing receipts intact. If one full payment was entered incorrectly, an Admin can explicitly correct it to match the new total. Otherwise, the amount cannot fall below the money already recorded. Changes to a linked guest’s name or number appear throughout their history. For a pending request, edit the contact details, time or preferred service and set the agreed amount during confirmation.

Only admins can correct or delete a payment. Other records can be deleted by an Admin, or by a staff login with **Delete** for that tab. When the Admin deletes an appointment, its payments and extra charges are deleted with it and leave every total. A staff login cannot delete an appointment that has either. On a booked, in-progress or completed visit, use **Split payment** to divide a single payment, or **Edit split** to change the two shares while keeping the paid total fixed. Use the pencil and trash icons next to the payment for entry errors only. Removing the entry changes the recorded balance. It never refunds money.

Deletion requires confirmation and is permanent. To keep an appointment and its payments in the history, cancel it instead. Appointments keep the linked customer, service and staff records in place. For a service or a staff profile with history, turn off its active checkbox. Deactivate profiles that have a linked login. Move linked expenses before deleting an expense name. Move linked names before deleting a group. Deleting the announcement also switches off the bar. Required contact details remain editable.

### Returning customers

Search by name, phone or code. Customer numbers start at 1000. Appointment codes look like `APT-001`. Match the displayed phone number to the guest. **Add revisit** links the completed visit to that customer. When confirming a website request, link the original request to the selected profile and preserve its source. Keep each appointment in the customer's history with its date, treatment and status.

Count each completed appointment once, including the first visit. Pending, booked, in-progress, cancelled and no-show appointments do not increase the visit count.

### Working with long lists

Appointments, customer history, the guest directory, staff and expense entries show 10 records per page. Service lists, lookup lists and permissions keep their 20-record pages. Appointments, customer history, expenses and the guest directory continue from the last timestamp and ID. Directory pages and session lists use bounded database ranges. Search and filter changes restart the list. Public menu choices are cached. Supabase checks availability and rates again on save.

During a save, leave the dialog open. If the connection drops, check the list before starting another entry. Retrying the same open form reuses its unique ID. A newly opened form represents a new transaction. Payment recording checks the remaining balance while holding the appointment lock.

### Expense entry

Expand **Expense groups** and create a group such as Supplies. Under **Expense names**, link a name such as Massage oil to that group. Use **Add expense** to choose a name and enter the amount, optional remark, date and time. Groups, names and entries have separate codes such as `GRP-001`, `NAM-001` and `EXP-001`. Moving an expense name to another group also moves its entries.

### Staff access

The existing owner is the Admin and every login made here is Staff. Adding a staff profile alone does not enable sign-in. Open **Settings & Permissions → Permissions** next to the profile, enter an email, type or generate a password, tick what that person needs and choose **Create login**. Nothing has to be set up in Supabase first.

The password is shown while it is being set and once more after saving. From then on only its bcrypt hash exists, so nobody can look it up again. If it is forgotten, open **Permissions** and set a new one. Staff can change their own under **Change password**.

| Tab | View | Add | Edit | Delete |
| --- | --- | --- | --- | --- |
| Dashboard | Totals and the weekly chart | | | |
| Appointments | Visits and the payments on them | New bookings and walk-ins | Confirm a request, reschedule, cancel, assign, record a payment, correct details | Visits without a payment |
| Customers | Directory and visit history | A customer with a visit, or a revisit | Name and phone | Customers without visits |
| Services & Packages | The menu | A treatment or package | Prices, durations, publication | Treatments without visits |
| Staff | Profiles, including salaries | A profile | A profile | Profiles without visits or a login |
| Expenses | Entries, names and groups | All three | All three | All three |
| Visit Plus | Extra charges on visits and their totals | An extra charge | An extra charge | An extra charge |
| Website | Reviews, announcement and contact details | A review | All three | Reviews and the announcement |

Add, Edit and Delete bring View with them, and clearing View clears all three. The page hides what was not given, each save checks it again on the server, and the database checks it once more, so a request sent some other way is refused too. Appointments and Customers read the same records, so the database lets either View read them and the panel decides which tab opens. Changing permissions, setting a new password or deactivating a staff member invalidates that member’s current sessions. **Visit Plus** brings View for Appointments with it as well, because the charges sit on the visits. Payment corrections and granting access are restricted to the Admin.

`set_staff_access` writes the new login straight into the Supabase Auth tables, so the website still does not need a service role key. Supabase does not document that as a way to add users. After a Supabase Auth upgrade, check that a new staff login can sign in.

Keep gallery photos in the static website files. Room management, offers and memberships are outside this scope.

## Tests
npm run build and npm test for compilation and types. bash tests/session.sh requires local PostgreSQL tools and uses a disposable mock auth schema. It exercises historical migrations 001–004 and checks their original owner access, payment links, duplicate handling and both booking paths. `bash tests/schema.sh` applies every migration in order to a disposable cluster and checks the twelve-hour signed-in window, the device list, revocation, that extra charges add up and reach only the owner and a login that was given them, that every read, write and delete is refused without its own permission, and that a staff login can be made, given a new password and switched off. With the preview production server on port 3478, run `MAINTENANCE_MODE=false node tests/preview.mjs` and `node tests/motion.mjs` with Chrome installed. For a maintenance build, run only `node tests/preview.mjs`.

Run `node tests/pages.mjs` for the navigation, gallery, menu filters, detail pages and booking dialog. Run `node tests/sections.mjs` for the lower sections, contact shortcut and footer. Run `node tests/seo.mjs` to check the preview indexing guard, the icons and the manifest. For the live checks, set `TEST_ORIGIN` to the server to test and `TEST_CANONICAL_ORIGIN` to its public HTTPS origin without a trailing slash. The SEO test reads the sitemap and checks each page without client JavaScript: canonicals, unique titles and descriptions, the structured data for every kind of page, the geo tags, the sitemap dates, the media cache header and the 404s. Build with `PUBLISH_SITE=true` for that run; `node tests/motion.mjs` needs the preview build instead.

Run `tests/split-payments.sql` only in a disposable, fully migrated test database with a registered test admin and the original Potli massage price. It checks separate receipts, duplicate collection, exact totals, stale corrections and access permissions.

Run `node tests/release.mjs` to check redirects, 24 canonical URLs, Google tag configuration and 25 rate options against the printed menu. Run `node tests/service-booking.mjs` to test cold page requests and booking against a local stand-in for Supabase. Set `TEST_REVALIDATION=1` for the longer test that waits for the cache interval and checks an outage followed by a service update. Run `node tests/owner-booking.mjs` to test all eight modules with simulated Supabase responses, including walk-ins, revisits, payment methods, extra charges, permission boundaries, password changes and session revocation. It also exercises a 10,000-row fixture, repeated submissions, lost replies and pagination during inserts. These three scripts build isolated copies under `.next` and clean them up on exit.
