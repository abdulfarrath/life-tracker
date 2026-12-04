// All data lives in this phone's browser storage (IndexedDB). Nothing is sent anywhere.
const NAME = 'lifetracker';
let opened;

function open() {
  if (!opened) {
    opened = new Promise((resolve, reject) => {
      const r = indexedDB.open(NAME, 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        d.createObjectStore('expenses', { keyPath: 'id', autoIncrement: true });
        d.createObjectStore('receipts', { keyPath: 'id', autoIncrement: true });
        d.createObjectStore('settings', { keyPath: 'key' });
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }
  return opened;
}

async function tx(store, mode, fn) {
  const d = await open();
  return new Promise((resolve, reject) => {
    const t = d.transaction(store, mode);
    const req = fn(t.objectStore(store));
    t.oncomplete = () => resolve(req && req.result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

export const getAll = s => tx(s, 'readonly', o => o.getAll());
export const get = (s, k) => tx(s, 'readonly', o => o.get(k));
export const put = (s, v) => tx(s, 'readwrite', o => o.put(v));
export const add = (s, v) => tx(s, 'readwrite', o => o.add(v));
export const del = (s, k) => tx(s, 'readwrite', o => o.delete(k));
export async function addMany(s, list) {
  const d = await open();
  return new Promise((resolve, reject) => {
    const t = d.transaction(s, 'readwrite'), o = t.objectStore(s);
    list.forEach(v => o.add(v));
    t.oncomplete = () => resolve(); t.onerror = () => reject(t.error); t.onabort = () => reject(t.error);
  });
}
export const clear = s => tx(s, 'readwrite', o => o.clear());

export async function getSetting(key, fallback) {
  const r = await get('settings', key);
  return r ? r.value : fallback;
}
export const setSetting = (key, value) => put('settings', { key, value });

const toDataUrl = blob => new Promise((res, rej) => {
  const f = new FileReader();
  f.onload = () => res(f.result);
  f.onerror = () => rej(f.error);
  f.readAsDataURL(blob);
});

// Everything in one JSON file, receipts included. The lock settings stay on this phone.
export async function exportAll() {
  const [expenses, receipts, settings] = await Promise.all([getAll('expenses'), getAll('receipts'), getAll('settings')]);
  const rec = [];
  for (const r of receipts) rec.push({ id: r.id, data: await toDataUrl(r.blob) });
  return {
    app: 'life-tracker', version: 1, exportedAt: new Date().toISOString(),
    settings: settings.filter(s => s.key !== 'lock' && s.key !== 'lastBackup'),
    expenses, receipts: rec,
  };
}

export async function importAll(data) {
  if (!data || data.app !== 'life-tracker' || !Array.isArray(data.expenses)) throw new Error('This is not a Life Tracker backup file.');
  await clear('expenses'); await clear('receipts');
  for (const e of data.expenses) await put('expenses', e);
  for (const r of data.receipts || []) await put('receipts', { id: r.id, blob: await (await fetch(r.data)).blob() });
  for (const s of data.settings || []) await put('settings', s);
}
