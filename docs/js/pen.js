// ペン。まっすぐ引けない線、はみ出す斜線、二度なぞる輪郭。このアプリの絵は全部ここで描く。
import { rng } from './util.js';
const f1 = v => Math.round(v * 10) / 10;
export class Pen {
  constructor(seed = '') { this.r = rng('pen' + seed); this.s = []; }
  u(a, b) { return a + (b - a) * this.r(); }
  wob(pts, amp, step = 7) {
    const o = [], p = this.u(0, 9), q = this.u(0, 9); let d = 0;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], L = Math.hypot(x1 - x0, y1 - y0) || 1, n = Math.max(1, Math.floor(L / step)), nx = -(y1 - y0) / L, ny = (x1 - x0) / L;
      for (let k = 0; k < n; k++) { const t = k / n, a = amp * .7 * (Math.sin((d + t * L) / 17 + p) + .5 * Math.sin((d + t * L) / 6.3 + q)) + this.u(-.25, .25) * amp; o.push([x0 + (x1 - x0) * t + nx * a, y0 + (y1 - y0) * t + ny * a]); }
      d += L;
    }
    const e = pts.at(-1); o.push([e[0] + this.u(-1.2, 1.2) * amp, e[1] + this.u(-1.2, 1.2) * amp]); this.len = d; return o;
  }
  // w:太さ a:揺れ o:濃さ c:色の名前 f:塗り 2:二度なぞる
  line(pts, { w = 1.5, a = 1, o = 1, c, twice, close, fill } = {}) {
    if (close) pts = [...pts, pts[0]];
    const put = (amp, w, o, fill) => { const p = this.wob(pts, amp); let d = `M${f1(p[0][0])} ${f1(p[0][1])}`; for (let i = 1; i < p.length - 1; i++) d += `Q${f1(p[i][0])} ${f1(p[i][1])} ${f1((p[i][0] + p[i + 1][0]) / 2)} ${f1((p[i][1] + p[i + 1][1]) / 2)}`; const e = p.at(-1); this.s.push({ d: d + `L${f1(e[0])} ${f1(e[1])}`, w, o, c, fill, l: this.len }); };
    put(a, w, o, fill); if (twice) put(a * 1.4, w * .7, o * .6); return this;
  }
  rect(x, y, w, h, o) { return this.line([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], { close: true, ...o }); }
  circ(x, y, r, o = {}) { const ry = o.ry ?? r, a0 = o.from ?? this.u(-1, 1), a1 = o.to ?? a0 + 6.6, n = Math.max(8, Math.round(r * 1.2)); return this.line(Array.from({ length: n + 1 }, (_, i) => { const t = a0 + (a1 - a0) * i / n; return [x + r * Math.cos(t), y + ry * Math.sin(t)]; }), o); }
  hatch(poly, { gap = 3.6, ang = -.9, w = 1.1, o = .75, a = .6, c } = {}) {
    const ca = Math.cos(ang), sa = Math.sin(ang), q = poly.map(([x, y]) => [x * ca + y * sa, -x * sa + y * ca]), ys = q.map(p => p[1]), top = Math.max(...ys), l = []; let y = Math.min(...ys) + gap / 2, f = 0;
    for (; y < top; y += gap * this.u(.8, 1.2), f++) { const xs = []; q.forEach((p, i) => { const n = q[(i + 1) % q.length]; if ((p[1] <= y) !== (n[1] <= y)) xs.push(p[0] + (y - p[1]) / (n[1] - p[1]) * (n[0] - p[0])); }); if (xs.length > 1) { const s = [[Math.min(...xs), y], [Math.max(...xs), y + this.u(-.6, .6)]]; l.push(...(f % 2 ? s.reverse() : s)); } }
    return l.length > 1 ? this.line(l.map(([x, y]) => [x * ca - y * sa, x * sa + y * ca]), { w, o, a, c }) : this;
  }
  blank(pts) { this.s.push({ d: 'M' + pts.map(p => p.map(f1).join(' ')).join('L') + 'Z', fill: 'paper', w: 0, o: 1, l: 0 }); return this; } // 後ろの線を隠す
  svg() { return this.s.map(s => `<path d="${s.d}" ${s.w ? `stroke-width="${f1(s.w)}"` : 'stroke="none"'}${s.o < 1 ? ` opacity="${f1(s.o)}"` : ''}${s.c ? ` stroke="var(--${s.c})"` : ''}${s.fill ? ` fill="var(--${s.fill})"` : ''}/>`).join(''); }
  paths() { return this.s.map(s => ({ ...s, p: new Path2D(s.d) })); }
}
export const wrap = (inner, vb, cls = '') => `<svg class="ink ${cls}" viewBox="${vb}" aria-hidden="true">${inner}</svg>`;

/* ---- 町にあるもの。足もとの真ん中が(0,0) ---- */
const pickOne = (p, a) => a[Math.floor(p.r() * a.length)];
function win(p, x, y, w, h) { p.rect(x, y, w, h, { a: .5, w: 1.2 }); if (p.r() < .5) p.line([[x + w / 2, y], [x + w / 2, y + h]], { a: .3, w: 1 }); else if (p.r() < .4) p.hatch([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], { gap: 2.2, w: .9 }); }
function door(p, x, w = 8, h = 13) { p.rect(x, -h, w, h, { a: .5, w: 1.3 }); p.line([[x + w - 2, -h / 2], [x + w - 1.8, -h / 2 + .8]], { a: .1, w: 1.6 }); }
export const THING = {
  house(p) { // 切妻。大きさ、屋根、窓、煙突、アンテナが一軒ずつちがう
    const w = p.u(28, 42), h = p.u(19, 27), r = p.u(10, 17), L = -w / 2, k = p.u(.35, .65), e = p.u(3, 7);
    p.blank([[L, 0], [L, -h], [L + w * k, -h - r], [-L, -h], [-L, 0]]).line([[L, 0], [L, -h]]).line([[-L, -h], [-L, 0]]).line([[L - 2, 0], [-L + 3, 0]]).line([[L - e, -h + 1], [L + w * k, -h - r], [-L + e, -h + 1]], { twice: p.r() < .6 }).line([[L - e, -h + 1], [-L + e, -h]]);
    const s = p.r(), roof = [[L - 2, -h], [L + w * k, -h - r + 2], [-L + 2, -h]]; if (s < .55) p.hatch(roof, { gap: p.u(2.8, 4.6), ang: pickOne(p, [-.9, .9, 0, 1.57]) }); else if (s < .75) for (let i = 1; i < 3; i++) p.line([[L + 3 * i, -h - r * i / 3.4], [-L - 3 * i, -h - r * i / 3.4]], { w: 1, o: .7 });
    const d = p.r() < .5 ? L + 4 : -L - 13; door(p, d); win(p, d < 0 ? L + w * .55 : L + w * .14, -h + 6, 9, 7); if (p.r() < .3) p.rect(L + w * .7, -h - r * .9, 4, 8, { a: .4 }); if (p.r() < .3) { const x = L + w * k; p.line([[x, -h - r], [x, -h - r - 11]], { w: 1.1 }).line([[x - 5, -h - r - 9], [x + 5, -h - r - 10]], { w: 1.1, a: .4 }).line([[x - 3, -h - r - 6], [x + 3, -h - r - 7]], { w: 1.1, a: .4 }); }
  },
  two(p) { // 二階建て
    const w = p.u(25, 33), L = -w / 2, h = p.u(33, 40); p.blank([[L - 4, 0], [L - 4, -h - 9], [-L + 4, -h - 9], [-L + 4, 0]]).line([[L, 0], [L, -h]]).line([[-L, -h], [-L, 0]]).line([[L - 2, 0], [-L + 2, 0]]).line([[L - 4, -h], [L + 5, -h - 9], [-L - 5, -h - 9], [-L + 4, -h]], { close: true }).hatch([[L - 3, -h], [L + 5, -h - 9], [-L - 5, -h - 9], [-L + 3, -h]], { gap: 3, ang: 1.5 }).line([[L - 3, -h * .5], [-L + 3, -h * .5 - 1]], { twice: true }); win(p, L + 4, -h + 5, 7, 7); win(p, -L - 11, -h + 5, 7, 7); door(p, p.r() < .5 ? L + 4 : -L - 12); if (p.r() < .5) for (let i = 0; i < 3; i++) p.line([[L + 5 + i * 5, -h * .5], [L + 5 + i * 5, -h * .5 - 5]], { w: 1, a: .3 });
  },
  flat(p) { // ビル、アパート
    const c = 2 + Math.floor(p.r() * 2), n = 2 + Math.floor(p.r() * 2.3), w = c * 10 + 7, h = n * 12 + 9, L = -w / 2; p.blank([[L, 0], [L, -h], [-L, -h], [-L, 0]]).line([[L, 0], [L, -h], [-L, -h - p.u(-1, 1)], [-L, 0]]).line([[L - 2, 0], [-L + 2, 0]]); if (p.r() < .4) p.hatch([[-L - 5, 0], [-L - 5, -h], [-L, -h], [-L, 0]], { gap: 3 });
    for (let i = 0; i < c; i++) for (let j = 1; j < n; j++) p.rect(L + 5 + i * 10, -j * 12 - 10, 6, 6.5, { a: .4, w: 1.1 }); door(p, -4, 8, 10); const t = p.r(); if (t < .3) p.rect(L + 4, -h - 7, 9, 7, { a: .5 }).line([[L + 4, -h - 7], [L + 8.5, -h - 11], [L + 13, -h - 7]], { a: .4 }); else if (t < .55) p.line([[2, -h], [2, -h - 12]], { w: 1.1 }).circ(5, -h - 8, 3.5, { w: 1.1, a: .4 });
  },
  shop(p) { // 日よけのある店
    const w = p.u(32, 40), L = -w / 2, h = 28; p.blank([[L, 0], [L, -h], [-L, -h], [-L, 0]]).line([[L, 0], [L, -h], [-L, -h - 1], [-L, 0]]).line([[L - 2, 0], [-L + 2, 0]]); const n = 5, a = []; for (let i = 0; i <= n; i++) { a.push([L - 3 + (w + 6) * i / n, -15 + (i % 2 ? 1.5 : 0)]); p.line([[L + w * i / n, -21], [L - 3 + (w + 6) * i / n, -14]], { w: 1.1, a: .4 }); }
    p.line([[L - 1, -21], [-L + 1, -21]]).line(a, { a: .5 }); for (let i = 0; i < n; i += 2) p.hatch([[L + w * i / n, -21], [L + w * (i + 1) / n, -21], [L - 3 + (w + 6) * (i + 1) / n, -14], [L - 3 + (w + 6) * i / n, -14]], { gap: 2.2 }); p.line([[L + 6, -25], [L + p.u(16, 26), -25]], { w: 2, a: .8 }); door(p, -L - 13, 9, 12); p.rect(L + 4, -11, w * .42, 7, { a: .4, w: 1.2 });
  },
  tree(p) { const r = p.u(11, 17), y = -p.u(20, 27), n = 11, b = Array.from({ length: n }, (_, i) => { const t = i / n * 6.283, k = r * (i % 2 ? 1.16 : .92) * p.u(.92, 1.08); return [k * Math.cos(t), y + k * Math.sin(t)]; }); p.line([[-2, 0], [-1.6, y + r]]).line([[2.4, 0], [2, y + r]]).blank(b).line(b, { close: true, a: 1.3 }); if (p.r() < .7) p.line([[-r * .5, y + 2], [r * .25, y - r * .5], [-r * .1, y + r * .3], [r * .55, y - r * .1]], { w: 1.1, o: .7 }); else p.hatch(b.filter((_, i) => i < 7), { gap: 3.6 }); },
  pine(p) { const h = p.u(36, 48), w = p.u(9, 12); p.line([[-1.5, 0], [-1.5, -8]]).line([[1.8, 0], [1.8, -8]]); const z = [[0, -h]]; for (let i = 1; i < 5; i++) z.push([w * i / 4 + 2, -h + (h - 7) * i / 4], [w * i / 4 - 2.5, -h + (h - 7) * i / 4 - 1]); z.pop(); const m = z.map(([x, y]) => [-x, y]).reverse(); p.blank([...z, ...m]).line([...z, ...m]).line([[-w * .3, -h * .45], [w * .3, -h * .55], [-w * .4, -h * .25], [w * .5, -h * .33]], { w: 1.1, o: .7 }); },
  bush(p) { const a = []; for (let i = 0; i <= 8; i++) a.push([-14 + i * 3.5, i % 2 ? -10 - p.u(0, 3) : -6]); a[0][1] = a[8][1] = 0; p.line(a, { a: 1.2 }).line([[-15, 0], [15, 0]]); for (let i = 0; i < 3; i++) p.circ(-7 + i * 7 + p.u(-1, 1), -4, 1.2, { w: 1, a: .2 }); },
  pole(p) { p.line([[-1.2, 0], [-1, -50]]).line([[1.4, 0], [1.2, -50]]).line([[-9, -44], [9, -45]], { w: 2 }).line([[-7, -39], [7, -39.5]]).rect(2, -36, 5, 9, { a: .4 }).hatch([[-1, 0], [1.4, 0], [1.4, -12], [-1, -12]], { gap: 2 }).line([[-9, -45], [-20, -40]], { w: 1, o: .8 }).line([[9, -45], [21, -41]], { w: 1, o: .8 }); },
  post(p) { p.blank([[-6, 0], [-6, -26], [6, -26], [6, 0]]).line([[-6, 0], [-6, -21], [-4, -26], [4, -26], [6, -21], [6, 0]], { a: .6 }).line([[-8, 0], [9, 0]]).line([[-3, -18], [4, -18]], { w: 2 }).hatch([[-6, 0], [-6, -14], [6, -14], [6, 0]], { gap: 2.7 }); },
  vend(p) { p.rect(-9, -30, 18, 30, { a: .6, fill: 'paper' }).line([[-9, -15], [9, -15]], { w: 1.2 }); for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) p.line([[-6 + i * 4, -26 + j * 6], [-6 + i * 4, -22.5 + j * 6]], { w: 2, a: .2 }); p.rect(-5, -7, 10, 4, { a: .3, w: 1.2 }); },
  cat(p) { const m = p.r() < .5 ? 1 : -1, q = a => a.map(([x, y]) => [x * m, y]); p.line(q([[-9, 0], [-10, -9], [-8, -16], [-4, -12], [1, -12], [4, -16], [6, -8], [11, -6], [12, 0]]), { a: .6 }).line(q([[12, -1], [19, -4], [18, -13]]), { a: .8 }).line(q([[-6, -8], [-5.5, -7]]), { w: 2, a: .1 }).line(q([[1, -8], [1.5, -7]]), { w: 2, a: .1 }); if (p.r() < .5) p.hatch(q([[5, -7], [11, -6], [12, 0], [5, 0]]), { gap: 2.6 }); },
  bike(p) { p.circ(-10, -7, 7, { a: .5 }).circ(11, -7, 7, { a: .5 }).line([[-10, -7], [-3, -17], [7, -17], [0, -7], [-10, -7]], { a: .4 }).line([[-3, -17], [0, -7]], { a: .3 }).line([[11, -7], [6, -21], [10, -23]], { a: .4 }).line([[-7, -19], [0, -19]], { w: 2.2, a: .3 }); },
  wash(p) { p.line([[-17, 0], [-16, -24]]).line([[17, 0], [16, -25]]).line([[-18, -23], [0, -21], [18, -24]], { a: .6 }); let x = -12; for (let i = 0; i < 3; i++) { const w = p.u(5, 8), h = p.u(8, 13); p.rect(x, -21.5, w, h, { a: .8, w: 1.2 }); if (i === 1) p.hatch([[x, -21], [x + w, -21], [x + w, -21 + h], [x, -21 + h]], { gap: 2.4, ang: 0 }); x += w + 1.5; } },
  bench(p) { p.line([[-13, -9], [13, -9.5]], { twice: true }).line([[-12, -15], [12, -15.5]]).line([[-10, 0], [-10, -9]]).line([[10, 0], [10, -9]]).line([[-10, -9], [-11, -17]]).line([[10, -9], [11, -17]]); },
  swing(p) { p.line([[-16, 0], [-10, -29], [-5, 0]]).line([[16, 0], [11, -30], [5, 0]]).line([[-11, -29], [12, -30]], { w: 2 }).line([[-4, -29], [-6, -8]], { w: 1.1 }).line([[2, -29], [0, -8]], { w: 1.1 }).line([[-7, -8], [1, -8]], { w: 2.2, a: .3 }); },
  sign(p) { p.line([[0, 0], [0, -22]], { twice: true }).rect(-8, -35, 17, 13, { a: .7, fill: 'paper' }); if (p.r() < .5) p.line([[-4, -28], [5, -28]], { w: 1.8, a: .3 }).line([[2, -31], [5, -28], [2, -25]], { w: 1.8, a: .3 }); else p.line([[-5, -31], [5, -31]], { w: 1.1, a: .4 }).line([[-5, -27], [3, -27]], { w: 1.1, a: .4 }); },
  dog(p) { const m = p.r() < .5 ? 1 : -1, q = a => a.map(([x, y]) => [x * m, y]); p.line(q([[-11, 0], [-11, -9], [4, -10], [5, -17], [9, -18], [15, -14], [14, -11], [9, -10], [9, 0]]), { a: .6 }).line(q([[-6, 0], [-6, -4], [4, -4], [5, 0]]), { a: .4 }).line(q([[-11, -9], [-16, -14]])).line(q([[6, -17], [4, -12]]), { w: 2 }).line(q([[10, -15], [10.4, -14.4]]), { w: 2, a: .1 }); },
};
const TOWN = [['house', 34], ['two', 15], ['flat', 14], ['shop', 7], ['tree', 9], ['bush', 4], ['pole', 5], ['vend', 2], ['bike', 2], ['cat', 1.6], ['dog', 1], ['wash', 2], ['sign', 2], ['pine', 1.6], ['post', .8]], PARK = [['tree', 60], ['pine', 12], ['bush', 14], ['bench', 7], ['swing', 4], ['cat', 2]];
export function thing(seed, park) { const p = new Pen(seed), l = park ? PARK : TOWN; let t = p.r() * l.reduce((s, x) => s + x[1], 0); const k = l.find(x => (t -= x[1]) < 0)[0]; THING[k](p); return p; }

/* ---- 行き先の種類ごとの絵 ---- */
export const PLACE = {
  shrine(p) { p.line([[-23, -39], [0, -36], [23, -40]], { w: 2.8, twice: true }).line([[-17, -28], [17, -28.5]], { w: 1.9 }).line([[-13, 0], [-12, -37]], { w: 2.4, twice: true }).line([[13, 0], [12, -38]], { w: 2.4, twice: true }).line([[0, -36], [0, -28]], { w: 1.8 }).line([[-22, 0], [-16, 0]]).line([[16, 0], [23, 0]]); },
  temple(p) { p.line([[-32, -23], [-20, -31], [-9, -44], [9, -44], [20, -31], [32, -23]], { a: 1.2, twice: true }).line([[-32, -23], [32, -23]]).hatch([[-26, -24], [-10, -42], [10, -42], [26, -24]], { gap: 3.4, ang: 1.4 }).line([[-20, 0], [-20, -23]]).line([[20, 0], [20, -23]]).line([[-7, 0], [-7, -23]]).line([[7, 0], [7, -23]]).rect(-25, 0, 50, 5, { a: .6 }).line([[-5, -44], [0, -51], [5, -44]]); },
  jizo(p) { p.line([[-22, -36], [0, -48], [22, -36]], { twice: true }).line([[-18, -36], [18, -36]]).line([[-15, 0], [-15, -36]]).line([[15, 0], [15, -36]]).circ(0, -24, 6.5, { a: .5 }).line([[-6, 0], [-8, -14], [-5, -18], [5, -18], [8, -14], [6, 0]], { a: .5 }).hatch([[-7, -17], [7, -17], [5, -9], [-5, -9]], { gap: 2, c: 'red', o: 1, w: 1.5 }).line([[-3, -24], [-1, -24]], { a: .2 }).line([[2, -24], [4, -24]], { a: .2 }).line([[-22, 0], [22, 0]]); },
  park(p) { p.line([[-30, 0], [-22, -26], [-15, 0]]).line([[-22, -26], [-6, -26], [12, -4], [20, -2]], { twice: true }).line([[-6, -26], [-6, 0]]).line([[-19, -9], [-26, -9]]).line([[-18, -17], [-24, -17]]).line([[26, 0], [26, -16]]).circ(26, -26, 11, { a: 1.4 }).line([[-32, 0], [36, 0]]); },
  view(p) { p.line([[-32, 0], [-12, -22], [0, -14], [14, -34], [34, 0]], { a: 1.4 }).line([[-34, 0], [36, 0]]).circ(-14, -40, 7).line([[14, -34], [14, -50]]).line([[14, -50], [26, -46], [14, -42]], { c: 'red', w: 2 }).hatch([[14, -34], [34, 0], [18, 0]], { gap: 4 }); },
  bath(p) { p.line([[-26, 0], [-26, -20]]).line([[24, -20], [24, 0]]).line([[-32, -19], [-14, -31], [-1, -38], [12, -31], [30, -19]], { twice: true }).line([[-32, -19], [30, -19]]).hatch([[-26, -20], [-1, -36], [24, -20]], { gap: 3.4 }).line([[28, -14], [29, -78]]).line([[36, 0], [36, -78]]).line([[27, -78], [38, -78]]).hatch([[29, -66], [36, -66], [36, -78], [29, -78]], { gap: 2.6 }).circ(41, -88, 5).circ(51, -96, 7).circ(64, -101, 5).rect(-10, -14, 20, 14, { a: .5 }).line([[-10, -8], [10, -8]]).line([[-4, -8], [-4, -3]]).line([[3, -8], [3, -3]]).line([[-30, 0], [40, 0]]); },
  art(p) { p.rect(-15, -9, 30, 9, { a: .6 }).line([[-9, -9], [-12, -26], [-2, -44], [8, -34], [2, -26], [12, -20], [9, -9]], { a: 1.4, twice: true }).circ(0, -31, 3.6, { a: .4 }).line([[-24, 0], [24, 0]]); },
  monument(p) { p.line([[-10, -7], [-11, -44], [-4, -49], [6, -48], [11, -43], [10, -7]], { twice: true }).rect(-16, -7, 32, 7, { a: .6 }); for (let i = 0; i < 4; i++) p.line([[-1 + p.u(-2, 0), -39 + i * 7], [3, -36 + i * 7], [-3, -34 + i * 7]], { w: 1.6, a: .6 }); p.line([[-24, 0], [24, 0]]); },
  museum(p) { p.line([[-30, -27], [0, -43], [30, -27]], { twice: true }).line([[-30, -27], [30, -27]]).line([[-27, -5], [27, -5]]).line([[-31, 0], [31, 0]]); for (const x of [-22, -8, 8, 22]) p.line([[x - 2.5, -5], [x - 2.5, -26]]).line([[x + 2.5, -5], [x + 2.5, -26]]); p.circ(0, -33, 3, { a: .3 }); },
  library(p) { let x = -26; for (let i = 0; i < 6; i++) { const w = p.u(6, 10), h = p.u(26, 40); p.rect(x, -h, w, h, { a: .6 }); if (i % 2) p.hatch([[x, 0], [x, -h], [x + w, -h], [x + w, 0]], { gap: 3 }); else p.line([[x + 2, -h + 6], [x + w - 2, -h + 6]], { a: .3 }); x += w + .8; } p.line([[-30, 0], [30, 0]]); },
  bakery(p) { p.line([[-26, 0], [-30, -10], [-26, -22], [-12, -31], [6, -32], [22, -25], [29, -11], [25, 0]], { close: true, a: 1, twice: true }); for (let i = 0; i < 3; i++) p.line([[-15 + i * 13, -24], [-8 + i * 13, -11]], { w: 2 }); p.line([[-4, -40], [-7, -46], [-3, -51]], { o: .7 }).line([[8, -40], [5, -46], [9, -52]], { o: .7 }); },
  sweets(p) { p.line([[0, 0], [2, -46]], { twice: true }); for (const y of [-14, -27, -40]) p.blank([[-9, y - 7], [10, y - 7], [10, y + 7], [-9, y + 7]]).circ(1, y, 8.4, { a: .7 }); p.hatch([[-6, -33], [8, -33], [8, -20], [-6, -20]], { gap: 2.8 }); },
  books(p) { p.line([[0, -6], [-14, -11], [-30, -7], [-30, -34], [-14, -38], [0, -32]], { a: .8 }).line([[0, -6], [14, -11], [30, -7], [30, -34], [14, -38], [0, -32]], { a: .8 }).line([[0, -6], [0, -32]], { twice: true }); for (let i = 0; i < 4; i++) p.line([[-25, -30 + i * 5], [-6, -29 + i * 5]], { w: 1.1 }).line([[6, -29 + i * 5], [25, -30 + i * 5]], { w: 1.1 }); },
};
Object.assign(PLACE, {
  market(p) { const a = []; for (let i = 0; i <= 6; i++) { a.push([-29 + i * 9.7, -25 + (i % 2 ? 2 : 0)]); p.line([[-24 + i * 8, -40], [-29 + i * 9.7, -25]], { w: 1.4, a: .4 }); } p.line([[-24, -40], [24, -40]], { twice: true }).line(a, { a: .5 }); for (let i = 0; i < 6; i += 2) p.hatch([[-24 + i * 8, -40], [-16 + i * 8, -40], [-19.3 + i * 9.7, -25], [-29 + i * 9.7, -25]], { gap: 2.4, c: 'red', o: 1, w: 1.5 }); p.line([[-24, 0], [-24, -25]]).line([[24, 0], [24, -25]]).rect(-24, -12, 48, 12, { a: .6 }).line([[-15, -12], [-16, -18], [-8, -18], [-9, -12]], { a: .4 }).circ(2, -15.5, 3, { a: .3 }).circ(9, -15.5, 3, { a: .3 }).line([[-14, -21], [-10, -24]], { o: .7 }).line([[-30, 0], [31, 0]]); },
  light(p) { p.line([[-3, 0], [-3, -8]]).line([[3, 0], [3, -8]]).line([[0, -52], [9, -37], [5, -37], [15, -23], [9, -23], [20, -8], [-20, -8], [-9, -23], [-15, -23], [-5, -37], [-9, -37]], { close: true, a: .8 }); for (const [x, y] of [[0, -43], [-4, -30], [5, -29], [-9, -14], [1, -16], [11, -13]]) p.circ(x, y, 1.6, { c: 'red', w: 2.4, a: .2 }); for (const t of [-2.6, -1.9, -1.24, -.5]) p.line([[7 * Math.cos(t), -53 + 5 * Math.sin(t)], [12 * Math.cos(t), -53 + 10 * Math.sin(t)]], { c: 'red', w: 1.8, a: .2 }); p.line([[-28, 0], [28, 0]]); },
});
export const placeArt = (k, seed) => { const p = new Pen('pl' + seed); (Object.hasOwn(PLACE, k) ? PLACE[k] : PLACE.monument)(p); return p; };
export const placeSvg = (k, seed, cls) => wrap(placeArt(k, seed).svg(), k === 'bath' ? '-36 -110 108 118' : k === 'light' ? '-38 -66 76 74' : '-38 -58 76 66', cls);

/* ---- お題の落書き（100×100） ---- */
const D = {
  post(p) { p.line([[32, 84], [32, 40], [38, 24], [62, 24], [68, 40], [68, 84]], { w: 3, twice: true, close: true }).line([[24, 86], [77, 85]], { w: 3 }).line([[40, 44], [60, 44]], { w: 5, a: .5 }).hatch([[32, 84], [32, 56], [68, 56], [68, 84]], { gap: 5, w: 2 }); },
  cat(p) { p.line([[24, 82], [20, 52], [25, 22], [40, 34], [58, 34], [73, 21], [79, 52], [74, 82]], { w: 3, twice: true, close: true }).circ(39, 52, 2, { w: 4, a: .2 }).circ(60, 52, 2, { w: 4, a: .2 }).line([[46, 63], [50, 66], [54, 63]], { w: 2.6, a: .4 }).line([[14, 58], [30, 61]], { w: 2 }).line([[14, 68], [30, 67]], { w: 2 }).line([[70, 61], [87, 58]], { w: 2 }).line([[70, 67], [87, 69]], { w: 2 }); },
  corner(p) { p.line([[24, 88], [24, 46], [72, 44]], { w: 2.6 }).line([[48, 88], [48, 68], [72, 67]], { w: 2.6 }).line([[36, 84], [36, 57], [80, 55]], { w: 4, c: 'red', a: .8 }).line([[70, 46], [84, 55], [71, 65]], { w: 4, c: 'red', a: .6 }).line([[10, 34], [24, 20], [40, 34]], { w: 2.4 }).line([[14, 34], [36, 34]], { w: 2.4 }); },
  old(p) { p.line([[14, 50], [50, 20], [87, 49]], { w: 3, twice: true }).line([[23, 46], [23, 84], [78, 84], [77, 46]], { w: 2.8 }).hatch([[24, 47], [50, 24], [76, 47]], { gap: 5, w: 1.8 }).rect(44, 62, 14, 22, { w: 2.4 }).line([[62, 30], [68, 40], [63, 45], [70, 54]], { w: 2 }).line([[28, 58], [38, 58]], { w: 2.2 }).line([[28, 64], [37, 64]], { w: 2.2 }); },
  bread(p) { p.line([[17, 74], [13, 56], [22, 38], [44, 28], [68, 32], [85, 48], [84, 72]], { w: 3, twice: true, close: true }); for (let i = 0; i < 3; i++) p.line([[32 + i * 17, 42], [42 + i * 17, 62]], { w: 3.4 }); },
  round(p) { p.circ(50, 52, 33, { w: 3, twice: true }).circ(50, 52, 21, { w: 2.2 }); for (let i = 0; i < 6; i++) { const t = i * 1.047 + .3; p.line([[50 + 7 * Math.cos(t), 52 + 7 * Math.sin(t)], [50 + 19 * Math.cos(t), 52 + 19 * Math.sin(t)]], { w: 2.4, a: .6 }); } },
  up(p) { p.line([[24, 90], [26, 14]], { w: 3 }).line([[33, 90], [32, 14]], { w: 3 }).line([[10, 26], [50, 24]], { w: 3.4 }).line([[12, 38], [48, 37]], { w: 2.6 }).line([[48, 25], [68, 33], [96, 26]], { w: 2 }).line([[47, 37], [68, 46], [96, 40]], { w: 2 }).line([[66, 86], [67, 60]], { w: 4, c: 'red' }).line([[56, 70], [67, 57], [79, 69]], { w: 4, c: 'red', a: .6 }); },
  eye(p) { p.line([[10, 54], [28, 34], [50, 27], [73, 34], [91, 53], [72, 71], [50, 77], [27, 71]], { w: 3, twice: true, close: true }).circ(50, 52, 15, { w: 2.8 }).circ(51, 52, 6, { w: 3 }).hatch([[45, 46], [57, 46], [57, 58], [45, 58]], { gap: 2.4, w: 2.4, o: 1 }).line([[27, 25], [22, 16]], { w: 2.4 }).line([[50, 19], [50, 9]], { w: 2.4 }).line([[74, 25], [80, 16]], { w: 2.4 }); },
  ear(p) { p.line([[30, 46], [31, 28], [46, 16], [62, 22], [68, 39], [60, 54], [52, 64], [49, 79], [39, 86], [31, 77]], { w: 3, twice: true }).line([[41, 46], [43, 33], [54, 32], [56, 43], [47, 52]], { w: 2.6 }).line([[78, 32], [83, 43], [78, 55]], { w: 2.4 }).line([[87, 25], [94, 43], [87, 63]], { w: 2.4 }); },
  tree(p) { const b = Array.from({ length: 13 }, (_, i) => { const t = i / 13 * 6.283, k = i % 2 ? 32 : 26; return [50 + k * Math.cos(t), 40 + k * Math.sin(t)]; }); p.line([[45, 92], [46, 68]], { w: 3 }).line([[56, 92], [55, 68]], { w: 3 }).line(b, { w: 3, close: true, a: 1.6 }).line([[36, 44], [52, 26], [44, 48], [62, 36], [54, 54]], { w: 2.2, o: .8 }).line([[32, 92], [70, 92]], { w: 2.4 }); },
  foot(p) { for (const [x, y, r] of [[32, 58, -.12], [66, 34, .1]]) { p.line([[x - 9, y - 16], [x, y - 24], [x + 10, y - 15], [x + 7, y + 4], [x - 7, y + 4]], { w: 2.8, close: true, twice: true }).line([[x - 7, y + 10], [x + 7, y + 10], [x + 5, y + 21], [x - 5, y + 21]], { w: 2.8, close: true }); void r; } },
};
export const ICONS = Object.keys(D);
function hanamaru() { // 花丸
  const p = new Pen('hana'), s = []; for (let i = 0; i <= 30; i++) { const t = i / 30 * 11.5, r = 3 + t * 1.25; s.push([76 + r * Math.cos(t), 74 + r * Math.sin(t)]); } const q = []; for (let i = 0; i <= 48; i++) { const t = i / 48 * 6.7 - .6, r = 20 + 5 * Math.abs(Math.sin(t * 4)); q.push([76 + r * Math.cos(t), 74 + r * Math.sin(t)]); }
  return p.line(s, { w: 3.4, a: .5, c: 'red' }).line(q, { w: 3.4, a: .5, c: 'red' }).s.map(x => `<path class="hana" pathLength="1" d="${x.d}" stroke="var(--red)" stroke-width="3.6"/>`).join('');
}
const memo = new Map();
export function sign(k, done, now, seed = '') { const id = k + seed; if (!memo.has(id)) { const p = new Pen(id); (Object.hasOwn(D, k) ? D[k] : D.eye)(p); memo.set(id, p.svg()); } return wrap(memo.get(id) + (done ? hanamaru() : ''), '0 0 100 100', `sign${now ? ' now' : ''}`); }

/* ---- 迷子札をさげた子。三枚の絵を入れかえて、線を生きているように見せる ---- */
function body(seed, pose) {
  const p = new Pen(seed), k = { w: 2, a: .7 };
  p.blank([[-13, -58], [-9, -69], [1, -72], [12, -68], [15, -58], [10, -47], [15, -18], [-13, -18], [-7, -46]]).circ(1, -58, 14, { ry: 13, ...k }).line([[-13, -62], [-6, -72], [6, -73], [15, -63]], { w: 2.4, twice: true }).line([[-14, -62], [0, -65], [21, -61]], { w: 2.2, a: .7 }).hatch([[-12, -63], [-5, -71], [6, -72], [14, -63]], { gap: 2.6, w: 1.4, o: .95 });
  p.line([[3, -57], [3.4, -55]], { w: 2.6, a: .1 }).line([[10, -57], [10.4, -55]], { w: 2.6, a: .1 }).line([[5, -51], [9, -51]], { w: 1.4, a: .5 }).line([[-7, -45], [-13, -18], [15, -18], [9, -45]], k);
  const [a, b, arm] = { stand: [[-7, -3], [9, -3], -17], a: [[-11, -3], [14, -5], -18], b: [[-4, -5], [5, -2], -14], c: [[-13, -6], [11, -3], -11] }[pose]; p.line([[-5, -18], a, [a[0] + 6, a[1] + 1.4]], k).line([[7, -18], b, [b[0] + 6, b[1] + 1]], k).line([[-8, -40], [arm, -28]], k); return p.svg();
}
function tag(seed) { const p = new Pen(seed), q = [[25, -8], [29, -9], [47, -8], [47, 8], [29, 9], [25, 8]]; return p.line([[0, 0], [12, 2.6], [25, 0]], { w: 1.6, a: .8 }).line(q, { w: 2.2, a: .5, c: 'red', fill: 'red', close: true }).line([[33, -2], [42, -2]], { w: 1.5, a: .4, c: 'paper' }).line([[33, 3], [39, 3]], { w: 1.5, a: .4, c: 'paper' }).svg(); }
const T = s => `<g class="tag"><g class="flap">${tag(s)}</g></g>`;
export const kid = (() => { const st = ['1', '2', '3'].map(s => `<g>${body('k' + s, 'stand')}${T('t' + s)}</g>`).join(''), wk = ['a', 'b', 'c', 'b'].map((q, i) => `<g>${body('w' + i, q)}${T('u' + i)}</g>`).join(''); return `<svg class="ink kid" viewBox="-60 -100 120 104" aria-hidden="true"><g class="st">${st}</g><g class="wk">${wk}</g></svg>`; })();

/* ---- 小さい印 ---- */
const I = (id, f) => { const p = new Pen(id); f(p); return wrap(p.svg(), '0 0 24 24', 'i'); }, L = { w: 2.3, a: .45 };
export const icon = {
  plus: I('p', p => p.line([[12, 4], [12, 20]], L).line([[4, 12], [20, 12]], L)), minus: I('m', p => p.line([[4, 12], [20, 12]], L)), up: I('u', p => p.line([[12, 20], [12, 5]], L).line([[5, 11], [12, 4], [19, 11]], L)),
  back: I('b', p => p.line([[20, 12], [4, 12]], L).line([[11, 5], [4, 12], [11, 19]], L)), close: I('x', p => p.line([[5, 5], [19, 19]], L).line([[19, 5], [5, 19]], L)), cam: I('c', p => p.line([[3, 8], [7, 8], [9, 4], [15, 4], [17, 8], [21, 8], [21, 20], [3, 20]], { ...L, close: true }).circ(12, 13.5, 3.8, L)),
  pause: I('q', p => p.line([[8, 4], [8, 20]], { w: 3.4, a: .4 }).line([[16, 4], [16, 20]], { w: 3.4, a: .4 })), play: I('y', p => p.line([[7, 4], [20, 12], [7, 20]], { ...L, close: true })), north: I('n', p => p.line([[12, 3], [18, 20], [12, 16], [6, 20]], { ...L, close: true })),
};
