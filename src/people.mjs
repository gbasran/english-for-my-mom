// For the owner: who may use the app.   npm run people -- invite Asha | list | reset Asha | remove Asha | copy
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const dir = fileURLToPath(new URL('../data/', import.meta.url)), [job = 'list', ...rest] = process.argv.slice(2), name = rest.join(' ');
const at = (process.env.GALL_BAAT_URL ?? readFileSync(dir + 'address', 'utf8')).trim(), key = process.env.ADMIN_KEY ?? readFileSync(dir + 'admin-key', 'utf8').trim();
const res = await fetch(at + '/api/people', { method: 'POST', headers: { authorization: 'Bearer ' + key }, body: JSON.stringify({ job, name }) });
const out = await res.json().catch(() => ({}));
if (!res.ok) { console.error('Did not work:', res.status, out.error ?? ''); process.exit(1); }
const keep = (file, text) => { mkdirSync(dir, { recursive: true, mode: 0o700 }); writeFileSync(dir + file, text, { mode: 0o600 }); console.log('Written to ' + dir + file); };
if (job === 'invite') { keep(`invite-${name.replace(/[^\p{L}\p{N}]+/gu, '-')}.txt`, `${at}/#join=${out.code}\n`); console.log('The link works for 7 days and stops one hour after it is first opened. A new invite replaces it.'); }
else if (job === 'copy') keep(`copy-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(out, null, 1));
else console.log(JSON.stringify(out, null, 1));
