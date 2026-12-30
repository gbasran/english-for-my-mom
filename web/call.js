// A talk with Amrita. Her voice and the teacher's voice are two threads; the words appear below and can be pressed.
import { $, T, api, button, en, gold, inEnglish, make, pa, picture, setHelp, show } from './ui.js';
import { BELL, bell, closeMic, loudness, onSound, openMic, speak } from './sound.js';
import { mayListen } from './mic-button.js';
import { voiceThread } from './stitch.js';
import { find, sentence, wordCard } from './words.js';
const QUIET_MOST = 2.5 * 60_000, STUCK = 14_000; let call = null;
export const inCall = () => !!call;
// Help in a talk: nobody can help better than Amrita herself.
export const askAmrita = () => { call?.press({ help: 'lost' }); return !!call; };

export async function startCall(lesson, { onEnd, trouble, after }) {
  if (call) return;
  if (await mayListen() !== true) return trouble(Object.assign(new Error('mic'), { mic: true }));
  show('call'); $('caption').replaceChildren(); $('said').replaceChildren(); $('status').textContent = T('ਇੱਕ ਮਿੰਟ…');
  const mine = call = new Call(lesson, { onEnd, after });
  try { await mine.open(); } catch (e) { if (call !== mine) return; mine.close(); call = null; trouble(e); }
}

class Call {
  constructor(lesson, then) { Object.assign(this, { lesson, then, said: '', playing: new Set(), next: 0, heard: Date.now(), tries: 0, floor: .004, loud: 0, before: [], sent: 0, spoke: 0, rang: 0, deaf: 0, waited: 0 }); }
  async open() {
    this.ctx = await openMic();
    this.meter = this.ctx.createAnalyser(); this.meter.fftSize = 512; this.meter.connect(this.ctx.destination);
    this.her = voiceThread('pink'); this.me = voiceThread(); $('threads').replaceChildren(this.me.root, this.her.root);
    onSound(p => this.hear(p));
    navigator.wakeLock?.request('screen').then(l => { this.lock = l; if (this.over) l.release(); }, () => {});
    await this.connect(); this.draw();
  }
  connect() {
    return new Promise((ready, fail) => {
      const ws = this.ws = new WebSocket(location.origin.replace('http', 'ws') + '/live');
      const late = setTimeout(() => { ws.close(); fail(new Error('slow')); }, 15_000);
      ws.binaryType = 'arraybuffer';
      ws.onopen = () => ws.send(JSON.stringify({ start: { ...this.lesson, english: inEnglish }, again: !!this.was }));
      ws.onmessage = e => {
        if (typeof e.data !== 'string') return this.play(e.data);
        const m = JSON.parse(e.data);
        if (m.ready) { clearTimeout(late); this.live = this.was = true; ready(); }
        if (m.enough) { if (this.was) finish(); else fail(Object.assign(new Error('enough'), { status: 429 })); }
        if (m.hush) this.hush();
        if (m.card) keep(m.card);
        if (m.said) this.dress(m.said);
        if (m.her) { this.heard = Date.now(); this.said = ''; }
        if (m.tutor) caption(this.said += m.tutor);
      };
      ws.onclose = () => { clearTimeout(late); const was = this.live; this.live = false; fail(new Error('closed')); if (was && !this.over && this.ws === ws) this.again(); };
    });
  }
  async again() {
    // The line dropped. Pick the same conversation up where it was, without her doing anything.
    $('status').textContent = T('ਇੱਕ ਮਿੰਟ…');
    while (!this.over && this.tries++ < 4) { try { await this.connect(); this.tries = 0; return; } catch { await new Promise(r => setTimeout(r, 1500 * this.tries)); } }
    if (!this.over) finish();
  }
  // What she just said, held against the sentence, word by word.
  dress({ english, words }) { const s = sentence(english, { listen: w => this.press({ word: w }) }); $('said').replaceChildren(s.box); requestAnimationFrame(() => s.dress(words)); }
  send(o) { if (this.live && this.ws.readyState === 1) this.ws.send(o); }
  press(o) { this.hush(); this.send(JSON.stringify(o)); }
  hear(piece) {
    // Silence costs as much as speech, so it is not sent. The gate errs on the open side: a quiet voice must always get through.
    const level = loudness(piece), now = Date.now(), teacher = this.speaking();
    if (!teacher) { this.floor = level < this.floor ? level : Math.min(.01, this.floor * 1.002); this.her.level(level * 9); }
    if (now > this.deaf && level > Math.max(.004, this.floor * (teacher ? 5 : 2.2))) { this.loud = now; if (this.rang) this.answered = now; }
    if (now - this.loud < 3000) { for (const p of this.before) this.pass(p); this.before = []; this.pass(piece); this.sending = true; }
    else {
      if (this.sending) { this.sending = false; this.send('{"pause":true}'); }
      this.before.push(piece); if (this.before.length > 12) this.before.shift();
      if (now - this.sent > 60_000) this.pass(piece); // Google hangs up after two minutes without a sound
    }
    if (now - this.heard > QUIET_MOST && !teacher) finish();
  }
  pass(piece) { this.sent = Date.now(); this.send(piece.buffer); }
  speaking() { return this.ctx.currentTime < this.next; }
  play(data) {
    if (this.over || data.byteLength < 8) return;
    const pcm = new Int16Array(data, 0, data.byteLength >> 1), b = this.ctx.createBuffer(1, pcm.length, 24000), out = b.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) out[i] = pcm[i] / 32768;
    const s = this.ctx.createBufferSource(); s.buffer = b; s.connect(this.meter);
    // A small head start when she begins to speak, so that uneven internet does not cut holes in her voice.
    if (this.next < this.ctx.currentTime) this.next = this.ctx.currentTime + .2;
    s.start(this.next); this.next += b.duration; this.playing.add(s); s.onended = () => this.playing.delete(s);
  }
  hush() { for (const s of this.playing) s.stop(); this.playing.clear(); this.next = 0; }
  draw() {
    if (this.over) return;
    const wave = new Uint8Array(this.meter.fftSize); this.meter.getByteTimeDomainData(wave);
    let top = 0; for (const v of wave) top = Math.max(top, Math.abs(v - 128)); if (top > 2) this.me.level(top / 60);
    const on = this.speaking(); $('call').classList.toggle('hers', !on); this.turn(on);
    if (this.live) { const s = on ? T('ਅੰਮ੍ਰਿਤਾ ਬੋਲ ਰਹੀ ਹੈ') : T('ਤੁਹਾਡੀ ਵਾਰੀ, ਬੋਲੋ'); if ($('status').textContent !== s) $('status').textContent = s; }
    requestAnimationFrame(() => this.draw());
  }
  // She stopped speaking and it is quiet: the bell says whose turn it is. When nothing comes, Amrita helps, twice at most in a row.
  turn(on) {
    const now = Date.now(), gap = this.at ? now - this.at : 0; this.at = now;
    if (on) { this.spoke += gap; this.last = now; this.rang = 0; return; }
    if (!this.live) return;
    if (!this.rang && this.spoke > 1200 && now - this.last > 900 && now - this.loud > 900) { this.spoke = 0; this.rang = now; this.deaf = now + BELL + 80; this.answered = 0; bell(); }
    if (this.answered) this.waited = 0;
    if (this.rang && !this.answered && now - this.rang > STUCK && this.waited < 2) { this.waited++; this.rang = 0; this.send('{"help":"stuck"}'); }
  }
  close() { this.over = true; onSound(null); if (this.ctx) this.hush(); this.ws?.close(1000); this.her?.stop(); this.me?.stop(); this.lock?.release().catch(() => {}); }
}

const keep = w => { $('kept').textContent = T('ਤੁਹਾਡੇ ਸ਼ਬਦਾਂ ਵਿੱਚ ਸਾਂਭ ਲਿਆ: {0}', w.english); $('kept').hidden = false; clearTimeout(keep.t); keep.t = setTimeout(() => { $('kept').hidden = true; }, 5000); };
function caption(text) {
  const box = $('caption');
  box.replaceChildren(...text.split(/([A-Za-z][A-Za-z'’-]*)/).map((part, i) => { if (i % 2 === 0) return document.createTextNode(part); const w = make('span', 'tap', part); w.setAttribute('role', 'button'); w.tabIndex = 0; return w; }));
  box.scrollTop = box.scrollHeight;
}
async function lookUp(e) {
  const w = e.target.closest?.('.tap')?.textContent; if (!w || (e.type === 'keydown' && e.key !== 'Enter')) return;
  const listen = x => call ? call.press({ word: x }) : speak(x);
  // Common words are known on the phone and cost nothing. Only a rare one is asked for.
  if (find(w)) return wordCard(w, listen);
  try { const got = await api('explain', { word: w.replace(/['’-]+$/, ''), english: inEnglish }); $('sheet').hidden = false; $('sheet').replaceChildren(make('div', 'cloth', en(got.english, 'huge'), pa(got.say, 'sound'), pa(got.punjabi, 'lead'), en(got.example ?? '', 'mean'), make('div', 'pair', button(T('ਸੁਣੋ'), () => listen(got.english), 'patch'), button(T('ਠੀਕ ਹੈ'), () => { $('sheet').hidden = true; }, 'patch')))); } catch {}
}

export async function finish(leaving) {
  const c = call; if (!c || c.over) return;
  call = null; c.close(); if (leaving) closeMic();
  if (c.then.after && !leaving) { api('finish', {}).catch(() => {}); return c.then.after(); }
  show('done', ''); const box = $('done');
  box.replaceChildren(picture('app-amrita', 'wide'), make('h1', '', T('ਅੰਮ੍ਰਿਤਾ ਲਿਖ ਰਹੀ ਹੈ…')));
  let r = {}; try { r = await api('finish', {}, { keepalive: !!leaving }); } catch {}
  if (box.hidden) return;
  box.replaceChildren(picture('app-amrita', 'wide'), pa(r.did_well || T('ਅੱਜ ਗੱਲ ਕਰ ਕੇ ਚੰਗਾ ਲੱਗਾ। ਫੇਰ ਮਿਲਾਂਗੇ।'), 'lead'),
    r.card ? pocket(r.card) : r.sentence ? make('div', 'pocket', pa(T('ਅੱਜ ਦਾ ਵਾਕ'), 'soft'), sentence(r.sentence).box, button(T('ਸੁਣੋ'), () => speak(r.sentence), 'patch')) : '', gold(T('ਘਰ'), c.then.onEnd));
}
export const pocket = c => make('div', 'pocket', make('h2', '', c.title), ...c.lines.map(l => { const row = button('', () => speak(l.english), 'line'); row.append(en(l.english, '', 'b'), make('small', '', l.punjabi)); return row; }));
for (const b of document.querySelectorAll('[data-help]')) b.onclick = () => call?.press({ help: inEnglish && b.dataset.help === 'punjabi' ? 'simpler' : b.dataset.help });
$('end').onclick = () => finish();
$('caption').addEventListener('click', lookUp); $('caption').addEventListener('keydown', lookUp);
