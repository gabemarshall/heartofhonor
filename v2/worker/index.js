// Cloudflare: static files come from dist/, rooms are Durable Objects.
import { DurableObject } from 'cloudflare:workers';
import { KEEP, admit, isCode, newCode } from '../server/room.js';
import { Cup } from '../server/cup.js';
import { Ring } from '../server/ring.js';
import { HALL_KEEP, digest, hallName, isHall, mayBuild, newKey, said, shut } from '../server/hall.js';

export class DuelRoom extends DurableObject {
  /** `lock`: for a hall, the hash of its key. */
  async open(code, wounds, kind, weather, arena, lock = null) {
    if (await this.wake()) return false;
    if (kind === 'cup') {
      this.room = new Cup(code, wounds, () => { this.room = null; clearTimeout(this.unused); }, weather, arena);
      this.unused = setTimeout(() => { if (this.room?.empty) this.room = null; }, 60000);
    } else {
      this.asked = { code, wounds, weather, arena, ...(lock && { lock }) };
      this.room = this.ring();
      await this.keep();
    }
    return true;
  }

  // An open room outlives whoever was in it. This object does not: Cloudflare forgets it a minute or two after the last of them has gone, and whenever the game
  // is published. What was asked for is written down, which is all it takes to open the same door again.

  ring() { const { code, wounds, weather, arena } = this.asked; return new Ring(code, wounds, () => this.ctx.waitUntil(this.keep()), weather, arena); }

  async keep() {
    if (!this.asked) return; // it has been closed for good
    const until = Date.now() + (this.asked.lock ? HALL_KEEP : KEEP);
    await this.ctx.storage.put('room', { ...this.asked, until });
    await this.ctx.storage.setAlarm(until);
  }

  /** The room, if there is one, back from what was written down if need be. */
  async wake() {
    if (this.room) return this.room;
    const kept = await this.ctx.storage.get('room');
    if (this.room || !kept || kept.until < Date.now()) return this.room ?? null;
    this.asked = kept;
    this.room = this.ring();
    this.room.m = 1 + Math.floor(Math.random() * 5e5); // nobody who comes back may take the next fight for the one they were in
    return this.room;
  }

  /** For whoever has the key. False if this is not it. */
  async close(key) {
    await this.wake();
    if (!this.asked?.lock || (await digest(key)) !== this.asked.lock) return false;
    if (this.room) shut(this.room);
    this.room = this.asked = null;
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
    return true;
  }

  async alarm() {
    if (this.room && !this.room.empty) return this.keep();
    this.room = this.asked = null;
    await this.ctx.storage.deleteAll();
  }

  async kind() { return (await this.wake())?.kind ?? null; }

  async fetch(request) {
    if (await this.wake() && this.asked?.lock) await this.keep(); // each visit gives it another month
    const { 0: client, 1: server } = new WebSocketPair();
    server.accept();
    if (admit(this.room, server, new URL(request.url).searchParams)) {
      const { room } = this;
      server.addEventListener('message', (e) => room.message(server, e.data));
      const gone = () => room.closed(server);
      server.addEventListener('close', gone);
      server.addEventListener('error', gone);
    }
    return new Response(null, { status: 101, webSocket: client });
  }
}

// The iPhone app is served from its own origin, so it needs CORS.
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST' };

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/room' && request.method === 'POST') {
      const wounds = url.searchParams.get('wounds') !== '0';
      for (let i = 0; i < 8; i++) {
        const code = newCode();
        if (await env.ROOMS.getByName(code).open(code, wounds, url.searchParams.get('kind'), url.searchParams.get('weather') ?? 'none', url.searchParams.get('arena') ?? 'village')) return Response.json({ code }, { headers: CORS });
      }
      return new Response('busy', { status: 503, headers: CORS });
    }
    if (url.pathname === '/api/hall' && request.method === 'POST') {
      const { word, name, weather, arena } = await said(request), code = hallName(name), key = newKey();
      if (!(await mayBuild(word))) return new Response('no', { status: 403, headers: CORS });
      if (!code) return new Response('no name', { status: 400, headers: CORS });
      const made = await env.ROOMS.getByName(code).open(code, true, 'duel', String(weather ?? 'none'), String(arena ?? 'village'), await digest(key));
      return made ? Response.json({ code, key }, { headers: CORS }) : new Response('busy', { status: 503, headers: CORS });
    }
    const closing = url.pathname.match(/^\/api\/hall\/([a-z0-9-]+)\/close$/)?.[1];
    if (closing && request.method === 'POST') {
      const { key } = await said(request), done = isHall(closing) && await env.ROOMS.getByName(closing).close(String(key));
      return new Response(done ? 'closed' : 'no', { status: done ? 200 : 403, headers: CORS });
    }
    const asked = url.pathname.match(/^\/api\/room\/([A-Za-z0-9-]+)$/)?.[1];
    if (asked) return Response.json({ kind: isCode(asked) || isHall(asked) ? await env.ROOMS.getByName(asked).kind() : null }, { headers: CORS });
    const code = url.pathname.match(/^\/ws\/([A-Za-z0-9-]+)$/)?.[1];
    if (isCode(code) || isHall(code)) {
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('websocket only', { status: 426 });
      return env.ROOMS.getByName(code).fetch(request);
    }
    return new Response('not found', { status: 404 });
  },
};
