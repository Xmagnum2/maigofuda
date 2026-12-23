import { $, $$, esc, dist, bearing, dirName, pathLength, kanji, minutes, km, newRatio, dateJa } from './util.js';
import { walks, towns, load, save, photoURL, dropPhotos } from './store.js';
import { forPlace, forHome, nudges, now, isNight } from './odai.js';
import { KIND, MOOD, pick, reach, fetchPlaces, fetchTown } from './places.js';
import { MapView } from './mapview.js';
import { sign, kid, icon, placeSvg } from './pen.js';
import { dial, bindDial } from './dial.js';
import './sketch.js';
import { focusHead, toast, openSheet, sheetHead, ask } from './ui.js';
import { thumb, sharePicture } from './share.js';
import { openDuo } from './duo.js';
import { openQuest } from './quest.js';
import { openTrips, tripToday, fitPlate } from './trips.js';
import { play, calm, soundOn, setSound, takeFresh } from './feel.js';
import { openAtlas, areas, coverage, coverText } from './atlas.js';
import { pack, unpack } from './backup.js';
import { doneTrips } from './trips.js';
import { loadToday, locateCards, todays, pickToday, rarity, state, facts, mapUrl, openToday } from './today.js';
import { planStop } from './trips.js';
import * as Demo from './town.js';

const panel = $('#panel'), page = $('#page'), handEl = $('#hand'), map = new MapView($('#map'));
handEl.innerHTML = kid;
let started = false; const framed = self !== top; // 埋め込み表示では位置情報が使えない
let set = { min: 40, mood: 'any', demo: framed, trim: 200, showName: true, ...load('set', {}) }; if (framed) set.demo = true;
let past = [], W = load('active', null), me = null, town = null, offer = null, walker = null, watch = null, compass = null, places = null, wake = null, saveAt = 0;
const setKeep = p => { Object.assign(set, p); save('set', set); };
const keep = (now = true) => { if (now || Date.now() - saveAt > 4000) { saveAt = Date.now(); save('active', W); } };
const on = (a, f, r = panel) => $$(`[data-a="${a}"]`, r).forEach(b => b.onclick = () => f(b));
const mine = () => past.filter(w => !!w.demo === !!set.demo);

/* ---- 画面の下の板 ---- */
function show(html) { const move = started && (document.activeElement === document.body || panel.contains(document.activeElement) || $('#top').contains(document.activeElement)); panel.innerHTML = html; if (move && !$('#sheet').open && page.hidden) focusHead(panel); panel.scrollTop = 0; fitName(); aim(); lift(); }
const full = v => document.body.classList.toggle('full', v);
const lift = () => { $('#nudge').style.setProperty('--up', `${(wide() ? 34 : under()) + 6}px`); };
const fitName = () => fitPlate(document);
document.fonts?.ready.then(() => { fitName(); lift(); aim(); });
const wide = () => innerWidth >= 820, under = () => wide() ? 0 : panel.offsetHeight;
function aim(jump) { // 板に隠れない位置へ地図の中心をずらす
  const h = $('#stage').clientHeight, ay = Math.max(.24, (h - under()) / 2 / h + (wide() ? 0 : .02));
  if (W || offer) { if (me) map.look({ at: me, scale: offer ? .42 : .92, ay, rot: compass?.on ? compass.dir : 0 }, jump); } else {
    const near = mine().at(-1), pts = near ? mine().filter(w => dist(w.pts[0], near.pts[0]) < 3000).flatMap(w => w.pts) : [];
    if (pts.length) map.fit(pts, 56, under(), jump); else if (me) map.look({ at: me, scale: .5, ay, rot: 0 }, jump);
  }
}
function top_(html) { const k = $('#top').contains(document.activeElement) ? document.activeElement.dataset.a : null; $('#top').innerHTML = html; if (k) $(`#top [data-a="${k}"]`)?.focus(); }

/* ---- はじめの画面 ---- */
function home() {
  W = null; offer = null; stopAll(); save('active', null);
  me = set.demo ? Demo.HOME_POINT : me; town = set.demo ? Demo.town : null; if (!set.demo && mine().length) townOf(mine().at(-1).pts[0]).then(t => { if (!W && !set.demo && t) { town = t; map.set({ town: t }); } });
  if (!me && mine().length) me = mine().at(-1).pts[0];
  map.origin(set.demo ? Demo.ORIGIN : me ?? Demo.ORIGIN); if (!set.demo && !me) me = null;
  map.set({ town, trails: mine().map(w => ({ pts: w.pts, old: false })) });
  top_(`<b>まいごふだ</b><button class="tab" data-a="trip">お出かけ</button><button class="tab" data-a="duo">ふたりで</button><button class="tab" data-a="log">記録</button>`); on('duo', () => openPage(duo), $('#top')); on('trip', () => openPage(trips), $('#top')); on('log', () => openPage(log), $('#top'));
  const T = tripToday(), E = todays(set.demo ? null : me), canToday = E.some(c => state(c, set.demo ? null : me).s === 'open'); full(true); if (set.mood === 'today' && !canToday) set.mood = 'any';
  show(`<div class="home">${T ? `<button class="today" data-a="today"><span>今日のお出かけ</span><b>${esc(T.name)}</b></button>` : ''}${E.length ? `<button class="today" data-a="evs"><span>今日の札</span><b>${kanji(E.length)}枚、見る</b></button>` : ''}<h2 id="q" class="vh">何分くらい歩きますか</h2>${dial(set.min)}<h2>どんなとこ？</h2>
  <div class="moods" role="group" aria-label="行き先の気分">${canToday ? `<button class="red" data-m="today" aria-pressed="${set.mood === 'today'}">今日だけ</button>` : ''}${Object.entries(MOOD).map(([k, [n]]) => `<button data-m="${k}" aria-pressed="${k === set.mood}">${n}</button>`).join('')}</div>
  <button class="go" data-a="draw">札を引く</button>
  ${framed ? '<p class="note" style="margin-top:12px">ここでは位置情報が使えないので、架空の「デモの町」を歩きます。</p>' : '<p class="note" style="margin-top:12px">歩いた道と写真は、この端末にだけ残ります。行き先と町の形を調べるときだけ、約100mに丸めた現在地を地図のサーバーに送ります。</p>'}<div class="row c" style="margin-top:6px">${framed ? '' : `<button class="sub" data-a="mode">${set.demo ? '自分の町を歩く' : '家の中で試す（デモの町）'}</button>`}<button class="sub" data-a="snd" aria-pressed="${soundOn()}">${soundOn() ? '音を消す' : '音を出す'}</button></div></div>`);
  on('snd', b => { setSound(!soundOn()); b.textContent = soundOn() ? '音を消す' : '音を出す'; b.setAttribute('aria-pressed', soundOn()); });
  const r = $('#min'); bindDial(panel, m => setKeep({ min: m }));
  $$('[data-m]').forEach(b => b.onclick = () => { setKeep({ mood: b.dataset.m }); $$('[data-m]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  on('evs', () => openPage(() => openToday(page, closePage, set.demo ? null : me, c => { closePage(); chosen(c); })));
  on('today', () => openPage(() => openTrips(page, closePage, T)));
  on('draw', () => { setKeep({ min: +r.value }); draw(); }); on('mode', () => { setKeep({ demo: !set.demo }); me = null; town = null; places = null; home(); });
  marker(true); lift(); aim();
}

/* ---- 札を引く ---- */
const locate = () => new Promise((ok, ng) => {
  if (!navigator.geolocation) return ng(new Error('このブラウザでは位置情報が使えません。'));
  navigator.geolocation.getCurrentPosition(p => ok({ lat: p.coords.latitude, lon: p.coords.longitude }), e => ng(new Error(e.code === 1 ? '位置情報が許可されていません。ブラウザの設定で許可してから、もう一度引いてください。' : '今いる場所が分かりませんでした。空の見える場所で、もう一度引いてください。')), { enableHighAccuracy: true, timeout: 15000, maximumAge: 20000 });
});
async function draw(again) {
  if (draw.busy) return; const id = draw.busy = {}, t0 = Date.now(); searching(); play('knock'); let down = null; // 地図のサーバーが答えないときの理由
  try {
    if (set.demo) { me = Demo.HOME_POINT; places = Demo.demoPlaces; }
    else if (!again) { const p = await locate(), R = reach(set.min) * 1.5; if (!places || !me || dist(p, places.at) > 150 || places.r < R) { const l = set.mood === 'today' ? null : await fetchPlaces(p, R).catch(e => { down = e; return null; }); places = l && Object.assign(l, { at: p, r: R }); } me = p; map.origin(p); }
    const left = again ? offer.left - 1 : 2, passed = again ? [...offer.passed, offer.dest.id] : [], dark = !set.demo && isNight();
    if (!set.demo && todays(me).length) await locateCards();
    const seen = [...mine().map(w => w.dest.id), ...passed], ev = set.mood === 'today' || (set.mood === 'any' && Math.random() < .6) ? pickToday(set.demo ? null : me, seen) : null;
    const evd = ev ?? (down || !places ? pickToday(set.demo ? null : me, seen) : null); if (!evd && !places) { if (!down) places = Object.assign(await fetchPlaces(me, reach(set.min) * 1.5), { at: me, r: reach(set.min) * 1.5 }); else throw down; }
    places ??= []; let dest = evd ?? pick(places, me, set.min, set.mood, mine().map(w => w.dest.id), passed, dark), loose = false;
    if (!dest && set.mood !== 'any') { dest = pick(places, me, set.min, 'any', mine().map(w => w.dest.id), passed, dark); loose = true; }
    if (!dest) dest = pick(places, me, set.min, 'any', [], passed, dark);
    if (!dest) throw new Error('この近くでは行き先が見つかりませんでした。時間を長くして、もう一度引いてください。');
    $('#toast').classList.remove('on'); if (!calm()) await new Promise(r => setTimeout(r, Math.max(0, 520 - (Date.now() - t0)))); if (draw.busy !== id) return; // さがしている間に戻られた
    if (!places.at && !set.demo) places = null; offer = { dest, left, passed, loose }; offered(true);
  } catch (e) { if (draw.busy !== id) return; toast(e.message); if (offer) offered(); else home(); } finally { if (draw.busy === id) draw.busy = null; }
}
function searching() {
  top_(`<button class="tab" data-a="back">${icon.back}もどる</button>`); on('back', () => { draw.busy = null; home(); }, $('#top')); full(true); handEl.hidden = true;
  show(`<div class="draw"><div class="plate back sway"></div><p role="status" id="wait">札をさがしています</p><div class="ghost"></div></div>`);
  setTimeout(() => { const w = $('#wait'); if (w) w.textContent = '地図のサーバーが混んでいます。聞きなおしています'; }, 5000);
}
// 今日の一覧から選んだ札
function chosen(c) { if (!me && set.demo) me = Demo.HOME_POINT; offer = { dest: c, left: 0, passed: [], picked: true }; offered(true); }
const plate = (d, x = '') => { return `<div class="plate ${x}"><span class="pic1">${placeSvg(d.kind, d.name)}</span><span class="k ${d.ev ? 'hot' : ''}">${d.ev ? rarity(d)[0] : KIND[d.kind]}</span><span class="n">${esc(d.name)}</span>${d.min ? `<span class="m">${kanji(d.min)}分</span>` : ''}</div>`; };
function offered(flip) {
  if (offer.dest.ev && (set.demo || !me || offer.dest.lat == null)) return offeredFar(flip);
  const d = offer.dest, m = Math.round(dist(me, d) * 1.35 / 72);
  full(true); top_(`<button class="tab" data-a="back">${icon.back}もどる</button>`); on('back', home, $('#top'));
  show(`<div class="draw"><h2 class="vh">${esc(d.name)}、${KIND[d.kind]}、${dirName(bearing(me, d))}へ${m}分</h2>${flip ? `<div class="flip">${plate({ ...d, min: m })}<div class="plate back" aria-hidden="true"></div></div>` : plate({ ...d, min: m })}<p style="text-align:center">${offer.loose ? '近くに気分に合う場所がなかったので、ほかから選びました。' : ''}${dirName(bearing(me, d))}のほう。道順は出ません。</p>${d.ev ? `<div class="evbox">${facts(d)}</div>` : ''}<button class="go" data-a="go">ここへ行く</button>${offer.left ? `<button class="sub" data-a="re">引きなおす（あと${kanji(offer.left)}回）</button>` : '<p class="note">引きなおしは終わりです。</p>'}</div>`);
  if (flip) play('flip'); marker(); on('go', begin); on('re', () => draw(true));
}
// 今いる場所が分からないとき（デモの町など）は、お出かけの予定に入れて、着いたらお題が届くようにする
function offeredFar(flip) {
  const d = offer.dest; full(true); top_(`<button class="tab" data-a="back">${icon.back}もどる</button>`); on('back', home, $('#top'));
  show(`<div class="draw"><h2 class="vh">${esc(d.name)}、${rarity(d)[0]}</h2>${flip ? `<div class="flip">${plate(d)}<div class="plate back" aria-hidden="true"></div></div>` : plate(d)}<div class="evbox">${facts(d)}</div><button class="go" data-a="plan">今日、ここへ行く</button>${offer.left ? `<button class="sub" data-a="re">引きなおす（あと${kanji(offer.left)}回）</button>` : ''}</div>`);
  if (flip) play('flip'); on('re', () => draw(true)); on('plan', () => { const t = planStop({ name: d.place, title: d.name, kind: { market: 'shop', light: 'any', monument: 'any' }[d.kind] ?? d.kind, own: d.odai.text, tip: d.odai.tip, icon: d.odai.icon, map: mapUrl(d) }); home(); openPage(() => openTrips(page, closePage, t, true)); });
}

/* ---- 歩く ---- */
function begin() {
  const t = Date.now();
  W = { id: String(t), demo: set.demo, phase: 'out', start: t, t0: t, min: set.min, dest: offer.dest, home: me, pts: [{ ...me, t }], odai: [], nudge: nudges(!set.demo && isNight()), nudgeAt: 90, nudgeN: 0 }; offer = null; keep(); resume();
  if (!load('told', false)) { save('told', true); openSheet(`<h2>歩くときの約束</h2><p>札がなびいたほうに、目的地があります。どの道で行くかは自由に決めてください。</p><p>画面は立ち止まって見ます。私有地には入らず、暗い道や危ないと思った道は引き返してください。</p>${W.demo ? '<p>デモの町では自動で歩きます。地図を押すと、そちらへ向かいます。</p>' : '<p>画面を消すと、その間の道は記録されません。画面をつけたままポケットへ入れてください。</p>'}<button class="go" data-close>歩きはじめる</button>`, null, () => walker && (walker.paused = false, controls())); if (walker) { walker.paused = true; controls(); } }
}
function resume() {
  me = W.pts.at(-1); map.origin(W.demo ? Demo.ORIGIN : W.home); town = W.demo ? Demo.town : town;
  if (!W.demo) { town = null; const id = W.id; townFor(W.home, Math.min(1500, reach(W.min) * 1.6)).then(t => { if (W?.id === id) { town = t; map.set({ town: t }); } }).catch(() => {}); } // 町の絵がなくても、線だけで歩ける
  trails(); if (W.demo) startDemo(); else startGPS(); controls(); phase();
}
// 一度見た町の形は端末に残す。次からは電波がなくても町が現れる
async function townFor(at, r) {
  const all = await towns.all().catch(() => []), near = all.filter(t => dist(t.at, at) < t.r * .45).sort((a, b) => dist(a.at, at) - dist(b.at, at))[0]; if (near && (!r || near.r >= r * .8)) return near.town;
  if (!r) return near?.town ?? null;
  const town = await fetchTown(at, r); await towns.put({ id: `${at.lat.toFixed(3)},${at.lon.toFixed(3)}`, at: { lat: at.lat, lon: at.lon }, r, t: Date.now(), town }).catch(() => {});
  for (const o of all.sort((a, b) => b.t - a.t).slice(11)) towns.del(o.id).catch(() => {}); return town;
}
const townOf = async (at, demo) => demo ? Demo.town : townFor(at).catch(() => null);
const trails = () => map.set({ town, marks: [...mine().filter(w => w.reached && dist(w.dest, W.home) < 5000).map(w => w.dest), ...(W.phase !== 'out' ? [W.dest] : []), { ...W.home, kind: 'home', name: 'うち' }], trails: [...mine().filter(w => dist(w.pts[0], W.home) < 5000).map(w => ({ pts: w.pts, old: true })), { pts: live() }] });
const live = () => me && dist(me, W.pts.at(-1)) > .5 && dist(me, W.pts.at(-1)) < 60 ? [...W.pts, me] : W.pts;
function controls() {
  if (!W) return;
  if (W.demo) { top_(`<div class="demo"><button class="tab sq" data-a="p" aria-label="${walker?.paused ? '歩く' : '止まる'}">${walker?.paused ? icon.play : icon.pause}</button><button class="tab" data-a="f" aria-pressed="${walker?.speed > 20}">早送り</button><span>デモの町</span></div><button class="tab" data-a="menu">やめる</button>`); on('p', () => { walker.paused = !walker.paused; controls(); }, $('#top')); on('f', () => { walker.speed = walker.speed > 20 ? 14 : 60; controls(); }, $('#top')); }
  else { top_(`<button class="tab sq" data-a="c" aria-label="進む向きに地図を合わせる" aria-pressed="${!!compass?.on}" style="margin-right:auto">${icon.north}</button><button class="tab" data-a="menu">やめる</button>`); on('c', toggleCompass, $('#top')); }
  on('menu', quit, $('#top'));
}
async function quit() {
  const run = walker && !walker.paused; if (run) walker.paused = true;
  const long = pathLength(W.pts) > 150;
  if (await ask('散歩をやめますか', long ? 'ここまでの道は記録に残ります。' : 'まだ短いので、記録には残りません。', 'やめる')) { if (long) finish(); else { await dropPhotos(W.odai.flatMap(o => o.photos)); home(); } } else if (run) { walker.paused = false; controls(); }
}
function startDemo() { stopAll(); walker = new Demo.Walker(me, W.pts.at(-1).t ?? W.start, moved); walker.start(); walker.paused = W.phase === 'arrive'; head(); }
function head() { if (!walker) return; walker.go(W.phase === 'home' ? W.home : W.dest, W.phase === 'home' ? 2.4 : 1.6); }
function startGPS() {
  stopAll(); let warned = false;
  watch = navigator.geolocation.watchPosition(p => { const c = p.coords; if (c.accuracy > 60) { if (!warned) { warned = true; toast('位置があいまいです。空の見える場所へ出ると直ります。'); } return; } warned = false; moved({ lat: c.latitude, lon: c.longitude, acc: c.accuracy, t: p.timestamp }); }, e => toast(e.code === 1 ? '位置情報が許可されていません。設定で許可すると、続きから歩けます。' : '位置が取れていません。少し待ってください。'), { enableHighAccuracy: true, maximumAge: 2000 });
  lock();
}
const lock = async () => { try { wake = await navigator.wakeLock?.request('screen'); } catch { /* 省電力中などは使えない */ } };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && W && !W.demo) lock(); if (document.visibilityState === 'hidden' && W) keep(); });
function stopAll() { walker?.stop(); walker = null; if (watch !== null) navigator.geolocation.clearWatch(watch); watch = null; wake?.release?.().catch(() => {}); wake = null; }

export function moved(p) {
  if (!W) return; const last = W.pts.at(-1), d = dist(last, p); me = p;
  if (d >= Math.max(5, Math.min(18, (p.acc ?? 0) * .5))) {
    const sec = (p.t - (last.t ?? p.t)) / 1000, jump = d > 120 && sec > 0 && (d / sec > 4 || sec > 90); // 電車や、画面を消していた間は線をつながない
    W.pts.push({ lat: +p.lat.toFixed(6), lon: +p.lon.toFixed(6), t: p.t, ...(jump && { gap: true }) }); marker.t = Date.now(); keep(false); nudge();
  }
  trails();
  aim(); marker(); status();
}
function nudge() {
  if (W.phase === 'arrive') return; const m = pathLength(W.pts); if (m < W.nudgeAt || dist(me, W.phase === 'out' ? W.dest : W.home) < 130) return;
  W.nudgeAt = m + 170; const n = $('#nudge'); n.textContent = W.nudge[W.nudgeN++ % W.nudge.length]; n.classList.add('on');
}
const target = () => offer?.dest ?? (W && (W.phase === 'home' ? W.home : W.dest));
function marker(idle) {
  handEl.hidden = !me || !!offer || (idle && mine().length > 0); if (!me) return; const t = target(), r = t && !idle ? bearing(me, t) : 0;
  if (idle || W?.phase === 'arrive') handEl.hidden = true;
  $('#osm').hidden = !!(W ? W.demo : set.demo);
  map.onframe = m => { const q = m.screen(me); handEl.style.transform = `translate(${q.x}px,${q.y}px)`; }; handEl.classList.toggle('go-on', !!W && (W.demo ? !!walker && !walker.paused : Date.now() - (marker.t ?? 0) < 4000)); const a = (r - map.goal.rot || r) * 180 / Math.PI - 90; marker.a = marker.a === undefined ? a : marker.a + (((a - marker.a) % 360 + 540) % 360 - 180); handEl.style.setProperty('--tag', `${marker.a}deg`); map.draw();
}
function toggleCompass() {
  if (compass?.on) { compass.on = false; compass.off(); aim(); controls(); return; }
  const go = () => { const ev = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation', f = e => { const a = e.webkitCompassHeading ?? (e.alpha == null ? null : 360 - e.alpha); if (a == null) return; compass.dir = a * Math.PI / 180; const now = Date.now(); if (now - (compass.t ?? 0) > 90) { compass.t = now; aim(); } }; addEventListener(ev, f); compass = { on: true, dir: 0, off: () => removeEventListener(ev, f) }; controls(); };
  const D = window.DeviceOrientationEvent; if (D?.requestPermission) D.requestPermission().then(r => r === 'granted' ? go() : toast('向きのセンサーが許可されていません。')).catch(() => toast('向きのセンサーが使えません。')); else if (D) go(); else toast('この端末では向きが分かりません。');
}

function status() {
  if (!W) return; const t = target(), d = dist(me, t);
  if (W.phase === 'out' && d < 32 + Math.min(20, (me.acc ?? 0) * .5)) return arrive();
  const s = $('#far'); if (s) s.textContent = far(d); const n = $('#near'); if (n) n.hidden = d > 160;
  if (W.phase === 'home' && W.demo && d < 25 && walker?.path.length === 0) { const b = $('[data-a=end]'); if (b && !W.back) { W.back = true; b.textContent = '帰り着いた'; toast('出発した場所に戻りました。'); } }
}
const far = d => `${dirName(bearing(me, target()))}へ、${d < 80 ? 'もうすぐ' : `あと${kanji(minutes(d * 1.3))}分くらい`}`;
function phase() { ({ out, arrive: arrived, home: homeward })[W.phase](); marker(); }
function out() {
  full(false);
  show(`<div class="walk"><div><h2>${esc(W.dest.name)}</h2><p class="big" id="far">${far(dist(me, W.dest))}</p></div><button class="sub" data-a="map">降参</button><button class="go" id="near" data-a="here" hidden>着いた</button></div>`);
  on('here', arrive); on('map', () => { const r = walker && !walker.paused; if (r) walker.paused = true; openSheet(`${sheetHead('降参する')}<p>${W.demo ? 'ここから先は、まっすぐ向かいます。' : '地図アプリで道順を見ます。散歩の記録はそのまま続きます。'}</p>${W.demo ? '<button class="go" data-s>まっすぐ行く</button>' : `<a class="go" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=${W.dest.lat},${W.dest.lon}">地図アプリをひらく</a>`}`, s => { const b = $('[data-s]', s); if (b) b.onclick = () => { walker.go(W.dest, 0); s.close(); }; }, () => { if (r && walker) { walker.paused = false; controls(); } }); }); status();
}
const used = () => mine().slice(-8).flatMap(w => w.odai.map(o => o.text)), sky = () => now(new Date(), !!W.rain);
function arrive() {
  if (W.phase !== 'out') return; W.phase = 'arrive'; W.odai = [{ ...(W.dest.ev ? W.dest.odai : forPlace(W.dest.kind, used(), sky())), at: true, photos: [], note: '', done: false }]; keep(); if (walker) { walker.paused = true; controls(); } play('arrive'); setTimeout(() => play('stamp'), calm() ? 0 : 420); arrived(true);
}
function arrived(first) {
  $('#nudge').classList.remove('on'); full(true); marker();
  const o = W.odai[0]; show(`<div class="draw"><div class="pair"><div class="stamped ${first ? 'first' : ''}">${plate(W.dest, 'mini')}<span class="chaku">着</span></div><button data-o="0" aria-label="お題をひらく">${sign(o.icon, o.done, takeFresh(o), o.text)}</button></div><h2 style="text-align:center">${esc(o.text)}</h2><button class="sub" data-o="0">${o.done ? '写真とひとことを見る' : '撮る、ひとこと残す'}</button><label class="rain"><input type="checkbox" id="rain" ${W.rain ? 'checked' : ''}>雨が降っている</label><button class="go" data-a="back">帰り道のお題を引く</button></div>`); $('#rain').onchange = e => { W.rain = e.target.checked; keep(); }; bindOdai(); on('back', turn);
}
function turn() {
  turn.now = true;
  W.phase = 'home'; W.odai.push(...forHome(used(), 3, sky()).map(o => ({ ...o, photos: [], note: '', done: false }))); keep(); head(); if (walker) walker.paused = false; controls(); phase();
}
function homeward() {
  full(false);
  const deal = turn.now, all = W.odai.every(o => o.done); turn.now = false; if (deal) play('knock');
  show(`<div class="row"><h2>${all ? 'お題、全部済み' : '帰り道のお題'}</h2><span id="far">${far(dist(me, W.home))}</span></div><div class="signs ${deal ? 'deal' : ''}">${W.odai.map((o, i) => o.at ? '' : `<button data-o="${i}">${sign(o.icon, o.done, takeFresh(o), o.text)}<span>${esc(o.text)}</span></button>`).join('')}</div><button class="go" data-a="end">散歩を終える</button>`); bindOdai(); on('end', finish); status();
}
const bindOdai = () => $$('[data-o]', panel).forEach(b => b.onclick = () => odai(+b.dataset.o));

/* ---- お題を一つひらく ---- */
function odai(i) {
  const o = W.odai[i], run = walker && !walker.paused; if (run) { walker.paused = true; controls(); }
  openQuest(o, { title: o.at ? W.dest.name : '帰り道のお題', keep, swap: o.at ? null : () => forHome([...used(), ...W.odai.map(x => x.text)], 1, sky())[0], back: () => { if (!W) return; if (run && walker) { walker.paused = false; controls(); } W.phase === 'arrive' ? arrived() : homeward(); } });
}

/* ---- おわり・記録 ---- */
async function finish() {
  const before = mine().map(w => w.pts), { nudge: _a, nudgeAt: _b, nudgeN: _c, ...w } = W; $('#nudge').classList.remove('on'); $('#toast').classList.remove('on');
  Object.assign(w, { end: W.pts.at(-1).t, reached: W.phase !== 'out', fresh: newRatio(W.pts, before), phase: 'done' });
  try { await walks.put(w); } catch { toast('記録を保存できませんでした。端末の空き容量を確かめてください。'); return; }
  navigator.storage?.persist?.().catch(() => {}); // 端末に勝手に消されにくくする
  past.push(w); home(); openPage(() => report(w, true));
}
function openPage(f) { page.hidden = false; page.scrollTop = 0; $('#app').inert = true; f(); }
// ページの中身が入れかわるたびに、見出しへ移る（入力中は動かさない）
new MutationObserver(() => { if (!page.hidden && !page.contains(document.activeElement) && !$('#sheet').open) focusHead(page); }).observe(page, { childList: true });
addEventListener('keydown', e => { if (e.key === 'Escape' && !page.hidden && !$('#sheet').open) { e.preventDefault(); $('[data-a="back"],[data-b]', page)?.click(); } });
function closePage() { page.hidden = true; page.innerHTML = ''; $('#app').inert = false; if (!W && !offer) home(); else focusHead(panel); }
const trips = () => openTrips(page, closePage);
const duo = () => openDuo(page, closePage);
const bar = t => `<div class="bar"><button class="x" data-a="back" aria-label="もどる">${icon.back}</button>${t}</div>`;
const MON = '一二三四五六七八九'.split('').concat('十', '十一', '十二');
async function log() {
  const l = mine().slice().reverse(), sum = l.reduce((s, w) => s + pathLength(w.pts), 0), tr = doneTrips().reverse(), all = [...l.map(w => ({ t: w.start, w })), ...tr.map(t => ({ t: new Date(...t.date.split('-').map((v, i) => v - (i === 1))).getTime(), t2: t }))].sort((a, b) => b.t - a.t), months = new Map();
  for (const x of all) { const d = new Date(x.t), k = `${d.getFullYear()}-${d.getMonth()}`; (months.get(k) ?? months.set(k, []).get(k)).push(x); }
  const year = new Date().getFullYear(), card = x => x.w ? `<button data-i="${l.indexOf(x.w)}"><canvas></canvas><b>${esc(x.w.dest.name)}</b><span>${dateJa(x.t)}、${km(pathLength(x.w.pts))}</span></button>` : `<button data-t="${tr.indexOf(x.t2)}"><span class="pic"></span><b>${esc(x.t2.name)}</b><span>${dateJa(x.t)}、お出かけ</span></button>`;
  const head = (k, xs) => { const [y, m] = k.split('-').map(Number), ws = xs.filter(x => x.w).map(x => x.w), d = ws.reduce((s, w) => s + pathLength(w.pts), 0), nw = d ? ws.reduce((s, w) => s + pathLength(w.pts) * w.fresh, 0) / d : 0, q = [...ws.flatMap(w => w.odai), ...xs.filter(x => x.t2).flatMap(x => x.t2.stops.flatMap(s => s.odai))].filter(o => o.done).length; return `<h2>${y === year ? '' : `${y}年`}${MON[m]}月</h2><p class="sum">${[ws.length && `${km(d)}歩いて、${Math.round(nw * 100)}%がはじめての道`, q && `お題を${q}つ`].filter(Boolean).join('。')}</p>`; };
  page.scrollTop = 0; page.innerHTML = `<div class="wrap">${bar('')}<h1>${l.length ? `${l.length > 99 ? l.length : kanji(l.length)}回で、${km(sum)}` : all.length ? 'お出かけの記録' : 'まだ記録がありません'}</h1>${all.length ? '' : '<p>一度歩くと、ここに道の形が残ります。</p><button class="go" data-a="back">札を引きに行く</button>'}
  ${l.length ? '<button class="mine" data-a="atlas" aria-label="自分の地図をひらく"><canvas></canvas><span class="tab">自分の地図をひらく</span></button><p id="cov"></p>' : ''}${l.length && !set.demo ? '<a class="osm" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>' : ''}${[...months].map(([k, xs]) => `<section class="month">${head(k, xs)}<div class="list">${xs.map(card).join('')}</div></section>`).join('')}
  <section class="keep"><h2>記録の引っ越し</h2><p>記録と写真は、この端末の中だけにあります。機種を変える前や、念のために、一つのファイルへ書き出せます。ファイルには家の場所が分かる道も入るので、人には渡さないでください。</p><div class="row"><button class="sub" data-a="out" ${past.length || doneTrips().length ? '' : 'disabled'}>記録を書き出す</button><label class="sub file" style="position:relative">記録を読み込む<input type="file" id="in" accept=".json,application/json"></label></div></section></div>`;
  on('back', closePage, page); on('atlas', () => openAtlas(page, log, mine(), townOf), page); on('out', exportAll, page);
  $('#in', page).onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const r = await unpack(f); past = (await walks.all()).sort((a, b) => a.start - b.start); await log(); toast(r.walks + r.trips ? `散歩${r.walks}回、お出かけ${r.trips}回を読み込みました。` : '新しい記録はありませんでした。'); } catch (x) { toast(x.message); e.target.value = ''; } };
  $$('[data-i]', page).forEach(b => { const w = l[+b.dataset.i]; b.onclick = () => report(w); }); lazy($$('[data-i]', page), b => { const w = l[+b.dataset.i]; townOf(w.pts[0], w.demo).then(t => thumb($('canvas', b), w.pts, t, page, { marks: w.reached ? [{ ...w.dest, name: '' }] : [] })); });
  $$('[data-t]', page).forEach(async b => { const t = tr[+b.dataset.t]; b.onclick = () => openTrips(page, log, t, true); const p = t.stops.flatMap(s => s.odai.flatMap(o => o.photos))[0]; const u = p && await photoURL(p); if (u) $('.pic', b).innerHTML = `<img src="${u}" alt="">`; else $('.pic', b).innerHTML = sign('foot'); });
  if (l.length) { const a = areas(mine())[0], t = await townOf(a.at, set.demo), c = $('.mine canvas', page); if (!c) return; thumb(c, a.walks.map(w => w.pts), t, page, { pad: .14, marks: a.walks.filter(w => w.reached).map(w => w.dest) }); $('#cov', page).textContent = coverText(coverage(a.at, a.walks, t)); }
}
// 記録が何百とあっても、見えたものから描く
function lazy(els, f) { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); f(e.target); } }), { root: page, rootMargin: '300px' }); els.forEach(e => io.observe(e)); }
async function exportAll(b) {
  b.disabled = true; const was = b.textContent; b.textContent = 'まとめています';
  try { const d = new Date(), blob = await pack(); await saveFile(new File([blob], `maigofuda-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.json`, { type: 'application/json' })); } catch (e) { if (e.name !== 'AbortError') toast(e.say ?? '書き出せませんでした。もう一度押してください。'); } b.disabled = false; b.textContent = was;
}
async function saveFile(f) {
  if (framed) { const dl = await self.claude?.use?.('downloads').catch(() => null); if (!dl) throw Object.assign(new Error(), { say: 'ここでは保存できません。' }); return dl.save({ filename: f.name, data: f }); }
  const url = URL.createObjectURL(f), a = Object.assign(document.createElement('a'), { href: url, download: f.name }); a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000);
}
async function report(w, fresh) {
  const town = await townOf(w.pts[0], w.demo);
  const src = await Promise.all(w.odai.map(o => Promise.all(o.photos.map(photoURL)))), p = Math.round(w.fresh * 100), mins = Math.max(1, Math.round((w.end - w.start) / 60000)), got = w.odai.filter(o => o.done).length;
  page.scrollTop = 0; page.innerHTML = `<div class="wrap">${bar(`${dateJa(w.start)}の散歩`)}<canvas class="shot bleed" style="height:min(56vh,440px)"></canvas>${!w.demo && town ? '<a class="osm" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>' : ''}<h1>${esc(w.dest.name)}${w.reached ? 'まで行って、帰ってきた' : 'をめざして、途中まで'}</h1>
  <div class="nums"><div><b>${km(pathLength(w.pts)).replace(/(k?m)$/, '<small>$1</small>')}</b><span>歩いた道</span></div><div><b>${mins}<small>分</small></b><span>かかった時間</span></div><div><b>${p}<small>%</small></b><span>はじめての道</span></div></div>
  <button class="go" data-a="share">一枚の絵にする</button>${w.odai.length ? `<h2>お題、${w.odai.length}つのうち${got}つ</h2>` : ''}<div class="found">${w.odai.map((o, i) => `<article>${sign(o.icon, o.done, false, o.text)}<div><h3>${esc(o.text)}</h3>${o.note ? `<p>${esc(o.note)}</p>` : ''}</div>${src[i].length ? `<div class="full">${src[i].map(s => `<img src="${s}" alt="${esc(o.text)}">`).join('')}</div>` : ''}</article>`).join('')}</div><button class="sub" data-a="del">この記録を消す</button></div>`;
  thumb($('.shot', page), w.pts, town, page, { pad: .14, marks: [...(w.reached ? [{ ...w.dest, big: true }] : []), { ...w.pts[0], kind: 'home', name: 'うち' }] }); on('back', fresh ? closePage : log, page); on('share', () => share(w, town), page);
  on('del', async () => { if (await ask('この記録を消しますか', '道と写真が消えます。元には戻せません。', '消す')) { await dropPhotos(w.odai.flatMap(o => o.photos)); await walks.del(w.id); past = past.filter(x => x.id !== w.id); log(); } }, page);
}
async function share(w, town) {
  let url, blob, n = 0;
  openSheet(`${sheetHead('一枚の絵にする')}<img class="sharepic" alt="共有する絵の見本" width="1080" height="1350"><b id="tl">出発点と到着点を隠す広さ</b><div class="seg" role="group" aria-labelledby="tl">${[100, 200, 300, 500].map(r => `<button data-r="${r}" aria-pressed="${r === set.trim}">${r}m</button>`).join('')}</div><p class="note">家が分からないように、両はしの道を描きません。日付と時刻も入りません。</p><label class="row" style="min-height:44px"><b>行き先の名前を入れる</b><input type="checkbox" id="nm" ${set.showName ? 'checked' : ''} style="width:26px;height:26px;accent-color:var(--blue)"></label><div class="btns"><button class="go" data-go disabled>${navigator.canShare && !framed ? '共有する' : '保存する'}</button></div>`, s => {
    const make = async () => { const k = ++n; const b = await sharePicture(w, town, { trim: set.trim, name: set.showName, credit: !w.demo && !!town }); if (k !== n || !s.open) return; blob = b; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b); $('.sharepic', s).src = url; $('[data-go]', s).disabled = false; };
    $$('[data-r]', s).forEach(b => b.onclick = () => { setKeep({ trim: +b.dataset.r }); $$('[data-r]', s).forEach(x => x.setAttribute('aria-pressed', x === b)); make(); }); $('#nm', s).onchange = e => { setKeep({ showName: e.target.checked }); make(); };
    $('[data-go]', s).onclick = async () => {
      const f = new File([blob], 'maigofuda.jpg', { type: 'image/jpeg' });
      try { if (!framed && navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] }); else await saveFile(f); } catch (e) { if (e.name !== 'AbortError') toast(e.say ?? '保存できませんでした。もう一度押してください。'); }
    }; make();
  }, () => url && URL.revokeObjectURL(url));
}

/* ---- 地図をさわる ---- */
$('#map').addEventListener('pointerup', e => { if (!W?.demo || !walker || W.phase === 'arrive') return; const r = e.target.getBoundingClientRect(); walker.go(map.world(e.clientX - r.left, e.clientY - r.top), 0); walker.paused = false; controls(); clearTimeout(walker.ret); walker.free = true; });
setInterval(() => { if (walker && walker.free && !walker.paused && !walker.path.length && W && W.phase !== 'arrive' && !W.back) { walker.free = false; head(); } }, 900);
addEventListener('resize', () => { fitName(); lift(); aim(true); });

/* ---- はじまり ---- */

map.size(); await loadToday();
try { past = (await walks.all()).sort((a, b) => a.start - b.start); } catch { past = []; }
if (W && W.pts?.length) { set.demo = !!W.demo; resume(); } else home();
aim(true); started = true;
if ('serviceWorker' in navigator && !framed && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
