// The game's rules and state, with no drawing and no browser in it: the garden plots,
// soil moisture, the watering can, seeds and harvests, coins, days and seasons.
// Actions return a result string ('ok' or a reason) so the caller can toast and
// play the right sound without the world knowing about screens or sound.
import { CAN, CROPS, CROP_ORDER, DAYS_PER_SEASON, GRID, SEASON_DAYS, START, WATER } from './config.js';
import { dryOneDay, growOneDay, isReady, sellPrice } from './crops.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_DAY = 8;
export const EVENT_SELL = 16;
export const EVENT_SEASON = 32;

export function plotRect(col, row) {
  return {
    x: GRID.x + col * (GRID.plotW + GRID.gapX),
    y: GRID.y + row * (GRID.plotH + GRID.gapY),
    w: GRID.plotW,
    h: GRID.plotH,
  };
}

export function plotIndex(col, row) {
  return row * GRID.cols + col;
}

export function plotColRow(index) {
  return { col: index % GRID.cols, row: Math.floor(index / GRID.cols) };
}

export function createWorld(random) {
  /** One bed: empty soil until a crop is planted on it. */
  function makePlot() {
    return { crop: null, progress: 0, moisture: 0, tilled: false, justWatered: 0 };
  }

  /** Back to bare soil: crop gone, progress and damp gone with it. */
  function clearPlot(plot) {
    plot.crop = null;
    plot.progress = 0;
    plot.moisture = 0;
    plot.tilled = false;
    plot.justWatered = 0;
  }

  const plots = [];
  for (let index = 0; index < GRID.cols * GRID.rows; index += 1) {
    plots.push(makePlot());
  }
  const particles = [];
  const floats = [];
  const state = {
    plots, particles, floats,
    coins: START.coins,
    day: 1,
    can: CAN.start,
    tool: 'plant',
    selectedSeed: 'cabai',
    seeds: { ...START.seeds },
    harvest: { cabai: 0, tomat: 0, labu: 0, bunga: 0 },
    earned: 0,
    harvested: 0,
    planted: 0,
    cursor: 7,
    hover: -1,
    toast: '',
    toastUntil: 0,
    elapsed: 0,
    summary: null,
    seasonChange: false,
  };

  function seasonIndex() {
    return Math.floor((state.day - 1) / DAYS_PER_SEASON) % 4;
  }

  function dayInSeason() {
    return ((state.day - 1) % DAYS_PER_SEASON) + 1;
  }

  function year() {
    return Math.floor((state.day - 1) / SEASON_DAYS) + 1;
  }

  function reset() {
    for (const plot of plots) clearPlot(plot);
    particles.length = 0;
    floats.length = 0;
    state.coins = START.coins;
    state.day = 1;
    state.can = CAN.start;
    state.tool = 'plant';
    state.selectedSeed = 'cabai';
    state.seeds = { ...START.seeds };
    state.harvest = { cabai: 0, tomat: 0, labu: 0, bunga: 0 };
    state.earned = 0;
    state.harvested = 0;
    state.planted = 0;
    state.cursor = 7;
    state.hover = -1;
    state.toast = '';
    state.toastUntil = 0;
    state.elapsed = 0;
    state.summary = null;
    state.seasonChange = false;
  }

  function say(message) {
    state.toast = message;
    state.toastUntil = state.elapsed + 2.4;
  }

  /** A burst of particles above a plot: soil for planting, gold for harvest. */
  function burst(x, y, count, color, speed, up) {
    for (let i = 0; i < count; i += 1) {
      particles.push({
        x: x + (random() - 0.5) * 24,
        y: y + (random() - 0.5) * 10,
        vx: (random() - 0.5) * speed,
        vy: up ? -random() * speed : (random() - 0.5) * speed,
        life: 0.5 + random() * 0.5,
        age: 0,
        color,
        size: 2 + random() * 3,
      });
    }
  }

  /** Falling water drops over a plot, plus the wet sheen that follows. */
  function rainOn(index) {
    const c = plotCentre(index);
    burst(c.x, c.y - 6, 12, '#4aa8dd', 90, false);
    for (let i = 0; i < 6; i += 1) {
      particles.push({
        x: c.x + (random() - 0.5) * 60, y: c.y - 30 - random() * 20,
        vx: 0, vy: 120 + random() * 60, life: 0.5, age: 0, color: '#7cc4ec', size: 2 + random() * 2,
      });
    }
    plots[index].justWatered = 0.6;
  }

  function floatText(x, y, message, color) {
    floats.push({ x, y, message, color, age: 0, life: 1.4 });
  }

  function plotCentre(index) {
    const { col, row } = plotColRow(index);
    const r = plotRect(col, row);
    return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  }

  /** Plant the selected seed on an empty plot. */
  function plant(index) {
    const plot = plots[index];
    if (plot.crop) return 'occupied';
    const seed = state.selectedSeed;
    if (state.seeds[seed] <= 0) {
      say(`Tidak ada benih ${CROPS[seed].name} — beli di Toko Benih!`);
      return 'no-seed';
    }
    state.seeds[seed] -= 1;
    plot.crop = seed;
    plot.progress = 0;
    plot.tilled = true;
    // Freshly turned soil holds a little damp to start the seed off.
    plot.moisture = Math.max(plot.moisture, 20);
    state.planted += 1;
    const c = plotCentre(index);
    burst(c.x, c.y + 20, 8, '#8a5a2e', 40, true);
    return 'ok';
  }

  /** Water a plot from the can. */
  function water(index) {
    const plot = plots[index];
    if (state.can <= 0) {
      say('Gayung kosong! Isi di sumur (R) atau klik sumur.');
      return 'no-water';
    }
    state.can -= 1;
    plot.moisture = Math.min(WATER.max, plot.moisture + WATER.perUse);
    rainOn(index);
    return 'ok';
  }

  /** Harvest a ready crop into the harvest inventory. */
  function harvest(index) {
    const plot = plots[index];
    if (!plot.crop) return 'empty';
    if (!isReady(plot)) {
      say(`${CROPS[plot.crop].name} belum siap panen.`);
      return 'not-ready';
    }
    const crop = CROPS[plot.crop];
    state.harvest[plot.crop] += crop.yield;
    state.harvested += crop.yield;
    const c = plotCentre(index);
    burst(c.x, c.y, 14, '#ffd94d', 70, true);
    floatText(c.x, c.y - 30, `+${crop.yield} ${crop.name}`, '#2e7d32');
    // The bed is bare again after harvest; it must be planted anew.
    plot.crop = null;
    plot.progress = 0;
    plot.tilled = false;
    return 'ok';
  }

  /** Apply the current tool to a plot; returns the event flag for sounds. */
  function useTool(index) {
    if (state.tool === 'plant') return plant(index) === 'ok' ? EVENT_PLANT : 0;
    if (state.tool === 'water') return water(index) === 'ok' ? EVENT_WATER : 0;
    if (state.tool === 'harvest') return harvest(index) === 'ok' ? EVENT_HARVEST : 0;
    return 0;
  }

  /** Buy one seed of the given crop from the shop. */
  function buySeed(cropId) {
    const crop = CROPS[cropId];
    if (state.coins < crop.seedCost) {
      say(`Koin kurang untuk benih ${crop.name} (${crop.seedCost} koin).`);
      return 'no-coins';
    }
    state.coins -= crop.seedCost;
    state.seeds[cropId] += 1;
    state.selectedSeed = cropId;
    return 'ok';
  }

  /** Sell everything in the harvest inventory at today's prices. */
  function sellAll() {
    let total = 0;
    let count = 0;
    for (const id of CROP_ORDER) {
      const n = state.harvest[id];
      if (n <= 0) continue;
      const price = sellPrice(id, seasonIndex());
      total += n * price;
      count += n;
      state.harvest[id] = 0;
    }
    if (count === 0) {
      say('Belum ada panen untuk dijual.');
      return 'empty';
    }
    state.coins += total;
    state.earned += total;
    floatText(640, 300, `+${total} koin!`, '#b97f06');
    say(`Terjual ${count} panen seharga ${total} koin.`);
    return 'ok';
  }

  /** Refill the watering can at the well. */
  function refill() {
    if (state.can >= CAN.max) {
      say('Gayung sudah penuh.');
      return 'full';
    }
    state.can = CAN.max;
    say('Gayung terisi penuh dari sumur.');
    return 'ok';
  }

  /** Cycle the selected seed to the next crop. */
  function cycleSeed() {
    const at = CROP_ORDER.indexOf(state.selectedSeed);
    state.selectedSeed = CROP_ORDER[(at + 1) % CROP_ORDER.length];
    say(`Benih pilihan: ${CROPS[state.selectedSeed].name}.`);
  }

  /**
   * End the day: crops grow where the soil stayed damp, soil dries, the can refills,
   * and a summary is built for the day-end panel. Returns EVENT_DAY (+ EVENT_SEASON).
   */
  function endDay() {
    const season = seasonIndex();
    const tally = { grew: 0, thirsty: 0, ready: 0 };
    for (const plot of plots) {
      if (!plot.crop) continue;
      if (growOneDay(plot, season)) tally.grew += 1;
      else tally.thirsty += 1;
      dryOneDay(plot, season);
      if (isReady(plot)) tally.ready += 1;
    }
    state.can = CAN.max;
    state.day += 1;
    const newSeason = seasonIndex();
    state.seasonChange = newSeason !== season;
    state.summary = {
      day: state.day - 1,
      grew: tally.grew,
      thirsty: tally.thirsty,
      ready: tally.ready,
      seasonChange: state.seasonChange,
      newSeason,
    };
    return EVENT_DAY | (state.seasonChange ? EVENT_SEASON : 0);
  }

  /** Advance particles and floating texts one fixed step. */
  function step(dt) {
    state.elapsed += dt;
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 140 * dt;
    }
    for (let i = floats.length - 1; i >= 0; i -= 1) {
      const f = floats[i];
      f.age += dt;
      f.y -= 24 * dt;
      if (f.age >= f.life) floats.splice(i, 1);
    }
    for (const plot of plots) {
      if (plot.justWatered > 0) plot.justWatered = Math.max(0, plot.justWatered - dt);
    }
  }

  // ---- Staging helpers for the screenshot scenes (shots.js only) ----
  function forcePlot(index, cropId, progress, moisture) {
    const plot = plots[index];
    plot.crop = cropId;
    plot.progress = progress;
    plot.moisture = moisture;
    plot.tilled = true;
  }

  function setDay(day) {
    state.day = day;
  }

  function setCoins(coins) {
    state.coins = coins;
  }

  function setSeeds(seeds) {
    for (const id of CROP_ORDER) state.seeds[id] = seeds[id] ?? 0;
  }

  function setHarvest(harvest) {
    for (const id of CROP_ORDER) state.harvest[id] = harvest[id] ?? 0;
  }

  function setTool(tool) {
    state.tool = tool;
  }

  function setCursor(index) {
    state.cursor = index;
    state.hover = index;
  }

  function waterBurstAt(index) {
    rainOn(index);
  }

  reset();
  return {
    state, reset, step, seasonIndex, dayInSeason, year,
    plant, water, harvest, useTool, buySeed, sellAll, refill, cycleSeed, endDay,
    forcePlot, setDay, setCoins, setSeeds, setHarvest, setTool, setCursor, waterBurstAt,
    plotCentre,
  };
}
