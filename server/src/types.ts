
export type Cell = string | null; // single grapheme or null
export type Grid = Cell[][]; // 10x10

export interface CellUpdate {
  row: number;
  col: number;
  char: string; // one grapheme
  ts: number;   // ms since epoch
  playerId: string;
}

export interface HistoryBucket {
  second: number;          // epoch seconds
  updates: CellUpdate[];   // all updates within that second
}
