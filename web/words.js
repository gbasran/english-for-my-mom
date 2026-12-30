// English words she can press. Under each one its sound in Gurmukhi letters, until she has said the word right often enough.
import { T, button, en, make, openSheet, pa } from './ui.js';
import { seam } from './stitch.js';
import { speak } from './sound.js';
const ENOUGH = 4; let sounds = {}, known = {}; try { known = JSON.parse(localStorage.getItem('read') ?? '{}'); } catch {}
fetch('sounds.json').then(r => r.json()).then(s => { sounds = s; for (const e of document.querySelectorAll('.word[data-w]')) hint(e); }).catch(() => {});
export const key = w => w.toLowerCase().replaceAll('’', "'").replace(/^[^a-z]+|[^a-z]+$/g, '');
export const find = w => sounds[key(w)];
const hint = e => { const s = find(e.dataset.w), small = e.querySelector('small'); if (small) small.textContent = s && (known[key(e.dataset.w)] ?? 0) < ENOUGH ? s[0] : ''; };
export function saidRight(words) { for (const w of words) { const k = key(w); if (k) known[k] = Math.min(99, (known[k] ?? 0) + 1); } try { localStorage.setItem('read', JSON.stringify(known)); } catch {} }

export function wordCard(w, listen) {
  const s = find(w), clean = w.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '');
  openSheet(en(clean, 'huge'), s && pa(s[0], 'sound'), s && pa(s[1], 'lead'), make('div', 'pair', button(T('ਸੁਣੋ'), () => listen ? listen(clean) : speak(clean), 'patch'), button(T('ਹੌਲੀ ਸੁਣੋ'), () => listen ? listen(clean) : speak(clean, { slow: true }), 'patch')));
  if (!listen) speak(clean);
}
// A sentence as separate words. dress(result) shows word by word what was right.
export function sentence(text, { size = '', listen } = {}) {
  const box = make('div', 'sentence ' + size); box.lang = 'en';
  const tiles = [];
  for (const raw of text.split(/\s+/)) {
    if (!/[A-Za-z0-9]/.test(raw)) { box.append(make('span', 'mark', raw)); continue; }
    const w = make('button', 'word', make('b', '', raw), seam(raw.length), make('small')); w.type = 'button'; w.dataset.w = raw; hint(w); w.querySelector('small').lang = 'pa';
    w.onclick = () => wordCard(raw, listen); tiles.push(w); box.append(w);
  }
  return { box, tiles, plain() { for (const t of tiles) { t.classList.remove('right', 'wrong'); t.querySelector('i')?.remove(); } box.classList.remove('mended'); },
    dress(words) { tiles.forEach((t, i) => { const w = words[i]; if (!w) return; t.style.setProperty('--i', i); t.classList.toggle('right', w.ok); t.classList.toggle('wrong', !w.ok); t.querySelector('i')?.remove(); if (!w.ok && w.heard) t.prepend(make('i', '', w.heard)); }); box.classList.toggle('mended', words.some(w => !w.ok && w.heard)); } };
}
