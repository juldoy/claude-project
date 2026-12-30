/* Serveur multijoueur de Petiteville (Cloudflare Worker + Durable Object, forfait gratuit).
   GET /room/<CODE> (WebSocket) : une salle par code, 4 joueurs au plus. Le serveur ne fait que relayer :
   chaque appareil fait tourner son propre jeu (passants, missions, argent) et dessine les autres avatars.
   Messages (JSON) : client → { t:'hi', name, look } | { t:'s', ... état } ; serveur → { t:'welcome', id, peers }
   | { t:'join', id, name, look } | { t:'s', id, ... } | { t:'leave', id } | { t:'full' }.
   API d'hibernation des WebSockets : la salle dort entre les messages (durée facturée minimale). */
const MAX = 4;
const CORS = { 'Access-Control-Allow-Origin': '*' };

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const m = url.pathname.match(/^\/room\/([A-Z0-9]{3,8})$/);
    if (url.pathname === '/' || url.pathname === '/ping') return new Response('petiteville ok', { headers: CORS });
    if (!m) return new Response('introuvable', { status: 404, headers: CORS });
    if (req.headers.get('Upgrade') !== 'websocket')
      return new Response('WebSocket attendu', { status: 426, headers: CORS });
    const stub = env.ROOMS.get(env.ROOMS.idFromName(m[1]));
    return stub.fetch(req);
  },
};

export class Room {
  constructor(state) {
    this.state = state;
    /* « ping » des clients toutes les 5 s : réponse automatique sans réveiller la salle ; son heure sert à repérer les
       joueurs partis sans dire au revoir (iPhone mis en veille, réseau coupé) */
    state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"t":"ping"}', '{"t":"pong"}'));
  }
  /* ferme les connexions muettes depuis plus de 25 s : sinon leur avatar reste figé chez les autres et occupe une place */
  sweep() {
    const now = Date.now();
    for (const w of this.peers()) {
      const a = w.deserializeAttachment(),
        ar = this.state.getWebSocketAutoResponseTimestamp(w);
      const last = Math.max(a.seen || 0, ar ? ar.getTime() : 0);
      if (now - last > 25000) {
        this.bye(w);
        try {
          w.close(4001, 'timeout');
        } catch (e) {}
      }
    }
  }
  async alarm() {
    this.sweep();
    if (this.peers().length) await this.state.storage.setAlarm(Date.now() + 15000);
  }
  peers() {
    return this.state.getWebSockets().filter(w => {
      const a = w.deserializeAttachment();
      return a && a.id;
    });
  }
  async fetch() {
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.state.acceptWebSocket(server);
    if (this.peers().length >= MAX) {
      server.send(JSON.stringify({ t: 'full' }));
      server.close(4000, 'full');
    } else server.serializeAttachment({ id: '' });
    return new Response(null, { status: 101, webSocket: client });
  }
  send(ws, o) {
    try {
      ws.send(typeof o === 'string' ? o : JSON.stringify(o));
    } catch (e) {}
  }
  others(ws, o) {
    const s = JSON.stringify(o);
    for (const w of this.peers()) if (w !== ws) this.send(w, s);
  }
  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 4000) return;
    let o;
    try {
      o = JSON.parse(raw);
    } catch (e) {
      return;
    }
    const a = ws.deserializeAttachment() || {};
    if (o.t === 'hi') {
      this.sweep();
      if (!a.id) {
        if (this.peers().length >= MAX) {
          this.send(ws, { t: 'full' });
          ws.close(4000, 'full');
          return;
        }
        a.id = Math.random().toString(36).slice(2, 8);
      }
      a.name = String(o.name || 'Joueur').slice(0, 16);
      a.look = o.look && typeof o.look === 'object' ? o.look : {};
      a.seen = Date.now();
      ws.serializeAttachment(a);
      if (!(await this.state.storage.getAlarm())) await this.state.storage.setAlarm(Date.now() + 15000);
      const peers = this.peers()
        .filter(w => w !== ws)
        .map(w => {
          const b = w.deserializeAttachment();
          return { id: b.id, name: b.name, look: b.look, s: b.s || null };
        });
      this.send(ws, { t: 'welcome', id: a.id, peers });
      this.others(ws, { t: 'join', id: a.id, name: a.name, look: a.look });
    } else if (o.t === 's' && a.id) {
      o.id = a.id;
      /* dernier état gardé (1 fois sur 10) pour qu'un arrivant voie tout de suite où sont les autres */
      if ((a.n = (a.n || 0) + 1) % 10 === 1) {
        a.s = o;
        a.seen = Date.now();
        ws.serializeAttachment(a);
      }
      this.others(ws, o);
    } else if (o.t === 'ping') this.send(ws, { t: 'pong' });
  }
  bye(ws) {
    const a = ws.deserializeAttachment();
    if (a && a.id) {
      ws.serializeAttachment({ id: '' });
      this.others(ws, { t: 'leave', id: a.id });
    }
  }
  async webSocketClose(ws, code) {
    this.bye(ws);
    try {
      ws.close(code === 1005 ? 1000 : code, 'bye');
    } catch (e) {}
  }
  async webSocketError(ws) {
    this.bye(ws);
  }
}
