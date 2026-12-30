// The way through the app. The home screen always knows the next thing, so she never has to choose.
import { $, T, api, both, button, en, gold, inEnglish, make, nudge, pa, picUrl, picture, show, openSheet } from './ui.js';
import { translatePage } from './english.js';
import { closeMic, speak } from './sound.js';
import { COLOURS, star } from './stitch.js';
import { leave, runCheck, runLesson } from './lesson.js';
import { finish, inCall, pocket, startCall } from './call.js';
import { sentence } from './words.js';
import './guide.js';

const STEPS = ['ਮੈਂ', 'ਗੱਲ ਤੋਰਨੀ', 'ਮੇਰਾ ਦਿਨ', 'ਪੁੱਛਣਾ', 'ਹੁਣ ਤੇ ਆਉਣ ਵਾਲਾ ਸਮਾਂ', 'ਕੱਲ੍ਹ', 'ਨਰਮੀ ਨਾਲ', 'ਨਿੱਕੇ ਸ਼ਬਦ', 'ਫ਼ੋਨ', 'ਗੱਲ ਸੁਣਾਉਣੀ', 'ਮੇਰੀ ਸੋਚ', 'ਔਖੇ ਸ਼ਬਦ'];
const SITUATIONS = [['doctor', 'ਡਾਕਟਰ'], ['phone', 'ਫ਼ੋਨ'], ['bank', 'ਬੈਂਕ'], ['shop', 'ਦੁਕਾਨ'], ['neighbour', 'ਗੁਆਂਢੀ'], ['work', 'ਕੰਮ ਉੱਤੇ'], ['interview', 'ਇੰਟਰਵਿਊ']];
const SKILLS = { speaking: 'ਬੋਲਣਾ', listening: 'ਸੁਣ ਕੇ ਸਮਝਣਾ', reading: 'ਪੜ੍ਹਨਾ' };
let s = null;

function trouble(e) {
  leave();
  const [title, text] = e?.mic || e?.name === 'NotAllowedError' ? [T('ਮਾਈਕ ਬੰਦ ਹੈ'), T('ਐਪ ਬੰਦ ਕਰ ਕੇ ਫੇਰ ਖੋਲ੍ਹੋ ਤੇ Allow ਦਬਾਓ।')] : e?.status === 429 ? [T('ਅੱਜ ਲਈ ਏਨਾ ਹੀ'), T('ਤੁਸੀਂ ਅੱਜ ਬਹੁਤ ਮਿਹਨਤ ਕੀਤੀ। ਕੱਲ੍ਹ ਫੇਰ ਕਰਾਂਗੇ।')] : [T('ਇੰਟਰਨੈੱਟ ਨਹੀਂ ਚੱਲ ਰਿਹਾ'), T('ਥੋੜ੍ਹੀ ਦੇਰ ਬਾਅਦ ਫੇਰ ਕੋਸ਼ਿਸ਼ ਕਰੋ। ਤੁਹਾਡਾ ਕੰਮ ਸਾਂਭਿਆ ਹੋਇਆ ਹੈ।')];
  $('trouble').replaceChildren(make('h1', '', title), pa(text, 'lead'), gold(T('ਘਰ'), home)); show('trouble', '');
}
const talkTo = more => startCall(more, { onEnd: home, trouble });

async function home() {
  leave(); if (inCall()) return finish();
  try { s = await api('state'); } catch (e) { return e.status === 401 ? door() : trouble(e); }
  const t = s.today, l = s.titles?.find(x => x.id === t.id);
  if (!t?.kind) return trouble();
  const start = () => t.kind === 'check' ? runCheck(CHECK(), { onEnd: home, trouble }) : t.kind === 'talk' ? talkTo({ mode: 'talk' }) : openLesson(t.id, t.station, t.review);
  const why = { resume: T('ਇੱਥੇ ਰੁਕੇ ਸੀ'), own: T('ਤੁਹਾਡੀਆਂ ਆਪਣੀਆਂ ਗੱਲਾਂ ਤੋਂ, ਸਿਰਫ਼ ਤੁਹਾਡੇ ਲਈ'), next: T('ਅੱਜ ਦਾ ਸਬਕ') }[t.why];
  const face = t.kind === 'check' ? 'app-welcome' : t.kind === 'talk' ? 'app-talk' : t.id + '-p2';
  const hero = button('', start, 'hero'); hero.append(picture(face, 'wide'), make('span', 'soft', t.kind === 'check' ? T('ਜੀ ਆਇਆਂ ਨੂੰ') : t.kind === 'talk' ? T('ਅੱਜ') : why), make('span', 'title', t.kind === 'check' ? T('ਆਓ, ਪਹਿਲਾਂ ਜਾਣ-ਪਛਾਣ ਕਰੀਏ') : t.kind === 'talk' ? T('ਅੰਮ੍ਰਿਤਾ ਨਾਲ ਗੱਲਾਂ') : both(l?.title, l?.title_en)));
  const doorTo = (pic, label, press) => { const b = button('', press, 'door'); b.append(picture(pic), make('span', '', label)); return b; };
  $('today').replaceChildren(hero, nudge(gold(t.why === 'resume' ? T('ਅੱਗੇ ਚੱਲੋ') : T('ਸ਼ੁਰੂ ਕਰੋ'), start), 'home', 12_000));
  $('doors').replaceChildren(doorTo('app-talk', T('ਅੰਮ੍ਰਿਤਾ ਨਾਲ ਗੱਲ'), talks), doorTo('app-card', T('ਮੇਰੇ ਵਾਕ'), mine));
  // Her last flowers, then the ones that wait. Never more than six.
  const sewn = s.titles.filter(x => x.done), open = s.titles.filter(x => !x.done), some = sewn.slice(-Math.max(3, 6 - open.length)), strip = button('', cloth, 'strip');
  strip.append(make('span', 'row', ...[...some, ...open.slice(0, 6 - some.length)].map(x => star({ sewn: x.done, colours: COLOURS[(x.step ?? 0) % 6], size: 44 }))), make('span', '', T('ਮੇਰੀ ਫੁਲਕਾਰੀ')));
  $('mine-strip').replaceChildren(strip); $('making').hidden = !s.making;
  show('home');
  // The pictures of the next lesson come now, while she is still looking.
  if (t.kind === 'lesson') setTimeout(() => ['p1', 'p3', 'p4', 'p5'].forEach(p => { new Image().src = picUrl(t.id + '-' + p); }), 600);
}
const openLesson = (id, station = 0, review = []) => runLesson(id, station, review, { onEnd: home, trouble, onTalk: (l, after) => startCall({ mode: 'lesson', lesson: l.id }, { onEnd: home, after, trouble }) });
const CHECK = () => s.check;

function talks() {
  const row = (pic, title, more, press) => { const b = button('', press, 'choice row'); b.append(picture(pic), make('span', '', make('b', '', title), make('small', '', more))); return b; };
  $('talks-list').replaceChildren(row('app-talk', T('ਐਵੇਂ ਹੀ ਗੱਲਾਂ'), T('ਜੋ ਮਨ ਵਿੱਚ ਆਵੇ, ਜੋ ਪੁੱਛਣਾ ਹੋਵੇ'), () => talkTo({ mode: 'talk' })), row('app-moment', T('ਕੁਝ ਸਮਝ ਨਹੀਂ ਆਇਆ ਸੀ'), T('ਕਿਸੇ ਨੇ ਕੁਝ ਕਿਹਾ ਤੇ ਪਤਾ ਨਹੀਂ ਲੱਗਾ'), () => talkTo({ mode: 'moment' })), row('app-ready', T('ਕੋਈ ਕੰਮ ਪੈਣ ਵਾਲਾ ਹੈ'), T('ਡਾਕਟਰ, ਬੈਂਕ, ਫ਼ੋਨ ਜਾਂ ਇੰਟਰਵਿਊ ਦੀ ਤਿਆਰੀ'), ready));
  show('talks', 'talkto');
}
function ready() {
  const tile = (pic, label, press) => { const b = button('', press, 'choice'); b.append(picture(pic), make('span', '', label)); return b; };
  $('ready-list').replaceChildren(...SITUATIONS.map(([id, label]) => tile('app-' + id, T(label), () => talkTo({ mode: 'ready', situation: id }))), tile('app-other', T('ਕੁਝ ਹੋਰ'), () => talkTo({ mode: 'ready' })));
  show('ready', 'talkto');
}

// Her shawl: every lesson is one flower. The ones made out of her own life get a border of their own.
function cloth() {
  const next = s.today.id, flower = x => { const b = button('', () => x.done || x.id === next ? openLesson(x.id, 0) : openSheet(pa(both(x.title, x.title_en), 'lead'), button(T('ਇਹ ਸਬਕ ਖੋਲ੍ਹੋ'), () => openLesson(x.id, 0), 'patch')), 'flower' + (x.id === next ? ' next' : '')); b.append(star({ sewn: x.done, colours: COLOURS[(x.step ?? 0) % 6], size: 60 })); b.setAttribute('aria-label', both(x.title, x.title_en)); return b; };
  const rows = STEPS.map((name, i) => make('div', 'band', make('span', '', T(name)), ...s.titles.filter(x => x.step === i && !x.own).map(flower))), own = s.titles.filter(x => x.own);
  $('shawl').replaceChildren(...rows, ...(own.length ? [make('div', 'band own', make('span', '', T('ਮੇਰੀ ਜ਼ਿੰਦਗੀ')), ...own.map(flower))] : []));
  const now = { ...s.level, ...s.progress?.now }, first = s.level?.first ?? {};
  $('level').replaceChildren(...(s.level ? [make('h2', '', T('ਮੇਰਾ ਪੱਧਰ')), ...Object.entries(SKILLS).map(([k, name]) => { const row = make('div', 'skill', make('span', '', T(name))), bar = make('span', 'stitches'); for (let i = 1; i <= 12; i++) bar.append(make('i', i <= (first[k] ?? 0) ? 'was' : i <= now[k] ? 'now' : '')); row.append(bar); row.setAttribute('aria-label', now[k] + ' / 12'); return row; }), pa(T('ਫਿੱਕੇ ਟਾਂਕੇ: ਜਿੱਥੋਂ ਸ਼ੁਰੂ ਕੀਤਾ। ਪੀਲੇ: ਹੁਣ ਤੱਕ ਦੀ ਤਰੱਕੀ। ਕੈਨੇਡਾ ਦੇ 1 ਤੋਂ 12 ਦੇ ਪੈਮਾਨੇ ਉੱਤੇ ਅੰਦਾਜ਼ਾ।'), 'tiny'), s.next ? pa(s.next, 'tip') : '', button(T('ਫੇਰ ਪਰਖੋ'), () => runCheck(CHECK(), { onEnd: home, trouble }), 'quiet')] : []));
  const f = s.family ?? {}; $('family').hidden = location.hash !== '#family';
  $('family').textContent = `Last 7 days: ${f.week_talks ?? 0} talks, ${f.week_minutes ?? 0} minutes. This month: $${(f.credits ?? 0).toFixed(2)} of the OpenAI credits and $${(f.dollars ?? 0).toFixed(2)} at Google (US).`;
  show('cloth');
}
function mine() {
  $('cards').replaceChildren(...s.cards.map(c => { const b = button('', () => { $('big-card').replaceChildren(pocket(c), button(T('ਵਾਪਸ'), mine, 'quiet')); show('big-card', ''); }, 'choice row'); b.append(picture('app-card'), make('span', '', make('b', '', c.title), make('small', '', T('{0} ਵਾਕ', c.lines.length)))); return b; }));
  $('words').replaceChildren(...s.words.map(w => { const e = make('div', 'entry', sentence(w.english, { size: 'large' }).box, pa(w.punjabi, 'lead'), w.example ? en(w.example, 'mean') : '', make('div', 'pair', button(T('ਸੁਣੋ'), () => speak(w.english + '. ' + (w.example ?? '')), 'patch'), button(T('ਮੈਨੂੰ ਆ ਗਿਆ'), () => { api('known', { english: w.english }).catch(() => {}); e.remove(); }, 'patch'))); return e; }));
  $('nothing').hidden = s.cards.length + s.words.length > 0;
  show('mine');
}

// A phone that was not invited sees only this.
function door(code = '') {
  show('door', ''); $('code').hidden = !!code; $('code').value = code; $('door-no').hidden = true;
  $('door-ok').onclick = async () => {
    try { await api('join', { code: $('code').value.split('=').pop() }); history.replaceState(null, '', '/'); if (navigator.standalone === false) show('install', ''); else home(); }
    catch { $('code').hidden = false; $('code').value = ''; $('door-no').hidden = false; }
  };
}

for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => ({ home, talks })[b.dataset.go]();
document.addEventListener('visibilitychange', () => { if (!document.hidden) return; if (inCall()) finish(true); else closeMic(); });
translatePage(); if (location.hash.startsWith('#join=')) door(location.hash.slice(6)); else home();
