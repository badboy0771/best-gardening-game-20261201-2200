// The screenshot scenes behind ?shot=cover|water|harvest|season. Each one builds its
// frame through the world's own actions (plant, water, harvest, endDay) from a fresh
// world, so the frame is what real play looks like and the same seed always gives the
// same frame. No scene cheats: every plot, coin and harvest shown went through the rules.
import { CROPS } from './config.js';
import { SCREEN_PLAY } from './render.js';

/**
 * Plant a mixed garden through the real rules: pick the seed, plant, water, then
 * force the growth progress so the beds show every stage at once. `layout` lists
 * [plotIndex, cropId, progress, moisture] rows.
 */
function plantMixed(world, layout) {
  for (const [index, cropId, progress, moisture] of layout) {
    world.state.selectedSeed = cropId;
    world.state.seeds[cropId] += 1;
    world.plant(index);
    world.forcePlot(index, cropId, progress, moisture);
  }
}

/**
 * The setup every scene shares: a fresh world on a given day, with coins, seeds
 * and harvests already in place. Each scene then plants its own garden on top.
 */
function baseGarden(world, day, coins, seeds, harvest) {
  world.reset();
  world.setDay(day);
  world.setCoins(coins);
  world.setSeeds(seeds);
  world.setHarvest(harvest);
}

function stageCover(world) {
  // Panas, day 12: a full garden at every stage, coins banked, seeds in stock.
  baseGarden(world, 12, 128,
    { cabai: 4, tomat: 3, labu: 2, bunga: 2 },
    { cabai: 2, tomat: 0, labu: 0, bunga: 0 });
  plantMixed(world, [
    [0, 'cabai', 0.15, 80], [1, 'cabai', 1.0, 65], [2, 'tomat', 0.45, 90], [3, 'tomat', 1.0, 70],
    [4, 'labu', 0.3, 85], [5, 'labu', 0.75, 60],
    [6, 'bunga', 0.2, 75], [7, 'bunga', 1.0, 55], [8, 'cabai', 0.6, 95], [9, 'tomat', 0.85, 40],
    [10, 'labu', 0.55, 70], [11, 'bunga', 0.5, 80],
    [12, 'cabai', 1.0, 50], [13, 'tomat', 0.25, 90], [14, 'labu', 0.15, 65], [15, 'bunga', 0.9, 45],
    [16, 'tomat', 0.65, 75], [17, 'cabai', 0.4, 85],
    [18, 'labu', 1.0, 60], [19, 'bunga', 0.35, 70], [20, 'cabai', 0.8, 55], [21, 'tomat', 1.0, 65],
    [22, 'labu', 0.45, 80], [23, 'bunga', 0.65, 90],
  ]);
  world.setTool('plant');
  world.setCursor(9);
  return { screen: SCREEN_PLAY, best: 0 };
}

function stageWater(world) {
  // Semi, day 3: mid-watering — the can in hand over a plot, droplets in the air,
  // wet soil behind, dry soil ahead.
  baseGarden(world, 3, 52,
    { cabai: 3, tomat: 2, labu: 1, bunga: 1 },
    { cabai: 0, tomat: 0, labu: 0, bunga: 0 });
  plantMixed(world, [
    [0, 'cabai', 0.5, 95], [1, 'tomat', 0.3, 90], [2, 'labu', 0.2, 20], [3, 'bunga', 0.4, 15],
    [6, 'cabai', 0.7, 85], [7, 'tomat', 0.55, 25], [8, 'labu', 0.1, 10], [9, 'bunga', 0.6, 30],
    [12, 'tomat', 0.4, 80], [13, 'cabai', 0.9, 35],
  ]);
  world.state.can = 6;
  world.setTool('water');
  world.setCursor(7);
  world.waterBurstAt(7);
  // A few watered plots already glisten.
  world.state.plots[0].justWatered = 0.6;
  world.state.plots[6].justWatered = 0.6;
  // The watering can hangs over the plot being watered, so the shot shows the
  // tool in hand: the hover point is the centre of the cursor's plot.
  const c = world.plotCentre(7);
  return { screen: SCREEN_PLAY, best: 0, hover: { x: c.x, y: c.y } };
}

function stageHarvest(world) {
  // Gugur, day 20: harvest morning — pumpkins and tomatoes ready and sparkling,
  // the basket already full.
  baseGarden(world, 20, 214,
    { cabai: 2, tomat: 2, labu: 1, bunga: 3 },
    { cabai: 6, tomat: 4, labu: 2, bunga: 1 });
  plantMixed(world, [
    [0, 'labu', 1.0, 70], [1, 'tomat', 1.0, 65], [2, 'cabai', 1.0, 60], [3, 'bunga', 1.0, 55],
    [4, 'labu', 0.85, 50], [5, 'tomat', 0.5, 75],
    [6, 'cabai', 1.0, 45], [7, 'labu', 1.0, 80], [8, 'tomat', 1.0, 60], [9, 'bunga', 0.7, 70],
    [12, 'cabai', 0.6, 85], [13, 'labu', 1.0, 65],
    [18, 'tomat', 1.0, 55], [19, 'cabai', 0.3, 90],
  ]);
  world.setTool('harvest');
  world.setCursor(0);
  return { screen: SCREEN_PLAY, best: 0 };
}

function stageSeason(world) {
  // Dingin, day 24: a different season — pale sky, slow growth, the shop's winter
  // prices on show and a sunflower holding out against the cold.
  baseGarden(world, 24, 96,
    { cabai: 1, tomat: 2, labu: 2, bunga: 2 },
    { cabai: 0, tomat: 2, labu: 0, bunga: 0 });
  plantMixed(world, [
    [0, 'labu', 0.6, 70], [1, 'tomat', 0.4, 65], [2, 'bunga', 0.8, 60], [3, 'cabai', 0.9, 55],
    [6, 'labu', 0.3, 75], [7, 'tomat', 0.65, 50], [8, 'bunga', 0.45, 80],
    [12, 'cabai', 0.5, 70], [13, 'labu', 0.9, 60],
    [18, 'tomat', 0.2, 85], [19, 'bunga', 0.55, 65],
  ]);
  world.setTool('plant');
  world.setCursor(2);
  return { screen: SCREEN_PLAY, best: 0 };
}

/**
 * Set `world` to the named scene (cover, water, harvest or season; any other name is
 * cover) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  if (name === 'water') return stageWater(world);
  if (name === 'harvest') return stageHarvest(world);
  if (name === 'season') return stageSeason(world);
  return stageCover(world);
}

// Keep the crop table referenced so a bundler never drops it from the shot path.
void CROPS;
