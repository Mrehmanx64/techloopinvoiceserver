import { useEffect, useState, type FormEvent } from 'react';
import { api } from './api';

const inputs = [['name', 'Business name'], ['email', 'Business email'], ['phone', 'Phone'], ['website', 'Website']];
const areas = [['address', 'Address'], ['paymentInstructions', 'Default payment instructions'], ['notes', 'Default notes'], ['terms', 'Default terms and conditions']];

export default function Settings() {
  const [s, setS] = useState<Record<string, string>>();
  const [message, setMessage] = useState('');
  useEffect(() => { api('/settings/business').then(setS, (e: Error) => setMessage(e.message)); }, []);
  if (!s) return <p className="card">{message || 'Loading settings…'}</p>;

  function upload(file?: File) {
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 100_000) return setMessage('Logo must be a PNG or JPEG under 100 KB');
    const reader = new FileReader();
    reader.onload = () => setS((old) => ({ ...old, logo: reader.result as string }));
    reader.readAsDataURL(file);
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = { ...Object.fromEntries(new FormData(e.currentTarget)), logo: s?.logo ?? '' };
    try { await api('/settings/business', 'PUT', body); setMessage('Settings saved'); } catch (err) { setMessage((err as Error).message); }
  }
  return (
    <form onSubmit={save} className="card max-w-2xl">
      {inputs.map(([key, label]) => <label key={key} className="text-sm">{label}<input className="field" name={key} defaultValue={s[key]} required={key === 'name'} /></label>)}
      <label className="text-sm">Logo<input className="field" type="file" accept="image/png,image/jpeg" onChange={(e) => upload(e.target.files?.[0])} /></label>
      {s.logo && <div className="flex items-center gap-3"><img src={s.logo} alt="Logo preview" className="h-12" /><button type="button" className="text-sm text-red-700" onClick={() => setS({ ...s, logo: '' })}>Remove logo</button></div>}
      <label className="text-sm">Default currency<select className="field" name="defaultCurrency" defaultValue={s.defaultCurrency}><option>BDT</option><option>USD</option></select></label>
      {areas.map(([key, label]) => <label key={key} className="text-sm">{label}<textarea className="field" name={key} defaultValue={s[key]} /></label>)}
      <p role="status" className="text-sm">{message}</p>
      <button className="rounded-md bg-accent px-4 py-2 text-white">Save settings</button>
    </form>
  );
}
