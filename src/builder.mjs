// Makes lessons by itself, out of her own life: what she could not say in a talk, or a word she keeps getting wrong.
// One small step at a time, each saved before the next, so a lost step is only done again. Nothing half made ever reaches her.
import { Buffer } from 'node:buffer';
import { ENGLISH, FIXES, LESSON, PUNJABI, applyFixes, clips, complete, drawing, look, write } from './recipe.mjs';
import { compare } from './speech.mjs';

const WEEK = 7 * 86_400_000, A_WEEK = 2, TRIES = 4, MOST_OWN = 40;
const PRICE = { 'gpt-6.2-sol': [2e-6, 10e-6], 'gpt-6.3-astra': [8e-6, 40e-6] }, count = v => Math.max(0, Number(v) || 0);

// What the next lesson of her own should be about, or null.
export function wanted(d, path, now) {
  if (d.build) return d.build.need;
  if (d.rest > now - WEEK) return null; // the last one failed for good, so nothing new is tried for a week
  if (d.own.some(o => !d.course.done[o.id]) || d.own.filter(o => o.at > now - WEEK).length >= A_WEEK) return null;
  if (d.needs.length) return d.needs[0].text;
  const by = new Map(); for (const s of d.slips) by.set(s.want, [...by.get(s.want) ?? [], s]);
  const often = [...by.entries()].filter(([w]) => !d.own.some(o => o.need?.includes('"' + w + '"'))).sort((a, b) => b[1].length - a[1].length)[0];
  if (often?.[1].length >= 3) return `She keeps missing the word "${often[0]}" when she speaks. What she said: ${often[1].slice(-4).map(s => `"${s.said}" for "${s.sentence}"`).join('; ')}. Build the idea of this word from the ground up, in situations from her own life.`;
  if (d.level && path.every(id => d.course.done[id])) return 'She has finished the whole course. Choose the one next thing that would help her most in her daily life, a step above what the course covered, and not one of the lessons she already has.';
  return null;
}

export function createBuilder({ openai, style, files, learnerOf, money, path, names, now = Date.now, fetcher = (...a) => fetch(...a), log = console.error }) {
  const post = async (where, body, json = true) => {
    const r = await fetcher('https://api.openai.com/v1/' + where, { method: 'POST', signal: AbortSignal.timeout(240_000), headers: { authorization: 'Bearer ' + openai, ...(json && { 'content-type': 'application/json' }) }, body: json ? JSON.stringify(body) : body });
    if (!r.ok) throw new Error(where + ' ' + r.status);
    return r;
  };
  async function ask(model, input, schema, effort, paid) {
    const o = await (await post('responses', { model, input, store: false, max_output_tokens: 16_000, reasoning: { effort }, text: { format: { type: 'json_schema', name: 'a', strict: true, schema } } })).json();
    paid(count(o.usage?.input_tokens) * PRICE[model][0] + count(o.usage?.output_tokens) * PRICE[model][1]);
    return JSON.parse(o.output.flatMap(x => x.content ?? []).map(c => c.text ?? '').join(''));
  }
  const STEPS = {
    async write(b, d, paid) {
      const lesson = await ask('gpt-6.2-sol', write({ need: b.need, notes: d.notes, level: JSON.stringify(d.level ?? 'beginner'), root: 'Find the one idea under this need that she can carry to other situations, and grow it from something she knows.', covered: [...names, ...d.own.map(o => o.lesson.title_en)].join('; ') }), LESSON, 'high', paid);
      if (!complete(lesson)) throw new Error('not complete');
      return { lesson, step: 'look' };
    },
    async look(b, d, paid) {
      const lesson = structuredClone(b.lesson);
      applyFixes(lesson, (await ask('gpt-6.3-astra', look({ root: b.need }, b.lesson), FIXES, 'low', paid)).fixes);
      return { lesson: complete(lesson) ? lesson : b.lesson, step: 'p1' };
    },
    async voice(b, d, paid, id) {
      const list = clips(b.lesson);
      await Promise.all([0, 1, 2, 3].map(async k => { for (let i = k; i < list.length; i += 4) {
        const [name, text, english] = list[i];
        const sound = new Uint8Array(await (await post('audio/speech', { model: 'gpt-4o-mini-tts', voice: 'marin', input: text, instructions: english ? ENGLISH : PUNJABI, response_format: 'mp3' })).arrayBuffer());
        paid(.015 * Math.max(.05, text.length / 700)); files.put(id, b.id + '-' + name, sound);
      } }));
      return { step: 'ready' };
    },
  };
  async function picture(b, p, paid, id) {
    const f = new FormData();
    f.set('model', 'gpt-image-2.6-flare'); f.set('size', '1536x1024'); f.set('quality', 'medium'); f.set('output_format', 'webp'); f.set('output_compression', '72');
    f.set('prompt', drawing(b.lesson.pictures.find(x => x.id === p).scene)); f.append('image[]', new Blob([await style()], { type: 'image/webp' }), 'style.webp');
    const o = await (await post('images/edits', f, false)).json();
    paid(count(o.usage?.output_tokens) * 30e-6 + count(o.usage?.input_tokens) * 8e-6);
    files.put(id, b.id + '-' + p, new Uint8Array(Buffer.from(o.data[0].b64_json, 'base64')));
    return { step: p === 'p5' ? 'voice' : 'p' + (+p[1] + 1) };
  }
  return {
    wants: id => !!openai && !!wanted(learnerOf(id).get(), path, now()),
    // One step. Answers whether there is more to do for this person.
    async work(id) {
      const learner = learnerOf(id), d = learner.get(), need = wanted(d, path, now()), purse = money(id);
      if (!openai || !need || !purse.may('credits')) return false;
      const b = d.build ?? { id: 'own-' + now().toString(36), need, step: 'write', tries: 0 };
      try {
        const more = b.step[0] === 'p' ? await picture(b, b.step, n => purse.paid(n, 'credits'), id) : await STEPS[b.step](b, d, n => purse.paid(n, 'credits'), id);
        learner.change(d => {
          d.build = { ...b, ...more, tries: 0 };
          if (more.step !== 'ready') return;
          const { pictures, ...lesson } = d.build.lesson;
          d.own.push({ id: b.id, at: now(), need: b.need, lesson: { ...lesson, id: b.id, own: true, root: b.need, sentences: lesson.sentences.map(s => ({ ...s, picture: b.id + '-' + s.picture })), why: lesson.why.map(w => ({ ...w, picture: b.id + '-' + w.picture })) } });
          d.build = null; d.needs = d.needs.filter(n => n.text !== b.need); d.slips = d.slips.filter(s => !b.need.includes('"' + s.want + '"'));
          while (d.own.length > MOST_OWN) { const old = d.own.shift(); files.drop(id, old.id); d.says = d.says.filter(s => !s.id.startsWith(old.id + ':')); }
        });
        return more.step !== 'ready';
      } catch (e) {
        log('build', b.step, e.message);
        // After four failures this need is given up, so one bad idea can never cost money for ever.
        learner.change(d => { if (b.tries + 1 >= TRIES) { d.build = null; d.rest = now(); d.needs = d.needs.filter(n => n.text !== b.need); d.slips = []; files.drop(id, b.id); } else d.build = { ...b, tries: b.tries + 1 }; });
        return b.tries + 1 < TRIES;
      }
    },
  };
}
