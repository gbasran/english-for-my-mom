// Playing and listening. The microphone is opened once and kept while the app is open, because an iPhone asks again for every new start.
const PLAY = new Audio(); PLAY.preload = 'auto';
let ctx, stream, mic, take = null, token = 0, sounding = false, cut = null;
const session = type => { if (navigator.audioSession) try { navigator.audioSession.type = type; } catch {} };
session('playback'); // or the silent switch would mute the lessons

// Whatever is heard next ends what was heard before, and also the listening: the phone must never listen to itself.
export function stop() { token++; sounding = false; PLAY.pause(); globalThis.speechSynthesis?.cancel(); cut?.(); }
export const isSounding = () => sounding;
// Resolves when it has been played, or was stopped.
export function play(url, { slow = false } = {}) {
  stop(); const mine = token; sounding = true;
  return new Promise(done => {
    PLAY.src = url; PLAY.playbackRate = PLAY.defaultPlaybackRate = slow ? .68 : 1; PLAY.preservesPitch = true;
    const end = () => { if (mine === token) { PLAY.onended = PLAY.onerror = null; sounding = false; } done(mine === token); };
    PLAY.onended = end; PLAY.onerror = end;
    PLAY.play().catch(end);
    const watch = setInterval(() => { if (mine !== token) { clearInterval(watch); done(false); } else if (PLAY.ended) clearInterval(watch); }, 150);
  });
}
export function speak(text, { slow = false } = {}) {
  stop(); const mine = token; sounding = true;
  return new Promise(ok => {
    const done = () => { if (mine === token) sounding = false; ok(mine === token); };
    if (!('speechSynthesis' in window)) return done();
    const u = new SpeechSynthesisUtterance(text); u.lang = 'en-CA'; u.rate = slow ? .55 : .85; u.onend = u.onerror = done;
    speechSynthesis.speak(u); setTimeout(done, 1500 + text.length * 140);
  });
}

// A phone can refuse to start sound before the next press. Then it says so instead of waiting for ever.
async function awake() {
  if (ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise(r => setTimeout(r, 1500))]);
  if (ctx.state !== 'running') throw Object.assign(new Error('press'), { press: true });
  return ctx;
}
export async function openMic() {
  if (stream?.active && ctx) return awake();
  session('play-and-record');
  ctx = new AudioContext(); ctx.resume();
  stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  await ctx.audioWorklet.addModule('mic.js');
  mic = new AudioWorkletNode(ctx, 'mic', { numberOfOutputs: 0 });
  mic.port.onmessage = e => take?.(e.data);
  ctx.createMediaStreamSource(stream).connect(mic);
  return awake();
}
export const micOpen = () => !!stream?.active;
export function closeMic() { cut?.(); take = null; stream?.getTracks().forEach(t => t.stop()); ctx?.close().catch(() => {}); ctx = stream = mic = null; session('playback'); }
export const onSound = f => { take = f; };
export const loudness = piece => { let s = 0; for (const v of piece) s += v * v; return Math.sqrt(s / piece.length) / 32768; };

// Listens to one sentence: starts at once, ends by itself after a pause, or when she presses again. Gives 16 kHz sound, null if nobody spoke,
// or undefined when something else was heard in between. deaf: so long the bell rings, which is recorded but never taken for her voice.
export function listen({ level = () => {}, longest = 12, pause = 1500, patience = 8000, deaf = 0 } = {}) {
  let finish;
  const done = new Promise(ok => {
    const pieces = [], began = Date.now(); let floor = .006, spoke = 0, first = 0, over = false;
    finish = off => { if (over) return; over = true; clearInterval(timer); take = cut = null; if (off === 'cut') return ok(undefined); if (!first) return ok(null); const all = new Int16Array(pieces.length * 640); pieces.forEach((p, i) => all.set(p, i * 640)); ok(all); };
    cut = () => finish('cut');
    take = piece => {
      const v = loudness(piece), now = Date.now();
      if (now - began < deaf) { pieces.push(piece); return; }
      level(Math.min(1, v * 9));
      if (v < floor) floor = v; else floor = Math.min(.012, floor * 1.003);
      if (v > Math.max(.008, floor * 2.6)) { spoke = now; first ||= now; }
      pieces.push(piece); if (!first && pieces.length > 15) pieces.shift();
      if (first && now - spoke > pause) finish();
    };
    const timer = setInterval(() => { const t = Date.now(); if (t - began > longest * 1000 + 3000 || (!first && t - began > patience) || (first && t - first > longest * 1000)) finish(); }, 200);
  });
  return { done, finish: () => finish() };
}

// The sign that it is her turn: one clear bell, always the same.
export const BELL = 450;
export function bell() {
  const c = ctx ?? (ding.c ??= new AudioContext()); if (c.state === 'suspended') c.resume();
  const t = c.currentTime;
  for (const [f, v] of [[1047, .16], [2093, .05], [3140, .02]]) { const o = c.createOscillator(), e = c.createGain(); o.type = 'sine'; o.frequency.value = f; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(v, t + .008); e.gain.exponentialRampToValueAtTime(.0001, t + BELL / 1000); o.connect(e).connect(c.destination); o.start(t); o.stop(t + .5); }
}

// Two small sounds made on the spot: a thread pulled through cloth, and a soft wooden tap.
export function ding(good) {
  const c = ctx ?? (ding.c ??= new AudioContext()); if (c.state === 'suspended') c.resume();
  const t = c.currentTime, g = c.createGain(); g.connect(c.destination);
  const notes = good ? [[523, 0], [659, .09], [784, .18]] : [[196, 0]];
  for (const [f, at] of notes) { const o = c.createOscillator(), e = c.createGain(); o.type = 'triangle'; o.frequency.value = f; e.gain.setValueAtTime(0, t + at); e.gain.linearRampToValueAtTime(good ? .09 : .07, t + at + .012); e.gain.exponentialRampToValueAtTime(.0001, t + at + (good ? .5 : .18)); o.connect(e).connect(g); o.start(t + at); o.stop(t + at + .6); }
}
