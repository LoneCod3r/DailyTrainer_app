# Billing & Payments — Donations (Stripe, Test Mode)

Status: **voluntary donations only, in Stripe test mode**. No live payments
are processed yet.

## Current rules

- **Skool** manages all new memberships, payments and program access. The
  website has no automatic link to Skool yet.
- **Stripe on the website** is used only for voluntary donations.
- **Program and course purchases** through website Stripe checkout are
  disabled in code. No environment variable or Stripe key turns them on.
- **The Stripe webhook never creates, grants, revokes or changes program
  access.** On the website, program access is granted or revoked only by an
  Admin.
- **Website memberships:** not sold for now, but the functionality remains in
  the codebase for possible future reactivation. Synchronization of existing
  Stripe memberships remains supported.
- **Donations** work independently of memberships.

See also "Payments and program access — current rules" in
[`v1-implementation-notes.md`](./v1-implementation-notes.md).

## What exists today

- The donation page (`/account/donation`) and its checkout
  (`app/api/donations/checkout`), for signed-in users.
- Database models for memberships, subscriptions, one-off payments,
  past purchases, donations, and a webhook audit log.
- A single billing service (`modules/payments/billing.service.ts`)
  wrapping the Stripe SDK — nothing else in the app should import `stripe`
  directly.
- A verified, idempotent webhook endpoint (`app/api/webhooks/stripe`).
- Server-side validation for donation amounts/currency
  (`lib/validations/billing.ts`).
- Tests (`tests/billing.test.ts`) using mocked Prisma/Stripe clients — no
  real Stripe calls are made in tests.
- For existing memberships: the Billing page with invoices and Stripe's
  Customer Portal.

**Not** implemented:

- Refund UI
- Payment-related notifications
- Payment analytics

## Architecture

```
User → Stripe Customer → Donation     (the only payment the website takes)
                        → Subscription (existing memberships, kept in sync)

Kept in the database, not written by any website checkout:
  Purchase (past program purchases, read-only history)
  Payment  (generic one-off record)
```

- `User.stripeCustomerId` — set lazily on first donation via
  `getOrCreateStripeCustomer()`. A conditional `updateMany` (`WHERE
  stripeCustomerId IS NULL`) prevents a race from creating two Stripe
  Customers for the same user; if a race is detected, the just-created
  Stripe customer is deleted and the winner's id is reused.
- All amounts are stored in the smallest currency unit (cents), matching
  Stripe's convention.
- **The backend/database is the source of truth for payment state.** A
  Checkout success redirect alone never marks anything paid. A donation is
  settled by a verified webhook event (`handleWebhook`) or, if that is
  delayed, by the confirmation page asking Stripe directly whether the
  session was paid (`reconcileDonationFromCheckoutSession()`).

## Database models (`prisma/schema.prisma`)

- `MembershipPlan` — website membership plan (price/interval), linked to a
  Stripe Product/Price. Not offered while website sales are off.
- `Subscription` — one per website membership subscription; status mirrors
  Stripe's subscription status model.
- `Payment` — generic one-off payment record (`type`: membership | course |
  donation | other).
- `Purchase` — past Reset Program purchases, kept as read-only history.
  Nothing on the website creates or updates these rows any more. `courseId`
  is a plain string field that holds the catalog product slug (e.g. `reset-28-days`).
- `Donation` — `userId` is nullable, but the donation checkout currently
  requires signing in.
- `PaymentEvent` — one row per processed Stripe webhook event id, used for
  idempotency and debugging.

## Statuses

`PaymentStatus`: `PENDING | PROCESSING | SUCCEEDED | FAILED | CANCELED |
REFUNDED | REQUIRES_ACTION`

`SubscriptionStatus`: `ACTIVE | TRIALING | PAST_DUE | CANCELED | INCOMPLETE
| INCOMPLETE_EXPIRED | UNPAID` (mirrors Stripe's subscription status
model).

Nothing in this codebase uses a boolean `paid = true/false` flag — status
is always one of the enums above.

## Webhook flow (`app/api/webhooks/stripe/route.ts`)

1. Read the **raw** request body (`req.text()` — required for signature
   verification; do not `JSON.parse` before verifying).
2. Verify the `stripe-signature` header against `STRIPE_WEBHOOK_SECRET`
   using `stripe.webhooks.constructEvent`. Invalid signature → `400`,
   nothing is processed.
3. `handleWebhook(event)`:
   - Looks up `PaymentEvent` by `event.id`. If found, the event is a
     duplicate/retry — return early (`{ duplicate: true }`), nothing is
     re-applied.
   - Otherwise, dispatch on `event.type` (`processStripeEvent`), updating
     the relevant `Donation` / `Subscription` / `Payment` row(s), then
     record a `PaymentEvent` row with `status: "processed"`. `Purchase` and
     `Entitlement` rows are never touched.
   - If processing throws, a `PaymentEvent` row is still recorded with
     `status: "error"` and the error message, and the route responds `500`
     so Stripe retries.
4. Handled event types today:
   - `checkout.session.completed`,
     `checkout.session.async_payment_succeeded` — donations only. A donation
     is marked `SUCCEEDED` only when the session's `payment_status` is `paid`.
   - `customer.subscription.created` / `.updated` / `.deleted` — keep
     existing memberships in sync. They never open programs.
   - `payment_intent.succeeded` / `.payment_failed` — update the status of a
     matching `Payment` row, if there is one.

   Everything else, including program or course checkout sessions and
   `charge.refunded`, is recorded in `PaymentEvent` but not acted on.

## Environment variables

Needed only to work on donations or website memberships. Add to `.env` (see
`.env.example`):

```
STRIPE_SECRET_KEY=sk_test_...
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

`lib/stripe.ts` refuses to start with a non-`sk_test_` key while
`NODE_ENV=production`, as a guardrail for this billing-foundation phase
(remove that guard only once a real, reviewed live-payments path exists).

## Running Stripe Test Mode locally

1. Create a free Stripe account if you don't have one, and switch to
   **Test mode** in the dashboard.
2. Copy your test keys from
   https://dashboard.stripe.com/test/apikeys into `.env`.
3. Install the [Stripe CLI](https://stripe.com/docs/stripe-cli) and run:
   ```bash
   stripe listen --forward-to localhost:3000/api/webhooks/stripe
   ```
   This prints a `whsec_...` value — put it in `STRIPE_WEBHOOK_SECRET`.
4. Use Stripe's test card `4242 4242 4242 4242` (any future expiry, any
   CVC) on the donation page (`/account/donation`).

## What you must manually configure in the Stripe Dashboard

- Donations need no Product or Price: the amount is sent with each checkout.
- Do not create Products or Prices for programs or courses, or for new
  memberships while Skool manages them.
- Existing memberships only: the Customer Portal (Settings → Billing →
  Customer portal) must be configured for `createCustomerPortalSession()` to
  work end-to-end.
- No live keys and no production webhook endpoint are needed for test mode.

## Stripe Hosted Invoice Page language (known behavior, not a bug)

The Billing page's invoice **View** link is Stripe's `hosted_invoice_url`,
used exactly as returned by the Stripe API (`listInvoicesForUser()` in
`billing.service.ts`, rendered by `components/account/InvoiceHistory.tsx`).
DailyTrainer does not modify that URL or append any locale parameter to it.

- Stripe's Hosted Invoice Page picks its language from the viewer's
  **browser language/settings**, not from the DailyTrainer UI language.
- The Stripe Customer's `preferred_locales` does **not** control the Hosted
  Invoice Page language. Stripe documents it as localizing invoice and
  receipt emails and PDFs (and credit note PDFs), so it is not a fix for this.
- Verified in Stripe test mode: the same invoice and customer rendered in
  English or Bulgarian purely depending on the browser locale, and changing
  the customer's `preferred_locales` had no effect on the page. (The test
  invoice was a manually created `send_invoice` invoice; subscription-generated
  invoices were not separately tested, and Stripe's docs do not distinguish
  them.)
- So an English DailyTrainer UI can legitimately open a Bulgarian Stripe
  invoice page when the browser language is Bulgarian. This is Stripe's
  behavior, not a DailyTrainer localization bug.
- There is no documented, supported Stripe mechanism for forcing the Hosted
  Invoice Page language through `hosted_invoice_url`. Do not append
  undocumented parameters such as `?locale=en`, do not rewrite the URL, and
  do not sync `preferred_locales` to try to change it.

Stripe references:

- [Language recognition for invoices with Stripe Billing](https://support.stripe.com/questions/language-recognition-for-invoices-with-stripe-billing)
- [Hosted invoice page](https://docs.stripe.com/invoicing/hosted-invoice-page)
- [Customers (Invoicing), email and PDF language localization](https://docs.stripe.com/invoicing/customer)

## Production considerations (not addressed in this phase)

- Switching `STRIPE_SECRET_KEY`/`STRIPE_PUBLISHABLE_KEY` to live keys, and
  removing the test-key guard in `lib/stripe.ts` only after a security
  review of the full payment path.
- A durable, shared idempotency store if the app ever runs the webhook
  handler across multiple concurrent instances with a race on the same
  event (Postgres unique constraint on `PaymentEvent.eventId` already
  prevents double-processing; make sure retries still hit the same
  database).
- Donation refunds are made in the Stripe Dashboard; the website does not
  update the donation's status afterwards.

## Future implementation steps (suggested order)

1. ~~**Membership module**~~ — built. Website sales are off while Skool
   manages new memberships; kept for possible future reactivation. See
   [`membership.md`](./membership.md).
2. ~~**Donations module**~~ — done (`createDonationCheckout()`).
3. Live donations, after the security review described above.
4. Optional admin view of `Donation` rows, with a `PaymentEvent` viewer for
   debugging.
