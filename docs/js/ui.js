import { $, esc } from './util.js';
import { icon } from './pen.js';
// 画面が切りかわったら、読み上げとキーボードの位置を新しい見出しへ移す
export function focusHead(root) { const h = root.querySelector('h1,h2'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
let tt;
export function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3600); }
const sheet = () => $('#sheet');
export function openSheet(html, bind, onclose) {
  const s = sheet(); s.innerHTML = `<div class="in">${html}</div>`; s.onclick = e => { if (e.target === s || e.target.closest('[data-close]')) s.close(); }; s.onclose = () => { s.innerHTML = ''; onclose?.(); };
  if (!s.open) s.showModal(); s.scrollTop = 0; bind?.(s); return s;
}
export const sheetHead = t => `<div class="head"><b>${esc(t)}</b><button class="x" data-close aria-label="閉じる">${icon.close}</button></div>`;
export function ask(title, body, yes) {
  return new Promise(r => { let a = false; openSheet(`<h2>${esc(title)}</h2><p>${esc(body)}</p><div class="btns"><button class="go" data-y>${esc(yes)}</button><button class="go line" data-close>つづける</button></div>`, s => $('[data-y]', s).onclick = () => { a = true; s.close(); }, () => r(a)); });
}
