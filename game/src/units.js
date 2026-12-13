// Unit construction: the five bell-wardens, the seven drowned husks, and the
// combat maths (hit chance, damage, counter-attacks) shared by player and AI.

import { DIFFICULTIES, ENEMY_CLASSES, PLAYER_CLASSES } from './config.js';
import { effectiveRange, manhattan, terrainAt } from './board.js';

let nextId = 1;

function makeUnit(side, classId, name, x, y, sheet) {
  return {
    id: nextId++,
    side, // 'player' | 'enemy'
    classId,
    name,
    sheet,
    x, y,
    hp: sheet.hp,
    maxHp: sheet.hp,
    alive: true,
    moved: false,
    acted: false,
    cooldown: 0,      // rounds until the special ability is ready again
    guardBonus: 0,    // temporary guard from Bulwark
    bonusMove: 0,     // extra movement granted by Tide Dash this turn
    // Render-only animation state (pixel offsets from the tile centre).
    offsetX: 0, offsetY: 0, flash: 0, fade: 1, bobPhase: (nextId * 1.7) % 6.28,
  };
}

export function createWardens() {
  nextId = 1;
  return [
    makeUnit('player', 'warden', 'Maren', 4, 7, PLAYER_CLASSES.warden),
    makeUnit('player', 'longbow', 'Sef', 2, 8, PLAYER_CLASSES.longbow),
    makeUnit('player', 'bellringer', 'Odile', 5, 8, PLAYER_CLASSES.bellringer),
    makeUnit('player', 'tidecaller', 'Rune', 6, 8, PLAYER_CLASSES.tidecaller),
    makeUnit('player', 'runner', 'Pip', 7, 7, PLAYER_CLASSES.runner),
  ];
}

export function createHusks(difficultyId) {
  const scale = DIFFICULTIES[difficultyId] ?? DIFFICULTIES.standard;
  const roster = [
    ['spitter', 'Siltspitter', 4, 1],
    ['brute', 'Anchorback', 6, 2],
    ['husk', 'Husk of Tam', 3, 2],
    ['husk', 'Husk of Ivo', 8, 2],
    ['spitter', 'Miremouth', 9, 3],
    ['brute', 'Chainwarden', 2, 4],
    ['husk', 'Husk of Wren', 9, 5],
  ];
  return roster.map(([classId, name, x, y]) => {
    const base = ENEMY_CLASSES[classId];
    const sheet = {
      ...base,
      hp: Math.round(base.hp * scale.enemyHp),
      damage: Math.max(1, Math.round(base.damage * scale.enemyDamage)),
    };
    return makeUnit('enemy', classId, name, x, y, sheet);
  });
}

/** Initiative order for the sidebar: fastest first, wardens win ties. */
export function initiativeOrder(units) {
  return [...units]
    .filter((u) => u.alive)
    .sort((a, b) => (b.sheet.speed - a.sheet.speed)
      || (a.side === b.side ? a.id - b.id : a.side === 'player' ? -1 : 1));
}

/**
 * Forecast an attack: hit chance and damage if it lands, plus the defender's
 * counter (only when the attacker stands inside the defender's own range).
 * Options: bonusDamage, ignoreCover (Piercing Shot).
 */
export function forecastAttack(attacker, defender, difficultyId, options = {}) {
  const scale = DIFFICULTIES[difficultyId] ?? DIFFICULTIES.standard;
  const attackerTerrain = terrainAt(attacker.x, attacker.y);
  const defenderTerrain = terrainAt(defender.x, defender.y);
  let hit = attacker.sheet.range[1] >= 2 ? 85 : 90;
  if (attackerTerrain.id === 'dais') hit += 10;
  if (!options.ignoreCover) hit -= defenderTerrain.cover;
  if (attacker.side === 'enemy') hit += scale.enemyHit;
  hit = Math.max(50, Math.min(98, hit));

  let damage = attacker.sheet.damage + (options.bonusDamage ?? 0);
  if (attackerTerrain.id === 'dais') damage += 1;
  damage -= defenderTerrain.guard + (defender.guardBonus ?? 0);
  damage = Math.max(1, damage);

  const [cMin, cMax] = effectiveRange(defender);
  const dist = manhattan(attacker.x, attacker.y, defender.x, defender.y);
  let counter = null;
  if (dist >= cMin && dist <= cMax && damage < defender.hp) {
    let counterHit = defender.sheet.range[1] >= 2 ? 80 : 85;
    if (defenderTerrain.id === 'dais') counterHit += 10;
    counterHit -= attackerTerrain.cover;
    if (defender.side === 'enemy') counterHit += scale.enemyHit;
    counterHit = Math.max(45, Math.min(95, counterHit));
    let counterDamage = defender.sheet.damage;
    if (defenderTerrain.id === 'dais') counterDamage += 1;
    counterDamage -= attackerTerrain.guard + (attacker.guardBonus ?? 0);
    counter = { hit: counterHit, damage: Math.max(1, Math.round(counterDamage * 0.7)) };
  }
  return { hit, damage, counter, kills: damage >= defender.hp };
}
