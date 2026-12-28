import { useState, type FormEvent } from 'react';
import { api, saveToken } from './api';

export default function Login() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const { token } = await api('/auth/login', 'POST', Object.fromEntries(new FormData(e.currentTarget)));
      saveToken(token);
      location.assign('/');
    } catch (err) { setError((err as Error).message); setBusy(false); }
  }
  return (
    <main className="grid min-h-screen place-items-center p-4">
      <form onSubmit={submit} className="card w-full max-w-sm p-6">
        <h1 className="text-xl font-bold text-navy">Digital Tech Loop</h1>
        <p className="text-sm text-slate-500">Demo sign-in</p>
        <label className="text-sm">Email<input className="field" name="email" type="email" autoComplete="username" required /></label>
        <label className="text-sm">Password<input className="field" name="password" type="password" autoComplete="current-password" required /></label>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <button className="rounded-md bg-accent px-4 py-2 text-white disabled:opacity-40" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  );
}
