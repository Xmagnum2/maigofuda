// 記録の書き出しと読み込み。写真ごと一つのファイルにする。
import { walks, photos, load, save } from './store.js';
import { ICONS } from './pen.js';
const b64 = b => new Promise((ok, ng) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => ng(r.error); r.readAsDataURL(b); });
export async function pack() {
  const parts = [JSON.stringify({ app: 'maigofuda', v: 1, made: Date.now(), walks: await walks.all(), trips: load('trips', []) }).slice(0, -1), ',"photos":['];
  let n = 0; for (const p of await photos.all()) { parts.push(new Blob([n++ ? ',' : '', JSON.stringify({ id: p.id, b: await b64(p.blob) })])); } // 一枚ずつまとめ、全部を文字のまま抱えない
  parts.push(']}'); return new Blob(parts, { type: 'application/json' });
}
// ファイルは他人が作ったものかもしれないので、形を確かめ、知っている項目だけを取りこむ
const id = v => typeof v === 'string' && /^[\w-]{1,64}$/.test(v), str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', num = v => typeof v === 'number' && Number.isFinite(v), pt = p => p && num(p.lat) && num(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180;
const quest = o => ({ icon: ICONS.includes(o?.icon) ? o.icon : 'eye', text: str(o?.text, 80), tip: str(o?.tip, 120), n: num(o?.n) ? Math.min(9, Math.max(1, Math.round(o.n))) : 1, photos: Array.isArray(o?.photos) ? o.photos.filter(id).slice(0, 40) : [], note: str(o?.note, 140), done: !!o?.done, ...(o?.at === true && { at: true }) });
const list = (v, n) => Array.isArray(v) ? v.slice(0, n) : [];
export function cleanWalk(w) {
  if (!w || !id(w.id) || !pt(w.dest) || !num(w.start) || !num(w.end) || !Array.isArray(w.pts)) return null; const pts = w.pts.filter(pt).slice(0, 60000).map(p => ({ lat: p.lat, lon: p.lon, ...(num(p.t) && { t: p.t }), ...(p.gap === true && { gap: true }) })); if (pts.length < 2) return null;
  return { id: w.id, demo: !!w.demo, phase: 'done', start: w.start, end: w.end, min: num(w.min) ? w.min : 40, dest: { id: str(w.dest.id, 64), kind: str(w.dest.kind, 20), name: str(w.dest.name, 80) || '名のない場所', lat: w.dest.lat, lon: w.dest.lon }, home: pts[0], pts, odai: list(w.odai, 12).map(quest), reached: !!w.reached, fresh: num(w.fresh) ? Math.min(1, Math.max(0, w.fresh)) : 0 };
}
export function cleanTrip(t) {
  if (!t || !id(t.id) || !/^\d{4}-\d\d-\d\d$/.test(t.date)) return null;
  const stops = list(t.stops, 10).map(s => ({ name: str(s?.name, 24), kind: str(s?.kind, 20), own: str(s?.own, 60), ...(s?.open === true && { open: true }), ...(Array.isArray(s?.odai) && s.odai.length && { odai: s.odai.slice(0, 2).map(quest) }) })).filter(s => s.name && (!t.done || s.odai)); if (!stops.length) return null;
  const two = !!t.two && stops.every(s => !s.odai || s.odai.length === 2); return { id: t.id, name: str(t.name, 24) || 'お出かけ', date: t.date, two, done: !!t.done, stops };
}
export async function unpack(file) {
  let d; try { d = JSON.parse(await file.text()); } catch { throw new Error('このファイルは読めませんでした。「記録を書き出す」で作ったファイルを選んでください。'); }
  if (d?.app !== 'maigofuda' || !Array.isArray(d.walks)) throw new Error('まいごふだの記録ではないようです。別のファイルを選んでください。');
  if (d.v > 1) throw new Error('新しい版で作られた記録です。アプリを更新してから読み込んでください。');
  const have = new Set((await walks.all()).map(w => w.id)), pics = new Set((await photos.all()).map(p => p.id)), old = load('trips', []), W = d.walks.map(cleanWalk).filter(w => w && !have.has(w.id)), T = list(d.trips, 2000).map(cleanTrip).filter(t => t && !old.some(o => o.id === t.id));
  const need = new Set([...W.flatMap(w => w.odai), ...T.flatMap(t => t.stops.flatMap(s => s.odai ?? []))].flatMap(o => o.photos));
  for (const p of list(d.photos, 20000)) { if (!id(p?.id) || !need.has(p.id) || pics.has(p.id) || typeof p.b !== 'string') continue; try { const s = atob(p.b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); await photos.put({ id: p.id, blob: new Blob([u], { type: 'image/jpeg' }) }); } catch { /* こわれた写真だけ飛ばす */ } }
  for (const w of W) await walks.put(w); if (T.length) save('trips', [...old, ...T].sort((a, b) => a.date < b.date ? -1 : 1));
  return { walks: W.length, trips: T.length };
}
