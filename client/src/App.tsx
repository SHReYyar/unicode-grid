
import React, { useEffect, useMemo, useRef, useState } from "react";
import Grid from "./components/Grid";
import { getSocket, Hello, CellUpdate, HistoryBucket } from "./lib/socket";

function useInterval(cb: () => void, ms: number) {
  const ref = useRef(cb);
  useEffect(() => {
    ref.current = cb;
  });
  useEffect(() => {
    const id = setInterval(() => ref.current(), ms);
    return () => clearInterval(id);
  }, [ms]);
}

// Simple emoji confetti burst anchored to a cell position (percent-based)
function Confetti({ at }: { at: { r: number; c: number } | null }) {
  if (!at) return null;
  const baseLeft = ((at.c + 0.5) / 10) * 100; // %
  const baseTop = ((at.r + 0.5) / 10) * 100; // %
  const EMO = ["✨", "💫", "🎉", "🟣", "🟡", "🟢", "🔷", "💎"];
  const pieces = new Array(12).fill(0).map((_, i) => {
    const angle = (i / 12) * Math.PI * 2;
    const dist = 90 + Math.random() * 35; // px
    const dx = Math.cos(angle) * dist + "px";
    const dy = Math.sin(angle) * dist + "px";
    const emoji = EMO[i % EMO.length];
    const delay = (i % 4) * 0.02;
    return (
      <span
        key={i}
        className="confetti"
        style={
          {
            left: `calc(${baseLeft}% - 9px)`,
            top: `calc(${baseTop}% - 9px)`,
            ["--dx" as any]: dx,
            ["--dy" as any]: dy,
            animationDelay: `${delay}s`,
          } as React.CSSProperties
        }
      >
        {emoji}
      </span>
    );
  });
  return <div className="confetti-layer">{pieces}</div>;
}

export default function App() {
  const [playerId, setPlayerId] = useState<string>("");
  const [strict, setStrict] = useState(true);
  const [cooldown, setCooldown] = useState(60);
  const [lastTs, setLastTs] = useState<number | null>(null);
  const [locked, setLocked] = useState(false);

  const [online, setOnline] = useState(0);
  const [grid, setGrid] = useState<(string | null)[][]>(
    Array.from({ length: 10 }, () => Array.from({ length: 10 }, () => null))
  );

  const [history, setHistory] = useState<HistoryBucket[]>([]);
  const [liveMode, setLiveMode] = useState(true);
  const [timeSecond, setTimeSecond] = useState<number | null>(null);

  const [pendingChar, setPendingChar] = useState("");
  const [pendingCell, setPendingCell] = useState<[number, number] | null>(null);

  // UI niceties
  const [lastPlacedAt, setLastPlacedAt] = useState<{ r: number; c: number } | null>(null);
  const [hint, setHint] = useState<string>("Click a cell, type one character, then Place.");

  // Cooldown countdown
  const [remain, setRemain] = useState(0);
  useInterval(() => {
    if (strict) return;
    if (lastTs) {
      const now = Date.now();
      const r = cooldown - Math.floor((now - lastTs) / 1000);
      setRemain(r > 0 ? r : 0);
      setLocked(r > 0);
    }
  }, 500);

  useEffect(() => {
    const socket = getSocket();

    socket.on("hello", (h: Hello) => {
      setPlayerId(h.playerId);
      setStrict(h.strict);
      setCooldown(h.cooldown);
    });

    socket.on("state:init", (s: any) => {
      setGrid(s.grid);
      setHistory(s.history);
    });

    socket.on("online:count", (n: number) => setOnline(n));

    socket.on("cell:update", (u: CellUpdate) => {
      if (liveMode) {
        setGrid((g) => {
          if (g[u.row][u.col] !== null) return g;
          const next = g.map((row) => row.slice());
          next[u.row][u.col] = u.char;
          return next;
        });
      }
      // update history (grouped by sec)
      setHistory((h) => {
        const sec = Math.floor(u.ts / 1000);
        const idx = h.findIndex((b) => b.second === sec);
        if (idx >= 0) {
          const clone = h.slice();
          clone[idx] = { second: sec, updates: [...clone[idx].updates, u] };
          return clone;
        }
        return [...h, { second: sec, updates: [u] }].sort((a, b) => a.second - b.second);
      });
      // confetti anchor when *I* place
      if (u.playerId === playerId) setLastPlacedAt({ r: u.row, c: u.col });
    });

    socket.on("error:rule", (e: { reason: string }) => {
      alert(e.reason);
      setHint(e.reason);
    });

    socket.on("history:list", (list: HistoryBucket[]) => setHistory(list));
    socket.on(
      "history:snapshot:result",
      (res: { second: number; grid: (string | null)[][] }) => {
        setGrid(res.grid);
      }
    );

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [liveMode, playerId]);

  const totalSeconds = useMemo(
    () => (history.length ? history[history.length - 1].second : 0),
    [history]
  );

  function submitChar() {
    if (!pendingCell) return;
    const [r, c] = pendingCell;
    const char = pendingChar.trim();
    if (!char) {
      setHint("Enter one character (emoji allowed) before placing.");
      return;
    }
    const socket = getSocket();
    socket.emit("submit", { row: r, col: c, char });
    if (strict) setLocked(true);
    else setLastTs(Date.now());
    setPendingChar("");
    setPendingCell(null);
    setHint("Placed! You can time-travel to see history.");
  }

  function onPick(r: number, c: number) {
    setPendingCell([r, c]);
    setHint(`Ready at row ${r + 1}, col ${c + 1}. Type one character.`);
  }

  function requestHistorySnapshot(sec: number) {
    const socket = getSocket();
    socket.emit("history:snapshot", sec);
  }

  useEffect(() => {
    if (liveMode) return;
    const s = timeSecond ?? totalSeconds;
    requestHistorySnapshot(s);
  }, [timeSecond, liveMode]);

  const quickEmoji = ["😊", "🎉", "⭐", "🔥", "💎", "🚀", "A", "B", "C", "1", "2", "3"];

  return (
    <div className="app">
      <div className="header">
        <h1 className="title">Unicode Grid</h1>
        <span className="badge">Online: {online}</span>
      </div>

      <div className="card" style={{ marginBottom: 14 }}>
        <div className="toolbar">
          <div className="inputBox">
            <input
              className="input"
              maxLength={8}
              placeholder="1 char"
              value={pendingChar}
              onChange={(e) => setPendingChar(e.target.value)}
            />
            <button
              className="btn"
              disabled={!pendingCell || !pendingChar || locked}
              onClick={submitChar}
            >
              Place
            </button>
          </div>

          <div className="palette">
            {quickEmoji.map((e) => (
              <button key={e} className="pill" onClick={() => setPendingChar(e)} title={`Use ${e}`}>
                {e}
              </button>
            ))}
          </div>

          <div className="segment">
            <button
              className={liveMode ? "active" : ""}
              onClick={() => setLiveMode(true)}
              title="Live updates"
            >
              Live <span className="live">●</span>
            </button>
            <button
              className={!liveMode ? "active" : ""}
              onClick={() => setLiveMode(false)}
              title="View past board states"
            >
              Time-travel
            </button>
          </div>
        </div>
        <div className="small" style={{ marginTop: 8 }}>
          {pendingCell ? (
            <>Ready to place at <strong>{pendingCell[0] + 1},{pendingCell[1] + 1}</strong>. {hint}</>
          ) : (
            <>{hint}</>
          )}{" "}
          {strict ? (
            <>Mode: <strong>Strict</strong> — one total move.</>
          ) : (
            <>Cooldown: {cooldown}s {locked && remain > 0 ? ` (wait ${remain}s)` : ""}</>
          )}
        </div>
      </div>

      {!liveMode && (
        <div className="card" style={{ marginBottom: 14 }}>
          <div className="row">
            <div>
              <div className="small">History seconds: {history.length}</div>
              <div className="small">Latest second: {totalSeconds}</div>
            </div>
            <div className="small">Drag to preview past states</div>
          </div>
          <input
            className="timeline"
            type="range"
            min={history.length ? history[0].second : 0}
            max={totalSeconds}
            value={timeSecond ?? totalSeconds}
            onChange={(e) => setTimeSecond(parseInt(e.target.value))}
          />
        </div>
      )}

      <div className="card stage">
        {/* confetti overlay */}
        <Confetti at={lastPlacedAt} />
        <Grid grid={grid} onPick={onPick} locked={locked} />
      </div>

      <div className="footer">Built with React, Socket.IO, and lots of ✨</div>
    </div>
  );
}
