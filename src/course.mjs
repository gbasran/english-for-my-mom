// What she does today, and every check inside a lesson. The app decides, she never has to: finish what was begun, bring back what
// is due, then the next lesson, one from her own life first.
import { compare } from './speech.mjs';
import { SCREENS, notEnglish } from './guide.mjs';
import { SKILLS, addSay, dueSays, dueWords, gradeSay, gradeWord } from './learner.mjs';

export const STATIONS = ['why', 'hear', 'say', 'yours', 'talk'];
const REVIEW_MOST = 4, SOUND = 32_000, LONGEST = 25 * SOUND, SHORTEST = SOUND / 4;
const text = (v, most) => typeof v === 'string' && v.trim() && v.length <= most ? v.trim() : null;

// The level check: which picture fits what she hears, which picture fits what she reads, and four things to say.
export const CHECK = {
  listen: [
    { english: 'I drink tea.', right: 'order-p2', pictures: ['order-p2', 'have-p3', 'times-p4'] },
    { english: 'I am waiting for the bus.', right: 'ing-p5', pictures: ['ing-p3', 'ing-p5', 'ing-p2'] },
    { english: 'I ate an apple.', right: 'went-p3', pictures: ['went-p4', 'order-p3', 'went-p3'] },
    { english: 'Could you hold my bag for a moment?', right: 'could-p5', pictures: ['could-p5', 'could-p3', 'could-p4'] },
    { english: 'It rained, so I stayed home.', right: 'because-p2', pictures: ['because-p5', 'because-p2', 'because-p4'] },
    { english: 'If it is hot, I will open the window.', right: 'if-p5', pictures: ['if-p4', 'if-p2', 'if-p5'] },
  ],
  speak: [
    { ask: 'ਆਪਣੇ ਬਾਰੇ ਅੰਗਰੇਜ਼ੀ ਵਿੱਚ ਦੱਸੋ: ਤੁਹਾਡਾ ਨਾਮ, ਪਰਿਵਾਰ ਤੇ ਕੰਮ।', ask_en: 'Tell about yourself: your name, your family and your work.', picture: 'have-p3' },
    { ask: 'ਇਸ ਤਸਵੀਰ ਵਿੱਚ ਕੀ ਹੋ ਰਿਹਾ ਹੈ? ਅੰਗਰੇਜ਼ੀ ਵਿੱਚ ਦੱਸੋ।', ask_en: 'What is happening in this picture?', picture: 'ing-p3' },
    { ask: 'ਕੱਲ੍ਹ ਤੁਸੀਂ ਕੀ-ਕੀ ਕੀਤਾ? ਅੰਗਰੇਜ਼ੀ ਵਿੱਚ ਦੱਸੋ।', ask_en: 'What did you do yesterday?', picture: 'went-p5' },
    { ask: 'ਕੋਈ ਬਹੁਤ ਤੇਜ਼ ਬੋਲ ਰਿਹਾ ਹੈ ਤੇ ਤੁਹਾਨੂੰ ਸਮਝ ਨਹੀਂ ਆਈ। ਤੁਸੀਂ ਉਸ ਨੂੰ ਅੰਗਰੇਜ਼ੀ ਵਿੱਚ ਕੀ ਕਹੋਗੇ?', ask_en: 'Somebody speaks very fast and you did not understand. What do you say?', picture: 'again-p2' },
  ],
  read: [
    { english: 'tea', right: 'order-p2', pictures: ['have-p3', 'order-p2', 'the-p3'] },
    { english: 'bus', right: 'works-p5', pictures: ['works-p5', 'order-p4', 'went-p3'] },
    { english: 'The door is open.', right: 'the-p3', pictures: ['the-p2', 'place-p4', 'the-p3'] },
    { english: 'Could you help me?', right: 'could-p2', pictures: ['have-p2', 'could-p2', 'think-p2'] },
    { english: 'I was late because the bus broke down.', right: 'because-p5', pictures: ['because-p5', 'because-p3', 'first-p3'] },
  ],
};

// Where to begin. Careful on purpose: a lesson that is a little easy builds trust, one that is too hard ends it.
export function startFrom({ speaking, listening }, listened) {
  const bySpeaking = speaking <= 2 ? 0 : speaking === 3 ? 2 : speaking === 4 ? 4 : speaking === 5 ? 6 : speaking === 6 ? 8 : 10;
  const byHearing = listened <= 1 ? 0 : listened <= 3 ? 2 : listened === 4 ? 5 : 11;
  return Math.min(bySpeaking, byHearing) * 3;
}

export function today(d, path, now) {
  const review = [...dueSays(d, REVIEW_MOST, now).map(s => ({ kind: 'say', id: s.id })), ...dueWords(d, REVIEW_MOST, now).map(w => ({ kind: 'word', id: w.english }))].slice(0, REVIEW_MOST);
  if (!d.level) return { kind: 'check', review: [] };
  const done = id => !!d.course.done[id];
  if (d.course.at && !done(d.course.at.id) && (path.includes(d.course.at.id) || d.own.some(o => o.id === d.course.at.id))) return { kind: 'lesson', why: 'resume', id: d.course.at.id, station: d.course.at.station, review };
  const own = d.own.find(o => !done(o.id));
  if (own) return { kind: 'lesson', why: 'own', id: own.id, station: 0, review };
  const next = path.slice(d.course.start).find(id => !done(id)) ?? path.find(id => !done(id));
  return next ? { kind: 'lesson', why: 'next', id: next, station: 0, review } : { kind: 'talk', review };
}

// ear and writer cost money; money(id) lets them ask first and pay after.
export function createCourse({ lessons, ear, mouth = async () => null, files, ai, learnerOf, money, now, json, log }) {
  const path = lessons.map(l => l.id), last = new Map(); // person -> what she said last, for the sound judge
  const find = (p, id) => lessons.find(l => l.id === id) ?? learnerOf(p.id).get().own.find(o => o.id === id)?.lesson;

  // l:<lesson>:<n> a sentence, r:<lesson>:<n> a reading word, o:<lesson>:<n> her own answer, c:<n> the level check, w:<word> a saved word
  function item(p, key) {
    const [kind, a, b] = String(key ?? '').split(':');
    if (!(kind === 'w' ? true : /^\d{1,2}$/.test(kind === 'c' ? a : b ?? ''))) return null;
    if (kind === 'w') { const w = learnerOf(p.id).get().words.find(w => w.english === key.slice(2)); return w && { kind, target: w.english }; }
    if (kind === 'c') return CHECK.speak[a] && { kind, n: +a, ask: CHECK.speak[a] };
    const l = find(p, a);
    if (kind === 'l') return l?.sentences[b] && { kind, id: a + ':' + b, target: l.sentences[b].english };
    if (kind === 'r') return l?.read.words[b] && { kind, target: l.read.words[b] };
    if (kind === 'o') return l?.yours[b] && { kind, ask: l.yours[b] };
    return null;
  }

  return {
    path, find,
    plan: d => today(d, path, now()),
    titles: d => [...lessons, ...d.own.map(o => o.lesson)].map(l => ({ id: l.id, step: l.step ?? null, title: l.title, title_en: l.title_en, done: !!d.course.done[l.id], own: !!l.own })),
    // What a review item looks like on her screen.
    shown(p, r) {
      if (r.kind === 'word') { const w = learnerOf(p.id).get().words.find(w => w.english === r.id); return w && { key: 'w:' + w.english, english: w.english, punjabi: w.punjabi }; }
      const [id, n] = r.id.split(':'), l = find(p, id), s = l?.sentences[n];
      return s && { key: 'l:' + r.id, lesson: id, n: +n, own: !!l.own, english: s.english, punjabi: s.punjabi, picture: s.picture };
    },
    // She asked for help in her own words. Answers with words, a voice and the button she needs. null when she asked nothing.
    async help(p, { screen, heard, target, question, sure, plain }) {
      const at = SCREENS[screen], a = await ai.guide({ screen: at, heard, target, question }, money(p.id), plain), say = text(a.say, 500);
      if (!say || !(a.asks === true || sure)) return null;
      const sound = await mouth(say, money(p.id), plain), name = sound && 'own-ask-' + Math.floor(Math.random() * 36 ** 6).toString(36);
      if (sound) { files.drop(p.id, 'own-ask'); files.put(p.id, name, sound); }
      return { question: true, say, press: Object.hasOwn(at.buttons, a.press) ? a.press : '', sound: name };
    },
    async ask(p, screen, pcm, plain) {
      if (!Object.hasOwn(SCREENS, screen ?? '') || !(pcm?.byteLength >= 2) || pcm.byteLength % 2 || pcm.byteLength > LONGEST) return json({ error: 'bad' }, 400);
      const heard = pcm.byteLength < SHORTEST ? '' : (await ear.hear(pcm, money(p.id), null)).trim().slice(0, 1200);
      return json(/[\p{L}\p{N}]/u.test(heard) ? await this.help(p, { screen, heard, sure: true, plain }) ?? { silent: true } : { silent: true });
    },
    async say(p, key, tries, pcm, { review, plain } = {}) {
      const it = item(p, key), learner = learnerOf(p.id);
      if (!it || !(pcm?.byteLength >= 2) || pcm.byteLength % 2 || pcm.byteLength > LONGEST) return json({ error: 'bad' }, 400);
      if (pcm.byteLength < SHORTEST) return json({ silent: true });
      // Told to expect English, the ear makes English out of everything. So when she answers freely, or hardly a word fits the
      // sentence, it listens once more without being told. Punjabi then means that she may be asking for help.
      const free = async () => (await ear.hear(pcm, money(p.id), null)).trim().slice(0, 1200), open = !it.target;
      const [said, first] = await Promise.all([ear.hear(pcm, money(p.id)), open ? free().catch(() => '') : '']), heard = said.trim().slice(0, 1200), some = /[\p{L}\p{N}]/u.test(heard);
      if (!some && !notEnglish(first)) return json({ silent: true });
      const near = !open && compare(it.target, heard), fits = near && near.words.filter(w => w.ok).length;
      if (open || fits < near.words.length / 2) {
        const own = open ? first : await free().catch(() => '');
        const a = notEnglish(own) && await this.help(p, { screen: review ? 'review' : { l: 'say', w: 'review', r: 'read', o: 'yours', c: 'check' }[it.kind], heard: own, target: it.target, question: it.ask?.ask_en, plain }).catch(e => { log('guide', e.message); return null; });
        if (a) return json(a);
        if (!some) return json({ silent: true });
        if (!open && !fits && (near.words.length > 2 || !/\p{Script=Latin}/u.test(heard))) return json({ unclear: true }); // somebody else, the television, or noise: not one word of the sentence
      }
      last.set(p.id, { pcm, target: it.target ?? '' });
      if (it.kind === 'c') { learner.change(d => { d.check = { ...d.check, ['s' + it.n]: heard }; }); return json({ heard }); }
      if (it.kind === 'o') {
        const j = await ai.judge(it.ask, heard, money(p.id)), better = text(j.better, 200) ?? it.ask.example;
        const right = j.right === true, r = compare(better, heard);
        return json({ heard, right, better, why: String(j.why ?? '').slice(0, 300), why_en: String(j.why_en ?? '').slice(0, 300), words: right ? [] : r.words });
      }
      const r = compare(it.target, heard);
      // Right at the first try: it comes back tomorrow, then ever later. Not right after three: it comes back tomorrow from the start.
      if (r.right || tries >= 3) learner.change(d => it.kind === 'w' ? gradeWord(d, it.target, r.right && tries <= 1, now()) : it.kind === 'l' && (d.says.some(s => s.id === it.id) ? gradeSay(d, it.id, r.right && tries <= 1, now()) : addSay(d, it.id, r.right && tries <= 1, now())));
      // The words she misses are remembered: a word missed again and again gets a lesson of its own.
      if (!r.right && it.kind === 'l') learner.change(d => { for (const w of r.words.filter(w => !w.ok).slice(0, 2)) d.slips = [...d.slips, { at: now(), want: w.word.toLowerCase(), said: heard.slice(0, 120), sentence: it.target }].slice(-60); });
      return json({ heard, ...r });
    },
    // How the last thing she said sounded. Asked for after the words were judged, so it never holds her up.
    async sounds(p) {
      const l = last.get(p.id); if (!l) return json({});
      last.delete(p.id);
      const s = await ear.sounds(l.pcm, l.target, money(p.id)).catch(e => { log('sounds', e.message); return null; });
      if (s) learnerOf(p.id).change(d => { d.sounds = [...d.sounds, { at: now(), clear: s.clear, flow: s.flow, word: s.clear < 4 ? s.word : '' }].slice(-60); });
      return json(s ?? {});
    },
    step(p, { id, station }) {
      const l = find(p, id), n = Math.trunc(Number(station));
      if (!l || !(n >= 0 && n <= STATIONS.length)) return json({ error: 'bad' }, 400);
      learnerOf(p.id).change(d => {
        if (n === STATIONS.length) { d.course.done[id] ??= now(); if (d.course.at?.id === id) d.course.at = null; } else if (!d.course.done[id]) d.course.at = { id, station: n };
      });
      return json({ ok: true });
    },
    async check(p, { listen, read }) {
      const learner = learnerOf(p.id), said = learner.get().check ?? {}, ok = (list, of) => of.filter((q, i) => Array.isArray(list) && list[i] === q.right).length;
      const heard = ok(listen, CHECK.listen), readOk = ok(read, CHECK.read);
      const lines = CHECK.speak.map((q, i) => said['s' + i] && `Asked: ${q.ask_en}\nShe said: ${said['s' + i]}`).filter(Boolean);
      let r = { speaking: 1, grammar: 1, vocabulary: 1 };
      if (lines.length) r = await ai.rate(lines.join('\n'), money(p.id));
      const n = v => Math.max(1, Math.min(12, Math.trunc(Number(v)) || 1)), listening = [1, 2, 3, 3, 4, 5, 7][heard], reading = [1, 1, 2, 3, 4, 5][readOk];
      const level = { speaking: n(r.speaking), listening, grammar: n(r.grammar), vocabulary: n(r.vocabulary), reading };
      return json(learner.change(d => {
        const again = !!d.level;
        d.level = { at: now(), ...level, first: d.level?.first ?? level }; delete d.check;
        d.course.start = again ? Math.max(d.course.start, startFrom(level, heard)) : startFrom(level, heard);
        d.lessons.push({ at: now(), minutes: 4, level: Object.fromEntries(SKILLS.map(k => [k, level[k]])) });
        return { level: d.level, start: path[d.course.start] };
      }));
    },
    lesson(p, id) { const l = find(p, id); return l ? json(l) : json({ error: 'not found' }, 404); },
  };
}
