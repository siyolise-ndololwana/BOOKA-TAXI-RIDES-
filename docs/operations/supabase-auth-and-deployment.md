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

## Database deployment and tests

- Apply the ordered SQL migrations in `supabase/migrations/`.
- The database uses RLS on all 19 public tables.
- The public trip-availability view uses invoker security; seat counts are calculated by a restricted aggregate helper in the non-exposed `private` schema.
- Passenger bookings are created through the `request_booking` RPC, not direct table inserts.
- Existing automated UI/unit tests run in GitHub Actions. The live database test suite also exercises auth-user profile creation, driver application, reviewer approval, vehicle registration, trip publishing, public seat availability, booking privacy, overbooking prevention, driver acceptance, and trip completion inside a rolled-back transaction.

## Remaining production gates

- SMS provider credentials and phone-provider enablement.
- Production app hostname and hosting environment variables.
- Real association/reviewer onboarding and approved routes.
- Secure driver document upload and evidence review.
- Payment-provider integration (cash remains the live MVP method; card payments are not enabled).
