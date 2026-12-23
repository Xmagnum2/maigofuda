// ボタンや見出しのまわりの線も、ペンで描く。大きさが変わったら描き直す。
import { Pen } from './pen.js';
const RULES = [['.go:not(.line)', 'fill'], ['.go.line,.tab.sq,.ans button,.today,.base', 'box'], ['.peek', 'peek'], ['.plate', 'tag'], ['.chaku', 'stamp'], ['h1:not(.vh),#top b', 'under'], ['[aria-pressed]:not(.sq):not([data-a=snd])', 'ring']];
const NS = 'http://www.w3.org/2000/svg', all = RULES.map(r => r[0]).join();
function shape(p, k, w, h, el) {
  const q = [[2, 3], [w - 2, 1.5], [w - 1.5, h - 2], [3, h - 1.5]];
  if (k === 'box') return p.line(q, { close: true, w: 2, twice: true });
  if (k === 'under') return p.line([[0, h - 3], [w * .35, h - 1.5], [w * .75, h - 3.5]], { w: 2, twice: true });
  if (k === 'ring') return el.getAttribute('aria-pressed') === 'true' ? p.circ(w / 2, h / 2, w / 2 - 1, { ry: h / 2 - 4, from: -2.1, to: 5, w: 2.3, a: 1.6 }) : p;
  if (k === 'stamp') return p.circ(w / 2, h / 2, w / 2 - 3, { w: 3.4, twice: true, c: 'red', a: 1.2 });
  if (k === 'peek' && el.classList.contains('open')) return p.line(q, { close: true, w: 2, twice: true });
  if (k === 'tag') { const c = Math.min(34, w * .2), t = [[c, 3], [w - c, 3], [w - 3, c + 2], [w - 4, h - 3], [4, h - 3], [3, c + 2]]; p.blank(t).line(t, { close: true, w: 2.4, twice: true }).circ(w / 2, c * .72, Math.max(4, c * .16), { w: 2.2, a: .5 }).line([[w / 2, c * .7], [w / 2 - w * .07, -c * .55], [w / 2 + w * .02, -c * 1.3]], { w: 3, c: 'red' }).line([[w / 2 + 1, c * .7], [w / 2 + w * .06, -c * .5], [w / 2 + w * .05, -c * 1.3]], { w: 3, c: 'red' }); if (el.classList.contains('back')) p.hatch([[c, c * 1.5], [w - c * .7, c * 1.5], [w - c * .7, h - c * .7], [c * .7, h - c * .7]], { gap: 7, w: 1.8, o: .8, a: 1.6 }); return p; }
  // 塗りつぶしたボタン。文字のまわりだけ紙を残す
  p.hatch(q, { gap: 2.7, ang: -.16, w: 2.7, o: 1, a: .9 }).line(q, { close: true, w: 2.2, twice: true });
  const r = document.createRange(); r.selectNodeContents(el); const s = el.querySelector(':scope>.sk'); if (s) r.setStartAfter(s); const n = el.querySelector(':scope>input'); if (n) r.setEndBefore(n); const b = r.getBoundingClientRect(), e = el.getBoundingClientRect(), x = b.left - e.left - 11, y = b.top - e.top - 1; if (b.width) p.blank([[x, y + 1.5], [x + b.width + 21, y - 1], [x + b.width + 22, y + b.height + 1], [x - 1.5, y + b.height + 2.5]]); return p;
}
let n = 0; const ids = new WeakMap(), ro = new ResizeObserver(es => es.forEach(e => put(e.target)));
function put(el) {
  const rule = RULES.find(([s]) => el.matches(s)); if (!rule || !el.offsetWidth) return; const w = el.offsetWidth, h = el.offsetHeight, key = [w, h, rule[1], el.getAttribute('aria-pressed'), el.className, el.textContent].join('|'); let s = el.querySelector(':scope>.sk'); if (s?.dataset.k === key) return;
  if (!ids.has(el)) { ids.set(el, ++n); ro.observe(el); } if (!s) { s = document.createElementNS(NS, 'svg'); s.setAttribute('class', 'ink sk'); s.setAttribute('aria-hidden', 'true'); el.prepend(s); }
  s.dataset.k = key; s.setAttribute('viewBox', `0 0 ${w} ${h}`); s.innerHTML = shape(new Pen(`${el.dataset.a ?? el.className}${w}${h}`), rule[1], w, h, el).svg();
}
let raf = 0; const go = () => { raf ||= requestAnimationFrame(() => { raf = 0; document.querySelectorAll(all).forEach(put); }); };
new MutationObserver(go).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'class', 'hidden', 'open'] }); document.fonts?.ready.then(() => { document.querySelectorAll('.sk').forEach(s => delete s.dataset.k); go(); }); go();
