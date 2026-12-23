// ふたりで当てる。通信は使わない。同じ合言葉から、二台が同じ「配り」を作る。
import { $, $$, esc, kanji } from './util.js';
import { dealDuo } from './odai.js';
import { load, save, addPhoto, photoURL, dropPhotos } from './store.js';
import { icon } from './pen.js';
import { toast } from './ui.js';
import { peek } from './trips.js';
import { play } from './feel.js';
const norm = s => s.normalize('NFKC').trim().replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96)).toLowerCase();
export function openDuo(page, close) {
  let d = load('duo', null), who = 0;
  const keep = () => save('duo', d), head = t => `<div class="bar"><button class="x" data-a="back" aria-label="もどる">${icon.back}</button>${t}</div>`;
  const quit = async () => { if (d) await dropPhotos(d.items.map(i => i.photo).filter(Boolean)); d = null; save('duo', null); render(); };
  const on = (a, f) => $$(`[data-a="${a}"]`, page).forEach(b => b.onclick = () => f(b));
  async function render() {
    page.scrollTop = 0;
    if (!d) {
      page.innerHTML = `<div class="wrap">${head('')}<h1>ふたりで当てる</h1><p>それぞれに秘密のお題が三つ。写真を撮って、あとで見せ合い、相手のお題を当てます。二台のスマホで遊びます。</p>
      <form class="secret" id="f"><h2><label for="code">合言葉を決める</label></h2><p>二人とも同じ言葉を入れてください。</p><input class="txt code" id="code" maxlength="12" autocomplete="off" required placeholder="例：らむね">
      <h2>どちらの番号にする？</h2><div class="seg" role="group" aria-label="番号"><button type="button" data-w="0" aria-pressed="true">一番</button><button type="button" data-w="1" aria-pressed="false">二番</button></div><p>二人で、ちがう番号を選びます。</p><button class="go">お題を受けとる</button></form></div>`;
      $$('[data-w]', page).forEach(b => b.onclick = () => { who = +b.dataset.w; $$('[data-w]', page).forEach(x => x.setAttribute('aria-pressed', x === b)); });
      $('#f', page).onsubmit = e => { e.preventDefault(); const code = norm($('#code', page).value); if (!code) return; d = { code, player: who, phase: 'hunt', at: 0, items: dealDuo(code, who).map(x => ({ ...x, photo: null, guess: null })) }; keep(); render(); };
    } else if (d.phase === 'hunt') {
      const n = d.items.filter(i => i.photo).length, src = await Promise.all(d.items.map(i => i.photo ? photoURL(i.photo) : ''));
      page.innerHTML = `<div class="wrap">${head(`合言葉「${esc(d.code)}」、${d.player ? '二番' : '一番'}`)}<h1>秘密のお題</h1><p>押している間だけ見えます。相手に気づかれないように撮ってください。</p>
      ${d.items.map((it, i) => `<section class="secret"><button class="peek" data-i="${i}" aria-label="${kanji(i + 1)}つ目のお題。押している間だけ表示">押して見る</button>${it.photo ? `<img class="duo-pic" src="${src[i]}" alt="${kanji(i + 1)}つ目の写真">` : ''}<label class="go file ${it.photo ? 'line' : ''}">${icon.cam}${it.photo ? '撮りなおす' : '撮る'}<input type="file" accept="image/*" capture="environment" id="duo${i}" data-p="${i}"></label></section>`).join('')}
      <button class="go" data-a="show" ${n ? '' : 'disabled'}>${n < 3 && n ? `${kanji(n)}枚で見せ合う` : '見せ合う'}</button><button class="sub" data-a="quit">やめて、写真を消す</button></div>`;
      $$('.peek', page).forEach(b => peek(b, d.items[+b.dataset.i].answer));
      $$('[data-p]', page).forEach(f => f.onchange = async () => { if (!f.files[0]) return; const it = d.items[+f.dataset.p]; try { const id = await addPhoto(f.files[0]); if (it.photo) await dropPhotos([it.photo]); it.photo = id; keep(); const y = page.scrollTop; await render(); page.scrollTop = y; } catch (e) { toast(e.message); } });
      on('show', () => { d.phase = 'pass'; d.at = d.items.findIndex(i => i.photo); keep(); render(); }); on('quit', quit);
    } else if (d.phase === 'pass') {
      page.innerHTML = `<div class="wrap">${head('')}<h1>この画面を、相手に見せてください</h1><p>写真を見て、何のお題だったかを四つから選んでもらいます。答えるのは相手です。</p><button class="go" data-a="go">渡した</button></div>`; on('go', () => { d.phase = 'guess'; keep(); render(); });
    } else if (d.phase === 'guess') {
      const it = d.items[d.at], next = d.items.findIndex((x, i) => i > d.at && x.photo), src = await photoURL(it.photo), done = it.guess !== null;
      page.innerHTML = `<div class="wrap">${head('')}<img class="duo-pic" src="${src}" alt="相手が撮った写真"><h1>${done ? it.guess === it.answer ? '当たり' : 'はずれ' : '何のお題でしょう'}</h1><div class="ans">${it.choices.map(c => `<button ${done ? 'disabled style="opacity:1"' : ''} class="${done ? c === it.answer ? 'ok' : c === it.guess ? 'ng' : '' : ''}">${esc(c)}</button>`).join('')}</div>${done ? `<button class="go" data-a="next">${next < 0 ? '結果を見る' : '次の写真'}</button>` : ''}</div>`;
      $$('.ans button', page).forEach((b, i) => b.onclick = () => { it.guess = it.choices[i]; play(it.guess === it.answer ? 'arrive' : 'stamp'); keep(); render(); }); on('next', () => { if (next < 0) d.phase = 'end'; else d.at = next; keep(); render(); });
    } else {
      const p = d.items.filter(i => i.photo), ok = p.filter(i => i.guess === i.answer).length, src = await Promise.all(p.map(i => photoURL(i.photo)));
      page.innerHTML = `<div class="wrap">${head('')}<h1>${kanji(p.length)}枚のうち、${ok ? kanji(ok) + '枚当てられた' : '一枚も当てられなかった'}</h1><p>${ok === p.length ? '全部見抜かれました。' : ok ? 'ばれた写真と、ばれなかった写真。' : '完全に隠しきりました。'}相手のスマホでも、同じように当ててください。</p><div class="found">${p.map((i, k) => `<article style="grid-template-columns:1fr"><div class="full"><img src="${src[k]}" alt=""></div><h3>${esc(i.answer)}</h3>${i.guess === i.answer ? '<p>当てられた</p>' : `<p>相手の答え：${esc(i.guess)}</p>`}</article>`).join('')}</div><button class="go" data-a="quit">写真を消して、もう一度遊ぶ</button></div>`; on('quit', quit);
    }
    on('back', close);
  }
  render();
}
