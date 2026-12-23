// 共有用の一枚絵（1080×1350）。出発点と到着点のまわりは描かない。
import { projector, trimPrivate, pathLength, km, dist } from './util.js';
import { paint, palette, letters } from './mapview.js';
import { KIND } from './places.js';
import { photoURL } from './store.js';
import { Pen } from './pen.js';
const F = s => `600 ${s}px "Klee One","Yu Kyokasho",serif`;
export async function thumb(c, pts, town, el, opt = {}) {
  if (opt.marks?.some(m => m.name)) await letters(opt.marks);
  const d = Math.min(2, devicePixelRatio || 1), W = c.width = (opt.w ?? c.clientWidth ?? 300) * d, H = c.height = (opt.h ?? c.clientHeight ?? 300) * d;
  draw(c.getContext('2d'), W, H, pts, town, palette(el), d, opt);
}
function draw(g, W, H, src, town, col, d, { pad = .16, top = 0, marks } = {}) {
  const many = Array.isArray(src[0]) ? src : [src], pts = many.flat();
  if (!pts.length) { g.fillStyle = col.paper; g.fillRect(0, 0, W, H); return; }
  if (marks?.length) top += Math.min(52 * d, H * .16);
  const P = projector(pts[0]), q = pts.map(P.to), xs = q.map(p => p.x), ys = q.map(p => p.y), a = Math.min(...xs), b = Math.max(...xs), e = Math.min(...ys), f = Math.max(...ys);
  const S = Math.min(W * (1 - 2 * pad) / Math.max(120, b - a), (H - top) * (1 - 2 * pad) / Math.max(120, f - e), 1.1 * d);
  paint(g, W, H, { proj: P, cx: (a + b) / 2, cy: (e + f) / 2, ay: (top + (H - top) / 2) / H, scale: S, town, trails: many.map(pts => ({ pts })), marks, dpr: d }, col);
}
export async function sharePicture(w, town, { trim, name, credit }) {
  await document.fonts.load(F(60), w.dest.name + 'まいごふだ').catch(() => {});
  const c = document.createElement('canvas'), W = c.width = 1080, H = c.height = 1350, g = c.getContext('2d'), col = { paper: '#fff', ink: '#23379a', red: '#d8402b', faint: '#c3cae6' }; // いつも昼の色で描く
  const imgs = []; for (const id of w.odai.flatMap(o => o.photos).slice(0, 3)) { const im = new Image(); im.src = await photoURL(id); try { await im.decode(); imgs.push(im); } catch { /* 読めない写真は飛ばす */ } }
  const mh = imgs.length ? 900 : 1200, pts = trimPrivate(w.pts, trim), map = document.createElement('canvas'); map.width = W; map.height = mh;
  const goal = name && w.reached && pts.some(p => dist(p, w.dest) < 80) ? [{ ...w.dest, big: true, name: '' }] : [];
  draw(map.getContext('2d'), W, mh, pts, town, col, 2.1, { pad: .1, top: 200, marks: goal });
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(map, 0, 0); g.lineCap = g.lineJoin = 'round';
  const ink = (p, x = 0, y = 0) => { g.save(); g.translate(x, y); for (const s of p.paths()) { g.globalAlpha = s.o; if (s.fill) { g.fillStyle = col[s.fill]; g.fill(s.p); } if (s.w) { g.lineWidth = s.w; g.strokeStyle = col[s.c ?? 'ink']; g.stroke(s.p); } } g.restore(); };
  g.fillStyle = col.ink; if (!pts.length) { g.font = F(38); g.textAlign = 'center'; g.fillText('道は、ひみつ', W / 2, 230 + (mh - 230) / 2); }
  g.textAlign = 'left'; const t = name ? w.dest.name : KIND[w.dest.kind] ?? '行き先'; let fs = 118; for (; fs > 40; fs -= 4) { g.font = F(fs); if (g.measureText(t).width < W - 130) break; } const tw = g.measureText(t).width;
  g.fillStyle = '#fff'; g.fillRect(40, 40, tw + 60, 175); g.fillStyle = col.ink; g.fillText(t, 64, 150); ink(new Pen('t' + t).line([[60, 176], [60 + tw * .4, 180], [70 + tw, 172]], { w: 5, twice: true, a: 2 }));
  if (imgs.length) { const n = imgs.length, iw = n === 1 ? 620 : (W - 128 - 28 * (n - 1)) / n, ih = 300, x0 = (W - iw * n - 28 * (n - 1)) / 2; imgs.forEach((im, i) => { const s = Math.max(iw / im.width, ih / im.height), sw = iw / s, sh = ih / s; g.save(); g.translate(x0 + i * (iw + 28) + iw / 2, mh + 20 + ih / 2); g.rotate([-.018, .014, -.009][i]); g.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, -iw / 2, -ih / 2, iw, ih); ink(new Pen('ph' + i).rect(-iw / 2, -ih / 2, iw, ih, { w: 4, twice: true, a: 1.6 })); g.restore(); }); }
  g.fillStyle = '#fff'; g.fillRect(0, H - 118, W, 118); g.fillStyle = col.ink; g.font = F(42); g.fillText(`${km(pathLength(w.pts))}歩いて、${Math.round(w.fresh * 100)}%がはじめての道`, 64, H - 52); g.textAlign = 'right'; g.font = F(32); g.fillText('まいごふだ', W - 64, H - 52);
  if (credit) { g.font = F(19); g.fillText('© OpenStreetMap contributors', W - 30, H - 14); }
  return new Promise(r => c.toBlob(r, 'image/jpeg', .92));
}
