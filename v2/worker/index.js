// Cloudflare: static files come from dist/, rooms are Durable Objects.
import { DurableObject } from 'cloudflare:workers';
import { admit, isCode, newCode } from '../server/room.js';
import { Cup } from '../server/cup.js';
import { Ring } from '../server/ring.js';

export class DuelRoom extends DurableObject {
  open(code, wounds, kind, weather, arena) {
    if (this.room) return false;
    this.room = new (kind === 'cup' ? Cup : Ring)(code, wounds, () => { this.room = null; clearTimeout(this.unused); }, weather, arena);
    this.unused = setTimeout(() => { if (this.room?.empty) this.room = null; }, 60000);
    return true;
  }

  kind() { return this.room?.kind ?? null; }

  fetch(request) {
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
    const asked = url.pathname.match(/^\/api\/room\/([A-Z]{4})$/)?.[1];
    if (asked) return Response.json({ kind: isCode(asked) ? await env.ROOMS.getByName(asked).kind() : null }, { headers: CORS });
    const code = url.pathname.match(/^\/ws\/([A-Z]{4})$/)?.[1];
    if (code && isCode(code)) {
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('websocket only', { status: 426 });
      return env.ROOMS.getByName(code).fetch(request);
    }
    return new Response('not found', { status: 404 });
  },
};
