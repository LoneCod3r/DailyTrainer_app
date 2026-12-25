import type { Role } from '@prisma/client';
import type { Locale } from '@/lib/i18n/locale';

// Reset Program checkout is permanently disabled: programs are no longer sold
// through the website. No feature flag or Stripe key can turn it back on —
// startProgramCheckout always refuses before creating a Purchase or touching
// Stripe. Existing access (entitlements from earlier purchases or Admin
// grants) is unaffected, and no Stripe event can create or change access.
export function isProgramCheckoutAvailable(): boolean {
  return false;
}

export class CheckoutError extends Error {
  constructor(public code: 'DISABLED' | 'NOT_FOUND' | 'NOT_PURCHASABLE' | 'ALREADY_OWNED') {
    super(code);
  }
}

// Kept so any remaining caller gets a clear, typed refusal. Never creates a
// Purchase and never calls Stripe.
export async function startProgramCheckout(_input: {
  user: { id: string; role: Role };
  programSlug: string;
  locale: Locale;
}): Promise<{ url: string }> {
  throw new CheckoutError('DISABLED');
}
