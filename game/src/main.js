// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and the day-end summary.
//
// ?seed=N fixes the decorative pattern. ?shot=cover|water|harvest|season (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, LAYOUT, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DAY, EVENT_HARVEST, EVENT_PLANT, EVENT_SEASON, EVENT_SELL, EVENT_WATER } from './world.js';
import {
  ACTION_BUY, ACTION_CONFIRM, ACTION_CYCLE_SEED, ACTION_END_DAY, ACTION_MUTE, ACTION_PAUSE,
  ACTION_REFILL, ACTION_SELL, ACTION_USE, createInput, plotAt, shopSeedAt, toolbarButtons,
} from './input.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_SUMMARY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const world = createWorld(random);
const renderer = createRenderer(canvas, random);

/** The renderer scales the 1280x720 field into the window; undo that for pointer input. */
function toLogical(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / 1280, rect.height / 720);
  const offsetX = (rect.width - 1280 * scale) / 2;
  const offsetY = (rect.height - 720 * scale) / 2;
  return { x: (clientX - rect.left - offsetX) / scale, y: (clientY - rect.top - offsetY) / scale };
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

// ---- Tiny WebAudio synth: no audio files, every sound is an oscillator. ----
let audio = null;
let muted = false;
function ensureAudio() {
  if (audio === null) {
    try {
      audio = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      audio = false;
    }
  }
  if (audio && audio.state === 'suspended') void audio.resume();
  return audio || null;
}
function blip(freq, dur, type, gain, when = 0) {
  if (muted) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}
function playSound(event) {
  if (event & EVENT_PLANT) {
    blip(220, 0.12, 'triangle', 0.18);
    blip(160, 0.14, 'sine', 0.12, 0.05);
  }
  if (event & EVENT_WATER) {
    blip(520, 0.1, 'sine', 0.1);
    blip(420, 0.12, 'sine', 0.1, 0.08);
    blip(340, 0.14, 'sine', 0.08, 0.16);
  }
  if (event & EVENT_HARVEST) {
    blip(523, 0.1, 'triangle', 0.16);
    blip(659, 0.1, 'triangle', 0.16, 0.08);
    blip(784, 0.16, 'triangle', 0.16, 0.16);
  }
  if (event & EVENT_SELL) {
    blip(880, 0.1, 'square', 0.07);
    blip(1174, 0.18, 'square', 0.07, 0.09);
  }
  if (event & EVENT_DAY) {
    blip(392, 0.2, 'sine', 0.12);
    blip(523, 0.3, 'sine', 0.12, 0.15);
  }
  if (event & EVENT_SEASON) {
    blip(659, 0.2, 'triangle', 0.12, 0.3);
    blip(880, 0.35, 'triangle', 0.12, 0.45);
  }
}

/** Keep the renderer's season/year fields in step with the world's day. */
function syncSeason() {
  world.state.season = world.seasonIndex();
  world.state.year = world.year();
}

function runShot(name) {
  const scene = stageShot(name, world);
  syncSeason();
  // A scene may carry its own hover point (the water scene's can hangs over a plot).
  const hoverPoint = scene.hover ?? null;
  if (hoverPoint) {
    world.state.hover = 7;
  }
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, hoverPoint);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, toLogical);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let dayEarned = 0;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    dayEarned = 0;
    accumulator = 0;
    screen = SCREEN_PLAY;
    syncSeason();
    announce('Bermain Kebun Senja. Tanam, siram, panen, jual.');
  }

  function endDay() {
    const events = world.endDay();
    playSound(events);
    screen = SCREEN_SUMMARY;
    if (dayEarned > best) {
      best = dayEarned;
      saveBest(best);
    }
    dayEarned = 0;
    syncSeason();
    const s = world.state.summary;
    announce(`Hari ${s.day} selesai. ${s.grew} tanaman tumbuh.`);
  }

  function dismissSummary() {
    screen = SCREEN_PLAY;
    announce(`Hari ${world.state.day}.`);
  }

  /** Which toolbar button, if any, a click at `point` hit. */
  function toolbarHit(point) {
    for (const button of toolbarButtons()) {
      if (point.x >= button.x && point.x < button.x + button.w && point.y >= button.y && point.y < button.y + button.h) {
        return button.id;
      }
    }
    return null;
  }

  /** A click on the well rect refills the can. */
  function wellHit(point) {
    const well = LAYOUT.well;
    return point.x >= well.x && point.x < well.x + well.w && point.y >= well.y && point.y < well.y + well.h;
  }

  /** Sell everything and bank the day's earnings for the best-day record. */
  function sellAndBank() {
    const before = world.state.coins;
    if (world.sellAll() === 'ok') {
      dayEarned += world.state.coins - before;
      playSound(EVENT_SELL);
    }
  }

  function handleClick(point) {
    if (screen === SCREEN_TITLE) {
      startGame();
      return;
    }
    if (screen === SCREEN_SUMMARY) {
      dismissSummary();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const tool = toolbarHit(point);
    if (tool) {
      if (tool === 'sell') {
        sellAndBank();
        return;
      }
      if (tool === 'endday') {
        endDay();
        return;
      }
      world.state.tool = tool;
      if (tool === 'seed') world.cycleSeed();
      return;
    }
    if (wellHit(point)) {
      world.refill();
      return;
    }
    // A shop card buys one seed of that crop.
    const seedId = shopSeedAt(point.x, point.y);
    if (seedId) {
      world.buySeed(seedId);
      return;
    }
    // Otherwise the garden: apply the current tool where clicked.
    const plot = plotAt(point.x, point.y);
    if (plot >= 0) {
      world.state.cursor = plot;
      input.setCursor(plot);
      playSound(world.useTool(plot));
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const toolKey = input.takeTool();
    if (toolKey) {
      if (toolKey === 'seed') world.cycleSeed();
      else world.state.tool = toolKey;
    }
    const click = input.takeClick();
    if (click) handleClick(click);

    if (actions & ACTION_MUTE) {
      muted = !muted;
      announce(muted ? 'Suara mati.' : 'Suara hidup.');
    }
    // Confirm (Space / Enter) drives screen changes first and consumes the press:
    // starting from the title, dismissing the day summary, or resuming from pause.
    // On the play screen it falls through, so the same press still uses the tool
    // (Space) or ends the day (Enter) below.
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE) {
        startGame();
        return;
      }
      if (screen === SCREEN_SUMMARY) {
        dismissSummary();
        return;
      }
      if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Bermain.');
        return;
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Jeda.');
        return;
      }
      if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Bermain.');
        return;
      }
    }
    if (screen !== SCREEN_PLAY) return;

    if (actions & ACTION_USE) playSound(world.useTool(input.cursorIndex()));
    if (actions & ACTION_END_DAY) endDay();
    if (actions & ACTION_BUY) world.buySeed(world.state.selectedSeed);
    if (actions & ACTION_SELL) sellAndBank();
    if (actions & ACTION_REFILL) world.refill();
    if (actions & ACTION_CYCLE_SEED) world.cycleSeed();
  }

  /** Advance the world in fixed steps, then paint one frame. */
  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    // Hover follows the pointer; the cursor follows the keyboard.
    const hoverPoint = input.hoverPoint();
    world.state.hover = hoverPoint.x >= 0 ? plotAt(hoverPoint.x, hoverPoint.y) : -1;
    world.state.cursor = input.cursorIndex();
    if (screen === SCREEN_PLAY || screen === SCREEN_TITLE || screen === SCREEN_SUMMARY) {
      while (accumulator >= STEP) {
        world.step(STEP);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    syncSeason();
    renderer.draw(world.state, screen, best, hoverPoint);
  }

  // Leaving the tab pauses a running game rather than letting the day sit unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  });

  // A handle for automated playtests: the world and the current screen.
  window.__kebun = {
    world,
    screen: () => screen,
    start: startGame,
  };

  announce('Kebun Senja. Tekan Spasi atau klik untuk mulai.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
