// 記録はすべてこの端末の中だけに置く。写真はBlobのままIndexedDBへ。
const mem = { walks: new Map(), photos: new Map(), towns: new Map() };
let opening;
const open = () => opening ??= new Promise(ok => {
  try {
    const q = indexedDB.open('maigofuda', 2);
    q.onupgradeneeded = () => { for (const n of Object.keys(mem)) if (!q.result.objectStoreNames.contains(n)) q.result.createObjectStore(n, { keyPath: 'id' }); };
    q.onsuccess = () => { q.result.onversionchange = () => q.result.close(); ok(q.result); }; q.onerror = q.onblocked = () => ok(null);
  } catch { ok(null); }
});
async function run(store, mode, fn, fallback) {
  const db = await open();
  if (!db) return fallback(mem[store]);
  return new Promise((ok, ng) => {
    const t = db.transaction(store, mode), q = fn(t.objectStore(store));
    t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => ng(t.error);
  });
}
const table = s => ({
  put: v => run(s, 'readwrite', o => o.put(v), m => void m.set(v.id, v)),
  get: id => run(s, 'readonly', o => o.get(id), m => m.get(id)),
  del: id => run(s, 'readwrite', o => o.delete(id), m => void m.delete(id)),
  all: () => run(s, 'readonly', o => o.getAll(), m => [...m.values()]),
});
export const walks = table('walks'), photos = table('photos'), towns = table('towns');

const P = 'maigofuda:', kv = {};
export function load(k, d) { try { const v = localStorage.getItem(P + k); return v === null ? kv[k] ?? d : JSON.parse(v); } catch { return kv[k] ?? d; } }
export function save(k, v) { kv[k] = v; try { v === null ? localStorage.removeItem(P + k) : localStorage.setItem(P + k, JSON.stringify(v)); } catch { /* 保存できない環境では、開いている間だけ覚えておく */ } }

export async function addPhoto(file) {
  let blob = file;
  try {
    const b = await createImageBitmap(file, { imageOrientation: 'from-image' }), s = Math.min(1, 1440 / Math.max(b.width, b.height));
    const c = document.createElement('canvas'); c.width = Math.round(b.width * s); c.height = Math.round(b.height * s);
    c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); // 描き直すので、写真に埋まった位置情報も消える
    blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .86));
  } catch { throw new Error('この写真は読み込めませんでした。別の写真を選んでください。'); }
  const id = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
  await photos.put({ id, blob }); return id;
}
const urls = new Map();
export async function photoURL(id) {
  if (!urls.has(id)) { const p = await photos.get(id); if (!p) return ''; urls.set(id, URL.createObjectURL(p.blob)); }
  return urls.get(id);
}
export async function dropPhotos(ids) { for (const id of ids) { await photos.del(id); if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); } } }
