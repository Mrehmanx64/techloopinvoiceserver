import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { Invoice } from './models';
import { calculate, TotalsInput } from './totals';

const date = (offset: number) => new Date(new Date(Date.now() + offset * 864e5).toISOString().slice(0, 10));
const samples = [
  ['draft', 'Sample Client A', 'Website development', 20000, 0, 'BDT'],
  ['sent', 'Sample Client B', 'SEO optimization', 5000, -3, 'BDT'],
  ['paid', 'Sample Client C', 'Brand design', 450, -20, 'USD'],
  ['overdue', 'Sample Client D', 'Hosting service', 3000, -40, 'BDT'],
] as const;

async function main() {
  if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI');
  await mongoose.connect(process.env.MONGODB_URI);
  const { deletedCount } = await Invoice.deleteMany({ invoiceNumber: /^DEMO-/ });
  if (process.argv.includes('--clear')) console.log(`Removed ${deletedCount} demo invoices`);
  else {
    await Invoice.create(samples.map(([status, name, description, rate, age, currency], n) => {
      const input: TotalsInput = { items: [{ description, quantity: 1, rate }], discount: { type: 'none', value: 0 },
        tax: { enabled: false, label: 'VAT', rate: 0 }, additionalCharge: { enabled: false, label: '', amount: 0 } };
      return { ...calculate(input), status, currency, client: { name, email: `client${n + 1}@example.com` },
        business: { name: 'Digital Tech Loop' }, invoiceNumber: `DEMO-00${n + 1}`, shareToken: randomBytes(32).toString('base64url'),
        issueDate: date(age), dueDate: date(age + 14) };
    }));
    console.log(`Added ${samples.length} demo invoices`);
  }
  await mongoose.disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });
