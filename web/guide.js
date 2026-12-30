// Lost? The help button says what this screen is for and then listens: she asks in her own words, Amrita answers and the right button glows.
// The same answer comes when she asks in the middle of a lesson instead of saying the sentence.
import { $, HELP, T, both, closeSheet, helpNow, isCalm, make, openSheet, pa, sendQuestion, sleep, tell } from './ui.js';
import { play } from './sound.js';
import { micButton } from './mic-button.js';
import { askAmrita } from './call.js';

const WHERE = { gold: '.gold:not(.talk)', mic: '.talk', listen: '.pair .patch:first-child', slow: '.pair .patch:last-child', show: '.tools .wide', picture: '.four, .three, .ear, .list, .tiles', skip: '#foot .quiet', home: '.corner.left[data-go]', talk: '#doors .door:first-child', mine: '#doors .door:last-child', cloth: '.strip' };
export function point(press) {
  const b = WHERE[press] && document.querySelector('main:not([hidden])')?.querySelector(WHERE[press]); if (!b) return;
  b.classList.add('here'); b.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); addEventListener('pointerdown', () => b.classList.remove('here'), { once: true, capture: true });
}
// Speaks her answer. Without a voice the words stay long enough to be read.
export const answer = ({ say, sound }) => sound ? play('api/file?name=' + sound) : sleep(1500 + say.length * 70);

$('help').onclick = async () => {
  if (askAmrita()) return;
  const name = helpNow(), h = HELP[name]; if (!h) return;
  const words = pa(both(h.pa, h.en), 'lead'), place = make('div', 'mic-place'); openSheet(words, place);
  const m = micButton(place, { label: T('ਪੁੱਛੋ') }); tell(name);
  for (let cue = 'ask'; ;) {
    let r; try { const pcm = await m.take(cue); if (!pcm) { cue = null; continue; } m.busy(true); r = await sendQuestion(name, pcm); } catch { closeSheet(); return; } finally { m.busy(false); }
    if (!words.isConnected || $('sheet').hidden) return;
    if (r.silent) { cue = null; tell('silent'); continue; }
    words.textContent = r.say; const heard = await answer(r); cue = null;
    if (heard === false || !words.isConnected || $('sheet').hidden || !isCalm(true)) continue;
    if (r.press) { await sleep(600); if (words.isConnected && !$('sheet').hidden && isCalm(true)) { closeSheet(); point(r.press); return; } }
  }
};
