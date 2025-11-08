
import { Grid, CellUpdate, HistoryBucket } from "./types.js";

export const SIZE = 10;

export function makeGrid(): Grid {
  return Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => null));
}

export class GameState {
  grid: Grid = makeGrid();
  // history bucketed by second
  private buckets: Map<number, CellUpdate[]> = new Map();

  apply(update: CellUpdate) {
    const { row, col, char } = update;
    if (row < 0 || row >= SIZE || col < 0 || col >= SIZE) return false;
    if (this.grid[row][col] !== null) return false; // cell already filled
    this.grid[row][col] = char;

    const sec = Math.floor(update.ts / 1000);
    const list = this.buckets.get(sec) ?? [];
    list.push(update);
    this.buckets.set(sec, list);
    return true;
  }

  toJSON() {
    return {
      grid: this.grid,
      history: this.getHistory()
    };
  }

  getHistory(): HistoryBucket[] {
    return Array.from(this.buckets.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([second, updates]) => ({ second, updates }));
  }

  // Build a snapshot of the grid at a given epoch second (inclusive)
  snapshotAt(second: number): Grid {
    const g = makeGrid();
    for (const [sec, updates] of this.buckets.entries()) {
      if (sec > second) continue;
      for (const u of updates) {
        if (g[u.row][u.col] === null) {
          g[u.row][u.col] = u.char;
        }
      }
    }
    return g;
  }
}
