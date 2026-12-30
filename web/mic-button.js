// The gold microphone. Amrita says "now you", the bell rings, and the phone listens by itself. Pressing it works at any time too.
import { T, $, button, isCalm, make, sleep, tell } from './ui.js';
import { BELL, bell, listen, micOpen, openMic, stop } from './sound.js';
import { svg, voiceThread } from './stitch.js';
export const micShape = () => svg('svg', { viewBox: '0 0 48 48', class: 'mic', 'aria-hidden': 'true' }, svg('rect', { x: 17, y: 5, width: 14, height: 24, rx: 7 }), svg('path', { d: 'M10 22v2a14 14 0 0 0 28 0v-2M24 38v6' }));

// Before the phone asks for the microphone she sees and hears what will come. An iPhone asks at every fresh start.
// true, false when it is not allowed, or 'press' when the phone wants her to press something first.
export async function mayListen() {
  const open = () => openMic().then(() => true, e => e.press ? 'press' : false);
  if (micOpen()) return open();
  const asked = await navigator.permissions?.query({ name: 'microphone' }).then(p => p.state, () => 'prompt') ?? 'prompt';
  if (asked !== 'granted') {
    const veil = $('allow'); veil.hidden = false; tell('allow');
    await new Promise(r => { $('allow-ok').onclick = r; });
    stop(); try { return await open(); } finally { veil.hidden = true; }
  }
  return open();
}

const NEVER = new Promise(() => {});
export function micButton(place, { label = T('ਬੋਲੋ'), before = () => {} } = {}) {
  const thread = voiceThread(), text = make('span', '', label), b = button('', null, 'gold talk'), inSheet = !!place.closest('#sheet'); b.append(micShape(), text);
  place.replaceChildren(thread.root, b);
  let over = false; const gone = () => over || !b.isConnected || !!place.closest('main, #sheet')?.hidden;
  // Waits until it is quiet, says that it is her turn, and tries again when something came in between.
  async function lead(cue, it) {
    for (;;) {
      for (let calm = 0; calm < 3; calm = isCalm(inSheet) ? calm + 1 : 0) { if (it.over || gone()) return 'gone'; await sleep(100); }
      if (await tell(cue)) return 'turn';
    }
  }
  return { thread, off() { over = true; thread.stop(); }, busy(on) { b.disabled = on; text.textContent = on ? T('ਸੁਣ ਰਹੀ ਹਾਂ…') : label; thread.root.classList.toggle('thinking', on); },
    // Resolves with the sound, or null when nobody spoke. cue: what Amrita says before the bell. Without one she waits for a press.
    async take(cue) {
      for (;;) {
        const it = {}, pressed = new Promise(r => { b.onclick = () => r('press'); });
        b.classList.toggle('waits', !!cue); b.classList.toggle('here', !cue); if (cue) text.textContent = T('ਪਹਿਲਾਂ ਸੁਣੋ…');
        const by = await (cue ? Promise.race([pressed, lead(cue, it)]) : pressed); it.over = true; b.onclick = null; b.classList.remove('waits', 'here'); text.textContent = label;
        if (by === 'gone') return NEVER;
        stop(); const may = await mayListen(); if (gone()) return NEVER;
        if (!may) throw Object.assign(new Error('mic'), { mic: true });
        if (may === 'press') { cue = null; tell('ready'); continue; }
        before(); const l = listen({ level: thread.level, deaf: BELL + 80 }); bell();
        b.classList.add('on'); text.textContent = T('ਤੁਹਾਡੀ ਵਾਰੀ, ਬੋਲੋ'); b.onclick = () => l.finish();
        const pcm = await l.done; b.classList.remove('on'); b.onclick = null; text.textContent = label;
        if (gone()) return NEVER;
        if (pcm !== undefined) return pcm;
      }
    } };
}
