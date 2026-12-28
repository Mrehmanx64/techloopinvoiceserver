import { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { ChartColumn, CreditCard, FilePlus2, Files, LayoutDashboard, Menu, PanelLeft, Repeat, Settings as Cog, Users, UsersRound, Wallet, type LucideIcon } from 'lucide-react';
import { getToken, logout } from './api';
import CreateInvoice from './CreateInvoice';
import History from './History';
import Settings from './Settings';
import View from './View';

type Item = { to: string; label: string; icon: LucideIcon; soon?: string };
const groups: [string, Item[]][] = [
  ['Workspace', [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, soon: 'Revenue, unpaid and overdue totals at a glance.' },
    { to: '/', label: 'Create invoice', icon: FilePlus2 },
    { to: '/history', label: 'Invoice history', icon: Files }]],
  ['Management', [
    { to: '/clients', label: 'Clients', icon: Users, soon: 'Saved client profiles you can reuse on invoices.' },
    { to: '/payments', label: 'Payments', icon: CreditCard, soon: 'Record and track payments against invoices.' },
    { to: '/recurring', label: 'Recurring invoices', icon: Repeat, soon: 'Schedule invoices that repeat monthly or yearly.' },
    { to: '/expenses', label: 'Expenses', icon: Wallet, soon: 'Track agency spending by project and category.' }]],
  ['Insights', [{ to: '/reports', label: 'Reports & analytics', icon: ChartColumn, soon: 'Income and client reports over any period.' }]],
  ['Settings', [
    { to: '/settings', label: 'Business settings', icon: Cog },
    { to: '/team', label: 'Team management', icon: UsersRound, soon: 'Invite teammates and control what they can do.' }]],
];

function ComingSoon({ label, icon: Icon, soon }: Item) {
  return (
    <div className="card mx-auto mt-12 max-w-md justify-items-center p-10 text-center">
      <Icon size={40} className="text-accent" aria-hidden />
      <h1 className="text-xl font-bold text-navy">{label}</h1>
      <p>{soon}</p>
      <p className="text-sm text-slate-500">Planned for a future release.</p>
      <Link to="/" className="text-accent underline">Create an invoice</Link>
    </div>
  );
}

export default function Shell() {
  const [drawer, setDrawer] = useState(false);
  const [mini, setMini] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setDrawer(false), [pathname]);
  useEffect(() => {
    const close = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false);
    addEventListener('keydown', close);
    return () => removeEventListener('keydown', close);
  }, []);
  if (!getToken()) return <Navigate to="/login" replace />;
  const hide = mini ? 'md:hidden' : '';

  return (
    <div className="min-h-screen md:flex">
      <header className="flex items-center gap-3 bg-navy p-3 text-white md:hidden print:hidden">
        <button aria-label="Open menu" aria-expanded={drawer} onClick={() => setDrawer(true)}><Menu /></button>
        <b>Digital Tech Loop</b>
      </header>
      {drawer && <button aria-label="Close menu" className="fixed inset-0 z-10 bg-slate-900/50 md:hidden" onClick={() => setDrawer(false)} />}
      <nav className={`fixed inset-y-0 left-0 z-20 w-64 overflow-y-auto bg-navy p-3 text-sm text-slate-200 md:static md:block md:shrink-0 print:!hidden ${drawer ? '' : 'hidden'} ${mini ? 'md:w-16' : 'md:w-60'}`}>
        <div className="mb-3 flex items-center gap-2">
          <span className="grid size-9 shrink-0 place-items-center rounded-md border border-dashed border-slate-400 text-xs" title="Logo placeholder">DTL</span>
          <b className={`text-white ${hide}`}>Digital Tech Loop</b>
        </div>
        {groups.map(([group, items]) => (
          <div key={group} className="mb-3">
            <p className={`px-2 py-1 text-xs text-slate-400 ${hide}`}>{group}</p>
            {items.map(({ to, label, icon: Icon, soon }) => (
              <NavLink key={to} to={to} title={label} aria-label={label}
                className={({ isActive }) => `flex items-center gap-2 rounded-md px-2 py-2 ${isActive ? 'bg-accent text-white' : 'hover:bg-white/10'}`}>
                <Icon size={18} className="shrink-0" aria-hidden />
                <span className={hide}>{label}</span>
                {soon && <span className={`ml-auto rounded-full border border-slate-500 px-1.5 text-[10px] ${hide}`}>Soon</span>}
              </NavLink>
            ))}
          </div>
        ))}
        <button className="block px-2 py-2 underline" onClick={logout}>{mini ? 'Exit' : 'Sign out'}</button>
        <button className="hidden px-2 py-2 md:block" aria-label="Collapse sidebar" aria-pressed={mini} onClick={() => setMini(!mini)}><PanelLeft size={18} /></button>
      </nav>
      <main className="min-w-0 flex-1 p-4 print:p-0">
        <Routes>
          <Route path="/" element={<CreateInvoice key="new" />} />
          <Route path="/edit/:id" element={<CreateInvoice key="edit" />} />
          <Route path="/history" element={<History />} />
          <Route path="/view/:id" element={<View />} />
          <Route path="/settings" element={<Settings />} />
          {groups.flatMap(([, items]) => items).filter((i) => i.soon).map((i) => <Route key={i.to} path={i.to} element={<ComingSoon {...i} />} />)}
          <Route path="*" element={<p className="card">Page not found. <Link to="/" className="text-accent">Create an invoice</Link></p>} />
        </Routes>
      </main>
    </div>
  );
}
