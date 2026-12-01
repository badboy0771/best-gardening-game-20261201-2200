// Crop rules: growth stages, season bonuses and sell prices. Pure functions over a
// plot and the season — no drawing, no browser — so the world and the renderer agree
// on what "ready" means.
import { CROPS, SEASONS, WATER } from './config.js';

/** Growth stages, 0..3: sprout, young, flowering, ready to harvest. */
export const STAGE_SPROUT = 0;
export const STAGE_YOUNG = 1;
export const STAGE_FLOWER = 2;
export const STAGE_READY = 3;

/** A plot's growth progress, 0..1: one full day of watering adds 1 / crop.days. */
export function stageOf(plot) {
  if (!plot.crop) return -1;
  if (plot.progress >= 1) return STAGE_READY;
  return Math.min(STAGE_FLOWER, Math.floor(plot.progress * 4));
}

export function isReady(plot) {
  return Boolean(plot.crop) && plot.progress >= 1;
}

/** Whether this plot's crop grows at all today: it needs damp soil. */
export function canGrow(plot) {
  return Boolean(plot.crop) && plot.moisture >= WATER.growMin;
}

/** One day of growth for a plot, given the season's growth multiplier. */
export function growOneDay(plot, seasonIndex) {
  if (!canGrow(plot)) return false;
  const crop = CROPS[plot.crop];
  const season = SEASONS[seasonIndex];
  plot.progress = Math.min(1, plot.progress + (season.growth / crop.days));
  return true;
}

/** How much moisture this plot loses overnight in this season. */
export function dryOneDay(plot, seasonIndex) {
  const season = SEASONS[seasonIndex];
  plot.moisture = Math.max(0, plot.moisture - season.dry);
}

/** The season bonus multiplier for selling this crop right now. */
export function sellMultiplier(cropId, seasonIndex) {
  const crop = CROPS[cropId];
  return seasonIndex === crop.fav ? crop.bonus : 1;
}

/** Coins one unit of this crop sells for right now (rounded, bonus included). */
export function sellPrice(cropId, seasonIndex) {
  return Math.round(CROPS[cropId].sell * sellMultiplier(cropId, seasonIndex));
}

/** Human-readable sell line, with the bonus called out when it applies. */
export function sellLine(cropId, seasonIndex) {
  const crop = CROPS[cropId];
  const price = sellPrice(cropId, seasonIndex);
  if (seasonIndex === crop.fav) return `${price} koin (bonus ${SEASONS[seasonIndex].name}!)`;
  return `${price} koin`;
}

/** Days left before this crop is ready, counting today as a watered day. */
export function daysLeft(plot) {
  if (!plot.crop) return 0;
  const crop = CROPS[plot.crop];
  return Math.max(0, Math.ceil((1 - plot.progress) * crop.days));
}
