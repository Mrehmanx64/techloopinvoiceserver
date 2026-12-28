import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, download } from './api';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { calculate, type TotalsInput } from '../../server/src/totals';
import Preview, { type Business } from './Preview';

const day = (offset = 0) => new Date(Date.now() + (6 + offset * 24) * 3600e3).toISOString().slice(0, 10);
const blank = { description: '', quantity: 1, rate: 0 };
const defaults = {
  client: { name: '', companyName: '', email: '', phone: '', address: '' },
  currency: 'BDT' as 'BDT' | 'USD', items: [blank],
  discount: { type: 'none', value: 0 } as TotalsInput['discount'],
  tax: { enabled: false, label: 'VAT', rate: 0 },
  additionalCharge: { enabled: false, label: 'Additional charge', amount: 0 },
  issueDate: day(), dueDate: day(14), notes: '', paymentInstructions: '', terms: '',
};
export type Form = typeof defaults;
const safe = (n: unknown) => (Number.isFinite(Number(n)) ? Math.max(0, Number(n)) : 0);

export default function CreateInvoice() {
  const { register, control, handleSubmit, reset, getValues } = useForm<Form>({ defaultValues: defaults, shouldUseNativeValidation: true });
  const { fields, append, remove } = useFieldArray({ control, name: 'items' });
  const v = useWatch({ control }) as Form;
  const { id } = useParams();
  const [business, setBusiness] = useState<Business>({ name: 'Digital Tech Loop' });
  const [saved, setSaved] = useState<{ _id: string; invoiceNumber: string }>();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  let totals: ReturnType<typeof calculate> | undefined;
  let problem = '';
  try {
    totals = calculate({
      items: v.items.map((i) => ({ ...i, quantity: safe(i.quantity), rate: safe(i.rate) })),
      discount: { ...v.discount, value: safe(v.discount.value) },
      tax: { ...v.tax, rate: safe(v.tax.rate) },
      additionalCharge: { ...v.additionalCharge, amount: safe(v.additionalCharge.amount) },
    });
  } catch (e) { problem = (e as Error).message; }

  async function run(task: () => Promise<void>) {
    setBusy(true); setMessage('');
    try { await task(); } catch (e) { setMessage((e as Error).message); }
    setBusy(false);
  }
  const load = () => run(async () => {
    if (id) {
      const d = await api(`/invoices/${id}`);
      reset({ ...defaults, ...d, issueDate: d.issueDate.slice(0, 10), dueDate: d.dueDate.slice(0, 10) });
      setSaved(d); setBusiness(d.business);
      return;
    }
    const s = await api('/settings/business');
    setBusiness(s);
    const now = getValues();
    reset({ ...now, currency: s.defaultCurrency, notes: now.notes || s.notes || '',
      paymentInstructions: now.paymentInstructions || s.paymentInstructions || '', terms: now.terms || s.terms || '' });
  });
  useEffect(() => { load(); }, []);
  const save = handleSubmit((form) => run(async () => {
    const data = await api(saved ? `/invoices/${saved._id}` : '/invoices', saved ? 'PUT' : 'POST', form);
    setSaved(data); setBusiness(data.business); setMessage(`Saved ${data.invoiceNumber}`);
  }));
  const num = { valueAsNumber: true, min: 0 };

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <form onSubmit={save} className="grid content-start gap-4 print:hidden">
        <fieldset className="card sm:grid-cols-2">
          <input className="field" placeholder="Client name" required {...register('client.name')} />
          <input className="field" placeholder="Company (optional)" {...register('client.companyName')} />
          <input className="field" type="email" placeholder="Client email" {...register('client.email')} />
          <input className="field" placeholder="Phone (optional)" {...register('client.phone')} />
          <textarea className="field sm:col-span-2" placeholder="Billing address" {...register('client.address')} />
          <label className="text-sm">Issue date<input className="field" type="date" required {...register('issueDate')} /></label>
          <label className="text-sm">Due date<input className="field" type="date" required {...register('dueDate')} /></label>
          <label className="text-sm">Currency<select className="field" {...register('currency')}><option value="BDT">BDT (৳)</option><option value="USD">USD ($)</option></select></label>
        </fieldset>
        <fieldset className="card">
          {fields.map((f, i) => (
            <div key={f.id} className="grid grid-cols-[1fr_1fr_auto] gap-2 sm:grid-cols-[2fr_1fr_1.5fr_auto]">
              <input className="field col-span-3 sm:col-span-1" placeholder="Description" required {...register(`items.${i}.description`)} />
              <input className="field" type="number" step="0.001" aria-label="Quantity" {...register(`items.${i}.quantity`, num)} />
              <input className="field" type="number" step="0.01" aria-label="Unit price" {...register(`items.${i}.rate`, num)} />
              <button type="button" className="px-2 text-sm text-red-700 disabled:opacity-30" disabled={fields.length === 1} onClick={() => remove(i)}>Remove</button>
            </div>
          ))}
          <button type="button" className="field" onClick={() => append(blank)}>Add item</button>
        </fieldset>
        <fieldset className="card sm:grid-cols-2">
          <select className="field" aria-label="Discount type" {...register('discount.type')}><option value="none">No discount</option><option value="fixed">Fixed discount</option><option value="percentage">Percentage discount</option></select>
          <input className="field" type="number" step="0.01" aria-label="Discount value" disabled={v.discount.type === 'none'} {...register('discount.value', num)} />
          <label className="text-sm sm:col-span-2"><input type="checkbox" {...register('tax.enabled')} /> Apply VAT / tax</label>
          {v.tax.enabled && <><input className="field" aria-label="Tax label" {...register('tax.label')} /><input className="field" type="number" step="0.01" aria-label="Tax percent" {...register('tax.rate', num)} /></>}
          <label className="text-sm sm:col-span-2"><input type="checkbox" {...register('additionalCharge.enabled')} /> Add fixed charge</label>
          {v.additionalCharge.enabled && <><input className="field" aria-label="Charge label" {...register('additionalCharge.label')} /><input className="field" type="number" step="0.01" aria-label="Charge amount" {...register('additionalCharge.amount', num)} /></>}
        </fieldset>
        <fieldset className="card">
          <textarea className="field" placeholder="Notes" {...register('notes')} />
          <textarea className="field" placeholder="Payment instructions" {...register('paymentInstructions')} />
          <textarea className="field" placeholder="Terms and conditions" {...register('terms')} />
        </fieldset>
        <p role="status" className="text-sm">{problem || message}</p>
        <div className="flex gap-2">
          <button className="rounded-md bg-accent px-4 py-2 text-white disabled:opacity-40" disabled={busy || !!problem || (!!id && !saved)}>{saved ? 'Save changes' : 'Save draft'}</button>
          <button type="button" className="field !w-auto" onClick={() => window.print()}>Print</button>
          {saved && <button type="button" className="field !w-auto" onClick={() => run(() => download(`/invoices/${saved._id}/pdf`, `${saved.invoiceNumber}.pdf`))}>Download saved PDF</button>}
          {saved && <button type="button" className="field !w-auto" onClick={() => location.assign('/')}>New invoice</button>}
        </div>
      </form>
      <Preview business={business} form={v} totals={totals} number={saved?.invoiceNumber} />
    </div>
  );
}
