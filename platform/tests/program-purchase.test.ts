import { describe, it, expect, vi, beforeEach } from 'vitest';

// Reset Programs are not sold through the website, and Stripe is used for
// voluntary donations only: checkout always refuses, and no Stripe event may
// create, grant, revoke or change program access. Only the session, the
// database and Stripe are mocked.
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

const tx = { entitlement: { findFirst: vi.fn(), create: vi.fn(), updateMany: vi.fn() } };
vi.mock('@/lib/prisma', () => ({
  prisma: {
    purchase: { findFirst: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    entitlement: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn(), upsert: vi.fn() },
    donation: { findUnique: vi.fn(), updateMany: vi.fn() },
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

describe('Stripe webhook events never touch program purchases or access', () => {
  const event = (type: string, object: any) => ({ id: `evt_${type}`, type, data: { object } }) as any;
  const charge = (refunded: boolean) => ({ object: 'charge', payment_intent: 'pi_test_1', refunded });

  beforeEach(() => {
    (prisma.paymentEvent.findUnique as any).mockResolvedValue(null);
    // recordWebhookOutcome's bookkeeping (first delivery → create).
    (prisma.paymentEvent.updateMany as any).mockResolvedValue({ count: 0 });
    (prisma.paymentEvent.create as any).mockResolvedValue({});
  });

  // Each event matches a stored purchase exactly — the case that used to
  // grant access (PENDING) or end it (SUCCEEDED, on a full refund).
  it.each([
    ['checkout.session.completed', 'PENDING', paidSession()],
    ['checkout.session.completed', 'PENDING', paidSession({ metadata: { kind: 'course', userId: 'u1', courseId: 'c1' } })],
    ['checkout.session.async_payment_succeeded', 'PENDING', paidSession()],
    ['checkout.session.async_payment_failed', 'PENDING', paidSession({ payment_status: 'unpaid' })],
    ['checkout.session.expired', 'PENDING', paidSession({ payment_status: 'unpaid', status: 'expired' })],
    ['charge.refunded', 'SUCCEEDED', charge(true)],
    ['charge.refunded', 'SUCCEEDED', charge(false)],
  ])('%s with a matching %s purchase is recorded but changes nothing', async (type, status, object) => {
    const stored = { ...pendingPurchase, status, stripePaymentIntentId: 'pi_test_1' };
    (prisma.purchase.findUnique as any).mockResolvedValue(stored);
    (prisma.purchase.findFirst as any).mockResolvedValue(stored);
    (prisma.purchase.updateMany as any).mockResolvedValue({ count: 1 });

    expect(await handleWebhook(event(type, object))).toEqual({ duplicate: false });

    for (const model of [prisma.purchase, prisma.entitlement, prisma.donation, tx.entitlement]) {
      for (const [method, fn] of Object.entries(model)) expect(fn, method).not.toHaveBeenCalled();
    }
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect((prisma.paymentEvent.create as any).mock.calls[0][0].data).toMatchObject({
      eventType: type,
      status: 'processed',
    });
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
