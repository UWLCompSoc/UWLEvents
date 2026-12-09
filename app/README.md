# Events at UWL app

The events platform for the University of West London community: SvelteKit, TypeScript and Supabase. While UWL approval is pending, the Computing Society can operate it as an independent student-run platform. It builds to plain static files for hosts such as Cloudflare Pages, Vercel or Netlify. Set `PUBLIC_ORGANISATION_MODE=university` and use university-approved branding/providers only if UWL later approves an official University deployment.

## What v1 does

**Students and guests**
- Home page with the "This term at a glance" timeline, upcoming events and a featured hackathon
- Explore with search and filters for kind, date, format, and school or society. Follow schools and societies
- Event pages with agenda, speakers and skills. Hackathons and competitions also show team size, checkpoints and judging criteria
- Free tickets with capacity, a waitlist that moves people up automatically, and optional organiser approval (university auto-confirmation is an optional mode)
- Signed QR tickets, saveable ticket images for offline access, per-event calendar downloads, subscribe to all events or a host, and a private feed for your confirmed tickets
- Hackathon and competition teams: create a team, share an invite code or link, request to join, manage team details, and transfer captaincy. Confirmed places and the event’s team limit are checked by Supabase
- My tickets, organiser updates, a profile and a skills record built from attended events
- Event attendee directories for confirmed guests who opted in, without exposing contact details
- Careers fairs with exhibitor profiles, meeting slots and attendee requests
- Downloadable JSON attendance passport built from checked-in events and their skills
- Anonymous post-event feedback for attendees who checked in
- Opt-in academic-year skills leaderboard and revocable public passport links, with LinkedIn sharing
- Automatic recap pages for past events, with optional organiser-written summaries
- Signed Open Badges 3.0 attendance credentials, public signature verification, LinkedIn profile links and credential revocation
- Registration status emails, judge invitations and opt-in event announcements through the mail Worker
- Sign in with GitHub, Google or an email link; university Microsoft sign-in is optional
- Light and dark themes. Works on phones

**Studio (organisers)**
- Overview with numbers and a to-do list
- Create and edit events, including banner and logo uploads (resized in the browser)
- Registrations: confirm, waitlist or decline people, search them, export to CSV
- Import a Luma guest-list CSV, issuing tickets to verified accounts and matching other guests when they verify their email
- Check-in: camera QR scanner, typed codes and guest search. Keeps working offline and syncs when the connection is back
- Installable PWA app shell: event and Studio routes load offline after first visit; check-in uses the locally saved event and guest roster
- Updates to everyone, confirmed guests or the waitlist
- **Competition setup** for hackathons and competitions: each organiser sets the maximum team size, submission deadline, checkpoints and weighted judging criteria. None of it is hard-coded
- **Auto-match teams**: attendees opt in, then organisers review a skill-balanced preview before creating teams
- **Project submissions**: teams save drafts and submit a project before the deadline; organisers review entries in Studio and submitted projects appear on the public event page
- **Judging and scoring**: event-scoped judge invitations, private weighted scorecards, conflict declarations and normalised organiser results
- **People’s choice**: confirmed attendees get 25 quadratic-voting credits per event; vote counts appear in the public showcase
- **Live Q&A and polls**: confirmed attendees can post and upvote questions, or vote in organiser-run polls; organisers can moderate and answer questions
- **Projector live screen**: event countdown, public updates, top audience questions and poll results refresh automatically
- **Careers fair meetings**: organisers manage exhibitor slots and review meeting requests; confirmed attendees can request and cancel meetings
- **Event follow-up**: organisers can review anonymous feedback and publish public event recaps with attendance and rating totals
- Student organisers' events wait for admin approval. Admins can approve them or ask for changes
- Any signed-in user can submit an independent event for admin approval without being assigned to a society or other host
- Team and roles: invite organisers, student organisers, check-in volunteers and judges

Email requires migration `18_email_delivery.sql` and a deployed Cloudflare Worker. Community deployments can use Resend with a society-controlled verified sender domain; University deployments can use an approved Microsoft Graph mailbox. The app still works with email sending disabled, using in-app tickets and updates. See [`../workers/email/README.md`](../workers/email/README.md).

### Community or University mode

The event scope defaults to the University of West London, with the Computing Society shown as the independent operator. Set `PUBLIC_ORGANISATION_NAME`, optionally `PUBLIC_PLATFORM_NAME`, and `PUBLIC_BRAND_LOGO_URL` for the operator identity. Keep `PUBLIC_ORGANISATION_MODE=society` while community operated. University Microsoft sign-in can be enabled separately by adding `azure` to `PUBLIC_AUTH_PROVIDERS` after Microsoft Entra is configured in Supabase; this does not change the operator identity or branding. After University approval, set `PUBLIC_ORGANISATION_MODE=university` and configure the approved organisation name/platform name/logo. Match the organisation name in the calendar Worker, badge issuer (`BADGE_ISSUER_NAME`) and mail Worker (`EMAIL_ORGANISATION_NAME`). These are public display settings; never place credentials in them.

## Run it locally

You need Node.js 20 or newer, and a Supabase project set up with the SQL in [`../supabase`](../supabase/README.md).

```bash
cd app
cp .env.example .env      # then paste your Supabase URL and anon key
npm install
npm run dev               # http://localhost:5173
```

Without a `.env` file, the app opens a page with setup steps instead of failing.

Other commands:

```bash
npm run check     # type and accessibility checks
npm run build     # static site in build/
npm run preview   # serve the build locally
```

The build generates a service worker that caches the app shell and route bundles. Browsers can offer **Install app** or **Add to Home Screen** after the first online visit. Offline check-in requires the organiser to open the event and load its guest list while online first; queued scans remain on that device until they sync. The service worker does not cache Supabase requests. Signing out clears the locally cached Studio role and event metadata; the existing check-in roster and queued scans remain on that device so they are not lost before syncing.

## Deploy

The build is a single-page app: `build/index.html` handles every route.

### Vercel

1. Import the repository in Vercel and set **Root directory** to `app`.
2. Framework preset: SvelteKit or Other. `vercel.json` already sets the build command, output folder and route rewrites.
3. Add the environment variables `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY` and `PUBLIC_AUTH_PROVIDERS`.
4. If the Open Badges Worker is deployed, add `PUBLIC_BADGE_WORKER_URL` and rebuild after deploying the Worker.
5. Deploy, then add `https://<your-domain>/auth/callback` to Supabase's redirect URLs.

### Cloudflare Pages

1. Create a Pages project from the repository.
2. Root directory `app`, build command `npm run build`, output directory `build`.
3. Add the same environment variables, and set `NODE_VERSION` to `20` or later.
4. Pages serves `index.html` for unknown routes automatically.

### Any other static host

Run `npm run build` with the environment variables set, upload `build/`, and configure the host to serve `index.html` for any path that isn't a file.

For calendar subscriptions, set `PUBLIC_ICS_FEED_URL` to the deployed Worker URL in the app's build environment. See [`../workers/ics/README.md`](../workers/ics/README.md) for Worker deployment and free-tier limits.

## Where things are

| Path | What it is |
| --- | --- |
| `src/app.css` | Design tokens and shared styles, ported from the prototype's v6/v7 styles |
| `src/lib/supabase.ts` | Supabase client and config check |
| `src/lib/api.ts` | Every database call in one place |
| `src/lib/auth.svelte.ts` | Signed-in user, profile and roles |
| `src/lib/components/` | Shared pieces: event cards, the term timeline, ticket, QR scanner, modal |
| `src/lib/studio/` | Studio forms and event tabs |
| `src/routes/(public)/` | Public pages |
| `src/routes/studio/` | Studio pages |

## Dependencies

| Package | Why |
| --- | --- |
| `@supabase/supabase-js` | Database, sign-in and storage client |
| `qrcode-generator` | Draws ticket QR codes (MIT, same library as the prototype) |
| `jsqr` | Reads QR codes in browsers without the built-in BarcodeDetector (Safari, Firefox) |
| `@fontsource-variable/instrument-sans` | Self-hosted Instrument Sans font (SIL OFL) |

## Known issue

`npm audit` reports advisories against SvelteKit 2. They affect server-side rendering features, which this static app doesn't use. Upgrading to SvelteKit 3 needs Node.js 22.17 or newer. Do it once your machine and host are on Node 22.
