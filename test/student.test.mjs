import test from 'node:test';
import assert from 'node:assert/strict';
import { describe, student } from '../src/student.mjs';
import { drawing, write } from '../src/recipe.mjs';
import { systemPrompt } from '../src/tutor.mjs';
import { canPay } from '../src/learner.mjs';

const lesson = { n: 0, stepName: 's', name: 'n', root: 'r' }, told = () => write(lesson) + drawing('a scene') + systemPrompt({ mode: 'talk' });
const dayAt = now => { const d = { used: {}, month: {} }; canPay(d, 10, now, 1, 'credits'); return d.used.day; };
test('Should_DescribeHer_When_PrivateSettingsAreGiven', t => {
  const general = { ...student }, before = told(), night = Date.UTC(2030, 0, 2, 3);
  t.after(() => Object.assign(student, general));
  for (const bad of [undefined, '', '{', 'null', '[]', '{"about":7,"who":" ","zone":"Moon/Base","other":"x"}']) describe(bad);
  assert.deepEqual(student, general); assert.equal(told(), before); assert.equal(dayAt(night), '2030-01-02');
  describe(JSON.stringify({ about: 'ABOUT-1', who: 'WHO-1', reading: 'READING-1', lost: 'LOST-1', drawn: 'DRAWN-1', zone: 'Pacific/Honolulu' }));
  for (const mark of ['ABOUT-1', 'WHO-1', 'READING-1', 'LOST-1', 'DRAWN-1']) assert.match(told(), new RegExp(mark));
  assert.equal(dayAt(night), '2030-01-01');
});
