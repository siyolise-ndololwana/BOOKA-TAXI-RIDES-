# BOOKA Paystack payment setup

BOOKA uses Paystack-hosted checkout for online passenger payments. The app never receives card numbers and never treats a browser redirect as proof of payment.

## Supabase Edge Function secrets

Set these under Supabase Dashboard → Edge Functions → Secrets for project `dntclteptrlqsbvschsy`:

- `PAYSTACK_SECRET_KEY`: Paystack test secret key first (`sk_test_...`); use the live key only after end-to-end test approval.
- `PAYSTACK_WEBHOOK_SECRET`: Paystack webhook signing secret (`whsec_...`).
- `BOOKA_APP_URL`: the public HTTPS origin of BOOKA, with no trailing slash (optional for local test; required for production return URL).

Supabase supplies `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions. Never put secret keys in browser environment variables, GitHub source, or chat.

## Paystack Dashboard

1. Use test mode while validating the integration.
2. Add webhook URL: `https://dntclteptrlqsbvschsy.supabase.co/functions/v1/paystack-webhook`.
3. Enable transaction success/failure and refund events.
4. Generate a webhook signing secret and store it as `PAYSTACK_WEBHOOK_SECRET`.
5. Test a passenger booking with an online payment method, wait for driver acceptance, and complete checkout using Paystack test credentials.
6. Confirm the payment ledger changes only after a valid signed webhook arrives.
7. Test cancellation after a confirmed payment and confirm Paystack reports the refund as pending/processed/failed through its refund webhook.

The initializer reads the trusted amount from the BOOKA payment row. It does not accept an amount from the browser. The webhook verifies the Paystack signature, ZAR currency, reference and exact amount before confirming a payment.

## Refunds

Cancellation before payment marks the pending payment failed and creates no refund. Cancellation after a confirmed Paystack payment creates one pending refund request. BOOKA submits it to Paystack and updates the ledger from refund webhook events. Paystack may take time to complete a refund; do not promise instant credit.

Official references:
- https://paystack.com/docs/v2/za/payments/online/quickstart
- https://paystack.com/docs/payments/webhooks/
- https://paystack.com/docs/api/refund/
