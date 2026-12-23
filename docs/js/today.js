// 今日だけの札。today.json に入っている近所の催しから、今日やっていて、着くころに開いているものを出す。
import { $, $$, esc, dist, kanji, shuffle, WALK } from './util.js';
import { load, save } from './store.js';
import { ICONS, PLACE, placeSvg, icon } from './pen.js';
let cards = [], area = '';
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, hm = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const T = v => typeof v === 'string' && /^\d\d:\d\d$/.test(v), D = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v), S = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', pair = v => Array.isArray(v) && T(v[0]) && T(v[1]);
export const link = u => typeof u === 'string' && /^https:\/\//.test(u) ? u : '';
function clean(c) { // 外で集めた情報なので、形を確かめてから使う
  if (!c || !/^[\w-]{1,64}$/.test(c.id) || !D(c.from) || !D(c.to) || !pair(c.hours) || !c.name || !link(c.url)) return null;
  const geo = Number.isFinite(c.lat) && Number.isFinite(c.lon) ? { lat: c.lat, lon: c.lon } : {};
  return { id: 'ev/' + c.id, ev: true, name: S(c.name, 24), what: S(c.what, 40), place: S(c.place, 40), kind: Object.hasOwn(PLACE, c.kind) ? c.kind : 'monument', from: c.from, to: c.to, hours: c.hours, guess: c.guess === true, ...(pair(c.weekend) && { weekend: c.weekend }), ...(T(c.lastDay) && { lastDay: c.lastDay }), late: c.late && typeof c.late === 'object' ? c.late : {}, closed: Array.isArray(c.closed) ? c.closed : [], off: Array.isArray(c.off) ? c.off : [], ...geo, addr: S(c.addr, 60), walk: S(c.walk, 30), note: S(c.note, 90), price: S(c.price, 20), url: c.url, odai: { icon: ICONS.includes(c.odai?.icon) ? c.odai.icon : 'eye', text: S(c.odai?.text, 60) || 'ここでしか見られないものを一つ見つける', tip: S(c.odai?.tip, 100), n: 1 } };
}
export async function loadToday() { try { const r = await fetch('today.json', { cache: 'no-cache' }); if (!r.ok) return; const j = await r.json(); cards = (Array.isArray(j.cards) ? j.cards : []).slice(0, 60).map(clean).filter(Boolean); area = S(j.area, 20); } catch { /* なければ、いつもの札だけで遊べる */ } }
export function hoursOf(c, d = new Date()) {
  const t = ymd(d), w = d.getDay(); if (t < c.from || t > c.to || c.closed.includes(w) || c.off.includes(t)) return null;
  const h = [...(c.weekend && (w === 0 || w === 6) ? c.weekend : c.hours)]; if (T(c.late[w])) h[1] = c.late[w]; if (c.lastDay && t === c.to) h[1] = c.lastDay; return h;
}
export function rarity(c, d = new Date()) { // めずらしい順。今日しかない、今日まで、今日から、もうすぐ終わる
  const t = ymd(d), [y, m, e] = c.to.split('-').map(Number), left = Math.round((new Date(y, m - 1, e) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  return c.from === c.to ? ['今日だけ', 6] : left === 0 ? ['今日まで', 6] : c.from === t ? ['今日から', 4] : left <= 7 ? [`あと${kanji(left)}日`, left < 4 ? 3 : 2] : ['開催中', 1];
}
export const mins = (c, from) => from && c.lat != null ? Math.max(1, Math.round(dist(from, c) * 1.35 / WALK)) : null;
export function state(c, from, d = new Date()) {
  const h = hoursOf(c, d); if (!h) return null; const now = d.getHours() * 60 + d.getMinutes(), at = now + (mins(c, from) ?? 20);
  return now >= hm(h[1]) ? { s: 'over', say: '今日は終わりました' } : at > hm(h[1]) - 20 ? { s: 'late', say: '今からだと、間に合わないかも' } : at < hm(h[0]) - 10 ? { s: 'soon', say: c.guess ? '夕方から' : `${h[0]}から` } : { s: 'open', say: c.guess ? '時刻は要確認' : `${h[1]}まで` };
}
export const todays = (from, d = new Date()) => cards.filter(c => hoursOf(c, d) && (!from || c.lat == null || dist(from, c) < 4500)).sort((a, b) => rarity(b, d)[1] - rarity(a, d)[1] || (a.to < b.to ? -1 : 1));
export function pickToday(from, skip = [], d = new Date()) { const l = todays(from, d).filter(c => !skip.includes(c.id) && state(c, from, d).s === 'open'), pool = l.flatMap(c => Array(rarity(c, d)[1]).fill(c)); return shuffle(pool)[0] ?? null; }
// 位置の分からない催しは、住所から割り出す（国土地理院の住所検索）
export async function locateCards() {
  const known = load('geo', {});
  await Promise.all(cards.filter(c => c.lat == null && c.addr).map(async c => { let g = known[c.addr]; if (!g) try { const r = await fetch(`https://msearch.gsi.go.jp/address-search/AddressSearch?q=${encodeURIComponent(c.addr)}`, { signal: AbortSignal.timeout(5000) }), p = (await r.json())[0]?.geometry?.coordinates; if (p?.every(Number.isFinite)) known[c.addr] = g = { lat: p[1], lon: p[0] }; } catch { /* 分からなければ、地図アプリに任せる */ } if (g) Object.assign(c, g); }));
  save('geo', known);
}
export const mapUrl = c => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${c.place} ${c.addr}`)}`;
export const facts = c => `<p class="ev"><b>${esc(c.place)}</b>、${esc(c.what)}<br>${c.guess ? '時刻は未確認' : hoursOf(c)?.join('〜') ?? ''}${c.price ? `、${esc(c.price)}` : ''}${c.walk ? `<br>${esc(c.walk)}` : ''}</p>${c.note ? `<p class="note">${esc(c.note)}</p>` : ''}<a class="sub" href="${esc(c.url)}" target="_blank" rel="noopener">行く前に、催しのページを見る</a>`;
export function openToday(page, close, from, choose) {
  const l = todays(from), order = { open: 0, soon: 1, late: 2, over: 3 }, xs = l.map(c => ({ c, t: state(c, from), r: rarity(c) })).sort((a, b) => order[a.t.s] - order[b.t.s] || b.r[1] - a.r[1]), d = new Date();
  page.scrollTop = 0; page.innerHTML = `<div class="wrap"><div class="bar"><button class="x" data-a="back" aria-label="もどる">${icon.back}</button>${d.getMonth() + 1}月${d.getDate()}日、${esc(area)}のあたり</div><h1>今日の札が${kanji(l.length)}枚</h1><ul class="evs">${xs.map(({ c, t, r }) => `<li class="${t.s}"><button data-id="${c.id}">${placeSvg(c.kind, c.name)}<span><i class="${r[1] > 2 ? 'hot' : ''}">${r[0]}</i><b>${esc(c.name)}</b><small>${esc(c.place)}、${t.say}</small></span></button></li>`).join('')}</ul><p class="note">催しは急に変わることがあります。出かける前に、催しのページを見てください。</p></div>`;
  $('[data-a=back]', page).onclick = close; $$('[data-id]', page).forEach(b => b.onclick = () => choose(l.find(c => c.id === b.dataset.id)));
}
