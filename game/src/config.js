// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
// The world itself is a much bigger star map the camera scrolls across.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The star map the ship explores, in world pixels. */
export const WORLD = { width: 3600, height: 2600 };

export const SHIP = {
  turnRate: 3.4, // radians per second
  thrust: 300, // pixels per second squared
  maxSpeed: 430,
  drag: 0.12, // velocity lost per second while coasting
  radius: 13,
  thrustFuelPerSecond: 5.5,
  scanFuel: 2,
  startFuel: 100,
  maxFuel: 100,
  startHull: 100,
};

/** How close the ship must be to a planet's edge to scan it. */
export const SCAN = { range: 90, cooldown: 0.6, score: 100 };

export const STATION = { refuelPerSecond: 30, dockRange: 120 };

export const POD = { fuel: 35, radius: 14 };

export const ASTEROID = { count: 14, minRadius: 14, maxRadius: 34, hitDamage: 12 };

/** Chart every planet to win the survey. */
export const GOAL_PLANETS = 8;

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-cartographer.best';

export const PALETTE = {
  backdrop: '#05070f',
  panel: '#10182b',
  panelEdge: '#2b3d5e',
  text: '#e8eef7',
  muted: '#93a3bd',
  accent: '#ffd166',
  fuel: '#4fc3f7',
  hull: '#7ee081',
  danger: '#e5534b',
  log: '#b8c7de',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Planet kinds: what each world gives the survey, and what it threatens. */
export const PLANET_KINDS = {
  terran: { label: 'Terran world', resource: 'Bio-samples', colour: '#5fb878', land: '#2f7d4f' },
  ocean: { label: 'Ocean world', resource: 'Ocean data', colour: '#4fa8e0', land: '#1f6fb2' },
  desert: { label: 'Desert world', resource: 'Minerals', colour: '#d9a05b', land: '#a8763e' },
  ice: { label: 'Ice world', resource: 'Water ice', colour: '#bfe6f2', land: '#7fb8cc' },
  volcanic: { label: 'Volcanic world', resource: 'Rare metals', colour: '#e0653a', land: '#8f2f16', hazard: 'heat' },
  gas: { label: 'Gas giant', resource: 'Helium-3', colour: '#d8b98a', land: '#a8875a', hazard: 'gravity' },
  ringed: { label: 'Ringed world', resource: 'Ring crystals', colour: '#c9a7e8', land: '#8a68b8' },
  relic: { label: 'Relic world', resource: 'Ancient relic', colour: '#8fd6c9', land: '#4d968a' },
};
