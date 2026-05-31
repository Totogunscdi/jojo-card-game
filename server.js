/* ============================================================
   JoJo's Bizarre Adventure — STAND BATTLE — SERVEUR
   HTTP (sert les fichiers) + WebSocket (salons + jeu autoritaire)
   Lancer :  node server.js     (port 4321 par défaut)
   ============================================================ */
const http = require("http");
const fs = require("fs");
const path = require("path");
const { WebSocketServer } = require("ws");
const AC = require("./arena-core.js");

const PORT = process.env.PORT || 4321;
const ROOT = __dirname;

const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".ico": "image/x-icon",
};

const server = http.createServer((req, res) => {
  let url = decodeURIComponent(req.url.split("?")[0]);
  if (url === "/") url = "/index.html";
  const file = path.join(ROOT, path.normalize(url).replace(/^(\.\.[/\\])+/, ""));
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end("Forbidden"); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end("Not found"); }
    res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server });

/* rooms: code -> { code, hostSeat, seats:[{ws, name, connected}], cfg, G, started } */
const rooms = new Map();

function code4() {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let c = "";
  do { c = ""; for (let i = 0; i < 4; i++) c += A[Math.floor(Math.random() * A.length)]; } while (rooms.has(c));
  return c;
}
function send(ws, obj) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj)); }

function lobbyState(room) {
  return {
    t: "lobby", code: room.code, started: room.started,
    cfg: room.cfg,
    players: room.seats.map((s, i) => ({ seat: i, name: s.name, connected: s.connected, host: i === room.hostSeat })),
  };
}
function broadcastLobby(room) { room.seats.forEach((s) => send(s.ws, lobbyState(room))); }
function broadcastGame(room) {
  room.seats.forEach((s, i) => send(s.ws, { t: "state", G: AC.viewFor(room.G, i) }));
}

wss.on("connection", (ws) => {
  ws.meta = { room: null, seat: -1 };

  ws.on("message", (buf) => {
    let m; try { m = JSON.parse(buf.toString()); } catch { return; }

    if (m.t === "create") {
      const code = code4();
      const room = { code, hostSeat: 0, seats: [{ ws, name: (m.name || "JOUEUR 1").slice(0, 14), connected: true }], cfg: { count: 1, teams: false, killTarget: 3 }, G: null, started: false };
      rooms.set(code, room);
      ws.meta = { room: code, seat: 0 };
      send(ws, { t: "joined", code, seat: 0 });
      broadcastLobby(room);
      return;
    }

    if (m.t === "join") {
      const room = rooms.get((m.code || "").toUpperCase());
      if (!room) return send(ws, { t: "error", msg: "Salon introuvable." });
      if (room.started) return send(ws, { t: "error", msg: "La partie a déjà commencé." });
      if (room.seats.length >= 8) return send(ws, { t: "error", msg: "Salon plein (8 max)." });
      const seat = room.seats.length;
      room.seats.push({ ws, name: (m.name || `JOUEUR ${seat + 1}`).slice(0, 14), connected: true });
      ws.meta = { room: room.code, seat };
      send(ws, { t: "joined", code: room.code, seat });
      broadcastLobby(room);
      return;
    }

    const room = ws.meta.room ? rooms.get(ws.meta.room) : null;
    if (!room) return;
    const seat = ws.meta.seat;

    if (m.t === "config") {
      if (seat !== room.hostSeat) return;
      if (typeof m.killTarget === "number") room.cfg.killTarget = m.killTarget === 5 ? 5 : 3;
      if (typeof m.teams === "boolean") room.cfg.teams = m.teams;
      broadcastLobby(room);
      return;
    }

    if (m.t === "start") {
      if (seat !== room.hostSeat || room.started) return;
      if (room.seats.length < 2) return send(ws, { t: "error", msg: "Il faut au moins 2 joueurs." });
      const cfg = { count: room.seats.length, teams: room.cfg.teams && room.seats.length === 4, killTarget: room.cfg.killTarget };
      room.G = AC.createGame(cfg, room.seats.map((s) => s.name));
      room.started = true;
      broadcastLobby(room);
      broadcastGame(room);
      return;
    }

    if (m.t === "action") {
      if (!room.started || !room.G) return;
      const err = AC.applyAction(room.G, seat, m.action || {});
      if (err) send(ws, { t: "error", msg: err });
      broadcastGame(room);
      return;
    }

    if (m.t === "chat") {
      const name = room.seats[seat] ? room.seats[seat].name : "?";
      room.seats.forEach((s) => send(s.ws, { t: "chat", from: name, msg: ("" + m.msg).slice(0, 200) }));
      return;
    }

    if (m.t === "rematch") {
      if (seat !== room.hostSeat || !room.G || !room.G.over) return;
      const cfg = { count: room.seats.length, teams: room.cfg.teams && room.seats.length === 4, killTarget: room.cfg.killTarget };
      room.G = AC.createGame(cfg, room.seats.map((s) => s.name));
      broadcastGame(room);
      return;
    }
  });

  ws.on("close", () => {
    const room = ws.meta.room ? rooms.get(ws.meta.room) : null;
    if (!room) return;
    const s = room.seats[ws.meta.seat];
    if (s) s.connected = false;
    // si tous déconnectés -> supprimer le salon
    if (room.seats.every((x) => !x.connected)) rooms.delete(room.code);
    else broadcastLobby(room);
  });
});

server.listen(PORT, () => {
  console.log(`\n  JoJo Stand Battle — serveur en ligne sur http://localhost:${PORT}`);
  console.log(`  Partage ce lien sur ton réseau, ou via un tunnel pour jouer en ligne.\n`);
});
