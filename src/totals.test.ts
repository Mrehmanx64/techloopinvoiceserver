import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate, TotalsInput } from './totals';

const base: TotalsInput = {
  items: [{ description: 'Web', quantity: 1, rate: 25000 }],
  discount: { type: 'percentage', value: 10 },
  tax: { enabled: true, label: 'VAT', rate: 15 },
  additionalCharge: { enabled: false, label: '', amount: 500 },
};
test('discount then tax', () => assert.equal(calculate(base).total, 25875));
test('no float drift', () => assert.equal(calculate({ ...base,
  items: [{ description: 'a', quantity: 3, rate: 0.1 }], discount: { type: 'none', value: 0 },
  tax: { ...base.tax, enabled: false } }).total, 0.3));
test('oversized discount rejected', () =>
  assert.throws(() => calculate({ ...base, discount: { type: 'fixed', value: 30000 } })));
