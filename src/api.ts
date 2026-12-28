export const getToken = () => sessionStorage.getItem('dtl-token');
export const saveToken = (token: string) => sessionStorage.setItem('dtl-token', token);
export function logout() {
  sessionStorage.removeItem('dtl-token');
  location.assign('/login');
}

async function request(path: string, method = 'GET', body?: unknown) {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, { method, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20_000),
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken() ?? ''}` } });
  } catch {
    throw new Error('Cannot reach the server. Check that it is running, then try again');
  }
  if (res.ok) return res;
  if (res.status === 401 && path !== '/auth/login') logout();
  const data = await res.json().catch(() => ({}));
  throw new Error(data.issues?.map((i: { path: string[]; message: string }) => `${i.path.join('.')}: ${i.message}`).join('; ')
    || data.error || `Request failed (${res.status}). Check that the server is running`);
}

export async function api(path: string, method = 'GET', body?: unknown) {
  const res = await request(path, method, body);
  return res.status === 204 ? null : res.json();
}

export async function download(path: string, name: string) {
  const res = await request(path);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(await res.blob());
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
