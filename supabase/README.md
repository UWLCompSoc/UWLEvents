# Supabase setup

These files create the event platform database: tables, security rules, functions, image storage and starter data. The starter hosts include Computing Society; edit them for a community deployment. University-specific features remain optional.

## 1. Create the project

1. Sign in at [supabase.com](https://supabase.com) and create a new project. Pick the **London (eu-west-2)** region so data stays in the UK.
2. Save the database password somewhere safe. The app never needs it.

## 2. Run the SQL

Open **SQL editor → New query**. Paste each file below, in order, and click **Run**. Wait for "Success" before moving on.

| File | What it does | Required |
| --- | --- | --- |
| `01_schema.sql` | Tables, types and the private ticket-signing key | Yes |
| `02_functions.sql` | Role checks, registration, waitlist, tickets, check-in, team management | Yes |
| `03_policies.sql` | Row-level security on every table | Yes |
| `04_storage.sql` | The `event-media` bucket for banners and logos | Yes |
| `05_hosts.sql` | Computing Society and other sample hosts. Edit for the organisations you run | Yes |
| `06_demo_events.sql` | Seven sample events dated around today, for demos | Optional |
| `07_luma_guests.sql` | Secure Luma CSV guest import and verified sign-in matching | Yes, after `05` (and `06` if used) |
| `08_calendar_feeds.sql` | Public and private calendar feed access with resettable user tokens | Yes, after `07` |
| `09_teams.sql` | Hackathon and competition teams, invite links, join requests and capacity-safe membership | Yes, after `08` |
| `10_team_auto_match.sql` | Attendee opt-in, skill-balanced previews and organiser-confirmed team creation | Yes, after `09` |
| `11_team_submissions.sql` | Team project drafts, deadline-aware submissions and public showcase | Yes, after `10` |
| `12_judging.sql` | Event-scoped judge access, private weighted scorecards, conflicts and normalised results | Yes, after `11` |
| `13_people_choice.sql` | Approved-attendee quadratic votes with 25 credits per event | Yes, after `12` |
| `14_live_q_and_a_polls.sql` | Moderated Q&A, attendee polls and public live-screen data | Yes, after `13` |
| `15_networking_careers_passport.sql` | Event opt-in attendee directories, careers-fair meeting requests and a check-in-backed skills passport | Yes, after `14` |
| `16_feedback_recaps_leaderboard.sql` | Private attendee feedback, public recaps, opt-in seasonal leaderboard and revocable passport links | Yes, after `15` |
| `17_open_badges.sql` | Private Open Badges credential storage, learner downloads and organiser/learner revocation | Yes, after `16` |
| `18_email_delivery.sql` | Transactional email outbox, opt-in announcements and scoped delivery statistics | Yes, after `17` |
| `19_community_ticket_codes.sql` | Neutral `EVT-` prefix for newly generated tickets; existing codes remain valid | Yes, after `18` |
| `20_public_table_grants.sql` | API table privileges needed for RLS policies to take effect, including profile editing | Yes, after `19` |
| `21_ticket_checkin_prefix.sql` | Accepts new `EVT-` QR and typed codes alongside legacy `UWL-` codes | Yes, after `20` |
| `22_judge_invitation_emails.sql` | Queues invitation emails for judges who have not signed in before | Yes, after `21` and `18` |
| `23_protect_profile_columns.sql` | Lets people edit only their own editable profile fields, so the private calendar feed token can't be overwritten | Yes, after `20` |
| `24_purge_access_needs.sql` | Deletes access needs and dietary requirements 30 days after each event, as the privacy notice promises (daily job via pg_cron) | Yes |
| `25_independent_events.sql` | Lets signed-in people submit events without a school, service or society; creators manage their own event and admins approve publication | Yes |
| `26_judge_invitation_links.sql` | Adds a direct sign-in link to the invited judge's event workspace | Yes, after `25` |
| `27_event_faqs.sql` | Adds organiser-written FAQs to events for the hackathon home page | Yes |
| `28_tracks_and_checkpoints.sql` | Main and partner tracks, per-track judging criteria, checkpoint checklists and submissions, team confirmation | Yes |
| `29_results.sql` | Results for every team (winner, shortlisted or not placed), released feedback and a results email | Yes |
| `30_contact_and_partners.sql` | Named organiser contact and questions inbox, Discord links, perks, partners with tiers, partner enquiries | Yes |
| `31_security_hardening.sql` | Removes signed-out access to functions meant for signed-in people, and stops the media bucket being listed | Yes |
| `32_head_to_head_judging.sql` | Head-to-head judging: organisers choose rubric, head-to-head or both; judges compare two projects at a time | Yes |
| `33_email_quota.sql` | Today's platform-wide email use and audience sizes, for the quota meter on the Updates tab | Yes |
| `34_quests_and_mentors.sql` | Hackathon side quests with organiser-approved claims and a leaderboard, and a mentor help queue | Yes |
| `35_event_proposals.sql` | "Propose an event": anyone signed in suggests an idea; admins and host organisers accept or decline | Yes |
| `36_achievements.sql` | Achievement badges (separate from Open Badges): 10 granted automatically, 2 awarded by organisers; `events.published_at` for Early bird; founding-member cut-off in `private.achievement_settings`; backfills existing users once | Yes |
| `37_achievement_event_link.sql` | `my_achievements()` also returns the badge's event slug (published events only) so the replay card can link to it | Yes |
| `38_hackuwl_judging.sql` | Per-event score scale (`events.score_max`, 5 or 10); scores are checked against it | Yes |
| `39_photos.sql` | Profile pictures and team pictures: `avatars` and `team-logos` buckets (jpg, png or webp, 2 MB), storage policies (own folder; team leader for the team folder; organisers of the event can delete), `profiles.avatar_path`, `teams.logo_path`, `set_my_avatar`, `set_team_logo`, `remove_person_avatar`, and the paths in `event_teams` and `event_registrations` | Yes |
| `40_hackathon_leaderboard.sql` | `event_leaderboard`: every submitted team ranked by the weighted average of the judges' scores per main criterion, ties broken by Secure by design. Empty until results are published, except a draft for organisers; the breakdown only for your own team. `can_see_draft_results` (41 widens it to lecturers) | Yes |
| `41_lecturer_role.sql` | Adds the `lecturer` role. On its own because a new enum value can't be used in the same transaction | Yes |
| `42_studio_roles.sql` | Lecturers: read-only Studio access (`can_view_event`) to submissions, teams, judging progress and results, never attendee lists or emails. Judges: `judge_assignments` (no assignments = every team), enforced when listing and scoring. Invitations by email for either role with a one-click `/invite/<token>` link (once, 14 days): `invite_event_member`, `accept_member_invite`, `event_studio_people`, `remove_event_member`, `set_judge_assignments`, `judging_progress` | Yes |
| `43_hackuwl_event_setup.sql` | Data only: for the `hackuwl-b4335` event, scores 1–5, the six weighted criteria (Secure by design 25%) and the three tracks from `lib/hackathon.ts`. Does nothing until the event exists; run it again once it does. Criteria are only replaced while nobody has scored | Yes, again after creating the event |
| `44_leaderboard_phases_and_submissions.sql` | Submission rules: a trigger (`private.check_team_submission`) refuses a submitted project without a track (when the event has tracks), title, one-line pitch (max 120), 100-character description, GitHub or GitLab repo, demo video and live link (optional on tracks with `event_tracks.live_url_optional`). New columns `track_id`, `live_url`, `repo_unreachable`; `save_team_submission` takes them. `event_live_leaderboard`: public, progress-only ranking (checkpoints, project submitted, quests), never scores. `event_leaderboard` adds track and awards and returns scores only to organisers and lecturers. Judges' and organisers' submission lists add track, live link, logo, members and the repo warning; judges see conflicted teams marked `conflict` | Yes, again after `43` for the HackUWL Hardware track |
| `45_profiles_and_judges.sql` | Profiles: "What you do" (`headline`) and links (LinkedIn, GitHub, website, X or Instagram), each checked for https and the right site; judge fields (`job_title`, `organisation`, `bio` up to 200, `show_as_judge`); `members.hidden_from_site`. GitHub sign-ins get their GitHub link (trigger plus a backfill). `public_event_judges` (public "Meet the judges", no emails), `set_member_on_site` (organisers). Teammates (`my_team_state`) and judges (`judge_event_submissions`, organisers' `event_submissions`) get member cards: name, "What you do", photo and links, never email. `event_studio_people` adds site status. No tables dropped | Yes, after `44`, and again whenever `44` is re-run |

The `/partners` enquiry form was removed with the multi-event platform (December 2026). The `partner_enquiries` table and the `partner_enquiry_email` secret are no longer used.

Run them once each. They aren't meant to be run twice on the same project. To start again, make a fresh project (or ask before resetting a shared one).

If the project already has files `01`–`06`, run only `07_luma_guests.sql` in the SQL editor. It enables the Luma import button in Studio. Existing verified accounts get confirmed tickets marked as Luma imports; addresses without a verified account are held until that address signs in and verifies. Duplicate and invalid rows are skipped. The import accepts up to 500 guests at a time.

After `07_luma_guests.sql`, run `08_calendar_feeds.sql` to enable calendar feed tokens. For an existing project that has already run `01`–`07`, run only `08_calendar_feeds.sql`.

After `08_calendar_feeds.sql`, run `09_teams.sql` to enable team features. Existing projects that have already run `01` through `08` should run only `09_teams.sql`. Team membership is limited to confirmed attendees, and Supabase enforces each event’s configured maximum team size. Team invite codes can be rotated by the captain. Joining with a valid code is immediate; join requests from the event page need the captain or event organiser to accept them.

To remove the demo events later:

```sql
delete from public.events where slug like 'demo-%';
```

After `09_teams.sql`, run `10_team_auto_match.sql` to enable attendee opt-in and organiser-reviewed team matching. Existing projects that have already run `01` through `09` should run only `10_team_auto_match.sql`. Organisers can preview a skill-balanced grouping and confirm it; attendees are assigned only if they opted in and still have a confirmed place.

After `10_team_auto_match.sql`, run `11_team_submissions.sql` to let confirmed team members save and submit a project before the event deadline. Existing projects that have already run `01` through `10` should run only `11_team_submissions.sql`. Organisers can review drafts and submissions in Studio. Submitted projects appear on the public event page.

After `11_team_submissions.sql`, run `12_judging.sql` to enable event judge invitations, private scorecards, conflict declarations and organiser-only weighted results. Existing projects that have already run `01` through `11` should run only `12_judging.sql`. Organisers invite judges from the event's Judging tab; judges sign in and use **Studio â†’ My judging**.

After `12_judging.sql`, run `13_people_choice.sql` to let confirmed attendees vote for submitted projects using 25 quadratic credits per event. Existing projects that have already run `01` through `12` should run only `13_people_choice.sql`. Voting opens when submissions close (or when the event starts if no submission deadline is set) and closes when the event ends.

After `13_people_choice.sql`, run `14_live_q_and_a_polls.sql` to enable attendee Q&A and polls, organiser moderation and the projector live screen. Existing projects that have already run `01` through `13` should run only `14_live_q_and_a_polls.sql`. Organisers open the event's **Live** tab; attendees use Q&A and polls on the public event page; `/live/<event-id>` opens the screen.

After `14_live_q_and_a_polls.sql`, run `15_networking_careers_passport.sql`. Existing projects that have already run `01` through `14` should run only this file. Confirmed attendees can browse profiles that opted into networking, careers-fair organisers can list employers and meeting slots, and attendees can request meetings. The profile page can export check-in history and event skills as JSON; this is a personal export, not a signed Open Badge.

After `15_networking_careers_passport.sql`, run `16_feedback_recaps_leaderboard.sql`. Existing projects that have already run `01` through `15` should run only this file. Checked-in attendees can leave anonymous post-event feedback; event organisers can review it and add a summary to the automatically generated recap page. The academic-year leaderboard only includes people who opted in. Public passport links require separate opt-in and can be revoked from Profile.

After `16_feedback_recaps_leaderboard.sql`, run `17_open_badges.sql`. Existing projects that have already run `01` through `16` should run only this file. It creates a private table for signed attendance credentials and scoped functions for learners to view/revoke their own credentials and event organisers to review/revoke theirs. Then follow [`../workers/badges/README.md`](../workers/badges/README.md) to deploy the signing Worker and configure its server-side secrets.

After `17_open_badges.sql`, run `18_email_delivery.sql`. Existing projects that have already run `01` through `17` should run only this file. It adds an opt-in for event announcement emails and a restricted outbox for the mail Worker. Registration status messages are transactional; announcement messages are sent only to opted-in attendees. Follow [`../workers/email/README.md`](../workers/email/README.md) for community or University mail-provider setup.

After `18_email_delivery.sql`, run `19_community_ticket_codes.sql`. Existing projects that have already run `01` through `18` should run only this file. New tickets use the neutral `EVT-` prefix; already issued `UWL-` tickets are unchanged and continue to scan.

After `19_community_ticket_codes.sql`, run `20_public_table_grants.sql`. Existing projects that have already run `01` through `19` should run only this file. It grants the Supabase API roles table-level privileges, while the existing row-level security policies continue to restrict which rows they can read or change. It also sets default privileges for later public tables created by SQL migrations.

After `20_public_table_grants.sql`, run `21_ticket_checkin_prefix.sql` to enable check-in for newly issued `EVT-` tickets while preserving legacy `UWL-` codes. Then run `22_judge_invitation_emails.sql` to queue an email when a new judge is invited. Deploy the updated email Worker as described in [`../workers/email/README.md`](../workers/email/README.md); until it is configured and running, invitations stay queued and are not delivered. Then run `23_protect_profile_columns.sql`, `24_purge_access_needs.sql`, `25_independent_events.sql` and `26_judge_invitation_links.sql`.

With `25_independent_events.sql`, any signed-in user can choose **Independent** when creating an event. The creator gets access to manage that event, but cannot publish it; it must be approved by an admin. This does not grant access to other organisers' events.

## 3. Connect the app

In **Project settings → API**, copy:

- the **Project URL**
- the **anon public** key (it may be called the publishable key)

Put them in `app/.env` (copy `app/.env.example`), or in your host's environment variables. Both are safe in the browser, because row-level security protects the data.

> **Never** use the `service_role` / secret key in the app or commit it anywhere. It skips every security rule.

## 4. Sign-in settings

In **Authentication → URL configuration**:

- **Site URL**: your live address, for example `https://computing-society-events.pages.dev`
- **Redirect URLs**: add both
  - `https://your-live-address/auth/callback`
  - `http://localhost:5173/auth/callback` (for local development)

Then turn on sign-in methods in **Authentication → Sign in / Providers**.

### Email link (on by default)

This works straight away, but Supabase's built-in email service is only for testing: it sends a handful of emails an hour. For a demo, use GitHub or Google sign-in as well. For real use, configure SMTP in **Authentication → Emails → SMTP settings**. Resend currently lists a free tier, but it requires a verified sending domain; a UWL Microsoft 365 mailbox is an optional University-mode integration.

### GitHub (free, about 5 minutes)

1. On GitHub: **Settings → Developer settings → OAuth Apps → New OAuth App**.
2. Callback URL: the one Supabase shows on its GitHub provider page (`https://<project-ref>.supabase.co/auth/v1/callback`).
3. Paste the client ID and secret into Supabase and enable it.

### Google (free)

1. In Google Cloud Console, create an OAuth client of type **Web application**.
2. Add the same Supabase callback URL as an authorised redirect URI.
3. Paste the client ID and secret into Supabase and enable it.

### Microsoft (UWL accounts): needs UWL IT

UWL IT registers an app in **Microsoft Entra ID**:

- Supported account types: this organisation only (UWL tenant).
- Redirect URI (Web): the Supabase callback URL above.
- They share the **Application (client) ID**, a **client secret**, and the tenant URL `https://login.microsoftonline.com/<tenant-id>`.

Enter these on Supabase's **Azure** provider page. For UWL-only sign-in, set its Azure Tenant URL to `https://login.microsoftonline.com/<tenant-id>`. Then add `azure` to `PUBLIC_AUTH_PROVIDERS` in Vercel and redeploy. This enables University Microsoft sign-in while keeping `PUBLIC_ORGANISATION_MODE=society` and the Computing Society operator branding. UWL IT approval and the Entra app credentials are required; adding the provider does not grant an attendee or organiser role in the platform.

## 5. Make yourself an admin

Sign in to the app once, so your account exists. Then run this in the SQL editor:

```sql
select private.make_admin('you@example.com');
```

Sign out and back in. **Studio** appears in the menu. Add everyone else from **Studio → Team and roles**. Roles always come from that list, never from email addresses.

## 6. Keep the free project awake

The repository includes `.github/workflows/keepalive.yml`, which checks the deployed site and makes a small public read from Supabase once a day. Enable Actions for the repository and add these **repository variables** under **Settings → Secrets and variables → Actions → Variables**:

| Variable | Value |
| --- | --- |
| `SITE_URL` | Deployed app URL, such as `https://computing-society-events.pages.dev` (optional until the app is deployed) |
| `PUBLIC_SUPABASE_URL` | Project URL from Supabase settings |
| `PUBLIC_SUPABASE_ANON_KEY` | Supabase anon/publishable key |

The anon key is intended for public clients and is protected by the project's row-level security. Do not put a service-role key here. Until the app is deployed, omit `SITE_URL`; the workflow skips that check and still pings Supabase. Add it after deployment. You can run the workflow manually with **Actions → Keep free services active → Run workflow**. Scheduled runs use GitHub Actions' free allowance; they do not prevent Supabase pausing if Actions are disabled or the Supabase variables are missing.

## How the security works

- **Row-level security is on for every table.** Students see their own registrations. Organisers see their own school's or society's events. Admins see everything.
- **Registrations only change through database functions.** These enforce capacity, the waitlist, approvals and automatic promotion. Nobody can give themselves a confirmed place by editing a row.
- **Tickets are signed.** The QR code holds the ticket code plus an HMAC signature made with a key in the private schema, which the API can't reach. A forged or edited QR code fails at the door. Typing just the code also works, for when a phone screen won't scan.
- **Student organisers can't publish.** Their events wait as "Awaiting approval" until an admin approves them. A database trigger enforces this, as well as the app.
- **University status is optional.** In university mode, `is_uwl` is set only when a confirmed `@uwl.ac.uk` address signs in (including student subdomains). It is not needed to run community events.
- **Personal calendar links are bearer credentials.** The 256-bit token only returns published events for confirmed tickets. Users can reset it from Profile; anyone with the old URL loses access immediately.
- **Every ticket is free.** There is no price column anywhere.

## Personal data

The database stores names, email addresses, course, access or dietary needs, feedback and attendance. The email outbox also holds recipients and message content until delivery or retry completion; optional event announcement emails require an explicit Profile opt-in. Public passports and the leaderboard are separate opt-ins; public passport links can be revoked by the user. Before real attendees use it, the operating society should agree the data owner, privacy notice, retention period and incident process. Involve UWL's data protection team when the University supplies attendee data, accounts or systems. Partner sharing and the attendee directory are opt-in on every registration.
