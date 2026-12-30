// Embroiders the pictures of the lessons: node course/pictures.mjs [lesson ...]. Needs OPEN_AI_API_KEY. A second look by a model that sees; what fails is made once more.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import './student.mjs';
import { LESSONS } from './plan.mjs';
import { drawing } from '../src/recipe.mjs';
const K = process.env.OPEN_AI_API_KEY, HERE = new URL('./', import.meta.url), WEB = new URL('../web/pics/', HERE);
const post = async (url, body, json) => { const r = await fetch(url, { method: 'POST', headers: { authorization: 'Bearer ' + K, ...(json && { 'content-type': 'application/json' }) }, body: json ? JSON.stringify(body) : body, signal: AbortSignal.timeout(180_000) }); const o = await r.json(); if (!r.ok) throw Object.assign(new Error(r.status + ' ' + (o.error?.code ?? o.error?.type ?? '')), { status: r.status }); return o; };
let cost = 0;
async function draw(scene, more = '') {
  const f = new FormData();
  f.set('model', 'gpt-image-2.6-flare'); f.set('size', '1536x1024'); f.set('quality', 'medium');
  f.set('prompt', drawing(scene, more));
  f.append('image[]', new Blob([fs.readFileSync(new URL('style.png', HERE))], { type: 'image/png' }), 'style.png');
  const o = await post('https://api.openai.com/v1/images/edits', f); cost += (o.usage?.output_tokens ?? 0) * 30e-6 + (o.usage?.input_tokens ?? 0) * 8e-6;
  return Buffer.from(o.data[0].b64_json, 'base64');
}
async function look(png, scene, meaning) {
  const small = execFileSync('magick', ['png:-', '-resize', '768x', '-quality', '80', 'jpg:-'], { input: png, maxBuffer: 5e7 });
  const o = await post('https://api.openai.com/v1/responses', { model: 'gpt-6.2-sol', store: false, max_output_tokens: 1200, reasoning: { effort: 'low' }, input: [{ role: 'user', content: [{ type: 'input_image', image_url: 'data:image/jpeg;base64,' + small.toString('base64') },
    { type: 'input_text', text: `This picture is for a language learner who cannot read. It must show: ${scene}\n${meaning ? 'A person who sees only the picture should be able to guess: "' + meaning + '"' : ''}\ngood: false only for a real fault: the meaning is not readable, wrong number of people or main things, wrong action, letters or numbers visible, broken hands or faces that disturb. fault: what must change, one sentence, or empty.` }] }],
    text: { format: { type: 'json_schema', name: 'a', strict: true, schema: { type: 'object', additionalProperties: false, required: ['good', 'fault'], properties: { good: { type: 'boolean' }, fault: { type: 'string' } } } } } }, true);
  cost += (o.usage?.input_tokens ?? 0) * 2e-6 + (o.usage?.output_tokens ?? 0) * 10e-6;
  return JSON.parse(o.output.flatMap(x => x.content ?? []).map(c => c.text ?? '').join(''));
}
const jobs = [], only = process.argv.slice(2);
for (const l of LESSONS) { if (only.length && !only.includes(l.id)) continue; const f = new URL('drafts/' + l.id + '.json', HERE); if (!fs.existsSync(f)) continue; const d = JSON.parse(fs.readFileSync(f));
  for (const p of d.pictures) { const name = l.id + '-' + p.id; if (!fs.existsSync(new URL('pics/' + name + '.webp', HERE))) jobs.push({ name, scene: p.scene, meaning: d.sentences.find(s => s.picture === p.id)?.english }); } }
const EXTRA = {
  amrita: 'Portrait of Amrita alone, seen from the front, head and shoulders in the middle, calm friendly smile, one hand raised a little as if greeting.',
  talk: 'Navneet and Amrita sit facing each other on a low bed-like charpai with two cups of tea between them, both laughing in conversation.',
  moment: 'Navneet stands puzzled with one hand at her chin while a bank clerk behind a counter talks fast with a raised hand; two people only.',
  ready: 'Navneet ties her hot pink dupatta in front of a round mirror, a handbag beside her, getting ready to go out; one person and her reflection.',
  doctor: 'A doctor with a stethoscope and white coat sits facing Navneet, who points at her own knee; two people.',
  bank: 'Navneet stands at a bank counter with a glass panel; the clerk on the other side hands her an envelope; two people.',
  phone: 'Navneet alone holds a phone to her ear and listens carefully, a cup of tea on the table beside her.',
  shop: 'Navneet gives a folded green sweater back to a shop worker across a counter; two people.',
  neighbour: 'Navneet and a neighbour, an older man with white hair, talk over a low wooden garden fence with flowers.',
  work: 'Navneet in an apron stands beside a worktable with bread loaves while her manager, a woman with curly hair, points to the loaves; two people.',
  interview: 'Navneet and a manager sit facing each other across a plain table and shake hands; two people.',
  other: 'A road with three branches that leads from a house toward a tree, a bus and a shop, seen like an old folk map; no people.',
  card: 'Navneet holds a small plain blank cloth card in both hands and looks at it, a handbag on her arm; the card is completely empty.',
  welcome: 'Navneet stands in an open doorway with bright marigold light behind her and steps in, both hands joined in greeting; one person.',
};
for (const [n, scene] of Object.entries(EXTRA)) if ((!only.length || only.includes('app')) && !fs.existsSync(new URL('pics/app-' + n + '.webp', HERE))) jobs.push({ name: 'app-' + n, scene });
console.log('pictures to make', jobs.length);
await Promise.all(Array.from({ length: 8 }, async () => { for (let j; (j = jobs.shift());) for (let i = 0; i < 5; i++) try {
  let png = await draw(j.scene), v = await look(png, j.scene, j.meaning);
  if (!v.good) { const first = v.fault; png = await draw(j.scene, 'Take special care: ' + v.fault); v = await look(png, j.scene, j.meaning); console.log(j.name, 'again:', first, v.good ? '-> good' : '-> STILL: ' + v.fault); }
  fs.writeFileSync(new URL('pics/' + j.name + '.webp', HERE), execFileSync('magick', ['png:-', '-resize', '1080x', '-quality', '78', 'webp:-'], { input: png, maxBuffer: 5e7 })); break;
} catch (e) { if (i === 4) console.log(j.name, 'FAILED', e.message); await new Promise(r => setTimeout(r, e.status === 429 ? 15_000 : 3000)); } }));
console.log('cost $' + cost.toFixed(2));
