# Same-day event launch checklist

Use this before sharing the public event link. The app is operated independently by the Computing Society while University approval is pending. Do not imply that the service is an official UWL service.

## 1. Database

- [ ] Use the existing Supabase project and confirm it is in the London region.
- [ ] In the Supabase SQL editor, apply the migrations in `supabase/README.md` in order. Skip `06_demo_events.sql`; it creates sample events. Apply `19_community_ticket_codes.sql` last so newly issued tickets use neutral `EVT-` codes.
- [ ] In Supabase Authentication URL Configuration, set the Site URL to the final live URL and add `https://<live-domain>/auth/callback` to Redirect URLs.
- [ ] Enable at least one sign-in method that is configured and tested. For email-link sign-in, configure SMTP before launch; Supabase's built-in email sender is for testing and is rate limited.
- [ ] Put only the Supabase project URL and anon/publishable key in the app's public environment variables. Never use the service-role key in Vercel or the browser.

## 2. Deploy

- [ ] Push the launch changes to GitHub.
- [ ] In Vercel, import the repository, set the Root Directory to `app`, and set `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`, `PUBLIC_ORGANISATION_MODE=society`, `PUBLIC_ORGANISATION_NAME=Computing Society`, `PUBLIC_EVENT_SCOPE_NAME=University of West London`, `PUBLIC_PLATFORM_NAME=Events at UWL`, and `PUBLIC_AUTH_PROVIDERS` to the configured providers.
- [ ] Deploy and confirm Vercel reports a successful production deployment.
- [ ] Add the final live URL to Supabase's Site URL and redirect URLs, save, then redeploy if you changed Vercel variables.

## 3. Configure and verify the event

- [ ] Sign in with the account that will administer the site. In Supabase SQL editor, grant it admin access using `select private.make_admin('your-login-email');`.
- [ ] Sign out and back in, then create the real event in Studio. Check the title, date/time and timezone, venue, capacity, registration/approval settings, eligibility, description, and contact details.
- [ ] Publish the event and copy its public URL.
- [ ] Open the public URL in a private/incognito browser. Confirm the event is visible, a new attendee can sign in, register, and see a ticket, and the registration appears in Studio. Cancel and remove any test registration before opening sign-ups.
- [ ] Test the sign-in email/provider on a second address and device. If this fails, pause promotion until the provider or SMTP settings are fixed.
- [ ] Share the event URL and state clearly that this is an independent Computing Society platform for UWL events.

## Launch scope

The website, event listing, sign-in and ticket registration are the launch essentials. Calendar feeds, email notifications, Open Badges, Outlook integration, Apple Wallet passes, and official UWL branding are optional and should not block initial registration. Tickets are available in the attendee's account; do not promise ticket emails unless the email Worker has been deployed and verified.
