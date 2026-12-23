// お題を一つひらく画面。散歩とお出かけの両方から使う。
import { $, $$, esc, kanji } from './util.js';
import { addPhoto, photoURL, dropPhotos } from './store.js';
import { sign, icon } from './pen.js';
import { justDone, takeFresh } from './feel.js';
import { toast, openSheet, sheetHead } from './ui.js';
export async function openQuest(o, { title, keep, back, swap }) {
  const src = await Promise.all(o.photos.map(photoURL)), left = o.n - o.photos.length, again = () => openQuest(o, { title, keep, back, swap });
  openSheet(`${sheetHead(title)}<div class="big">${sign(o.icon, o.done, takeFresh(o), o.text)}</div><h2>${esc(o.text)}</h2>${o.tip ? `<p>${esc(o.tip)}</p>` : ''}${src.length ? `<div class="ph">${src.map((s, k) => `<figure><img src="${s}" alt="${k + 1}枚目の写真"><button class="x" data-d="${k}" aria-label="${k + 1}枚目を消す">${icon.close}</button></figure>`).join('')}</div>` : ''}
  <label class="go file ${left <= 0 ? 'line' : ''}">${icon.cam}${left <= 0 ? 'もう一枚撮る' : o.n > 1 ? `撮る（あと${kanji(left)}つ）` : '撮る'}<input type="file" id="cam" accept="image/*" capture="environment"></label>
  <label for="memo"><b>ひとこと</b></label><textarea id="memo" rows="2" maxlength="140" placeholder="見つけたもの、思ったこと">${esc(o.note)}</textarea>
  <div class="row">${!swap || o.done ? '<span></span>' : '<button class="sub" data-s>別のお題にする</button>'}<button class="sub" data-t>${o.done ? '済を取り消す' : '撮らずに、済にする'}</button></div>`, s => {
    $('#cam', s).onchange = async e => { if (!e.target.files[0]) return; try { o.photos.push(await addPhoto(e.target.files[0])); if (o.photos.length >= o.n && !o.done) { o.done = true; justDone(o); } keep(); if (s.open && s.contains(e.target)) again(); else if (!s.open) back(); } catch (x) { toast(x.message); } }; // 保存の途中で閉じられたら、開きなおさない
    $('#memo', s).oninput = e => { o.note = e.target.value; keep(false); }; $('#memo', s).onchange = () => keep();
    $$('[data-d]', s).forEach(b => b.onclick = async () => { await dropPhotos(o.photos.splice(+b.dataset.d, 1)); if (!o.photos.length) o.done = false; keep(); again(); });
    $('[data-t]', s).onclick = () => { o.done = !o.done; if (o.done) justDone(o); keep(); s.close(); };
    const sw = $('[data-s]', s); if (sw) sw.onclick = async () => { await dropPhotos(o.photos); Object.assign(o, swap(), { photos: [], note: '', done: false }); keep(); again(); };
  }, back);
}
