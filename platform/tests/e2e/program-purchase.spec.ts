import Stripe from 'stripe';
import type { Page } from '@playwright/test';
import { test, expect } from './fixtures/base';
import { AUTH_STORAGE_STATE } from './fixtures/data';

// Reset Programs are NOT sold through the website. Skool manages all
// membership payments and program access; Stripe on the website is only for
// voluntary donations. These tests prove, against the real app, that a
// signed-in member cannot buy a program here and that nothing resembling a
// purchase — a checkout call, a "success" return link, or a Stripe payment or
// refund event — gives them access.
//
// No Stripe API call is made: the webhook events are signed locally.
// What visitors see on the program pages is covered by pricing.spec.ts.
const PROGRAMS = ['1-day', '3-days', '7-days', '28-days'];
const PROGRAM = '3-days';

async function expectNoAccess(page: Page, slug = PROGRAM) {
  await page.goto(`/practices/programs/${slug}`);
  await expect(page.getByTestId('program-not-available')).toBeVisible();
  await expect(page.getByTestId('program-continue')).toHaveCount(0);
  await page.goto(`/practices/programs/${slug}/day/1`);
  await expect(page.getByTestId('program-no-access')).toBeVisible();
}

test.describe('Reset Programs cannot be bought on the website', () => {
  test.use({ storageState: AUTH_STORAGE_STATE });

  test('checkout is refused for every program and grants no access', async ({ page }) => {
    // Really signed in, so a refusal is not just a missing session.
    const session = await (await page.request.get('/api/auth/session')).json();
    expect(session?.user).toBeTruthy();

    for (const slug of PROGRAMS) {
      const res = await page.request.post(`/api/programs/${slug}/checkout`);
      expect(res.status(), slug).toBe(403);
      const body = await res.json();
      expect(body.error.code, slug).toBe('CHECKOUT_DISABLED');
      expect(JSON.stringify(body), slug).not.toContain('stripe.com');
    }
    for (const slug of PROGRAMS) await expectNoAccess(page, slug);
  });

  test('Community, Trainer and unknown products are refused too', async ({ page }) => {
    for (const slug of ['community', 'trainer', 'no-such-program']) {
      const res = await page.request.post(`/api/programs/${slug}/checkout`);
      expect(res.status(), slug).toBe(403);
      expect((await res.json()).error.code, slug).toBe('CHECKOUT_DISABLED');
    }
  });

  test('old purchase return links show no purchase UI and grant no access', async ({ page }) => {
    for (const query of ['purchase=success&session_id=cs_test_forged', 'purchase=cancelled']) {
      await page.goto(`/practices/programs/${PROGRAM}?${query}`);
      await expect(page.getByTestId('program-not-available')).toBeVisible();
      for (const id of ['program-purchase', 'buy-program', 'purchase-pending', 'purchase-cancelled', 'program-continue']) {
        await expect(page.getByTestId(id), `${id} (${query})`).toHaveCount(0);
      }
    }
    await expectNoAccess(page);
  });

  test('a payment event with an invalid signature is rejected', async ({ page }) => {
    const res = await page.request.post('/api/webhooks/stripe', {
      headers: { 'stripe-signature': 't=1,v1=bad', 'content-type': 'application/json' },
      data: JSON.stringify({ id: 'evt_forged', type: 'checkout.session.completed', data: { object: {} } }),
    });
    expect(res.status()).toBe(400);
    await expectNoAccess(page);
  });

  test('signed payment and refund events for a program grant no access and record no purchase', async ({ page }) => {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    test.skip(!secret, 'STRIPE_WEBHOOK_SECRET is not configured, so events cannot be signed');

    const { user } = await (await page.request.get('/api/auth/session')).json();
    expect(user?.id).toBeTruthy();
    const stripe = new Stripe('sk_test_unused', { apiVersion: '2024-06-20' }); // local signing only
    const unique = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const paymentIntent = `pi_e2e_${unique}`;

    let sent = 0;
    const send = async (type: string, object: Record<string, unknown>) => {
      const payload = JSON.stringify({ id: `evt_e2e_${type}_${unique}_${++sent}`, object: 'event', type, data: { object } });
      const header = stripe.webhooks.generateTestHeaderString({ payload, secret: secret! });
      const res = await page.request.post('/api/webhooks/stripe', {
        headers: { 'stripe-signature': header, 'content-type': 'application/json' },
        data: payload,
      });
      // Accepted and processed, so "no access" below is the app's decision.
      expect(res.status(), type).toBe(200);
      expect((await res.json()).duplicate, type).toBe(false);
    };

    // Shaped like the paid session the former program checkout produced.
    const paidSession = {
      id: `cs_test_e2e_${unique}`,
      object: 'checkout.session',
      mode: 'payment',
      payment_status: 'paid',
      payment_intent: paymentIntent,
      amount_total: 3900,
      currency: 'eur',
      metadata: {
        kind: 'program',
        purchaseId: `purchase_e2e_${unique}`,
        userId: user.id,
        productSlug: 'reset-3-days',
        programSlug: PROGRAM,
      },
    };

    await send('checkout.session.completed', paidSession);
    await expectNoAccess(page);
    await send('checkout.session.async_payment_succeeded', paidSession);
    await expectNoAccess(page);
    await send('checkout.session.async_payment_failed', { ...paidSession, payment_status: 'unpaid' });
    await send('checkout.session.expired', { ...paidSession, payment_status: 'unpaid', status: 'expired' });
    await send('charge.refunded', { object: 'charge', payment_intent: paymentIntent, refunded: false });
    await send('charge.refunded', { object: 'charge', payment_intent: paymentIntent, refunded: true });
    await expectNoAccess(page);

    await page.goto('/account');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByTestId('purchase-status')).toHaveCount(0);
  });
});
