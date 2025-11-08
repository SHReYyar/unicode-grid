
import { io, Socket } from "socket.io-client";

export type Hello = { playerId: string; strict: boolean; cooldown: number };
export type CellUpdate = { row: number; col: number; char: string; ts: number; playerId: string };
export type HistoryBucket = { second: number; updates: CellUpdate[] };

const URL = import.meta.env.VITE_SERVER_URL || "http://localhost:3001";

let socket: Socket | null = null;
export function getSocket() {
  if (!socket) {
    socket = io(URL, { transports: ["websocket"] });
  }
  return socket;
}
