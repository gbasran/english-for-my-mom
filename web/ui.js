// Small things every screen uses.
import { T, inEnglish } from './english.js';
import { HELP } from './help.js';
import { isSounding, play, speak, stop } from './sound.js';
export { HELP, T, inEnglish };
export const $ = id => document.getElementById(id);
export function make(tag, cls, ...kids) { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter(k => k != null && k !== '')); return e; }
export const button = (label, press, cls = '') => { const b = make('button', cls, label); b.type = 'button'; b.onclick = press; return b; };
// The one gold button of a screen.
export const gold = (label, press) => button(label, press, 'gold');
export const pa = (text, cls = '') => make('p', cls, text);
export const en = (text, cls = '', tag = 'p') => { const e = make(tag, 'en ' + cls, text); e.lang = 'en'; return e; };
export const both = (punjabi, english) => inEnglish ? english : punjabi;
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const picUrl = id => id.startsWith('own-') ? 'api/file?name=' + id : 'pics/' + id + '.webp';
export const sayUrl = (lesson, name) => lesson.startsWith('own-') ? 'api/file?name=' + lesson + '-' + name : 'say/' + lesson + '-' + name + '.mp3';
export function picture(id, cls = '') { const i = make('img', 'pic ' + cls); i.src = picUrl(id); i.alt = ''; i.decoding = 'async'; i.width = 1080; i.height = 720; return i; }

export async function api(job, body, more) {
  const r = await fetch('api/' + job, body ? { method: 'POST', body: JSON.stringify(body), ...more } : {});
  if (!r.ok) throw Object.assign(new Error(job), { status: r.status });
  return r.json();
}
export const sendSound = (item, tries, pcm, review) => post('api/say?item=' + encodeURIComponent(item) + '&try=' + tries + (review ? '&review' : ''), pcm);
export const sendQuestion = (screen, pcm) => post('api/ask?screen=' + screen, pcm);
async function post(url, pcm) {
  const r = await fetch(url + (inEnglish ? '&english' : ''), { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: pcm.buffer, signal: AbortSignal.timeout(25_000) });
  if (!r.ok) throw Object.assign(new Error('say'), { status: r.status });
  return r.json();
}

let helpFor = 'home';
export function show(name, help = name) {
  stop(); for (const m of document.querySelectorAll('main')) m.hidden = m.id !== name;
  $('sheet').hidden = true; $('help').hidden = !HELP[help]; helpFor = help; document.body.dataset.screen = name; scrollTo(0, 0);
}
export const setHelp = h => { helpFor = h; $('help').hidden = !HELP[h]; };
export const helpNow = () => helpFor;
// One of Amrita's short lines. Answers false when something else was heard before it ended.
export const tell = name => inEnglish ? speak(HELP[name].en) : play('say/help-' + name + '.mp3?2'); // the number goes up when a line was spoken anew, or her phone keeps the old one for a week
// Nobody is speaking, and nothing lies over the screen.
export const isCalm = inSheet => !isSounding() && !document.hidden && $('allow').hidden && (inSheet || $('sheet').hidden);
// Nothing happens for a while: the button that goes on begins to glow, and Amrita says what to do. Twice, then she leaves her in peace.
export function nudge(b, name, after = 9000) {
  let since = Date.now(), left = 2;
  const touched = () => { since = Date.now(); }, clock = setInterval(() => {
    if (!b.isConnected || b.closest('main')?.hidden || b.classList.contains('over')) { clearInterval(clock); return removeEventListener('pointerdown', touched, true); }
    if (!isCalm()) since = Date.now();
    if (Date.now() - since < after) return;
    b.classList.add('here'); since = Date.now(); if (left-- > 0) tell(name); else { clearInterval(clock); removeEventListener('pointerdown', touched, true); }
  }, 400);
  addEventListener('pointerdown', touched, true); return b;
}
export function openSheet(...kids) { $('sheet').replaceChildren(make('div', 'cloth', ...kids, button(T('ਠੀਕ ਹੈ'), closeSheet, 'quiet'))); $('sheet').hidden = false; }
export function closeSheet() { $('sheet').hidden = true; stop(); }
$('sheet').onclick = e => { if (e.target === $('sheet')) closeSheet(); };
