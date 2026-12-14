// Servidor multiplayer: salas privadas, convites por código/link e fila de partida rápida.
const http = require('http'), fs = require('fs'), path = require('path');
const { WebSocketServer } = require('ws');
const srv = http.createServer((q, r) => fs.readFile(path.join(__dirname, 'index.html'), (e, d) => {
  r.writeHead(e ? 500 : 200, { 'Content-Type': 'text/html; charset=utf-8' }); r.end(d || 'erro');
}));
const wss = new WebSocketServer({ server: srv }), rooms = new Map();
let open = null; // sala da fila de partida rápida
const S = (w, m) => w.readyState === 1 && w.send(JSON.stringify(m));
function leave(w) {
  const r = w.room; if (!r) return; w.room = null;
  r.p = r.p.filter(x => x !== w); if (open === r) open = null;
  r.p.forEach(x => { S(x, { t: 'left' }); x.room = null }); rooms.delete(r.c);
}
function enter(w, r) {
  w.room = r; w.slot = r.p.length; r.p.push(w);
  S(w, { t: 'room', c: r.c, slot: w.slot });
  if (r.p.length == 2) { if (open === r) open = null; r.p.forEach(x => S(x, { t: 'start', slot: x.slot })) }
}
function mk(w) {
  let c; do c = Math.random().toString(36).slice(2, 6).toUpperCase(); while (rooms.has(c));
  const r = { c, p: [] }; rooms.set(c, r); enter(w, r); return r;
}
wss.on('connection', w => {
  w.on('message', d => {
    let m; try { m = JSON.parse(d) } catch { return }
    if (m.t == 'x') { w.room && w.room.p.forEach(x => x !== w && S(x, m)); return }
    if (w.room) leave(w);
    if (m.t == 'create') mk(w);
    else if (m.t == 'join') {
      const r = rooms.get(String(m.c || '').toUpperCase());
      r && r.p.length == 1 ? enter(w, r) : S(w, { t: 'err', m: 'Sala não encontrada ou já cheia.' });
    } else if (m.t == 'quick') { if (open && open.p.length == 1) enter(w, open); else open = mk(w) }
    else if (m.t == 'cancel') leave(w);
  });
  w.on('close', () => leave(w));
});
const port = process.env.PORT || 3000;
srv.listen(port, () => console.log('Arena 5 rodando em http://localhost:' + port));
