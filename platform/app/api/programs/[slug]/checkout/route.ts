import { withErrorHandling, ApiError } from '@/lib/api-response';

// Reset Programs are no longer sold through the website, so this endpoint
// never starts a checkout: every request — signed in or not, whatever the
// feature flags say — gets 403 CHECKOUT_DISABLED. It reads no session, calls
// no service and never contacts Stripe. Existing access (entitlements from
// earlier purchases or Admin grants) is not affected.
export async function POST(_req: Request, _ctx: { params: { slug: string } }) {
  return withErrorHandling(async () => {
    throw new ApiError(403, 'CHECKOUT_DISABLED', 'Checkout is not available');
  });
}
