import { describe, it, expect, vi, beforeEach } from 'vitest';

// Reset Program one-time purchases (Stripe TEST MODE): checkout creation,
// webhook settlement → Purchase + Entitlement, idempotency, failures and
// refunds. Only the session, the database and Stripe are mocked.
const featureState = { programCheckout: true };
vi.mock('@/lib/features', () => ({
  features: {
    get programCheckout() {
      return featureState.programCheckout;
    },
    programsPreview: true,
    pricingPreview: true,
    membershipSales: false,
    founders: false,
  },
}));

const tx = { entitlement: { findFirst: vi.fn(), create: vi.fn() } };
vi.mock('@/lib/prisma', () => ({
  prisma: {
    purchase: { findFirst: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    entitlement: { findFirst: vi.fn(), updateMany: vi.fn() },
    paymentEvent: { findUnique: vi.fn(), create: vi.fn(), updateMany: vi.fn(), upsert: vi.fn() },
    user: { findUnique: vi.fn(), updateMany: vi.fn() },
    $transaction: vi.fn(async (arg: any) => (typeof arg === 'function' ? arg(tx) : Promise.all(arg))),
  },
}));
vi.mock('next-auth', () => ({ getServerSession: vi.fn() }));
vi.mock('@/lib/auth', () => ({ authOptions: {} }));
vi.mock('next/headers', () => ({ cookies: () => ({ get: () => undefined }) }));

const stripeMock = {
  customers: { create: vi.fn(), retrieve: vi.fn(), update: vi.fn() },
  checkout: { sessions: { create: vi.fn(), retrieve: vi.fn() } },
};
vi.mock('@/lib/stripe', () => ({
  getStripeClient: () => stripeMock,
  isStripeConfigured: () => true,
  isStripeTestMode: () => true,
}));

const { prisma } = await import('@/lib/prisma');
const { getServerSession } = await import('next-auth');
const checkout = await import('@/modules/commerce/checkout.service');
const purchases = await import('@/modules/commerce/purchases.service');
const { handleWebhook } = await import('@/modules/payments/billing.service');
const checkoutRoute = await import('@/app/api/programs/[slug]/checkout/route');

const USER = { id: 'u1', role: 'USER' as const };

function paidSession(overrides: Record<string, any> = {}) {
  return {
    id: 'cs_test_1',
    object: 'checkout.session',
    mode: 'payment',
    payment_status: 'paid',
    amount_total: 14900,
    currency: 'eur',
    payment_intent: 'pi_test_1',
    metadata: { kind: 'program', purchaseId: 'p1', userId: 'u1', productSlug: 'reset-28-days', programSlug: '28-days' },
    ...overrides,
  } as any;
}

const pendingPurchase = {
  id: 'p1',
  userId: 'u1',
  courseId: 'reset-28-days',
  amount: 14900,
  currency: 'eur',
  status: 'PENDING',
  stripeCheckoutSessionId: 'cs_test_1',
};

beforeEach(() => {
  vi.clearAllMocks();
  featureState.programCheckout = true;
  (prisma.user.findUnique as any).mockResolvedValue({ id: 'u1', stripeCustomerId: 'cus_test' });
  stripeMock.customers.retrieve.mockResolvedValue({ id: 'cus_test', preferred_locales: ['en'] });
  (prisma.entitlement.findFirst as any).mockResolvedValue(null);
  (prisma.purchase.findFirst as any).mockResolvedValue(null);
  tx.entitlement.findFirst.mockResolvedValue(null);
  tx.entitlement.create.mockResolvedValue({ id: 'e1' });
});

describe('startProgramCheckout (permanently disabled)', () => {
  it.each(['1-day', '3-days', '7-days', '28-days'])(
    '%s: refused with DISABLED even with the feature flag and a Stripe test key',
    async (programSlug) => {
      featureState.programCheckout = true;
      await expect(checkout.startProgramCheckout({ user: USER, programSlug, locale: 'en' })).rejects.toMatchObject({
        code: 'DISABLED',
      });
      expect(prisma.purchase.create).not.toHaveBeenCalled();
      expect(prisma.purchase.findFirst).not.toHaveBeenCalled();
      expect(stripeMock.checkout.sessions.create).not.toHaveBeenCalled();
      expect(stripeMock.checkout.sessions.retrieve).not.toHaveBeenCalled();
    },
  );

  it('is refused for Community, Trainer and unknown slugs too, without side effects', async () => {
    for (const slug of ['community', 'trainer', 'reset-28-days', 'nope']) {
      await expect(checkout.startProgramCheckout({ user: USER, programSlug: slug, locale: 'en' })).rejects.toMatchObject({
        code: 'DISABLED',
      });
    }
    expect(prisma.purchase.create).not.toHaveBeenCalled();
    expect(stripeMock.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it('reports checkout as unavailable regardless of the feature flag', () => {
    featureState.programCheckout = true;
    expect(checkout.isProgramCheckoutAvailable()).toBe(false);
    featureState.programCheckout = false;
    expect(checkout.isProgramCheckoutAvailable()).toBe(false);
  });

  it('does not touch existing entitlements', async () => {
    await expect(checkout.startProgramCheckout({ user: USER, programSlug: '7-days', locale: 'en' })).rejects.toThrow();
    expect(prisma.entitlement.updateMany).not.toHaveBeenCalled();
    expect(tx.entitlement.create).not.toHaveBeenCalled();
  });
});

describe('settleProgramPurchase (webhook / reconcile)', () => {
  it('a paid session marks the Purchase SUCCEEDED and grants the program', async () => {
    (prisma.purchase.findUnique as any).mockResolvedValue(pendingPurchase);
    (prisma.purchase.updateMany as any).mockResolvedValue({ count: 1 });

    expect(await purchases.settleProgramPurchase(paidSession())).toBe('settled');
    expect((prisma.purchase.updateMany as any).mock.calls[0][0]).toMatchObject({
      where: { id: 'p1' },
      data: { status: 'SUCCEEDED', stripeCheckoutSessionId: 'cs_test_1', stripePaymentIntentId: 'pi_test_1' },
    });
    expect(tx.entitlement.create.mock.calls[0][0].data).toEqual({
      userId: 'u1',
      programSlug: '28-days',
      source: 'PURCHASE',
      purchaseId: 'p1',
    });
  });

  it('is idempotent: a retried event creates no second Purchase update or Entitlement', async () => {
    (prisma.purchase.findUnique as any).mockResolvedValue({ ...pendingPurchase, status: 'SUCCEEDED' });
    (prisma.purchase.updateMany as any).mockResolvedValue({ count: 0 });
    tx.entitlement.findFirst.mockResolvedValue({ id: 'e1' }); // already granted

    expect(await purchases.settleProgramPurchase(paidSession())).toBe('already-settled');
    expect(tx.entitlement.create).not.toHaveBeenCalled();
  });

  it('an unpaid (delayed) session grants nothing', async () => {
    (prisma.purchase.findUnique as any).mockResolvedValue(pendingPurchase);
    expect(await purchases.settleProgramPurchase(paidSession({ payment_status: 'unpaid' }))).toBe('not-paid');
    expect(prisma.purchase.updateMany).not.toHaveBeenCalled();
    expect(tx.entitlement.create).not.toHaveBeenCalled();
  });

  it.each([
    ['amount', { amount_total: 100 }],
    ['currency', { currency: 'usd' }],
    ['user', { metadata: { ...paidSession().metadata, userId: 'someone-else' } }],
    ['product', { metadata: { ...paidSession().metadata, productSlug: 'reset-1-day' } }],
    ['mode', { mode: 'subscription' }],
    ['session', { id: 'cs_other' }],
  ])('a %s mismatch grants nothing', async (_label, overrides) => {
    (prisma.purchase.findUnique as any).mockResolvedValue(pendingPurchase);
    expect(await purchases.settleProgramPurchase(paidSession(overrides))).toBe('mismatch');
    expect(prisma.purchase.updateMany).not.toHaveBeenCalled();
    expect(tx.entitlement.create).not.toHaveBeenCalled();
  });

  it('never resurrects a cancelled/failed/refunded purchase', async () => {
    (prisma.purchase.findUnique as any).mockResolvedValue({ ...pendingPurchase, status: 'REFUNDED' });
    (prisma.purchase.updateMany as any).mockResolvedValue({ count: 0 });
    expect(await purchases.settleProgramPurchase(paidSession())).toBe('mismatch');
    expect(tx.entitlement.create).not.toHaveBeenCalled();
  });

  it('the return-page reconcile uses the same rules, scoped to the signed-in user', async () => {
    (prisma.purchase.findFirst as any).mockResolvedValueOnce({ ...pendingPurchase, userId: 'u2' });
    stripeMock.checkout.sessions.retrieve.mockResolvedValue(paidSession());
    (prisma.purchase.findUnique as any).mockResolvedValue(pendingPurchase);
    await checkout.reconcileProgramPurchase('u2', 'cs_test_1');
    // Session belongs to u1 → nothing granted to u2.
    expect(tx.entitlement.create).not.toHaveBeenCalled();
  });
});

describe('Stripe webhook events for Reset purchases', () => {
  const event = (type: string, object: any, id = `evt_${type}`) => ({ id, type, data: { object } }) as any;

  beforeEach(() => {
    (prisma.paymentEvent.findUnique as any).mockResolvedValue(null);
    // recordWebhookOutcome's bookkeeping (first delivery → create).
    (prisma.paymentEvent.updateMany as any).mockResolvedValue({ count: 0 });
    (prisma.paymentEvent.create as any).mockResolvedValue({});
  });

  it('checkout.session.completed (paid) → SUCCEEDED purchase + entitlement', async () => {
    (prisma.purchase.findUnique as any).mockResolvedValue(pendingPurchase);
    (prisma.purchase.updateMany as any).mockResolvedValue({ count: 1 });
    await handleWebhook(event('checkout.session.completed', paidSession()));
    expect(tx.entitlement.create).toHaveBeenCalledTimes(1);
  });

  it('a redelivered, already-processed event is ignored entirely', async () => {
    (prisma.paymentEvent.findUnique as any).mockResolvedValue({ status: 'processed' });
    const result = await handleWebhook(event('checkout.session.completed', paidSession()));
    expect(result).toEqual({ duplicate: true });
    expect(prisma.purchase.findUnique).not.toHaveBeenCalled();
  });

  it('async_payment_failed → FAILED, expired → CANCELED, never an entitlement', async () => {
    (prisma.purchase.updateMany as any).mockResolvedValue({ count: 1 });
    await handleWebhook(event('checkout.session.async_payment_failed', paidSession({ payment_status: 'unpaid' })));
    await handleWebhook(event('checkout.session.expired', paidSession({ payment_status: 'unpaid', status: 'expired' })));
    const statuses = (prisma.purchase.updateMany as any).mock.calls.map((c: any) => c[0].data.status);
    expect(statuses).toEqual(['FAILED', 'CANCELED']);
    expect(tx.entitlement.create).not.toHaveBeenCalled();
  });

  it('a full refund marks the purchase REFUNDED and revokes its access; a partial one changes nothing', async () => {
    (prisma.purchase.findFirst as any).mockResolvedValue({ ...pendingPurchase, status: 'SUCCEEDED' });
    await handleWebhook(event('charge.refunded', { payment_intent: 'pi_test_1', refunded: false }, 'evt_partial'));
    expect(prisma.$transaction).not.toHaveBeenCalled();

    await handleWebhook(event('charge.refunded', { payment_intent: 'pi_test_1', refunded: true }, 'evt_full'));
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });
});

describe('POST /api/programs/[slug]/checkout (permanently disabled)', () => {
  const post = (slug: string) => checkoutRoute.POST(new Request('http://x', { method: 'POST' }), { params: { slug } });

  it.each([
    ['a visitor', null],
    ['a verified member', { user: { id: 'u-r1', role: 'USER', emailVerified: new Date() } }],
    ['an unverified member', { user: { id: 'u-r2', role: 'USER', emailVerified: null } }],
    ['a moderator', { user: { id: 'u-r3', role: 'MODERATOR', emailVerified: new Date() } }],
    ['an admin', { user: { id: 'u-r4', role: 'ADMIN', emailVerified: new Date() } }],
  ])('returns 403 CHECKOUT_DISABLED for %s, even with the feature flag on', async (_who, session) => {
    featureState.programCheckout = true;
    (getServerSession as any).mockResolvedValue(session);
    const res = await post('1-day');
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe('CHECKOUT_DISABLED');
    expect(prisma.purchase.create).not.toHaveBeenCalled();
    expect(stripeMock.checkout.sessions.create).not.toHaveBeenCalled();
    expect(stripeMock.customers.create).not.toHaveBeenCalled();
  });
});
