// 行き先さがし。OpenStreetMap（Overpass API）から、まだ行っていない場所を引く。
import { dist, shuffle, WALK } from './util.js';
export const KIND = {
  shrine: '神社', temple: 'お寺', jizo: '道ばたの祠', park: '公園', view: '見晴らし', bath: '銭湯', art: '屋外の作品',
  monument: '碑・史跡', museum: '美術館・博物館', library: '図書館', market: '市', light: '灯り', bakery: 'パン屋', sweets: 'お菓子屋', books: '本屋',
};
export const MOOD = {
  any: ['なんでも', null], quiet: ['静か', ['shrine', 'temple', 'jizo', 'library']], green: ['みどり', ['park', 'view']],
  old: ['古いもの', ['temple', 'jizo', 'bath', 'monument']], tasty: ['おいしい', ['bakery', 'sweets']], art: ['アートと本', ['art', 'museum', 'books', 'library']],
};
export function kindOf(t) {
  if (t.amenity === 'place_of_worship') return t.religion === 'shinto' ? 'shrine' : t.religion === 'buddhist' ? 'temple' : null;
  if (t.historic === 'wayside_shrine') return 'jizo';
  if (t.tourism === 'viewpoint') return 'view';
  if (t.amenity === 'public_bath') return 'bath';
  if (t.tourism === 'artwork') return 'art';
  if (t.tourism === 'museum' || t.tourism === 'gallery') return 'museum';
  if (t.historic) return 'monument';
  if (t.amenity === 'library') return 'library';
  if (t.leisure === 'park' || t.leisure === 'garden') return 'park';
  return { bakery: 'bakery', confectionery: 'sweets', books: 'books' }[t.shop] ?? null;
}
// 往復の時間から、直線で何m先まで行けるか。道は直線の約1.35倍、行きに時間の半分弱を使う
export const reach = min => min * WALK * .46 / 1.35;

const HOSTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
async function overpass(q) {
  let last;
  for (const h of HOSTS) {
    try {
      const r = await fetch(h, { method: 'POST', body: new URLSearchParams({ data: q }), signal: AbortSignal.timeout(22000) });
      if (!r.ok) throw new Error(String(r.status));
      return (await r.json()).elements;
    } catch (e) { last = e; }
  }
  throw new Error('行き先を探せませんでした。電波の入る場所で、もう一度引いてください。', { cause: last });
}
export function parsePlaces(els) {
  const seen = new Set();
  return els.flatMap(e => {
    const t = e.tags ?? {}, kind = kindOf(t), lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon;
    if (!kind || lat == null || t.access === 'private' || t.access === 'no' || t.disused === 'yes') return [];
    const name = t['name:ja'] || t.name || (kind === 'jizo' ? '名のない祠' : kind === 'park' ? '名のない公園' : kind === 'view' ? '見晴らし台' : '');
    if (!name) return [];
    const id = `${e.type}/${e.id}`, key = name + lat.toFixed(3) + lon.toFixed(3);
    if (seen.has(key)) return []; seen.add(key);
    return [{ id, kind, name, lat, lon }];
  });
}
// 外へ送る現在地は約100mに丸める。ずれる分だけ広めに探す
const around = (c, r) => `(around:${Math.round(r + 80)},${c.lat.toFixed(3)},${c.lon.toFixed(3)})`;
export async function fetchPlaces(c, r) {
  const a = around(c, r);
  return parsePlaces(await overpass(`[out:json][timeout:20];(nwr[amenity~"^(place_of_worship|public_bath|library)$"]${a};nwr[leisure~"^(park|garden)$"]${a};nwr[tourism~"^(viewpoint|artwork|museum|gallery)$"]${a};nwr[historic]${a};nwr[shop~"^(bakery|confectionery|books)$"]${a};);out center tags 900;`));
}
export async function fetchTown(c, r) {
  const a = around(c, r);
  const els = await overpass(`[out:json][timeout:20];(way[highway~"^(primary|secondary|tertiary|unclassified|residential|living_street|pedestrian|footway|path|steps|service|trunk)$"]${a};way[waterway~"^(river|stream|canal)$"]${a};way[natural=water]${a};way[leisure~"^(park|garden)$"]${a};way[railway=rail]${a};);out geom tags;`);
  const town = { roads: [], water: [], pools: [], green: [], rail: [], houses: [] };
  for (const e of els) {
    if (!e.geometry) continue; const t = e.tags ?? {}, g = e.geometry;
    if (t.waterway) town.water.push({ pts: g, w: t.waterway === 'river' ? 14 : 5 });
    else if (t.natural) town.pools.push(g); else if (t.leisure) town.green.push(g); else if (t.railway) town.rail.push(g);
    else town.roads.push({ pts: g, w: { trunk: 14, primary: 12, secondary: 10, tertiary: 8, footway: 2.5, path: 2.5, steps: 2.5, service: 3 }[t.highway] ?? 5.5 });
  }
  return town;
}
const DARK = ['park', 'jizo', 'view', 'library']; // 日が暮れたら、暗くなりやすい場所と閉まる場所へは行かせない
export function pick(places, from, min, mood, visited, passed = [], night = false) {
  const R = reach(min), kinds = MOOD[mood]?.[1];
  const ok = places.filter(p => !visited.includes(p.id) && !passed.includes(p.id) && (!kinds || kinds.includes(p.kind)) && !(night && DARK.includes(p.kind)));
  for (const [lo, hi] of [[.7, 1.08], [.45, 1.25], [.25, 1.5]]) {
    const c = ok.filter(p => { const d = dist(from, p); return d >= Math.max(120, R * lo) && d <= R * hi; });
    // 公園ばかりにならないよう、先に種類を選んでから場所を選ぶ
    if (c.length) { const k = shuffle([...new Set(c.map(p => p.kind))])[0]; return shuffle(c.filter(p => p.kind === k))[0]; }
  }
  return null;
}
