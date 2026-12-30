// Writes the lessons from plan.mjs with OpenAI: node course/make.mjs [id ...]. Needs OPEN_AI_API_KEY. Results in course/drafts/<id>.json; looked over by a second model.
import fs from 'node:fs';
import './student.mjs';
import { LESSONS } from './plan.mjs';
import { FIXES, LESSON, applyFixes, look, write } from '../src/recipe.mjs';
const K = process.env.OPEN_AI_API_KEY, OUT = new URL('./drafts/', import.meta.url); fs.mkdirSync(OUT, { recursive: true });
export async function ask(model, input, schema, effort = 'medium') {
  for (let i = 0; ; i++) {
    const r = await fetch('https://api.openai.com/v1/responses', { method: 'POST', headers: { authorization: 'Bearer ' + K, 'content-type': 'application/json' },
      body: JSON.stringify({ model, input, store: false, max_output_tokens: 16000, reasoning: { effort }, text: { format: { type: 'json_schema', name: 'a', strict: true, schema } } }) });
    const o = await r.json();
    if (r.ok) { try { return { value: JSON.parse(o.output.flatMap(x => x.content ?? []).map(c => c.text ?? '').join('')), usage: o.usage }; } catch {} }
    if (i > 3) throw new Error(model + ' ' + r.status + ' ' + (o.error?.code ?? 'no answer'));
    await new Promise(r => setTimeout(r, 3000 * (i + 1)));
  }
}
if (import.meta.main) {
  const want = process.argv.slice(2), jobs = LESSONS.filter(l => want.length ? want.includes(l.id) : !fs.existsSync(new URL(l.id + '.json', OUT)));
  let cost = 0;
  const price = { 'gpt-6.2-sol': [2e-6, 10e-6], 'gpt-6.3-astra': [8e-6, 40e-6] }, add = (m, u) => { cost += u.input_tokens * price[m][0] + u.output_tokens * price[m][1]; };
  await Promise.all(Array.from({ length: 9 }, async () => {
    for (let l; (l = jobs.shift());) try {
      const a = await ask('gpt-6.2-sol', write({ ...l, covered: LESSONS.slice(0, l.n).map(x => x.name).join('; ') }), LESSON, 'high'); add('gpt-6.2-sol', a.usage);
      const d = a.value, b = await ask('gpt-6.3-astra', look(l, d), FIXES, 'low'); add('gpt-6.3-astra', b.usage);
      const done = applyFixes(d, b.value.fixes);
      fs.writeFileSync(new URL(l.id + '.json', OUT), JSON.stringify({ id: l.id, step: l.step, ...d }, null, 1));
      fs.writeFileSync(new URL(l.id + '.fixes.json', OUT), JSON.stringify(b.value.fixes, null, 1));
      console.log(l.id, 'fixes', done + '/' + b.value.fixes.length);
    } catch (e) { console.log(l.id, 'FAILED', e.message); }
  }));
  console.log('cost $' + cost.toFixed(2));
}
