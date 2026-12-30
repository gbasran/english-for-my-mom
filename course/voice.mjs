// Speaks the lessons in Amrita's voice: node course/voice.mjs. Needs OPEN_AI_API_KEY. Every English clip is heard back by the ear and made again when a word is off.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { CHECK } from '../src/course.mjs';
import { compare, createEar } from '../src/speech.mjs';
import { ENGLISH, PUNJABI, clips } from '../src/recipe.mjs';
import { LESSONS } from './plan.mjs';
import { HELP } from '../web/help.js';
const K = process.env.OPEN_AI_API_KEY, HERE = new URL('./', import.meta.url), OUT = new URL('../web/say/', HERE); fs.mkdirSync(OUT, { recursive: true });
const jobs = [], add = (name, text, english) => jobs.push({ name, text, english });
for (const l of LESSONS) { const d = JSON.parse(fs.readFileSync(new URL('drafts/' + l.id + '.json', HERE)));
  for (const [n, text, english] of clips(d)) add(`${l.id}-${n}`, text, english); }
CHECK.listen.forEach((q, i) => add('check-l' + i, q.english, true)); CHECK.speak.forEach((q, i) => add('check-s' + i, q.ask));
for (const [k, h] of Object.entries(HELP)) add('help-' + k, h.pa);
const mark = new URL('voice.json', HERE), made = fs.existsSync(mark) ? JSON.parse(fs.readFileSync(mark)) : {};
const whole = name => { const f = new URL(name + '.mp3', OUT); return fs.existsSync(f) && fs.statSync(f).size > 2000; }; // a clip can come back silent
const todo = jobs.filter(j => made[j.name] !== j.text || !whole(j.name)); console.log('clips', jobs.length, 'to make', todo.length);
let cost = 0; const ear = createEar({ openai: K }), money = { may: () => true, paid: n => { cost += n; } };
await Promise.all(Array.from({ length: 8 }, async () => { for (let j; (j = todo.shift());) for (let i = 0; i < 6; i++) try {
  const r = await fetch('https://api.openai.com/v1/audio/speech', { method: 'POST', headers: { authorization: 'Bearer ' + K, 'content-type': 'application/json' }, body: JSON.stringify({ model: 'gpt-4o-mini-tts', voice: 'marin', input: j.text, instructions: j.english ? ENGLISH : PUNJABI, response_format: 'wav' }), signal: AbortSignal.timeout(60_000) });
  if (!r.ok) { await new Promise(r => setTimeout(r, 4000 * (i + 1))); continue; }
  const wav = Buffer.from(await r.arrayBuffer()); cost += j.text.length * .6e-6 + wav.length / 48_000 / 60 * .015;
  if (j.english && j.text.includes(' ')) { const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', '-', '-f', 's16le', '-ar', '16000', '-ac', '1', '-'], { input: wav, maxBuffer: 5e7 }), h = await ear.hear(pcm, money); if (!compare(j.text, h).right && i < 3) continue; if (i >= 3) console.log(j.name, 'please listen:', j.text, '| heard', h); }
  fs.writeFileSync(new URL(j.name + '.mp3', OUT), execFileSync('ffmpeg', ['-v', 'error', '-i', '-', '-af', 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,loudnorm=I=-17:TP=-2', '-ar', '24000', '-ac', '1', '-b:a', '48k', '-f', 'mp3', '-'], { input: wav, maxBuffer: 5e7 }));
  if (!whole(j.name)) { if (i === 5) console.log(j.name, 'SILENT'); continue; }
  made[j.name] = j.text; break;
} catch (e) { if (i === 5) console.log(j.name, 'FAILED', e.message); await new Promise(r => setTimeout(r, 2000)); } }));
fs.writeFileSync(mark, JSON.stringify(made)); console.log('cost $' + cost.toFixed(2));
