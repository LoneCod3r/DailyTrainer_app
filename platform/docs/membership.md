# Membership module (website sales off)

Status: **implemented, with website membership sales switched off.** Skool
currently manages new memberships. The module remains in the codebase to
support memberships that already exist in Stripe, and for possible future
reactivation. See [`billing.md`](./billing.md) for the underlying Stripe
architecture.

## Current rules

- **Skool** manages all new memberships, payments and program access. The
  website has no automatic link to Skool yet.
- **Website membership sales and new subscriptions** are off for now. This
  depends on `NEXT_PUBLIC_FEATURE_MEMBERSHIP_SALES` staying `"false"` (the default);
  setting it to `"true"` would reopen the old checkout.
- **Website membership functionality** remains in the codebase for possible
  future reactivation.
- **Existing Stripe memberships:** webhook synchronization
  (`customer.subscription.*`) remains supported. A membership does not open
  programs.
- **Stripe donations** remain available, independently of memberships.

## What this module contains

In use, for existing subscribers:

- `/account/membership` shows an existing subscriber their subscription and a
  link to Billing. Everyone else sees that membership is not offered.
- `/account/billing` shows the subscription, payment method and invoices, and
  opens Stripe's hosted Customer Portal — this is how a member cancels or
  updates their payment method, rather than a custom cancellation UI.

Kept, but not for new memberships while Skool manages them:

- Admin CRUD for `MembershipPlan` (`/admin/membership`), each plan backed by a
  real Stripe Product/Price (Test Mode). The page still works, and creating
  or editing a plan still changes Stripe, but plans are not offered on the
  website.

Switched off, kept for possible reactivation:

- The list of active plans with a "Join" button that started a Stripe
  subscription Checkout Session (originally a public pricing page at
  `/membership`, later `/account/membership`).

## Bug fixed while building this module (historical)

The checkout described here is currently switched off. The metadata and plan
matching still matter for syncing existing subscriptions.

`createSubscriptionCheckout` (in `modules/payments/billing.service.ts`) set
`metadata` only on the Checkout Session, not on the Subscription Stripe
creates from it. The `customer.subscription.created`/`.updated` webhook
handlers read `sub.metadata.userId`/`membershipPlanId` — without
`subscription_data.metadata` on the Checkout Session, a completed
subscription checkout would never have been recorded in the database. Fixed
by passing `subscription_data: { metadata: { userId, membershipPlanId } }`.

That metadata is fixed at checkout, so the stored plan is not taken from it:
the webhook maps the subscription item's Price → Product to the
`MembershipPlan` with that `stripeProductId`, so a plan switch made in Stripe
(e.g. the Customer Portal) updates the local plan. If the Product matches no
plan (or more than one), a new subscription row falls back to the metadata
plan and an existing row keeps its plan.

## Stripe Price immutability

Stripe Prices can't be edited once created. `modules/membership/membership.service.ts`'s
`updatePlan` handles this: if `amount`/`currency`/`interval` change, it calls
`replaceMembershipPlanPrice` (in `billing.service.ts`), which creates a new
Price on the same Product and archives (`active: false`) the old one. The
Product itself (name/description) is updated in place. Existing subscribers
keep billing at their original Price — Stripe does not retroactively change
an active subscription. (Resubscribing at a new price is not possible
on the website while sales are off.)

## Endpoints

- `GET /api/membership/plans` — **switched off**: public, but always returns an
  empty list while sales are off.
- `POST /api/membership/subscribe` — **switched off**: signed-in requests get 403
  `MEMBERSHIP_SALES_CLOSED` while sales are off, before any plan lookup or
  Stripe call. With sales on, it returns a Stripe Checkout URL.
- `POST /api/membership/portal` — in use for existing subscriptions;
  authenticated; `{ }` → `{ url }` (Stripe Customer Portal URL).
- `GET /api/admin/membership-plans`, `POST /api/admin/membership-plans` —
  admin only.
- `PATCH /api/admin/membership-plans/:id` — admin only; also used to
  activate/deactivate a plan.

No new database migration was needed — `MembershipPlan` and `Subscription`
were already modeled in the billing foundation phase.

## What is NOT implemented

These were never built here:

- Membership-gated access to content/courses/discussions. A
  subscription is only displayed (via `getActiveSubscriptionForUser`); it does
  not unlock content. Program access on the website uses entitlements granted
  by an Admin.
- Multiple simultaneous plans per user, prorated upgrades/downgrades beyond
  what the Stripe Customer Portal already offers.
- Admin views of subscription history, failed payments, or refunds.
- Free trials — `MembershipPlan`/checkout have no trial-period wiring.

## Manually configure in Stripe (Test Mode)

Nothing for new memberships while Skool manages them. For
existing subscriptions, the Customer Portal must be configured — see
`billing.md`.

## Possible future reactivation

Keep this module, its data and the `customer.subscription.*` webhook handling
in place. Website sales are controlled by
`NEXT_PUBLIC_FEATURE_MEMBERSHIP_SALES`. Before turning it on, review the plan,
the Stripe setup (test mode only today) and how it would work alongside Skool.
