
# Real‑time Unicode Grid — Multiplayer 10×10 (React + Node/TypeScript + Socket.IO)

## About
A multiplayer web app where everyone shares the same 10×10 grid and each player can place **one Unicode character** (including emoji) in any empty cell. The board updates in real‑time, shows **online user count**, and supports an optional **1‑minute cooldown** and **time‑travel history** grouped by second.

## Honest AI Disclosure
This project was created with assistance from **ChatGPT (GPT‑5 Thinking)** for architecture, code generation, and documentation. The code was reviewed and tested locally by the author.

## Run Locally
```bash
npm run setup
npm run dev
```
Client: open the Vite URL (e.g., http://localhost:5173)

## Build & Start (production)
```bash
npm run build
npm start
```

## Feature Flags (.env)
```
STRICT_MODE=true
COOLDOWN_SECONDS=60
PORT=3001
CLIENT_ORIGIN=http://localhost:5173
```
- When `STRICT_MODE=true` (default), a player can submit **once total** and cannot update again.
- When `STRICT_MODE=false`, the server enforces a cooldown of `COOLDOWN_SECONDS` between updates (default 60).

## Tech
- **Frontend:** React + Vite + TypeScript + Socket.IO client
- **Backend:** Node.js + Express + TypeScript + Socket.IO

## Notes
- No DB used; state is in memory. For a real deployment, plug `state.ts` into Redis for persistence.
- Unicode validation uses `Intl.Segmenter` to ensure a **single grapheme** (good for emoji & complex scripts).
## ui/ux
I used a neon-glass theme with soft gradients and depth shadows to keep the grid readable while feeling modern. The input area has a quick emoji palette for fast testing. A segmented control switches between Live and Time-travel modes. On placement, a small confetti burst anchors to the selected cell to confirm success visually. All styling is custom CSS (no external UI libraries), optimized for clarity and responsiveness.
