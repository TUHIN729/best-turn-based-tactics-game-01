// Bellwether Tactics — Siege of the Drowned Bell.
// Static configuration: board geometry, terrain rules, class sheets, the chapel
// map, difficulty scaling and the colour palette every module shares.

export const VIEW = { width: 1280, height: 800 };
export const BOARD = { cols: 12, rows: 9, tile: 64, x: 28, y: 118 };
export const SIDEBAR = { x: 820, width: 432 };

export const PALETTE = {
  abyss: '#07181d',
  deepTeal: '#0b2a30',
  teal: '#14555c',
  brass: '#d9a441',
  brassBright: '#f4c95d',
  bone: '#f2e7cf',
  parchment: '#e8dcc0',
  ink: '#12262b',
  moveBlue: 'rgba(64, 156, 255, 0.42)',
  moveEdge: '#7cc0ff',
  attackRed: 'rgba(255, 84, 62, 0.45)',
  attackEdge: '#ff8a70',
  abilityGold: 'rgba(244, 201, 93, 0.45)',
  healGreen: 'rgba(92, 220, 140, 0.45)',
  danger: '#ff6b57',
  good: '#63dc8c',
};

// Terrain keyed by the single character used in MAP_ROWS.
// cost: movement points to enter (Infinity = impassable).
// cover: hit-chance penalty for attackers shooting into the tile.
// guard: flat damage reduction for a defender standing there.
export const TERRAIN = {
  '.': { id: 'stone', name: 'Chapel Stone', cost: 1, cover: 0, guard: 0,
         blurb: 'Worn flagstones. No bonus.' },
  '~': { id: 'water', name: 'Shallow Water', cost: 2, cover: 0, guard: 0,
         blurb: 'Floodwater. Costs 2 move to enter.' },
  'r': { id: 'reeds', name: 'Reed Bed', cost: 1, cover: 20, guard: 1,
         blurb: 'Cover: attackers suffer -20% hit, -1 damage.' },
  '#': { id: 'pew', name: 'Broken Pew', cost: Infinity, cover: 0, guard: 0,
         blurb: 'Shattered oak. Blocks movement.' },
  '^': { id: 'dais', name: 'Raised Dais', cost: 1, cover: 0, guard: 0,
         blurb: 'High ground: +1 damage, +10% hit, +1 bow range.' },
  'B': { id: 'bell', name: 'The Drowned Bell', cost: 1, cover: 0, guard: 0,
         blurb: 'Objective: stand here and Ring the Bell to win.' },
};

// The flooded chapel, 12 wide x 9 tall. The bell hangs over the dais at the
// north end; a drowned aisle of shallow water splits the nave in two.
export const MAP_ROWS = [
  'rr...^^B^^.r',
  'r...#^^^^#..',
  '..r..~~..r..',
  '.##..~~..##.',
  '....r~~r....',
  '.##..~~..##.',
  '..r..~~..r~.',
  '....#..#....',
  '.r........r.',
];

export const BELL_TILE = { x: 7, y: 0 };

// Player classes. range is [min, max] in Manhattan tiles; ability describes the
// special each warden can loose once its cooldown reaches zero.
export const PLAYER_CLASSES = {
  warden: {
    title: 'Warden', weapon: 'Tidebrand Sword', hp: 32, move: 4, range: [1, 1],
    damage: 9, speed: 6, color: '#e8b34b', cloak: '#7a4a1e', skin: '#e8b98d',
    ability: { id: 'bulwark', name: 'Bulwark', cooldown: 3, kind: 'self',
      text: 'Raise a shield wall: you and adjacent allies gain +3 guard until next round.' },
  },
  longbow: {
    title: 'Longbow', weapon: 'Yew Longbow', hp: 22, move: 4, range: [2, 3],
    damage: 8, speed: 8, color: '#7fc46a', cloak: '#33542a', skin: '#c98d5f',
    ability: { id: 'piercing', name: 'Piercing Shot', cooldown: 3, kind: 'enemy',
      range: [2, 4], text: 'A shot at range 2-4 for +4 damage that ignores cover.' },
  },
  bellringer: {
    title: 'Bellringer', weapon: 'Hand Chime', hp: 24, move: 4, range: [1, 2],
    damage: 6, speed: 7, color: '#f4c95d', cloak: '#5c4a8a', skin: '#f0c8a0',
    ability: { id: 'chime', name: 'Resonant Chime', cooldown: 3, kind: 'tile',
      range: [0, 3], text: 'Ring a chime at range 3: 6 damage to every husk in the 3x3 around it.' },
  },
  tidecaller: {
    title: 'Tidecaller', weapon: 'Coral Staff', hp: 23, move: 4, range: [1, 2],
    damage: 6, speed: 7, color: '#4fc3c9', cloak: '#175263', skin: '#a9714b',
    ability: { id: 'surge', name: 'Healing Surge', cooldown: 3, kind: 'ally',
      range: [0, 3], text: 'Heal an ally 10 HP at range 3; the surge shoves husks beside them back a tile.' },
  },
  runner: {
    title: 'Runner', weapon: 'Glass Dagger', hp: 24, move: 6, range: [1, 1],
    damage: 7, speed: 10, color: '#e06a8a', cloak: '#6e2438', skin: '#e8b98d',
    ability: { id: 'dash', name: 'Tide Dash', cooldown: 2, kind: 'self',
      text: 'Slip through the flood: move again up to 4 tiles this turn.' },
  },
};

export const ENEMY_CLASSES = {
  husk: {
    title: 'Drowned Husk', weapon: 'Barnacled Claws', hp: 17, move: 4, range: [1, 1],
    damage: 7, speed: 5, color: '#8fb8ad', cloak: '#274b47', skin: '#b9cdc2',
  },
  spitter: {
    title: 'Silt Spitter', weapon: 'Silt Glob', hp: 14, move: 3, range: [2, 3],
    damage: 6, speed: 6, color: '#a8c256', cloak: '#3d4a26', skin: '#cdd9a8',
  },
  brute: {
    title: 'Bell Brute', weapon: 'Anchor Chain', hp: 34, move: 3, range: [1, 1],
    damage: 10, speed: 3, color: '#6f8f9e', cloak: '#24333d', skin: '#9fb4ba',
  },
};

export const DIFFICULTIES = {
  story:    { label: 'Story',    enemyHp: 0.8,  enemyDamage: 0.75, enemyHit: -8,
              blurb: 'A gentler flood. Learn the ropes.' },
  standard: { label: 'Standard', enemyHp: 1.0,  enemyDamage: 1.0,  enemyHit: 0,
              blurb: 'The siege as the bell-wardens remember it.' },
  hard:     { label: 'Hard',     enemyHp: 1.25, enemyDamage: 1.2,  enemyHit: 8,
              blurb: 'The husks are hungry and the water is rising.' },
};

// Deterministic RNG (mulberry32) so a seed always replays the same battle —
// screenshots and bug reports stay reproducible.
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function tileCenter(x, y) {
  return {
    px: BOARD.x + x * BOARD.tile + BOARD.tile / 2,
    py: BOARD.y + y * BOARD.tile + BOARD.tile / 2,
  };
}
