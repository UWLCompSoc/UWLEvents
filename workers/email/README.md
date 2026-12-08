# UWL Events email Worker

This Worker sends registration status and event announcement messages through Microsoft Graph. Supabase inserts messages into a private outbox in the same transaction as the event change, so mail is not lost when an app request ends. A five-minute Cloudflare schedule drains up to ten recipients per run. The SQL daily limit defaults to 1,000 individual recipients and is configurable; confirm the approved mailbox and tenant policy with UWL IT before enabling delivery.

## Setup

1. Run `supabase/18_email_delivery.sql` after migrations `01` through `17`.
2. In Microsoft Entra, create an app registration in the UWL tenant with the Microsoft Graph **Application** permission `Mail.Send`; an administrator must grant tenant-wide consent. UWL IT must approve and configure the sender mailbox. Use the least-privilege mailbox policy available to your tenant.
3. From this folder, install the Wrangler development dependency (`npm install`) and edit `wrangler.toml` with the Supabase URL, deployed app URL, approved sender address and daily recipient limit.
4. Add Cloudflare Worker secrets: `SUPABASE_SERVICE_ROLE_KEY`, `EMAIL_TENANT_ID`, `EMAIL_CLIENT_ID`, `EMAIL_CLIENT_SECRET`, and a long random `EMAIL_WORKER_TOKEN`. These values must stay in Cloudflare secrets; never put them in the app or Git.
5. Deploy with `npm run deploy`. The scheduled trigger drains the queue every five minutes. A manual `POST /drain` is also available with `Authorization: Bearer <EMAIL_WORKER_TOKEN>` for recovery or controlled operations.

Registration pending/confirmed/waitlist/declined/cancelled status changes send one message to the account email. Optional organiser announcements are sent only to active registrants who opted in on Profile, matching the selected audience. Announcement deletion does not recall email already sent. Delivery is at-least-once if a network failure occurs after Microsoft accepts a message, so rare duplicates are possible. Messages retry with backoff up to five attempts, then appear as failed in the Studio delivery counts.

The queue outbox contains recipient email addresses and message content. RLS denies direct access to app users; only narrowly scoped service-role RPCs let the Worker claim and complete deliveries. The service-role key is used only server side. The default daily ceiling is a safety cap, not a statement of UWL's mailbox entitlement; set it to the lower of the IT-approved cap and the limit accepted by the tenant.
