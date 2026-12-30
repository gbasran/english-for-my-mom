// Who may come in, what each person has learned, and every call. The phone is never trusted: it sends sound and button presses,
// and everything that costs money is counted and stopped here.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { SITUATIONS } from './tutor.mjs';
import { CHECK, createCourse } from './course.mjs';
import { inPieces } from './pieces.mjs';
import { asked, holdAgainst } from './speech.mjs';
import { addLesson, addWord, canPay, createLearner, dueWords, gradeWord, pay, progress, retireWord, spend } from './learner.mjs';

const CALLS_A_DAY = 40, LOOKUPS_A_DAY = 100, EARS_A_DAY = 500, CHECKS_A_DAY = 10, ASKS_A_DAY = 100, PHONES = 4;
// These cost money, and what they cost is only known afterwards. So one person may have a few running and never a flood.
const COSTLY = ['say', 'ask', 'sounds', 'explain', 'check'], AT_ONCE = 3, SPOKEN = ['say', 'ask'];
const MINUTE = 60_000, INVITE_DAYS = 7, HOLD = 45_000, QUIET_MOST = 3 * MINUTE, CALL_MOST = 60 * MINUTE, MOST_TALK = 40_000;
const MOST_SOUND = 25 * 32_000; // bytes, 25 seconds of 16 kHz sound
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789';
const HELP = {
  slower: 'she pressed "slower". Say your last point again, much slower and in shorter pieces. Stay slower from now on.',
  punjabi: 'she pressed "in Punjabi". Explain your last point in simple Punjabi.',
  simpler: 'she pressed "simpler". Explain your last point in very simple English.',
  again: 'she pressed "again". Say your last point once more, in easier words.',
  stuck: 'she has been silent since the bell and may not know what to do. Do not go on with something new. Kindly, in at most two short sentences: tell her it is her turn, which one thing she can say now, and that she may also ask you anything in Punjabi. Then wait.',
  lost: 'she pressed "help". In at most two short sentences: when the bell rings it is her turn and she just speaks, as on the phone, and she can ask you anything in Punjabi. Then ask her what is not clear, and wait.',
};
const HEADERS = { 'cache-control': 'no-store', 'content-type': 'application/json', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' };
const json = (body, status = 200, more) => new Response(JSON.stringify(body), { status, headers: { ...HEADERS, ...more } });
const text = (v, most) => typeof v === 'string' && v.trim() && v.length <= most ? v.trim() : null;
const hash = s => createHash('sha256').update(s).digest('hex');
const same = (a, b) => { const x = Buffer.from(hash(String(a))), y = Buffer.from(hash(String(b))); return timingSafeEqual(x, y); };
const makeCode = () => [...randomBytes(64)].filter(b => b < 248).slice(0, 16).map(b => LETTERS[b % 31]).join('');
const COOKIE = /(?:^|;\s*)__Host-who=([a-z0-9]{8})\.([\w-]{43})(?:;|$)/;
export const hasCookie = req => COOKIE.test(req.headers.get('cookie') ?? '');
// A body has to say how long it is, before anybody reads it.
export const rightSize = (req, path) => req.method !== 'POST' || (/^\d{1,7}$/.test(req.headers.get('content-length') ?? '') && Number(req.headers.get('content-length')) <= (SPOKEN.includes(path.slice(5)) ? MOST_SOUND : 5000));

// What each purse may spend in a month, and the share of it that one person may use in a day.
export const LIMITS = { credits: { monthly: 90, share: .05 }, dollars: { monthly: 20, share: .1 } };

// store: get(key), put(key, value). Both answer at once.  voices: [{ name, purse, open }], the first one that works is used.
export function createHouse({ store, ai, ear, mouth, lessons, builder, wake = () => {}, voices, admin, limits = LIMITS, log = console.error, now = Date.now }) {
  if (!(admin?.length >= 32)) return { fetch: async () => json({ error: 'closed' }, 503), talk: (_, ws) => ws.close(1008) };
  const people = createLearner({ list: [], ...store.get('people') }, d => store.put('people', d));
  const total = createLearner(store.get('total') ?? {}, d => store.put('total', { used: d.used, month: d.month }));
  const running = new Map(), learners = new Map(), calls = new Map(), sockets = new Map(); // person id -> open lines from their phones
  const learnerOf = id => { if (!learners.has(id)) learners.set(id, createLearner(store.get('learner:' + id) ?? {}, d => store.put('learner:' + id, d))); return learners.get(id); };
  const person = id => people.get().list.find(p => p.id === id && !p.off);
  const mayPay = (id, purse) => { const l = limits[purse]; return !!l && total.change(d => canPay(d, l.monthly, now(), 1, purse)) && learnerOf(id).change(d => canPay(d, l.monthly, now(), l.share, purse)); };
  const mayAny = id => Object.keys(limits).some(purse => mayPay(id, purse));
  const paid = (id, amount, purse) => { total.change(d => pay(d, amount, now(), purse)); learnerOf(id).change(d => pay(d, amount, now(), purse)); };
  const money = id => ({ may: purse => mayPay(id, purse), paid: (amount, purse) => paid(id, amount, purse) });
  const files = { put: (id, name, v) => store.put(`file:${id}:${name}`, v), get: (id, name) => store.get(`file:${id}:${name}`), drop: (id, lesson) => store.drop?.(`file:${id}:${lesson}-`) };
  const course = createCourse({ lessons, ear, mouth, files, ai, learnerOf, money, now, json, log });
  const maker = builder?.({ learnerOf, money, files, path: course.path, names: lessons.map(l => l.title_en), now, log });
  const shown = w => ({ english: w.english, punjabi: w.punjabi, say: w.say, example: w.example });

  function who(req) {
    const [, id, token] = (req.headers.get('cookie') ?? '').match(COOKIE) ?? [];
    const p = id && person(id);
    const h = token && hash(token);
    return p && p.phones.some(x => same(x.hash, h)) ? { id: p.id, phone: h } : null;
  }
  const stillIn = p => !!person(p.id)?.phones.some(x => same(x.hash, p.phone));
  // Only words the teacher said in this talk, or that are on her list, may be asked about. So nobody can slip in a question of their own.
  const saidIn = (c, word) => { const l = c?.talk.findLast(t => t.who === 'tutor' && ` ${t.text.toLowerCase()} `.match(new RegExp(`[^a-z]${word.toLowerCase()}[^a-z]`))); return l?.text; };
  const WORD = /^[A-Za-z][A-Za-z '’-]{0,59}$/;

  // ---- one call
  // The sentence she should say, as the teacher put it in quotation marks. Her answer is held against it here, word by word,
  // because the voice itself lets small mistakes pass.
  function checkHer(c, phone, late) {
    if (c.over) return;
    // The voice may already be answering, or have cut into the middle of her sentence. So look for her last words, put pieces
    // together that only a sound or two of the voice came between, and hold them against the last sentence asked for before them.
    const at = c.talk.findLastIndex(t => t.who === 'her'), said = c.talk[at], from = c.talk.findLastIndex((t, i) => i < at && i >= at - 6 && t.who === 'tutor' && asked(t.text));
    if (from < 0 || c.settled === c.talk[from]) return; // nothing asked for, or she has said it right already
    let whole = said.text;
    for (let i = at - 1; i - 1 > from && c.talk[i].text.trim().length <= 14; i -= 2) whole = c.talk[i - 1].text + ' ' + whole;
    const r = [said.text, whole].map(t => holdAgainst(c.talk[from].text, t)).filter(Boolean).sort((a, b) => a.wrong - b.wrong)[0];
    if (!r) return; // she said something of her own, that is her good right
    // Her last words can still be on the way: when only the end is missing, look once more a little later.
    if (r.tail && !late) { c.check = setTimeout(() => checkHer(c, phone, true), 1300); return; }
    if (!r.tell) { c.settled = c.talk[from]; if (c.loose) return; } // this voice may have mended her words, so "right" is not proven
    phone({ said: r.said });
    if (r.tell && c.told !== said) { c.told = said; c.voice?.tell(r.tell); } // once for each thing she says
  }

  function call(id, lesson) {
    const c = { id, lesson, talk: [], began: now(), heard: now(), bytes: 0, tries: 0, fails: {}, handles: {}, graded: new Set() };
    const phone = o => { try { c.phone?.send(o instanceof Uint8Array ? o : JSON.stringify(o)); } catch {} };
    const line = (who, t) => { const l = c.talk.at(-1); if (l?.who === who) l.text += t; else c.talk.push({ who, text: t }); };
    const on = {
      ready() { c.up = now(); phone({ ready: true }); },
      audio: phone, hush: () => phone({ hush: true }),
      her(t) { if (t.trim()) c.heard = now(); else if (c.talk.at(-1)?.who !== 'her') return; line('her', t); phone({ her: t }); clearTimeout(c.check); c.check = setTimeout(() => checkHer(c, phone), 700); },
      tutor(t) { c.greeted = true; line('tutor', t); phone({ tutor: t }); },
      tool(name, a) {
        if (name === 'word_result' && text(a.english, 300)) c.graded.add(a.english.toLowerCase()), learnerOf(id).change(d => gradeWord(d, a.english, a.knew === true));
        if (name !== 'save_word') return;
        const w = Object.fromEntries(['english', 'punjabi', 'say', 'example'].map(k => [k, text(a[k], 300)]));
        if (w.english && w.punjabi) phone({ card: shown(learnerOf(id).change(d => addWord(d, w))) });
      },
      // What cannot be counted is not carried on.
      paid(amount, purse) { try { paid(id, amount, purse); if (mayPay(id, purse) || c.enough || c.over) return; c.enough = true; phone({ enough: true }); setTimeout(() => end(c), 8000); } catch (e) { log('count', e.message); end(c); } },
    };
    async function open() {
      const v = voices.filter(v => mayPay(id, v.purse)).sort((a, b) => (c.fails[a.name] ?? 0) - (c.fails[b.name] ?? 0))[0];
      if (!v) { phone({ enough: true }); return end(c); }
      if (c.tries++ > 3) { phone({ lost: true }); return end(c); }
      const d = learnerOf(id).get(), handle = c.handles[v.name];
      let line, up = 0, gone = false;
      const closed = () => {
        if (gone) return;
        gone = true; c.voice = null; c.handles[v.name] = line?.handle() ?? handle;
        if (up && now() - up > 30_000) c.tries = 0; else c.fails[v.name] = (c.fails[v.name] ?? 0) + 1;
        if (!c.over) setTimeout(() => { if (!c.over) open(); }, 300 + 700 * (c.tries - 1));
      };
      try {
        line = await v.open({ ...lesson, handle, greet: !c.greeted, talk: handle ? [] : c.talk, lesson: course.find({ id }, lesson.lesson), notes: d.notes, level: progress(d)?.now ?? d.level, words: dueWords(d, 4, now()) },
          { ...on, ready() { up = now(); on.ready(); }, paid: amount => on.paid(amount, v.purse), closed });
        if (c.over || gone) return line.close();
        c.voice = line; c.loose = !!v.loose;
        setTimeout(() => { if (!up && !gone) { log('voice', v.name + ' did not start'); line.close(); closed(); } }, 8000);
      } catch (e) { log('voice', e.message); closed(); }
    }
    c.watch = setInterval(() => { if (now() - c.heard > QUIET_MOST || now() - c.began > CALL_MOST) end(c); }, 20_000);
    c.open = open;
    return c;
  }
  function end(c) {
    return c.over ??= (async () => {
      clearInterval(c.watch); clearTimeout(c.hold); clearTimeout(c.check);
      c.voice?.close(); try { c.phone?.close(1000); } catch {}
      const learner = learnerOf(c.id), lines = c.talk.map(t => `${t.who === 'her' ? 'Student' : 'Teacher'}: ${t.text.trim()}`);
      if (!lines.some(l => l.startsWith('Student: ') && l.length > 12)) return { did_well: '', sentence: '' };
      const review = await ai.review(lines.join('\n').slice(-MOST_TALK), { notes: learner.get().notes, words: learner.get().words.filter(w => !w.done).slice(0, 60).map(w => w.english), mode: c.lesson.mode }, money(c.id), c.lesson.english);
      learner.change(d => {
        const has = w => d.words.some(x => x.english.toLowerCase() === String(w?.english).trim().toLowerCase());
        for (const p of (review.practised ?? []).slice(0, 20)) if (has(p) && !c.graded.has(p.english.toLowerCase())) gradeWord(d, p.english, p.knew === true, now());
        for (const w of (review.words ?? []).slice(0, 5)) if (text(w?.english, 60) && text(w.punjabi, 300) && !has(w)) addWord(d, w, now());
        addLesson(d, review, { minutes: Math.round((now() - c.began) / MINUTE), now: now() });
      });
      if (maker?.wants(c.id)) wake();
      return { did_well: String(review.did_well ?? '').slice(0, 600), sentence: String(review.sentence ?? '').slice(0, 300), card: review.card?.lines?.length ? learner.get().cards[0] : null };
    })().catch(e => { log('review', e.message); return { did_well: '', sentence: '' }; })
      .finally(() => setTimeout(() => { if (calls.get(c.id) === c) calls.delete(c.id); }, 30_000));
  }

  // The phone may say: start (first), sound, a help button, "say this word", or a pause. Nothing else reaches the teacher.
  function talk(p, ws) {
    let c = null;
    const mine = sockets.get(p.id) ?? new Set(); sockets.set(p.id, mine); mine.add(ws);
    const late = setTimeout(() => { if (!c) ws.close(1008); }, 10_000);
    const drop = () => { clearTimeout(late); mine.delete(ws); if (c && c.phone === ws && !c.over) { c.phone = null; c.hold = setTimeout(() => end(c), HOLD); } };
    ws.addEventListener('close', drop); ws.addEventListener('error', drop);
    ws.addEventListener('message', e => {
      if (typeof e.data !== 'string') {
        const n = e.data.byteLength;
        if (!c || c.phone !== ws || c.over || !n || n % 2 || n > 32_000) return;
        c.bytes += n;
        if (c.bytes < ((now() - c.began) / 1000 + 15) * 32_000 * 1.2) c.voice?.hear(e.data); // nobody speaks faster than time passes
        return;
      }
      let m; try { m = e.data.length < 1000 && JSON.parse(e.data); } catch {}
      if (!m || typeof m !== 'object') return ws.close(1008);
      if (c) {
        if (c.phone !== ws || c.over) return;
        if (m.pause) c.voice?.pause();
        else if (Object.hasOwn(HELP, m.help ?? '')) c.voice?.tell(HELP[m.help]);
        else if (typeof m.word === 'string' && WORD.test(m.word) && (saidIn(c, m.word) || learnerOf(p.id).get().words.some(w => w.english === m.word))) c.voice?.tell(`she wants to hear the word "${m.word}". Say it slowly twice, then once in a short sentence.`);
        return;
      }
      if (!stillIn(p)) return ws.close(1008);
      const old = calls.get(p.id);
      if (m.again && old && !old.over) { const was = old.phone; clearTimeout(old.hold); c = old; c.phone = ws; try { was?.close(1000); } catch {} if (c.voice) ws.send('{"ready":true}'); return; }
      const { mode, situation, lesson, english } = m.start ?? {};
      if (!['talk', 'lesson', 'moment', 'ready'].includes(mode) || (situation != null && !Object.hasOwn(SITUATIONS, situation)) || (mode === 'lesson' && !course.find(p, lesson))) return ws.close(1008);
      if (!mayAny(p.id) || !learnerOf(p.id).change(d => spend(d, 'calls', CALLS_A_DAY, now()))) { ws.send('{"enough":true}'); return ws.close(1000); }
      if (old) end(old); // one call at a time for each person
      c = call(p.id, { mode, situation, lesson: mode === 'lesson' ? lesson : learnerOf(p.id).get().course.at?.id, english: english === true }); c.phone = ws; calls.set(p.id, c); c.open();
    });
  }

  // ---- questions from the app
  const api = {
    state(p) {
      const d = learnerOf(p.id).get(), week = d.lessons.filter(l => l.at > now() - 7 * 1440 * MINUTE), plan = course.plan(d);
      if (maker?.wants(p.id)) wake();
      return json({ name: person(p.id)?.name ?? '', check: CHECK, today: { ...plan, review: plan.review.map(r => course.shown(p, r)).filter(Boolean) }, titles: course.titles(d), start: d.course.start, level: d.level, progress: progress(d), next: d.next,
        words: d.words.filter(w => !w.done).map(shown), cards: d.cards, talks: d.lessons.length, making: !!d.build,
        family: { week_minutes: week.reduce((s, l) => s + l.minutes, 0), week_talks: week.length, credits: d.month.credits ?? 0, dollars: d.month.dollars ?? 0 } });
    },
    file(p, b, url, range) {
      const name = url.searchParams.get('name') ?? '', v = /^own-[a-z0-9]{1,12}-[a-z0-9]{1,6}$/.test(name) && files.get(p.id, name);
      if (!v) return json({ error: 'not found' }, 404);
      return inPieces(v, range, { ...HEADERS, 'cache-control': 'private, max-age=604800', 'content-type': /-p\d$/.test(name) ? 'image/webp' : 'audio/mpeg' });
    },
    lesson: (p, b, url) => course.lesson(p, url.searchParams.get('id')),
    say: (p, b, url) => !mayAny(p.id) || !learnerOf(p.id).change(d => spend(d, 'ears', EARS_A_DAY, now())) ? json({ error: 'enough for today' }, 429) : course.say(p, url.searchParams.get('item'), Number(url.searchParams.get('try')) || 1, b, { review: url.searchParams.has('review'), plain: url.searchParams.has('english') }),
    ask: (p, b, url) => !mayAny(p.id) || !learnerOf(p.id).change(d => spend(d, 'asks', ASKS_A_DAY, now())) ? json({ error: 'enough for today' }, 429) : course.ask(p, url.searchParams.get('screen'), b, url.searchParams.has('english')),
    sounds: p => course.sounds(p),
    step: (p, b) => course.step(p, b),
    check: (p, b) => learnerOf(p.id).change(d => spend(d, 'checks', CHECKS_A_DAY, now())) ? course.check(p, b) : json({ error: 'enough for today' }, 429),
    async explain(p, { word, english }) {
      const sentence = WORD.test(word ?? '') && saidIn(calls.get(p.id), word);
      if (!sentence) return json({ error: 'bad word' }, 400);
      if (!mayAny(p.id) || !learnerOf(p.id).change(d => spend(d, 'lookups', LOOKUPS_A_DAY, now()))) return json({ error: 'enough for today' }, 429);
      const w = await ai.explain(word, sentence.slice(-600), money(p.id), english === true);
      return json(shown(learnerOf(p.id).change(d => addWord(d, w))));
    },
    known: (p, { english }) => json({ ok: !!text(english, 300) && !!learnerOf(p.id).change(d => retireWord(d, english)) }),
    async finish(p) { const c = calls.get(p.id); return json(c ? await end(c) : { did_well: '', sentence: '' }); },
  };

  // An invite registers a phone. It works twice within the hour of its first use, because an iPhone may keep the
  // home screen app apart from Safari, and after that never again.
  function join({ code }) {
    const h = hash(String(code ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')), token = randomBytes(32).toString('base64url');
    const fits = p => !p.off && p.invite && p.invite.left > 0 && p.invite.until > now() && same(p.invite.hash, h);
    const id = people.get().list.some(fits) && people.change(d => { // a wrong code writes nothing
      const p = d.list.find(fits);
      p.invite.left--; p.invite.until = Math.min(p.invite.until, now() + 60 * MINUTE);
      p.phones = [...p.phones, { hash: hash(token), at: now() }].slice(-PHONES);
      return p.id;
    });
    return id ? json({ ok: true }, 200, { 'set-cookie': `__Host-who=${id}.${token}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=34560000` }) : json({ error: 'not a valid invite' }, 403);
  }

  // Only for the owner, with the admin key.
  function manage({ job, name }) {
    if (job === 'copy') return json({ people: people.get().list.map(({ id, name, off }) => ({ id, name, off, learner: learnerOf(id).get() })) });
    if (job === 'list') return json({ month: total.get().month, people: people.get().list.map(p => { const d = learnerOf(p.id).get(); return { name: p.name, locked_out: !!p.off, phones: p.phones.length, invite_open: !!(p.invite && p.invite.left > 0 && p.invite.until > now()), talks: d.lessons.length, last_talk: d.lessons.at(-1)?.at ?? null, credits: d.month.credits ?? 0, dollars: d.month.dollars ?? 0 }; }) });
    if (job === 'reset') { name = text(name, 40); const p = people.get().list.find(p => !p.off && p.name === name); if (!p) return json({ error: 'nobody of that name' }, 404); const old = calls.get(p.id); if (old && !old.over) { old.talk = []; end(old); } learnerOf(p.id).change(d => { const { used, month } = d; for (const k of Object.keys(d)) delete d[k]; Object.assign(d, createLearner({}, () => {}).get(), { used, month }); }); store.drop?.(`file:${p.id}:`); return json({ ok: true }); }
    name = text(name, 40);
    if (!name || !['invite', 'remove'].includes(job)) return json({ error: 'bad request' }, 400);
    const code = makeCode();
    const id = people.change(d => {
      let p = d.list.find(p => p.name.toLowerCase() === name.toLowerCase());
      if (job === 'remove') { if (p) { p.off = true; p.phones = []; p.invite = null; } return p?.id; }
      if (!p) d.list.push(p = { id: [...randomBytes(8)].map(b => LETTERS[b % 31]).join(''), name, phones: [] });
      p.off = false; p.invite = { hash: hash(code), until: now() + INVITE_DAYS * 1440 * MINUTE, left: 2 };
      return p.id;
    });
    if (job === 'remove') { const c = calls.get(id); for (const ws of [...sockets.get(id) ?? []]) try { ws.close(1008); } catch {} if (c) end(c); return json({ ok: !!id }); }
    return json({ code });
  }

  return {
    who, talk,
    // One step of lesson making for each person who waits for one. Answers whether to come back soon.
    async build() { let more = false; for (const p of people.get().list) if (!p.off && maker?.wants(p.id) && await maker.work(p.id)) more = true; return more; },
    async fetch(req) {
      const url = new URL(req.url), job = url.pathname.slice(5), post = req.method === 'POST';
      if (!rightSize(req, url.pathname)) return json({ error: 'too long' }, 413);
      try {
        let body = {};
        if (post && !SPOKEN.includes(job)) { const raw = await req.text(); if (raw.length > 5000) return json({ error: 'too long' }, 413); try { body = JSON.parse(raw); } catch {} if (!body || typeof body !== 'object') body = {}; }
        if (job === 'people') return post && same(req.headers.get('authorization') ?? '', 'Bearer ' + admin) ? manage(body) : json({ error: 'not found' }, 404);
        if (post && req.headers.get('origin') !== url.origin) return json({ error: 'not found' }, 404);
        if (job === 'join' && post) return join(body);
        const p = who(req);
        if (!p) return json({ error: 'not invited' }, 401);
        if (!Object.hasOwn(api, job) || post === ['state', 'lesson', 'file'].includes(job)) return json({ error: 'not found' }, 404);
        if (!COSTLY.includes(job)) return await api[job](p, body, url, req.headers.get('range'));
        if ((running.get(p.id) ?? 0) >= AT_ONCE) return json({ error: 'one after the other' }, 429);
        running.set(p.id, (running.get(p.id) ?? 0) + 1);
        try { if (SPOKEN.includes(job)) body = new Uint8Array(await req.arrayBuffer()); return await api[job](p, body, url); } finally { running.set(p.id, running.get(p.id) - 1); }
      } catch (e) { log(job, e.message); return json({ error: 'not working right now' }, 502); }
    },
  };
}
