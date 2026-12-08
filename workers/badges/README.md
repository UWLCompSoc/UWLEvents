# Open Badges issuer Worker

This Worker issues Open Badges 3.0 attendance credentials only after a signed-in learner has checked in to an ended, published event. It signs credentials with the 1EdTech `eddsa-rdfc-2022` Data Integrity cryptosuite, serves the issuer profile and credential documents, verifies signatures, stores credentials for revocation, and never sends signing secrets to the browser.

These badges certify recorded attendance, not mastery of event skills. Set `BADGE_ISSUER_NAME` to the society or organisation that actually runs the events. A community deployment must not present its credentials as University awards unless UWL has approved that use. This implementation is not a claim of 1EdTech product certification.

## Set up and deploy

1. Run `supabase/17_open_badges.sql` after migrations `01` through `16`.
2. In this folder, run `npm install`.
3. Edit `wrangler.toml`: set the Supabase URL, public anon/publishable key, deployed app URL, `BADGE_ISSUER_NAME`, and Worker `BADGE_ISSUER_ID`. The issuer ID must be the final Worker URL plus `/issuer` and must not change after the key is created.
4. Generate a signing key with `npm run keygen -- https://your-worker.workers.dev/issuer`. The private key is written to the ignored local `badge-key.json` file. Keep it out of Git and delete the local file after uploading it as a secret.
5. Deploy once with `npx wrangler deploy` to reserve the Worker URL. If it differs from the URL in `wrangler.toml`, update the issuer ID, generate a new key, and deploy again.
6. In Cloudflare **Workers & Pages → community-events-badges → Settings → Variables and Secrets**, add these secrets:
   - `BADGE_KEY_JSON`: paste the generated `badge-key.json` contents.
   - `SUPABASE_SERVICE_ROLE_KEY`: Supabase's service-role/secret key. This is used only by this server-side Worker to persist and revoke credentials. Never add it to the app, a `PUBLIC_*` setting, or the repository.
7. Set the static app's `PUBLIC_BADGE_WORKER_URL` to the Worker base URL and rebuild the app.

The Worker uses the user's Supabase access token to validate sign-in and check their own attendance. It uses the service-role key only for the private credential table; that key stays in Cloudflare's encrypted secret store. The issuer profile and credential documents are public by design. Each credential has an unpredictable URL and includes the recipient's name and event title.

## Routes

| Route | Use |
| --- | --- |
| `GET /health` | Worker health check |
| `GET /issuer` | Issuer profile and public assertion key |
| `POST /issue` | Issue or retrieve the signed badge for the signed-in user's checked-in event |
| `GET /credentials/<id>` | Public JSON-LD credential; returns 410 if revoked |
| `POST /verify` | Verify the Data Integrity signature and current revocation record |

The app's Profile page lists attended events with a badge download button. Event organisers can revoke event credentials in Studio; learners can revoke their own from Profile. A downloaded credential remains portable, but verifiers who check it with the issuer endpoint will see revocation.

## Free-tier notes

Cloudflare Workers and Supabase usage is subject to their free-plan quotas. Credential contexts are fetched from their standards publishers during signing or verification. The credential database stores names and attendance credential documents, so the event operator should include that processing in its privacy notice and retention plan before real attendee use.
