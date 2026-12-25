// Product feature flags for decisions that are still open with the client
// (see the V1 decision document). Every flag defaults to the safe "off"
// state; nothing here is a business rule in itself, only a switch.
//
// NEXT_PUBLIC_ so the same value is readable from client components (the
// topbar/drawer/account menu) and server code alike.

function flag(value: string | undefined): boolean {
  return value === 'true' || value === '1';
}

export const features = {
  // Website membership sales — off for now: Skool manages new memberships.
  // Off hides the sales surfaces (nav link, Home strip, account-hub prompts)
  // and refuses new subscriptions. The membership functionality
  // remains in the codebase for possible future reactivation, and existing
  // Stripe memberships stay supported: their webhook sync keeps working and
  // subscribers can still reach /account/membership directly.
  membershipSales: flag(process.env.NEXT_PUBLIC_FEATURE_MEMBERSHIP_SALES),

  // Has no effect: program and course purchases through website Stripe
  // checkout are disabled in code (see modules/commerce/checkout.service.ts),
  // whatever this is set to. Skool manages program payments and access; Stripe
  // on the website is for voluntary donations only. No application code reads
  // this flag; it is kept because existing tests still refer to it.
  programCheckout: flag(process.env.NEXT_PUBLIC_FEATURE_PROGRAM_CHECKOUT),

  // Shows an inactive "coming soon" button on the pages of programs the
  // visitor has no access to. Display only: no price is shown and it cannot
  // start a payment. On by default outside production, opt-in in production.
  pricingPreview:
    flag(process.env.NEXT_PUBLIC_FEATURE_PRICING_PREVIEW) || process.env.NODE_ENV !== 'production',

  // Founding Members pricing/status. Off until cap and prices are confirmed.
  founders: flag(process.env.NEXT_PUBLIC_FEATURE_FOUNDERS),

  // Shows programs whose manifest is not yet `published` (placeholder
  // content) so they can be reviewed. On by default outside production;
  // in production only an explicit opt-in turns it on.
  programsPreview:
    flag(process.env.NEXT_PUBLIC_FEATURE_PROGRAMS_PREVIEW) || process.env.NODE_ENV !== 'production',

  // Newsletter signup in the site footer. No subscription provider/backend
  // exists yet (see lib/newsletter.ts), so this stays off: with it on, the
  // form renders but every submission reports the service error rather than
  // a success it can't deliver. Turn on only once lib/newsletter.ts is wired
  // to a real provider.
  newsletter: flag(process.env.NEXT_PUBLIC_FEATURE_NEWSLETTER),

  // Help assistant (modules/support): a small FAQ/navigation chat with fixed
  // answers, matched by keywords in the browser. No AI, API or key needed.
  supportChat: flag(process.env.NEXT_PUBLIC_FEATURE_SUPPORT_CHAT),
};
