import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, createEar, wav, asked } from '../src/speech.mjs';
const bad = r => r.words.filter(w => !w.ok).map(w => w.word + '<' + w.heard);
const T = 'Sorry, could you say that another way?';
test('Should_MarkTheWord_When_SheSaidOtherInsteadOfAnother', () => { const r = compare(T, 'Sorry, could you say that other way?'); assert.equal(r.right, false); assert.deepEqual(bad(r), ['another<other']); });
test('Should_MarkSmallWords_When_TheyAreMissingOrWrong', () => {
  assert.deepEqual(bad(compare('I went to the bank yesterday.', 'I went to bank yesterday.')), ['the<']);
  assert.deepEqual(bad(compare("I can't work on Saturday.", "I can't work in Saturday.")), ['on<in']);
  assert.deepEqual(bad(compare('I have worked there for twelve years.', 'I have work there for 12 year')), ['worked<work', 'years<year']);
  assert.deepEqual(compare('I agree.', 'I am agree').extra, ['am']);
});
test('Should_AcceptIt_When_OnlyTheWritingDiffers', () => {
  for (const [a, b] of [[T, 'sorry could you say that another way'], ['I have worked there for twelve years.', 'I have worked there for 12 years.'], ["I'd like two cups.", 'I would like 2 cups.'], ['I would like two cups.', "I'd like too cups"], ["I can't go.", 'I cannot go.'], ['She does not work here.', "She doesn't work here."], ['Is Friday at ten OK?', 'Is Friday at 10 okay?'], ['It is for my son.', "It's four my sun"], ['I will call you at 9:00.', "I'll call you at nine"], ['He is thirty five.', "He's 35."]]) assert.ok(compare(a, b).right, a + ' | ' + b + ' ' + JSON.stringify(compare(a, b)));
});
test('Should_AcceptIt_When_SheStartsAgainOrThinksAloud', () => {
  for (const s of ['Um, sorry, could could you say that another way?', T + ' ' + T, 'Sorry, could you say that other way? Sorry, could you say that another way?']) assert.ok(compare(T, s).right, s);
});
test('Should_MarkEverything_When_NothingWasHeard', () => { const r = compare(T, ''); assert.equal(r.right, false); assert.equal(r.words.filter(w => !w.ok).length, 7); assert.equal(compare(T, 'ਮੈਨੂੰ ਨਹੀਂ ਪਤਾ').right, false); });
test('Should_KeepOneEntryForEachWrittenWord_When_WordsAreJoined', () => assert.deepEqual(compare("I'd like tea, but I can't.", 'x').words.map(w => w.word), ["I'd", 'like', 'tea', 'but', 'I', "can't"]));
const all = { may: () => true, paid() {} };
test('Should_CountAndFallBack_When_FirstEarFails', async () => {
  const paid = [], e = createEar({ openai: 'KEY', google: 'KEY', log: () => {}, fetcher: async u => u.includes('openai') ? new Response('KEY', { status: 500 }) : new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'hello' }] } }], usageMetadata: { promptTokenCount: 1000 } })) });
  assert.equal(await e.hear(new Uint8Array(32000), { may: () => true, paid: (n, p) => paid.push([n, p]) }), 'hello'); assert.deepEqual(paid, [[.0015, 'dollars']]);
  await assert.rejects(e.hear(new Uint8Array(2), { may: () => false }), x => !x.message.includes('KEY'));
});
test('Should_KeepNumbersInRange_When_SoundJudgeIsOdd', async () => {
  const e = createEar({ openai: 'k', fetcher: async () => new Response(JSON.stringify({ choices: [{ message: { content: 'x {"clear": 9, "flow": "bad", "word": "very"} y' } }], usage: {} })) });
  assert.deepEqual(await e.sounds(new Uint8Array(4), 'a', all), { clear: 5, flow: 3, word: 'very', like: '', tip: '' });
});
test('Should_WriteAPlayableHeader_When_SoundIsWrapped', () => { const w = wav(new Uint8Array(3200)); assert.equal(w.length, 3244); assert.equal(w.readUInt32LE(40), 3200); assert.equal(w.toString('latin1', 0, 4), 'RIFF'); });

test('Should_FindTheAskedSentence_When_EitherKindOfQuoteIsUsed', () => {
  assert.equal(asked('ਹੁਣ ਕਹੋ: “I went to the bank.”'), 'I went to the bank.'); assert.equal(asked("ਹੁਣ ਕਹੋ: 'I can't work on Saturday।'")?.slice(0, 24), "I can't work on Saturday");
  assert.equal(asked("ਤੁਸੀਂ 'in' ਕਿਹਾ। ਫੇਰ ਕਹੋ: ‘I can’t work on Saturday.’"), 'I can’t work on Saturday.'); assert.equal(asked("I can't go and she won't come"), undefined); assert.equal(asked('“other cup”'), undefined);
});
