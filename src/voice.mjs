// The live lines to the voice models. Everything that is special about one company's voice is in this file.
// lesson: what systemPrompt takes, plus greet and handle.  on: { ready, audio(bytes), her(text), tutor(text), hush, tool(name, args), paid(dollars), closed }
import { Buffer } from 'node:buffer';
import { greeting, liveSetup, systemPrompt } from './tutor.mjs';

// ---- OpenAI, GPT-Live. It is paid by the minute, listens all the time and sends sound all the time, silence too.
const A_SECOND = .05 / 60, PIECE = 4800; // a tenth of a second at 24 kHz
const louder = b => { let sum = 0; for (let i = 0; i + 1 < b.length; i += 2) sum += b.readInt16LE(i) ** 2; return Math.sqrt(sum / (b.length / 2)) > 120; };
export function to24k(bytes) { // from the phone's 16 kHz
  const a = Buffer.from(bytes), n = a.length >> 1, out = Buffer.alloc((n * 3 >> 1) * 2);
  for (let i = 0; i < out.length >> 1; i++) { const x = i * 2 / 3, k = Math.floor(x), v = a.readInt16LE(k * 2), w = k + 1 < n ? a.readInt16LE(k * 2 + 2) : v; out.writeInt16LE(Math.round(v + (w - v) * (x - k)), i * 2); }
  return out;
}
export const openaiVoice = (key, fetcher = (...a) => fetch(...a), now = Date.now) => async (lesson, on) => {
  const ws = (await fetcher('https://api.openai.com/v1/live/sessions', { headers: { upgrade: 'websocket', authorization: 'Bearer ' + key } })).webSocket;
  if (!ws) throw new Error('openai line refused');
  let over = false, clock, began = 0, sent = 0, charged = 0, quiet = 0, waiting = Buffer.alloc(0);
  const send = o => { try { ws.send(JSON.stringify(o)); } catch {} };
  const charge = () => { const s = began ? (now() - began) / 1000 : 0; if (s > charged) { on.paid((s - charged) * A_SECOND); charged = s; } };
  const stop = () => { if (over) return false; over = true; clearInterval(clock); charge(); return true; };
  const closed = () => { if (stop()) on.closed(); };
  const tick = () => {
    for (; sent < (now() - began) / 100; sent++) {
      if (waiting.length > PIECE * 15) { send({ type: 'session.input_audio.append', audio: waiting.subarray(0, PIECE).toString('base64') }); waiting = waiting.subarray(PIECE); }
      const piece = Buffer.alloc(PIECE); waiting.copy(piece, 0, 0, PIECE); waiting = waiting.subarray(PIECE);
      send({ type: 'session.input_audio.append', audio: piece.toString('base64') });
    }
    if ((now() - began) / 1000 - charged > 15) charge();
  };
  ws.binaryType = 'arraybuffer';
  ws.accept();
  ws.addEventListener('close', closed); ws.addEventListener('error', closed);
  ws.addEventListener('message', e => {
    if (over) return;
    const m = JSON.parse(typeof e.data === 'string' ? e.data : new TextDecoder().decode(e.data));
    if (m.type === 'session.started') { began = now(); clock = setInterval(tick, 100); on.ready(); }
    else if (m.type === 'session.output_audio.delta') { const b = Buffer.from(m.delta, 'base64'); quiet = louder(b) ? 0 : quiet + 1; if (quiet < 6) on.audio(b); }
    else if (m.type === 'session.output_transcript.delta') on.tutor(m.delta);
    else if (m.type === 'session.input_transcript.delta') on.her(m.delta);
    else if (m.type === 'session.delegation.created') send({ type: 'session.thinking.append', delegation_id: m.delegation.id, content: '' });
    else if (m.type === 'session.closed' || (m.type === 'error' && !began)) { closed(); try { ws.close(1000); } catch {} }
  });
  send({ type: 'session.start', session: { model: 'gpt-live-1.2', speech_eagerness: 'low', audio: { format: { type: 'audio/pcm', rate: 24000 }, output: { voice: 'marin' } },
    instructions: systemPrompt({ ...lesson, tools: false }) + '\n\nNever delegate and never mention a backend. You answer everything yourself.',
    ...(lesson.greet && { input: [{ type: 'message', role: 'developer', content: [{ type: 'input_text', text: greeting(lesson.english) }] }] }) } });
  return {
    handle: () => undefined,
    hear(bytes) { waiting = Buffer.concat([waiting, to24k(bytes)]).subarray(-PIECE * 100); },
    pause() {},
    tell: text => send({ type: 'session.instructions.append', delegation_id: null, content: 'From the app: ' + text + ' Do this immediately.' }),
    close() { stop(); send({ type: 'session.close' }); setTimeout(() => { try { ws.close(1000); } catch {} }, 1500); },
  };
};

// ---- Google, Gemini Live. It is paid by the token, and every answer pays again for what it still remembers.
const PRICE = { in: { TEXT: .75e-6, AUDIO: 3e-6 }, kept: { TEXT: .0375e-6, AUDIO: .15e-6 }, out: { TEXT: 4.5e-6, AUDIO: 12e-6 } };
const count = v => Math.max(0, Number(v) || 0);
// Tokens that Google does not explain are charged as sound, the dearest kind.
export function dollars(u) {
  const sum = (list, price, all) => {
    const l = Array.isArray(list) ? list : [];
    return l.reduce((s, d) => s + count(d?.tokenCount) * (price[d?.modality] ?? price.AUDIO), 0) + Math.max(0, count(all) - l.reduce((s, d) => s + count(d?.tokenCount), 0)) * price.AUDIO;
  };
  const kept = u?.cacheTokensDetails;
  return Math.max(0, sum(u?.promptTokensDetails, PRICE.in, u?.promptTokenCount) - sum(kept, PRICE.in)) + sum(kept, PRICE.kept) + sum(u?.responseTokensDetails, PRICE.out, u?.responseTokenCount) + count(u?.thoughtsTokenCount) * PRICE.out.TEXT;
}
const LINE = 'https://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent';

export const googleVoice = (key, fetcher = (...a) => fetch(...a)) => async (lesson, on) => {
  const ws = (await fetcher(LINE, { headers: { upgrade: 'websocket', 'x-goog-api-key': key } })).webSocket;
  if (!ws) throw new Error('google line refused');
  let live = false, handle;
  const send = o => { if (live) try { ws.send(JSON.stringify(o)); } catch {} };
  const closed = () => { if (!ws.over) { ws.over = true; live = false; on.closed(); } };
  ws.binaryType = 'arraybuffer';
  ws.accept();
  ws.addEventListener('close', closed); ws.addEventListener('error', closed);
  ws.addEventListener('message', e => {
    const m = JSON.parse(typeof e.data === 'string' ? e.data : new TextDecoder().decode(e.data));
    if (m.setupComplete) { live = true; on.ready(); if (lesson.greet) send({ realtimeInput: { text: `[APP: ${greeting(lesson.english)}]` } }); return; }
    if (m.sessionResumptionUpdate?.resumable && m.sessionResumptionUpdate.newHandle) handle = m.sessionResumptionUpdate.newHandle;
    if (m.usageMetadata) on.paid(dollars(m.usageMetadata));
    for (const f of m.toolCall?.functionCalls ?? []) {
      on.tool(f.name, f.args ?? {});
      send({ toolResponse: { functionResponses: [{ id: f.id, name: f.name, scheduling: 'SILENT', response: { result: 'ok' } }] } });
    }
    const c = m.serverContent;
    if (c?.interrupted) on.hush();
    if (c?.inputTranscription?.text) on.her(c.inputTranscription.text);
    for (const p of c?.modelTurn?.parts ?? []) if (p.inlineData?.data) on.audio(Buffer.from(p.inlineData.data, 'base64'));
    if (c?.outputTranscription?.text) on.tutor(c.outputTranscription.text);
    if (m.goAway) { try { ws.close(1000); } catch {} closed(); }
  });
  ws.send(JSON.stringify({ setup: liveSetup(lesson) }));
  return {
    handle: () => handle,
    hear: bytes => send({ realtimeInput: { audio: { data: Buffer.from(bytes).toString('base64'), mimeType: 'audio/pcm;rate=16000' } } }),
    pause: () => send({ realtimeInput: { audioStreamEnd: true } }),
    tell: text => send({ realtimeInput: { text: `[APP: ${text}]` } }),
    close() { ws.over = true; live = false; try { ws.close(1000); } catch {} },
  };
};
