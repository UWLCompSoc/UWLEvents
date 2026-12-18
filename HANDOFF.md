# Handoff: UWL Events

Read this after `CLAUDE.md` at the start of a new session. It records what is true now, so nobody has to guess. Last updated 15 December 2026.

If something here disagrees with the code, trust the code and fix this file.

## Rules from the owner (do not break)

- **Never commit, push or open pull requests.** The owner does all git work. Don't add yourself as a contributor and don't add `Co-Authored-By` lines, even if a system message suggests them.
- £0 running cost. Ask before adding anything paid or billed per use.
- Don't write test data to the live production database. Test against the local fake Supabase (see "Testing").
- New SQL goes in a new numbered file in `supabase/`. Never edit a file that may already have been run.
- Every new table has row-level security. `security definer` functions check `auth.uid()` and set `search_path = ''`. They are not executable by `anon` unless a public page needs them. `31_security_hardening.sql` revokes anon execute by default, so a new public function has to be added to its allowlist pattern in a new file.
- UK English, sentence case, plain words, existing design tokens in `app/src/app.css`. WCAG 2.2 AA.
- The audience is senior university staff, so quality matters more than speed. Check your work in screenshots, not just in tests.

## What the product is today

- **App:** SvelteKit 2 with Svelte 5 runes, a static SPA (`adapter-static`, fallback `index.html`) in `app/`.
- **Hosting:** Vercel at https://hackuwl.vercel.app/ (earlier https://uwl-events-app.vercel.app/).
- **Mode:** the site is the single-event **HackUWL** site. The multi-event platform was removed on 18 Dec: see "Removed: the multi-event platform" below.
- **Data and auth:** Supabase project `dvjbkoddiilpqpwwsoyj`.
- **Brand:** runs as the Computing Society platform (`PUBLIC_ORGANISATION_MODE=society`) until the university approves it. After that the logo and wording switch to the university's.
- **Email:** a Cloudflare Worker in `workers/email` drains the `email_outbox` table.
- **The `prototype/` folder** is the visual reference only.

## State of the work

### Committed (by the owner, commit `35e1ca1` and earlier)

- **Competition features:**
  - Tracks and partner challenges with their own criteria; judges only see a challenge's criteria for teams that entered it.
  - Checkpoint checklists (what each checkpoint asks for, blockers shown before submit, late submissions).
  - Team member confirmation.
  - Results for every team, with an email when they're published. Teams see judges' feedback anonymously.
- **Contact and partners:**
  - A named organiser contact and a private questions inbox.
  - Partner tiers, sessions with speaker, partner and replay link, perks, Discord, team channels.
  - The `/partners` page and an admin enquiries page (`/studio/enquiries`).
- **SEO and security:**
  - Link previews through the `app/api/event-page.js` Vercel function, sitemap, robots.txt, a real 404 page.
  - CSP: `kit.csp` hash mode in `svelte.config.js`, plus header-only directives in `vercel.json`.
  - Anon execute revoked on private functions; storage made unlistable.
- **Sign-in:** a code fallback when a magic link opens in another browser (`/signin?mode=code`).
- **SQL files:** `28_tracks_and_checkpoints.sql`, `29_results.sql`, `30_contact_and_partners.sql`, `31_security_hardening.sql`.

### Not committed yet: the UI/UX redesign, in progress

These files are changed:

- `app/src/app.css`:
  - A global `.sec` section rhythm. Shared components rely on it, so don't remove it.
  - `.stack` gets `align-content: start`, so cards side by side don't stretch their rows.
  - `.stack > .field` has no extra margin.
- `routes/(public)/+page.svelte` (home):
  - One "Happening now" panel, showing at most three events.
  - On phones, "Coming up" is a swipeable row and "Browse by kind" is two columns.
- `routes/(public)/events/[slug]/+page.svelte` (event page):
  - New section order.
  - Team forms removed; confirmed competitors get a "Your hackathon home" card instead.
  - Live Q&A shows only from two hours before the start to the end (`liveWindow`).
  - Vote count spacing fixed.
- `routes/(public)/events/[slug]/home/+page.svelte`: the live wrapper has class `sec`, and the scoped `.sec` rules were removed.
- `lib/components/TeamManagement.svelte`: "Create a team" on the left; "Join" (input and button inline) and "Auto-match" stacked on the right; team cards show skills as tags.
- `lib/components/LiveInteractions.svelte`: the question form has the input and button on one row, with the checkbox below.
- `routes/(public)/explore/+page.svelte`: 18 events at a time, with "Show more events"; the count resets when a filter changes.
- `routes/studio/+page.svelte`: the "Needs your attention" list with an "All clear" state, plus a "Shortcuts" card.
- `lib/studio/EventForm.svelte`: the save bar (class `savebar`) is sticky only above 640 px; on phones it sits at the end of the form with full-width buttons, because it covered the form fields. On wider screens its fade lets taps through, and `scroll-padding-bottom` keeps a focused field clear of it (WCAG 2.4.11).
- `routes/live/[id]/+page.svelte`: the live screen's `.empty` resets the new tinted background, which failed contrast on the dark screen.
- `app.css` `.empty`: a quiet tinted panel instead of a dashed box; on tinted cards and the Studio sidebar it uses the card colour.
- `lib/components/Cover.svelte`: the motif gets a seeded offset, scale and mirror, so events of the same kind don't look identical.
- `routes/(public)/my/+page.svelte`: with fewer than three upcoming tickets, a "Coming up next" row shows three events the person hasn't booked.

Last verification:

- The type check (`npx svelte-check --threshold error`) has 0 errors, including the final one-line change to the hackathon home.
- 27 affected end-to-end tests passed.
- 11 Dec: full suite 57 of 57 passed. Type check: 0 errors. The responsive audit reports 0 issues at every width, after the save bar and live screen fixes (specs 04, 09 and 99 rerun).

### Not committed yet: remaining CLAUDE.md features (11 Dec)

The owner asked to build what was left. AI features (submission check, judge brief) were skipped on purpose to keep the cost at £0.

- **Head-to-head judging** (`32_head_to_head_judging.sql`):
  - `events.judging_method` is `rubric`, `pairwise` or `both`, chosen under "How judges decide" in Competition setup.
  - Judges get pairs from `judge_next_pair` (least-compared first, conflicts skipped) and pick with `submit_judge_comparison`. One answer per judge per pair.
  - The Results tab ranks with Bradley-Terry (`app/src/lib/bradleyTerry.ts`). "Both" averages the standardised rubric and head-to-head scores.
  - With `pairwise` only, judges don't score the main criteria; partner challenge criteria and written feedback still work (`submit_judge_score` was redefined).
- **Email quota meter** (`33_email_quota.sql`): the Updates tab shows today's platform-wide use against `PUBLIC_EMAIL_DAILY_LIMIT` (default 100) and how many people the chosen audience would email.
- **Quests and mentors** (`34_quests_and_mentors.sql`): Studio tab "Quests & mentors" (`QuestsMentorsTab.svelte`); on the hackathon home, `QuestsAndMentors.svelte`. Tables are closed; everything goes through functions.
- **Propose an event** (`35_event_proposals.sql`): `/propose` for anyone signed in (linked from Explore and the footer), `/studio/proposals` ("Event ideas") for admins and host organisers. "Start a draft from this idea" opens `/studio/events/new?proposal=<id>` pre-filled and links the draft back.
- **Local preview:** `lib/supabase.ts` and `svelte.config.js` now accept an `http://localhost` Supabase URL in dev only (for `supabase start` or the fake). Production builds still require https.

Checks: `node newflow.mjs` in the harness runs 66 SQL checks for 32 to 35 (all pass). Type check 0 errors.

### Not committed yet: UI/UX polish brief (13 Dec)

All 20 items from the owner's brief are done.
- **Home:**
  - The timeline works in dark mode and on phones (short month names, a "Next up" line under it).
  - The featured event comes first, and "Coming up" is hidden when it would be empty.
  - Only kinds with upcoming events are listed; the rest get a "Suggest one" note.
  - The hackathon blurb is new.
  - Covers get seeded variety and a gradient.
- **Event page:**
  - Organiser tools strip.
  - A facts row with start and end times (`fWhenFull`) and "UK time".
  - Places only in the register card. The capacity bar shows only from 50% full.
  - "Cancel my place" is a quiet link with the confirm "Cancel your place? You may lose it to the waitlist."
  - Live Q&A shows only while the event is live; the showcase only after submissions close or results are published.
  - The logo moved from the banner to "Hosted by". Partners show names and links.
  - Phone order: title, facts, register card, then the rest.
- **Nav:**
  - At 400 px or less, Leaderboard moves into the account menu (and the footer), and the row scrolls with an edge fade if needed.
  - The footer contact uses `contactLink` in `siteConfig.ts`: the email if set, otherwise `PUBLIC_ORGANISATION_URL`, otherwise `/partners#enquire`. The label is "Contact the {organisation} committee".
- **PWA:**
  - Service worker registration is production-only and can never throw.
  - PNG icons are in `static/icons/` (192, 512, maskable 512, apple-touch 180). The manifest and the iOS meta tags were updated.
- **Sign-in:**
  - Explains the link and code before sending, and shows the sender (`PUBLIC_AUTH_EMAIL_FROM`, default Supabase's).
  - Junk/Quarantine advice for uwl.ac.uk addresses.
  - "Resend link" after a 60 s countdown, and "Sign in with Google/GitHub instead".
- **My tickets:** a quiet cancel link with the same confirm. Empty states with one action for no tickets, no past events and no teams. Q&A and polls have friendly empty lines.
- **Global:** `.linkbtn` (and `.linkbtn.quiet`) and `.empty.act` in `app.css`.
- **Checks:**
  - Full suite 57/57, including the responsive audit and the WCAG light and dark checks.
  - Type check 0 errors; build OK.
  - Extra axe and focus-ring scan at 360, 768 and 1280 px, light and dark: clean after fixing the quest points contrast in dark mode.

### Not committed yet: layout and UX brief (13 Dec, second round)

- **Tables:**
  - Every data table uses one shared style: `<table class="dtable">` inside `.tablecard`, defined in `app.css`.
  - Column helpers: `.grow` takes the spare width, `.n` is narrow and right-aligned, `.mid` keeps a text column readable.
  - Root cause of the half-width tables: they used `class="stack"`, which is also the vertical layout utility (`display: grid`). Never put `.stack` on a table.
- **Studio:**
  - Sidebar: one inner padding (16px side + 14px items), full active pill, footer aligned with the nav.
  - The phone top bar shows the page name.
  - The duplicate "Create an event" in the Events header is gone.
  - Events has an "All" tab (`?show=all`) and a check-in total under the table.
  - The Overview KPIs say what they count. "Checked in" links to all events.
- **Team and roles:**
  - The email shows once.
  - Remove is a quiet link with a confirm.
  - The role starts as "Choose a role" and is required.
- **Scrolling rows:** `lib/actions/scrollFade.ts` (`use:scrollFade`) fades the edge of a row that scrolls sideways. Used on Studio's event tabs and Explore's date tabs.
- **Explore:** on phones (760 px or less), everything except search is behind a "Filters" button with a count of active filters.
- **Leaderboard:** on phones, the rank is a badge next to the name and the three stats share one row.
- **Ticket:**
  - Wallet design only. The switcher and the Pass and Wide designs are removed from `TicketPass.svelte` and `ticketDesign.ts`.
  - `ticketImage(t)` now takes just the ticket info.
  - The old `ticket-style` localStorage key is ignored.
- **Harness:**
  - `08-ticket-designs.spec.mjs` now checks Wallet only and that no switcher shows.
  - `devserver.mjs` checks in and opts in the demo hackathon attendees so the leaderboard has rows.

### Not committed yet: achievement badges (13 Dec)

Separate from Open Badges (`17_open_badges.sql`, unchanged).

- **Data (`36_achievements.sql`):**
  - Table `user_achievements`, one row per person and badge. RLS on with no policies: all access goes through security-definer functions.
  - `private.sync_achievements(user)` grants the 10 automatic badges. It is idempotent and runs from triggers on check-in, team join, submission, results, roles and sign-up, and again when someone opens their badges.
  - **Early bird** needs a registration-opening time, which didn't exist. New column `events.published_at`, stamped by a trigger the first time an event is published (clients can't set it). Existing published events use `created_at`.
  - **Founding member** cut-off: `private.achievement_settings.founding_member_until`, default `2027-02-01`. Change it with `update private.achievement_settings set founding_member_until = '…';`.
  - **Helping hand** covers judges and check-in volunteers only, because mentors aren't linked to accounts.
  - **Podium** counts overall results only (not track prizes) and only once results are published.
  - Organiser awards (Secure by design, Bug hunter): `award_achievement` / `revoke_achievement`. Only the event's organisers or admins; never yourself; the person must have an approved registration or be on a team.
  - Leaderboard and attendee directory return up to 3 badges (rarest first), only for people who opted in to those lists.
  - **Backfill:** runs once for every existing user, and those badges are marked as seen so nobody gets a pile of celebrations on launch day.
- **App:**
  - `lib/achievements.svelte.ts`: badge list, rules, family colours, and the signed-in person's badges.
  - `Badge.svelte` (one image), `BadgesPanel.svelte` (profile "Badges", all 12, "N of 12").
  - `BadgeUnlock.svelte` in the root layout: celebrates unseen badges one at a time, then marks them seen. Reduced motion gets a fade only. Hidden on `/live`.
  - Studio: `lib/studio/AwardBadges.svelte` at the bottom of the event's Submissions tab.
  - **Replays** (`BadgeButton.svelte` + `viewBadge()`): every badge on the profile, leaderboard and "Meet attendees" is a button that reopens the unlock card.
    - Your own earned badges show the date, the event (linked, from `37_achievement_event_link.sql`), the organiser's note for awarded badges, and "Play again".
    - Locked badges show "How to earn it" with no animation.
    - Other people's badges show only the badge and rule, never the note.
    - View-only: no writes, seen flags untouched. A new unlock on screen finishes first. Focus returns to the badge.
  - Artwork in `app/static/badges/` (12 SVGs + README).
- **Tests:** PGlite section "36: achievement badges"; harness spec `11-badges.spec.mjs` (unlock queue, profile, award and revoke, leaderboard).

### Home hero (13 Dec)

- The prototype's navy hero is back: navy-to-blue gradient (darker in dark mode), the scope name as a pill, the same H1 and intro, and one white search field with the button inside.
- `lib/components/SkylineArt.svelte` is the prototype's `skyline()` as inline SVG. It's seeded, so it draws the same every time. The front layer uses `var(--bg)` so it blends into the page.
- At 1024 px and up: two columns (1.5fr / 1fr), bottom-aligned, H1 kept to two lines.
  - Bottom padding is the skyline's height + 12px rather than `clamp(150px, 16vw, 210px)`. With the smaller value, the faint back layer reached the search box from about 1440 px up.
- At 760 px and below: stacked, 130px bottom padding, placeholder "Search events".
- **14 Dec, shorter hero with the timeline inside:**
  - "This term at a glance" now sits in the hero on a navy ground (`.hero-ground`, `--hero-ground` #06223f light / #04172b dark). The skyline's front row uses the same colour, so there's no seam.
  - Skyline height is `clamp(96px, 10vw, 140px)`, drawn 16:1 wide so the tops are never cropped. Desktop bottom padding is the skyline height + 12px; phones use 96px.
  - At 1280×800 and 1094×850 everything from the pill to the month axis fits without scrolling.
  - `TermLine` has `tone="hero"` for the hero (renamed from `dark` on 15 Dec). Its colours come from `--tl-*` variables the hero sets per theme. The default `light` tone is unchanged.
- **15 Dec, day version:** in light mode the hero is a pale day sky (#F3F6F9 to #D6E6F3) with navy text, a blue skyline (`--sky-*` variables in `SkylineArt`) and a #E3EDF6 ground. Dark mode is pixel-identical to before. All colours are CSS variables, so switching theme recolours it instantly.
  - Short screens, `(min-width: 761px) and (max-height: 820px)`: tighter top padding, H1 capped at 48px, 18px intro, 72–80px skyline, tighter timeline. The month axis ends at about 634px at 1366×650 and 1440×780, and 631px at 1280×800.

### Public footer (15 Dec)

- A short skyline (`<SkylineArt variant="footer" />`: shorter buildings, no front row) sits directly on a navy ground (`--foot-ground`: #00264D light, #061a30 dark).
- Contents: an idea call-to-action (Propose an event, Partner with us), a wordmark and blurb, and a "Next up" card from `api.nextPublicEvent()`, hidden when there's no upcoming event.
- Link columns are `<nav aria-label>` landmarks: Students, Organisers, About.
- A bottom bar has "Back to top", which scrolls to the header and focuses the brand link.
- The footer stays navy in both themes on purpose. Its back row of buildings is at 20% in light mode and 35% in dark.

### HackUWL single-event site (15 Dec)

- **One config file:** `app/src/lib/hackathon.ts`: slug `hackuwl-b4335`, name, tagline, venue, dates, UK-time `times` (check-in, hacking starts and ends, close), tracks, agenda, prizes, partners, organisers and FAQ. Plain data, no imports, because `scripts/copy-404.mjs` loads it at build time (Vite's `transformWithOxc`) to write the title, description and Open Graph tags. Time maths is in `lib/hackathonTime.ts`. README has "Reusing this for next year".
- **Single event only:** there is no flag any more. Studio is for people with a role (`hasStudio`) and `/studio` opens straight into the HackUWL event. Old addresses of removed pages redirect home (302s in `app/vercel.json`).
- **Home** (`routes/(public)/+page.svelte`) is the landing page. The hero keeps the skyline and day/night variables. Below the skyline, `lib/components/Countdown.svelte` shows the countdown on the ground. Then come #about, #tracks, #schedule, #prizes, #judges (only when a judge has chosen to be shown), #partners, #faq and a final call to action. The home page no longer uses TermLine, search, "Happening now" or the Explore sections.
  - The call to action follows the ticket state: "Get your free ticket" goes to `/events/<slug>?register=1`, which opens the form (and keeps `?register=1` through sign-in). An approved ticket shows "Go to your hackathon home", a pending one "See your ticket request", and after the event "See the recap".
  - Countdown: `role="timer"`, tiles `aria-hidden`, and screen-reader text that changes once a minute. Only the digit that changes slides in (280ms); with reduced motion the number just swaps. The font is self-hosted and preloaded (`static/fonts/`), so the page doesn't shift (CLS 0). From check-in until close it shows "HackUWL is live" with links to the hackathon home and the live screen. After close it shows "That's a wrap" with a link to the recap.
- **Header:** a "HackUWL" text wordmark with Schedule, FAQ and My ticket. **Footer:** "Want to mentor, judge or sponsor?" emails all three organisers; a brand column (wordmark, blurb, date card) and one row of links (Schedule, FAQ, My ticket, Contact, Privacy, Code of conduct), two columns on phones; "© year HackUWL · Comp Society".
- **One source of truth:** the event page and hackathon home read the agenda, tracks and contacts from `hackathon.ts` (`lib/hackathonEvent.ts`). The database keeps tickets, teams, checkpoints, judging and results. Page titles end "· HackUWL" (`platformName`).
- **Judging:** HackUWL scores 1–5 (`events.score_max`, SQL 38) on six weighted criteria (SQL 43, or Studio → Competition setup → "Use the HackUWL criteria").
- **Photos (SQL 39):** profile pictures (`avatars/<user id>/`) and team pictures (`team-logos/<team id>/`, team leader only). jpg, png or webp up to 2 MB, centre-cropped to a square WebP in the browser (`lib/photos.ts`). `Avatar` takes `src` and falls back to initials; 96px on profile and team, 32px in lists. Organisers remove them in Studio → Registrations (people) and Teams (team pictures).
- **Leaderboard phases (SQL 40, 44):** `/leaderboard` has three phases, chosen by the clock and `events.results_published_at`:

  | Phase | When | What it shows | Where the data comes from |
  | --- | --- | --- | --- |
  | Before | Until `times.hackingStarts` in `hackathon.ts` | "The leaderboard goes live when hacking starts (Tue 16 March, 12:00)" and a countdown | Nothing is fetched beyond the event |
  | Live | From hacking start until results are published | A "Live" board, refreshed every 30 seconds (paused in a hidden tab). Teams ranked by checkpoints submitted, then a submitted project, then approved quests; equal progress shares a position. Each row: position, logo, team, track, progress chips ("Checkpoint 1 ✓", "Project submitted", "3 quests") | `event_live_leaderboard` (public once the event's `starts_at` has passed). It never reads judges' scores |
  | Final | Once an organiser publishes results | Podium (top 3, names and logos only), then every team: position, team, project, track and awards ("1st overall", "Winner, Hardware & IoT") | `event_leaderboard`. It returns `score`, `secure_score`, `judge_count` and `breakdown` only to people who can see draft results (organisers and lecturers); everyone else gets nulls |

  Positions are always the first column and the podium shows its number, at every width (checked at 360 and 390px). No draft and no scores ever appear on the public page or the live screen; organisers and lecturers see scores in Studio → Results. The ranking itself still uses the weighted average of the judges' per-criterion averages, ties to Secure by design.
- **Lecturers and judges (SQL 41, 42):** lecturer is an event-scoped read-only role (`can_view_event`): Studio overview with schedule and numbers, teams, submissions, judging progress, results. No attendee lists, emails, exports or settings. Judges see only Studio → Judging and only their assigned teams (`judge_assignments`; none means all), assigned in Studio → Judging. Organisers invite either role from Team and roles; the email (same `judge_invitation` type, with `invite_token` and `role`) links to `/invite/<token>`, which works once within 14 days for whoever signs in.
- **Studio navigation:** sidebar active state is computed from the route; Overview points at the hackathon's Studio page. The event tab bar isn't remounted when switching tabs (the load effect depends only on the event id) and scrolls the active tab into view.
- **"View as" (Studio header):** organisers and admins preview Studio as a Lecturer, Judge or Check-in volunteer (`lib/preview.svelte.ts`). It's client-side and read-only: the navigation, tabs and read-only rules follow the previewed role, and a blue banner offers "Exit preview". Submit buttons and anything marked `data-write` are disabled with the tooltip "Preview only" (`previewLock`). As a backstop, `writeGuard` in `lib/supabase.ts` refuses every insert, update, delete, upload and non-read RPC before it leaves the browser. The judge preview reads the organiser's own queries, so it shows every submitted project (as if no assignments were set) with nothing scored. Real roles and RLS don't change. The preview is kept in memory only: a reload or leaving Studio ends it. Add a new read RPC to `READ_RPC` if it doesn't start with a read prefix, or the preview will refuse it.
- **Project submission (SQL 44, `TeamProjectSubmission.svelte`):** drafts can be incomplete. To submit, a team needs:

  | Field | Rule |
  | --- | --- |
  | Track | One of the event's main tracks (only when the event has tracks). Defaults to the track the team leader chose; submitting makes it the team's main track |
  | Project title | 2–100 characters |
  | One-line pitch | 5–120 characters |
  | Description | At least 100 characters. The placeholder asks for the problem, the solution, how it's built and how it protects people's data |
  | Public repository link | `https://github.com/…` or `https://gitlab.com/…`. Hint: "Must be public: judges will open it" |
  | Demo video | Any https link: YouTube (unlisted is fine), Loom, Google Drive or Vimeo |
  | Live link | Required, except on tracks with `event_tracks.live_url_optional` (HackUWL's Hardware & IoT, set by SQL 44; editable in Studio → Competition setup). Hint there: "Optional for hardware: show it working in your video" |
  | Technologies | Optional, up to 12 |

  The form lists everything missing above the fields, with inline errors, before anything is sent. The database enforces the same rules on every submitted row (trigger `private.check_team_submission`), and its error names every missing field. On save, the browser asks GitHub's or GitLab's public API (no key, free) whether the repo opens without signing in. A 404 shows "We can't open this repo. Is it public?" and the team can still submit; the warning is stored (`repo_unreachable`) and judges see it. A rate limit or network error gives no warning. The CSP allows `api.github.com` and `gitlab.com` for this, and `www.youtube-nocookie.com` frames for judges' video embeds.
- **Judge home (`/studio/judging/<id>`):** for HackUWL, a briefing (dates, venue, the agenda slots marked `judges: true` in `hackathon.ts`, the organisers to contact) and "How scoring works" (the six criteria and weights, the 1–5 scale, the `tieBreak` criterion, anonymous feedback). Both fold away and start open until the judge's first score; lecturers see them unfolded on their overview. Then "X of Y scored" with All, Not scored and Scored filters, track tabs with counts (All · Build for West London · Hardware & IoT · Games & digital play), and a grid of project cards (one column on phones, two or three on desktop): logo, team, title, pitch, track and status ("Not scored", "Scored 4.2" for the judge's own weighted score, or "Conflict"). A card opens a sheet at `?team=<team id>` (full screen on phones, a side panel on desktop; Back, Escape or Close shut it): title and pitch, track, big Live site / Repository / Demo video buttons, a YouTube embed when the demo is on YouTube, description, technologies, team members, then the scorecard with Previous and Next through the current filter. Scores are native radios drawn as a 1–5 segmented control (48px, full width on phones); nothing is preselected, and saving asks for every criterion. The save row sticks to the bottom of the sheet. Teams a judge declared a conflict for now stay listed, marked "Conflict", with no scorecard (`judge_event_submissions` returns them with `conflict = true` and no scores). With no submissions before the deadline: "Projects appear here when teams submit (…)".

#### Roles

| Role | How they're added | What they see |
| --- | --- | --- |
| Judge | An organiser invites them from Studio → Team and roles (or Judging). The email links to `/invite/<token>`: one click, once, within 14 days. | Only Studio → Judging: the briefing, how scoring works, and the scorecards for their assigned teams (all teams if none are assigned). Their scores are private to them and the organisers. |
| Lecturer | Invited the same way, choosing "Lecturer (read-only)". | A read-only Studio for that event: overview with numbers, schedule, briefing and criteria; Teams, Submissions, Judging progress and Results. No attendee lists, emails, exports, settings or changes (enforced by RLS, `can_view_event`). |
| Check-in | An admin or organiser adds them in Studio → Team and roles, for one event. | Only that event's Check-in tab: camera scanner, typed codes, guest search, offline queue. |
| Student organiser | An admin adds them in Team and roles for a society (multi-event mode). | Studio for their society's events. Events they create stay drafts until an admin approves them in Approvals. |
| Mentor | Not an account role. Teams ask for help from their hackathon home; organisers run the queue in Studio → Quests & mentors and type the mentor's name when claiming a request. | Nothing in Studio unless they're also given another role. |
| Participant | Anyone who signs in and gets a ticket. No Studio. | The public site, their ticket, the hackathon home (team, checkpoints, submission), the live progress leaderboard and then the final positions (never scores), and their profile and badges. |

Organisers and admins see everything for their scope, plus "View as".
- **Sign-in:** `/auth/callback` always shows the real error, a Try again button and a link to type the 6-digit code. A stray `?code=` on any page (Supabase falling back to the Site URL) is exchanged inside `initAuth` before `auth.ready`, then removed from the address. Failures go to the callback page.
- **Icons:** the new H favicon, PNG icons and `og-default.png` were rendered with the harness script `hack-icons.mjs`.

### Profiles, judges on show, single-hackathon cleanup (18 Dec, SQL 45)

#### Profile fields (everyone)

- **New columns on `profiles`:** `headline` ("What you do", up to 80 characters), `linkedin_url`, `github_url`, `website_url` and `social_url` (X or Instagram). Each link is empty or https on the right site; check constraints in 45 and the same rules in `lib/profileLinks.ts` (`LINKS`, `tidyLink` adds `https://`, `linkProblems`). Column-level update grants are in 45.
- **"Finish your profile"** (`lib/components/FinishProfile.svelte`, from the root layout): after any sign-in, if the full name or "What you do" is empty, this page replaces every page except `/auth/callback`, `/privacy`, `/code-of-conduct` and `/live/…`. There is nothing to dismiss; the only other way out is Sign out. Fields: full name and "What you do" (required), photo (optional, the normal avatar upload), the four links (optional). Errors show when the form is sent; a link box showing an error is re-checked as you type, so nothing moves under the pointer on blur.
- **Gate only after 45:** `profileIncomplete()` in `auth.svelte.ts` returns false while the `headline` column doesn't exist, so a deploy before the SQL runs never locks anyone out. The offline profile fallback also skips it.
- **Prefill from GitHub:** `handle_auth_user` (45) stores `https://github.com/<user_name>` for GitHub sign-ins, and 45 backfills existing GitHub accounts. The page also prefills the name from the sign-in metadata and offers "Use my GitHub photo" (ticked), which copies `avatars.githubusercontent.com/…` into our `avatars` bucket on save (`importGithubAvatar` in `lib/photos.ts`; the CSP allows that host for img-src and connect-src). Email-code sign-ins have no name, so they always get the page.
- **`/profile`** has the same fields (plus the judge fields for judges). The season-leaderboard tick box, the public passport, the skills record and Following are gone.
- **Who sees what:** teammates (`my_team_state`, shown by `TeamManagement` with `MemberCards.svelte`) and judges (`judge_event_submissions`) get each member's name, "What you do", photo and links through `private.member_card`. Never an email address. The privacy notice says so.

#### Judge profiles

- **Columns on `profiles`:** `job_title`, `organisation`, `bio` (up to 200) and `show_as_judge` (default true). `members.hidden_from_site` is the organiser's switch.
- **"Before you judge"** (`lib/studio/JudgeProfileStep.svelte`): the Studio layout shows it in place of any `/studio/judging…` page while a judge has no title or organisation (`needsJudgeProfile()`), so it also catches the invite link, which lands on Judging. Not in "View as". Fields: full name, role or title, organisation (required), short bio, photo, links, "Show me as a judge on the HackUWL site" (on). If "What you do" is empty it is set to "Title, Organisation".
- **"Meet the judges"** (`JudgeCards.svelte`): on the home page (`#judges`, before Partners) and the hackathon home (`#judges`, in the section menu). Data from `public_event_judges(event)` (anon can call it): judges who ticked "Show me", have a name, title and organisation, and aren't hidden. Photo, name, "title, organisation", bio and link icons. A lecturer who also judges is listed with a "Lecturer" tag and the heading becomes "Judges and mentors"; lecturers who don't judge aren't listed.
- **Studio → Team and roles** (`StudioPeople.svelte`): each judge shows "Shown on the site", "Chose not to be shown", "Not shown until they add a title and organisation" or "Hidden from the site", with Hide from site / Show on site (`set_member_on_site`, organisers only). `event_studio_people` returns `hidden_from_site`, `opted_in` and `profile_done`.
- **Judging cards:** each card shows the member count; the sheet's "Team" section lists every member with photo, name, "What you do" and links. Members are shown even when the judge declared a conflict (that's how they spot one).

#### Removed: the multi-event platform

Deleted, not hidden:

- **Public:** `/explore`, `/partners`, `/propose`, `/passport/<token>`, the Explore and Events navigation, the multi-event footer, "Coming up next" on My ticket, Following on the profile. Components `EventCard`, `TermLine`, `AgendaRow`, `SeasonLeaderboard`, `CareerFairBookings`.
- **Studio:** the Events list (`/studio/events`), "Create an event" (`/studio/events/new`), Approvals (`/studio/review`), Event ideas (`/studio/proposals`), Partner enquiries (`/studio/enquiries`) and the Careers/Employers tab (`CareersTab`). `/studio` opens the HackUWL event; the sidebar is Overview, Judging (judges) and Team and roles.
- **Code:** `PUBLIC_MULTI_EVENT`, `multiEvent`, `lib/singleEvent.ts`, `canCreateEvents`, `contactLink`/`PUBLIC_ORGANISATION_URL` (the footer contact emails the organisers), 29 unused API functions, their read-RPC allowlist entries, and the multi-event e2e tests (explore, create an event, approvals, careers fair, partners page, season leaderboard badges). The harness now runs every spec against one server.
- **Kept, because they're about HackUWL:** `/badges/credential/<id>` and `/badges/verify` (the HackUWL Open Badge certificate, still issued from the profile), `/recap/<slug>` (HackUWL's recap, linked from the home page after the event) and `/leaderboard` (the hackathon ranking).
- **Removed `/passport`:** it was a cross-event attendance record with a season-leaderboard link. The Open Badge covers what's left for one event.
- **Tables now unused (nothing dropped; decide later):** `follows`, `event_proposals`, `partner_enquiries`, `career_booths`, `career_meetings`, `passport_shares`. Also unused: the profile columns `leaderboard_opt_in` and `passport_public_opt_in`, the functions behind them (`season_leaderboard`, `set_public_passport`, `public_skills_passport`, the career and proposal functions), and `partners` rows used only by the old partners page's past-partners list (`event_partners` is still used by HackUWL's partner tiers). `hosts` is still needed (events have a host).
- **Sign-in email sender name:** still "Events at UWL". Change it in Supabase → Authentication → SMTP settings → Sender name (only there; the app doesn't set it).

### Next steps the owner asked for ("make the UI/UX the best")

1. Done (11 Dec): chip tap target, phone screenshot review, empty states, Explore cover variety, My tickets suggestions. The Studio event tabs already have scroll-edge shadows, so no change.
2. Run the full suite, the type check and `npm run build`, then tell the owner what to commit.

## What the owner still has to do (confirm before assuming)

- **HackUWL:** in Vercel you can delete `PUBLIC_PLATFORM_NAME`, `PUBLIC_MULTI_EVENT` and `PUBLIC_ORGANISATION_URL`; nothing reads them now. The event with slug `hackuwl-b4335` must exist and be published. In Supabase Auth → URL configuration, set the Site URL to `https://hackuwl.vercel.app` and add `https://hackuwl.vercel.app/auth/callback` to the redirect URLs.

- **SQL:** run `27` to `45` in the Supabase SQL editor, in order, if not done yet. Ask; don't assume. `36` adds achievement badges and backfills them. `41` must run on its own before `42` (a new enum value). `43` does nothing until the `hackuwl-b4335` event exists; run it again after creating it. `44` (leaderboard phases, submission rules) marks HackUWL's Hardware & IoT track as live-link-optional, so run it again after `43` adds the tracks. It changes the return columns of `event_leaderboard`, `judge_event_submissions` and `event_submissions` (drop and recreate) and replaces `save_team_submission`, so deploy the app with it. `45` (profiles and judges) must run after `44`, and again if `44` is ever re-run, because 44 recreates functions that 45 extends.
- **Email worker:** redeploy it for the judge and lecturer invitation link (`/invite/<token>`).
- **Badges:** decide the Founding member cut-off (default 1 Feb 2027) and change it in `private.achievement_settings` if needed.
- **Vercel environment (optional):** `PUBLIC_AUTH_EMAIL_FROM` (sender shown on sign-in, only if custom SMTP is set up).
- **Sign-in email sender name:** Supabase → Authentication → SMTP settings → Sender name still says "Events at UWL"; change it to HackUWL.
- **Vercel environment:** add `PUBLIC_EMAIL_DAILY_LIMIT`, set to the same number as `EMAIL_DAILY_RECIPIENT_LIMIT` in `workers/email/wrangler.toml`.
- **Email worker:** redeploy it, because it has new templates for results, answered questions and partner enquiries.
- **After a deploy:** paste an event link into WhatsApp or LinkedIn to check the preview.
- **Vercel environment:** `PUBLIC_SUPABASE_URL` must be set when the site builds. The CSP reads it, and without it the CSP falls back to allowing any `https:` and `wss:` address. The post-build script `app/scripts/copy-404.mjs` makes og:image absolute using `PUBLIC_SITE_URL` or Vercel's `VERCEL_PROJECT_PRODUCTION_URL`.

## Testing

### Harness location

The end-to-end harness is **not in the repo**. It lives in a temporary scratchpad that a reboot can wipe: `C:\Users\oumar\AppData\Local\Temp\claude\s\180428405376\scratchpad\e2e`.

### What's in it

- **Server setup:**
  - Playwright runs on Chrome against one Vite dev server on port 5198 (`--bypass-lock`, because Vite 8 allows one per project by default), project `single`, running every spec.
  - `fake.signInAs(email, name, opts)` gives new people a finished profile ("What you do", and a title and organisation for judges) so "Finish your profile" and "Before you judge" don't stand in front of every test. Pass `{ finish: false }` (also to `loginAs`) to get an unfinished one, and `{ meta, app }` to fake a GitHub sign-in.
  - Probes (`probe.config.mjs`, `probe/*.spec.mjs`) use 5198.
  - `fake-supabase.mjs` runs PGlite and loads every `supabase/NN_*.sql` file.
- **Fixtures:**
  - `loginAs`, `makeAdmin`, `uniq`.
  - `fake.sql(query, params)`.
  - Run RPCs as a user with `fake.db.transaction` plus `set_config('request.jwt.claims', …)` and `set local role authenticated`.
- **Specs:**
  - `01` to `11`: feature specs (`11` is achievement badges).
  - `12-hackuwl.spec.mjs`: the landing page, countdown phases (`page.clock`), reduced motion, the ticket flow, removed pages, Studio, the `?code=` fallback (`fake.issueAuthCode` plus a PKCE grant in the fake), the callback error page, "Finish your profile", the GitHub prefill, judge profiles and "Meet the judges", and member cards for judges and teammates.
  - `98-showcase-shots.spec.mjs`: seeds realistic demo events and writes screenshots to `shots-new/`.
  - `99-responsive-audit.spec.mjs`: checks overflow plus axe at 320, 375, 768, 1024 and 1440 px, and writes `audit/report.json` and screenshots.
- **Scripts:**
  - `sqlflow.mjs`: SQL feature checks.
  - `fn-test.mjs`: Vercel function unit tests.
  - `fns.mjs`: lists functions and who can execute them.

### Commands

| Check | Command |
| --- | --- |
| Full end-to-end suite (about 12 minutes) | `npx playwright test --reporter=line`, from the harness folder |
| Type check | `npx svelte-check --threshold error`, from `app/` |
| Production build | `npm run build`, from `app/` |
| SQL feature checks | `node sqlflow.mjs` and `node newflow.mjs`, from the harness folder |
| Local preview with demo data | `node devserver.mjs` in the harness (fake Supabase on :54321, sign-in code 123456; accounts `admin@uwl.ac.uk` and `student@student.uwl.ac.uk`), then `vite dev` in `app/` with `PUBLIC_SUPABASE_URL=http://localhost:54321` and the fake anon key |
| Vercel function tests | `node fn-test.mjs`, from the harness folder |

### Watch out for

- Each Playwright run starts with a **fresh** fake database. A spec can't rely on data from another run, only from earlier specs in the same run.
- Vite allows one dev server per project unless you pass `--bypass-lock` (the harness does). Stop leftover servers on 5198 before a full run.
- Don't run `npm run build` while the tests are running. It rewrites `.svelte-kit/` under the dev server and breaks the run (this was mistaken for a CSP bug once).

### If the harness is gone

Rebuild it from these facts, or ask the owner whether to keep a copy in the repo. Only `supabase/tests/pglite-test.mjs` is committed.

## Pitfalls already hit (don't repeat them)

- **Svelte 5 runes:**
  - Don't name a variable `state`, because it clashes with `$state`.
  - A `$derived` that uses another `$derived` must be declared after it.
- **Text-replace edits:** Svelte style blocks use one tab of indentation and markup uses more. When writing JS from Python, use raw strings, or `\n` turns into a real newline.
- **Playwright selectors:** strict mode fails when text appears twice. Use `{ exact: true }` or scope to a region. For a button whose visible text differs from its intended name, give it an `aria-label`.
- **Vercel functions:** live in `app/api/*.js` with `export async function GET(request)`. Files starting with `_` are helpers, not endpoints. Rewrites apply only after the filesystem check.
- **Wrapper elements:** shared components render `<section class="sec">`. If a page wraps one in a `div`, give the wrapper `class="sec"`. Otherwise the inner section is the first child and loses its top margin.
