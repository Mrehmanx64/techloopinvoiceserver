import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, download } from './api';

type Row = { _id: string; invoiceNumber: string; client: { name: string }; issueDate: string; dueDate: string;
  total: number; currency: string; status: string; shareToken: string; shareEnabled: boolean };
const statuses = ['draft', 'sent', 'paid', 'overdue', 'cancelled'];

export default function History() {
  const [q, setQ] = useState({ search: '', status: '', sort: 'newest', page: 1 });
  const [list, setList] = useState<{ data: Row[]; pages: number }>();
  const [message, setMessage] = useState('');
  const [version, setVersion] = useState(0);
  const filter = (change: Partial<typeof q>) => setQ({ ...q, page: 1, ...change });

  useEffect(() => {
    let stale = false;
    const params = new URLSearchParams(Object.entries(q).filter(([, v]) => v).map(([k, v]) => [k, String(v)]));
    api(`/invoices?${params}`).then((d) => !stale && setList(d), (e: Error) => !stale && setMessage(e.message));
    return () => { stale = true; };
  }, [q, version]);

  async function act(task: () => Promise<unknown>, done: string) {
    try { await task(); setMessage(done); setVersion((v) => v + 1); } catch (e) { if ((e as Error).name !== 'AbortError') setMessage((e as Error).message); }
  }
  const link = (r: Row) => `${location.origin}/invoice/share/${r.shareToken}`;
  const shareable = (r: Row) => r.shareEnabled && ['sent', 'paid', 'overdue'].includes(r.status);
  const share = (r: Row) => act(() => navigator.share
    ? navigator.share({ title: r.invoiceNumber, url: link(r) }) : navigator.clipboard.writeText(link(r)), 'Shared');
  const item = 'block w-full px-3 py-1.5 text-left hover:bg-slate-100 disabled:opacity-40';

  return (
    <div className="grid gap-3">
      <div className="card sm:grid-cols-3">
        <input className="field" placeholder="Search number, client or email" value={q.search} onChange={(e) => filter({ search: e.target.value })} />
        <select className="field" aria-label="Status filter" value={q.status} onChange={(e) => filter({ status: e.target.value })}>
          <option value="">All invoices</option>{statuses.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select className="field" aria-label="Sort" value={q.sort} onChange={(e) => filter({ sort: e.target.value })}>
          <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
          <option value="highest">Highest amount</option><option value="lowest">Lowest amount</option>
        </select>
      </div>
      <p role="status" className="text-sm">{message}</p>
      <div className="min-h-96 overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead className="border-b border-slate-200"><tr>{['Invoice', 'Client', 'Issued', 'Due', 'Amount', 'Currency', 'Status', 'Actions'].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
          <tbody>{list?.data.map((r) => (
            <tr key={r._id} className="border-b border-slate-100 align-top">
              <td className="p-3">{r.invoiceNumber}</td><td className="p-3">{r.client.name}</td>
              <td className="p-3">{r.issueDate.slice(0, 10)}</td><td className="p-3">{r.dueDate.slice(0, 10)}</td>
              <td className="p-3 tabular-nums">{r.total.toFixed(2)}</td><td className="p-3">{r.currency}</td>
              <td className="p-3"><select aria-label="Status" value={r.status} onChange={(e) => act(() => api(`/invoices/${r._id}/status`, 'PATCH', { status: e.target.value }), 'Status updated')}>{statuses.map((s) => <option key={s}>{s}</option>)}</select></td>
              <td className="p-3">
                <details><summary className="cursor-pointer text-accent">Actions</summary>
                  <Link className={item} to={`/view/${r._id}`}>View</Link>
                  <Link className={item} to={`/edit/${r._id}`}>Edit</Link>
                  <button className={item} onClick={() => act(() => download(`/invoices/${r._id}/pdf`, `${r.invoiceNumber}.pdf`), 'PDF downloaded')}>Download PDF</button>
                  <button className={item} onClick={() => act(() => api(`/invoices/${r._id}/duplicate`, 'POST'), 'Duplicated as draft')}>Duplicate</button>
                  <button className={item} disabled={!shareable(r)} onClick={() => act(() => navigator.clipboard.writeText(link(r)), 'Link copied')}>Copy link</button>
                  <button className={item} disabled={!shareable(r)} onClick={() => share(r)}>Share</button>
                  <button className={item} onClick={() => act(() => api(`/invoices/${r._id}/share`, 'PATCH', { action: r.shareEnabled ? 'disable' : 'enable' }), r.shareEnabled ? 'Link revoked' : 'Link enabled')}>{r.shareEnabled ? 'Revoke link' : 'Enable link'}</button>
                  <button className={item} onClick={() => act(() => api(`/invoices/${r._id}/share`, 'PATCH', { action: 'regenerate' }), 'New link created; old link no longer works')}>New link</button>
                  {r.status === 'draft' && <button className={`${item} text-red-700`} onClick={() => confirm(`Delete draft ${r.invoiceNumber}?`) && act(() => api(`/invoices/${r._id}`, 'DELETE'), 'Draft deleted')}>Delete draft</button>}
                </details>
              </td>
            </tr>))}</tbody>
        </table>
        {!list && <p className="p-4">{message ? 'Could not load invoices.' : 'Loading invoices…'} {message && <button className="text-accent underline" onClick={() => { setMessage(''); setVersion((v) => v + 1); }}>Retry</button>}</p>}
        {list && !list.data.length && <p className="p-4">No invoices found. <Link className="text-accent" to="/">Create one</Link>.</p>}
      </div>
      {list && list.pages > 1 && (
        <div className="flex items-center gap-2 text-sm">
          <button className="field !w-auto" disabled={q.page <= 1} onClick={() => setQ({ ...q, page: q.page - 1 })}>Previous</button>
          Page {q.page} of {list.pages}
          <button className="field !w-auto" disabled={q.page >= list.pages} onClick={() => setQ({ ...q, page: q.page + 1 })}>Next</button>
        </div>
      )}
    </div>
  );
}
