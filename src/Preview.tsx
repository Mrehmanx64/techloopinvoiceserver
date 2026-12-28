import type { calculate } from '../../server/src/totals';
import type { Form } from './CreateInvoice';

export interface Business { name: string; email?: string; phone?: string; address?: string; website?: string; logo?: string }
type Props = { business: Business; form: Form; totals?: ReturnType<typeof calculate>; number?: string };

export default function Preview({ business: b, form: f, totals: t, number }: Props) {
  const money = (n = 0) => (f.currency === 'BDT' ? '৳' : '$') + n.toLocaleString(f.currency === 'BDT' ? 'en-IN' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const row = (label: string, value: string) => <div className="flex justify-between gap-4"><span>{label}</span><span>{value}</span></div>;
  return (
    <article className="min-h-[297mm] self-start border-t-8 border-navy bg-white p-8 text-sm break-words shadow-sm print:min-h-0 print:border-0 print:p-0 print:shadow-none">
      <header className="flex justify-between gap-4">
        <div className="whitespace-pre-line">
          {b.logo && <img src={b.logo} alt="" className="mb-2 h-12" />}
          <b className="text-lg text-navy">{b.name}</b>
          <p>{[b.address, b.email, b.phone, b.website].filter(Boolean).join('\n')}</p>
        </div>
        <div className="text-right">
          <h1 className="text-4xl font-bold text-navy">INVOICE</h1>
          <p>{number ?? 'Number assigned on save'}</p>
          <p>Issued {f.issueDate}</p><p>Due {f.dueDate}</p>
        </div>
      </header>
      <section className="my-8 whitespace-pre-line">
        <b>Bill to</b>
        <p>{[f.client.name, f.client.companyName, f.client.address, f.client.email, f.client.phone].filter(Boolean).join('\n')}</p>
      </section>
      <table className="w-full table-fixed text-right tabular-nums">
        <thead className="border-b-2 border-navy"><tr><th className="w-2/5 py-2 text-left">Description</th><th>Qty</th><th>Unit price</th><th>Total</th></tr></thead>
        <tbody>{t?.items.map((i, n) => (
          <tr key={n} className="break-inside-avoid border-b border-slate-200 align-top">
            <td className="py-2 text-left">{i.description}</td><td className="py-2">{i.quantity}</td><td className="py-2">{money(i.rate)}</td><td className="py-2">{money(i.amount)}</td>
          </tr>))}</tbody>
      </table>
      {t && (
        <div className="mt-4 ml-auto grid max-w-xs break-inside-avoid gap-1 tabular-nums">
          {row('Subtotal', money(t.subtotal))}
          {t.discount.amount > 0 && row('Discount', '-' + money(t.discount.amount))}
          {t.tax.enabled && row(`${t.tax.label} (${t.tax.rate}%)`, money(t.tax.amount))}
          {t.additionalCharge.enabled && row(t.additionalCharge.label, money(t.additionalCharge.amount))}
          <div className="border-t-2 border-navy pt-2 text-lg font-bold">{row('Total', money(t.total))}</div>
        </div>
      )}
      {([['Payment instructions', f.paymentInstructions], ['Notes', f.notes], ['Terms and conditions', f.terms]] as const).map(([title, text]) =>
        text && <section key={title} className="mt-6 whitespace-pre-line"><b>{title}</b><p>{text}</p></section>)}
    </article>
  );
}
