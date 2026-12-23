// 自分の地図。歩いた道を全部重ね、まだ歩いていない道の割合と方角を出す。
import { $, $$, esc, dist, bearing, dirName, projector, pathLength, km, kanji } from './util.js';
import { MapView } from './mapview.js';
import { icon } from './pen.js';
const NEAR = 3000, R = 1000;
// 離れた町どうしは別の地図にする
export function areas(walks) {
  const out = [];
  for (const w of [...walks].reverse()) { const a = out.find(a => dist(a.at, w.pts[0]) < NEAR); a ? a.walks.push(w) : out.push({ at: w.pts[0], walks: [w] }); }
  return out;
}
// いつもの出発点から1km以内の道を20mごとに調べ、近くを歩いたことがあるかを数える
export function coverage(at, walks, town) {
  if (!town) return null; const P = projector(at), C = 25, seen = new Set(), key = (x, y) => `${Math.floor(x / C)}:${Math.floor(y / C)}`;
  for (const w of walks) w.pts.forEach((p, i) => { const q = P.to(p), a = i && !p.gap ? P.to(w.pts[i - 1]) : q, n = Math.max(1, Math.ceil(Math.hypot(q.x - a.x, q.y - a.y) / 12)); for (let k = 1; k <= n; k++) seen.add(key(a.x + (q.x - a.x) * k / n, a.y + (q.y - a.y) * k / n)); });
  const hit = (x, y) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (seen.has(key(x + i * 16, y + j * 16))) return true; return false; };
  let all = 0, got = 0; const dir = Array.from({ length: 8 }, () => [0, 0]), once = new Set();
  for (const r of town.roads) { if (r.w < 3.2) continue; const q = r.pts.map(P.to);
    for (let i = 1; i < q.length; i++) { const a = q[i - 1], b = q[i], n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 20)); for (let k = 0; k < n; k++) { const x = a.x + (b.x - a.x) * (k + .5) / n, y = a.y + (b.y - a.y) * (k + .5) / n, id = key(x, y); if (Math.hypot(x, y) > R || once.has(id)) continue; once.add(id); const h = hit(x, y), s = dir[Math.round(((Math.atan2(x, -y) * 180 / Math.PI + 360) % 360) / 45) % 8]; all++; s[1]++; if (h) { got++; s[0]++; } } } }
  if (all < 40) return null; const few = dir.map((d, i) => ({ i, r: d[1] > 12 ? d[0] / d[1] : 9 })).sort((a, b) => a.r - b.r)[0];
  return { ratio: got / all, next: few.r < 9 ? dirName(few.i * Math.PI / 4) : null };
}
export const coverText = c => { if (!c) return ''; const p = c.ratio * 100; return `出発点から1kmの道の${p < 1 ? '1%未満' : `${Math.round(p)}%`}を歩いた。${p < 97 && c.next ? `まだ少ないのは、${c.next}。` : ''}`; };

export function openAtlas(page, back, walks, townOf) {
  const as = areas(walks); let cur = 0, m;
  const leave = () => { m?.destroy(); back(); };
  page.innerHTML = `<div class="atlas"><h1 class="vh">自分の地図</h1><canvas id="atlas" tabindex="0" role="application" aria-label="自分の地図。矢印キーで動かし、プラスとマイナスで拡大縮小"></canvas><div class="over"><button class="tab sq" data-b aria-label="もどる">${icon.back}</button>${as.length > 1 ? `<label class="tab">町<select id="area" aria-label="見る町">${as.map((a, i) => `<option value="${i}">${esc(a.walks[0].dest.name)}のあたり</option>`).join('')}</select></label>` : ''}</div>
  <div class="zoom"><button class="tab sq" data-z="1.5" aria-label="拡大">${icon.plus}</button><button class="tab sq" data-z=".667" aria-label="縮小">${icon.minus}</button></div><div class="base"><p id="cov"></p><button class="tab" data-g aria-pressed="false">まだの道も見る</button>${walks[0].demo ? '' : '<a class="osm" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>'}</div></div>`;
  m = new MapView($('#atlas', page)); m.size(); m.touch();
  const show = async i => { cur = i; const a = as[i]; m.origin(a.at); m.set({ town: null, trails: a.walks.map(w => ({ pts: w.pts })), marks: a.walks.filter(w => w.reached).map(w => w.dest) }); m.fit(a.walks.flatMap(w => w.pts), 44, 90, true); $('#cov', page).textContent = `${kanji(a.walks.length)}回、${km(a.walks.reduce((s, w) => s + pathLength(w.pts), 0))}`; const t = await townOf(a.at, a.walks[0].demo); if (cur !== i || !m.c.isConnected) return; m.set({ town: t }); const g = $('[data-g]', page); g.hidden = !t; const c = coverText(coverage(a.at, a.walks, t)); if (c) $('#cov', page).textContent = c; };
  $('[data-b]', page).onclick = leave; const s = $('#area', page); if (s) s.onchange = () => show(+s.value);
  $$('[data-z]', page).forEach(b => b.onclick = () => m.zoom(+b.dataset.z)); $('[data-g]', page).onclick = e => { const v = !m.v.ghost; e.currentTarget.setAttribute('aria-pressed', v); m.set({ ghost: v }); };
  show(0);
}
