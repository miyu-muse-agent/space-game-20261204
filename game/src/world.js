// The world: the star map, the ship flying it, and everything the survey can find.
// One fixed step at a time: thrust and drift, scanning planets, fuel and hull, and the
// events the game loop reacts to (a discovery, a win, a game over).
import { ASTEROID, GOAL_PLANETS, PLANET_KINDS, POD, SCAN, SHIP, STATION, WORLD } from './config.js';
import { createLog } from './log.js';

export const EVENT_DISCOVERED = 1;
export const EVENT_OVER = 2;
export const EVENT_WIN = 4;
export const EVENT_HIT = 8;

/** Eight original worlds, each with its own kind, size and survey reward. */
const PLANET_DEFS = [
  { name: 'Virelia', kind: 'terran', radius: 62, find: 'Green continents under thin cloud. First life-signs of the survey.' },
  { name: 'Thalassa', kind: 'ocean', radius: 58, find: 'One endless ocean, deep and calm. Plankton blooms glow at night.' },
  { name: 'Zephra', kind: 'desert', radius: 54, find: 'Dune seas of rust-red sand. Old riverbeds, dry for a million years.' },
  { name: 'Kessho', kind: 'ice', radius: 50, find: 'Glaciers over a hidden sea. Ice cores worth a fortune in water.' },
  { name: 'Durnak', kind: 'volcanic', radius: 56, find: 'Lava rivers under a sulphur sky. Rich metals — and scorching heat.' },
  { name: 'Ghorum', kind: 'gas', radius: 88, find: 'A giant of banded cloud. Its pull tugs the ship off course.' },
  { name: 'Solenne', kind: 'ringed', radius: 60, find: 'Bright rings of glittering ice. Crystals sing when the scanner passes.' },
  { name: 'Nyxara', kind: 'relic', radius: 46, find: 'Ruins on a dark, cold world. Someone charted this place long ago.' },
];

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Lay the eight worlds out across the map, far enough apart to make every route a choice. */
function layOutPlanets(random) {
  const placed = [];
  for (const def of PLANET_DEFS) {
    let x = 0;
    let y = 0;
    let ok = false;
    for (let tries = 0; tries < 200 && !ok; tries += 1) {
      x = 260 + random() * (WORLD.width - 520);
      y = 260 + random() * (WORLD.height - 520);
      ok = distance(x, y, WORLD.width / 2, WORLD.height / 2) > 420;
      for (const other of placed) {
        if (distance(x, y, other.x, other.y) < 620) ok = false;
      }
    }
    const kind = PLANET_KINDS[def.kind];
    placed.push({ ...def, x, y, kind, charted: false, resource: kind.resource });
  }
  return placed;
}

function layOutAsteroids(random) {
  const rocks = [];
  for (let index = 0; index < ASTEROID.count; index += 1) {
    const radius = ASTEROID.minRadius + random() * (ASTEROID.maxRadius - ASTEROID.minRadius);
    rocks.push({
      x: 200 + random() * (WORLD.width - 400),
      y: 200 + random() * (WORLD.height - 400),
      vx: (random() - 0.5) * 24,
      vy: (random() - 0.5) * 24,
      radius,
      spin: (random() - 0.5) * 0.6,
      angle: random() * Math.PI * 2,
      seed: random(),
    });
  }
  return rocks;
}

function layOutPods(random, planets) {
  const pods = [];
  for (let index = 0; index < 4; index += 1) {
    let x = 0;
    let y = 0;
    let ok = false;
    for (let tries = 0; tries < 100 && !ok; tries += 1) {
      x = 300 + random() * (WORLD.width - 600);
      y = 300 + random() * (WORLD.height - 600);
      ok = planets.every((planet) => distance(x, y, planet.x, planet.y) > planet.radius + 140);
    }
    pods.push({ x, y, taken: false });
  }
  return pods;
}

export function createWorld(random) {
  const world = {
    state: null,
    reset,
    step,
  };

  function reset() {
    const planets = layOutPlanets(random);
    const station = {
      x: WORLD.width / 2 + 260,
      y: WORLD.height / 2 - 320,
      name: 'Haven Depot',
    };
    world.state = {
      ship: {
        x: WORLD.width / 2,
        y: WORLD.height / 2,
        vx: 0,
        vy: 0,
        angle: -Math.PI / 2,
        fuel: SHIP.startFuel,
        hull: SHIP.startHull,
        invulnerable: 0,
        thrusting: false,
      },
      planets,
      station,
      pods: layOutPods(random, planets),
      asteroids: layOutAsteroids(random),
      stars: makeStars(random),
      particles: [],
      log: createLog(),
      banner: null,
      time: 0,
      score: 0,
      charted: 0,
      resources: {},
      scanCooldown: 0,
      over: false,
      overReason: '',
      won: false,
      docked: false,
      lastDockLog: -100,
    };
    world.state.log.add(0, 'Survey launched from Haven Depot. Chart all 8 worlds.');
  }

  /** Three layers of background stars, spread across the whole map. */
  function makeStars(random) {
    const stars = [];
    for (let layer = 0; layer < 3; layer += 1) {
      for (let index = 0; index < 90; index += 1) {
        stars.push({
          x: random() * WORLD.width,
          y: random() * WORLD.height,
          size: 0.6 + random() * (1.6 - layer * 0.4),
          bright: 0.35 + random() * 0.65,
          layer,
        });
      }
    }
    return stars;
  }

  /** Fly one fixed step. `control` is { turn, thrust, scan }. Returns event flags. */
  function step(dt, control, attract) {
    const state = world.state;
    if (state.over || state.won) return 0;
    let events = 0;
    const ship = state.ship;
    state.time += dt;
    if (state.scanCooldown > 0) state.scanCooldown -= dt;
    if (ship.invulnerable > 0) ship.invulnerable -= dt;
    if (state.banner) {
      state.banner.left -= dt;
      if (state.banner.left <= 0) state.banner = null;
    }

    // Steering: turn, then thrust with real drift. Fuel is the price of every burn.
    ship.angle += control.turn * SHIP.turnRate * dt;
    ship.thrusting = false;
    if (control.thrust && ship.fuel > 0) {
      ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.thrustFuelPerSecond * dt);
      ship.thrusting = true;
      spawnExhaust(state, ship);
    }
    const drag = Math.max(0, 1 - SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }

    // The gas giant pulls the ship when it flies too close.
    const gas = state.planets.find((planet) => planet.kind.hazard === 'gravity');
    if (gas) {
      const pull = distance(ship.x, ship.y, gas.x, gas.y);
      if (pull < 560 && pull > 10) {
        const strength = 150 * (1 - pull / 560);
        ship.vx += ((gas.x - ship.x) / pull) * strength * dt;
        ship.vy += ((gas.y - ship.y) / pull) * strength * dt;
      }
    }

    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    // The edge of the charted map bounces the ship back in.
    if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > WORLD.width - 40) { ship.x = WORLD.width - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > WORLD.height - 40) { ship.y = WORLD.height - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }

    // Volcanic heat scorches the hull up close.
    for (const planet of state.planets) {
      if (planet.kind.hazard !== 'heat') continue;
      if (distance(ship.x, ship.y, planet.x, planet.y) < planet.radius + 120) {
        ship.hull = Math.max(0, ship.hull - 5 * dt);
      }
    }

    // Asteroids drift, wrap around the map, and hurt on impact.
    for (const rock of state.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      if (rock.x < 0) rock.x += WORLD.width;
      if (rock.x > WORLD.width) rock.x -= WORLD.width;
      if (rock.y < 0) rock.y += WORLD.height;
      if (rock.y > WORLD.height) rock.y -= WORLD.height;
      if (ship.invulnerable <= 0 && distance(ship.x, ship.y, rock.x, rock.y) < rock.radius + SHIP.radius) {
        ship.hull = Math.max(0, ship.hull - ASTEROID.hitDamage);
        ship.invulnerable = 1.2;
        ship.vx = -ship.vx * 0.4 + (ship.x - rock.x) * 0.6;
        ship.vy = -ship.vy * 0.4 + (ship.y - rock.y) * 0.6;
        state.log.add(state.time, `Asteroid strike! Hull ${Math.round(ship.hull)}%.`);
        events |= EVENT_HIT;
      }
    }

    // Fuel pods: free fuel, drifting in the dark.
    for (const pod of state.pods) {
      if (!pod.taken && distance(ship.x, ship.y, pod.x, pod.y) < POD.radius + SHIP.radius + 8) {
        pod.taken = true;
        ship.fuel = Math.min(SHIP.maxFuel, ship.fuel + POD.fuel);
        state.log.add(state.time, `Fuel pod collected. Fuel ${Math.round(ship.fuel)}%.`);
      }
    }

    // Haven Depot refuels a ship that docks gently beside it. Docking stays latched
    // until the ship is well clear, so the log is not spammed by edge crossings.
    const stationDistance = distance(ship.x, ship.y, state.station.x, state.station.y);
    const nearStation = stationDistance < STATION.dockRange;
    if (nearStation && ship.fuel < SHIP.maxFuel) {
      ship.fuel = Math.min(SHIP.maxFuel, ship.fuel + STATION.refuelPerSecond * dt);
      if (!state.docked) {
        state.docked = true;
        if (state.time - state.lastDockLog > 10) {
          state.lastDockLog = state.time;
          state.log.add(state.time, 'Docked at Haven Depot. Refuelling…');
        }
      }
    } else if (stationDistance > STATION.dockRange + 60) {
      state.docked = false;
    }

    // The scanner: the heart of the survey. In range, it answers.
    if (control.scan && state.scanCooldown <= 0) {
      state.scanCooldown = SCAN.cooldown;
      events |= scan(state, attract);
    }

    // Exhaust fades.
    for (let index = state.particles.length - 1; index >= 0; index -= 1) {
      const particle = state.particles[index];
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      if (particle.life <= 0) state.particles.splice(index, 1);
    }

    if (ship.fuel <= 0) {
      state.over = true;
      state.overReason = 'Out of fuel, drifting in the dark.';
      return events | EVENT_OVER;
    }
    if (ship.hull <= 0) {
      state.over = true;
      state.overReason = 'Hull breached. The survey ends here.';
      return events | EVENT_OVER;
    }
    return events;
  }

  /** Scan the nearest world in range. `attract` play-throughs stay quiet on a miss. */
  function scan(state, attract) {
    const ship = state.ship;
    let nearest = null;
    let nearestDistance = Infinity;
    for (const planet of state.planets) {
      const d = distance(ship.x, ship.y, planet.x, planet.y) - planet.radius;
      if (d < nearestDistance) {
        nearestDistance = d;
        nearest = planet;
      }
    }
    if (!nearest || nearestDistance > SCAN.range) {
      if (!attract) state.log.add(state.time, 'Scan: nothing in range. Fly closer to a world.');
      return 0;
    }
    ship.fuel = Math.max(0, ship.fuel - SHIP.scanFuel);
    if (nearest.charted) {
      if (!attract) state.log.add(state.time, `${nearest.name} already charted.`);
      return 0;
    }
    nearest.charted = true;
    state.charted += 1;
    state.score += SCAN.score;
    const gained = 12 + Math.floor(Math.random() * 9);
    state.resources[nearest.resource] = (state.resources[nearest.resource] || 0) + gained;
    state.log.add(state.time, `Charted ${nearest.name} — ${nearest.find}`);
    state.log.add(state.time, `+${gained} ${nearest.resource}. Score ${state.score}.`);
    state.banner = {
      title: `DISCOVERED: ${nearest.name}`,
      sub: nearest.find,
      gain: `+${gained} ${nearest.resource}`,
      left: 3.2,
    };
    if (state.charted >= GOAL_PLANETS) {
      state.won = true;
      state.log.add(state.time, 'Survey complete! All 8 worlds charted.');
      return EVENT_DISCOVERED | EVENT_WIN;
    }
    return EVENT_DISCOVERED;
  }

  function spawnExhaust(state, ship) {
    const back = ship.angle + Math.PI;
    state.particles.push({
      x: ship.x + Math.cos(back) * 14,
      y: ship.y + Math.sin(back) * 14,
      vx: Math.cos(back) * 90 + (Math.random() - 0.5) * 30,
      vy: Math.sin(back) * 90 + (Math.random() - 0.5) * 30,
      life: 0.4,
    });
    if (state.particles.length > 120) state.particles.shift();
  }

  reset();
  return world;
}
