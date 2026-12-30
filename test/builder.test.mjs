import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBuilder, wanted } from '../src/builder.mjs';
import { createLearner } from '../src/learner.mjs';
import lessons from '../src/lessons.mjs';

const PATH = lessons.map(l => l.id), NOW = Date.UTC(2027, 0, 5), DAY = 86_400_000;
const good = () => { const { id, step, ...l } = structuredClone(lessons[0]); for (const x of [...l.why, ...l.sentences]) x.picture = x.picture.split('-').pop(); return { ...l, pictures: ['p1', 'p2', 'p3', 'p4', 'p5'].map(id => ({ id, scene: 'x' })) }; };
function setup({ d = {}, may = () => true, reply = () => ({}) } = {}) {
  const learner = createLearner(d, () => {}), files = new Map(), asked = []; let paid = 0;
  const fetcher = async (url, o) => { asked.push(url); const special = reply(url, asked.length); if (special instanceof Response) return special;
    if (url.endsWith('responses')) { const fixes = JSON.parse(o.body).text.format.schema.properties.fixes; return Response.json({ usage: { input_tokens: 1000, output_tokens: 1000 }, output: [{ content: [{ text: JSON.stringify(fixes ? { fixes: [{ path: 'title', old: 'x', better: 'ਨਵਾਂ' }, { path: '__proto__.x', better: 'bad' }] } : special.lesson ?? good()) }] }] }); }
    if (url.endsWith('edits')) return Response.json({ usage: { output_tokens: 1000 }, data: [{ b64_json: btoa('picture') }] }); return new Response('sound'); };
  const b = createBuilder({ openai: 'k', style: async () => new ArrayBuffer(1), files: { put: (id, n, v) => files.set(n, v), drop: (id, start) => { for (const k of [...files.keys()]) if (k.startsWith(start)) files.delete(k); } }, learnerOf: () => learner, money: () => ({ may, paid: n => { paid += n; } }), path: PATH, names: [], now: () => NOW, fetcher, log() {} });
  return { b, learner, files, asked, paid: () => paid, async all() { let n = 0; while (await b.work('x') && n++ < 40); return n; } };
}
const need = { at: 1, text: 'Ask the manager for a free day.' };

test('Should_MakeWholeLesson_When_HerLifeAsksForIt', async () => {
  const s = setup({ d: { needs: [need] } }); await s.all(); const d = s.learner.get(), [o] = d.own;
  assert.equal(o.lesson.title, 'ਨਵਾਂ'); assert.ok(o.lesson.own); assert.equal(s.files.size, 19); assert.ok(s.files.has(o.lesson.sentences[0].picture)); assert.ok(s.files.has(o.id + '-l3')); assert.equal(d.build, null); assert.equal(d.needs.length, 0); assert.ok(s.paid() > 0); assert.equal({}.x, undefined);
});
test('Should_ShowNothing_When_LessonIsHalfDone', async () => { const s = setup({ d: { needs: [need] } }); for (let i = 0; i < 5; i++) await s.b.work('x'); assert.equal(s.learner.get().own.length, 0); });
test('Should_GiveUp_When_ItKeepsFailing', async () => {
  const s = setup({ d: { needs: [need] }, reply: () => new Response('', { status: 500 }) }); await s.all(); assert.equal(s.asked.length, 4); assert.equal(s.learner.get().build, null); assert.equal(s.b.wants('x'), false);
});
test('Should_TryAgain_When_OnePartIsMissing', async () => { const bad = good(); bad.sentences.pop(); const s = setup({ d: { needs: [need] }, reply: (u, n) => n === 1 ? { lesson: bad } : {} }); await s.all(); assert.equal(s.learner.get().own.length, 1); });
test('Should_SpendNothing_When_MoneyIsGone', async () => { const s = setup({ d: { needs: [need] }, may: () => false }); assert.equal(await s.b.work('x'), false); assert.equal(s.asked.length, 0); });
test('Should_PlanNext_When_WordIsMissedOftenOrCourseIsDone', () => {
  const slip = { at: 1, want: 'the', said: 'I went to bank', sentence: 'I went to the bank.' }, base = createLearner({}, () => {}).get();
  assert.equal(wanted(base, PATH, NOW), null); assert.equal(wanted({ ...base, slips: [slip, slip] }, PATH, NOW), null); assert.match(wanted({ ...base, slips: [slip, slip, slip] }, PATH, NOW), /missing the word "the"/);
  assert.match(wanted({ ...base, level: {}, course: { done: Object.fromEntries(PATH.map(p => [p, 1])) } }, PATH, NOW), /finished the whole course/);
  const own = at => ({ id: 'own-' + at, at, lesson: {} }), done = { 'own-1': 1, 'own-2': 1 };
  assert.equal(wanted({ ...base, needs: [need], own: [own(NOW)] }, PATH, NOW), null);
  assert.equal(wanted({ ...base, needs: [need], own: [{ ...own(NOW - DAY), id: 'own-1' }, { ...own(NOW - DAY), id: 'own-2' }], course: { done } }, PATH, NOW), null);
});
test('Should_BeComplete_When_LessonsAreShipped', async () => {
  const { existsSync } = await import('node:fs'), here = f => existsSync(new URL('../web/' + f, import.meta.url)); assert.equal(lessons.length, 36);
  for (const l of lessons) { for (const x of [...l.why, ...l.sentences]) assert.ok(here('pics/' + x.picture + '.webp'), x.picture); for (const n of ['w0', 'w1', 'w2', 'l0', 'l1', 'l2', 'l3', 'o0', 'o1', 'r0', 'r1', 'r2', 'read']) assert.ok(here('say/' + l.id + '-' + n + '.mp3'), l.id + n); }
  const { CHECK } = await import('../src/course.mjs'); for (const q of [...CHECK.listen, ...CHECK.read]) { assert.ok(q.pictures.includes(q.right)); for (const p of q.pictures) assert.ok(here('pics/' + p + '.webp'), p); }
});
test('Should_RestAWeek_When_LessonAfterTheCourseKeepsFailing', async () => {
  const s = setup({ d: { level: {}, course: { done: Object.fromEntries(PATH.map(p => [p, 1])) } }, reply: () => new Response('', { status: 500 }) });
  for (let i = 0; i < 5; i++) await s.all(); assert.equal(s.asked.length, 4); assert.equal(wanted(s.learner.get(), PATH, NOW + 6 * DAY), null); assert.match(wanted(s.learner.get(), PATH, NOW + 8 * DAY), /finished/);
});
