// Follow the scent on a floor plan: which room each square is in, and the walls and doorways between
// rooms. Pure map logic; the engine (scent.ts) only ever sees blocked edges. Spec: docs/path-puzzles.md,
// "Walls and doorways".

import { roomAdjacency } from '../engine/house.ts';
import type { Rng } from '../engine/rng.ts';
import type { House, Room } from '../engine/types.ts';
import { generateScentCounted, scentSize, type ScentHouse, type ScentLevel } from './scent.ts';


/**
 * The room under each of the n*n squares (row-major). The bounding box of the house's rooms is split into
 * n by n squares; a square takes the room under its centre, or the nearest room cell when the centre is
 * in the void (ties: room order, then cell order). Rooms are only colour on the board.
 */
export function scentRooms(house: House, n: number): Room[] {
  const cells: { room: Room; r: number; c: number }[] = [];
  for (const room of house.rooms) for (const [r, c] of room.cells) cells.push({ room, r, c });
  if (!cells.length) return [];
  const minR = Math.min(...cells.map((x) => x.r));
  const maxR = Math.max(...cells.map((x) => x.r));
  const minC = Math.min(...cells.map((x) => x.c));
  const maxC = Math.max(...cells.map((x) => x.c));
  const boxR = maxR - minR + 1;
  const boxC = maxC - minC + 1;
  const out: Room[] = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const y = minR + ((r + 0.5) * boxR) / n;
      const x = minC + ((c + 0.5) * boxC) / n;
      const fr = Math.floor(y);
      const fc = Math.floor(x);
      let best = cells.find((k) => k.r === fr && k.c === fc);
      if (!best) {
        let bd = Infinity;
        for (const k of cells) {
          const d = Math.abs(k.r + 0.5 - y) + Math.abs(k.c + 0.5 - x);
          if (d < bd) {
            bd = d;
            best = k;
          }
        }
      }
      out.push(best!.room);
    }
  }
  return out;
}

const N_BIT = 1;
const E_BIT = 2;
const S_BIT = 4;
const W_BIT = 8;

/**
 * Walls for an n by n board on this floor plan, per square a 4-bit mask of walled sides (N E S W = bits
 * 1 2 4 8, as in the engine). A wall stands on every edge between squares of different rooms except at
 * doorways. Each door-joined pair of rooms (the manor has no doors: rooms sharing a wall) gets `perPair`
 * doorways among the board edges where the two meet, in row-major order (square, then its right, then its
 * bottom neighbour): 1 is the middle edge, 2 are the edges a third and two thirds along. A pair that does
 * not meet on the board has no doorway. With `everyWall`, every pair of rooms that meets on the board counts
 * as joined, door or not.
 */
export function scentWallsFor(house: House, n: number, perPair: 1 | 2 = 1, everyWall = false): number[] {
  const ids = scentRooms(house, n).map((r) => r.id);
  const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const joined = new Set<string>();
  for (const [a, set] of roomAdjacency(house)) for (const b of set) joined.add(key(a, b));
  const edges: { i: number; j: number; ib: number; jb: number; pair: string }[] = [];
  for (let i = 0; i < n * n; i++) {
    if (i % n < n - 1 && ids[i] !== ids[i + 1]) edges.push({ i, j: i + 1, ib: E_BIT, jb: W_BIT, pair: key(ids[i], ids[i + 1]) });
    if (i + n < n * n && ids[i] !== ids[i + n]) edges.push({ i, j: i + n, ib: S_BIT, jb: N_BIT, pair: key(ids[i], ids[i + n]) });
  }
  const byPair = new Map<string, number[]>();
  edges.forEach((e, k) => {
    if (!everyWall && !joined.has(e.pair)) return;
    const list = byPair.get(e.pair);
    if (list) list.push(k);
    else byPair.set(e.pair, [k]);
  });
  const doorway = new Set<number>();
  for (const list of byPair.values()) {
    const at = perPair === 1 ? [Math.floor(list.length / 2)] : [Math.floor(list.length / 3), Math.floor((2 * list.length) / 3)];
    for (const a of at) doorway.add(list[a]);
  }
  const walls = new Array<number>(n * n).fill(0);
  edges.forEach((e, k) => {
    if (doorway.has(k)) return;
    walls[e.i] |= e.ib;
    walls[e.j] |= e.jb;
  });
  return walls;
}

export interface ScentBuilt {
  house: ScentHouse;
  /** The fallback used: 1 or 2 doorways per door-joined pair, 3 a doorway in every wall two rooms share, 0 no walls. */
  doorways: 0 | 1 | 2 | 3;
  attempts: number;
}

/**
 * A house for this floor plan: one doorway per room pair, then two, then one in every wall two rooms share
 * (when the plan's doors cut the start side off on a small board), then no walls, so a case never fails to
 * build because of the plan. Every try draws from the same `rng`.
 */
export function scentHouseFor(plan: House, level: ScentLevel, rng: Rng): ScentBuilt {
  const n = scentSize(level);
  const tries: [1 | 2 | 3, number[]][] = [
    [1, scentWallsFor(plan, n, 1)],
    [2, scentWallsFor(plan, n, 2)],
    [3, scentWallsFor(plan, n, 1, true)],
  ];
  for (const [doorways, walls] of tries) {
    try {
      const { house, attempts } = generateScentCounted(level, rng, walls);
      return { house, doorways, attempts };
    } catch {
      // try the next fallback
    }
  }
  const { house, attempts } = generateScentCounted(level, rng);
  return { house, doorways: 0, attempts };
}
