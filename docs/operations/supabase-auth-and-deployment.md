# BOOKA Supabase authentication and deployment setup

This repository is connected to the dedicated BOOKA Supabase project.

## Project values

- Project reference: `dntclteptrlqsbvschsy`
- Project URL: `https://dntclteptrlqsbvschsy.supabase.co`
- Region: `sa-east-1` (São Paulo)
- Client key: use the project's **publishable** key only.

## Phone OTP setup (required before real passenger sign-in)

The app already implements the Supabase phone OTP flow with E.164 phone-number validation and six-digit code verification. Hosted Supabase still requires phone sign-in to be enabled and an SMS provider to be configured.

1. Open [BOOKA Authentication Providers](https://supabase.com/dashboard/project/dntclteptrlqsbvschsy/auth/providers).
2. Enable the **Phone** provider.
3. Configure a supported SMS provider (Twilio, Vonage, or MessageBird). For Twilio, use the Account SID, Auth Token, and Messaging Service SID from the provider account.
4. Keep OTP codes six digits and use a sensible expiry window (five minutes is a practical starting point). Keep send limits enabled to reduce SMS abuse.
5. Configure a CAPTCHA / bot-protection control before opening public sign-ups.
6. Use a dedicated test number and provider test configuration for QA. Do not test by repeatedly sending SMS to real passenger numbers.

Provider credentials are secrets. Enter them directly in Supabase Dashboard; never commit them to this repository or place them in `VITE_*` variables.

## Auth URL configuration

Once the app has a production hostname:

1. Open [BOOKA Auth URL Configuration](https://supabase.com/dashboard/project/dntclteptrlqsbvschsy/auth/url-configuration).
2. Set **Site URL** to the exact production app origin.
3. Add the production origin and local development origin (for example `http://localhost:5173`) to allowed redirect URLs if redirect-based auth flows are enabled.

The current phone OTP flow verifies in place and does not require an external OAuth callback route.

## Hosting environment

Set these variables in the actual hosting provider's environment configuration:

| Variable | Value |
|---|---|
| `VITE_SUPABASE_URL` | `https://dntclteptrlqsbvschsy.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase project's publishable key |
| `SUPABASE_URL` | Same project URL (server runtime) |
| `SUPABASE_PUBLISHABLE_KEY` | Same publishable key (server runtime) |

Never expose a Supabase secret/service-role key in browser code or any variable prefixed with `VITE_`.

### Cloudflare Workers deployment

A manual deployment workflow is prepared at **Actions → Deploy BOOKA to Cloudflare Workers**. Before running it, add these GitHub repository secrets:

- `CLOUDFLARE_API_TOKEN` — token with permission to deploy Workers for the target account.
- `CLOUDFLARE_ACCOUNT_ID` — the Cloudflare account ID.

The workflow builds the Nitro Cloudflare Worker and runs `bunx nitro deploy --prebuilt`. After the first successful deployment, set the resulting production origin as the Supabase Auth Site URL and allowed redirect origin. Do not run deployment until the Cloudflare account and intended production domain are confirmed.

## Database deployment and tests

- Apply the ordered SQL migrations in `supabase/migrations/`.
- The database uses RLS on all public application tables, including private driver-document metadata and recipient-scoped notifications.
- The public trip-availability view uses invoker security; seat counts are calculated by a restricted aggregate helper in the non-exposed `private` schema.
- Passenger bookings are created through the `request_booking` RPC, not direct table inserts.
- Passenger map selections retain coordinates. `search_booka_rides` matches route endpoints within a 20 km radius when approved route coordinates exist, and falls back to text matching for legacy routes.
- Driver evidence is stored in the private `driver-verification` Storage bucket (PDF/JPG/PNG, 10 MB maximum). Object paths are owner-scoped; association reviewers and AAL2 admins receive authorised read access only. Signed URLs are short-lived.
- Vehicles require administrator approval before a driver can activate them or publish a departure. The database enforces this independently of the UI.
- In-app notifications are created for booking requests, booking decisions, document submissions, document reviews and cash collection confirmations. Recipients alone can read their notifications and mark them as read.
- For the cash MVP, only the assigned driver can record a cash fare after a booking is accepted. The transaction creates a confirmed cash payment ledger entry, marks the booking as paid, writes an audit event and notifies the passenger. This is a record of cash collected in person, not an online payment gateway.
- Existing automated UI/unit tests run in GitHub Actions. The live database test suite also exercises auth-user profile creation, driver application, reviewer approval, vehicle registration, trip publishing, public seat availability, booking privacy, overbooking prevention, driver acceptance, and trip completion inside a rolled-back transaction.

## Remaining production gates

- SMS provider credentials and phone-provider enablement.
- Production app hostname and hosting environment variables.
- Real association/reviewer onboarding and approved routes.
- Verify the SMS provider end-to-end. If Twilio returns error `572006`, the provider is rejecting the configured SMS template for the trial account. Resolve the template/provider restriction in Twilio or move to an approved production messaging configuration; do not bypass provider safeguards.
- Production app hostname and hosting environment variables.
- Provision the first administrator account, enrol MFA, then register real associations, reviewer accounts and approved routes/vehicles.
- Select and configure a payment provider (for example, PayFast or Paystack) and its server-side credentials/webhook verification. Cash is the only enabled payment method until this is completed.



### First administrator bootstrap

The first BOOKA administrator must be provisioned manually by a trusted project owner; the public app must never let a user grant themselves the administrator role.

1. Create the first account after the SMS provider is production-ready, or create/invite the account through Supabase Auth.
2. In **Supabase → Authentication → Users**, copy that user's Auth UUID.
3. In **Supabase → SQL Editor**, run the following after replacing the placeholder with the intended administrator's UUID:

```sql
INSERT INTO public.user_roles (user_id, role)
VALUES ('AUTH_USER_UUID', 'admin')
ON CONFLICT DO NOTHING;
```

4. Sign in to BOOKA and open `/admin`. The page will guide the administrator through TOTP authenticator enrollment and a six-digit verification challenge.
5. Only after the authenticator reaches AAL2 will the administration console load. Create and verify real association records, routes, reviewer accounts and vehicles before enabling pilot operations.

Do not grant the admin role to a shared account. Keep the authenticator recovery material private and maintain a separate emergency owner account.
