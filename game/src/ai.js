// Husk AI: every enemy scores each tile it can reach against each warden it
// could strike from there, then takes the best bargain of damage dealt, kills
// secured, wounds finished and danger avoided. With no attack on offer it
// wades toward the nearest warden, favouring cover and high ground.

import { canHitFrom, manhattan, movementRange, pathTo, terrainAt } from './board.js';
import { forecastAttack } from './units.js';

/** How much punishment a tile invites next round: wardens who could reach+hit it. */
function tileDanger(enemy, x, y, wardens, units) {
  let danger = 0;
  for (const warden of wardens) {
    const reach = movementRange(warden, warden.sheet.move, units);
    for (const tile of reach.values()) {
      if (canHitFrom(warden, tile.x, tile.y, { x, y })) {
        danger += warden.sheet.damage;
        break;
      }
    }
  }
  // Spitters and other frail husks fear the front line most.
  return danger * (enemy.maxHp <= 15 ? 0.55 : 0.3);
}

/**
 * Plan one enemy activation. Returns { path, target } where path is the list
 * of tiles to walk (starting tile first) and target is a warden or null.
 */
export function planEnemyActivation(enemy, units, difficultyId) {
  const wardens = units.filter((u) => u.alive && u.side === 'player');
  if (wardens.length === 0) return { path: [{ x: enemy.x, y: enemy.y }], target: null };
  const range = movementRange(enemy, enemy.sheet.move, units);

  let bestAttack = null;
  for (const tile of range.values()) {
    // Forecast from the candidate tile by temporarily standing there.
    const homeX = enemy.x;
    const homeY = enemy.y;
    enemy.x = tile.x;
    enemy.y = tile.y;
    for (const warden of wardens) {
      if (!canHitFrom(enemy, tile.x, tile.y, warden)) continue;
      const forecast = forecastAttack(enemy, warden, difficultyId);
      let score = (forecast.hit / 100) * forecast.damage * 3;
      if (forecast.kills) score += 40;                       // secure the kill
      score += (1 - warden.hp / warden.maxHp) * 12;          // finish the wounded
      if (warden.classId === 'tidecaller') score += 5;       // silence the healer
      if (warden.classId === 'bellringer') score += 3;
      score -= tile.cost * 0.4;                              // prefer short wades
      const terrain = terrainAt(tile.x, tile.y);
      if (terrain.id === 'reeds') score += 4;
      if (terrain.id === 'dais') score += 4;
      if (forecast.counter) score -= (forecast.counter.hit / 100) * forecast.counter.damage * 1.6;
      if (!bestAttack || score > bestAttack.score) {
        bestAttack = { score, tile, target: warden };
      }
    }
    enemy.x = homeX;
    enemy.y = homeY;
  }

  if (bestAttack) {
    // Only weigh danger for the chosen few: recompute with the danger term and
    // keep the attack unless the tile is truly suicidal for a frail husk.
    const danger = tileDanger(enemy, bestAttack.tile.x, bestAttack.tile.y, wardens, units);
    const suicidal = enemy.hp <= 8 && danger > enemy.hp * 2.2;
    if (!suicidal) {
      return { path: pathTo(range, bestAttack.tile.x, bestAttack.tile.y), target: bestAttack.target };
    }
  }

  // No worthwhile attack: advance on the nearest warden, ending on the tile
  // that closes distance while keeping cover or high ground where possible.
  let bestTile = { x: enemy.x, y: enemy.y };
  let bestScore = -Infinity;
  for (const tile of range.values()) {
    const nearest = Math.min(...wardens.map((w) => manhattan(tile.x, tile.y, w.x, w.y)));
    let score = -nearest * 4 - tile.cost * 0.3;
    const terrain = terrainAt(tile.x, tile.y);
    if (terrain.id === 'reeds') score += 3;
    if (terrain.id === 'dais') score += 3;
    if (terrain.id === 'water') score -= 1;
    // Ranged husks keep a respectful distance instead of hugging swords.
    if (enemy.sheet.range[0] >= 2 && nearest < 2) score -= 10;
    if (score > bestScore) {
      bestScore = score;
      bestTile = tile;
    }
  }
  return { path: pathTo(range, bestTile.x, bestTile.y), target: null };
}
