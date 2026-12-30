// Hears what she said and holds it against what she meant to say. The comparing is plain code on purpose:
// a language model hears what a person MEANT and lets "say that other way" pass as "another way".
import { Buffer } from 'node:buffer';

const NUMBERS = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ');
const TENS = { 30: 'thirty', 40: 'forty', 50: 'fifty', 60: 'sixty', 70: 'seventy', 80: 'eighty', 90: 'ninety' };
const SAME = { cannot: 'can not', "can't": 'can not', "won't": 'will not', "shan't": 'shall not', "let's": 'let us', gonna: 'going to', wanna: 'want to', okay: 'ok', mum: 'mom', color: 'colour', colors: 'colours', gray: 'grey', neighbor: 'neighbour', neighbors: 'neighbours', favorite: 'favourite', center: 'centre', mr: 'mister', dr: 'doctor', 'o’clock': "o'clock" };
// Written differently, said the same. She cannot get these wrong by speaking.
const SOUNDS_LIKE = [['to', 'too', 'two'], ['for', 'four'], ['there', 'their', "they're"], ['buy', 'by', 'bye'], ['know', 'no'], ['here', 'hear'], ['our', 'hour'], ['right', 'write'], ['son', 'sun'], ['ate', 'eight'], ['one', 'won'], ['week', 'weak'], ['meet', 'meat'], ['see', 'sea'], ['its', 'it is'], ['cheque', 'check'], ['wait', 'weight'], ['wear', 'where'], ['new', 'knew'], ['your', 'you are']];
const twin = new Map(SOUNDS_LIKE.flatMap(l => l.map(w => [w, l[0]])));
const FILLERS = new Set(['um', 'uh', 'umm', 'uhm', 'hmm', 'mm', 'ah', 'eh', 'er', 'oh']);
const number = n => n <= 20 ? NUMBERS[n] : TENS[n] ?? (n < 100 && n % 10 ? TENS[n - n % 10] ? TENS[n - n % 10] + ' ' + NUMBERS[n % 10] : 'twenty ' + NUMBERS[n % 10] : String(n));

// One entry for each word as it is said: { said, shown } where shown counts the words of the text as they are written.
function parts(text) {
  const out = [];
  text.replaceAll('’', "'").split(/[\s—–]+|-(?=[a-z])/i).filter(w => /[\p{L}\p{N}]/u.test(w)).forEach((raw, at) => {
    let w = raw.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
    w = w.replace(/^(\d{1,2})(?::00)?$/, (_, n) => number(+n));
    w = SAME[w] ?? w.replace(/n't$/, ' not').replace(/'re$/, ' are').replace(/'ve$/, ' have').replace(/'ll$/, ' will').replace(/^i'm$/, 'i am').replace(/^(he|she|it|that|what|where|who|how|there|here)'s$/, '$1 is');
    for (const said of w.split(' ')) out.push({ said, at, raw: raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') });
  });
  return out;
}
const equal = (a, b) => a === b || (twin.has(a) && twin.get(a) === twin.get(b)) || (/^(\w+)'d$/.test(a) && a.replace("'d", '') === b) || (/^(\w+)'d$/.test(b) && b.replace("'d", '') === a);

// { right, words: [{ word, ok, heard }], extra: [...] }, one entry for each written word of the target.
export function compare(target, heard) {
  const want = parts(target).flatMap(p => /'d$/.test(p.said) ? [{ ...p, said: p.said.replace(/'d$/, '') }, { ...p, said: 'would' }] : [p]);
  let got = parts(heard).flatMap(p => /'d$/.test(p.said) ? [{ ...p, said: p.said.replace(/'d$/, '') }, { ...p, said: 'would' }] : [p]).filter(p => !FILLERS.has(p.said) || want.some(w => w.said === p.said));
  // Starting again is not a mistake: "I would, I would like" counts from the second start.
  got = got.filter((p, i) => !(i + 1 < got.length && got[i + 1].said === p.said && !want.some((w, k) => w.said === p.said && want[k + 1]?.said === p.said)));
  const n = want.length, m = got.length, cost = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => i + j));
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) cost[i][j] = Math.min(cost[i - 1][j] + 1, cost[i][j - 1] + 1, cost[i - 1][j - 1] + (equal(want[i - 1].said, got[j - 1].said) ? 0 : 1.1));
  const words = [], extra = [];
  want.forEach(w => { words[w.at] ??= { word: w.raw, ok: true, heard: '' }; });
  for (let i = n, j = m; i || j;) {
    if (i && j && equal(want[i - 1].said, got[j - 1].said) && cost[i][j] === cost[i - 1][j - 1]) { i--; j--; continue; }
    if (i && j && Math.abs(cost[i][j] - cost[i - 1][j - 1] - 1.1) < 1e-9) { words[want[i - 1].at].ok = false; words[want[i - 1].at].heard = got[j - 1].raw; i--; j--; continue; }
    if (i && cost[i][j] === cost[i - 1][j] + 1) { words[want[i - 1].at].ok = false; i--; continue; }
    extra.unshift(got[--j].raw);
  }
  const list = words.filter(Boolean);
  // The whole sentence said twice is fine as long as one of them was right.
  const twice = m >= 2 * n - 1 && [0, m - n].some(s => s >= 0 && want.every((w, k) => got[s + k] && equal(w.said, got[s + k].said)));
  return twice ? { right: true, words: list.map(w => ({ ...w, ok: true, heard: '' })), extra: [] } : { right: list.every(w => w.ok) && !extra.length, words: list, extra };
}

// The last whole sentence the teacher put in quotation marks.
// One voice writes “…” and the other '…', where the sign inside can't must not end it.
const QUOTED = /[“"]([A-Za-z][^“”"\n]{4,140})[”"]|(?<![A-Za-z])['‘]([A-Za-z](?:[^“”"'‘’\n]|['’](?=[A-Za-z])){4,140})['’](?![A-Za-z])/g;
export const asked = teacher => [...String(teacher).matchAll(QUOTED)].map(m => (m[1] ?? m[2]).trim()).filter(s => s.split(/\s+/).length >= 3 && !/\p{Script=Gurmukhi}/u.test(s)).at(-1);
// In a talk: that sentence, and what she made of it. null when she said something of her own.
export function holdAgainst(teacher, her) {
  const target = asked(teacher);
  if (!target) return null;
  const r = compare(target, her), wrong = r.words.filter(w => !w.ok);
  if (r.words.length - wrong.length < r.words.length * .6) return null;
  const faults = [...wrong.map(w => w.heard ? `"${w.heard}" instead of "${w.word}"` : `"${w.word}" was missing`), ...r.extra.map(w => `"${w}" was too much`)].slice(0, 3).join(', ');
  const end = r.words.at(-1);
  return { tail: !end.ok && !end.heard && !r.extra.length, wrong: wrong.length + r.extra.length, said: { english: target, right: r.right, words: r.words, extra: r.extra },
    tell: r.right ? null : `word for word she said: "${her.trim().slice(0, 200)}". That is NOT right yet: ${faults}. Do not praise it. If you already did, take it back kindly. Tell her this one word, why, and let her say the whole sentence again.` };
}

export function wav(pcm, rate = 16_000) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

// Amrita's voice for one short answer. null when she cannot speak right now: then the words on the screen have to do.
export function createMouth({ openai, how, fetcher = (...a) => fetch(...a), log = console.error }) {
  return async (words, money, english) => {
    if (!openai || !money.may('credits')) return null;
    try {
      const r = await fetcher('https://api.openai.com/v1/audio/speech', { method: 'POST', signal: AbortSignal.timeout(15_000), headers: { authorization: 'Bearer ' + openai, 'content-type': 'application/json' }, body: JSON.stringify({ model: 'gpt-4o-mini-tts', voice: 'marin', input: words, instructions: english ? how.english : how.punjabi, response_format: 'mp3' }) });
      if (!r.ok) throw new Error('openai ' + r.status);
      const sound = new Uint8Array(await r.arrayBuffer()); money.paid(.015 * Math.max(.05, words.length / 700), 'credits');
      return sound;
    } catch (e) { log('mouth', e.message); return null; }
  };
}

const A_MINUTE = .003; // US dollars, gpt-4o-mini-transcribe, read 2026-12-28
const SOUND = { textIn: 2.5e-6, soundIn: 32e-6, out: 10e-6 }; // gpt-audio-1.5
const GOOGLE = { in: 1.5e-6, out: 7.5e-6 };
const count = v => Math.max(0, Number(v) || 0);

export function createEar({ openai, google, fetcher = (...a) => fetch(...a), log = console.error }) {
  const ways = [
    openai && { purse: 'credits', async hear(sound, language, paid) {
      const f = new FormData();
      f.set('model', 'gpt-4o-mini-transcribe'); if (language) f.set('language', language); f.set('file', new Blob([sound], { type: 'audio/wav' }), 'a.wav');
      const r = await fetcher('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', signal: AbortSignal.timeout(15_000), headers: { authorization: 'Bearer ' + openai }, body: f });
      if (!r.ok) throw new Error('openai ' + r.status);
      paid(sound.length / 32_000 / 60 * A_MINUTE);
      return String((await r.json()).text ?? '');
    } },
    google && { purse: 'dollars', async hear(sound, language, paid) {
      const r = await fetcher('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent', { method: 'POST', signal: AbortSignal.timeout(20_000), headers: { 'x-goog-api-key': google, 'content-type': 'application/json' },
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'audio/wav', data: Buffer.from(sound).toString('base64') } }, { text: 'Write down exactly the words that are said, mistakes and missing words included. Never correct anything. Only the words, nothing else. If nobody speaks, write nothing.' }] }], generationConfig: { maxOutputTokens: 1000, thinkingConfig: { thinkingLevel: 'LOW' } } }) });
      if (!r.ok) throw new Error('google ' + r.status);
      const o = await r.json(), u = o.usageMetadata ?? {};
      paid(count(u.promptTokenCount) * GOOGLE.in + (count(u.candidatesTokenCount) + count(u.thoughtsTokenCount)) * GOOGLE.out);
      return (o.candidates?.[0]?.content?.parts ?? []).filter(p => !p.thought).map(p => p.text ?? '').join('').trim();
    } },
  ].filter(Boolean);
  return {
    // The words she said, mistakes kept.
    async hear(pcm, money, language = 'en') {
      const sound = wav(Buffer.from(pcm));
      for (const w of ways) { if (money.may(w.purse)) try { return await w.hear(sound, language, n => money.paid(n, w.purse)); } catch (e) { log('ear', e.message); } }
      throw new Error('nobody could listen');
    },
    // How she sounds, 1 to 5, and the one sound most worth working on. Never used to decide whether the words were right.
    async sounds(pcm, target, money) {
      if (!openai || !money.may('credits')) return null;
      const r = await fetcher('https://api.openai.com/v1/chat/completions', { method: 'POST', signal: AbortSignal.timeout(25_000), headers: { authorization: 'Bearer ' + openai, 'content-type': 'application/json' },
        body: JSON.stringify({ model: 'gpt-audio-1.5', modalities: ['text'], max_completion_tokens: 300, messages: [{ role: 'user', content: [
          { type: 'input_audio', input_audio: { data: wav(Buffer.from(pcm)).toString('base64'), format: 'wav' } },
          { type: 'text', text: `An adult whose first language is Punjabi speaks English${target ? ' and tries to say: ' + JSON.stringify(target) : ''}. Judge only HOW it sounds, like a strict but fair speaking examiner. A Punjabi accent is fine and never a fault by itself; what counts is whether a stranger in Canada would understand at once.
JSON only: {"clear": 1 to 5, "flow": 1 to 5, "word": "the one English word whose sound most needs work, or empty", "like": "how that word sounded, in English letters", "tip": "one short sentence in simple everyday Punjabi (Gurmukhi) that says what to do with the mouth, or empty"}` }] }] }) });
      if (!r.ok) { log('sounds', 'openai ' + r.status); return null; }
      const o = await r.json(), u = o.usage ?? {}, sound = count(u.prompt_tokens_details?.audio_tokens);
      money.paid(sound * SOUND.soundIn + (count(u.prompt_tokens) - sound) * SOUND.textIn + count(u.completion_tokens) * SOUND.out, 'credits');
      try {
        const j = JSON.parse(String(o.choices[0].message.content).replace(/^[^{]*|[^}]*$/g, '')), n = v => Math.max(1, Math.min(5, Math.round(Number(v)) || 3)), t = (v, most) => String(v ?? '').trim().slice(0, most);
        return { clear: n(j.clear), flow: n(j.flow), word: t(j.word, 40), like: t(j.like, 60), tip: t(j.tip, 200) };
      } catch { return null; }
    },
  };
}
