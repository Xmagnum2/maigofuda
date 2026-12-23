// 白紙の地図。歩いた道の近くだけ、ペンで町が描き足されていく。
import { projector, rng } from './util.js';
import { thing, placeArt, THING, Pen } from './pen.js';
const css = (el, n) => getComputedStyle(el).getPropertyValue(n).trim();
export function palette(el) { const o = {}; for (const k of ['paper', 'ink', 'red', 'faint']) o[k] = css(el, '--' + k); return o; }

const CELL = 20, TILE = 160, kc = (x, y) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`, kt = (x, y) => `${Math.floor(x / TILE)},${Math.floor(y / TILE)}`;
// 場所ごとに決まる揺れ。同じ交差点は、どの道から来ても同じだけ揺れる
const sway = q => ({ x: q.x + 2.1 * Math.sin(q.x / 19 + q.y / 31) + 1.2 * Math.sin(q.y / 9 + 1), y: q.y + 2.1 * Math.sin(q.y / 21 - q.x / 27) + 1.2 * Math.sin(q.x / 8 + 2) });
const dense = (q, step = 9) => { const o = []; for (let i = 0; i < q.length; i++) { const a = q[i - 1], b = q[i]; if (a) { const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step); for (let k = 1; k < n; k++) o.push({ x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n }); } o.push(b); } return o; };
const wide = w => w >= 9 ? 17 : w >= 5 ? 12 : 8;

// 町の下ごしらえ。どこに何を描くかは、場所から決まる（何度来ても同じ家が建っている）
function prepare(T) {
  const o = T.roads[0]?.pts[0] ?? { lat: 0, lon: 0 }, P = T._P = projector(o), near = new Map(), put = (m, k, v) => { const l = m.get(k); l ? l.push(v) : m.set(k, [v]); };
  T._r = new Map(); T._w = new Map(); T._i = new Map(); const wet = new Map();
  const cut = (m, pts, w) => { for (let i = 0; i < pts.length - 1; i += 12) { const s = pts.slice(Math.max(0, i - 1), i + 14), k = new Set(s.map(q => kt(q.x, q.y))); for (const t of k) put(m, t, { q: s, w }); } };
  for (const r of T.roads) { const q = dense(r.pts.map(P.to)); r._d = q; for (const p of q) put(near, kc(p.x, p.y), { ...p, w: wide(r.w) / 2 }); cut(T._r, q.map(sway), wide(r.w)); }
  for (const r of T.water) { const q = dense(r.pts.map(P.to), 12); for (const p of q) put(wet, kc(p.x, p.y), { ...p, w: r.w / 2 }); cut(T._w, q.map(sway), Math.max(9, r.w)); }
  T._ponds = T.pools.map(g => dense(g.map(P.to), 14).map(sway));
  const clash = (m, x, y, r) => { const n = Math.ceil((r + 14) / CELL); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const p of m.get(kc(x + i * CELL, y + j * CELL)) ?? []) if (Math.hypot(p.x - x, p.y - y) < r + p.w) return true; return false; };
  const set = new Map(), add = (x, y, park, gap, by) => { const cy = y - 17; if (clash(near, x, cy, park ? 11 : 17) || clash(wet, x, cy, 17) || clash(set, x, cy, gap)) return; const seed = `${Math.round(x)},${Math.round(y)}`, r = rng(seed)(); put(set, kc(x, cy), { x, y: cy, w: 0 }); put(T._i, kt(x, y), { x, y, seed, park, rank: r, by }); };
  for (const g of T.green) { const q = g.map(P.to), xs = q.map(p => p.x), ys = q.map(p => p.y), r = rng(`g${Math.round(xs[0])},${Math.round(ys[0])}`), inside = (x, y) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i].y > y) !== (q[j].y > y) && x < (q[j].x - q[i].x) * (y - q[i].y) / (q[j].y - q[i].y) + q[i].x) c = !c; return c; }; const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); if ((x1 - x0) * (y1 - y0) > 4e6) continue; for (let y = y0; y < y1; y += 27) for (let x = x0; x < x1; x += 27) { const a = x + r() * 16, b = y + r() * 16; if (inside(a, b)) add(a, b + 14, true, 27); } T._parks = (T._parks ?? []).concat([{ q, inside }]); }
  const parkAt = (x, y) => T._parks?.some(g => g.inside(x, y));
  for (const r of T.roads) for (let i = 1; i < r._d.length - 1; i += 2) { const a = r._d[i - 1], p = r._d[i], b = r._d[i + 1], L = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / L, ny = (b.x - a.x) / L; for (const s of [1, -1]) { const d = wide(r.w) / 2 + 19, x = p.x + nx * d * s, y = p.y + ny * d * s + 17; if (!parkAt(x, y - 17)) add(x, y, false, 36, { x: p.x, y: p.y, nx: nx * s, ny: ny * s, w: wide(r.w) }); } }
}
// 地図に書く名前の字が届くまで待つ
export const letters = marks => document.fonts?.load('600 14px "Klee One"', (marks ?? []).map(m => m.name).join('') + 'うち').catch(() => {});
const cells = new WeakMap(); // 歩いた線ごとに、描き足す範囲を覚えておく
function reveal(pts, P) {
  const c = cells.get(pts); if (c && c.n === pts.length && c.P === P && c.e === pts.at(-1)) return c; const near = new Set(), way = new Set(), at = new Set(), q = []; let a = null, seg = [];
  for (const p of pts) { const b = P.to(p); if (!a || p.gap) { if (seg.length) q.push(seg); seg = [b]; } else seg.push(b); a = b; } if (seg.length) q.push(seg); const runs = q.map(s => dense(s, 9));
  for (const s of runs) s.forEach((p, i) => { at.add(kc(p.x, p.y)); if (i % 2 && i < s.length - 1) return; for (let x = -3; x < 4; x++) for (let y = -3; y < 4; y++) { const d = x * x + y * y; if (d > 8) continue; const X = p.x + x * CELL, Y = p.y + y * CELL, k = kc(X, Y), h = Math.abs(Math.sin(Math.floor(X / CELL) * 12.99 + Math.floor(Y / CELL) * 78.2)); near.add(k); if (d < 2.1 || (d < 5 && h < .5) || h < .1) way.add(k); } });
  const o = { n: pts.length, P, e: pts.at(-1), near, way, at, runs: runs.map(s => s.map(sway)) }; cells.set(pts, o); return o;
}
const inkOn = (g, strokes, col, px, k = 1, part = 1) => { for (const s of strokes) { g.globalAlpha = s.o; if (s.fill) { g.fillStyle = col[s.fill]; g.fill(s.p); } if (s.w) { g.strokeStyle = col[s.c ?? 'ink']; g.lineWidth = s.w * px / k; if (part < 1) { g.setLineDash([s.l * 1.15 * part, 1e4]); g.stroke(s.p); g.setLineDash([]); } else g.stroke(s.p); } } g.globalAlpha = 1; };
const artMemo = new Map(), art = (id, f) => { if (!artMemo.has(id)) artMemo.set(id, f().paths()); return artMemo.get(id); };

export function paint(g, W, H, v, col) {
  // v: {proj, cx, cy, scale, rot, town, trails:[{pts,old}], marks:[{lat,lon,kind,name}], ghost, buf}
  const S = v.scale, dpr = v.dpr || 1, px = dpr / S, T = v.town, M = v.buf ? Math.round(90 * dpr) : 0; if (T && !T._P) prepare(T);
  const P = T?._P ?? v.proj, c0 = P.to(v.proj.from({ x: v.cx, y: v.cy })), cx = c0.x, cy = c0.y, rot = v.rot || 0, ay = (v.ay ?? .5) * H;
  const lay = (c, m) => { c.setTransform(1, 0, 0, 1, W / 2 + m, ay + m); c.rotate(-rot); c.scale(S, S); c.translate(-cx, -cy); c.lineCap = c.lineJoin = 'round'; };
  const R = Math.hypot(W + 2 * M, H + 2 * M) / S * .56 + 60, near = q => Math.abs(q.x - cx) < R && Math.abs(q.y - cy) < R;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = col.paper; g.fillRect(0, 0, W, H);
  const trails = v.trails.filter(o => o.pts.length), end = trails.at(-1)?.pts.at(-1), key = [W, H, S.toFixed(3), rot.toFixed(3), v.ay, trails.length, trails.reduce((n, o) => n + o.pts.length, 0), end && Math.round(end.lat * 9000), end && Math.round(end.lon * 9000), v.ghost, v.marks?.length, col.ink].join();
  const c = v.buf?.layer, sx = c ? (c.cx - cx) * S : 0, sy = c ? (c.cy - cy) * S : 0, dx = sx * Math.cos(-rot) - sy * Math.sin(-rot), dy = sx * Math.sin(-rot) + sy * Math.cos(-rot);
  if (c && c.key === key && c.town === T && Math.abs(dx) < M && Math.abs(dy) < M) g.drawImage(c.a, dx - M, dy - M);
  else { const a = c?.a ?? document.createElement('canvas'); a.width = W + 2 * M; a.height = H + 2 * M; const A = a.getContext('2d'); A.fillStyle = col.paper; A.fillRect(0, 0, a.width, a.height); lay(A, M); full(A); g.drawImage(a, -M, -M); if (v.buf) v.buf.layer = { key, town: T, cx, cy, a, k: K() }; }
  // 今まさに描かれている家
  if (v.buf?.fresh?.length) { const t = performance.now(), k = v.buf.layer.k; v.buf.fresh = v.buf.fresh.filter(f => { const u = Math.min(1, (t - f.t) / 620); const A = u >= 1 ? v.buf.layer.a.getContext('2d') : g; if (u >= 1) { A.setTransform(1, 0, 0, 1, W / 2 + M, ay + M); A.rotate(-rot); A.scale(S, S); A.translate(-v.buf.layer.cx, -v.buf.layer.cy); A.lineCap = A.lineJoin = 'round'; one(A, f.i, k); lay(g, 0); one(g, f.i, k); return false; } lay(g, 0); one(g, f.i, k, u); return true; }); v.buf.busy = v.buf.fresh.length > 0; }
  function K() { return Math.max(1, .62 / (S / dpr)); }
  function one(A, i, k, u) { A.save(); A.translate(i.x, i.y); A.rotate(rot); A.scale(k * .84, k * .84); inkOn(A, art((i.park ? 'p' : 'h') + i.seed, () => thing(i.seed, i.park)), col, px, k * .84, u); A.restore(); }
  function full(A) {
    const tiles = m => { const o = new Set(), n = Math.ceil(R / TILE), a = Math.floor(cx / TILE), b = Math.floor(cy / TILE); if (n * n * 4 > m.size) for (const [k, l] of m) { const [i, j] = k.split(',').map(Number); if (Math.abs(i - a) <= n && Math.abs(j - b) <= n) for (const x of l) o.add(x); } else for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const x of m.get(`${a + i},${b + j}`) ?? []) o.add(x); return o; };
    const rv = trails.map(o => reveal(o.pts, P)), seen = q => { const k = kc(q.x, q.y); return rv.some(r => r.near.has(k)); }, road1 = q => { const k = kc(q.x, q.y); return rv.some(r => r.way.has(k)); }, k = K(), rw = w => Math.max(w, 9 * px);
    const chain = (l, q, ok) => { const s = q.map(ok); for (let i = 1; i < s.length - 1; i++) if (!s[i] && s[i - 1] && s[i + 1]) s[i] = true; let d = false; q.forEach((p, i) => { if (s[i] && i && s[i - 1]) { if (!d) l.moveTo(q[i - 1].x, q[i - 1].y); l.lineTo(p.x, p.y); d = true; } else d = false; }); };
    const tube = (by, extra = []) => { A.lineCap = 'butt'; for (const pass of [0, 1, 1, 1]) for (const [w, l] of by) { A.strokeStyle = pass ? col.paper : col.ink; A.lineWidth = pass ? rw(w) : rw(w) + 3.1 * px; A.stroke(l); } A.lineCap = 'round'; void extra; };
    if (T && v.ghost) { const l = new Path2D(); for (const r of tiles(T._r)) if (r.w > 8) chain(l, r.q, () => true); A.strokeStyle = col.faint; A.lineWidth = 1.2 * px; A.stroke(l); }
    if (T) {
      const wy = new Map(); for (const r of tiles(T._w)) chain(wy.get(r.w) ?? wy.set(r.w, new Path2D()).get(r.w), r.q, seen); tube(wy);
      const wave = new Path2D(); let n = 0; for (const r of tiles(T._w)) for (const p of r.q) if (++n % 3 === 0 && seen(p)) { const x = p.x + Math.sin(n * 7) * r.w * .22, z = Math.max(1, .55 * k); wave.moveTo(x - 5 * z, p.y); wave.quadraticCurveTo(x - 2.5 * z, p.y - 4 * z, x, p.y); wave.quadraticCurveTo(x + 2.5 * z, p.y + 3 * z, x + 5 * z, p.y - 1); } A.strokeStyle = col.ink; A.lineWidth = 1.2 * px; A.globalAlpha = .75; A.stroke(wave); A.globalAlpha = 1;
      for (const q of T._ponds) if (q.some(near)) { const l = new Path2D(); chain(l, q, seen); A.lineWidth = 1.6 * px; A.stroke(l); }
    }
    const by = new Map(); if (T) for (const r of tiles(T._r)) chain(by.get(r.w) ?? by.set(r.w, new Path2D()).get(r.w), r.q, road1);
    const own = by.get(12) ?? by.set(12, new Path2D()).get(12); for (const r of rv) for (const q of r.runs) chain(own, q, near); tube(by);
    // 歩いた道は、行ったり来たりのペンで塗る。何度も歩いた道ほど濃くなる
    const st = Math.max(3.1, 3 * px), h = rw(12) / 2 - 2 * px; trails.forEach((o, i) => { const l = new Path2D(); for (const q of rv[i].runs) { let d = 0, s = 1, on = false; for (let j = 1; j < q.length; j++) { const a = q[j - 1], b = q[j], L = Math.hypot(b.x - a.x, b.y - a.y); if (!near(b)) { on = false; continue; } while (d < L) { const x = a.x + (b.x - a.x) * d / (L || 1) - (b.y - a.y) / (L || 1) * h * s, y = a.y + (b.y - a.y) * d / (L || 1) + (b.x - a.x) / (L || 1) * h * s; on ? l.lineTo(x, y) : l.moveTo(x, y); on = true; s = -s; d += st; } d -= L; } } A.strokeStyle = col.ink; A.lineWidth = (o.old ? 1.1 : 1.5) * px; A.globalAlpha = o.old ? .42 : trails.length > 3 ? .6 : .9; A.stroke(l); }); A.globalAlpha = 1;
    // 印（行った場所、うち）
    const marks = (v.marks ?? []).map(m => ({ ...m, ...P.to(m) })).filter(near), kept = []; for (const m of marks.reverse()) if (!kept.some(o => Math.hypot(o.x - m.x, o.y - m.y) < 46 * k)) kept.push(m);
    if (T) {
      const was = v.buf?.shown, now = new Map(), put = [], hit = (x, y) => put.some(o => Math.hypot(o.x - x, o.y - y) < 40 * k), l = [...tiles(T._i)].filter(i => near(i) && seen({ x: i.x, y: i.y - 17 }) && !kept.some(m => Math.abs(m.x - i.x) < 48 * k && m.y - i.y < 52 * k && m.y - i.y > -52 * k)).sort((a, b) => b.rank - a.rank), road = k > 1.15 && new Set(rv.flatMap(r => [...r.at]));
      const ok = k <= 1.15 ? l : l.map(i => { if (!i.by) return i; const b = i.by, d = rw(b.w) / 2 + 20 * k; return { ...i, x: b.x + b.nx * d, y: b.y + b.ny * d + 17 * k }; }).filter(i => { const y = i.y - 17 * k; if (hit(i.x, y)) return false; const n = Math.ceil((17 * k + rw(12) / 2) / CELL); for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) if (Math.hypot(a, b) * CELL < 17 * k + rw(12) / 2 && road.has(kc(i.x + a * CELL, y + b * CELL))) return false; put.push({ x: i.x, y }); return true; });
      const live = v.buf && !v.buf.still && k <= 1.15 && was && was.town === T, fresh = v.buf?.fresh ?? []; for (const i of ok.sort((a, b) => a.y - b.y)) { now.set(i.seed, 1); if (live && !was.m.has(i.seed) && !fresh.some(f => f.i === i)) fresh.push({ i, t: performance.now() + fresh.length * 90 }); if (!fresh.some(f => f.i === i)) one(A, i, k); }
      if (v.buf) { v.buf.fresh = k <= 1.15 ? fresh : []; if (was?.town === T) for (const s of was.m.keys()) now.set(s, 1); v.buf.shown = { town: T, m: now }; }
    }
    const said = kept.map(m => ({ x: m.x, y: m.y - 26 * k, w: 24 * k, h: 24 * k })), clear = b => !said.some(o => Math.abs(o.x - b.x) < o.w + b.w && Math.abs(o.y - b.y) < o.h + b.h);
    for (const m of kept) { A.save(); A.translate(m.x, m.y); A.rotate(rot); const z = k * (m.kind === 'home' ? 1.05 : .95); A.translate(0, -rw(12) * .7); A.scale(z, z); inkOn(A, art(`m${m.kind}${m.name}`, () => { if (m.kind === 'home') { const p = new Pen('uchi'); THING.house(p); return p; } return placeArt(m.kind, m.name); }), col, px * 1.15, z); const lb = m.name && { x: m.x, y: m.y + 13 * px, w: [...m.name].length * 7.4 * px, h: 7 * px }; if (lb && (m.big || clear(lb))) { said.push(lb); A.scale(px / z, px / z); A.font = `600 ${m.big ? 17 : 14}px "Klee One",sans-serif`; A.textAlign = 'center'; A.lineWidth = 5; A.strokeStyle = col.paper; A.fillStyle = col.ink; const y = (m.kind === 'home' ? 18 : 18) + rw(12) * .7 / px; A.strokeText(m.name, 0, y); A.fillText(m.name, 0, y); } A.restore(); }
  }
}

export class MapView {
  constructor(canvas) {
    this.c = canvas; this.g = canvas.getContext('2d'); this.v = { trails: [], cx: 0, cy: 0, scale: .6, rot: 0, ay: .5, buf: [] }; this.goal = {};
    this.still = matchMedia('(prefers-reduced-motion:reduce)'); this.v.buf.still = this.still.matches; document.fonts?.ready.then(() => { this.v.buf.layer &&= { ...this.v.buf.layer, key: '' }; this.draw(); });
    this.ro = new ResizeObserver(() => { this.size(); this.draw(); }); this.ro.observe(canvas);
    const re = () => { this.col = null; this.draw(); };
    this.off = new AbortController(); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', re, { signal: this.off.signal }); this.mo = new MutationObserver(re); this.mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }
  size() { const d = this.dpr = Math.min(2, devicePixelRatio || 1); this.W = this.c.width = Math.round(this.c.clientWidth * d); this.H = this.c.height = Math.round(this.c.clientHeight * d); }
  origin(o) { if (this.o && this.o.lat === o.lat && this.o.lon === o.lon) return; this.o = o; this.v.proj = projector(o); this.v.cx = this.v.cy = 0; }
  set(p) { Object.assign(this.v, p); const n = p.marks?.map(m => m.name).join(); if (n && n !== this.names) { this.names = n; letters(p.marks)?.then(() => { if (this.v.buf.layer) this.v.buf.layer.key = ''; this.draw(); }); } this.draw(); }
  // 中心・縮尺（1mあたりのCSSピクセル）・回転へ、なめらかに寄せる
  look({ at, scale, rot, ay }, jump) {
    const G = this.goal; if (at) { const q = this.v.proj.to(at); G.cx = q.x; G.cy = q.y; } if (scale) G.scale = scale; if (rot !== undefined) G.rot = rot; if (ay !== undefined) G.ay = ay;
    if (jump || this.still.matches) Object.assign(this.v, G, G.scale ? { scale: G.scale } : {}); this.draw();
  }
  fit(pts, pad = 40, bottom = 0, jump) {
    if (!pts.length) return; const q = pts.map(this.v.proj.to), xs = q.map(p => p.x), ys = q.map(p => p.y), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), d = Math.max(...ys);
    const w = this.c.clientWidth - 2 * pad, h = this.c.clientHeight - bottom - 2 * pad;
    Object.assign(this.goal, { cx: (a + b) / 2, cy: (c + d) / 2, rot: 0, scale: Math.max(.06, Math.min(1.1, w / Math.max(80, b - a), h / Math.max(80, d - c))), ay: (this.c.clientHeight - bottom) / 2 / this.c.clientHeight });
    if (jump || this.still.matches) Object.assign(this.v, this.goal); this.draw();
  }
  // 指やマウスで動かす。二本指とホイールで拡大縮小
  touch() {
    const c = this.c, P = new Map(), at = e => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    c.onpointerdown = e => { c.setPointerCapture(e.pointerId); P.set(e.pointerId, at(e)); this.goal = {}; };
    c.onpointermove = e => { const o = P.get(e.pointerId); if (!o) return; const n = at(e), other = [...P].find(([k]) => k !== e.pointerId)?.[1]; if (other) { const k = Math.hypot(n.x - other.x, n.y - other.y) / Math.max(20, Math.hypot(o.x - other.x, o.y - other.y)); this.zoom(k, (n.x + other.x) / 2, (n.y + other.y) / 2, true); this.pan((n.x - o.x) / 2, (n.y - o.y) / 2); } else this.pan(n.x - o.x, n.y - o.y); P.set(e.pointerId, n); };
    c.onpointerup = c.onpointercancel = e => P.delete(e.pointerId);
    c.onwheel = e => { e.preventDefault(); const p = at(e); this.zoom(Math.exp(-e.deltaY * .0016), p.x, p.y, true); };
    c.onkeydown = e => { const m = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key]; if (m) { e.preventDefault(); this.goal = {}; this.pan(...m); } else if (e.key === '+' || e.key === ';') this.zoom(1.5); else if (e.key === '-') this.zoom(.667); };
  }
  pan(x, y) { const v = this.v; v.cx -= x / v.scale; v.cy -= y / v.scale; this.draw(); }
  zoom(k, x = this.c.clientWidth / 2, y = this.v.ay * this.c.clientHeight, now) {
    const v = this.v, from = now ? v.scale : this.goal.scale ?? v.scale, s = Math.max(.02, Math.min(3, from * k)), dx = x - this.c.clientWidth / 2, dy = y - v.ay * this.c.clientHeight, cx = v.cx + dx / v.scale - dx / s, cy = v.cy + dy / v.scale - dy / s;
    if (now || this.still.matches) { this.goal = {}; Object.assign(v, { scale: s, cx, cy }); } else this.goal = { scale: s, cx, cy }; this.draw();
  }
  destroy() { this.ro.disconnect(); this.off.abort(); this.mo.disconnect(); cancelAnimationFrame(this.raf); }
  draw() { this.raf ||= requestAnimationFrame(() => { this.raf = 0; this.frame(); }); }
  frame() {
    if (!this.W || !this.v.proj) return; const v = this.v, G = this.goal; let more = false;
    for (const k of ['cx', 'cy', 'scale', 'ay', 'rot']) { if (G[k] === undefined) continue; let d = G[k] - v[k]; if (k === 'rot') d = Math.atan2(Math.sin(d), Math.cos(d)); const eps = { scale: .002, ay: .002, rot: .004 }[k] ?? .3; if (Math.abs(d) < eps) v[k] = G[k]; else { v[k] += d * .14; more = true; } }
    this.col ??= palette(this.c); paint(this.g, this.W, this.H, { ...v, buf: v.buf, scale: v.scale * this.dpr, dpr: this.dpr }, this.col);
    this.onframe?.(this); if (more || v.buf.busy) this.draw();
  }
  screen(p) { const q = this.v.proj.to(p), v = this.v, x = (q.x - v.cx) * v.scale, y = (q.y - v.cy) * v.scale, c = Math.cos(-v.rot), s = Math.sin(-v.rot); return { x: x * c - y * s + this.c.clientWidth / 2, y: x * s + y * c + v.ay * this.c.clientHeight }; }
  world(x, y) { const v = this.v; x -= this.c.clientWidth / 2; y -= v.ay * this.c.clientHeight; const c = Math.cos(v.rot), s = Math.sin(v.rot); return v.proj.from({ x: (x * c - y * s) / v.scale + v.cx, y: (x * s + y * c) / v.scale + v.cy }); }
}
