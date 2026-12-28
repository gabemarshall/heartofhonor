// The built game and its rooms on this machine, for testing and LAN play.
// The same rooms as the Cloudflare Worker. LAG=60 JITTER=30 fakes a bad connection.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { KEEP, admit, isCode, newCode } from './room.js';
import { Cup } from './cup.js';
import { Ring } from './ring.js';

const port = Number(process.env.PORT ?? 8787);
const lag = Number(process.env.LAG ?? 0), jitter = Number(process.env.JITTER ?? 0); // ms each way, for testing
const rooms = new Map();
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.xml': 'text/xml', '.png': 'image/png', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/room' && req.method === 'POST') {
    let code;
    do code = newCode(); while (rooms.has(code));
    const room = new (url.searchParams.get('kind') === 'cup' ? Cup : Ring)(code, url.searchParams.get('wounds') !== '0', () => (room.kind === 'cup' ? rooms.delete(code) : lapse()), url.searchParams.get('weather') ?? 'none', url.searchParams.get('arena') ?? 'village');
    rooms.set(code, room);
    let last;
    const lapse = (ms = KEEP) => { clearTimeout(last); last = setTimeout(() => room.empty && rooms.get(code) === room && rooms.delete(code), ms).unref(); };
    lapse(room.kind === 'cup' ? 60000 : KEEP);
    return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ code }));
  }
  const asked = url.pathname.match(/^\/api\/room\/([A-Z]{4})$/)?.[1];
  if (asked) return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ kind: rooms.get(asked)?.kind ?? null }));
  const path = normalize(join(dist, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)));
  try {
    if (!path.startsWith(dist)) throw new Error('outside');
    const body = await readFile(path);
    res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
  } catch { res.writeHead(404).end(); }
});

const wss = new WebSocketServer({ server, maxPayload: 50000 });
wss.on('connection', (ws, req) => {
  const url = new URL(req.url, 'http://x');
  const code = url.pathname.slice(4);
  const room = isCode(code) && rooms.get(code);
  let sock = ws, due = 0;
  const queue = [];
  if (lag) sock = {
    // Late but in order, like a real TCP stream.
    send: (d) => {
      due = Math.max(due, Date.now() + lag + Math.random() * jitter);
      queue.push(d);
      setTimeout(() => { const next = queue.shift(); if (ws.readyState === 1) ws.send(next); }, due - Date.now());
    },
    close: (...a) => ws.close(...a),
  };
  ws.on('error', () => {});
  if (!admit(room, sock, url.searchParams)) return;
  ws.on('message', (d, binary) => room.message(sock, binary ? null : d.toString()));
  ws.on('close', () => room.closed(sock));
});
server.listen(port, () => console.log(`Heart of Honor on http://localhost:${port}`));
