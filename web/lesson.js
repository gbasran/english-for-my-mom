// The lesson itself: bring back what is due, then see why, hear, say, say something of her own, and use it with Amrita.
import { $, T, api, both, button, en, gold, inEnglish, make, nudge, pa, picture, sayUrl, sendSound, setHelp, show, sleep, tell } from './ui.js';
import { ding, play, stop } from './sound.js';
import { COLOURS, star, trail } from './stitch.js';
import { micButton } from './mic-button.js';
import { saidRight, sentence } from './words.js';
import { answer, point } from './guide.js';

let run = 0; // leaving a lesson makes everything that still waits in it worthless
export const leave = () => { run++; stop(); };
const stage = $('stage'), foot = $('foot'), NEVER = new Promise(() => {});
const press = label => new Promise(r => foot.replaceChildren(nudge(gold(label, r), 'next')));
// The first times she comes to a new kind of task, Amrita says how it goes before it begins.
const led = name => { let n = 0; try { n = +(localStorage.getItem('led-' + name) ?? 0); localStorage.setItem('led-' + name, n + 1); } catch {} return n < 3 ? tell(name) : Promise.resolve(true); };
// Every await goes through here, so a lesson she has left can never paint over another screen.
const guard = mine => async p => { const v = await p; return mine === run ? v : NEVER; };
const paint = (...kids) => { stage.classList.remove('fixing'); stage.replaceChildren(...kids); foot.replaceChildren(); stage.scrollTop = 0; scrollTo(0, 0); };
const loud = (what, press) => { const b = button('', press, 'ear'); b.setAttribute('aria-label', T('ਸੁਣੋ')); b.append(...what); return b; };
const listenPair = (url, box) => make('div', 'pair', button(T('ਸੁਣੋ'), () => play(url), 'patch'), button(T('ਹੌਲੀ ਸੁਣੋ'), () => play(url, { slow: true }), 'patch'));

export async function runLesson(id, from, review, { onEnd, onTalk, trouble }) {
  const mine = ++run, on = guard(mine);
  show('lesson', 'why'); paint(); $('trail').replaceChildren();
  let l; try { l = await on(api('lesson?id=' + encodeURIComponent(id))); } catch { return trouble(); }
  for (const s of [...l.why, ...l.sentences]) new Image().src = picture(s.picture).src;
  const PARTS = [review.length, 3, 4, 7, 2, 1], total = PARTS.reduce((a, b) => a + b, 0), first = [0, 1, 2, 3, 4, 5].map(i => PARTS.slice(0, i).reduce((a, b) => a + b, 0));
  const at = n => $('trail').replaceChildren(trail(total, n));
  const save = station => api('step', { id, station }).catch(() => {});
  try {
    for (let i = 0; i < review.length; i++) { at(i); setHelp('review'); await on(bringBack(review[i], on)); }
    if (from <= 0) { await why(); save(1); }
    if (from <= 1) { await hear(); save(2); }
    if (from <= 2) { await say(); save(3); }
    if (from <= 3) { await yours(); save(4); }
    at(first[5]); setHelp('talkto');
    paint(picture('app-talk', 'wide'), make('h1', '', T('ਹੁਣ ਅੰਮ੍ਰਿਤਾ ਨਾਲ ਬੋਲ ਕੇ ਵੇਖੋ')), pa(T('ਅੱਜ ਜੋ ਸਿੱਖਿਆ, ਉਹ ਗੱਲਾਂ ਵਿੱਚ ਵਰਤੋ।'), 'lead'));
    const go = await on(new Promise(r => foot.replaceChildren(gold(T('ਅੰਮ੍ਰਿਤਾ ਨਾਲ ਗੱਲ ਕਰੋ'), () => r(true)), button(T('ਅੱਜ ਨਹੀਂ'), () => r(false), 'quiet'))));
    if (go) return onTalk(l, () => sewn(l));
    await on(sewn(l));
  } catch (e) { if (mine === run) trouble(e); }

  async function why() {
    setHelp('why');
    for (let i = 0; i < l.why.length; i++) {
      at(first[1] + i); const w = l.why[i], pic = picture(w.picture, 'wide breathe'), said = () => play(sayUrl(id, 'w' + i));
      paint(loud([pic], said), w.show ? pieces(w.show) : '', pa(both(w.text, w.text_en), 'lead'));
      said(); await on(press(i < 2 ? T('ਅੱਗੇ') : T('ਸਮਝ ਆ ਗਈ')));
    }
  }

  async function hear() {
    setHelp('hear');
    const order = [...l.sentences.keys()].sort(() => Math.random() - .5);
    for (let i = 0; i < order.length; i++) {
      at(first[2] + i); const s = l.sentences[order[i]], url = sayUrl(id, 'l' + order[i]), grid = make('div', 'four'), below = make('div', 'below');
      paint(make('h2', '', T('ਕਿਹੜੀ ਤਸਵੀਰ?')), grid, below); foot.replaceChildren(listenPair(url));
      const right = new Promise(ok => grid.append(...l.sentences.map((x, n) => { const b = button('', () => {
        if (grid.classList.contains('over')) return;
        if (n === order[i]) { grid.classList.add('over'); b.classList.add('yes'); ding(true); ok(); } else { b.classList.add('no'); ding(false); play(url, { slow: true }); }
      }, 'choice'); b.append(picture(x.picture)); return b; })));
      if (!i) await on(Promise.race([led('hear'), right])); if (!grid.classList.contains('over')) play(url); nudge(grid, 'hear', 14_000); await on(right);
      const line = sentence(s.english); below.append(line.box, inEnglish ? '' : pa(s.punjabi, 'mean')); below.scrollIntoView({ block: 'end', behavior: 'smooth' });
      await on(sleep(350)); await on(play(url)); await on(press(T('ਅੱਗੇ')));
    }
  }

  async function say() {
    setHelp('say');
    for (let i = 0; i < l.sentences.length; i++) { at(first[3] + i); const s = l.sentences[i]; await on(sayIt({ item: 'l:' + id + ':' + i, english: s.english, punjabi: s.punjabi, pic: s.picture, url: sayUrl(id, 'l' + i), slips: l.slips, first: !i && 'say' }, on)); }
    setHelp('read'); const r = l.read;
    at(first[3] + 4);
    paint(make('h2', '', T('ਪੜ੍ਹਨਾ')), make('div', 'pattern', en(r.pattern, '', 'b'), make('span', '', r.sound)), pa(both(r.text, r.text_en), 'lead'), make('div', 'reads', ...r.words.map((w, i) => { const b = button('', () => play(sayUrl(id, 'r' + i)), 'patch'); b.append(marked(w, r.pattern)); return b; })));
    play(sayUrl(id, 'read')); await on(press(T('ਹੁਣ ਮੈਂ ਪੜ੍ਹਾਂਗੀ')));
    for (let i = 0; i < r.words.length; i++) { at(first[3] + 4 + i); await on(sayIt({ item: 'r:' + id + ':' + i, english: r.words[i], url: sayUrl(id, 'r' + i), read: true, most: 2, top: make('div', 'pattern small', en(r.pattern, '', 'b'), make('span', '', r.sound)) }, on)); }
  }

  async function yours() {
    setHelp('yours');
    for (let i = 0; i < l.yours.length; i++) { at(first[4] + i); await on(own(l.yours[i], 'o:' + id + ':' + i, sayUrl(id, 'o' + i), on, !i)); }
  }

  async function sewn(l) {
    show('lesson', ''); save(5); at(total); ding(true);
    const n = Math.max(0, [...String(l.id)].reduce((a, c) => a + c.charCodeAt(0), 0));
    paint(make('div', 'bloom', star({ sewn: true, play: true, colours: COLOURS[(l.step ?? n) % COLOURS.length], size: 220 })), make('h1', '', T('ਇੱਕ ਹੋਰ ਫੁੱਲ ਕੱਢ ਲਿਆ')), pa(T('ਹੁਣ ਤੁਸੀਂ ਕਹਿ ਸਕਦੇ ਹੋ:'), 'soft'), make('div', 'can', ...l.sentences.map(s => en(s.english))));
    await on(press(T('ਘਰ'))); onEnd();
  }
}
const marked = (word, pattern) => { const b = make('b', 'en'); b.lang = 'en'; const p = pattern.replace(/[^a-z]/g, ''), i = p ? word.toLowerCase().indexOf(p) : -1; if (i < 0) b.append(word); else b.append(word.slice(0, i), make('mark', '', word.slice(i, i + p.length)), word.slice(i + p.length)); return b; };
// "an + other = another": the pieces come one after the other and the last one is sewn in gold.
function pieces(text) { const box = make('div', 'pieces'); box.lang = 'en'; const parts = text.split(/\s*(\+|=|→|\||·|\n)\s*/).filter(Boolean).filter(p => p !== '\n' && p !== '|' && p !== '·'); parts.forEach((p, i) => { const sign = /^[+=→]$/.test(p), s = make('span', sign ? 'sign' : /[=→]/.test(parts[i - 1] ?? '') ? 'made' : '', p); s.style.setProperty('--i', i); box.append(s); }); return box; }

// She says one sentence. Three tries at most, then it goes on and comes back another day.
async function sayIt({ item, english, punjabi, pic, url, slips = [], read, most = 3, cover, top, first }, on) {
  const line = sentence(english, { size: read ? 'giant' : english.length < 12 ? 'large' : '' }), note = make('div', 'note'); note.setAttribute('role', 'status');
  if (cover) line.box.hidden = true;
  if (read) line.box.classList.add('noclue');
  paint(...[top, pic && picture(pic, 'wide'), punjabi && !(inEnglish && !cover) && pa(punjabi, cover ? 'lead' : 'mean'), line.box, note].filter(Boolean));
  const mic = make('div', 'mic-place'), tools = make('div', 'tools');
  const pair = () => tools.replaceChildren(listenPair(url)); 
  if (cover) tools.replaceChildren(button(T('ਵਾਕ ਵਿਖਾਓ'), () => { line.box.hidden = false; pair(); play(url); }, 'patch wide')); else pair();
  foot.replaceChildren(tools, mic);
  const m = micButton(mic, { label: read ? T('ਪੜ੍ਹ ਕੇ ਬੋਲੋ') : T('ਬੋਲੋ'), before: () => { line.plain(); note.replaceChildren(); } });
  const ask = read ? 'aloud' : cover ? 'answer' : 'turn'; let cue = ask;
  (async () => { if (first && !await led(first)) return; if (!read && !cover && line.box.isConnected) play(url); })();
  for (let tries = 1, silent = 0; ;) {
    const pcm = await on(m.take(cue)); let r = { silent: true }; cue = ask;
    if (pcm) { m.busy(true); try { r = await on(sendSound(item, tries, pcm, cover)); } finally { m.busy(false); } }
    if (r.question) { silent = 0; await on(answered(r, note)); continue; }
    if (r.silent || r.unclear) {
      note.replaceChildren(pa(T('ਆਵਾਜ਼ ਨਹੀਂ ਆਈ। ਫੇਰ ਬੋਲੋ।')));
      if (++silent > 5) { m.off(); return; }
      if (silent > 2) { cue = null; tell('ready'); } else if (silent === 1 && !read && !cover && !pcm) { if (await on(tell('slowly'))) play(url, { slow: true }); } else tell('silent');
      continue;
    }
    line.box.hidden = false; line.dress(r.words); saidRight(r.words.filter(w => w.ok).map(w => w.word));
    if (r.right) {
      ding(true); note.replaceChildren(pa(tries === 1 ? T('ਹਰ ਸ਼ਬਦ ਠੀਕ ਹੈ') : T('ਹੁਣ ਬਿਲਕੁਲ ਠੀਕ ਹੈ'), 'good'));
      if (!read && !cover) api('sounds', {}).then(s => { if (s.clear && s.clear <= 3 && s.word && s.tip && note.isConnected) note.append(pa(s.tip, 'tip'), button(s.word, () => play(url, { slow: true }), 'patch')); }).catch(() => {});
      m.off(); await on(press(T('ਅੱਗੇ'))); return;
    }
    ding(false); stage.classList.add('fixing');
    const bad = r.words.find(w => !w.ok), slip = slips.find(s => bad && s.wrong.toLowerCase().split(/\W+/).includes(bad.heard.toLowerCase()) && s.right.toLowerCase().split(/\W+/).includes(bad.word.toLowerCase()));
    const what = !bad ? T('“{0}” ਵਾਧੂ ਹੈ', r.extra.join(' ')) : bad.heard ? T('ਤੁਸੀਂ “{0}” ਕਿਹਾ। ਇੱਥੇ “{1}” ਚਾਹੀਦਾ ਹੈ।', bad.heard, bad.word) : T('“{0}” ਰਹਿ ਗਿਆ', bad.word);
    note.replaceChildren(pa(what, 'fix'), slip ? pa(both(slip.why, slip.why_en), 'tip') : '');
    if (tries++ >= most) { note.append(pa(T('ਕੋਈ ਗੱਲ ਨਹੀਂ। ਇਹ ਕੱਲ੍ਹ ਫੇਰ ਕਰਾਂਗੇ।'), 'tip')); m.off(); await on(press(T('ਅੱਗੇ'))); return; }
    if (cover) pair(); cue = 'again';
    note.scrollIntoView({ block: 'end', behavior: 'smooth' });
    play(url, { slow: true });
  }
}
// She asked something instead of saying the sentence. That is no mistake and costs no try.
async function answered(r, note) { note.replaceChildren(pa(r.say, 'answer')); note.scrollIntoView({ block: 'end', behavior: 'smooth' }); if (r.press !== 'mic') point(r.press); await answer(r); await sleep(500); }
const bringBack = (r, on) => sayIt({ item: r.key, english: r.english, punjabi: r.punjabi, pic: r.picture, url: r.lesson ? sayUrl(r.lesson, 'l' + r.n) : 'say/none', cover: true, most: 2 }, on);

// Something of her own. The answer is judged by meaning and by every word.
async function own(q, item, url, on, first) {
  const note = make('div', 'note'), mic = make('div', 'mic-place'), ask = loud([make('h1', '', both(q.ask, q.ask_en))], () => play(url)); note.setAttribute('role', 'status');
  paint(make('p', 'soft', T('ਤੁਹਾਡੀ ਆਪਣੀ ਗੱਲ')), ask, make('div', 'start', sentence(q.start.replace(/[.…]+$/, '') + ' …', { size: 'large' }).box), note);
  foot.replaceChildren(mic);
  const m = micButton(mic, { before: () => note.replaceChildren() });
  let cue = 'answer'; (async () => { if (first && !await led('yours')) return; if (ask.isConnected) play(url); })();
  for (let tries = 1, silent = 0; ;) {
    const pcm = await on(m.take(cue)); let r = { silent: true }; cue = 'answer';
    if (pcm) { m.busy(true); try { r = await on(sendSound(item, tries, pcm)); } finally { m.busy(false); } }
    if (r.question) { silent = 0; await on(answered(r, note)); continue; }
    if (r.silent) { note.replaceChildren(pa(T('ਆਵਾਜ਼ ਨਹੀਂ ਆਈ। ਫੇਰ ਬੋਲੋ।'))); if (++silent > 5) { m.off(); return; } if (silent > 2) { cue = null; tell('ready'); } else if (await on(tell(pcm ? 'silent' : 'slowly'))) play(url); continue; }
    const line = sentence(r.better); ding(r.right);
    note.replaceChildren(...(r.right ? [] : [pa(T('ਤੁਸੀਂ ਕਿਹਾ:'), 'soft'), en(r.heard, 'heard'), pa(T('ਇੰਝ ਕਹੋ:'), 'soft')]), line.box, pa(both(r.why, r.why_en), r.right ? 'good' : 'tip'));
    if (r.right) line.dress(line.tiles.map(() => ({ ok: true }))); else if (r.words.length) line.dress(r.words);
    note.scrollIntoView({ block: 'end', behavior: 'smooth' });
    cue = 'again';
    if (r.right || tries++ >= 3) { m.off(); await on(press(T('ਅੱਗੇ'))); return; }
  }
}

// Where to begin. Each part ends by itself as soon as it gets too hard.
export async function runCheck(check, { onEnd, trouble }) {
  const mine = ++run, on = guard(mine), listen = [], read = [];
  show('lesson', 'check'); $('trail').replaceChildren();
  const at = n => $('trail').replaceChildren(trail(15, n));
  const choose = async (q, i, list, isRead) => {
    const grid = make('div', 'three'), url = 'say/check-l' + i + '.mp3';
    paint(make('h2', '', isRead ? T('ਪੜ੍ਹੋ। ਕਿਹੜੀ ਤਸਵੀਰ?') : T('ਸੁਣੋ। ਕਿਹੜੀ ਤਸਵੀਰ?')), isRead ? en(q.english, 'huge') : '', grid);
    const got = await on(new Promise(ok => { grid.append(...q.pictures.map(p => { const b = button('', () => { b.classList.add('yes'); ok(p); }, 'choice'); b.append(picture(p)); return b; })); foot.replaceChildren(...(isRead ? [] : [button(T('ਫੇਰ ਸੁਣੋ'), () => play(url), 'patch')]), button(T('ਪਤਾ ਨਹੀਂ'), () => ok(''), 'quiet')); nudge(grid, 'hear', 14_000); if (!isRead) (i ? Promise.resolve(true) : tell('hear')).then(go => { if (go && grid.isConnected) play(url); }); }));
    list.push(got); await on(sleep(250));
    return list.length < 2 || list.slice(-2).some((g, k) => g === (isRead ? check.read : check.listen)[list.length - 2 + k].right);
  };
  try {
    paint(picture('app-welcome', 'wide'), make('h1', '', T('ਪਹਿਲਾਂ ਆਪਣੇ ਬਾਰੇ ਥੋੜ੍ਹਾ ਦੱਸੋ')), pa(T('ਇਹ ਇਮਤਿਹਾਨ ਨਹੀਂ। ਚਾਰ ਕੁ ਮਿੰਟ ਲੱਗਣਗੇ। ਫੇਰ ਤੁਹਾਡੇ ਹਿਸਾਬ ਨਾਲ ਸਬਕ ਬਣੇਗਾ।'), 'lead')); tell('check'); await on(press(T('ਸ਼ੁਰੂ ਕਰੋ')));
    for (let i = 0; i < check.listen.length; i++) { at(i); if (!await on(choose(check.listen[i], i, listen, false))) break; }
    for (let i = 0, empty = 0; i < check.speak.length && empty < 2; i++) {
      at(6 + i); const q = check.speak[i], url = 'say/check-s' + i + '.mp3', mic = make('div', 'mic-place'), note = make('div', 'note');
      paint(picture(q.picture, 'wide'), loud([make('h1', '', both(q.ask, q.ask_en))], () => play(url)), note);
      const m = micButton(mic), skip = button(T('ਇਹ ਨਹੀਂ ਆਉਂਦਾ'), null, 'quiet'); foot.replaceChildren(mic, skip); play(url);
      for (let silent = 0; ;) {
        const pcm = await on(Promise.race([m.take(silent > 2 ? null : 'answer'), new Promise(r => { skip.onclick = () => r('skip'); })]));
        if (pcm === 'skip') { empty++; break; }
        let r = { silent: true }; if (pcm) { m.busy(true); try { r = await on(sendSound('c:' + i, 1, pcm)); } finally { m.busy(false); } }
        if (r.question) { await on(answered(r, note)); continue; }
        if (!r.silent) { empty = 0; ding(true); break; }
        note.replaceChildren(pa(T('ਆਵਾਜ਼ ਨਹੀਂ ਆਈ। ਫੇਰ ਬੋਲੋ।'))); tell('silent'); if (++silent > 3) break;
      }
      m.off(); await on(sleep(300));
    }
    for (let i = 0; i < check.read.length; i++) { at(10 + i); if (!await on(choose(check.read[i], i, read, true))) break; }
    at(15); paint(make('div', 'bloom', star({ size: 200 })), make('h1', '', T('ਇੱਕ ਮਿੰਟ…')));
    await on(api('check', { listen, read })); ding(true);
    paint(make('div', 'bloom', star({ sewn: true, play: true, size: 220 })), make('h1', '', T('ਪਤਾ ਲੱਗ ਗਿਆ ਕਿ ਕਿੱਥੋਂ ਸ਼ੁਰੂ ਕਰਨਾ ਹੈ')), pa(T('ਤੁਹਾਡਾ ਪਹਿਲਾ ਸਬਕ ਤਿਆਰ ਹੈ।'), 'lead'));
    await on(press(T('ਅੱਗੇ'))); onEnd();
  } catch (e) { if (mine === run) trouble(e); }
}
