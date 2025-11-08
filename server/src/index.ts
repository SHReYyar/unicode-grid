
import "dotenv/config";
import express from "express";
import http from "http";
import cors from "cors";
import { Server } from "socket.io";
import { v4 as uuid } from "uuid";
import { GameState } from "./state.js";
import { CellUpdate } from "./types.js";

const PORT = Number(process.env.PORT || 3001);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";
const STRICT_MODE = (process.env.STRICT_MODE ?? "true").toLowerCase() === "true";
const COOLDOWN_SECONDS = Number(process.env.COOLDOWN_SECONDS || 60);

const app = express();
app.use(cors({ origin: CLIENT_ORIGIN }));

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: CLIENT_ORIGIN } });

const state = new GameState();

// Track players
interface PlayerState { lastTs: number | null; locked: boolean; }
const players = new Map<string, PlayerState>();

function onlineCount() {
  return io.engine.clientsCount; // includes this namespace
}

io.on("connection", (socket) => {
  const playerId = uuid();
  players.set(playerId, { lastTs: null, locked: false });

  socket.emit("hello", { playerId, strict: STRICT_MODE, cooldown: COOLDOWN_SECONDS });
  socket.emit("state:init", state.toJSON());
  io.emit("online:count", onlineCount());

  socket.on("disconnect", () => {
    players.delete(playerId);
    io.emit("online:count", onlineCount());
  });

  socket.on("submit", (payload: { row: number; col: number; char: string }) => {
    const p = players.get(playerId);
    if (!p) return;

    // Enforce rules
    if (STRICT_MODE && p.locked) {
      socket.emit("error:rule", { reason: "You have already placed a character." });
      return;
    }
    if (!STRICT_MODE && p.lastTs) {
      const remain = COOLDOWN_SECONDS - Math.floor((Date.now() - p.lastTs) / 1000);
      if (remain > 0) {
        socket.emit("error:rule", { reason: `Please wait ${remain}s before another update.` });
        return;
      }
    }

    // Validate single grapheme
    const seg = new (Intl as any).Segmenter(undefined, { granularity: "grapheme" });
    const it = Array.from(seg.segment(payload.char));
    if (it.length !== 1) {
      socket.emit("error:rule", { reason: "Enter exactly one character (one visible glyph)." });
      return;
    }

    const update: CellUpdate = {
      row: payload.row,
      col: payload.col,
      char: payload.char,
      ts: Date.now(),
      playerId
    };

    const ok = state.apply(update);
    if (!ok) {
      socket.emit("error:rule", { reason: "Cell is already filled or invalid position." });
      return;
    }

    // Update player flags
    if (STRICT_MODE) p.locked = true; else p.lastTs = update.ts;

    // Broadcast changes
    io.emit("cell:update", update);
  });

  socket.on("history:all", () => {
    socket.emit("history:list", state.getHistory());
  });

  socket.on("history:snapshot", (second: number) => {
    const snap = state.snapshotAt(second);
    socket.emit("history:snapshot:result", { second, grid: snap });
  });
});

app.get("/health", (_req, res) => res.json({ ok: true }));

server.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
  console.log(`CORS origin: ${CLIENT_ORIGIN}`);
  console.log(`STRICT_MODE=${STRICT_MODE} COOLDOWN_SECONDS=${COOLDOWN_SECONDS}`);
});
