// Everything kept about her, in one small file: notes, words, how far she is. No recordings and no transcripts.
import { student } from './student.mjs';
const DAY = 86_400_000;
const WAIT = [0, 1, 3, 7, 14, 30, 60]; // days until a word comes back, longer each time she knows it
export const SKILLS = ['speaking', 'listening', 'grammar', 'vocabulary'];
const EMPTY = { notes: [], next: '', words: [], says: [], cards: [], needs: [], slips: [], own: [], build: null, rest: 0, sounds: [], level: null, course: { start: 0, at: null, done: {} }, lessons: [], used: { day: '', calls: 0, lookups: 0, ears: 0, dollars: 0 }, month: { name: '', dollars: 0 } };
const same = english => w => w.english.toLowerCase() === english.trim().toLowerCase();

export function createLearner(saved, save) {
  let data = { ...structuredClone(EMPTY), ...saved };
  return {
    get: () => structuredClone(data),
    change(edit) { const next = structuredClone(data), result = edit(next); save(next); data = next; return result; },
  };
}

const MOST_WORDS = 400;
const cut = (v, most) => String(v ?? '').trim().slice(0, most);
export function addWord(d, w, now = Date.now()) {
  w = { english: cut(w.english, 60), punjabi: cut(w.punjabi, 200), say: cut(w.say, 100), example: cut(w.example, 200) };
  const old = d.words.find(same(w.english));
  if (old) { old.due = now; old.box = Math.min(old.box, 1); return old; }
  const word = { ...w, box: 0, due: now };
  d.words.unshift(word);
  if (d.words.length > MOST_WORDS) d.words.splice(d.words.findLastIndex(x => x.done) > 0 ? d.words.findLastIndex(x => x.done) : MOST_WORDS, 1);
  return word;
}

export function gradeWord(d, english, knew, now = Date.now()) {
  const w = d.words.find(same(english));
  if (!w) return false;
  w.box = knew ? Math.min(w.box + 1, WAIT.length - 1) : 0;
  w.due = now + WAIT[w.box] * DAY;
  return true;
}

export const retireWord = (d, english) => { const w = d.words.find(same(english)); if (w) w.done = true; return !!w; };
export const dueWords = (d, most, now = Date.now()) => d.words.filter(w => !w.done && w.due <= now).sort((a, b) => a.due - b.due).slice(0, most);

// Sentences from her lessons that come back: { id: 'another:2', box, due }
export function addSay(d, id, knew, now = Date.now()) { const s = { id, box: knew ? 1 : 0, due: now + DAY * .7 }; d.says.push(s); if (d.says.length > 600) d.says.shift(); return s; }
export function gradeSay(d, id, knew, now = Date.now()) {
  const s = d.says.find(s => s.id === id);
  if (!s) return false;
  s.box = knew ? Math.min(s.box + 1, WAIT.length - 1) : 0; s.due = now + (WAIT[s.box] || .7) * DAY;
  return true;
}
export const dueSays = (d, most, now = Date.now()) => d.says.filter(s => s.due <= now).sort((a, b) => a.box - b.box || a.due - b.due).slice(0, most);

export function addLesson(d, review, { minutes, now = Date.now() }) {
  d.notes = review.notes.slice(0, 12).map(n => String(n).slice(0, 300));
  const level = review.rated && SKILLS.every(k => review.level?.[k] >= 1 && review.level[k] <= 12) ? Object.fromEntries(SKILLS.map(k => [k, review.level[k]])) : null;
  d.next = cut(review.next, 300);
  // A pocket card for something that is coming, and what her life asks for next.
  const lines = (review.card?.lines ?? []).slice(0, 5).map(l => ({ english: cut(l?.english, 160), punjabi: cut(l?.punjabi, 200) })).filter(l => l.english);
  if (lines.length) d.cards = [{ at: now, title: cut(review.card.title, 80), lines }, ...d.cards].slice(0, 30);
  for (const n of (review.needs ?? []).slice(0, 2)) if (cut(n, 200)) d.needs = [...d.needs, { at: now, text: cut(n, 200) }].slice(-12);
  d.lessons.push({ at: now, minutes, level });
  if (d.lessons.length > 3000) d.lessons.splice(2, 1); // the first two show where she started
}

// One talk is a rough guess, so a level is the average of three, and there is none before the second talk.
export function progress(d) {
  const rated = d.lessons.map(l => l.level).filter(Boolean);
  const mean = list => Object.fromEntries(SKILLS.map(k => [k, Math.round(list.reduce((s, l) => s + l[k], 0) / list.length)]));
  return rated.length < 2 ? null : { now: mean(rated.slice(-3)), start: mean(rated.slice(0, 2)), talks: rated.length };
}

const today = now => new Date(now).toLocaleDateString('en-CA', { timeZone: student.zone });
function roll(d, now) {
  const day = today(now);
  if (d.used.day !== day) d.used = { day, calls: 0, lookups: 0, ears: 0, dollars: 0 };
  if (d.month.name !== day.slice(0, 7)) d.month = { name: day.slice(0, 7), dollars: 0 };
}
export function spend(d, kind, most, now = Date.now()) {
  roll(d, now);
  if ((d.used[kind] ?? 0) >= most) return false;
  d.used[kind] = (d.used[kind] ?? 0) + 1;
  return true;
}
// Two purses: 'credits' (the free OpenAI credits) and 'dollars' (real money at Google).
export function pay(d, amount, now = Date.now(), purse = 'dollars') { roll(d, now); for (const p of [d.used, d.month]) p[purse] = (p[purse] ?? 0) + amount; }
// A day may use only a share of the month, so one long day can never leave her without a teacher for weeks.
export function canPay(d, monthly, now = Date.now(), share = .1, purse = 'dollars') { roll(d, now); return (d.month[purse] ?? 0) < monthly && (d.used[purse] ?? 0) < monthly * share; }
