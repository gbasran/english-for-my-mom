// Puts the finished lessons, pictures and word sounds where the app and the server read them: node course/pack.mjs
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { LESSONS } from './plan.mjs';
import { complete } from '../src/recipe.mjs';
const at = p => new URL(p, import.meta.url);
const list = LESSONS.map(l => { const d = JSON.parse(fs.readFileSync(at('drafts/' + l.id + '.json'))); if (!complete(d)) throw new Error('not complete: ' + l.id); const { pictures, ...rest } = d, name = p => l.id + '-' + p;
  return { ...rest, root: l.root, why: d.why.map(w => ({ ...w, picture: name(w.picture) })), sentences: d.sentences.map(s => ({ ...s, picture: name(s.picture) })) }; });
fs.writeFileSync(at('../src/lessons.mjs'), '// Made by course/pack.mjs\nexport default ' + JSON.stringify(list, null, 1) + ';\n');
fs.mkdirSync(at('../web/pics/'), { recursive: true });
for (const f of fs.readdirSync(at('pics/'))) if (f.endsWith('.webp')) execFileSync('magick', [at('pics/' + f).pathname, '-resize', '900x', '-quality', '70', at('../web/pics/' + f).pathname]);
fs.copyFileSync(at('sounds.json'), at('../web/sounds.json'));
const missing = list.flatMap(l => [...l.why, ...l.sentences].map(x => x.picture)).filter(p => !fs.existsSync(at('../web/pics/' + p + '.webp')));
console.log('lessons', list.length, 'missing pictures', new Set(missing).size);
