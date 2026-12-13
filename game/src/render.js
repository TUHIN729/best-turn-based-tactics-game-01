// Rendering: the whole scene is drawn in code on one canvas — flooded chapel
// tiles, vector wardens and husks, range overlays, the initiative sidebar,
// forecast panel, banners and end screens. No images, no fonts, no network.

import { BOARD, PALETTE, SIDEBAR, TERRAIN, VIEW, tileCenter } from './config.js';
import { terrainAt } from './board.js';
import { initiativeOrder } from './units.js';

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = '"Segoe UI", system-ui, -apple-system, sans-serif';

function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill = 'rgba(10, 34, 40, 0.92)') {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(217, 164, 65, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function text(ctx, str, x, y, { font = `14px ${SANS}`, color = PALETTE.bone, align = 'left', baseline = 'alphabetic' } = {}) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(str, x, y);
}

/** Draw a button and register its hitbox on state.buttons for input.js. */
export function drawButton(state, ctx, id, x, y, w, h, label, opts = {}) {
  const { enabled = true, primary = false, danger = false, fontSize = 15 } = opts;
  const hovered = enabled && state.hoverPoint
    && state.hoverPoint.x >= x && state.hoverPoint.x <= x + w
    && state.hoverPoint.y >= y && state.hoverPoint.y <= y + h;
  ctx.save();
  roundRect(ctx, x, y, w, h, 9);
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  if (!enabled) { grad.addColorStop(0, '#2c3a3e'); grad.addColorStop(1, '#1d292d'); }
  else if (primary) { grad.addColorStop(0, hovered ? '#f7d47c' : '#eec25e'); grad.addColorStop(1, '#c08a2d'); }
  else if (danger) { grad.addColorStop(0, hovered ? '#a04a3a' : '#7e3a2e'); grad.addColorStop(1, '#5c2a20'); }
  else { grad.addColorStop(0, hovered ? '#1f4d55' : '#173d44'); grad.addColorStop(1, '#0f2c32'); }
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = primary ? '#ffe9a8' : 'rgba(217,164,65,0.6)';
  ctx.lineWidth = hovered ? 2 : 1.2;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, {
    font: `bold ${fontSize}px ${SANS}`,
    color: !enabled ? '#7d8b8e' : primary ? '#2a1c05' : PALETTE.bone,
    align: 'center', baseline: 'middle',
  });
  ctx.restore();
  if (enabled) state.buttons.push({ id, x, y, w, h });
}

// ---------------------------------------------------------------- terrain --

function drawTile(ctx, x, y, time) {
  const px = BOARD.x + x * BOARD.tile;
  const py = BOARD.y + y * BOARD.tile;
  const t = BOARD.tile;
  const terrain = terrainAt(x, y);
  const vary = hash2(x, y);
  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, t, t);
  ctx.clip();

  if (terrain.id === 'water') {
    const grad = ctx.createLinearGradient(px, py, px, py + t);
    grad.addColorStop(0, '#17616e');
    grad.addColorStop(1, '#0d4353');
    ctx.fillStyle = grad;
    ctx.fillRect(px, py, t, t);
    ctx.strokeStyle = 'rgba(160, 230, 235, 0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const wy = py + 14 + i * 18 + Math.sin(time / 700 + x + i * 2) * 2;
      ctx.beginPath();
      for (let wx = 0; wx <= t; wx += 8) {
        const yy = wy + Math.sin((wx + time / 6 + y * 30) / 9) * 2.4;
        if (wx === 0) ctx.moveTo(px + wx, yy); else ctx.lineTo(px + wx, yy);
      }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.fillRect(px + 6 + vary * 30, py + 8 + vary * 20, 16, 3);
  } else if (terrain.id === 'reeds') {
    ctx.fillStyle = vary > 0.5 ? '#2c5a44' : '#28523e';
    ctx.fillRect(px, py, t, t);
    ctx.fillStyle = 'rgba(20, 70, 80, 0.55)';
    ctx.fillRect(px, py + t - 16, t, 16);
    for (let i = 0; i < 9; i += 1) {
      const bx = px + 6 + hash2(x * 9 + i, y) * (t - 12);
      const height = 30 + hash2(x, y * 9 + i) * 24;
      const sway = Math.sin(time / 900 + i + x) * 3;
      ctx.strokeStyle = i % 3 === 0 ? '#8fbf6a' : '#4e8a52';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(bx, py + t - 4);
      ctx.quadraticCurveTo(bx + sway, py + t - height * 0.6, bx + sway * 1.6, py + t - height);
      ctx.stroke();
      if (i % 3 === 0) {
        ctx.fillStyle = '#a97c3f';
        ctx.beginPath();
        ctx.ellipse(bx + sway * 1.6, py + t - height, 3.4, 7, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (terrain.id === 'pew') {
    ctx.fillStyle = '#4a4238';
    ctx.fillRect(px, py, t, t);
    ctx.save();
    ctx.translate(px + t / 2, py + t / 2);
    ctx.rotate((vary - 0.5) * 0.22);
    for (let i = -1; i <= 1; i += 1) {
      ctx.fillStyle = i === 0 ? '#7a5a36' : '#684c2d';
      ctx.fillRect(-t / 2 + 3, i * 17 - 7, t - 6, 13);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(-t / 2 + 3, i * 17 + 3, t - 6, 3);
    }
    ctx.fillStyle = '#543e24';
    ctx.fillRect(-t / 2 + 5, -t / 2 + 5, 9, t - 10);
    ctx.fillRect(t / 2 - 14, -t / 2 + 5, 9, t - 10);
    ctx.restore();
    ctx.strokeStyle = 'rgba(20,14,8,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + 8, py + 10 + vary * 20);
    ctx.lineTo(px + t - 12, py + 30 + vary * 22);
    ctx.stroke();
  } else if (terrain.id === 'dais' || terrain.id === 'bell') {
    const grad = ctx.createLinearGradient(px, py, px + t, py + t);
    grad.addColorStop(0, terrain.id === 'bell' ? '#8a6a34' : '#6e6250');
    grad.addColorStop(1, terrain.id === 'bell' ? '#6b4f22' : '#554a3c');
    ctx.fillStyle = grad;
    ctx.fillRect(px, py, t, t);
    ctx.strokeStyle = 'rgba(244, 201, 93, 0.75)';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 4.5, py + 4.5, t - 9, t - 9);
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.strokeRect(px + 10.5, py + 10.5, t - 21, t - 21);
    if (terrain.id === 'bell') drawBell(ctx, px + t / 2, py + t / 2 - 2, 1, time);
  } else {
    // Chapel stone with per-tile variation and hairline cracks.
    const light = 0.92 + vary * 0.16;
    ctx.fillStyle = `rgb(${Math.round(84 * light)}, ${Math.round(96 * light)}, ${Math.round(92 * light)})`;
    ctx.fillRect(px, py, t, t);
    ctx.fillStyle = (x + y) % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(px, py, t, t);
    if (vary > 0.62) {
      ctx.strokeStyle = 'rgba(30,40,38,0.5)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(px + 8 + vary * 20, py + 6);
      ctx.lineTo(px + 20 + vary * 14, py + 26);
      ctx.lineTo(px + 14 + vary * 18, py + 48);
      ctx.stroke();
    }
    if (vary < 0.3) {
      ctx.fillStyle = 'rgba(70, 120, 90, 0.35)';
      ctx.beginPath();
      ctx.ellipse(px + 12 + vary * 40, py + t - 10, 12, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(6, 20, 24, 0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, t - 1, t - 1);
}

/** The great bronze bell, drawn over its objective tile with a slow sway. */
export function drawBell(ctx, cx, cy, scale, time) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  const sway = Math.sin(time / 1400) * 0.05;
  ctx.rotate(sway);
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 34);
  glow.addColorStop(0, 'rgba(244, 201, 93, 0.5)');
  glow.addColorStop(1, 'rgba(244, 201, 93, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3d2c12';
  ctx.fillRect(-20, -30, 40, 7); // beam
  ctx.strokeStyle = '#2c1f0c';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, -23); ctx.lineTo(0, -16); ctx.stroke();
  const body = ctx.createLinearGradient(-16, 0, 16, 0);
  body.addColorStop(0, '#8a5f1d');
  body.addColorStop(0.35, '#f4c95d');
  body.addColorStop(0.65, '#c08a2d');
  body.addColorStop(1, '#7a521a');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-6, -16);
  ctx.quadraticCurveTo(-15, -6, -16, 8);
  ctx.lineTo(-20, 18);
  ctx.lineTo(20, 18);
  ctx.lineTo(16, 8);
  ctx.quadraticCurveTo(15, -6, 6, -16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 40, 8, 0.8)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-17, 10); ctx.lineTo(17, 10); ctx.stroke();
  ctx.fillStyle = '#5c3f12';
  ctx.beginPath(); ctx.arc(0, 22, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ----------------------------------------------------------------- units ---

/**
 * A vector figure for a unit: cloaked body, hooded head, class weapon.
 * Wardens stand tall in brass-trimmed colours; husks hunch, dripping teal.
 */
export function drawFigure(ctx, unit, cx, cy, scale, time, opts = {}) {
  const { sheet } = unit;
  const enemy = unit.side === 'enemy';
  const brute = unit.classId === 'brute';
  const bob = Math.sin(time / 620 + unit.bobPhase) * 1.6;
  ctx.save();
  ctx.translate(cx, cy + bob * scale);
  ctx.scale(scale * (brute ? 1.28 : 1), scale * (brute ? 1.28 : 1));
  if (opts.dim) ctx.globalAlpha = 0.45;
  if (unit.fade < 1) ctx.globalAlpha *= unit.fade;

  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 24, 17, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const hunch = enemy ? 4 : 0;
  // Cloak / body.
  const cloakGrad = ctx.createLinearGradient(0, -14, 0, 24);
  cloakGrad.addColorStop(0, sheet.color);
  cloakGrad.addColorStop(1, sheet.cloak);
  ctx.fillStyle = cloakGrad;
  ctx.beginPath();
  ctx.moveTo(-7, -12 + hunch);
  ctx.quadraticCurveTo(-16, 6, -14, 23);
  ctx.quadraticCurveTo(0, 27, 14, 23);
  ctx.quadraticCurveTo(16, 6, 7, -12 + hunch);
  ctx.quadraticCurveTo(0, -17 + hunch, -7, -12 + hunch);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = enemy ? 'rgba(10,30,28,0.8)' : 'rgba(40,26,6,0.75)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Belt / trim.
  ctx.strokeStyle = enemy ? 'rgba(140,200,180,0.5)' : PALETTE.brassBright;
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-10, 8 + hunch * 0.4); ctx.lineTo(10, 8 + hunch * 0.4); ctx.stroke();

  // Head with hood.
  ctx.fillStyle = sheet.cloak;
  ctx.beginPath();
  ctx.arc(0, -17 + hunch, 10.5, Math.PI * 0.95, Math.PI * 2.05);
  ctx.quadraticCurveTo(9, -8 + hunch, 5, -6 + hunch);
  ctx.lineTo(-5, -6 + hunch);
  ctx.quadraticCurveTo(-9, -8 + hunch, -10.5, -17 + hunch);
  ctx.fill();
  ctx.fillStyle = sheet.skin;
  ctx.beginPath();
  ctx.arc(0, -15 + hunch, 7.4, 0, Math.PI * 2);
  ctx.fill();
  // Eyes: wardens determined, husks glowing drowned-green.
  ctx.fillStyle = enemy ? '#9fe870' : '#1c2a2e';
  if (enemy) { ctx.shadowColor = '#9fe870'; ctx.shadowBlur = 6; }
  ctx.beginPath(); ctx.arc(-2.8, -15 + hunch, enemy ? 1.7 : 1.25, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(2.8, -15 + hunch, enemy ? 1.7 : 1.25, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  if (enemy) { // dripping weed hair
    ctx.strokeStyle = 'rgba(90,160,110,0.85)';
    ctx.lineWidth = 2;
    for (const dx of [-7, -3, 3, 7]) {
      ctx.beginPath();
      ctx.moveTo(dx, -21 + hunch);
      ctx.quadraticCurveTo(dx + 2, -12 + hunch, dx, -4 + hunch);
      ctx.stroke();
    }
  }

  drawWeapon(ctx, unit, hunch);

  if (unit.flash > 0) {
    ctx.globalAlpha = Math.min(0.75, unit.flash);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, 2, 17, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawWeapon(ctx, unit, hunch) {
  ctx.save();
  ctx.lineCap = 'round';
  switch (unit.classId) {
    case 'warden': { // sword + kite shield
      ctx.strokeStyle = '#dfe9ee'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(13, 2); ctx.lineTo(24, -18); ctx.stroke();
      ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(9, -2); ctx.lineTo(16, 4); ctx.stroke();
      ctx.fillStyle = '#8a5f1d';
      ctx.beginPath();
      ctx.moveTo(-20, -6); ctx.lineTo(-9, -6); ctx.lineTo(-9, 8);
      ctx.quadraticCurveTo(-14.5, 18, -20, 8);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = PALETTE.brassBright; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = PALETTE.brassBright;
      ctx.beginPath(); ctx.arc(-14.5, 2, 3, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'longbow': { // yew bow + nocked arrow
      ctx.strokeStyle = '#8a5a2e'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.arc(8, -2, 19, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = 'rgba(240,240,220,0.85)'; ctx.lineWidth = 1.2;
      const topX = 8 + 19 * Math.cos(-1.25); const topY = -2 + 19 * Math.sin(-1.25);
      const botX = 8 + 19 * Math.cos(1.25); const botY = -2 + 19 * Math.sin(1.25);
      ctx.beginPath(); ctx.moveTo(topX, topY); ctx.lineTo(botX, botY); ctx.stroke();
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(2, -2); ctx.lineTo(26, -2); ctx.stroke();
      ctx.fillStyle = '#dfe9ee';
      ctx.beginPath(); ctx.moveTo(26, -5); ctx.lineTo(31, -2); ctx.lineTo(26, 1); ctx.closePath(); ctx.fill();
      break;
    }
    case 'bellringer': { // hand chime held high
      ctx.strokeStyle = '#5c3f12'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(10, -2); ctx.lineTo(17, -14); ctx.stroke();
      const grad = ctx.createLinearGradient(10, 0, 26, 0);
      grad.addColorStop(0, '#c08a2d'); grad.addColorStop(0.5, '#ffe9a8'); grad.addColorStop(1, '#a97c3f');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(13, -14); ctx.quadraticCurveTo(11, -4, 9, 0); ctx.lineTo(27, 0);
      ctx.quadraticCurveTo(25, -4, 23, -14); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(60,40,8,0.8)'; ctx.lineWidth = 1.3; ctx.stroke();
      ctx.fillStyle = '#5c3f12';
      ctx.beginPath(); ctx.arc(18, 3, 2.6, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'tidecaller': { // coral staff with glowing orb
      ctx.strokeStyle = '#7a4a3a'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(14, 22); ctx.lineTo(18, -18); ctx.stroke();
      const orb = ctx.createRadialGradient(18, -21, 1, 18, -21, 8);
      orb.addColorStop(0, '#d8fbff'); orb.addColorStop(0.5, '#4fc3c9'); orb.addColorStop(1, 'rgba(79,195,201,0.15)');
      ctx.fillStyle = orb;
      ctx.beginPath(); ctx.arc(18, -21, 8, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'runner': { // glass dagger + streaming scarf
      ctx.strokeStyle = '#e06a8a'; ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-4, -10);
      ctx.quadraticCurveTo(-18, -14, -24, -6);
      ctx.stroke();
      ctx.fillStyle = 'rgba(190, 240, 245, 0.92)';
      ctx.beginPath();
      ctx.moveTo(12, 0); ctx.lineTo(26, -10); ctx.lineTo(15, 5); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#5c2438'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(9, 3); ctx.lineTo(13, -1); ctx.stroke();
      break;
    }
    case 'husk': { // barnacled claws
      ctx.strokeStyle = '#cfe0d4'; ctx.lineWidth = 2.6;
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i += 1) {
          ctx.beginPath();
          ctx.moveTo(side * 13, 4 + hunch);
          ctx.quadraticCurveTo(side * (19 + i * 2), 8 + i * 3, side * (17 + i * 3), 14 + i * 3);
          ctx.stroke();
        }
      }
      ctx.fillStyle = 'rgba(220,230,220,0.8)';
      for (const [bx, by] of [[-8, 12], [6, 16], [0, 20]]) {
        ctx.beginPath(); ctx.arc(bx, by, 2.4, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'spitter': { // swollen silt sac
      const sac = ctx.createRadialGradient(-13, 6, 2, -13, 6, 11);
      sac.addColorStop(0, '#d8e8a0'); sac.addColorStop(1, '#7a9440');
      ctx.fillStyle = sac;
      ctx.beginPath(); ctx.arc(-13, 6 + hunch, 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(50,70,26,0.8)'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = 'rgba(120,160,60,0.9)';
      ctx.beginPath(); ctx.arc(0, -8 + hunch, 3.4, 0, Math.PI * 2); ctx.fill(); // dripping maw
      break;
    }
    case 'brute': { // anchor chain over the shoulder
      ctx.strokeStyle = '#9fb4ba'; ctx.lineWidth = 3.4;
      ctx.setLineDash([5, 3.4]);
      ctx.beginPath();
      ctx.moveTo(-14, -8 + hunch);
      ctx.quadraticCurveTo(4, 2, 16, 14);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#6f8f9e'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(18, 12); ctx.lineTo(18, 24); ctx.stroke();
      ctx.beginPath(); ctx.arc(18, 20, 7, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      break;
    }
    default: break;
  }
  ctx.restore();
}

function drawUnitOnBoard(ctx, state, unit, time) {
  const { px, py } = tileCenter(unit.x, unit.y);
  const cx = px + unit.offsetX;
  const cy = py + unit.offsetY;
  const acted = unit.side === 'player' && state.phase === 'player' && unit.acted;
  const selected = state.selectedId === unit.id;
  const activeEnemy = state.activeEnemyId === unit.id;

  if (selected || activeEnemy) {
    const pulse = 1 + Math.sin(time / 240) * 0.07;
    ctx.save();
    ctx.strokeStyle = selected ? PALETTE.brassBright : PALETTE.danger;
    ctx.lineWidth = 3.4;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 22, 27 * pulse, 10 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (unit.side === 'player' && state.phase === 'player' && !unit.acted && state.screen === 'play') {
    // Ready wardens get a soft brass footing so the eye finds them fast.
    ctx.save();
    ctx.strokeStyle = 'rgba(244, 201, 93, 0.55)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 22, 24, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawFigure(ctx, unit, cx, cy - 2, 1.12, time, { dim: acted });

  // Name plate + HP bar.
  const barW = 52;
  const barX = cx - barW / 2;
  const barY = cy - 46;
  ctx.save();
  if (unit.fade < 1) ctx.globalAlpha = unit.fade;
  roundRect(ctx, barX - 3, barY - 15, barW + 6, 26, 6);
  ctx.fillStyle = 'rgba(6, 20, 24, 0.78)';
  ctx.fill();
  text(ctx, unit.name, cx, barY - 4, {
    font: `bold 11px ${SANS}`, align: 'center',
    color: unit.side === 'player' ? '#ffe9a8' : '#bfe3d2',
  });
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(barX, barY, barW, 6);
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? PALETTE.good : frac > 0.25 ? PALETTE.brassBright : PALETTE.danger;
  ctx.fillRect(barX, barY, barW * frac, 6);
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 1;
  ctx.strokeRect(barX + 0.5, barY + 0.5, barW - 1, 5);
  text(ctx, `${unit.hp}`, cx, barY + 5.5, {
    font: `bold 8.5px ${SANS}`, align: 'center', color: '#0b1e22',
  });
  if (acted) {
    text(ctx, '✓', cx + 26, cy + 26, { font: `bold 17px ${SANS}`, color: PALETTE.good, align: 'center' });
  }
  if (unit.side === 'player' && unit.cooldown > 0) {
    text(ctx, `✦${unit.cooldown}`, cx - 26, cy + 26, {
      font: `bold 11px ${SANS}`, color: '#cbb8ff', align: 'center',
    });
  }
  if (unit.guardBonus > 0) {
    text(ctx, '🛡', cx + 27, cy - 30, { font: '13px sans-serif', align: 'center' });
  }
  ctx.restore();
}

// ---------------------------------------------------------------- overlays --

function tileRect(x, y) {
  return { px: BOARD.x + x * BOARD.tile, py: BOARD.y + y * BOARD.tile, t: BOARD.tile };
}

function drawOverlays(ctx, state, time) {
  // Movement range: blue wash with a centre pip; cost shown on slow tiles.
  if (state.moveTiles) {
    for (const tile of state.moveTiles.values()) {
      if (tile.cost === 0) continue;
      const { px, py, t } = tileRect(tile.x, tile.y);
      ctx.fillStyle = PALETTE.moveBlue;
      ctx.fillRect(px + 2, py + 2, t - 4, t - 4);
      ctx.strokeStyle = PALETTE.moveEdge;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(px + 2.5, py + 2.5, t - 5, t - 5);
      ctx.fillStyle = 'rgba(220, 240, 255, 0.9)';
      ctx.beginPath();
      ctx.arc(px + t / 2, py + t / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Attack range: red wash (drawn over move so targets stay readable).
  for (const tile of state.attackTiles ?? []) {
    const { px, py, t } = tileRect(tile.x, tile.y);
    ctx.fillStyle = PALETTE.attackRed;
    ctx.fillRect(px + 2, py + 2, t - 4, t - 4);
    ctx.strokeStyle = PALETTE.attackEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 2.5, py + 2.5, t - 5, t - 5);
  }
  // Ability targeting wash (gold for harm, green for healing).
  for (const tile of state.abilityTiles ?? []) {
    const { px, py, t } = tileRect(tile.x, tile.y);
    ctx.fillStyle = state.abilityKind === 'ally' ? PALETTE.healGreen : PALETTE.abilityGold;
    ctx.fillRect(px + 2, py + 2, t - 4, t - 4);
    ctx.strokeStyle = state.abilityKind === 'ally' ? PALETTE.good : PALETTE.brassBright;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(px + 3.5, py + 3.5, t - 7, t - 7);
    ctx.setLineDash([]);
  }
  // Area-of-effect preview (Resonant Chime 3x3).
  for (const tile of state.aoeTiles ?? []) {
    const { px, py, t } = tileRect(tile.x, tile.y);
    ctx.fillStyle = 'rgba(255, 214, 90, 0.5)';
    ctx.fillRect(px + 1, py + 1, t - 2, t - 2);
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 2.6;
    ctx.strokeRect(px + 2.5, py + 2.5, t - 5, t - 5);
  }
  // Path preview: dotted brass trail to the hovered destination.
  if (state.pathPreview && state.pathPreview.length > 1) {
    ctx.save();
    ctx.strokeStyle = PALETTE.brassBright;
    ctx.fillStyle = PALETTE.brassBright;
    ctx.lineWidth = 3.4;
    ctx.setLineDash([2, 9]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    state.pathPreview.forEach((tile, i) => {
      const { px, py } = tileCenter(tile.x, tile.y);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    const end = state.pathPreview[state.pathPreview.length - 1];
    const { px, py } = tileCenter(end.x, end.y);
    ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Keyboard cursor / mouse hover frame.
  const focus = state.hoverTile ?? state.cursor;
  if (focus && state.screen === 'play') {
    const { px, py, t } = tileRect(focus.x, focus.y);
    ctx.strokeStyle = `rgba(255, 240, 200, ${0.75 + Math.sin(time / 200) * 0.25})`;
    ctx.lineWidth = 3;
    ctx.strokeRect(px + 2.5, py + 2.5, t - 5, t - 5);
  }
}

function drawEffects(ctx, state, time) {
  for (const fx of state.effects) {
    const age = (time - fx.born) / fx.life;
    if (age < 0 || age > 1) continue;
    if (fx.kind === 'float') {
      const rise = age * 46;
      ctx.save();
      ctx.globalAlpha = 1 - age * age;
      text(ctx, fx.label, fx.px, fx.py - rise, {
        font: `bold ${fx.size ?? 24}px ${SANS}`, color: fx.color, align: 'center',
      });
      ctx.restore();
    } else if (fx.kind === 'ring') {
      ctx.save();
      ctx.globalAlpha = (1 - age) * 0.9;
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 4 * (1 - age) + 1;
      ctx.beginPath();
      ctx.arc(fx.px, fx.py, 12 + age * (fx.radius ?? 90), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (fx.kind === 'spark') {
      ctx.save();
      ctx.globalAlpha = 1 - age;
      ctx.fillStyle = fx.color;
      for (const p of fx.particles) {
        const px = fx.px + p.vx * age * 60;
        const py = fx.py + p.vy * age * 60 + age * age * 40;
        ctx.beginPath();
        ctx.arc(px, py, p.r * (1 - age * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (fx.kind === 'projectile') {
      const px = fx.fromX + (fx.toX - fx.fromX) * age;
      const py = fx.fromY + (fx.toY - fx.fromY) * age - Math.sin(age * Math.PI) * 34;
      ctx.save();
      ctx.fillStyle = fx.color;
      ctx.shadowColor = fx.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(px, py, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

// ------------------------------------------------------------------ header --

function drawHeader(ctx, state) {
  const husksLeft = state.units.filter((u) => u.alive && u.side === 'enemy').length;
  const wardensLeft = state.units.filter((u) => u.alive && u.side === 'player').length;
  text(ctx, '🔔 BELLWETHER TACTICS', 28, 44, { font: `bold 30px ${SERIF}`, color: PALETTE.brassBright });
  text(ctx, 'Siege of the Drowned Bell', 30, 70, { font: `italic 16px ${SERIF}`, color: '#b9d4d2' });

  panel(ctx, 470, 16, 430, 78);
  const phaseLabel = state.screen !== 'play' ? 'The flooded chapel'
    : state.phase === 'player' ? '⚔  WARDEN PHASE' : '🌊  HUSK PHASE';
  text(ctx, phaseLabel, 685, 46, {
    font: `bold 21px ${SANS}`, align: 'center',
    color: state.phase === 'player' ? PALETTE.brassBright : '#8fd8c9',
  });
  text(ctx, `Round ${state.round}   ·   Wardens ${wardensLeft}/5   ·   Husks ${husksLeft}/7`, 685, 72, {
    font: `bold 15px ${SANS}`, align: 'center', color: PALETTE.bone,
  });

  panel(ctx, 920, 16, 332, 78);
  text(ctx, 'OBJECTIVE', 938, 40, { font: `bold 12px ${SANS}`, color: PALETTE.brass });
  text(ctx, 'Defeat every husk — or stand on the', 938, 60, { font: `14.5px ${SANS}` });
  text(ctx, 'bell tile (top) and Ring the Bell.', 938, 80, { font: `14.5px ${SANS}` });
}

// ----------------------------------------------------------------- sidebar --

function drawTurnOrder(ctx, state, time) {
  const x = SIDEBAR.x;
  const y = BOARD.y;
  const w = SIDEBAR.width;
  panel(ctx, x, y, w, 306);
  text(ctx, 'TURN ORDER', x + 16, y + 26, { font: `bold 14px ${SANS}`, color: PALETTE.brass });
  text(ctx, 'initiative · fastest first', x + w - 16, y + 26, {
    font: `12px ${SANS}`, color: '#9db8b4', align: 'right',
  });
  const order = initiativeOrder(state.units);
  order.forEach((unit, i) => {
    const rowY = y + 34 + i * 22.2;
    const isSelected = state.selectedId === unit.id;
    const isActive = state.activeEnemyId === unit.id;
    if (isSelected || isActive) {
      roundRect(ctx, x + 8, rowY - 1, w - 16, 22, 6);
      ctx.fillStyle = isSelected ? 'rgba(217,164,65,0.28)' : 'rgba(255,107,87,0.25)';
      ctx.fill();
    }
    ctx.fillStyle = unit.side === 'player' ? PALETTE.brass : '#5fae9c';
    ctx.fillRect(x + 12, rowY + 2, 4, 16);
    // Mini portrait: coloured medallion with the figure inside.
    ctx.save();
    ctx.beginPath();
    ctx.arc(x + 34, rowY + 10, 10, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = unit.sheet.cloak;
    ctx.fillRect(x + 22, rowY - 2, 24, 24);
    drawFigure(ctx, unit, x + 34, rowY + 13, 0.42, time, {});
    ctx.restore();
    ctx.strokeStyle = unit.sheet.color;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x + 34, rowY + 10, 10, 0, Math.PI * 2); ctx.stroke();

    const dim = unit.side === 'player' && state.phase === 'player' && unit.acted;
    text(ctx, unit.name, x + 52, rowY + 15, {
      font: `bold 13.5px ${SANS}`, color: dim ? '#7d8b8e' : PALETTE.bone,
    });
    text(ctx, unit.sheet.title, x + 150, rowY + 15, {
      font: `12px ${SANS}`, color: dim ? '#66757a' : '#a9c4c0',
    });
    // HP bar + numbers.
    const barX = x + 258;
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(barX, rowY + 6, 92, 8);
    const frac = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = frac > 0.5 ? PALETTE.good : frac > 0.25 ? PALETTE.brassBright : PALETTE.danger;
    ctx.fillRect(barX, rowY + 6, 92 * frac, 8);
    text(ctx, `${unit.hp}/${unit.maxHp}`, x + w - 14, rowY + 15, {
      font: `bold 12px ${SANS}`, align: 'right', color: dim ? '#7d8b8e' : PALETTE.bone,
    });
    if (dim) text(ctx, '✓', x + 238, rowY + 15, { font: `bold 13px ${SANS}`, color: PALETTE.good });
    if (unit.side === 'player' && unit.cooldown > 0) {
      text(ctx, `✦${unit.cooldown}`, x + 222, rowY + 15, { font: `bold 11px ${SANS}`, color: '#cbb8ff' });
    }
  });
}

function statLine(ctx, x, y, label, value) {
  text(ctx, label, x, y, { font: `12.5px ${SANS}`, color: '#9db8b4' });
  text(ctx, value, x + 128, y, { font: `bold 13.5px ${SANS}`, color: PALETTE.bone });
}

function drawInfoPanel(ctx, state, time) {
  const x = SIDEBAR.x;
  const y = BOARD.y + 318;
  const w = SIDEBAR.width;
  panel(ctx, x, y, w, 184);
  const unit = state.units.find((u) => u.id === (state.hoverUnitId ?? state.selectedId))
    ?? state.units.find((u) => u.id === state.selectedId);
  const focusTile = state.hoverTile ?? state.cursor;
  if (unit) {
    ctx.save();
    ctx.beginPath(); ctx.arc(x + 44, y + 46, 30, 0, Math.PI * 2); ctx.clip();
    const grad = ctx.createLinearGradient(x, y, x, y + 90);
    grad.addColorStop(0, '#1d4d55'); grad.addColorStop(1, '#0b2a30');
    ctx.fillStyle = grad;
    ctx.fillRect(x + 10, y + 12, 70, 70);
    drawFigure(ctx, unit, x + 44, y + 54, 1.05, time, {});
    ctx.restore();
    ctx.strokeStyle = unit.sheet.color;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(x + 44, y + 46, 30, 0, Math.PI * 2); ctx.stroke();

    text(ctx, unit.name, x + 88, y + 34, { font: `bold 21px ${SERIF}`, color: PALETTE.bone });
    text(ctx, `${unit.sheet.title} · ${unit.sheet.weapon}`, x + 88, y + 56, {
      font: `13px ${SANS}`, color: unit.sheet.color,
    });
    const status = !unit.alive ? 'Fallen'
      : unit.side === 'enemy' ? 'Drowned husk — hostile'
        : unit.acted && state.phase === 'player' ? 'Done for this round ✓'
          : unit.moved ? 'Moved — may still act' : 'Ready';
    text(ctx, status, x + 88, y + 76, { font: `italic 13px ${SANS}`, color: '#b9d4d2' });

    statLine(ctx, x + 18, y + 104, 'Health', `${unit.hp} / ${unit.maxHp}`);
    statLine(ctx, x + 18, y + 124, 'Move', `${unit.sheet.move} tiles`);
    statLine(ctx, x + 228, y + 104, 'Damage', `${unit.sheet.damage}`);
    const [rMin, rMax] = unit.sheet.range;
    statLine(ctx, x + 228, y + 124, 'Range', rMin === rMax ? `${rMin}` : `${rMin}–${rMax}`);
    if (unit.side === 'player') {
      const ability = unit.sheet.ability;
      const ready = unit.cooldown === 0;
      text(ctx, `✦ ${ability.name}${ready ? ' — ready' : ` — ${unit.cooldown} round${unit.cooldown > 1 ? 's' : ''} to recharge`}`,
        x + 18, y + 146, { font: `bold 13.5px ${SANS}`, color: ready ? PALETTE.brassBright : '#8d9a9e' });
      wrapText(ctx, ability.text, x + 18, y + 163, w - 36, 15, `12.5px ${SANS}`, '#c4d8d4');
    } else {
      wrapText(ctx, enemyFlavour(unit.classId), x + 18, y + 148, w - 36, 16, `italic 12.5px ${SANS}`, '#a9c4c0');
    }
  } else if (focusTile) {
    const terrain = terrainAt(focusTile.x, focusTile.y);
    text(ctx, terrain.name, x + 18, y + 36, { font: `bold 20px ${SERIF}` });
    wrapText(ctx, terrain.blurb, x + 18, y + 62, w - 36, 18, `14px ${SANS}`, '#c4d8d4');
    text(ctx, 'Select a warden to move and strike.', x + 18, y + 120, {
      font: `italic 13.5px ${SANS}`, color: '#9db8b4',
    });
  }
  // Terrain under the cursor, always visible in the corner of the panel.
  if (focusTile && unit) {
    const terrain = terrainAt(focusTile.x, focusTile.y);
    text(ctx, `▦ ${terrain.name}`, x + w - 16, y + 24, {
      font: `bold 12px ${SANS}`, color: '#9db8b4', align: 'right',
    });
  }
}

function enemyFlavour(classId) {
  if (classId === 'brute') return 'It dragged the chapel anchor down with it. Slow, vast, and very hard to move.';
  if (classId === 'spitter') return 'It coughs up the riverbed itself. Keep it at arm’s length — or closer than its aim.';
  return 'A parishioner the flood kept. It remembers the hymns, but not the words.';
}

export function wrapText(ctx, str, x, y, maxWidth, lineHeight, font, color) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const words = str.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, cy);
  return cy;
}

function drawLegend(ctx, state) {
  const x = SIDEBAR.x;
  const y = BOARD.y + 514;
  const w = SIDEBAR.width;
  panel(ctx, x, y, w, 60);
  const entries = [
    ['#5a605c', 'Stone'], ['#17616e', 'Water ·2 move'], ['#2c5a44', 'Reeds ·cover'],
    ['#7a5a36', 'Pew ·blocked'], ['#6e6250', 'Dais ·+dmg'], ['#c08a2d', 'Bell ·goal'],
  ];
  entries.forEach(([color, label], i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const ex = x + 16 + col * 140;
    const ey = y + 14 + row * 26;
    ctx.fillStyle = color;
    roundRect(ctx, ex, ey, 18, 18, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(217,164,65,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    text(ctx, label, ex + 24, ey + 14, { font: `12.5px ${SANS}`, color: PALETTE.bone });
  });
}

function drawActionBar(ctx, state) {
  const x = SIDEBAR.x;
  const y = BOARD.y + 582;
  const w = SIDEBAR.width;
  const selected = state.units.find((u) => u.id === state.selectedId);
  const playerTurn = state.screen === 'play' && state.phase === 'player' && !state.busy;
  const canAct = playerTurn && selected && selected.side === 'player' && !selected.acted;
  const ability = selected?.sheet.ability;
  const abilityReady = canAct && ability && selected.cooldown === 0;
  const onBell = canAct && terrainAt(selected.x, selected.y).id === 'bell';

  if (onBell) {
    drawButton(state, ctx, 'ring', x, y, w, 40, '🔔  RING THE BELL — WIN THE SIEGE', { primary: true, fontSize: 16 });
  } else {
    const label = ability
      ? `✦ ${ability.name}${selected.cooldown > 0 ? ` (${selected.cooldown})` : ''}`
      : '✦ Ability';
    drawButton(state, ctx, 'ability', x, y, 208, 40, label, { enabled: !!abilityReady, fontSize: 14.5 });
    drawButton(state, ctx, 'wait', x + 220, y, 100, 40, 'Wait', { enabled: !!canAct });
    drawButton(state, ctx, 'undo', x + 332, y, 100, 40, 'Undo move', {
      enabled: !!(playerTurn && state.undoSnapshot),
    });
  }
  drawButton(state, ctx, 'endTurn', x, y + 46, 208, 40, 'End Turn  (E)', {
    enabled: playerTurn, primary: playerTurn, fontSize: 16,
  });
  drawButton(state, ctx, 'help', x + 220, y + 46, 100, 40, '?  Help', {});
  drawButton(state, ctx, 'mute', x + 332, y + 46, 100, 40, state.muted ? '🔇 Muted' : '🔊 Sound', {});
}

// --------------------------------------------------------------- forecast --

function drawForecast(ctx, state, time) {
  const fc = state.forecast;
  if (!fc) return;
  const { attacker, defender, forecast, kind } = fc;
  const w = 430;
  const h = kind === 'heal' ? 148 : 196;
  const x = BOARD.x + 14;
  const y = BOARD.y + BOARD.rows * BOARD.tile - h - 14;
  panel(ctx, x, y, w, h, 'rgba(16, 26, 30, 0.96)');
  ctx.strokeStyle = PALETTE.brassBright;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();

  drawFigure(ctx, attacker, x + 52, y + 58, 0.95, time, {});
  text(ctx, attacker.name, x + 52, y + 98, { font: `bold 14px ${SANS}`, align: 'center' });
  text(ctx, `${attacker.hp}/${attacker.maxHp} HP`, x + 52, y + 116, {
    font: `12px ${SANS}`, align: 'center', color: '#9db8b4',
  });
  text(ctx, kind === 'heal' ? '✚' : '⚔', x + w / 2, y + 66, {
    font: '30px sans-serif', align: 'center', color: PALETTE.brassBright,
  });
  drawFigure(ctx, defender, x + w - 52, y + 58, 0.95, time, {});
  text(ctx, defender.name, x + w - 52, y + 98, { font: `bold 14px ${SANS}`, align: 'center' });
  text(ctx, `${defender.hp}/${defender.maxHp} HP`, x + w - 52, y + 116, {
    font: `12px ${SANS}`, align: 'center', color: '#9db8b4',
  });

  if (kind === 'heal') {
    text(ctx, `Heals ${forecast.heal} HP`, x + w / 2, y + 104, {
      font: `bold 17px ${SANS}`, align: 'center', color: PALETTE.good,
    });
  } else {
    const lethal = forecast.kills;
    text(ctx, `${forecast.hit}% hit`, x + w / 2 - 64, y + 100, {
      font: `bold 17px ${SANS}`, align: 'center', color: PALETTE.bone,
    });
    text(ctx, `${forecast.damage} dmg${lethal ? '  ☠ LETHAL' : ''}`, x + w / 2 + 70, y + 100, {
      font: `bold 17px ${SANS}`, align: 'center', color: lethal ? PALETTE.danger : PALETTE.brassBright,
    });
    // Defender HP bar with the incoming damage chunk flashing.
    const barX = x + 110;
    const barW = w - 220;
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(barX, y + 110, barW, 10);
    const before = defender.hp / defender.maxHp;
    const after = Math.max(0, defender.hp - forecast.damage) / defender.maxHp;
    ctx.fillStyle = PALETTE.good;
    ctx.fillRect(barX, y + 110, barW * after, 10);
    ctx.fillStyle = `rgba(255, 84, 62, ${0.55 + Math.sin(time / 160) * 0.4})`;
    ctx.fillRect(barX + barW * after, y + 110, barW * (before - after), 10);
    const counterText = forecast.counter
      ? `Counter: ${forecast.counter.hit}% for ${forecast.counter.damage} dmg`
      : 'No counter-attack';
    text(ctx, counterText, x + w / 2, y + 140, {
      font: `13.5px ${SANS}`, align: 'center',
      color: forecast.counter ? '#ffb59d' : '#9db8b4',
    });
  }
  drawButton(state, ctx, 'confirm', x + 24, y + h - 52, 180, 38,
    kind === 'heal' ? '✚  Heal' : kind === 'ability' ? '✦  Unleash' : '⚔  Strike',
    { primary: true, fontSize: 16 });
  drawButton(state, ctx, 'cancel', x + w - 204, y + h - 52, 180, 38, 'Cancel  (Esc)', { fontSize: 15 });
}

// -------------------------------------------------------------------- log --

function drawLog(ctx, state) {
  const x = BOARD.x;
  const y = BOARD.y + BOARD.rows * BOARD.tile + 12;
  panel(ctx, x, y, BOARD.cols * BOARD.tile, 82);
  text(ctx, 'BATTLE LOG', x + 14, y + 20, { font: `bold 11px ${SANS}`, color: PALETTE.brass });
  const lines = state.log.slice(-3);
  lines.forEach((line, i) => {
    const alpha = 0.55 + (i / Math.max(1, lines.length - 1)) * 0.45;
    ctx.save();
    ctx.globalAlpha = lines.length === 1 ? 1 : alpha;
    text(ctx, line, x + 14, y + 40 + i * 17, { font: `13.5px ${SANS}` });
    ctx.restore();
  });
  text(ctx, 'Mouse / WASD+Enter · Tab cycle warden · E end turn · Esc cancel',
    x + BOARD.cols * BOARD.tile - 14, y + 20, {
      font: `11.5px ${SANS}`, color: '#7d9a96', align: 'right',
    });
}

// ----------------------------------------------------------------- screens --

function drawBanner(ctx, state, time) {
  if (!state.banner || time > state.banner.until) return;
  const remaining = state.banner.until - time;
  const alpha = Math.min(1, remaining / 350, (state.banner.life - remaining) / 200 + 0.2);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  const w = 560;
  const x = BOARD.x + (BOARD.cols * BOARD.tile - w) / 2;
  const y = BOARD.y + 210;
  panel(ctx, x, y, w, 104, 'rgba(8, 26, 31, 0.94)');
  text(ctx, state.banner.title, x + w / 2, y + 48, {
    font: `bold 34px ${SERIF}`, align: 'center', color: state.banner.color,
  });
  text(ctx, state.banner.sub, x + w / 2, y + 78, {
    font: `italic 15.5px ${SERIF}`, align: 'center', color: '#c4d8d4',
  });
  ctx.restore();
}

function drawTitle(ctx, state, time) {
  ctx.fillStyle = 'rgba(4, 16, 20, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 720;
  const h = 640;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  panel(ctx, x, y, w, h, 'rgba(9, 32, 38, 0.97)');
  drawBell(ctx, x + w / 2, y + 86, 1.5, time);
  text(ctx, 'BELLWETHER TACTICS', x + w / 2, y + 178, {
    font: `bold 44px ${SERIF}`, align: 'center', color: PALETTE.brassBright,
  });
  text(ctx, '— Siege of the Drowned Bell —', x + w / 2, y + 208, {
    font: `italic 19px ${SERIF}`, align: 'center', color: '#b9d4d2',
  });
  wrapText(ctx,
    'The river took the chapel, and something in the flood kept the congregation. '
    + 'Lead five bell-wardens through the drowned nave: cut down all seven husks, '
    + 'or fight your way to the great bell and ring the parish awake.',
    x + 70, y + 244, w - 140, 22, `15.5px ${SANS}`, '#d8e6e2');

  // The five wardens on parade.
  const wardens = state.units.filter((u) => u.side === 'player');
  wardens.forEach((unit, i) => {
    const cx = x + 110 + i * 126;
    drawFigure(ctx, unit, cx, y + 372, 1.25, time, {});
    text(ctx, unit.name, cx, y + 420, { font: `bold 14px ${SANS}`, align: 'center' });
    text(ctx, unit.sheet.title, cx, y + 439, {
      font: `12px ${SANS}`, align: 'center', color: unit.sheet.color,
    });
  });

  text(ctx, 'CHOOSE YOUR FLOOD', x + w / 2, y + 482, {
    font: `bold 13px ${SANS}`, align: 'center', color: PALETTE.brass,
  });
  const difficulties = [
    ['story', 'Story', 'a gentler flood'],
    ['standard', 'Standard', 'the true siege'],
    ['hard', 'Hard', 'hungry husks'],
  ];
  difficulties.forEach(([id, label, blurb], i) => {
    const bx = x + 70 + i * 200;
    const chosen = state.difficulty === id;
    drawButton(state, ctx, `difficulty:${id}`, bx, y + 496, 180, 52,
      `${chosen ? '● ' : ''}${label}`, { primary: chosen, fontSize: 17 });
    text(ctx, blurb, bx + 90, y + 566, {
      font: `italic 12px ${SANS}`, align: 'center', color: '#9db8b4',
    });
  });
  drawButton(state, ctx, 'start', x + w / 2 - 170, y + 584 - 8, 340, 48,
    '⚔  BEGIN THE SIEGE', { primary: true, fontSize: 19 });
}

function drawHelp(ctx, state) {
  ctx.fillStyle = 'rgba(4, 16, 20, 0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 780;
  const h = 660;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  panel(ctx, x, y, w, h, 'rgba(9, 32, 38, 0.98)');
  text(ctx, 'HOW TO PLAY', x + w / 2, y + 48, {
    font: `bold 30px ${SERIF}`, align: 'center', color: PALETTE.brassBright,
  });
  const lines = [
    ['Goal', 'Defeat all 7 drowned husks, or move a warden onto the bell tile (top of the chapel) and choose Ring the Bell. If every warden falls, the flood wins.'],
    ['Your phase', 'Each warden may move once and act once (attack, ability, or Wait), in any order. Blue tiles are movement (water costs 2), red tiles are targets in range. Click a husk to see the damage forecast, then Strike or Cancel.'],
    ['Terrain', 'Reeds give cover (-20% to be hit, -1 damage). The raised dais grants +1 damage, +10% hit and +1 bow range. Broken pews block movement. Shallow water slows you down.'],
    ['Abilities ✦', 'Every warden has a special that recharges over a few rounds: Bulwark shield wall, Piercing Shot, Resonant Chime (3×3 blast), Healing Surge (heal + shove), Tide Dash (move again).'],
    ['Husk phase', 'Husks hunt the wounded, gang up on your healer, and spitters keep their distance. Watch the turn-order sidebar — ✓ means a warden is done.'],
    ['Controls', 'Mouse click to select / move / target. Keyboard: WASD or arrows move the cursor, Enter selects, Tab cycles ready wardens, E ends the turn, Esc cancels, M mutes.'],
  ];
  let cy = y + 92;
  for (const [head, body] of lines) {
    text(ctx, head, x + 44, cy, { font: `bold 15.5px ${SANS}`, color: PALETTE.brassBright });
    cy = wrapText(ctx, body, x + 44, cy + 21, w - 88, 19, `14px ${SANS}`, '#d8e6e2') + 30;
  }
  drawButton(state, ctx, 'closeHelp', x + w / 2 - 110, y + h - 62, 220, 44,
    'Back to the chapel', { primary: true, fontSize: 16 });
}

function drawGameOver(ctx, state, time) {
  const won = state.result === 'victory';
  ctx.fillStyle = won ? 'rgba(20, 26, 8, 0.66)' : 'rgba(6, 12, 18, 0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 640;
  const h = 520;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  panel(ctx, x, y, w, h, 'rgba(9, 32, 38, 0.97)');
  if (won) drawBell(ctx, x + w / 2, y + 92, 1.6, time);
  text(ctx, won ? '🔔 THE BELL RINGS AGAIN' : '🌊 THE FLOOD KEEPS THE PARISH',
    x + w / 2, y + (won ? 196 : 110), {
      font: `bold 33px ${SERIF}`, align: 'center',
      color: won ? PALETTE.brassBright : '#8fd8c9',
    });
  const flavour = won
    ? (state.winBy === 'bell'
      ? 'One clear note rolls over the water, and the husks remember they were people — then let go.'
      : 'The last husk folds into the shallows. Dawn finds the chapel quiet, and almost dry.')
    : 'The wardens sink beneath the black water. Somewhere below, a bell tolls for no one.';
  wrapText(ctx, flavour, x + 70, y + (won ? 230 : 146), w - 140, 22, `italic 15.5px ${SERIF}`, '#c4d8d4');

  const stats = state.stats;
  const rows = [
    ['Rounds fought', `${state.round}`],
    ['Wardens standing', `${state.units.filter((u) => u.alive && u.side === 'player').length} / 5`],
    ['Husks laid to rest', `${7 - state.units.filter((u) => u.alive && u.side === 'enemy').length} / 7`],
    ['Damage dealt', `${stats.damageDealt}`],
    ['Damage taken', `${stats.damageTaken}`],
    ['Healing done', `${stats.healing}`],
    ['Difficulty', state.difficulty[0].toUpperCase() + state.difficulty.slice(1)],
  ];
  const top = y + (won ? 282 : 208);
  rows.forEach(([label, value], i) => {
    const ry = top + i * 24;
    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(x + 90, ry - 18, w - 180, 25);
    }
    text(ctx, label, x + 110, ry, { font: `14.5px ${SANS}`, color: '#b9d4d2' });
    text(ctx, value, x + w - 110, ry, { font: `bold 15.5px ${SANS}`, align: 'right' });
  });
  drawButton(state, ctx, 'restart', x + w / 2 - 250, y + h - 70, 240, 48,
    '↻  Play again', { primary: true, fontSize: 17 });
  drawButton(state, ctx, 'toTitle', x + w / 2 + 10, y + h - 70, 240, 48,
    'Change difficulty', { fontSize: 16 });
}

// -------------------------------------------------------------------- main --

/** Draw one full frame. Buttons register their hitboxes into state.buttons. */
export function draw(ctx, state, time) {
  state.buttons = [];
  // Backdrop: deep water gradient with drifting light.
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  bg.addColorStop(0, '#0d2f36');
  bg.addColorStop(0.55, PALETTE.deepTeal);
  bg.addColorStop(1, PALETTE.abyss);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.save();
  ctx.strokeStyle = 'rgba(120, 200, 205, 0.07)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i += 1) {
    const wy = 60 + i * 115 + Math.sin(time / 1600 + i * 1.7) * 8;
    ctx.beginPath();
    for (let wx = 0; wx <= VIEW.width; wx += 32) {
      const yy = wy + Math.sin((wx + time / 9 + i * 140) / 90) * 7;
      if (wx === 0) ctx.moveTo(wx, yy); else ctx.lineTo(wx, yy);
    }
    ctx.stroke();
  }
  ctx.restore();

  drawHeader(ctx, state);

  // Board frame + tiles, with a small screen shake on heavy hits.
  ctx.save();
  if (state.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 22;
  ctx.fillStyle = '#0a2229';
  ctx.fillRect(BOARD.x - 8, BOARD.y - 8, BOARD.cols * BOARD.tile + 16, BOARD.rows * BOARD.tile + 16);
  ctx.restore();
  ctx.strokeStyle = 'rgba(217,164,65,0.65)';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(BOARD.x - 8, BOARD.y - 8, BOARD.cols * BOARD.tile + 16, BOARD.rows * BOARD.tile + 16);
  for (let y = 0; y < BOARD.rows; y += 1) {
    for (let x = 0; x < BOARD.cols; x += 1) drawTile(ctx, x, y, time);
  }
  drawOverlays(ctx, state, time);
  const sorted = [...state.units].filter((u) => u.alive || u.fade > 0)
    .sort((a, b) => a.y - b.y);
  for (const unit of sorted) drawUnitOnBoard(ctx, state, unit, time);
  drawEffects(ctx, state, time);
  ctx.restore();

  drawLog(ctx, state);
  drawTurnOrder(ctx, state, time);
  drawInfoPanel(ctx, state, time);
  drawLegend(ctx, state);
  drawActionBar(ctx, state);
  drawForecast(ctx, state, time);
  drawBanner(ctx, state, time);

  if (state.screen === 'title') drawTitle(ctx, state, time);
  if (state.screen === 'over') drawGameOver(ctx, state, time);
  if (state.showHelp) drawHelp(ctx, state);

  // Objective reminder pinned above the bell tile, inside the board frame.
  if (state.screen === 'play') {
    const { px } = tileCenter(7, 0);
    ctx.save();
    ctx.globalAlpha = 0.9 + Math.sin(time / 500) * 0.1;
    roundRect(ctx, px - 42, BOARD.y + 3, 84, 19, 9);
    ctx.fillStyle = 'rgba(8, 26, 31, 0.88)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.brassBright;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    text(ctx, '▼ RING ME', px, BOARD.y + 17, {
      font: `bold 11.5px ${SANS}`, align: 'center', color: PALETTE.brassBright,
    });
    ctx.restore();
  }
}
