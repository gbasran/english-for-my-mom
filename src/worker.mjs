// Runs on Cloudflare. The screens in web/ are public and hold nothing private; /api and /live come here.
import { DurableObject } from 'cloudflare:workers';
import { createHouse, hasCookie, rightSize } from './house.mjs';
import { googleVoice, openaiVoice } from './voice.mjs';
import { createWriter } from './writer.mjs';
import { inPieces } from './pieces.mjs';
import { createEar, createMouth } from './speech.mjs';
import { ENGLISH, PUNJABI } from './recipe.mjs';
import { createBuilder } from './builder.mjs';
import { describe } from './student.mjs';
import lessons from './lessons.mjs';

export class House extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    describe(env.STUDENT);
    const kv = ctx.storage.kv;
    this.house = createHouse({ store: { get: k => kv.get(k), put: (k, v) => kv.put(k, v), drop: start => { for (const [k] of [...kv.list({ prefix: start })]) kv.delete(k); } },
      lessons, ear: createEar({ openai: env.OPENAI_KEY, google: env.GEMINI_API_KEY }), mouth: createMouth({ openai: env.OPENAI_KEY, how: { punjabi: PUNJABI, english: ENGLISH } }), wake: () => this.wake(60_000),
      builder: more => createBuilder({ ...more, openai: env.OPENAI_KEY, style: async () => (await env.ASSETS.fetch('https://a/style.webp')).arrayBuffer() }), admin: env.ADMIN_KEY,
      limits: { credits: { monthly: Number(env.MONTHLY_CREDITS) || 0, share: .05 }, dollars: { monthly: Number(env.MONTHLY_DOLLARS) || 0, share: .1 } },
      ai: createWriter({ openai: env.OPENAI_KEY, google: env.GEMINI_API_KEY }),
      voices: [env.OPENAI_KEY && { name: 'openai', purse: 'credits', open: openaiVoice(env.OPENAI_KEY) }, env.GEMINI_API_KEY && { name: 'google', purse: 'dollars', open: googleVoice(env.GEMINI_API_KEY), loose: true }].filter(Boolean) });
  }
  async wake(ms) { if (!await this.ctx.storage.getAlarm()) await this.ctx.storage.setAlarm(Date.now() + ms); }
  async alarm() { if (await this.house.build?.()) await this.ctx.storage.setAlarm(Date.now() + 5000); }
  fetch(req) {
    if (new URL(req.url).pathname !== '/live') return this.house.fetch(req);
    const p = this.house.who?.(req);
    if (!p) return new Response(null, { status: 401 });
    const { 0: phone, 1: here } = new WebSocketPair();
    here.binaryType = 'arraybuffer'; here.accept();
    this.house.talk(p, here);
    return new Response(null, { status: 101, webSocket: phone });
  }
}

export default {
  async fetch(req, env) {
    const { pathname, origin } = new URL(req.url), no = status => new Response(null, { status });
    if (pathname.startsWith('/say/')) {
      const r = await env.ASSETS.fetch(new URL(pathname, origin));
      return r.ok ? inPieces(new Uint8Array(await r.arrayBuffer()), req.headers.get('range'), { 'content-type': 'audio/mpeg', 'cache-control': 'public, max-age=604800', 'x-content-type-options': 'nosniff' }) : no(404);
    }
    // Strangers are turned away here, before they cost anything.
    if (pathname === '/live') { if (req.headers.get('upgrade') !== 'websocket' || req.headers.get('origin') !== origin || !hasCookie(req)) return no(404); }
    else if (!/^\/api\/(join|people|state|explain|known|finish|lesson|say|ask|sounds|step|check|file)$/.test(pathname)) return no(404);
    else if (!rightSize(req, pathname)) return no(413);
    else if (!/join|people/.test(pathname) && !hasCookie(req)) return no(401);
    // The door takes a few tries a minute from one address, the rooms behind it many more.
    const from = req.headers.get('cf-connecting-ip') ?? '', gate = /join|people/.test(pathname) ? env.DOOR : env.ROOMS;
    if (gate && !(await gate.limit({ key: from })).success) return no(429);
    return env.HOUSE.getByName('house').fetch(req);
  },
};
