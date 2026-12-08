# Community Events calendar feed Worker

This Worker serves iCalendar subscriptions without adding a server to the static app:

| Path | Feed |
| --- | --- |
| `/feed/all.ics` | All published events |
| `/feed/host/<host-id>.ics` | Published events hosted or co-hosted by that school, service or society |
| `/feed/user/<token>.ics` | Events where the token owner has a confirmed ticket |

The public feeds use Supabase's public API key and the existing published-event row policy. The Worker sends the key in the `apikey` header only, which supports both legacy anon JWTs and current publishable keys. The private feed calls `user_calendar_events` with a 256-bit token; the token grants read access to event details for confirmed tickets only. Treat the link like a password. It is visible in Profile after the database migration, and **Reset link** immediately invalidates the old token. Private feed responses are never cached by the Worker. See [Supabase API key guidance](https://supabase.com/docs/guides/getting-started/api-keys).

## Deploy

1. Run `supabase/08_calendar_feeds.sql` in the Supabase SQL editor after migrations `01`–`07`.
2. From this folder, deploy with Wrangler: `npx wrangler deploy`.
3. In Cloudflare **Workers & Pages → community-events-ics → Settings → Variables and Secrets**, add:
   - `SUPABASE_URL`: the Supabase project URL.
   - `SUPABASE_ANON_KEY`: the anon/public or publishable key. Never use the service-role/secret key.
4. Copy the deployed Worker base URL, such as `https://community-events-ics.<account>.workers.dev`. Set it as `PUBLIC_ICS_FEED_URL` in the app's local `.env` and the static host's build environment, then rebuild and deploy the app.
5. Open `/profile` to initialise the private feed token. Explore provides all-events and selected-host subscriptions; the profile provides the personal ticket feed. Per-event `.ics` downloads continue to work without the Worker.

The Worker has no runtime package dependencies. Wrangler is only the deployment CLI.

## Free-tier limits

Cloudflare's current Workers Free limits include 100,000 incoming requests per account per day, 10 ms CPU per request, and 50 outbound subrequests per invocation. This Worker fetches public events in pages of 1,000, so an exceptionally large feed can reach the subrequest limit; large calendars may also exceed the CPU allowance. These limits are shared with other Workers in the account and can change. Check [Cloudflare's Workers limits](https://developers.cloudflare.com/workers/platform/limits/) before deployment. Supabase's own free-plan limits also apply.
