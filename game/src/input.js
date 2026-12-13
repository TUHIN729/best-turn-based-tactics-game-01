// Input: translates mouse and keyboard into game intents. The canvas is
// scaled by CSS to fit the window, so every pointer event is mapped back
// into the fixed 1280x800 logical space the renderer draws in.

import { BOARD, VIEW } from './config.js';

function toLogical(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
    y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
  };
}

export function tileAtPoint(point) {
  const x = Math.floor((point.x - BOARD.x) / BOARD.tile);
  const y = Math.floor((point.y - BOARD.y) / BOARD.tile);
  if (x < 0 || y < 0 || x >= BOARD.cols || y >= BOARD.rows) return null;
  return { x, y };
}

/**
 * Wire pointer + keyboard to the handlers main.js supplies:
 * onHover(point, tile), onClick(point, tile), onKey(key).
 */
export function attachInput(canvas, handlers) {
  canvas.addEventListener('pointermove', (event) => {
    const point = toLogical(canvas, event);
    handlers.onHover(point, tileAtPoint(point));
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = toLogical(canvas, event);
    handlers.onClick(point, tileAtPoint(point));
  });
  canvas.addEventListener('pointerleave', () => handlers.onHover(null, null));
  window.addEventListener('keydown', (event) => {
    const key = event.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', ' '].includes(key)) {
      event.preventDefault();
    }
    handlers.onKey(key);
  });
}

/** Topmost registered button containing the point, or null. */
export function buttonAt(state, point) {
  for (let i = state.buttons.length - 1; i >= 0; i -= 1) {
    const b = state.buttons[i];
    if (point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h) {
      return b.id;
    }
  }
  return null;
}
