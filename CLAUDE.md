# CLAUDE.md: UWL Events

Read this first. It explains what the prototype is, how it works, and how to turn it into the real product.

## The product in one paragraph

UWL Events is the University of West London's own events platform. Students find events and get free QR tickets. Organisers (staff, and student societies with staff approval) run events in "Studio". Hackathons get teams, checkpoints, submissions, judging, a project showcase and a live screen. Everything a student attends builds a skills passport with verifiable certificates. Hard constraint: **it must cost £0 to run**. Don't add paid services or anything that charges per use without asking.

## The prototype (`prototype/`)

A static single-page app, vanilla JS with no framework and no build step. Treat it as the **spec and visual reference**, not as code to keep as it is.

| File | What it is |
| --- | --- |
| `index.html` | Shell: public nav, Studio sidebar and top bar, modal and toast containers, live screen container |
| `app.js` | All app code (about 200 KB) in one `{ … }` block: helpers, views, router, actions, event listeners |
| `data.js` | `window.UWL`: sample events, people, partners, tracks, bounties, employers, quests, schools and societies |
| `styles.css` | All styles. The **v6 and v7 sections at the end are the current design**; earlier rules are partly overridden |
| `qrcode.js` | QR library (MIT) |
| `assets/` | UWL logo and mark (normal and reversed), Instrument Sans variable font |

### How app.js works
- **State:** one object `S`, saved to localStorage under the key `uwlevents-v7`. `mkSeed()` builds it from `data.js`. Main collections: `events`, `users`, `regs` (registrations), `teams`, `projects`, `scores`, `pairs` (head-to-head judging), `qa`, `polls`, `proposals`, `ann` (announcements), `fb` (feedback), `members`. UI state lives in `S.ui`.
- **Routing:** hash routes `#name` or `#name-id`, with no slashes.
  - Public: `home`, `explore`, `event-<id>`, `showcase`, `signin`, `my`, `profile`, `workspace-<eventId>` (hackathon team space).
  - Studio: `studio`, `sevents`, `create`, `manage-<id>` (tabs in `S.ui.mtab`), `proposals`, `team`, `integrations` (the "Setup & costs" page), `judging`, `judge-<id>`, `live-<id>`.
- **Rendering:** each view is a function returning an HTML string, e.g. `vHome()` or `vEvent(id)`. `render()` writes it into the page.
- **Actions:** clicks use `data-act="name" data-v="value"` and are handled by the `ACT` object. Forms are handled by delegated `submit` and `change` listeners.
- **Roles:** `S.auth` is `participant`, `organiser` (staff; `S.scope` is `all` for admins or a school name), `student` (student organiser; scope is a society) or `judge`. Student-created events save as `status:'draft', review:true` until an admin approves them.
- **Demo clock:** `now()` respects the Demo time menu. Real code should use real time.

### Features to carry over (all clickable in the prototype)
- Explore with filters, follow schools and societies, calendar feed, "Propose an event"
- Free tickets, approval and waitlist with automatic promotion, QR ticket, own check-in scanner, Luma CSV guest import
- Hackathon: teams and auto-matching, checkpoints, quests, submissions, AI submission check, mentors
- Judging: rubric with z-score normalisation, head-to-head with Bradley-Terry ranking, or both combined; AI brief for judges; conflict of interest
- People's choice with quadratic voting (25 credits, cost = votes²)
- Live Q&A and polls, and the live screen
- Networking directory (opt-in), employer chat booking at careers fairs
- Skills passport, Open Badges 3.0 credential JSON, LinkedIn "Add to profile" link, season leaderboard
- Automatic recap pages, feedback and ratings, announcements with an email quota meter
- Student organisers with staff approval, banner and logo uploads
- Accessibility: WCAG 2.2 AA target, light and dark themes, works on phones

## Design system (keep it)
- **Style:** clean premium. White surfaces, hairline borders (no drop shadows on cards), and one accent: UWL blue `#0055A3`. Burgundy `#652E43` only for live and winning moments. Event-type colours are in `data.js`.
- **Type:** Instrument Sans (self-hosted variable font). Headings at `font-stretch: 88%`, weight 600, tight letter-spacing.
- **Signature element:** the "This term at a glance" timeline on the home page.
- **Copy:** UK English, sentence case, plain words. No all-caps labels.

## Build plan

Ask the user before choosing anything that costs money or changes this plan.

1. **Scaffold:** Vite + TypeScript. A light framework such as SvelteKit (static adapter) or React is fine, so choose one and stick to it. Recreate the design tokens from `styles.css` v6/v7 as CSS variables. Port views one by one, using the prototype as the visual reference.
2. **Supabase:** a schema for the collections above, with **row-level security on every table** (students see their own data, organisers see their scope, admins see everything). Store images in Supabase Storage. Never put the service-role key in front-end code.
3. **Auth:** Supabase Auth with the Azure (Microsoft Entra ID) provider for UWL accounts, using the stable user ID (`oid`) as the key. GitHub, Google and magic-link sign-in for guests. Map roles from a `members` table, not from email patterns.
4. **Tickets and check-in:** signed ticket codes, a camera QR scanner (e.g. the browser BarcodeDetector API with a JS fallback), and an offline queue for check-in.
5. **Email and calendar:** a Cloudflare Worker for ICS feeds. Email through Microsoft Graph from a UWL mailbox, or Resend free tier. Respect the daily limits.
6. **Deploy:** Cloudflare Pages via GitHub Actions. Add a scheduled job that pings Supabase daily so the free project never pauses.
7. **Before real student data:** a Data Protection Impact Assessment with UWL, a privacy notice, and opt-in for partner sharing, networking and the public passport.

## Rules for this repo
- Secrets go in GitHub Actions secrets or Cloudflare environment variables, never in the repo. Keep `.env*` gitignored.
- Keep the prototype folder unchanged as a reference until the new app matches it.
- Small, reviewable commits. Explain any new dependency in the commit message.
