// Kebun Senja — every tuning number, crop, season and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Garden grid: 6 beds across, 4 down. */
export const GRID = { cols: 6, rows: 4, x: 316, y: 108, plotW: 132, plotH: 116, gapX: 14, gapY: 12 };

/** Layout rectangles the renderer and the input share. */
export const LAYOUT = {
  hud: { x: 0, y: 0, w: 1280, h: 64 },
  shop: { x: 16, y: 92, w: 272, h: 420 },
  harvest: { x: 16, y: 524, w: 272, h: 104 },
  toolbar: { x: 316, y: 640, w: 948, h: 64 },
  well: { x: 1180, y: 92, w: 84, h: 84 },
};

/** Four seasons, seven days each; the year cycles forever. */
export const SEASONS = [
  { id: 'semi', name: 'Semi', short: 'SEM', growth: 1.0, dry: 12, sky: ['#bfe8c9', '#eaf7d8'], ground: '#7a9a52', leaf: '#4c7a34' },
  { id: 'panas', name: 'Panas', short: 'PAN', growth: 1.0, dry: 26, sky: ['#ffe9a8', '#fff6d8'], ground: '#a8894f', leaf: '#5d7a2e' },
  { id: 'gugur', name: 'Gugur', short: 'GUG', growth: 1.0, dry: 12, sky: ['#f6c98f', '#fbeed3'], ground: '#8a6a42', leaf: '#a8642a' },
  { id: 'dingin', name: 'Dingin', short: 'DIN', growth: 0.5, dry: 8, sky: ['#cfe4f2', '#eef6fb'], ground: '#6f7f6a', leaf: '#3e5a44' },
];
export const DAYS_PER_SEASON = 7;
export const SEASON_DAYS = SEASONS.length * DAYS_PER_SEASON;

/**
 * The four crops, as a list in shop order. days = days of watering to reach harvest.
 * yield = units per harvest. fav = the season index that pays the sell bonus
 * (sunflower pays double in Panas). Each crop carries its own palette so the
 * renderer never hard-codes a colour per crop.
 */
const CROP_LIST = [
  {
    id: 'cabai', name: 'Cabai', days: 1, seedCost: 5, sell: 12, yield: 2, fav: 1,
    bonus: 1.5, blurb: 'Cepat panen.',
    sprout: '#7bc96f', leaf: '#3f7d33', fruit: '#e23b2e', flower: '#ffffff',
  },
  {
    id: 'tomat', name: 'Tomat', days: 2, seedCost: 10, sell: 26, yield: 2, fav: 0,
    bonus: 1.5, blurb: 'Buah merah.',
    sprout: '#86cf6e', leaf: '#2f6b2a', fruit: '#e8483f', flower: '#ffd94d',
  },
  {
    id: 'labu', name: 'Labu', days: 4, seedCost: 25, sell: 85, yield: 1, fav: 2,
    bonus: 1.5, blurb: 'Bayaran besar.',
    sprout: '#8fd07a', leaf: '#3c7030', fruit: '#ef8f2a', flower: '#ffcf4d',
  },
  {
    id: 'bunga', name: 'Bunga Matahari', days: 3, seedCost: 15, sell: 40, yield: 1, fav: 1,
    bonus: 2.0, blurb: 'Bonus di Panas.',
    sprout: '#7cc46a', leaf: '#3f7d33', fruit: '#f2b705', flower: '#ffd400',
  },
];

/** Crops by id: CROPS.cabai, CROPS.tomat, ... */
export const CROPS = Object.fromEntries(CROP_LIST.map((crop) => [crop.id, crop]));
/** Shop order, and the order the harvest panel lists crops in. */
export const CROP_ORDER = CROP_LIST.map((crop) => crop.id);

/** Soil moisture: watering adds this much; a crop only grows while moisture >= GROW_MIN. */
export const WATER = { perUse: 60, growMin: 30, max: 100 };
export const CAN = { max: 10, start: 10 };

export const START = { coins: 40, seeds: { cabai: 2, tomat: 1, labu: 0, bunga: 1 } };

/** Tools, in toolbar order. Keys 1-4 select them. */
export const TOOLS = [
  { id: 'plant', key: '1', name: 'Tanam', hint: 'Tanam benih pilihan' },
  { id: 'water', key: '2', name: 'Siram', hint: 'Siram petak (gayung)' },
  { id: 'harvest', key: '3', name: 'Panen', hint: 'Panen tanaman siap' },
  { id: 'seed', key: '4', name: 'Benih', hint: 'Ganti benih pilihan' },
];

export const PALETTE = {
  backdrop: '#20261d',
  panel: '#f7f1de',
  panelDark: '#e9dfc2',
  panelEdge: '#b7a67e',
  ink: '#2e3a26',
  muted: '#6d7a5e',
  coin: '#f2b705',
  coinDark: '#b97f06',
  soilDry: '#a97e50',
  soilWet: '#6e4f30',
  soilEdge: '#7c5a38',
  water: '#4aa8dd',
  waterDark: '#2b7fb8',
  ready: '#ffd94d',
  danger: '#c0392b',
  ok: '#2e7d32',
  toolbar: '#efe6c8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best harvest (most coins earned in one day) is kept between visits. */
export const BEST_KEY = 'kebun-senja.best-day';
