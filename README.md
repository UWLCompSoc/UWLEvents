# Events at UWL

A platform for events across the University of West London: workshops, talks, bootcamps, careers fairs and hackathons. While University approval is pending, the Computing Society can operate it as an independent student-run service; an official University deployment can be enabled if UWL approves it. It has two sides:

- **Participants** (students, alumni, guests) find events, get free QR tickets, join hackathon teams, submit projects, and build a skills passport.
- **Studio** (staff, student societies, judges) create and run events: registrations, check-in, announcements, judging, live Q&A and the big screen.

It is built by students to run on free tiers where available. University accounts, official branding and mail are optional integrations rather than launch requirements.

## What's in this repo right now

| Folder | What it is |
| --- | --- |
| `app/` | **v1 of the real app**: SvelteKit + Supabase, deployable as a static site. See [`app/README.md`](app/README.md) |
| `supabase/` | SQL to paste into the Supabase SQL editor, plus setup steps. See [`supabase/README.md`](supabase/README.md) |
| `workers/` | Cloudflare Workers for calendar feeds, signed Open Badges and email delivery. See each Worker folder's README |
| `prototype/` | The original clickable prototype, kept unchanged as the design reference |

Quick start: set up Supabase with the files in `supabase/`, then follow `app/README.md`.

### The prototype

`prototype/` is the clickable prototype shown to the university. It is a static site with no build step and no backend. All data is sample data, saved in the browser's localStorage.

To run it, serve the folder with any static server:

```bash
cd prototype
python3 -m http.server 8080
# open http://localhost:8080
```

Opening `index.html` directly from disk mostly works too, but a local server is more reliable.

In the prototype, sign-in is simulated. The sign-in page lets you try each role: participant, staff organiser, student organiser and judge. The **Demo time** menu in Studio moves the clock to before, during or after an event, so you can see check-in, live and results states.

## Planned production stack (£0)

| Part | Service | Notes |
| --- | --- | --- |
| Website | Cloudflare Pages | Static hosting |
| Database, auth, file storage | Supabase (free plan) | Postgres + row-level security; a scheduled ping stops the free project pausing |
| Sign-in | GitHub, Google or email link for a community deployment | Optional Microsoft Entra ID after University approval |
| Background jobs, calendar feeds | Cloudflare Workers | |
| Email | Resend for a society-controlled domain; optional Microsoft Graph mailbox after University approval | |
| Push | Web Push | |

See `CLAUDE.md` for the architecture and the build plan.

## Credits

- QR codes: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase (MIT).
- Font: [Instrument Sans](https://github.com/Instrument/instrument-sans) (SIL Open Font License 1.1, see `prototype/assets/fonts/`).
