// Who the lessons are written and drawn for: the private description in data/, when there is one.
import fs from 'node:fs';
import { describe } from '../src/student.mjs';
const f = new URL('../data/student.json', import.meta.url);
if (fs.existsSync(f)) describe(fs.readFileSync(f, 'utf8'));
