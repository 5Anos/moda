import test from 'node:test';
import assert from 'node:assert/strict';
import { BILLING_CATALOG, formatEur, resolveCheckoutItem } from './billingCatalog';

test('resolveCheckoutItem enforces server catalog price for subscriptions and ignores client tampering', () => {
  const res = resolveCheckoutItem({
    mode: 'subscription',
    itemId: 'atelier_pro',
    title: 'Tampered Title',
    amountEur: 0.01,
    language: 'pt-PT',
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.amountEur, BILLING_CATALOG.atelier_pro.amountEur);
    assert.equal(res.amountEur, 14.9);
    assert.equal(res.billingCycle, 'monthly');
    assert.equal(res.priceSource, 'server_catalog');
  }
});

test('resolveCheckoutItem enforces server catalog price for credit packs', () => {
  const res = resolveCheckoutItem({
    mode: 'credit_pack',
    itemId: 'credits_25',
    amountEur: 1,
    language: 'en',
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.amountEur, 12);
    assert.equal(res.billingCycle, 'one_time');
  }
});

test('resolveCheckoutItem rejects unknown catalog items or mismatched modes', () => {
  const unknown = resolveCheckoutItem({
    mode: 'subscription',
    itemId: 'fake_plan',
    amountEur: 5,
  });
  assert.equal(unknown.ok, false);

  const mismatched = resolveCheckoutItem({
    mode: 'subscription',
    itemId: 'credits_25',
    amountEur: 12,
  });
  assert.equal(mismatched.ok, false);
});

test('resolveCheckoutItem validates atelier_order requires orderId and positive bounded amount', () => {
  const missingOrderId = resolveCheckoutItem({
    mode: 'atelier_order',
    itemId: 'ord_1',
    title: 'Vestido Assimétrico',
    amountEur: 145.5,
  });
  assert.equal(missingOrderId.ok, false);

  const validOrder = resolveCheckoutItem({
    mode: 'atelier_order',
    itemId: 'ord_1',
    orderId: 'ord_1',
    title: 'Vestido Assimétrico',
    amountEur: 145.5,
  });
  assert.equal(validOrder.ok, true);
  if (validOrder.ok) {
    assert.equal(validOrder.amountEur, 145.5);
    assert.equal(validOrder.priceSource, 'atelier_order_quote');
  }
});

test('formatEur formats PT-PT comma decimal and EN dot decimal cleanly', () => {
  assert.equal(formatEur(14.9, 'pt-PT'), '€14,90');
  assert.equal(formatEur(14.9, 'en'), '€14.90');
  assert.equal(formatEur(0, 'pt-PT'), '€0,00');
});
