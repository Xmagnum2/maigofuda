// 歩く時間を決める道。札の子を道の上で動かす。
import { $ } from './util.js';
import { Pen, THING, PLACE, kid } from './pen.js';
const C = [[66, 560], [150, 575], [330, 560], [326, 480], [322, 400], [80, 440], [70, 350], [60, 260], [320, 310], [322, 210], [324, 120], [150, 150], [112, 40]], R = [];
for (let i = 0; i < 12; i += 3) for (let k = 0; k < 60; k++) { const t = k / 60, u = 1 - t, [a, b, c, d] = C.slice(i, i + 4); R.push([0, 1].map(j => u ** 3 * a[j] + 3 * u * u * t * b[j] + 3 * u * t * t * c[j] + t ** 3 * d[j])); }
const len = [0]; for (let i = 1; i < R.length; i++) len.push(len[i - 1] + Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1])); const ALL = len.at(-1);
const at = f => { const d = f * ALL; let i = 1; while (i < R.length - 1 && len[i] < d) i++; const t = (d - len[i - 1]) / (len[i] - len[i - 1]); return [R[i - 1][0] + (R[i][0] - R[i - 1][0]) * t, R[i - 1][1] + (R[i][1] - R[i - 1][1]) * t, i]; };
const off = (p, o) => p.map(([x, y], i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x - (b[1] - a[1]) / L * o, y + (b[0] - a[0]) / L * o]; });
const f = m => .1 + (m - 15) / 75 * .84; // 15分〜90分を、道の上の位置に
// 道や絵にかぶらない場所をさがす
const DECO = [['house', 40, 542, 1.05], ['tree', 178, 534], ['bush', 208, 534], ['post', 256, 524], ['cat', 196, 386], ['shrine', 256, 398, .75], ['tree', 288, 398, .8], ['bath', 126, 262, .82], ['pine', 34, 232], ['two', 206, 250, .9], ['tree', 252, 248, .9], ['tree', 362, 122, .9], ['house', 212, 44, .95], ['pole', 268, 58, .9], ['bench', 354, 566, .8], ['wash', 30, 128, .9], ['flat', 366, 330, .8], ['bush', 366, 420, .9], ['sign', 24, 420, .9], ['house', 34, 330, .8]];
function room(x, y, w, h, kidToo) {
  let best = 1e9, at = [x, y]; for (let a = 0; a < 36; a++) for (let r = 24; r < 190; r += 9) { const cx = x + r * Math.cos(a / 18 * Math.PI), cy = y + r * Math.sin(a / 18 * Math.PI), l = cx - w / 2, t = cy - h / 2; if (l < 6 || l + w > 384 || t < 4 || t + h > 592) continue; const hit = (px, py, m) => px > l - m && px < l + w + m && py > t - m && py < t + h + m; let s = r; for (let i = 0; i < R.length; i += 2) if (hit(R[i][0], R[i][1], 13)) s += 60; for (const [k, dx, dy, z = 1] of DECO) if (hit(dx, dy - 16 * z, 14)) s += k === 'bath' ? 200 : 34; if (kidToo && l < x + 46 && l + w > x - 24 && t < y + 8 && t + h > y - 82) s += 900; if (s < best) { best = s; at = [cx, cy]; } } return at;
}
const spots = new Map(), spot = m => { if (!spots.has(m)) { const [x, y] = at(f(m)); spots.set(m, room(x, y, 158, 56, true)); } return spots.get(m); };
let still;
function scene() {
  if (still) return still; const p = new Pen('road'), L = R.filter((_, i) => i % 4 === 0), z = [], l = off(R, 8), r = off(R, -8); p.line(off(L, 11), { w: 1.7, a: .9 }).line(off(L, -11), { w: 1.7, a: .9 }); for (let i = 0; i < R.length; i += 2) z.push((i / 2 % 2 ? l : r)[i]);
  const q = new Pen('zig'); q.line(z, { w: 1.6, a: .5 }); const put = (k, x, y, s = 1, seed = k + x) => { const t = new Pen(seed); (THING[k] ?? PLACE[k])(t); return `<g transform="translate(${x} ${y}) scale(${s})">${t.svg()}</g>`; };
  const deco = DECO.map(a => put(...a)).join('');
  const nums = [15, 30, 60, 90].map(m => { const [x, y] = at(f(m)), d = room(x, y, 24, 20); return `<text x="${d[0]}" y="${d[1] + 7}" class="num">${m}</text>`; }).join('');
  return still = `${deco}${p.svg()}<g class="zig">${q.s.map(s => `<path pathLength="1000" d="${s.d}" stroke-width="1.6"/>`).join('')}</g>${nums}<text x="40" y="566" class="uchi">うち</text>`;
}
export const dial = min => `<div class="dial"><input type="range" id="min" class="vh" min="15" max="90" step="5" value="${min}" aria-labelledby="q"><svg class="ink road" viewBox="0 0 390 596" aria-hidden="true">${scene()}<g class="who">${kid.replace('<svg ', '<svg x="-66" y="-98" width="132" height="114" ')}</g><g class="say"><text class="n"></text><text class="u">分くらい</text></g></svg></div>`;
export function bindDial(root, change) {
  const r = $('#min', root), svg = $('.road', root), who = $('.who', root), say = $('.say', root), zig = $('.zig path', root); let vx = 0, tm, last = +r.value;
  const show = () => { const m = +r.value, [x, y] = at(f(m)); who.setAttribute('transform', `translate(${x} ${y + 6})`); const s = spot(m); say.setAttribute('transform', `translate(${s[0] - 76} ${s[1] + 20})`); $('.n', say).textContent = m; $('.u', say).setAttribute('x', 68); for (const t of root.querySelectorAll('.num')) t.style.opacity = Math.abs(+t.getAttribute('x') - s[0]) < 96 && Math.abs(+t.getAttribute('y') - 7 - s[1]) < 42 ? 0 : 1; zig.style.strokeDasharray = `${(f(m) - .012) * 1000} 2000`; r.setAttribute('aria-valuetext', `${m}分`); };
  const set = m => { m = Math.max(15, Math.min(90, Math.round(m / 5) * 5)); if (m === +r.value) return; vx = Math.sign(m - last); last = m; r.value = m; show(); walk(); change(m); }, walk = () => { svg.classList.add('go-on'); svg.style.setProperty('--tag', `${vx > 0 ? 190 : -10}deg`); clearTimeout(tm); tm = setTimeout(() => { svg.classList.remove('go-on'); svg.style.setProperty('--tag', '-24deg'); }, 260); };
  svg.style.setProperty('--tag', '-24deg'); r.oninput = () => { const m = +r.value; vx = Math.sign(m - last); last = m; show(); walk(); change(m); };
  let cur = null; const point = e => { const b = svg.getScreenCTM().inverse(), q = new DOMPoint(e.clientX, e.clientY).matrixTransform(b), now = f(+r.value); let best = 1e9, v = 0; for (let i = 0; i < R.length; i++) { const t = len[i] / ALL, d = Math.hypot(R[i][0] - q.x, R[i][1] - 22 - q.y) + (cur === null ? 0 : Math.abs(t - now) * 190); if (d < best) { best = d; v = t; } } return best < 70 || cur !== null ? 15 + (v - .1) / .84 * 75 : null; };
  svg.onpointerdown = e => { const m = point(e); if (m === null) return; svg.setPointerCapture(e.pointerId); cur = e.pointerId; set(m); e.preventDefault(); }; svg.onpointermove = e => { if (cur === e.pointerId) set(point(e)); }; svg.onpointerup = svg.onpointercancel = () => { cur = null; }; show();
}
