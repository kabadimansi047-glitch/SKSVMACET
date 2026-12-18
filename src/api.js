// Small helper used by the website and the admin panel to talk to the backend.
const API = import.meta.env.VITE_API_URL || '';
export const getToken = () => { try { return sessionStorage.getItem('sk_token') || ''; } catch { return ''; } };
export const setToken = (t) => { try { t ? sessionStorage.setItem('sk_token', t) : sessionStorage.removeItem('sk_token'); } catch {} };
export async function api(path, opts = {}) {
  const headers = { 'Content-Type': 'application/json', ...(opts.auth ? { Authorization: 'Bearer ' + getToken() } : {}) };
  const res = await fetch(API + path, { method: opts.method || 'GET', headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}
// Read an image file, shrink it (max 1600 px) and return a data URL.
export function readImage(file) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('No file'));
    if (!file.type.startsWith('image/')) return reject(new Error('Please choose an image file.'));
    if (file.size > 15 * 1024 * 1024) return reject(new Error('Choose an image smaller than 15 MB.'));
    const fr = new FileReader();
    fr.onerror = () => reject(new Error('Could not read the file.'));
    fr.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Could not open this image.'));
      img.onload = () => {
        const k = Math.min(1, 1600 / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.86));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
// Upload a chosen image file to the server and return its public URL.
export async function uploadImage(file) {
  const dataUrl = await readImage(file);
  const r = await api('/api/upload', { method: 'POST', auth: true, body: { dataUrl } });
  return r.url;
}
