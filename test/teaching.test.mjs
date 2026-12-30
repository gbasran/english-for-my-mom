import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { addWord, canPay, gradeWord, dueWords, addLesson, pay, progress, spend } from '../src/learner.mjs';
import { dollars, openaiVoice, to24k } from '../src/voice.mjs';
import { createWriter } from '../src/writer.mjs';
import { SITUATIONS, liveSetup, systemPrompt } from '../src/tutor.mjs';
import lessons from '../src/lessons.mjs';

const W = { english: 'availability', punjabi: 'ਕੰਮ ਕਰਨ ਦਾ ਸਮਾਂ', say: 'ਅਵੇਲੇਬਿਲਟੀ', example: 'My availability is Monday to Friday.' };
const DAY = 86_400_000;
test('Should_BringWordBackLater_When_SheKnewIt', () => {
  const d = { words: [] }; addWord(d, W, 0);
  gradeWord(d, 'Availability ', true, 0); assert.equal(dueWords(d, 9, DAY - 1).length, 0); assert.equal(dueWords(d, 9, DAY).length, 1);
  gradeWord(d, 'availability', true, DAY); assert.equal(dueWords(d, 9, 3 * DAY).length, 0);
  gradeWord(d, 'availability', false, 3 * DAY); assert.equal(dueWords(d, 9, 3 * DAY).length, 1);
});
test('Should_NotDoubleWord_When_SavedTwice', () => { const d = { words: [] }; addWord(d, W); addWord(d, { ...W, english: 'Availability' }); assert.equal(d.words.length, 1); });
test('Should_KeepCardAndNeed_When_TalkGaveThem', () => {
  const d = { lessons: [], notes: [], cards: [], needs: [] };
  addLesson(d, { notes: [], card: { title: 'ਬੈਂਕ', lines: [{ english: 'I would like a new card.', punjabi: 'x' }, { english: '' }] }, needs: ['She could not ask for a new card.', ''] }, { minutes: 5, now: 7 });
  assert.deepEqual(d.cards, [{ at: 7, title: 'ਬੈਂਕ', lines: [{ english: 'I would like a new card.', punjabi: 'x' }] }]); assert.equal(d.needs.length, 1);
});
test('Should_CountAgain_When_NewDay', () => {
  const d = { used: { day: '' }, month: { name: '' } };
  assert.ok(spend(d, 'calls', 1, Date.UTC(2027, 0, 1, 12))); assert.ok(!spend(d, 'calls', 1, Date.UTC(2027, 0, 1, 20))); assert.ok(spend(d, 'calls', 1, Date.UTC(2027, 0, 2, 1)));
});
test('Should_BeHeard_When_AnyClipIsPlayed', () => {
  const say = new URL('../web/say/', import.meta.url), made = JSON.parse(fs.readFileSync(new URL('../course/voice.json', import.meta.url)));
  assert.deepEqual(Object.keys(made).filter(k => !(fs.statSync(new URL(k + '.mp3', say), { throwIfNoEntry: false })?.size > 2000)), []);
});
test('Should_HaveALesson_When_AnyStepOrSituation', () => {
  for (const lesson of [undefined, ...lessons]) assert.ok(!systemPrompt({ mode: 'talk', lesson }).includes('undefined'));
  for (const lesson of lessons) assert.ok(systemPrompt({ mode: 'lesson', lesson }).includes(lesson.sentences[3].english));
  for (const situation of [undefined, ...Object.keys(SITUATIONS)]) assert.ok(!systemPrompt({ mode: 'ready', situation }).includes('undefined'));
  assert.deepEqual(liveSetup({ mode: 'talk', handle: 'h' }).sessionResumption, { handle: 'h' });
});
test('Should_StopForTheDay_When_TenthOfMonthIsSpent', () => {
  const d = { used: { day: '' }, month: { name: '' } }, day1 = Date.UTC(2027, 0, 5, 18), day2 = day1 + DAY;
  pay(d, 2.1, day1); assert.ok(!canPay(d, 20, day1)); assert.ok(canPay(d, 20, day2));
  pay(d, 18, day2); assert.ok(!canPay(d, 20, day2 + DAY)); assert.ok(canPay(d, 20, Date.UTC(2027, 1, 2, 18)));
});
test('Should_CountKeptTokensCheaper_When_Priced', () => {
  const A = n => [{ modality: 'AUDIO', tokenCount: n }];
  assert.equal(dollars({ promptTokensDetails: A(1e6) }).toFixed(4), '3.0000');
  assert.equal(dollars({ promptTokensDetails: A(1e6), cacheTokensDetails: A(1e6), responseTokensDetails: A(1e5) }).toFixed(4), '1.3500');
});
test('Should_ShowLevel_When_TwoTalksWereRated', () => {
  const d = { lessons: [], notes: [], cards: [], needs: [] }, r = (n, rated = true) => ({ notes: [], rated, level: { speaking: n, listening: n, grammar: n, vocabulary: n } });
  addLesson(d, r(4), { minutes: 5 }); assert.equal(progress(d), null);
  addLesson(d, r(9, false), { minutes: 1 }); addLesson(d, r(99), { minutes: 1 }); assert.equal(progress(d), null);
  addLesson(d, r(4), { minutes: 5 }); for (let i = 0; i < 3; i++) addLesson(d, r(6), { minutes: 5 });
  assert.equal(progress(d).start.speaking, 4); assert.equal(progress(d).now.speaking, 6);
});
test('Should_ChargeAsSound_When_GoogleGivesNoDetails', () => {
  assert.equal(dollars({ promptTokenCount: 1e6, promptTokensDetails: null }).toFixed(2), '3.00'); assert.equal(dollars(null), 0); assert.equal(dollars({ promptTokensDetails: [null, { tokenCount: -9 }] }), 0);
});
const all = { may: () => true, paid() {} }, quiet = () => {};
const answer = (url, o) => new Response(JSON.stringify(url.includes('openai') ? { output: [{ content: [{ text: JSON.stringify(o) }] }], usage: { input_tokens: 1e6, output_tokens: 0 } } : { candidates: [{ content: { parts: [{ text: JSON.stringify(o) }] } }], usageMetadata: { promptTokenCount: 1e6 } }));
test('Should_NotRepeatTheirWords_When_KeyIsRefused', async () => {
  const logs = [], w = createWriter({ openai: 'KEY123', google: 'KEY123', log: (...a) => logs.push(a.join(' ')), fetcher: async () => new Response("Consumer 'api_key:KEY123' suspended", { status: 403 }) });
  await assert.rejects(w.explain('a', 'b', all), e => !e.message.includes('KEY123')); assert.equal(logs.length, 2); assert.ok(!logs.join().includes('KEY123'));
});
test('Should_AskGoogle_When_OpenAiFailsOrCreditsAreGone', async () => {
  const paid = [], money = may => ({ may, paid: (n, purse) => paid.push([n, purse]) });
  const w = createWriter({ openai: 'a', google: 'b', log: quiet, fetcher: async url => url.includes('openai') ? new Response('', { status: 429 }) : answer(url, W) });
  assert.equal((await w.explain('a', 'b', money(() => true))).english, W.english); assert.deepEqual(paid, [[1.5, 'dollars']]);
  const x = createWriter({ openai: 'a', google: 'b', log: quiet, fetcher: async url => answer(url, W) });
  await x.explain('a', 'b', money(() => true)); await x.explain('a', 'b', money(p => p === 'dollars')); assert.deepEqual(paid.slice(1), [[2, 'credits'], [1.5, 'dollars']]);
});
test('Should_NotMentionTools_When_VoiceHasNone', () => {
  for (const mode of ['talk', 'moment']) { const p = systemPrompt({ mode, words: [W], tools: false }); assert.doesNotMatch(p, /save_word|word_result/); assert.match(p, /Nobody knows every word/); }
});
test('Should_KeepLengthAndLevel_When_SoundIsResampled', () => {
  const a = Buffer.alloc(3200); for (let i = 0; i < 1600; i++) a.writeInt16LE(1000, i * 2);
  const b = to24k(a.buffer.slice(a.byteOffset, a.byteOffset + 3200)); assert.equal(b.length, 4800); assert.equal(b.readInt16LE(4798), 1000);
});
test('Should_ChargeEverySecond_When_OpenAiLineIsOpen', async () => {
  const t = { now: 1000 }, got = [], ws = Object.assign(new EventTarget(), { accept() {}, close() {}, sent: [], send(m) { this.sent.push(JSON.parse(m)); } }); let paid = 0;
  const line = await openaiVoice('k', async () => ({ webSocket: ws }), () => t.now)({ mode: 'talk', greet: true }, { ready: () => got.push('ready'), paid: n => { paid += n; }, closed: () => got.push('closed'), audio: b => got.push(b.length), tutor() {}, her() {} });
  const say = m => ws.dispatchEvent(Object.assign(new Event('message'), { data: JSON.stringify(m) }));
  say({ type: 'session.started' }); t.now = 61_000; line.hear(new ArrayBuffer(3200)); await new Promise(r => setTimeout(r, 150)); assert.equal(paid.toFixed(4), '0.0500'); assert.equal(ws.sent.filter(m => m.type === 'session.input_audio.append').length, 600);
  t.now = 67_000; line.close(); assert.equal(paid.toFixed(4), '0.0550'); say({ type: 'session.closed' }); assert.deepEqual(got, ['ready']);
});
test('Should_HaveEnglishForEveryPunjabiText_When_AppIsInEnglish', async () => {
  const { readFileSync } = await import('node:fs'), { ENGLISH } = await import('../web/english.js'), read = f => readFileSync(new URL('../web/' + f, import.meta.url), 'utf8');
  const page = read('index.html').split('<body>')[1].replace(/<[^>]*>/g, '\n').split('\n').map(s => s.trim()).filter(s => /\p{Script=Gurmukhi}/u.test(s));
  const code = ['app.js', 'lesson.js', 'call.js', 'mic-button.js', 'ui.js', 'words.js', 'guide.js'].map(read).join('\n'), lists = [...code.matchAll(/^const (?:STEPS|SITUATIONS|SKILLS)[^\n]*/gm)].join('\n');
  const app = [...code.matchAll(/T\('([^']*)'/g), ...[...lists.matchAll(/'([^']*)'/g)].filter(m => /\p{Script=Gurmukhi}/u.test(m[1]))].map(m => m[1]);
  assert.ok(page.length > 15 && app.length > 80); assert.deepEqual([...page, ...app].filter(s => !Object.hasOwn(ENGLISH, s)), []);
  assert.doesNotMatch(code.replace(/^const (?:STEPS|SITUATIONS|SKILLS)[^\n]*/gm, '').replace(/T\('[^']*'/g, ''), /\p{Script=Gurmukhi}/u);
});
test('Should_KeepToEnglish_When_AppIsInEnglish', () => {
  for (const mode of ['talk', 'moment', 'ready']) assert.match(systemPrompt({ mode, situation: 'bank', english: true }), /Never speak or write a Punjabi word/);
  assert.doesNotMatch(systemPrompt({ mode: 'talk' }), /SET TO ENGLISH/);
});
