// Bellwether Tactics — Siege of the Drowned Bell.
// Game state and rules orchestration: selection, movement, combat, abilities,
// the husk phase, win/lose, and deterministic screenshot staging via #shot=.

import { BOARD, BELL_TILE, makeRng, tileCenter } from './config.js';
import { canHitFrom, manhattan, movementRange, pathTo, pushDestination, rangeDiamond, terrainAt } from './board.js';
import { createHusks, createWardens, forecastAttack } from './units.js';
import { planEnemyActivation } from './ai.js';
import { draw } from './render.js';
import { attachInput, buttonAt } from './input.js';
import { isMuted, setMuted, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

// Seed + screenshot staging come from the URL: #seed=7, #shot=cover, etc.
const params = new URLSearchParams(
  `${window.location.search.replace(/^\?/, '')}&${window.location.hash.replace(/^#/, '')}`,
);
const seed = Number.parseInt(params.get('seed') ?? '20261213', 10) || 20261213;
const shot = params.get('shot');
let rng = makeRng(seed);

const state = {
  screen: 'title', // title | play | over
  phase: 'player', // player | enemy
  difficulty: 'standard',
  round: 1,
  units: [],
  selectedId: null,
  activeEnemyId: null,
  cursor: { x: 4, y: 7 },
  hoverTile: null,
  hoverPoint: null,
  hoverUnitId: null,
  moveTiles: null,
  attackTiles: [],
  abilityTiles: [],
  abilityKind: null,
  aoeTiles: [],
  pathPreview: [],
  forecast: null,
  mode: 'normal', // normal | ability
  log: [],
  effects: [],
  banner: null,
  busy: false,
  muted: false,
  showHelp: false,
  buttons: [],
  shake: 0,
  undoSnapshot: null,
  result: null,
  winBy: null,
  stats: { damageDealt: 0, damageTaken: 0, healing: 0 },
};

function log(message) {
  state.log.push(message);
  if (state.log.length > 30) state.log.shift();
  if (statusEl) statusEl.textContent = message;
}

function banner(title, sub, color = '#f4c95d', life = 1700) {
  state.banner = { title, sub, color, life, until: performance.now() + life };
}

function unitById(id) {
  return state.units.find((u) => u.id === id) ?? null;
}

function selected() {
  return unitById(state.selectedId);
}

function unitAt(x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) ?? null;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// -------------------------------------------------------------- effects ----

function floatText(x, y, label, color, size = 24) {
  const { px, py } = tileCenter(x, y);
  state.effects.push({
    kind: 'float', px, py: py - 34, label, color, size,
    born: performance.now(), life: 1150,
  });
}

function ringFx(x, y, color, radius = 90) {
  const { px, py } = tileCenter(x, y);
  state.effects.push({
    kind: 'ring', px, py, color, radius, born: performance.now(), life: 650,
  });
}

function sparkFx(x, y, color, count = 16) {
  const { px, py } = tileCenter(x, y);
  const particles = Array.from({ length: count }, () => {
    const angle = rng() * Math.PI * 2;
    const speed = 0.6 + rng() * 1.7;
    return { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.8, r: 2 + rng() * 3.4 };
  });
  state.effects.push({ kind: 'spark', px, py: py - 8, color, particles, born: performance.now(), life: 620 });
}

function projectileFx(from, to, color) {
  const a = tileCenter(from.x, from.y);
  const b = tileCenter(to.x, to.y);
  state.effects.push({
    kind: 'projectile', fromX: a.px + 14, fromY: a.py - 16, toX: b.px, toY: b.py - 12,
    color, born: performance.now(), life: 300,
  });
}

// ------------------------------------------------------------- lifecycle ---

function newBattle(difficulty) {
  state.difficulty = difficulty;
  rng = makeRng(seed);
  state.units = [...createWardens(), ...createHusks(difficulty)];
  state.screen = 'play';
  state.phase = 'player';
  state.round = 1;
  state.selectedId = null;
  state.activeEnemyId = null;
  state.forecast = null;
  state.mode = 'normal';
  state.effects = [];
  state.undoSnapshot = null;
  state.result = null;
  state.winBy = null;
  state.stats = { damageDealt: 0, damageTaken: 0, healing: 0 };
  state.log = [];
  log('The wardens wade into the flooded chapel. The bell waits at the far end.');
  log('Select a warden (blue = move, red = strike), or end the turn with E.');
  banner('⚔  WARDEN PHASE', 'Round 1 — the water is listening.', '#f4c95d');
  const first = state.units.find((u) => u.side === 'player');
  selectUnit(first);
}

function checkEnd() {
  if (state.screen !== 'play') return true;
  const wardensAlive = state.units.some((u) => u.alive && u.side === 'player');
  const husksAlive = state.units.some((u) => u.alive && u.side === 'enemy');
  if (!husksAlive) {
    finishBattle('victory', 'slay');
    return true;
  }
  if (!wardensAlive) {
    finishBattle('defeat', null);
    return true;
  }
  return false;
}

function finishBattle(result, winBy) {
  state.screen = 'over';
  state.result = result;
  state.winBy = winBy;
  state.forecast = null;
  state.moveTiles = null;
  state.attackTiles = [];
  state.abilityTiles = [];
  state.aoeTiles = [];
  if (result === 'victory') {
    log(winBy === 'bell' ? 'The bell tolls — the siege is broken!' : 'Every husk is laid to rest. Victory!');
    sfx.victory();
    ringFx(BELL_TILE.x, BELL_TILE.y, '#f4c95d', 220);
  } else {
    log('The last warden falls beneath the black water…');
    sfx.defeat();
  }
}

// ------------------------------------------------------------- selection ---

/** Recompute the move / attack / ability overlays for the current selection. */
function refreshOverlays() {
  state.moveTiles = null;
  state.attackTiles = [];
  state.abilityTiles = [];
  state.aoeTiles = [];
  state.pathPreview = [];
  const unit = selected();
  if (!unit || state.screen !== 'play' || state.phase !== 'player' || state.forecast) return;
  if (unit.side !== 'player' || unit.acted) return;

  if (state.mode === 'ability') {
    const ability = unit.sheet.ability;
    state.abilityKind = ability.kind;
    if (ability.kind === 'enemy' || ability.kind === 'tile' || ability.kind === 'ally') {
      const [min, max] = ability.range;
      state.abilityTiles = rangeDiamond(unit.x, unit.y, min, max);
    }
    updateAoePreview();
    return;
  }
  if (!unit.moved) {
    state.moveTiles = movementRange(unit, unit.sheet.move + unit.bonusMove, state.units);
  }
  state.attackTiles = state.units
    .filter((u) => u.alive && u.side === 'enemy' && canHitFrom(unit, unit.x, unit.y, u))
    .map((u) => ({ x: u.x, y: u.y }));
  updatePathPreview();
}

function updatePathPreview() {
  state.pathPreview = [];
  const unit = selected();
  const focus = state.hoverTile ?? state.cursor;
  if (!unit || !state.moveTiles || !focus) return;
  const key = `${focus.x},${focus.y}`;
  if (state.moveTiles.has(key) && state.moveTiles.get(key).cost > 0) {
    state.pathPreview = pathTo(state.moveTiles, focus.x, focus.y);
  }
}

function updateAoePreview() {
  state.aoeTiles = [];
  const unit = selected();
  const focus = state.hoverTile ?? state.cursor;
  if (!unit || state.mode !== 'ability' || !focus) return;
  if (unit.sheet.ability.id !== 'chime') return;
  const [min, max] = unit.sheet.ability.range;
  const dist = manhattan(unit.x, unit.y, focus.x, focus.y);
  if (dist < min || dist > max) return;
  for (let y = focus.y - 1; y <= focus.y + 1; y += 1) {
    for (let x = focus.x - 1; x <= focus.x + 1; x += 1) {
      if (x >= 0 && y >= 0 && x < BOARD.cols && y < BOARD.rows) state.aoeTiles.push({ x, y });
    }
  }
}

function selectUnit(unit) {
  state.selectedId = unit ? unit.id : null;
  state.mode = 'normal';
  state.forecast = null;
  if (unit) {
    state.cursor = { x: unit.x, y: unit.y };
    sfx.select();
  }
  refreshOverlays();
}

/** After a warden finishes, hop to the next ready one (or prompt End Turn). */
function advanceSelection() {
  const next = state.units.find(
    (u) => u.alive && u.side === 'player' && !u.acted,
  );
  if (next) {
    selectUnit(next);
  } else {
    state.selectedId = null;
    refreshOverlays();
    log('Every warden has acted. Press End Turn (E) when ready.');
  }
}

function finishUnit(unit) {
  unit.acted = true;
  unit.moved = true;
  unit.bonusMove = 0;
  state.undoSnapshot = null;
  state.mode = 'normal';
  state.forecast = null;
  if (!checkEnd()) advanceSelection();
}

// ---------------------------------------------------------------- combat ---

/** Slide a unit along a tile path, splashing through the flood. */
async function animateMove(unit, path) {
  if (!path || path.length <= 1) return;
  state.busy = true;
  sfx.move();
  for (let i = 1; i < path.length; i += 1) {
    const from = path[i - 1];
    const to = path[i];
    if (terrainAt(to.x, to.y).id === 'water') sfx.splash();
    const steps = 9;
    for (let s = 1; s <= steps; s += 1) {
      unit.offsetX = (from.x - to.x) * BOARD.tile * (1 - s / steps);
      unit.offsetY = (from.y - to.y) * BOARD.tile * (1 - s / steps)
        - Math.sin((s / steps) * Math.PI) * 5;
      unit.x = to.x;
      unit.y = to.y;
      await sleep(16);
    }
    unit.offsetX = 0;
    unit.offsetY = 0;
  }
  state.busy = false;
}

function applyDamage(target, amount, sourceSide) {
  target.hp = Math.max(0, target.hp - amount);
  target.flash = 1;
  if (sourceSide === 'player') state.stats.damageDealt += amount;
  if (target.side === 'player') state.stats.damageTaken += amount;
  if (target.hp <= 0 && target.alive) {
    target.alive = false;
    target.fade = 1;
    sfx.death();
    sparkFx(target.x, target.y, target.side === 'enemy' ? '#8fd8c9' : '#f4c95d', 26);
    floatText(target.x, target.y, target.side === 'enemy' ? '☠ laid to rest' : '☠ fallen',
      target.side === 'enemy' ? '#8fd8c9' : '#ff8a70', 19);
    log(target.side === 'enemy'
      ? `${target.name} dissolves into the shallows.`
      : `${target.name} falls beneath the water!`);
  }
}

/**
 * Resolve one attack (and the counter, if any) with animation.
 * options: bonusDamage, ignoreCover, label for the log.
 */
async function resolveAttack(attacker, defender, options = {}) {
  state.busy = true;
  const forecast = forecastAttack(attacker, defender, state.difficulty, options);
  const ranged = attacker.sheet.range[1] >= 2;
  // Lunge toward the target for melee, loose a projectile for ranged.
  if (ranged) {
    sfx.bow();
    projectileFx(attacker, defender, attacker.sheet.color);
    await sleep(300);
  } else {
    sfx.swing();
    const dx = Math.sign(defender.x - attacker.x) * 20;
    const dy = Math.sign(defender.y - attacker.y) * 14;
    attacker.offsetX = dx;
    attacker.offsetY = dy;
    await sleep(150);
    attacker.offsetX = 0;
    attacker.offsetY = 0;
  }
  if (rng() * 100 < forecast.hit) {
    sfx.hit();
    state.shake = Math.min(9, 3 + forecast.damage * 0.55);
    applyDamage(defender, forecast.damage, attacker.side);
    floatText(defender.x, defender.y, `-${forecast.damage}`, '#ff8a70', 27);
    sparkFx(defender.x, defender.y, '#ffd28a', 14);
    log(`${attacker.name} ${options.verb ?? 'strikes'} ${defender.name} for ${forecast.damage}.`);
  } else {
    sfx.miss();
    floatText(defender.x, defender.y, 'MISS', '#b9d4d2', 20);
    log(`${attacker.name} ${options.verb ?? 'strikes'} ${defender.name} — and misses!`);
  }
  await sleep(420);

  if (defender.alive && forecast.counter && attacker.alive) {
    const counter = forecast.counter;
    if (defender.sheet.range[1] >= 2) {
      projectileFx(defender, attacker, defender.sheet.color);
      await sleep(280);
    } else {
      const dx = Math.sign(attacker.x - defender.x) * 16;
      const dy = Math.sign(attacker.y - defender.y) * 11;
      defender.offsetX = dx;
      defender.offsetY = dy;
      await sleep(140);
      defender.offsetX = 0;
      defender.offsetY = 0;
    }
    if (rng() * 100 < counter.hit) {
      sfx.hit();
      applyDamage(attacker, counter.damage, defender.side);
      floatText(attacker.x, attacker.y, `-${counter.damage}`, '#ffb59d', 23);
      log(`${defender.name} counters for ${counter.damage}.`);
    } else {
      floatText(attacker.x, attacker.y, 'MISS', '#b9d4d2', 18);
      log(`${defender.name} counters — and misses.`);
    }
    await sleep(380);
  }
  state.busy = false;
  checkEnd();
}

// -------------------------------------------------------------- abilities --

async function useInstantAbility(unit) {
  const ability = unit.sheet.ability;
  if (ability.id === 'bulwark') {
    sfx.bulwark();
    unit.guardBonus = 3;
    ringFx(unit.x, unit.y, '#f4c95d', 80);
    floatText(unit.x, unit.y, '🛡 BULWARK', '#f4c95d', 20);
    for (const ally of state.units) {
      if (ally.alive && ally.side === 'player' && ally !== unit
        && manhattan(unit.x, unit.y, ally.x, ally.y) === 1) {
        ally.guardBonus = Math.max(ally.guardBonus, 3);
        floatText(ally.x, ally.y, '🛡 +3 guard', '#ffe9a8', 16);
      }
    }
    log(`${unit.name} raises a Bulwark over the wardens beside her.`);
    unit.cooldown = ability.cooldown;
    finishUnit(unit);
  } else if (ability.id === 'dash') {
    sfx.dash();
    unit.moved = false;
    unit.bonusMove = 4;
    unit.cooldown = ability.cooldown;
    ringFx(unit.x, unit.y, '#e06a8a', 70);
    floatText(unit.x, unit.y, '💨 TIDE DASH', '#e06a8a', 20);
    log(`${unit.name} slips through the flood — move again!`);
    state.mode = 'normal';
    refreshOverlays();
  }
}

async function useChime(unit, tile) {
  state.busy = true;
  sfx.chime();
  ringFx(tile.x, tile.y, '#f4c95d', 130);
  await sleep(260);
  const victims = state.units.filter(
    (u) => u.alive && u.side === 'enemy'
      && Math.abs(u.x - tile.x) <= 1 && Math.abs(u.y - tile.y) <= 1,
  );
  for (const victim of victims) {
    applyDamage(victim, 6, 'player');
    floatText(victim.x, victim.y, '-6', '#ffe9a8', 24);
    sparkFx(victim.x, victim.y, '#f4c95d', 12);
  }
  log(victims.length > 0
    ? `${unit.name}'s Resonant Chime shakes ${victims.length} husk${victims.length > 1 ? 's' : ''} for 6.`
    : `${unit.name}'s chime rings over empty water.`);
  state.shake = 5;
  await sleep(420);
  state.busy = false;
  unit.cooldown = unit.sheet.ability.cooldown;
  finishUnit(unit);
}

async function useSurge(unit, ally) {
  state.busy = true;
  sfx.heal();
  projectileFx(unit, ally, '#63dc8c');
  await sleep(300);
  const healed = Math.min(10, ally.maxHp - ally.hp);
  ally.hp += healed;
  state.stats.healing += healed;
  floatText(ally.x, ally.y, `+${healed} HP`, '#63dc8c', 24);
  ringFx(ally.x, ally.y, '#63dc8c', 80);
  sparkFx(ally.x, ally.y, '#a8f0c0', 18);
  log(`${unit.name}'s Healing Surge restores ${healed} HP to ${ally.name}.`);
  // The surge shoves husks standing beside the healed ally.
  for (const enemy of state.units) {
    if (!enemy.alive || enemy.side !== 'enemy') continue;
    if (manhattan(ally.x, ally.y, enemy.x, enemy.y) !== 1) continue;
    const dest = pushDestination(enemy.x, enemy.y, ally.x, ally.y, state.units);
    if (dest) {
      await animateMove(enemy, [{ x: enemy.x, y: enemy.y }, dest]);
      floatText(enemy.x, enemy.y, 'shoved!', '#8fd8c9', 16);
      log(`The surge shoves ${enemy.name} back.`);
    }
  }
  await sleep(300);
  state.busy = false;
  unit.cooldown = unit.sheet.ability.cooldown;
  finishUnit(unit);
}

// ------------------------------------------------------------ turn flow ----

async function endPlayerTurn() {
  if (state.screen !== 'play' || state.phase !== 'player' || state.busy) return;
  state.forecast = null;
  state.mode = 'normal';
  state.selectedId = null;
  state.undoSnapshot = null;
  refreshOverlays();
  state.phase = 'enemy';
  banner('🌊  HUSK PHASE', 'The drowned congregation stirs…', '#8fd8c9');
  sfx.turnEnemy();
  log('— Husk phase —');
  await sleep(950);

  const husks = state.units.filter((u) => u.alive && u.side === 'enemy')
    .sort((a, b) => b.sheet.speed - a.sheet.speed);
  for (const husk of husks) {
    if (state.screen !== 'play') return;
    if (!husk.alive) continue;
    state.activeEnemyId = husk.id;
    const plan = planEnemyActivation(husk, state.units, state.difficulty);
    if (plan.path.length > 1) {
      await animateMove(husk, plan.path);
      await sleep(120);
    }
    if (plan.target && plan.target.alive && canHitFrom(husk, husk.x, husk.y, plan.target)) {
      await resolveAttack(husk, plan.target, { verb: 'mauls' });
    } else {
      log(`${husk.name} wades closer through the flood.`);
      await sleep(240);
    }
    state.activeEnemyId = null;
    if (checkEnd()) return;
  }

  // New round: wardens refresh, cooldowns tick, Bulwark fades.
  state.round += 1;
  state.phase = 'player';
  for (const unit of state.units) {
    if (unit.side !== 'player') continue;
    unit.moved = false;
    unit.acted = false;
    unit.bonusMove = 0;
    unit.guardBonus = 0;
    if (unit.cooldown > 0) unit.cooldown -= 1;
  }
  banner('⚔  WARDEN PHASE', `Round ${state.round} — ring true, wardens.`, '#f4c95d');
  sfx.turnPlayer();
  log(`— Round ${state.round}: warden phase —`);
  advanceSelection();
}

// ------------------------------------------------------------ interaction --

async function clickTile(tile) {
  if (state.screen !== 'play' || state.phase !== 'player' || state.busy || state.showHelp) return;
  state.cursor = { ...tile };
  const unit = selected();
  const clicked = unitAt(tile.x, tile.y);

  if (state.forecast) return; // forecast panel owns the next click (or Esc)

  // Ability targeting mode.
  if (state.mode === 'ability' && unit) {
    const ability = unit.sheet.ability;
    const dist = manhattan(unit.x, unit.y, tile.x, tile.y);
    const [min, max] = ability.range;
    if (ability.id === 'chime' && dist >= min && dist <= max) {
      state.aoeTiles = [];
      state.abilityTiles = [];
      await useChime(unit, tile);
      return;
    }
    if (ability.id === 'piercing' && clicked && clicked.side === 'enemy' && dist >= min && dist <= max) {
      state.forecast = {
        attacker: unit, defender: clicked, kind: 'ability',
        forecast: forecastAttack(unit, clicked, state.difficulty, { bonusDamage: 4, ignoreCover: true }),
      };
      sfx.select();
      refreshOverlays();
      return;
    }
    if (ability.id === 'surge' && clicked && clicked.side === 'player' && dist >= min && dist <= max) {
      state.forecast = {
        attacker: unit, defender: clicked, kind: 'heal',
        forecast: { heal: Math.min(10, clicked.maxHp - clicked.hp) },
      };
      sfx.select();
      refreshOverlays();
      return;
    }
    sfx.denied();
    return;
  }

  // Clicking a husk in range opens the damage forecast.
  if (unit && unit.side === 'player' && !unit.acted && clicked && clicked.side === 'enemy') {
    if (canHitFrom(unit, unit.x, unit.y, clicked)) {
      state.forecast = {
        attacker: unit, defender: clicked, kind: 'attack',
        forecast: forecastAttack(unit, clicked, state.difficulty),
      };
      sfx.select();
      refreshOverlays();
    } else {
      log(`${clicked.name} is out of ${unit.name}'s range (${unit.sheet.range.join('–')}).`);
      sfx.denied();
    }
    return;
  }

  // Clicking a warden selects them.
  if (clicked && clicked.side === 'player') {
    if (clicked.acted) {
      log(`${clicked.name} has already acted this round.`);
      sfx.denied();
    } else {
      selectUnit(clicked);
    }
    return;
  }

  // Clicking a blue tile moves the selected warden there.
  if (unit && unit.side === 'player' && !unit.moved && state.moveTiles) {
    const key = `${tile.x},${tile.y}`;
    const node = state.moveTiles.get(key);
    if (node && node.cost > 0 && !clicked) {
      state.undoSnapshot = { unitId: unit.id, x: unit.x, y: unit.y };
      const path = pathTo(state.moveTiles, tile.x, tile.y);
      state.moveTiles = null;
      state.attackTiles = [];
      state.pathPreview = [];
      await animateMove(unit, path);
      unit.moved = true;
      const terrain = terrainAt(unit.x, unit.y);
      if (terrain.id === 'bell') {
        log(`${unit.name} reaches the bell! Ring it to win — or strike first.`);
        sfx.chime();
      } else {
        log(`${unit.name} moves to ${terrain.name.toLowerCase()}. Now strike, use an ability, or Wait.`);
      }
      refreshOverlays();
      return;
    }
  }
  if (clicked && clicked.side === 'enemy') {
    log(`${clicked.name}: ${clicked.hp}/${clicked.maxHp} HP, ${clicked.sheet.damage} damage, range ${clicked.sheet.range.join('–')}.`);
  }
}

async function confirmForecast() {
  const fc = state.forecast;
  if (!fc || state.busy) return;
  state.forecast = null;
  const { attacker, defender, kind } = fc;
  if (kind === 'heal') {
    await useSurge(attacker, defender);
    return;
  }
  if (kind === 'ability') {
    await resolveAttack(attacker, defender, {
      bonusDamage: 4, ignoreCover: true, verb: 'pierces',
    });
    attacker.cooldown = attacker.sheet.ability.cooldown;
  } else {
    await resolveAttack(attacker, defender, { verb: 'strikes' });
  }
  if (state.screen === 'play') finishUnit(attacker);
}

function cancelForecast() {
  if (state.forecast) {
    state.forecast = null;
    sfx.ui();
    refreshOverlays();
  } else if (state.mode === 'ability') {
    state.mode = 'normal';
    sfx.ui();
    refreshOverlays();
  }
}

async function onButton(id) {
  if (id.startsWith('difficulty:')) {
    state.difficulty = id.split(':')[1];
    sfx.ui();
    return;
  }
  switch (id) {
    case 'start':
      sfx.ringBell();
      newBattle(state.difficulty);
      break;
    case 'restart':
      sfx.ui();
      newBattle(state.difficulty);
      break;
    case 'toTitle':
      state.screen = 'title';
      state.result = null;
      if (state.units.length === 0) state.units = [...createWardens(), ...createHusks(state.difficulty)];
      sfx.ui();
      break;
    case 'help':
      state.showHelp = true;
      sfx.ui();
      break;
    case 'closeHelp':
      state.showHelp = false;
      sfx.ui();
      break;
    case 'mute':
      state.muted = !state.muted;
      setMuted(state.muted);
      if (!state.muted) sfx.ui();
      break;
    case 'endTurn':
      await endPlayerTurn();
      break;
    case 'wait': {
      const unit = selected();
      if (unit && !state.busy) {
        log(`${unit.name} holds position.`);
        sfx.ui();
        finishUnit(unit);
      }
      break;
    }
    case 'undo': {
      const snap = state.undoSnapshot;
      const unit = snap ? unitById(snap.unitId) : null;
      if (unit && !unit.acted && !state.busy) {
        unit.x = snap.x;
        unit.y = snap.y;
        unit.moved = false;
        state.undoSnapshot = null;
        state.selectedId = unit.id;
        log(`${unit.name} steps back. Move reconsidered.`);
        sfx.ui();
        refreshOverlays();
      }
      break;
    }
    case 'ability': {
      const unit = selected();
      if (!unit || state.busy || unit.acted || unit.cooldown > 0) break;
      const ability = unit.sheet.ability;
      if (ability.kind === 'self') {
        await useInstantAbility(unit);
      } else {
        state.mode = state.mode === 'ability' ? 'normal' : 'ability';
        if (state.mode === 'ability') {
          log(`${unit.name}: choose a target for ${ability.name}. ${ability.text}`);
          sfx.select();
        }
        refreshOverlays();
      }
      break;
    }
    case 'ring': {
      const unit = selected();
      if (unit && terrainAt(unit.x, unit.y).id === 'bell') {
        sfx.ringBell();
        ringFx(BELL_TILE.x, BELL_TILE.y, '#f4c95d', 240);
        log(`${unit.name} hauls the rope — the Drowned Bell speaks!`);
        await sleep(700);
        finishBattle('victory', 'bell');
      }
      break;
    }
    case 'confirm':
      await confirmForecast();
      break;
    case 'cancel':
      cancelForecast();
      break;
    default:
      break;
  }
}

function onHover(point, tile) {
  state.hoverPoint = point;
  state.hoverTile = tile;
  const hovered = tile ? unitAt(tile.x, tile.y) : null;
  state.hoverUnitId = hovered ? hovered.id : null;
  if (state.mode === 'ability') updateAoePreview();
  else updatePathPreview();
}

function onClick(point, tile) {
  if (state.showHelp) {
    const id = buttonAt(state, point);
    if (id) onButton(id);
    return;
  }
  const id = buttonAt(state, point);
  if (id) {
    onButton(id);
    return;
  }
  if (tile) clickTile(tile);
}

function onKey(key) {
  if (state.showHelp) {
    if (key === 'Escape' || key === 'Enter') state.showHelp = false;
    return;
  }
  if (state.screen === 'title') {
    if (key === 'Enter' || key === ' ') onButton('start');
    if (key === '1') state.difficulty = 'story';
    if (key === '2') state.difficulty = 'standard';
    if (key === '3') state.difficulty = 'hard';
    return;
  }
  if (state.screen === 'over') {
    if (key === 'Enter' || key === 'r' || key === 'R') onButton('restart');
    return;
  }
  const moves = {
    ArrowUp: [0, -1], w: [0, -1], W: [0, -1],
    ArrowDown: [0, 1], s: [0, 1], S: [0, 1],
    ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0],
    ArrowRight: [1, 0], d: [1, 0], D: [1, 0],
  };
  if (moves[key]) {
    const [dx, dy] = moves[key];
    state.cursor = {
      x: Math.max(0, Math.min(BOARD.cols - 1, state.cursor.x + dx)),
      y: Math.max(0, Math.min(BOARD.rows - 1, state.cursor.y + dy)),
    };
    state.hoverTile = null;
    const hovered = unitAt(state.cursor.x, state.cursor.y);
    state.hoverUnitId = hovered ? hovered.id : null;
    if (state.mode === 'ability') updateAoePreview();
    else updatePathPreview();
    sfx.cursor();
    return;
  }
  switch (key) {
    case 'Enter':
    case ' ':
      if (state.forecast) confirmForecast();
      else clickTile({ ...state.cursor });
      break;
    case 'Escape':
      cancelForecast();
      break;
    case 'Tab': {
      const ready = state.units.filter((u) => u.alive && u.side === 'player' && !u.acted);
      if (ready.length > 0) {
        const index = ready.findIndex((u) => u.id === state.selectedId);
        selectUnit(ready[(index + 1) % ready.length]);
      }
      break;
    }
    case 'e':
    case 'E':
      endPlayerTurn();
      break;
    case 'q':
    case 'Q':
      onButton('ability');
      break;
    case 'm':
    case 'M':
      onButton('mute');
      break;
    case 'h':
    case 'H':
    case '?':
      state.showHelp = true;
      break;
    default:
      break;
  }
}

// ------------------------------------------------------- screenshot staging --

/** Pose a real mid-battle state so screenshots show the game as played. */
function stageBattle() {
  newBattle('standard');
  state.banner = null;
  state.round = 3;
  const place = (name, x, y, hp) => {
    const unit = state.units.find((u) => u.name === name);
    unit.x = x;
    unit.y = y;
    if (hp !== undefined) unit.hp = hp;
    return unit;
  };
  place('Maren', 4, 4, 26);
  place('Sef', 2, 6, 22);
  place('Odile', 5, 6, 19);
  place('Rune', 7, 6, 23);
  place('Pip', 8, 5, 17);
  place('Siltspitter', 4, 1, 14);
  place('Anchorback', 6, 2, 25);
  place('Husk of Tam', 4, 3, 13);
  place('Husk of Ivo', 8, 2, 17);
  place('Miremouth', 9, 3, 11);
  place('Chainwarden', 2, 4, 21);
  place('Husk of Wren', 9, 5, 17);
  state.stats = { damageDealt: 41, damageTaken: 23, healing: 0 };
  state.log = [
    'Sef’s arrow finds Miremouth for 8.',
    'Anchorback mauls Pip for 7 — Rune, keep her standing!',
    'Round 3: Maren can strike Husk of Tam, or push for the bell.',
  ];
  return place;
}

function stageShot(name) {
  if (name === 'title') {
    state.units = [...createWardens(), ...createHusks('standard')];
    state.screen = 'title';
    return;
  }
  const place = stageBattle();
  if (name === 'cover') {
    const maren = state.units.find((u) => u.name === 'Maren');
    selectUnit(maren);
    state.hoverTile = { x: 3, y: 4 };
    state.cursor = { x: 4, y: 3 };
    updatePathPreview();
  } else if (name === 'combat') {
    const maren = state.units.find((u) => u.name === 'Maren');
    const tam = state.units.find((u) => u.name === 'Husk of Tam');
    selectUnit(maren);
    state.forecast = {
      attacker: maren, defender: tam, kind: 'attack',
      forecast: forecastAttack(maren, tam, 'standard'),
    };
    state.moveTiles = null;
    state.attackTiles = [{ x: tam.x, y: tam.y }];
    floatText(9, 3, '-8', '#ff8a70', 26);
    ringFx(8, 5, '#e06a8a', 70);
  } else if (name === 'ability') {
    place('Husk of Tam', 5, 3, 13);
    place('Husk of Ivo', 7, 3, 17);
    place('Odile', 6, 5, 19);
    const odile = state.units.find((u) => u.name === 'Odile');
    selectUnit(odile);
    state.mode = 'ability';
    state.hoverTile = { x: 6, y: 3 };
    state.cursor = { x: 6, y: 3 };
    refreshOverlays();
    log('Odile raises her chime — three husks in the resonance.');
  } else if (name === 'victory') {
    place('Pip', BELL_TILE.x, BELL_TILE.y, 9);
    state.round = 6;
    state.stats = { damageDealt: 96, damageTaken: 58, healing: 20 };
    for (const unit of state.units) {
      if (unit.side === 'enemy' && ['Husk of Tam', 'Miremouth', 'Husk of Wren'].includes(unit.name)) {
        unit.alive = false;
        unit.hp = 0;
        unit.fade = 0;
      }
    }
    finishBattle('victory', 'bell');
  }
}

// -------------------------------------------------------------------- boot --

state.units = [...createWardens(), ...createHusks('standard')];
if (shot) stageShot(shot);
attachInput(canvas, { onHover, onClick, onKey });

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(50, now - lastTime);
  lastTime = now;
  state.shake = Math.max(0, state.shake - dt * 0.03);
  for (const unit of state.units) {
    if (unit.flash > 0) unit.flash = Math.max(0, unit.flash - dt / 260);
    if (!unit.alive && unit.fade > 0) unit.fade = Math.max(0, unit.fade - dt / 900);
  }
  state.effects = state.effects.filter((fx) => now - fx.born < fx.life);
  draw(ctx, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for automated smoke tests (headless checks drive the real rules).
window.__bellwether = { state, newBattle, clickTile, onButton, endPlayerTurn, isMuted };
