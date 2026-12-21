import { PaymentStatus, type Role } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { createLogger } from '@/lib/logger';
import type { Locale } from '@/lib/i18n/locale';
import { retrieveCheckoutSession } from '@/modules/payments/billing.service';
import { settleProgramPurchase } from './purchases.service';

const log = createLogger('commerce.checkout');

// Reset Program checkout is permanently disabled: programs are no longer sold
// through the website. No feature flag or Stripe key can turn it back on —
// startProgramCheckout always refuses before creating a Purchase or touching
// Stripe. Existing access (entitlements from earlier purchases or Admin
// grants) is unaffected, and a purchase that was already paid still settles
// through the webhook (modules/commerce/purchases.service.ts).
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

// Return-page fallback for when the webhook is delayed (or not forwarded in
// local development): asks Stripe directly — server-side — whether this
// user's checkout was paid, and settles through the exact same rules as the
// webhook. The redirect itself grants nothing. Never throws.
export async function reconcileProgramPurchase(userId: string, stripeCheckoutSessionId: string) {
  const purchase = await prisma.purchase.findFirst({ where: { userId, stripeCheckoutSessionId } });
  if (!purchase || purchase.status !== PaymentStatus.PENDING) return purchase;
  try {
    const session = await retrieveCheckoutSession(stripeCheckoutSessionId);
    await settleProgramPurchase(session, { expectedUserId: userId });
  } catch (err) {
    log.warn('program purchase reconcile failed; keeping local status', { message: (err as Error).message });
  }
  return prisma.purchase.findFirst({ where: { userId, stripeCheckoutSessionId } });
}
