// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Canvas shapes and text only — every plant, the well, the watering can and the
// season sky are drawn, nothing is loaded from a file.
import { CROPS, CROP_ORDER, FIELD, FONT, GRID, LAYOUT, PALETTE, SEASONS, TOOLS, WATER } from './config.js';
import { daysLeft, isReady, sellPrice, stageOf } from './crops.js';
import { plotColRow, plotRect } from './world.js';
import { toolbarButtons } from './input.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_SUMMARY = 'summary';

const PANEL = { width: 640, top: 120, line: 32, bottom: 64 };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function leaf(ctx, x, y, angle, length, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(length / 2, 0, length / 2, length / 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The stem and leaves every plant shares, from the soil line up `stemH` high. */
function drawStem(ctx, crop, stemH, size) {
  ctx.strokeStyle = crop.leaf;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -stemH);
  ctx.stroke();
  leaf(ctx, 0, -stemH * 0.45, -0.8, size * 0.3, crop.leaf);
  leaf(ctx, 0, -stemH * 0.65, Math.PI + 0.8, size * 0.3, crop.leaf);
}

/** Ready chillies: small red peppers hanging off the bush. */
function drawReadyCabai(ctx, crop, stemH, size) {
  leaf(ctx, 0, -stemH * 0.8, -0.5, size * 0.26, crop.leaf);
  leaf(ctx, 0, -stemH * 0.8, Math.PI + 0.5, size * 0.26, crop.leaf);
  ctx.fillStyle = crop.fruit;
  for (const [dx, dy] of [[-12, -stemH * 0.5], [10, -stemH * 0.62], [-2, -stemH * 0.85]]) {
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(0.5);
    ellipse(ctx, 0, 0, 4, 9);
    ctx.restore();
  }
}

/** Ready tomatoes: red rounds with a green star on top. */
function drawReadyTomat(ctx, crop, stemH) {
  ctx.fillStyle = crop.fruit;
  for (const [dx, dy, r] of [[-13, -stemH * 0.55, 8], [11, -stemH * 0.7, 9], [0, -stemH * 0.4, 7]]) {
    ctx.beginPath();
    ctx.arc(dx, dy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7bc96f';
    ctx.beginPath();
    ctx.arc(dx, dy - r + 2, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = crop.fruit;
  }
}

/** A ready pumpkin: one big orange fruit between broad leaves. */
function drawReadyLabu(ctx, crop, size) {
  leaf(ctx, -14, -8, -0.4, size * 0.34, crop.leaf);
  leaf(ctx, 14, -8, Math.PI + 0.4, size * 0.34, crop.leaf);
  ctx.fillStyle = crop.fruit;
  ctx.beginPath();
  ctx.arc(0, -size * 0.22, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c96a12';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -size * 0.22, 11, -0.6, 0.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -size * 0.22, 11, Math.PI - 0.6, Math.PI + 0.6);
  ctx.stroke();
}

/** A ready sunflower: a tall stem and a big yellow head with a brown centre. */
function drawReadyBunga(ctx, crop, size) {
  ctx.strokeStyle = crop.leaf;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -size * 0.95);
  ctx.stroke();
  const hx = 0;
  const hy = -size * 0.95;
  ctx.fillStyle = crop.flower;
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2;
    ellipse(ctx, hx + Math.cos(a) * 15, hy + Math.sin(a) * 15, 7, 4);
  }
  ctx.fillStyle = '#7a4a12';
  ctx.beginPath();
  ctx.arc(hx, hy, 11, 0, Math.PI * 2);
  ctx.fill();
}

/** The fruit for a ready crop, picked by crop id. */
function drawReadyFruit(ctx, cropId, crop, stemH, size) {
  if (cropId === 'cabai') drawReadyCabai(ctx, crop, stemH, size);
  else if (cropId === 'tomat') drawReadyTomat(ctx, crop, stemH);
  else if (cropId === 'labu') drawReadyLabu(ctx, crop, size);
  else drawReadyBunga(ctx, crop, size);
}

/** One plant, drawn at (x, y) = soil line, `size` tall, swaying gently with `time`. */
function drawPlant(ctx, cropId, stage, x, y, size, time) {
  const crop = CROPS[cropId];
  const sway = Math.sin(time * 1.6 + x * 0.05) * 2;
  ctx.save();
  ctx.translate(x + sway, y);
  if (stage === 0) {
    // Sprout: two small leaves on a short stem.
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -size * 0.22);
    ctx.stroke();
    leaf(ctx, 0, -size * 0.22, -0.7, size * 0.24, crop.sprout);
    leaf(ctx, 0, -size * 0.22, Math.PI + 0.7, size * 0.24, crop.sprout);
    ctx.restore();
    return;
  }
  const stemH = stage === 1 ? size * 0.45 : stage === 2 ? size * 0.6 : size * 0.7;
  drawStem(ctx, crop, stemH, size);
  if (stage === 1) {
    leaf(ctx, 0, -stemH, -0.4, size * 0.22, crop.leaf);
    ctx.restore();
    return;
  }
  if (stage === 2) {
    // Flowering: buds in the crop's flower colour.
    ctx.fillStyle = crop.flower;
    for (const [dx, dy] of [[-10, -stemH - 4], [8, -stemH - 10], [0, -stemH - 16]]) {
      ctx.beginPath();
      ctx.arc(dx, dy, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }
  // Ready: the fruit itself, different for every crop.
  drawReadyFruit(ctx, cropId, crop, stemH, size);
  ctx.restore();
}

/** The watering can, drawn tilted as if held at (x, y). */
function drawCan(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(-0.25);
  ctx.fillStyle = '#5b8bc0';
  roundRect(ctx, -16, -12, 34, 24, 6);
  ctx.fill();
  ctx.fillStyle = '#4a76a8';
  ctx.fillRect(-16, -12, 34, 6);
  ctx.strokeStyle = '#4a76a8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-16, -6);
  ctx.lineTo(-30, -14);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(18, -4);
  ctx.arc(26, 2, 10, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.fillStyle = '#7cc4ec';
  ctx.beginPath();
  ctx.arc(-31, -15, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function createRenderer(canvas, random) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  // Fixed decorations, placed once from the seed so screenshots repeat.
  const clouds = [];
  for (let i = 0; i < 5; i += 1) {
    clouds.push({ x: random() * FIELD.width, y: 70 + random() * 22, s: 0.7 + random() * 0.7, v: 4 + random() * 6 });
  }
  const motes = [];
  for (let i = 0; i < 26; i += 1) {
    motes.push({ x: random() * FIELD.width, y: 100 + random() * 480, s: 1 + random() * 2, v: 6 + random() * 10 });
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, bold) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function drawSky(state, time) {
    const season = SEASONS[state.season];
    const grad = context.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, season.sky[0]);
    grad.addColorStop(1, season.sky[1]);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun, low in the sky strip between the HUD and the garden.
    context.fillStyle = '#ffdf6b';
    context.beginPath();
    context.arc(700, 86, 17, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255, 223, 107, 0.35)';
    context.beginPath();
    context.arc(700, 86, 25, 0, Math.PI * 2);
    context.fill();
    // Drifting clouds.
    context.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (const cloud of clouds) {
      const cx = ((cloud.x + time * cloud.v) % (FIELD.width + 160)) - 80;
      ellipse(context, cx, cloud.y, 34 * cloud.s, 12 * cloud.s);
      ellipse(context, cx + 22 * cloud.s, cloud.y + 3, 26 * cloud.s, 10 * cloud.s);
      ellipse(context, cx - 24 * cloud.s, cloud.y + 4, 22 * cloud.s, 9 * cloud.s);
    }
    // Season motes: petals in Semi, dust in Panas, leaves in Gugur, snow in Dingin.
    const moteColor = state.season === 0 ? '#f7a8c4' : state.season === 1 ? '#fff3b0' : state.season === 2 ? '#d98a3d' : '#ffffff';
    context.fillStyle = moteColor;
    for (const mote of motes) {
      const my = 100 + ((mote.y + time * mote.v) % 480);
      context.globalAlpha = 0.7;
      context.beginPath();
      context.arc(mote.x, my, mote.s, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    // Ground band under the garden, starting just above the first bed row.
    context.fillStyle = season.ground;
    context.fillRect(0, GRID.y - 12, FIELD.width, FIELD.height - GRID.y + 12);
    context.fillStyle = 'rgba(0, 0, 0, 0.08)';
    context.fillRect(0, GRID.y - 12, FIELD.width, 6);
  }

  function drawHud(state) {
    const season = SEASONS[state.season];
    context.fillStyle = 'rgba(32, 38, 29, 0.92)';
    context.fillRect(0, 0, FIELD.width, LAYOUT.hud.h);
    // Title, with a small drawn sunflower as its mark.
    drawPlant(context, 'bunga', 3, 40, 52, 30, 0);
    text('KEBUN SENJA', 58, 40, 26, '#f7f1de', 'left', true);
    // Coins.
    context.fillStyle = PALETTE.coin;
    context.beginPath();
    context.arc(308, 32, 13, 0, Math.PI * 2);
    context.fill();
    text('K', 308, 37, 15, '#7a4a12', 'center', true);
    text(`${state.coins} koin`, 328, 40, 24, '#f7f1de', 'left', true);
    // Day + season.
    const dayLabel = `Hari ${state.day} · Musim ${season.name} · Tahun ${state.year}`;
    text(dayLabel, 640, 28, 22, '#f7f1de', 'center', true);
    // Calendar strip: 28 cells, one per day of the year, grouped by season.
    const cellW = 15;
    const cellH = 14;
    const stripW = cellW * 28 + 3 * 6;
    let cx = 640 - stripW / 2;
    const cy = 38;
    for (let s = 0; s < 4; s += 1) {
      for (let d = 0; d < 7; d += 1) {
        const day = s * 7 + d + 1;
        const inYear = ((state.day - 1) % 28) + 1;
        const isToday = day === inYear;
        const isPast = day < inYear;
        context.fillStyle = isToday ? '#ffd94d' : isPast ? SEASONS[s].sky[0] : 'rgba(247, 241, 222, 0.25)';
        context.fillRect(cx, cy, cellW, cellH);
        if (isToday) {
          context.strokeStyle = '#2e3a26';
          context.lineWidth = 2;
          context.strokeRect(cx, cy, cellW, cellH);
        }
        cx += cellW;
      }
      cx += 6;
    }
    // Watering can meter, right side.
    const canX = 1010;
    text('Gayung', canX, 28, 15, '#c9c2a8', 'left');
    context.fillStyle = 'rgba(247, 241, 222, 0.25)';
    roundRect(context, canX, 34, 120, 12, 6);
    context.fill();
    const canFill = state.can / 10;
    context.fillStyle = canFill <= 0.2 ? '#e5534b' : PALETTE.water;
    if (canFill > 0) {
      roundRect(context, canX, 34, Math.max(12, 120 * canFill), 12, 6);
      context.fill();
    }
    text(`${state.can}/10`, canX + 128, 46, 15, '#f7f1de', 'left', true);
  }

  /** One seed card in the shop: a ready plant, the name and seed price, the harvest
   * time and sell price (with a gold star on the season bonus), the blurb, and
   * how many the player owns. Each line owns its own row, so nothing overlaps. */
  function drawSeedCard(state, id, y) {
    const shop = LAYOUT.shop;
    const crop = CROPS[id];
    const selected = state.selectedSeed === id;
    const favNow = state.season === crop.fav;
    context.fillStyle = selected ? '#fff6d8' : PALETTE.panelDark;
    roundRect(context, shop.x + 8, y, shop.w - 16, 84, 8);
    context.fill();
    if (selected) {
      context.strokeStyle = PALETTE.coinDark;
      context.lineWidth = 2;
      roundRect(context, shop.x + 8, y, shop.w - 16, 84, 8);
      context.stroke();
    }
    drawPlant(context, id, 3, shop.x + 34, y + 66, 44, 0);
    text(crop.name, shop.x + 62, y + 24, 16, PALETTE.ink, 'left', true);
    text(`${crop.seedCost} koin`, shop.x + shop.w - 22, y + 24, 15, PALETTE.coinDark, 'right', true);
    const sellLine = `panen ${crop.days} hari · jual ${sellPrice(id, state.season)} koin${favNow ? ' ★' : ''}`;
    text(sellLine, shop.x + 62, y + 44, 12, favNow ? '#b97f06' : PALETTE.muted, 'left', favNow);
    text(crop.blurb, shop.x + 62, y + 64, 12, PALETTE.muted, 'left');
    text(`punya x${state.seeds[id]}`, shop.x + shop.w - 22, y + 64, 13, state.seeds[id] > 0 ? PALETTE.ok : PALETTE.danger, 'right', true);
  }

  function drawShop(state) {
    const shop = LAYOUT.shop;
    context.fillStyle = PALETTE.panel;
    roundRect(context, shop.x, shop.y, shop.w, shop.h, 12);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(context, shop.x, shop.y, shop.w, shop.h, 12);
    context.stroke();
    text('TOKO BENIH', shop.x + 14, shop.y + 26, 17, PALETTE.ink, 'left', true);
    text('klik: beli 1 · pilih tanam', shop.x + shop.w - 14, shop.y + 26, 12, PALETTE.muted, 'right');
    const cardH = 92;
    const top = shop.y + 34;
    for (let i = 0; i < CROP_ORDER.length; i += 1) {
      drawSeedCard(state, CROP_ORDER[i], top + i * cardH);
    }
  }

  function drawHarvestPanel(state) {
    const panel = LAYOUT.harvest;
    context.fillStyle = PALETTE.panel;
    roundRect(context, panel.x, panel.y, panel.w, panel.h, 12);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(context, panel.x, panel.y, panel.w, panel.h, 12);
    context.stroke();
    text('PANEN', panel.x + 14, panel.y + 24, 16, PALETTE.ink, 'left', true);
    let x = panel.x + 14;
    const y = panel.y + 56;
    for (const id of CROP_ORDER) {
      const crop = CROPS[id];
      context.fillStyle = crop.fruit;
      context.beginPath();
      context.arc(x + 8, y - 4, 8, 0, Math.PI * 2);
      context.fill();
      text(`x${state.harvest[id]}`, x + 20, y, 15, PALETTE.ink, 'left', true);
      x += 62;
    }
    text('Jual semua: J', panel.x + panel.w - 14, panel.y + 24, 13, PALETTE.muted, 'right');
    const total = CROP_ORDER.reduce((sum, id) => sum + state.harvest[id] * sellPrice(id, state.season), 0);
    text(total > 0 ? `nilai ${total} koin` : 'belum ada panen', panel.x + 14, panel.y + 88, 13, total > 0 ? PALETTE.coinDark : PALETTE.muted, 'left', true);
  }

  function drawWell(state) {
    const well = LAYOUT.well;
    const cx = well.x + well.w / 2;
    const cy = well.y + 44;
    context.fillStyle = '#8d8578';
    context.beginPath();
    context.arc(cx, cy, 34, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#6e675c';
    context.beginPath();
    context.arc(cx, cy, 26, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#3f8fc4';
    context.beginPath();
    context.arc(cx, cy, 20, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255,255,255,0.5)';
    context.beginPath();
    context.arc(cx - 6, cy - 6, 6, 0, Math.PI * 2);
    context.fill();
    // Labels below the well, clear of the stone, in dark ink on the ground.
    text('SUMUR', cx, well.y + well.h + 16, 13, PALETTE.ink, 'center', true);
    text('isi gayung (R)', cx, well.y + well.h + 32, 11, '#4a5540', 'center');
  }

  /** Soil colour by damp: dry tan, half-damp mid brown, wet dark brown. */
  function soilColour(moisture) {
    if (moisture > 50) return PALETTE.soilWet;
    if (moisture > 0) return '#8a6a42';
    return PALETTE.soilDry;
  }

  /** One bed's soil: rounded earth, an edge, and three furrow lines. */
  function drawSoil(r, moisture) {
    context.fillStyle = soilColour(moisture);
    roundRect(context, r.x, r.y, r.w, r.h, 10);
    context.fill();
    context.strokeStyle = PALETTE.soilEdge;
    context.lineWidth = 2;
    roundRect(context, r.x, r.y, r.w, r.h, 10);
    context.stroke();
    context.strokeStyle = 'rgba(0, 0, 0, 0.12)';
    context.lineWidth = 3;
    for (let f = 1; f <= 3; f += 1) {
      const fy = r.y + (r.h / 4) * f;
      context.beginPath();
      context.moveTo(r.x + 10, fy);
      context.lineTo(r.x + r.w - 10, fy);
      context.stroke();
    }
  }

  /** The sparkle diamonds over a ready crop, twinkling with time. */
  function drawReadySparkles(r, index, time) {
    const tw = 0.6 + 0.4 * Math.sin(time * 4 + index);
    context.fillStyle = `rgba(255, 217, 77, ${tw})`;
    for (const [sx, sy] of [[-26, -52], [24, -64], [0, -78]]) {
      context.save();
      context.translate(r.x + r.w / 2 + sx, r.y + r.h - 18 + sy);
      context.rotate(Math.PI / 4);
      context.fillRect(-3, -3, 6, 6);
      context.restore();
    }
  }

  /** The plant on a plot, plus its ready badge or its days-left pill. */
  function drawPlotCrop(plot, r, index, time) {
    const stage = stageOf(plot);
    drawPlant(context, plot.crop, stage, r.x + r.w / 2, r.y + r.h - 18, 58, time);
    if (isReady(plot)) {
      drawReadySparkles(r, index, time);
      context.fillStyle = '#7a4a12';
      context.fillRect(r.x + 8, r.y + 8, 74, 18);
      text('SIAP PANEN', r.x + 45, r.y + 22, 11, '#ffd94d', 'center', true);
    } else {
      context.fillStyle = 'rgba(0, 0, 0, 0.45)';
      roundRect(context, r.x + 8, r.y + r.h - 22, 52, 14, 4);
      context.fill();
      text(`${daysLeft(plot)} hari`, r.x + 34, r.y + r.h - 11, 11, '#fff', 'center');
    }
  }

  /** Moisture bar along a plot's bottom edge; blue when it can grow, pale when not. */
  function drawMoistureBar(plot, r) {
    context.fillStyle = 'rgba(0, 0, 0, 0.35)';
    context.fillRect(r.x + 8, r.y + r.h - 6, r.w - 16, 4);
    if (plot.moisture > 0) {
      context.fillStyle = plot.moisture >= WATER.growMin ? PALETTE.water : '#9fc6dd';
      context.fillRect(r.x + 8, r.y + r.h - 6, (r.w - 16) * (plot.moisture / 100), 4);
    }
  }

  /** One bed, whole: soil, plant, moisture, sheen, and the cursor ring. */
  function drawPlot(plot, index, state, time) {
    const { col, row } = plotColRow(index);
    const r = plotRect(col, row);
    drawSoil(r, plot.moisture);
    if (plot.crop) drawPlotCrop(plot, r, index, time);
    else if (plot.tilled) text('bedeng siap', r.x + r.w / 2, r.y + r.h / 2, 13, 'rgba(255,255,255,0.55)', 'center');
    drawMoistureBar(plot, r);
    // Freshly watered sheen.
    if (plot.justWatered > 0) {
      context.fillStyle = `rgba(124, 196, 236, ${plot.justWatered * 0.5})`;
      roundRect(context, r.x, r.y, r.w, r.h, 10);
      context.fill();
    }
    // Hover / keyboard cursor.
    if (index === state.hover || index === state.cursor) {
      const active = index === state.cursor;
      context.strokeStyle = active ? '#ffffff' : 'rgba(255,255,255,0.6)';
      context.lineWidth = active ? 3 : 2;
      roundRect(context, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 12);
      context.stroke();
    }
  }

  function drawGarden(state, time) {
    for (let index = 0; index < state.plots.length; index += 1) {
      drawPlot(state.plots[index], index, state, time);
    }
  }

  function drawToolbar(state) {
    const bar = LAYOUT.toolbar;
    context.fillStyle = PALETTE.toolbar;
    roundRect(context, bar.x, bar.y, bar.w, bar.h, 12);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(context, bar.x, bar.y, bar.w, bar.h, 12);
    context.stroke();
    for (const button of toolbarButtons()) {
      const isTool = TOOLS.some((t) => t.id === button.id);
      const active = isTool && state.tool === button.id;
      context.fillStyle = active ? '#ffd94d' : '#ffffff';
      roundRect(context, button.x, button.y, button.w, button.h, 8);
      context.fill();
      context.strokeStyle = active ? PALETTE.coinDark : PALETTE.panelEdge;
      context.lineWidth = active ? 2 : 1;
      roundRect(context, button.x, button.y, button.w, button.h, 8);
      context.stroke();
      let label = button.id;
      let key = '';
      if (button.id === 'sell') {
        label = 'Jual Panen';
        key = 'J';
      } else if (button.id === 'endday') {
        label = 'Akhiri Hari';
        key = 'Enter';
      } else {
        const tool = TOOLS.find((t) => t.id === button.id);
        label = tool.name;
        key = tool.key;
      }
      text(label, button.x + button.w / 2, button.y + 22, 15, PALETTE.ink, 'center', true);
      text(key, button.x + button.w / 2, button.y + 40, 11, PALETTE.muted, 'center');
      if (button.id === 'plant') {
        text(CROPS[state.selectedSeed].name, button.x + button.w / 2, button.y + 40, 11, PALETTE.muted, 'center');
      }
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      context.globalAlpha = Math.max(0, 1 - p.age / p.life);
      context.fillStyle = p.color;
      context.beginPath();
      context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    for (const f of state.floats) {
      context.globalAlpha = Math.max(0, 1 - f.age / f.life);
      text(f.message, f.x, f.y, 18, f.color, 'center', true);
    }
    context.globalAlpha = 1;
  }

  function drawCursorCan(state, hoverPoint) {
    if (state.tool !== 'water') return;
    const point = hoverPoint && hoverPoint.x >= 0 ? hoverPoint : null;
    if (!point) return;
    const plot = state.hover >= 0 ? state.hover : -1;
    if (plot < 0) return;
    drawCan(context, point.x, point.y - 18, 1);
    text(`Gayung ${state.can}/10`, point.x, point.y - 44, 13, '#fff', 'center', true);
  }

  function drawToast(state) {
    if (!state.toast || state.elapsed > state.toastUntil) return;
    const message = state.toast;
    context.font = `15px ${FONT}`;
    const w = context.measureText(message).width + 28;
    const x = 640 - w / 2;
    const y = 606;
    context.fillStyle = 'rgba(32, 38, 29, 0.9)';
    roundRect(context, x, y, w, 30, 15);
    context.fill();
    text(message, 640, y + 20, 15, '#f7f1de', 'center');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(32, 38, 29, 0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(context, x, y, PANEL.width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(context, x, y, PANEL.width, height, 16);
    context.stroke();
    text(title, FIELD.width / 2, y + 72, 44, PALETTE.ink, 'center', true);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 34, 22, PALETTE.coinDark, 'center', true);
  }

  const TITLE_LINES = [
    'Rawat bedengmu: tanam, siram, panen, jual.',
    'Tanaman kering tidak tumbuh — jaga tanah tetap lembap.',
    'Jual di musim favorit tanamanmu untuk bonus harga.',
    '1 Tanam · 2 Siram · 3 Panen · 4 Ganti benih · R Isi gayung',
    'Enter Akhiri hari · J Jual panen · P Jeda',
    '',
  ];
  const PAUSED_LINES = ['Bedengmu menunggu dengan sabar.'];

  /** Paint one frame: the sky, the garden, the panels, then the HUD or a screen panel. */
  function draw(state, screen, best, hoverPoint) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    const time = state.elapsed;
    drawSky(state, time);
    drawGarden(state, time);
    drawShop(state);
    drawHarvestPanel(state);
    drawWell(state);
    drawToolbar(state);
    drawParticles(state);
    drawCursorCan(state, hoverPoint);
    drawHud(state);
    drawToast(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[5] = best > 0 ? `Panen terbaikmu: ${best} koin dalam sehari.` : 'Kebun pertamamu menunggu.';
      drawPanel('KEBUN SENJA', TITLE_LINES, 'Tekan Spasi atau klik untuk mulai');
      return;
    }
    if (screen === SCREEN_PAUSED) {
      drawPanel('Jeda', PAUSED_LINES, 'Tekan P untuk lanjut');
      return;
    }
    if (screen === SCREEN_SUMMARY && state.summary) {
      const s = state.summary;
      const lines = [
        `Hari ${s.day} selesai. ${s.grew} tanaman tumbuh, ${s.thirsty} kehausan.`,
        `${s.ready} tanaman siap panen besok pagi.`,
      ];
      if (s.seasonChange) lines.push(`Musim baru: ${SEASONS[s.newSeason].name}! Harga dan bonus berubah.`);
      else lines.push('Gayung terisi penuh untuk hari baru.');
      drawPanel(`Hari ${s.day} Selesai`, lines, 'Tekan Enter untuk hari berikutnya');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
