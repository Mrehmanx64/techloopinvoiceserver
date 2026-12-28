export interface TotalsInput {
  items: { description: string; quantity: number; rate: number }[];
  discount: { type: 'none' | 'fixed' | 'percentage'; value: number };
  tax: { enabled: boolean; label: string; rate: number };
  additionalCharge: { enabled: boolean; label: string; amount: number };
}
const minor = (n: number) => Math.round(n * 100);
const mulDiv = (a: number, b: number, d: number) =>
  Number((BigInt(a) * BigInt(b) + BigInt(d / 2)) / BigInt(d));

export function calculate({ items, discount, tax, additionalCharge }: TotalsInput) {
  const lines = items.map((i) => ({ ...i, amount: mulDiv(Math.round(i.quantity * 1000), minor(i.rate), 1000) }));
  const sub = lines.reduce((s, l) => s + l.amount, 0);
  const off = discount.type === 'fixed' ? minor(discount.value)
    : discount.type === 'percentage' ? mulDiv(sub, minor(discount.value), 10000) : 0;
  if (off > sub) throw new RangeError('Discount cannot exceed subtotal');
  const vat = tax.enabled ? mulDiv(sub - off, minor(tax.rate), 10000) : 0;
  const extra = additionalCharge.enabled ? minor(additionalCharge.amount) : 0;
  return {
    items: lines.map((l) => ({ ...l, amount: l.amount / 100 })),
    subtotal: sub / 100,
    discount: { ...discount, amount: off / 100 },
    tax: { ...tax, amount: vat / 100 },
    additionalCharge: { ...additionalCharge, amount: extra / 100 },
    total: (sub - off + vat + extra) / 100,
  };
}
