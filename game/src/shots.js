// The screenshot scenes behind ?shot=start|play|scan|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (turn toward the nearest uncharted world, thrust when lined up, scan in range), so the
// frame is what a short game really looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_DISCOVERED, EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 45;
const SCAN_LIMIT_SECONDS = 120;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/** Steer toward `target`: turn to face it, burn only to build speed, coast when fast,
 * and scan in range. Coasting saves fuel, which is what makes the long survey possible. */
function autopilot(state, target) {
  const ship = state.ship;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const wanted = Math.atan2(dy, dx);
  let diff = wanted - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const turn = diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
  const dist = Math.hypot(dx, dy) - (target.radius ?? 0);
  const speed = Math.hypot(ship.vx, ship.vy);
  const thrust = Math.abs(diff) < 0.7 && dist > 60 && speed < 260;
  const scan = dist < 80;
  return { turn, thrust, scan };
}

function nearestUncharted(state) {
  let best = null;
  let bestDistance = Infinity;
  for (const planet of state.planets) {
    if (planet.charted) continue;
    const d = Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = planet;
    }
  }
  return best;
}

/**
 * Set `world` to the named scene (start, play, scan or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'scan' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { turn: 0, thrust: false, scan: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'end') {
    // A doomed run: start nearly dry, burn hard at the nearest world, run out of fuel.
    state.ship.fuel = 8;
    for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
      const target = nearestUncharted(state) ?? state.planets[0];
      const events = world.step(STEP, autopilot(state, target), true);
      if (events & EVENT_OVER) break;
    }
    return { screen: SCREEN_OVER, best: state.score };
  }
  if (name === 'scan') {
    // Fly to the first world and scan it, then hold the frame while the banner shows.
    for (let index = 0; index < SCAN_LIMIT_SECONDS / STEP; index += 1) {
      const target = nearestUncharted(state);
      if (!target) break;
      const events = world.step(STEP, autopilot(state, target), true);
      if (events & EVENT_DISCOVERED) break;
    }
    for (let index = 0; index < 0.4 / STEP; index += 1) {
      world.step(STEP, { turn: 0, thrust: false, scan: false }, true);
    }
    return { screen: SCREEN_PLAY, best: state.score };
  }
  // A longer survey: the pilot refuels at Haven Depot when the tank runs low, then
  // carries on charting, so the frame is mid-flight, not a game over.
  let refuelling = false;
  for (let index = 0; index < PLAY_SECONDS / STEP; index += 1) {
    let target = nearestUncharted(state);
    if (!target) break;
    if (state.ship.fuel < 30) refuelling = true;
    if (refuelling) {
      if (state.ship.fuel > 85) refuelling = false;
      else target = { x: state.station.x, y: state.station.y, radius: 60 };
    }
    const events = world.step(STEP, autopilot(state, target), true);
    if (events & (EVENT_OVER | EVENT_WIN)) break;
  }
  const over = state.over;
  return { screen: over ? SCREEN_OVER : state.won ? SCREEN_WIN : SCREEN_PLAY, best: state.score };
}
