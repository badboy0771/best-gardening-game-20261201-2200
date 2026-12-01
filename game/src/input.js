// Keyboard and pointer input for the garden. Held keys move the plot cursor;
// one-shot presses (use tool, end day, buy, sell, refill, pause) are queued as bit
// flags and taken once by the loop, so a press between two frames is never lost and
// never counted twice. Pointer clicks are translated into the same actions by hit
// testing the garden grid, the shop cards, the toolbar and the well.
import { CROP_ORDER, GRID, LAYOUT, TOOLS } from './config.js';
import { plotColRow, plotIndex } from './world.js';

export const ACTION_USE = 1;
export const ACTION_END_DAY = 2;
export const ACTION_PAUSE = 4;
export const ACTION_CONFIRM = 8;
export const ACTION_BUY = 16;
export const ACTION_SELL = 32;
export const ACTION_REFILL = 64;
export const ACTION_CYCLE_SEED = 128;
export const ACTION_MUTE = 256;

const TOOL_KEYS = new Map(TOOLS.map((tool) => [tool.key, tool.id]));

function inside(x, y, rect) {
  return x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
}

/** Which plot (index 0..23) sits under logical point (x, y), or -1. */
export function plotAt(x, y) {
  const col = Math.floor((x - GRID.x) / (GRID.plotW + GRID.gapX));
  const row = Math.floor((y - GRID.y) / (GRID.plotH + GRID.gapY));
  if (col < 0 || col >= GRID.cols || row < 0 || row >= GRID.rows) return -1;
  const localX = x - (GRID.x + col * (GRID.plotW + GRID.gapX));
  const localY = y - (GRID.y + row * (GRID.plotH + GRID.gapY));
  if (localX > GRID.plotW || localY > GRID.plotH) return -1;
  return plotIndex(col, row);
}

/** Which shop seed card (crop id) sits under (x, y), or null. */
export function shopSeedAt(x, y) {
  if (!inside(x, y, LAYOUT.shop)) return null;
  const cardH = 92;
  const top = LAYOUT.shop.y + 34;
  const slot = Math.floor((y - top) / cardH);
  if (slot < 0 || slot >= CROP_ORDER.length) return null;
  const cardY = top + slot * cardH;
  if (y > cardY + 84) return null;
  return CROP_ORDER[slot];
}

/** Which toolbar tool (id) sits under (x, y), or null. */
export function toolbarToolAt(x, y) {
  if (!inside(x, y, LAYOUT.toolbar)) return null;
  const buttons = toolbarButtons();
  for (const button of buttons) {
    if (inside(x, y, button)) return button.id;
  }
  return null;
}

/** Toolbar button rectangles, shared by the renderer and the input. */
export function toolbarButtons() {
  const buttons = [];
  const w = 118;
  const h = 48;
  const gap = 10;
  let x = LAYOUT.toolbar.x + 8;
  const y = LAYOUT.toolbar.y + 8;
  for (const tool of TOOLS) {
    buttons.push({ id: tool.id, x, y, w, h });
    x += w + gap;
  }
  buttons.push({ id: 'sell', x, y, w: 132, h });
  x += 132 + gap;
  buttons.push({ id: 'endday', x, y, w: 150, h });
  return buttons;
}

/** One arrow/WASD step of the plot cursor, clamped to the garden. */
function moveCursor(code, index) {
  const { col, row } = plotColRow(index);
  let nextCol = col;
  let nextRow = row;
  if (code === 'ArrowLeft' || code === 'KeyA') nextCol -= 1;
  if (code === 'ArrowRight' || code === 'KeyD') nextCol += 1;
  if (code === 'ArrowUp' || code === 'KeyW') nextRow -= 1;
  if (code === 'ArrowDown' || code === 'KeyS') nextRow += 1;
  nextCol = Math.max(0, Math.min(GRID.cols - 1, nextCol));
  nextRow = Math.max(0, Math.min(GRID.rows - 1, nextRow));
  return plotIndex(nextCol, nextRow);
}

export function createInput(canvas, toLogical) {
  let actions = 0;
  let click = null;
  let hover = { x: -1, y: -1 };
  let cursorIndex = 7;
  let pendingTool = null;

  function queue(flag) {
    actions |= flag;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const code = event.code;
    if (TOOL_KEYS.has(event.key)) {
      // Tool keys 1-4: select the tool (4 cycles the seed instead, see takeTool).
      pendingTool = TOOL_KEYS.get(event.key);
      event.preventDefault();
      return;
    }
    switch (code) {
      case 'Space':
        // Space both uses the tool and confirms (start game / dismiss the day summary).
        queue(ACTION_USE | ACTION_CONFIRM);
        event.preventDefault();
        break;
      case 'Enter':
        // Enter both ends the day and confirms (start game / dismiss the day summary).
        queue(ACTION_END_DAY | ACTION_CONFIRM);
        event.preventDefault();
        break;
      case 'KeyP':
      case 'Escape':
        queue(ACTION_PAUSE);
        event.preventDefault();
        break;
      case 'KeyB':
        queue(ACTION_BUY);
        break;
      case 'KeyJ':
        queue(ACTION_SELL);
        break;
      case 'KeyR':
        queue(ACTION_REFILL);
        break;
      case 'KeyQ':
        queue(ACTION_CYCLE_SEED);
        break;
      case 'KeyM':
        queue(ACTION_MUTE);
        break;
      case 'ArrowLeft':
      case 'ArrowRight':
      case 'ArrowUp':
      case 'ArrowDown':
      case 'KeyW':
      case 'KeyA':
      case 'KeyS':
      case 'KeyD': {
        // Cursor moves are immediate (they only move a highlight) and repeatable.
        cursorIndex = moveCursor(code, cursorIndex);
        event.preventDefault();
        break;
      }
      default:
        break;
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    const point = toLogical(event.clientX, event.clientY);
    hover = point;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = toLogical(event.clientX, event.clientY);
    click = point;
    // A click on the garden also moves the keyboard cursor there.
    const plot = plotAt(point.x, point.y);
    if (plot >= 0) cursorIndex = plot;
  });
  canvas.addEventListener('pointerleave', () => {
    hover = { x: -1, y: -1 };
  });

  return {
    /** One-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** A tool key pressed since the last call ('plant' | 'water' | 'harvest' | 'seed'), or null. */
    takeTool() {
      const tool = pendingTool;
      pendingTool = null;
      return tool;
    },
    /** A pointer click since the last call, in logical coordinates, or null. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    /** Current pointer position in logical coordinates. */
    hoverPoint() {
      return hover;
    },
    cursorIndex() {
      return cursorIndex;
    },
    setCursor(index) {
      cursorIndex = index;
    },
  };
}
