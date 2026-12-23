// 小さな道具。外部ライブラリには頼らない。
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ESC[c]);

const R = 6371000, rad = Math.PI / 180;
export function dist(a, b) {
  const x = (b.lon - a.lon) * rad * Math.cos((a.lat + b.lat) / 2 * rad), y = (b.lat - a.lat) * rad;
  return Math.hypot(x, y) * R;
}
// 北を0とした時計回りの角度（ラジアン）
export function bearing(a, b) {
  const x = (b.lon - a.lon) * Math.cos((a.lat + b.lat) / 2 * rad), y = b.lat - a.lat;
  return Math.atan2(x, y);
}
export function projector(o) {
  const kx = R * rad * Math.cos(o.lat * rad), ky = R * rad;
  return {
    to: p => ({ x: (p.lon - o.lon) * kx, y: -(p.lat - o.lat) * ky }),
    from: q => ({ lat: o.lat - q.y / ky, lon: o.lon + q.x / kx }),
  };
}
export const pathLength = pts => pts.reduce((s, p, i) => i && !p.gap ? s + dist(pts[i - 1], p) : s, 0);

const DIR = ['北', '北東', '東', '南東', '南', '南西', '西', '北西'];
export const dirName = r => DIR[Math.round(((r / rad + 360) % 360) / 45) % 8];

const K = '〇一二三四五六七八九';
export function kanji(n) {
  n = Math.round(n);
  if (n < 10) return K[n];
  if (n >= 1000) return String(n);
  const h = Math.floor(n / 100), t = Math.floor(n % 100 / 10), o = n % 10;
  return (h ? (h > 1 ? K[h] : '') + '百' : '') + (t ? (t > 1 ? K[t] : '') + '十' : '') + (o ? K[o] : '');
}
export const WALK = 72; // 寄り道しながらの分速（m）
export const minutes = m => Math.max(1, Math.round(m / WALK));
export const km = m => m < 950 ? `${Math.round(m / 10) * 10}m` : `${(m / 1000).toFixed(1)}km`;

// 合言葉から同じ並びを作るための、種つき乱数
export function rng(seed) {
  let h = 1779033703 ^ seed.length;
  for (const c of seed) { h = Math.imul(h ^ c.codePointAt(0), 3432918353); h = h << 13 | h >>> 19; }
  return () => {
    h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
export function shuffle(a, r = Math.random) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// 25mのマス目。「初めて歩いた道」の割合に使う
const CELL = 25;
export function cells(pts) {
  const out = new Set();
  const add = p => out.add(`${Math.floor(p.lat * 111320 / CELL)}:${Math.floor(p.lon * 111320 * Math.cos(Math.round(p.lat) * rad) / CELL)}`);
  pts.forEach((p, i) => {
    const a = pts[i - 1];
    if (a && !p.gap) { const n = Math.ceil(dist(a, p) / 12); for (let k = 1; k < n; k++) add({ lat: a.lat + (p.lat - a.lat) * k / n, lon: a.lon + (p.lon - a.lon) * k / n }); }
    add(p);
  });
  return out;
}
export function newRatio(pts, before) {
  const seen = new Set(before.flatMap(w => [...cells(w)])), now = [...cells(pts)];
  return now.length ? now.filter(c => !seen.has(c)).length / now.length : 0;
}

// 出発点と到着点のまわりを取りのぞく。途中で近くを通った部分も消す
export function trimPrivate(pts, r) {
  if (!r || pts.length < 2) return pts;
  // 円の中心が家だと、切れ目から逆算できてしまう。中心をずらす。ずれは場所ごとに一定（何枚重ねても平均で割り出せない）
  const off = p => { const k = rng(`${p.lat.toFixed(2)},${p.lon.toFixed(2)}`), g = k() * 7, d = r * (.35 + k() * .3) / 111320; return { lat: p.lat + Math.cos(g) * d, lon: p.lon + Math.sin(g) * d / Math.cos(p.lat * rad) }; };
  const A = pts[0], B = pts[pts.length - 1], a = off(A), b = off(B); let cut = false; const out = [];
  for (const p of pts) {
    if (dist(p, a) < r || dist(p, b) < r || dist(p, A) < r * .5 || dist(p, B) < r * .5) { cut = true; continue; }
    out.push(cut || p.gap ? { ...p, gap: true } : p); cut = false;
  }
  return out;
}
export const dateJa = t => { const d = new Date(t); return `${d.getMonth() + 1}月${d.getDate()}日`; };
