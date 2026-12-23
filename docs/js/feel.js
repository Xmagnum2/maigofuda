// 手ざわり。音は初期オフ。音源ファイルは持たず、その場で合成する。
import { load, save } from './store.js';
let ac, on = load('sound', false);
export const soundOn = () => on;
export function setSound(v) { on = v; save('sound', v); if (v) play('knock'); }
const still = matchMedia('(prefers-reduced-motion:reduce)');
export const calm = () => still.matches;
function tone(f, t, dur, vol, type = 'sine', to) { const o = ac.createOscillator(), g = ac.createGain(), at = ac.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, at); if (to) o.frequency.exponentialRampToValueAtTime(to, at + dur * .6); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + .004); g.gain.exponentialRampToValueAtTime(.0001, at + dur); o.connect(g).connect(ac.destination); o.start(at); o.stop(at + dur + .02); }
function noise(t, dur, vol, freq) { const n = Math.floor(ac.sampleRate * dur), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = .8; g.gain.value = vol; s.connect(f).connect(g).connect(ac.destination); s.start(ac.currentTime + t); }
const S = {
  knock: () => { tone(820, 0, .09, .16, 'triangle', 520); noise(0, .04, .22, 1900); }, // 木札が当たる
  flip: () => { noise(0, .12, .12, 2600); tone(640, .3, .1, .14, 'triangle', 430); noise(.3, .04, .2, 1700); },
  stamp: () => { tone(150, 0, .16, .4, 'sine', 62); noise(0, .06, .3, 500); },
  arrive: () => { tone(587.33, 0, 1.3, .13); tone(1174.66, 0, .7, .035); tone(880, .16, 1.7, .13); tone(1760, .16, .8, .03); }, // レ・ラ
};
const BUZZ = { knock: 8, flip: [6, 60, 12], stamp: 40, arrive: [90, 60, 90] };
export function play(k) {
  try { navigator.vibrate?.(BUZZ[k]); } catch { /* 振動できない端末 */ }
  if (!on) return; try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); S[k](); } catch { /* 音が出せない環境では黙って続ける */ }
}
// 「たった今済んだ」お題だけ、判子を押す動きを一度見せる
const fresh = new WeakSet();
export const justDone = o => { fresh.add(o); play('stamp'); };
export const takeFresh = o => { const v = fresh.has(o); fresh.delete(o); return v; };
