// The sound and the meaning of common English words, in Gurmukhi, for the line under each word: node course/sounds.mjs. Needs OPEN_AI_API_KEY.
import fs from 'node:fs';
import { ask } from './make.mjs';
import { LESSONS } from './plan.mjs';
const HERE = new URL('./', import.meta.url), keep = new URL('sounds.json', HERE), s = { type: 'string' }, obj = p => ({ type: 'object', properties: p, required: Object.keys(p), additionalProperties: false }), list = items => ({ type: 'array', items });
const have = fs.existsSync(keep) ? JSON.parse(fs.readFileSync(keep)) : {}, want = new Set(), key = w => w.toLowerCase().replaceAll('’', "'");
const words = t => (t.match(/[A-Za-z][A-Za-z'’]*/g) ?? []).map(key);
for (const l of LESSONS) { const d = JSON.parse(fs.readFileSync(new URL('drafts/' + l.id + '.json', HERE))); for (const t of [...d.sentences.map(x => x.english), ...d.read.words, ...d.slips.flatMap(x => [x.right, x.wrong]), ...d.yours.flatMap(y => [y.start, y.example]), ...d.why.flatMap(w => [w.show, w.text])]) words(t).forEach(w => want.add(w)); }
const THEMES = ['the 150 most common small words: pronouns, helpers, question words, in/on/at words, joining words, all contractions', 'the 150 most common action words of daily life, plain forms', 'the same everyday action words in their -s, -ing and yesterday forms', 'more irregular yesterday forms and more action words for work, errands and feelings', 'home, kitchen, food, cooking', 'family, people, body, health, doctor, pharmacy', 'money, bank, bills, insurance, government office', 'work, jobs, factory, shop, cleaning, care work, interview, schedule', 'shopping, clothes, sizes, colours, prices, returns', 'phone, appointments, numbers one to a hundred, days, months, time words', 'travel, bus, car, directions, weather, places in town', 'school, children, neighbours, small talk, holidays', 'describing words: feelings, size, quality, speed, opinions', 'polite phrases and what a teacher says: try, again, repeat, sentence, slowly, listen, exactly, instead, mean, word'];
if (!process.env.ONLY_LESSONS) for (const r of await Promise.all(THEMES.map(t => ask('gpt-6.2-sol', 'List about 150 different single English words an adult hears in everyday life in Canada. Theme: ' + t + '. Single words only, lower case.', obj({ words: list(s) }), 'low')))) r.value.words.forEach(w => /^[A-Za-z][A-Za-z'’]*$/.test(w) && want.add(key(w)));
const todo = [...want].filter(w => !have[w] && (w.length > 1 || w === 'a' || w === 'i')); console.log('words', want.size, 'to do', todo.length); let cost = 0;
const groups = []; while (todo.length) groups.push(todo.splice(0, 60));
await Promise.all(Array.from({ length: 8 }, async () => { for (let g; (g = groups.shift());) try {
  const r = await ask('gpt-6.2-sol', `For a Punjabi reader who cannot read English yet. For each English word give:
say: how it sounds in ordinary Canadian speech, in Gurmukhi letters, so that reading it aloud comes as close as Gurmukhi can to the real sound. Follow the SOUND, never the spelling: could ਕੁੱਡ, would ਵੁੱਡ, the ਦ, this ਦਿਸ, think ਥਿੰਕ, one ਵੰਨ, people ਪੀਪਲ, walk ਵਾਕ, know ਨੋ, said ਸੈੱਡ, worked ਵਰਕਟ, another ਅਨਦਰ, enough ਇਨੱਫ਼, listen ਲਿਸਨ. Always the same letters for the same sound.
punjabi: the most common everyday meaning in simple spoken Punjabi, one to four words, no explanation, no Hindi, no grammar terms. For small joining words what it does best in Punjabi, such as at 'ਤੇ, to ਨੂੰ, am ਹਾਂ, the ਉਹ ਵਾਲਾ. For do, does and did at the front of a question: ਕੀ.
Words: ${g.join(', ')}`, obj({ words: list(obj({ word: s, say: s, punjabi: s })) }), 'medium');
  cost += r.usage.input_tokens * 2e-6 + r.usage.output_tokens * 10e-6;
  for (const w of r.value.words) if (g.includes(key(w.word)) && w.say) have[key(w.word)] = [w.say.trim(), w.punjabi.trim()];
  fs.writeFileSync(keep, JSON.stringify(have));
} catch (e) { console.log('FAILED', g[0], e.message); } }));
console.log('have', Object.keys(have).length, 'cost $' + cost.toFixed(2));
