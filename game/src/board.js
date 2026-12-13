// Board logic: terrain lookup, Dijkstra movement ranges with terrain costs,
// path reconstruction, attack-range diamonds and line-of-sight-free targeting.

import { BOARD, MAP_ROWS, TERRAIN } from './config.js';

export function inBounds(x, y) {
  return x >= 0 && y >= 0 && x < BOARD.cols && y < BOARD.rows;
}

export function terrainAt(x, y) {
  if (!inBounds(x, y)) return TERRAIN['#'];
  return TERRAIN[MAP_ROWS[y][x]] ?? TERRAIN['.'];
}

export function isPassable(x, y) {
  return inBounds(x, y) && Number.isFinite(terrainAt(x, y).cost);
}

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * Every tile `unit` can reach with `budget` movement points, honouring terrain
 * costs. Occupied tiles block passage entirely (friend or foe), except the
 * unit's own starting tile. Returns a Map keyed "x,y" -> {x, y, cost, prev}.
 */
export function movementRange(unit, budget, units) {
  const occupied = new Set();
  for (const other of units) {
    if (other.alive && other !== unit) occupied.add(`${other.x},${other.y}`);
  }
  const startKey = `${unit.x},${unit.y}`;
  const best = new Map([[startKey, { x: unit.x, y: unit.y, cost: 0, prev: null }]]);
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length > 0) {
    // Small board: a linear-scan priority queue is plenty fast.
    let lowest = 0;
    for (let i = 1; i < frontier.length; i += 1) {
      if (frontier[i].cost < frontier[lowest].cost) lowest = i;
    }
    const current = frontier.splice(lowest, 1)[0];
    const known = best.get(`${current.x},${current.y}`);
    if (!known || current.cost > known.cost) continue;
    for (const [dx, dy] of DIRS) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      if (!isPassable(nx, ny)) continue;
      const key = `${nx},${ny}`;
      if (occupied.has(key)) continue;
      const cost = current.cost + terrainAt(nx, ny).cost;
      if (cost > budget) continue;
      const existing = best.get(key);
      if (!existing || cost < existing.cost) {
        best.set(key, { x: nx, y: ny, cost, prev: `${current.x},${current.y}` });
        frontier.push({ x: nx, y: ny, cost });
      }
    }
  }
  return best;
}

/** Rebuild the tile-by-tile path from a movementRange result to (x, y). */
export function pathTo(range, x, y) {
  const path = [];
  let key = `${x},${y}`;
  while (key && range.has(key)) {
    const node = range.get(key);
    path.unshift({ x: node.x, y: node.y });
    key = node.prev;
  }
  return path;
}

/** All tiles whose Manhattan distance from (x, y) lies within [min, max]. */
export function rangeDiamond(x, y, min, max) {
  const tiles = [];
  for (let ty = y - max; ty <= y + max; ty += 1) {
    for (let tx = x - max; tx <= x + max; tx += 1) {
      if (!inBounds(tx, ty)) continue;
      const dist = manhattan(x, y, tx, ty);
      if (dist >= min && dist <= max) tiles.push({ x: tx, y: ty });
    }
  }
  return tiles;
}

/**
 * Effective attack range for a unit standing at (x, y): the raised dais
 * stretches a bow (any weapon whose max range is 2+) by one tile.
 */
export function effectiveRange(unit, x = unit.x, y = unit.y) {
  const [min, max] = unit.sheet.range;
  const bonus = terrainAt(x, y).id === 'dais' && max >= 2 ? 1 : 0;
  return [min, max + bonus];
}

export function canHitFrom(unit, fromX, fromY, target) {
  const [min, max] = effectiveRange(unit, fromX, fromY);
  const dist = manhattan(fromX, fromY, target.x, target.y);
  return dist >= min && dist <= max;
}

/** Nearest free passable tile adjacent to (x, y), preferring away from (fromX, fromY). */
export function pushDestination(x, y, fromX, fromY, units) {
  const occupied = new Set(units.filter((u) => u.alive).map((u) => `${u.x},${u.y}`));
  const options = DIRS
    .map(([dx, dy]) => ({ x: x + dx, y: y + dy }))
    .filter((t) => isPassable(t.x, t.y) && !occupied.has(`${t.x},${t.y}`))
    .sort((a, b) => manhattan(b.x, b.y, fromX, fromY) - manhattan(a.x, a.y, fromX, fromY));
  return options[0] ?? null;
}
