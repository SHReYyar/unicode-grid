
import React from "react";

type Props = {
  grid: (string | null)[][];
  onPick: (r: number, c: number) => void;
  locked: boolean;
};

export default function Grid({ grid, onPick, locked }: Props) {
  return (
    <div className="grid">
      {grid.map((row, r) =>
        row.map((cell, c) => {
          const filled = cell !== null;
          return (
            <button
              key={`${r}-${c}`}
              className={`cell ${filled ? "filled" : ""}`}
              onClick={() => (!filled && !locked ? onPick(r, c) : null)}
              disabled={filled || locked}
              title={
                filled
                  ? "Already filled"
                  : locked
                  ? "You're locked (one move in Strict mode)"
                  : "Click to place"
              }
            >
              {cell ?? ""}
            </button>
          );
        })
      )}
    </div>
  );
}
