// お出かけ。行く場所を先に並べておくと、着いた場所ごとにお題が届く。
// 展望台の上と下のように、位置情報では分けられない場所があるので「着いた」は手で押す。
import { $, $$, esc, kanji } from './util.js';
import { load, save, addPhoto, photoURL, dropPhotos } from './store.js';
import { SPOT, forSpot, DUO } from './odai.js';
import { shuffle } from './util.js';
import { sign, icon, placeSvg } from './pen.js';
import { toast, ask } from './ui.js';
import { openQuest } from './quest.js';
import { play, takeFresh } from './feel.js';
const WD = '日月火水木金土', ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => ymd(new Date());
const day = s => { const [y, m, d] = s.split('-').map(Number), t = new Date(y, m - 1, d); return `${m}月${d}日（${WD[t.getDay()]}）`; };
const all = () => load('trips', []), put = t => { const l = all().filter(x => x.id !== t.id); save('trips', [...l, t].sort((a, b) => a.date < b.date ? -1 : 1)); };
export const tripToday = () => all().find(t => !t.done && t.date === today());
export const doneTrips = () => all().filter(t => t.done);
// 今日の札を、今日のお出かけに加える
export function planStop({ title, ...s }) {
  const t = tripToday() ?? { id: String(Date.now()), name: title.slice(0, 24), date: today(), two: false, stops: [] }; if (!t.stops.some(x => x.name === s.name && x.own === s.own)) { if (t.stops.length >= 10) t.stops.pop(); t.stops.push({ ...s, name: s.name.slice(0, 24) }); } put(t); return t;
}
const fresh = o => ({ ...o, photos: [], note: '', done: false });
function deal(t, s) { // 着いた瞬間に配る
  const used = t.stops.flatMap(x => (x.odai ?? []).map(o => o.text));
  if (t.two) return shuffle(DUO.filter(x => !used.includes(x))).slice(0, 2).map(text => fresh({ icon: 'eye', text, tip: '', n: 1 }));
  return [fresh(s.own ? { icon: s.icon ?? 'eye', text: s.own, tip: s.tip ?? '', n: 1 } : forSpot(s, used, t.name))];
}
const head = t => `<div class="bar"><button class="x" data-a="back" aria-label="もどる">${icon.back}</button>${t}</div>`;

export function openTrips(page, close, first, direct) {
  const on = (a, f) => $$(`[data-a="${a}"]`, page).forEach(b => b.onclick = () => f(b)), top = () => { page.scrollTop = 0; };
  function list() {
    const l = all(), next = l.filter(t => !t.done), old = l.filter(t => t.done).reverse(), li = t => `<li><button data-id="${t.id}"><span class="when">${day(t.date)}${t.date === today() && !t.done ? '、今日' : ''}</span><b>${esc(t.name)}</b><span class="via">${t.stops.map(s => esc(s.name)).join('、')}</span></button></li>`;
    page.innerHTML = `<div class="wrap">${head('')}<h1>お出かけ</h1>${l.length ? '' : '<p>行く場所を先に並べておくと、当日、着いた場所ごとにお題が届きます。お題の中身は、着くまで見えません。</p>'}<button class="go" data-a="new">予定をつくる</button>${next.length ? `<ul class="trips">${next.map(li).join('')}</ul>` : ''}${old.length ? `<h2>行ってきた</h2><ul class="trips">${old.map(li).join('')}</ul>` : ''}</div>`;
    top(); on('back', close); on('new', () => edit(null)); $$('[data-id]', page).forEach(b => b.onclick = () => { const t = all().find(x => x.id === b.dataset.id); t.done ? album(t) : run(t); });
  }
  function edit(t) {
    const isNew = !t; t = structuredClone(t ?? { id: String(Date.now()), name: '', date: today(), two: false, stops: [{ name: '', kind: 'any', own: '' }, { name: '', kind: 'any', own: '' }] });
    const row = (s, i) => `<li class="stop" data-i="${i}"><div class="row nowrap"><input class="txt" id="sn${i}" aria-label="${i + 1}か所目の名前" maxlength="24" value="${esc(s.name)}" placeholder="${['展望デッキ', '川沿いの道', '喫茶店'][i % 3]}"><button type="button" class="x" data-up aria-label="${i + 1}か所目を一つ前へ" ${i ? '' : 'disabled'}>${icon.up}</button><button type="button" class="x" data-rm aria-label="${i + 1}か所目を消す" ${t.stops.length > 1 ? '' : 'disabled'}>${icon.close}</button></div>
      <div class="two" ${t.two ? 'hidden' : ''}><select class="txt" id="sk${i}" aria-label="${i + 1}か所目の種類">${Object.entries(SPOT).map(([k, v]) => `<option value="${k}" ${k === s.kind ? 'selected' : ''}>${v}</option>`).join('')}</select>${t.two ? '' : `<input class="txt" id="so${i}" aria-label="${i + 1}か所目のお題を自分で書く" maxlength="60" value="${esc(s.own)}" placeholder="お題はおまかせ">`}</div></li>`;
    const read = () => { t.name = $('#tn', page).value.trim(); t.date = $('#td', page).value || today(); $$('.stop', page).forEach((e, i) => { const s = t.stops[i]; s.name = $(`#sn${i}`, page).value.trim(); s.kind = $(`#sk${i}`, page).value; const o = $(`#so${i}`, page); if (o) s.own = o.value.trim(); }); };
    const draw = focus => {
      const y = page.scrollTop;
      page.innerHTML = `<form class="wrap">${head(isNew ? '予定をつくる' : '予定をなおす')}<label class="f"><b>どこへ行きますか</b><input class="txt" id="tn" required maxlength="24" value="${esc(t.name)}" placeholder="スカイツリー" autocomplete="off"></label><label class="f"><b>いつ</b><input class="txt" id="td" type="date" required value="${t.date}"></label>
      <div class="f"><b id="wl">だれと</b><div class="seg" role="group" aria-labelledby="wl"><button type="button" data-two="" aria-pressed="${!t.two}">ひとりで、みんなで</button><button type="button" data-two="1" aria-pressed="${t.two}">ふたりで、秘密のお題</button></div>${t.two ? '<p>着いた場所ごとに、二人へ別々のお題が届きます。相手のお題は見えません。</p>' : ''}</div>
      <div class="f"><b>回る順に、場所を入れる</b><ol class="stops">${t.stops.map(row).join('')}</ol>${t.stops.length < 10 ? `<button type="button" class="sub" data-a="add">場所をふやす</button>` : '<p>一度に入れられるのは十か所までです。</p>'}</div><button class="go">予定に入れる</button></form>`;
      page.scrollTop = y; if (focus) $(focus, page)?.focus();
      on('back', isNew ? list : () => run(all().find(x => x.id === t.id)));
      on('add', () => { read(); t.stops.push({ name: '', kind: 'any', own: '' }); draw(`#sn${t.stops.length - 1}`); });
      $$('[data-two]', page).forEach(b => b.onclick = () => { read(); t.two = !!b.dataset.two; draw(`[data-two="${b.dataset.two}"]`); });
      $$('.stop', page).forEach((e, i) => { $('[data-rm]', e).onclick = () => { read(); t.stops.splice(i, 1); draw(`#sn${Math.max(0, i - 1)}`); }; $('[data-up]', e).onclick = () => { read(); t.stops.splice(i - 1, 0, ...t.stops.splice(i, 1)); draw(`#sn${i - 1}`); }; });
      $('form', page).onsubmit = e => { e.preventDefault(); read(); const s = t.stops.filter(x => x.name); if (!s.length) { toast('場所を一つ以上入れてください。'); $('#sn0', page).focus(); return; } t.stops = s; put(t); run(t); };
    }; draw(); top();
  }
  async function run(t) {
    const at = t.stops.findIndex(s => !s.odai), started = at !== 0, early = t.date > today(), keepY = run.id === t.id ? page.scrollTop : 0; run.id = t.id;
    const src = await Promise.all(t.stops.map(s => Promise.all((s.odai ?? []).map(o => Promise.all(o.photos.map(photoURL)))))), keep = () => put(t), again = () => run(t);
    const quest = (s, i) => t.two ? pair(s, i) : `<button class="one" data-q="${i}">${sign(s.odai[0].icon, s.odai[0].done, takeFresh(s.odai[0]), s.odai[0].text)}<h3>${esc(s.odai[0].text)}</h3></button>${src[i][0].length ? `<div class="ph">${src[i][0].map(u => `<img src="${u}" alt="">`).join('')}</div>` : ''}`;
    const pair = (s, i) => `<div class="pairq">${s.odai.map((o, k) => `<div><b>${k ? 'ふたりめ' : 'ひとりめ'}</b>${s.open ? `<p class="ans1">${esc(o.text)}</p>` : `<button class="peek" data-pk="${i},${k}">押して見る</button>`}${src[i][k][0] ? `<img src="${src[i][k][0]}" alt="${k ? 'ふたりめ' : 'ひとりめ'}の写真">` : ''}${s.open ? '' : `<label class="go file ${o.photos.length ? 'line' : ''}">${icon.cam}${o.photos.length ? '撮りなおす' : '撮る'}<input type="file" id="tp${i}-${k}" accept="image/*" capture="environment" data-ph="${i},${k}"></label>`}</div>`).join('')}</div>${s.open ? '' : `<button class="go line" data-open="${i}" ${s.odai.every(o => o.photos.length) ? '' : 'disabled'}>${s.odai.every(o => o.photos.length) ? '写真を見せ合って、お題を明かす' : '二人とも撮ると、お題を明かせます'}</button>`}`;
    page.innerHTML = `<div class="wrap">${head(day(t.date))}<h1>${esc(t.name)}</h1>${early ? '<p>お題は、当日に着いてから届きます。</p>' : ''}<ol class="route">${t.stops.map((s, i) => `<li class="${s === run.landed ? 'landed ' : ''}${s.odai ? 'past' : i === at ? 'now' : 'later'}"><h2>${esc(s.name)}</h2>${s.odai ? quest(s, i) : i === at && !early ? '<button class="go" data-a="here">着いた</button><p>着いたら押してください。お題が届きます。</p>' : ''}${!s.odai && /^https:\/\//.test(s.map ?? '') ? `<a class="sub sk1" href="${esc(s.map)}" target="_blank" rel="noopener">地図アプリで場所を見る</a>` : ''}${i > at && at >= 0 && !early ? `<button class="sub sk1" data-jump="${i}">先にここへ着いた</button>` : ''}</li>`).join('')}</ol>
    ${at < 0 ? `<button class="go ${t.two && t.stops.some(s => !s.open) ? 'line' : ''}" data-a="end">アルバムにする</button>` : started ? '<button class="sub" data-a="end">残りは行かずに、アルバムにする</button>' : ''}<div class="row c">${started ? '' : '<button class="sub" data-a="edit">予定をなおす</button>'}<button class="sub" data-a="del">予定を消す</button></div></div>`;
    run.landed = null; page.scrollTop = keepY; const land = i => { const s = t.stops.splice(i, 1)[0], k = t.stops.findIndex(x => !x.odai); s.odai = deal(t, s); t.stops.splice(k < 0 ? t.stops.length : k, 0, s); keep(); play('arrive'); run.landed = s; run(t); };
    on('back', () => { run.id = null; list(); }); on('here', () => land(at)); $$('[data-jump]', page).forEach(b => b.onclick = () => land(+b.dataset.jump));
    $$('[data-q]', page).forEach(b => b.onclick = () => { const s = t.stops[+b.dataset.q]; openQuest(s.odai[0], { title: s.name, keep, back: again, swap: s.own ? null : () => forSpot(s, t.stops.flatMap(x => (x.odai ?? []).map(o => o.text)), t.name) }); });
    const cell = v => { const [i, k] = v.split(',').map(Number); return t.stops[i].odai[k]; };
    $$('[data-pk]', page).forEach(b => peek(b, cell(b.dataset.pk).text));
    $$('[data-ph]', page).forEach(f => f.onchange = async () => { if (!f.files[0]) return; const o = cell(f.dataset.ph); try { const id = await addPhoto(f.files[0]); await dropPhotos(o.photos); o.photos = [id]; o.done = true; keep(); run(t); } catch (e) { toast(e.message); } });
    $$('[data-open]', page).forEach(b => b.onclick = () => { t.stops[+b.dataset.open].open = true; keep(); run(t); });
    on('edit', () => { run.id = null; edit(t); }); on('del', () => remove(t));
    on('end', async () => { if (at >= 0 && !await ask('ここで終わりにしますか', '行かなかった場所は、アルバムに入りません。', '終わりにする')) return; t.done = true; t.stops = t.stops.filter(s => s.odai).map(s => ({ ...s, open: true })); keep(); run.id = null; album(t); });
  }
  async function remove(t) { if (!await ask(t.done ? 'このアルバムを消しますか' : 'この予定を消しますか', '写真も消えます。元には戻せません。', '消す')) return; await dropPhotos(t.stops.flatMap(s => (s.odai ?? []).flatMap(o => o.photos))); save('trips', all().filter(x => x.id !== t.id)); run.id = null; direct ? close() : list(); }
  async function album(t) {
    const src = await Promise.all(t.stops.map(s => Promise.all(s.odai.map(o => Promise.all(o.photos.map(photoURL)))))), n = src.flat(2).length;
    page.innerHTML = `<div class="wrap">${head(day(t.date))}<div class="cover"><div class="plate"><span class="pic1">${placeSvg(t.stops[0].kind === 'any' ? 'view' : t.stops[0].kind, t.name)}</span><span class="k">${kanji(t.stops.length)}か所</span><span class="n">${esc(t.name)}</span></div>${n ? `<img src="${src.flat(2).at(-1)}" alt="">` : ''}</div>${n ? '' : '<p>写真はありません。次は、お題の画面の「撮る」から残せます。</p>'}
    ${t.stops.map((s, i) => `<section class="spread"><h2>${esc(s.name)}</h2>${s.odai.map((o, k) => `<div class="q">${src[i][k].length ? `<div class="full">${src[i][k].map(u => `<img src="${u}" alt="${esc(o.text)}">`).join('')}</div>` : ''}<h3>${t.two ? `${k ? 'ふたりめ' : 'ひとりめ'}：` : ''}${esc(o.text)}</h3>${o.note ? `<p>${esc(o.note)}</p>` : ''}</div>`).join('')}</section>`).join('')}<button class="sub" data-a="del">このアルバムを消す</button></div>`;
    top(); fitPlate(page); on('back', direct ? close : list); on('del', () => remove(t));
  }
  if (typeof first === 'object' && first) first.done ? album(first) : run(first); else list();
}
export function peek(b, text) { // 押している間だけ見える
  const open = v => { b.classList.toggle('open', v); b.textContent = v ? text : '押して見る'; };
  b.onpointerdown = e => { b.setPointerCapture(e.pointerId); open(true); }; b.onpointerup = b.onpointercancel = b.onblur = () => open(false);
  b.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); open(true); } }; b.onkeyup = () => open(false); b.oncontextmenu = e => e.preventDefault();
}
export function fitPlate(root) { // 札の名前を、枠に入るいちばん大きな字にする。長い名前は二行に
  for (const n of $$('.plate .n', root)) { const two = [...n.textContent].length > 11; n.style.whiteSpace = two ? 'normal' : 'nowrap'; for (let s = n.closest('.mini') ? 34 : 66; s > 11; s--) { n.style.fontSize = s + 'px'; if (n.scrollHeight <= n.clientHeight + 1 && n.scrollWidth <= n.parentElement.clientWidth - 24) break; } }
}
