// デモの町（架空）。位置情報が使えない場所でも、アプリの流れを最初から最後まで試せる。
import { projector, rng, dist, WALK } from './util.js';
export const ORIGIN = { lat: 35.2, lon: 137.1 };
const P = projector(ORIGIN), N = 25, S = 74, H = (N - 1) / 2, r = rng('maigo-town-7');
const warp = (i, j) => {
  const x = (i - H) * S, y = (j - H) * S;
  return { x: x + 46 * Math.sin(y / 260) + 22 * Math.sin(x / 130 + y / 210) + (r() - .5) * 20, y: y + 52 * Math.sin(x / 310 + 1) + 20 * Math.cos(y / 150) + (r() - .5) * 20 };
};
const grid = Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => warp(i, j)));
const riverX = y => 250 + 90 * Math.sin(y / 330) + 34 * Math.sin(y / 120);
const nodes = grid.flat(), id = (i, j) => i * N + j, edges = nodes.map(() => []), roads = [];
const cross = (a, b) => (a.x - riverX(a.y)) * (b.x - riverX(b.y)) < 0;
const parks = [[7, 6, 2, 2], [15, 16, 2, 3], [4, 15, 1, 2], [18, 4, 2, 1], [11, 19, 2, 1]];
const inPark = (i, j) => parks.some(([a, b, w, h]) => i > a && i < a + w && j > b && j < b + h);
function link(i, j, k, l) {
  const a = grid[i][j], b = grid[k][l], main = (i === k && i % 8 === 4) || (j === l && j % 7 === 3);
  if (inPark(i, j) || inPark(k, l)) return;
  if (cross(a, b) && !(j === l && j % 3 === 0)) return;
  if (!main && r() < .2) return;
  edges[id(i, j)].push(id(k, l)); edges[id(k, l)].push(id(i, j));
  roads.push({ pts: [a, b], w: main ? 10 : r() < .3 ? 3.4 : 5.6 });
}
for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { if (i + 1 < N) link(i, j, i + 1, j); if (j + 1 < N) link(i, j, i, j + 1); }
const start = id(H, H), reachable = new Set([start]);
for (const q = [start]; q.length;) for (const n of edges[q.pop()]) if (!reachable.has(n)) { reachable.add(n); q.push(n); }

const mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const houses = [], green = [];
for (const [a, b, w, h] of parks) { const g = [grid[a][b], grid[a + w][b], grid[a + w][b + h], grid[a][b + h]], c = mix(g[0], g[2], .5); green.push(g.map(p => mix(p, c, .09))); }
for (let i = 0; i < N - 1; i++) for (let j = 0; j < N - 1; j++) {
  if (parks.some(([a, b, w, h]) => i >= a && i < a + w && j >= b && j < b + h)) continue;
  const q = [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]], at = (u, v) => mix(mix(q[0], q[1], u), mix(q[3], q[2], u), v);
  const nx = 2 + Math.floor(r() * 3), ny = 2 + Math.floor(r() * 2);
  for (let u = 0; u < nx; u++) for (let v = 0; v < ny; v++) {
    if (r() < .13) continue;
    const g = .13, s = (1 - 2 * g), a = g + s * u / nx + .015, b = g + s * (u + 1) / nx - .02 - r() * .05, c = g + s * v / ny + .015, d = g + s * (v + 1) / ny - .02 - r() * .07;
    const h = [at(a, c), at(b, c), at(b, d), at(a, d)];
    if (h.every(p => Math.abs(p.x - riverX(p.y)) > 24)) houses.push(h);
  }
}
const river = []; for (let y = -1100; y <= 1100; y += 20) river.push({ x: riverX(y), y });
const ll = a => a.map(P.from);
export const town = { roads: roads.map(o => ({ ...o, pts: ll(o.pts) })), water: [{ pts: ll(river), w: 26 }], pools: [], green: green.map(ll), rail: [], houses: houses.map(ll) };

const NAMES = [['shrine', '白鷺稲荷神社'], ['shrine', '坂下天神'], ['temple', '円光寺'], ['temple', '松風院'], ['jizo', '三つ辻の地蔵'], ['jizo', '橋のたもとの祠'], ['park', 'つばめ公園'], ['park', '丘の上公園'], ['bath', '鶴の湯'], ['bakery', 'パンのひなた'], ['bakery', '小麦堂'], ['sweets', '菓子司 みよし'], ['books', '古書 夕凪'], ['art', '石のくじら'], ['monument', '渡し場跡'], ['library', '川辺図書館'], ['view', '見晴らし坂'], ['temple', '長泉寺'], ['shrine', '水神社'], ['park', '二番地児童遊園'], ['art', '三人の旅人'], ['monument', '旧街道の道標'], ['jizo', '子安地蔵'], ['sweets', '駄菓子 まる屋'], ['museum', '町の道具館'], ['bath', '月見湯']];
const far = [...reachable].filter(n => Math.hypot(nodes[n].x, nodes[n].y) > 210), used = new Set();
export const demoPlaces = NAMES.flatMap(([kind, name], i) => {
  const ring = 230 + (i * 137) % 620, ang = i * 2.399, want = { x: Math.cos(ang) * ring, y: Math.sin(ang) * ring };
  const n = far.filter(n => !used.has(n)).sort((a, b) => Math.hypot(nodes[a].x - want.x, nodes[a].y - want.y) - Math.hypot(nodes[b].x - want.x, nodes[b].y - want.y))[0];
  used.add(n); return [{ id: 'demo/' + i, kind, name, ...P.from(nodes[n]) }];
});
export const HOME_POINT = P.from(nodes[start]);
const nearest = p => { const q = P.to(p); let best = start, d = 1e9; for (const n of reachable) { const e = Math.hypot(nodes[n].x - q.x, nodes[n].y - q.y); if (e < d) { d = e; best = n; } } return best; };

// わざと少し遠回りする道順
export function route(from, to, wander = 1.6, rand = Math.random) {
  const a = nearest(from), b = nearest(to), D = new Map([[a, 0]]), prev = new Map(), done = new Set(), cost = new Map();
  for (;;) {
    let u = null, m = Infinity; for (const [k, v] of D) if (!done.has(k) && v < m) { m = v; u = k; }
    if (u === null || u === b) break; done.add(u);
    for (const v of edges[u]) {
      const k = u < v ? `${u}-${v}` : `${v}-${u}`; if (!cost.has(k)) cost.set(k, 1 + rand() * wander);
      const c = m + Math.hypot(nodes[u].x - nodes[v].x, nodes[u].y - nodes[v].y) * cost.get(k);
      if (c < (D.get(v) ?? Infinity)) { D.set(v, c); prev.set(v, u); }
    }
  }
  const path = [b]; while (path[0] !== a && prev.has(path[0])) path.unshift(prev.get(path[0]));
  return path.map(n => P.from(nodes[n]));
}
export class Walker {
  constructor(at, t, onmove) { Object.assign(this, { at, t, onmove, path: [], speed: 14, paused: true }); }
  go(to, wander) { this.path = route(this.at, to, wander); }
  start() { this.stop(); this.timer = setInterval(() => this.paused || this.step(.1 * this.speed), 100); }
  stop() { clearInterval(this.timer); }
  step(sec) { // 実際の歩く速さ × speed
    let m = WALK / 60 * sec; if (!this.path.length) return;
    this.t += sec * 1000;
    while (m > 0 && this.path.length) {
      const d = dist(this.at, this.path[0]);
      if (d <= m) { this.at = this.path.shift(); m -= d; } else { const k = m / d, q = this.path[0]; this.at = { lat: this.at.lat + (q.lat - this.at.lat) * k, lon: this.at.lon + (q.lon - this.at.lon) * k }; m = 0; }
    }
    this.onmove({ ...this.at, t: this.t, acc: 5 });
  }
}
