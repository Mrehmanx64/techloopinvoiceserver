import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import type { calculate } from '../../server/src/totals';
import { api, download } from './api';
import type { Form } from './CreateInvoice';
import Preview, { type Business } from './Preview';

type Doc = Form & ReturnType<typeof calculate> & { business: Business; invoiceNumber: string };

export default function View() {
  const { id, token } = useParams();
  const [doc, setDoc] = useState<Doc>();
  const [error, setError] = useState('');
  useEffect(() => {
    api(token ? `/public/invoices/${token}` : `/invoices/${id}`).then(setDoc, (e: Error) => setError(e.message));
  }, [id, token]);
  if (!doc) return <p className="p-4">{error || 'Loading invoice…'}</p>;
  const form = { ...doc, issueDate: doc.issueDate.slice(0, 10), dueDate: doc.dueDate.slice(0, 10) };
  return (
    <div className="mx-auto grid max-w-3xl gap-3 p-2">
      <div className="flex justify-end gap-2 print:hidden">
        <button className="field !w-auto" onClick={() => download(token ? `/public/invoices/${token}/pdf` : `/invoices/${id}/pdf`, `${doc.invoiceNumber}.pdf`).catch((e: Error) => alert(e.message))}>Download PDF</button>
        <button className="field !w-auto" onClick={() => window.print()}>Print</button>
      </div>
      <Preview business={doc.business} form={form} totals={doc} number={doc.invoiceNumber} />
    </div>
  );
}
