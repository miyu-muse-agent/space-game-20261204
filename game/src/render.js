// The renderer: everything the player sees, painted on one canvas. The camera follows
// the ship across the star map; the HUD, the star chart and the discovery log are drawn
// in screen space, so they are always readable in a screenshot.
import { FIELD, FONT, PALETTE, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const PANEL = { x: 1032, y: 58, width: 232, height: 648 };
const MAP = { x: 1044, y: 70, width: 208, height: 150 };

function hashName(name) {
  let hash = 0;
  for (let index = 0; index < name.length; index += 1) hash = (hash * 31 + name.charCodeAt(index)) >>> 0;
  return hash;
}

function planetCraters(planet) {
  const hash = hashName(planet.name);
  const craters = [];
  for (let index = 0; index < 5; index += 1) {
    const a = ((hash >> (index * 5)) & 31) / 31 * Math.PI * 2;
    const r = (((hash >> (index * 3 + 1)) & 15) / 15) * 0.55;
    craters.push({ angle: a, dist: r, size: 0.08 + ((hash >> index) & 7) / 7 * 0.1 });
  }
  return craters;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.width = Math.round(FIELD.width * scale);
    canvas.height = Math.round(FIELD.height * scale);
    canvas.style.width = `${canvas.width}px`;
    canvas.style.height = `${canvas.height}px`;
  }
  fit();
  window.addEventListener('resize', fit);

  function camera(state) {
    const ship = state.ship;
    return {
      x: Math.max(0, Math.min(WORLD.width - FIELD.width, ship.x - FIELD.width / 2)),
      y: Math.max(0, Math.min(WORLD.height - FIELD.height, ship.y - FIELD.height / 2)),
    };
  }

  function draw(state, screen, best) {
    const scaleX = canvas.width / FIELD.width;
    const scaleY = canvas.height / FIELD.height;
    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    const cam = camera(state);
    if (screen === SCREEN_TITLE) drawTitleBackdrop(state, cam);
    else drawWorld(state, cam);

    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      drawHud(state);
      drawSidePanel(state);
      drawBanner(state);
      drawScanPrompt(state);
    }
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    if (screen === SCREEN_PAUSED) drawOverlay('PAUSED', 'P or Enter — keep flying');
    if (screen === SCREEN_OVER) drawEnd(state, best, false);
    if (screen === SCREEN_WIN) drawEnd(state, best, true);
  }

  function drawTitleBackdrop(state, cam) {
    drawStars(state, cam);
    for (const planet of state.planets) drawPlanet(state, planet, cam);
  }

  function drawWorld(state, cam) {
    drawStars(state, cam);
    // A faint route hint to the nearest uncharted world: every route is a decision.
    const target = nearestUncharted(state);
    if (target) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.35)';
      ctx.setLineDash([6, 8]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(state.ship.x - cam.x, state.ship.y - cam.y);
      ctx.lineTo(target.x - cam.x, target.y - cam.y);
      ctx.stroke();
      ctx.restore();
    }
    drawStation(state, cam);
    for (const pod of state.pods) if (!pod.taken) drawPod(pod, cam);
    for (const rock of state.asteroids) drawAsteroid(rock, cam);
    for (const planet of state.planets) drawPlanet(state, planet, cam);
    drawShip(state, cam);
  }

  function drawStars(state, cam) {
    for (const star of state.stars) {
      const parallax = 0.35 + star.layer * 0.3;
      const x = star.x - cam.x * parallax;
      const y = star.y - cam.y * parallax;
      if (x < -4 || x > FIELD.width + 4 || y < -4 || y > FIELD.height + 4) continue;
      ctx.globalAlpha = star.bright;
      ctx.fillStyle = '#dfe8ff';
      ctx.fillRect(x, y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawPlanet(state, planet, cam) {
    const x = planet.x - cam.x;
    const y = planet.y - cam.y;
    if (x < -planet.radius - 160 || x > FIELD.width + planet.radius + 160
      || y < -planet.radius - 160 || y > FIELD.height + planet.radius + 160) return;
    const r = planet.radius;
    if (planet.kind === 'ringed') {
      ctx.save();
      ctx.strokeStyle = 'rgba(201, 167, 232, 0.75)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.7, r * 0.42, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    const gradient = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
    gradient.addColorStop(0, planet.kind.colour);
    gradient.addColorStop(1, planet.kind.land);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (planet.kind === 'gas') {
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 6;
      for (let band = -2; band <= 2; band += 1) {
        ctx.beginPath();
        ctx.ellipse(x, y + band * r * 0.32, r * 0.98, r * 0.16, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    } else {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      for (const crater of planetCraters(planet)) {
        ctx.beginPath();
        ctx.arc(x + Math.cos(crater.angle) * crater.dist * r, y + Math.sin(crater.angle) * crater.dist * r, crater.size * r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.strokeStyle = planet.charted ? '#ffd166' : 'rgba(232, 238, 247, 0.35)';
    ctx.lineWidth = planet.charted ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.arc(x, y, r + 2, 0, Math.PI * 2);
    ctx.stroke();
    // Name and charted mark: the map must read at a glance.
    ctx.font = `600 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = planet.charted ? '#ffd166' : '#e8eef7';
    ctx.fillText(planet.charted ? `✓ ${planet.name}` : planet.name, x, y - r - 10);
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(planet.charted ? planet.resource : planet.kind.label, x, y + r + 18);
  }

  function drawStation(state, cam) {
    const station = state.station;
    const x = station.x - cam.x;
    const y = station.y - cam.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#c9d4e6';
    ctx.fillRect(-26, -6, 52, 12);
    ctx.fillStyle = '#4fc3f7';
    ctx.fillRect(-8, -14, 16, 28);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (y - 24 > 52) {
      ctx.font = `600 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e8eef7';
      ctx.fillText('Haven Depot — refuel', x, y - 24);
    }
  }

  function drawPod(pod, cam) {
    const x = pod.x - cam.x;
    const y = pod.y - cam.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(0, 0, POD_RADIUS(), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a5b00';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('F', 0, 4);
    ctx.restore();
  }

  function POD_RADIUS() {
    return 14;
  }

  function drawAsteroid(rock, cam) {
    const x = rock.x - cam.x;
    const y = rock.y - cam.y;
    if (x < -60 || x > FIELD.width + 60 || y < -60 || y > FIELD.height + 60) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rock.angle);
    ctx.fillStyle = '#6d7688';
    ctx.strokeStyle = '#9aa5b8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let index = 0; index < 7; index += 1) {
      const angle = (index / 7) * Math.PI * 2;
      const radius = rock.radius * (0.78 + 0.22 * Math.sin(rock.seed * 40 + index * 2.3));
      if (index === 0) ctx.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
      else ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawShip(state, cam) {
    const ship = state.ship;
    const x = ship.x - cam.x;
    const y = ship.y - cam.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.angle + Math.PI / 2);
    if (ship.thrusting) {
      ctx.fillStyle = '#ff9f43';
      ctx.beginPath();
      ctx.moveTo(-6, 12);
      ctx.lineTo(0, 26 + Math.random() * 8);
      ctx.lineTo(6, 12);
      ctx.closePath();
      ctx.fill();
    }
    if (ship.invulnerable > 0 && Math.floor(ship.invulnerable * 12) % 2 === 0) ctx.globalAlpha = 0.4;
    ctx.fillStyle = '#e8eef7';
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(11, 12);
    ctx.lineTo(0, 7);
    ctx.lineTo(-11, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4fc3f7';
    ctx.beginPath();
    ctx.arc(0, -4, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
    for (const particle of state.particles) {
      ctx.globalAlpha = Math.max(0, particle.life * 2);
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.arc(particle.x - cam.x, particle.y - cam.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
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

  function drawHud(state) {
    ctx.fillStyle = 'rgba(16, 24, 43, 0.88)';
    ctx.fillRect(0, 0, FIELD.width, 46);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, 46, FIELD.width, 1);
    bar(16, 12, 180, 12, state.ship.fuel / 100, PALETTE.fuel, `FUEL ${Math.round(state.ship.fuel)}%`);
    bar(16, 28, 180, 8, state.ship.hull / 100, PALETTE.hull, `HULL ${Math.round(state.ship.hull)}%`);
    ctx.font = `600 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.text;
    const totalResources = Object.values(state.resources).reduce((sum, value) => sum + value, 0);
    ctx.fillText(`⛏ RESOURCES ${totalResources}`, 320, 26);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    const resourceEntries = Object.entries(state.resources);
    const shown = resourceEntries.slice(0, 2).map(([name, value]) => `${name} ${value}`);
    const extra = resourceEntries.length - shown.length;
    const detail = shown.join('  ·  ') + (extra > 0 ? `  ·  +${extra} more` : '');
    ctx.fillText(detail.length ? detail : 'nothing collected yet', 320, 41);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText(`CHARTED ${state.charted} / 8`, 710, 20);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    const minutes = Math.floor(state.time / 60);
    const seconds = Math.floor(state.time % 60);
    ctx.fillText(`SCORE ${state.score}   ·   TIME ${minutes}:${String(seconds).padStart(2, '0')}`, 710, 40);
    const target = nearestUncharted(state);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `600 14px ${FONT}`;
    ctx.fillText(target ? `NEXT: ${target.name} — ${target.kind.label}` : 'ALL WORLDS CHARTED', 1264, 28);
  }

  function bar(x, y, width, height, fraction, colour, label) {
    ctx.fillStyle = '#0a0f1c';
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = fraction < 0.25 ? PALETTE.danger : colour;
    ctx.fillRect(x, y, width * Math.max(0, Math.min(1, fraction)), height);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.strokeRect(x + 0.5, y + 0.5, width, height);
    ctx.font = `600 11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(label, x + width + 8, y + height - 1);
  }

  function drawSidePanel(state) {
    ctx.fillStyle = 'rgba(16, 24, 43, 0.88)';
    ctx.fillRect(PANEL.x, PANEL.y, PANEL.width, PANEL.height);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.strokeRect(PANEL.x + 0.5, PANEL.y + 0.5, PANEL.width, PANEL.height);
    // Star chart: the whole map, shrunk.
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('★ STAR CHART', MAP.x, MAP.y - 8);
    ctx.fillStyle = '#0a0f1c';
    ctx.fillRect(MAP.x, MAP.y, MAP.width, MAP.height);
    const scaleX = MAP.width / WORLD.width;
    const scaleY = MAP.height / WORLD.height;
    for (const planet of state.planets) {
      const px = MAP.x + planet.x * scaleX;
      const py = MAP.y + planet.y * scaleY;
      ctx.fillStyle = planet.charted ? '#ffd166' : '#e8eef7';
      ctx.beginPath();
      ctx.arc(px, py, planet.charted ? 5 : 4, 0, Math.PI * 2);
      ctx.fill();
      if (!planet.charted) {
        ctx.strokeStyle = '#e8eef7';
        ctx.beginPath();
        ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#4fc3f7';
    ctx.fillRect(MAP.x + state.station.x * scaleX - 3, MAP.y + state.station.y * scaleY - 3, 6, 6);
    ctx.save();
    ctx.translate(MAP.x + state.ship.x * scaleX, MAP.y + state.ship.y * scaleY);
    ctx.rotate(state.ship.angle + Math.PI / 2);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 6);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.strokeRect(MAP.x + camera(state).x * scaleX, MAP.y + camera(state).y * scaleY, FIELD.width * scaleX, FIELD.height * scaleY);
    // Discovery log.
    const logTop = MAP.y + MAP.height + 26;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('📖 DISCOVERY LOG', MAP.x, logTop - 8);
    ctx.font = `12px ${FONT}`;
    const entries = state.log.tail(14);
    entries.forEach((entry, index) => {
      const y = logTop + 16 + index * 17;
      if (y > PANEL.y + PANEL.height - 12) return;
      ctx.fillStyle = PALETTE.accent;
      ctx.fillText(entry.stamp, MAP.x, y);
      ctx.fillStyle = PALETTE.log;
      ctx.fillText(truncate(entry.text, 24), MAP.x + 38, y);
    });
    if (entries.length === 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('Nothing found yet — fly to a world and scan it.', MAP.x, logTop + 16);
    }
  }

  function truncate(text, max) {
    return text.length > max ? `${text.slice(0, max - 1)}…` : text;
  }

  function drawBanner(state) {
    if (!state.banner) return;
    const banner = state.banner;
    const alpha = Math.min(1, banner.left);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(16, 24, 43, 0.92)';
    const width = 560;
    const x = (FIELD.width - width) / 2;
    ctx.fillRect(x, 120, width, 96);
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, 121, width - 2, 94);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText(banner.title, FIELD.width / 2, 158);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `15px ${FONT}`;
    ctx.fillText(banner.sub, FIELD.width / 2, 186);
    ctx.fillStyle = '#7ee081';
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText(banner.gain, FIELD.width / 2, 208);
    ctx.restore();
  }

  function drawScanPrompt(state) {
    const ship = state.ship;
    for (const planet of state.planets) {
      if (planet.charted) continue;
      const d = Math.hypot(ship.x - planet.x, ship.y - planet.y) - planet.radius;
      if (d < 90) {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#0a0f1c';
        ctx.fillRect(430, 668, 420, 34);
        ctx.strokeStyle = PALETTE.accent;
        ctx.strokeRect(431, 669, 418, 32);
        ctx.fillStyle = PALETTE.accent;
        ctx.font = `600 16px ${FONT}`;
        ctx.fillText(`SPACE — SCAN ${planet.name.toUpperCase()}`, 640, 691);
        return;
      }
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText('Fly with ↑ / W to thrust, ← → to turn · SPACE to scan · P to pause · R to restart', 640, 712);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(5, 7, 15, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `700 64px ${FONT}`;
    ctx.fillText('STARLIGHT', FIELD.width / 2, 250);
    ctx.fillText('CARTOGRAPHER', FIELD.width / 2, 320);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `20px ${FONT}`;
    ctx.fillText('Pilot a survey ship. Chart all 8 worlds. Mind your fuel.', FIELD.width / 2, 366);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    ctx.fillText('↑ / W thrust · ← → turn · SPACE scan · P pause · R restart', FIELD.width / 2, 410);
    ctx.fillText('Dock at Haven Depot or grab fuel pods to refuel. Beware asteroids and Durnak’s heat.', FIELD.width / 2, 436);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `600 22px ${FONT}`;
    ctx.fillText('— Press ENTER or click to launch —', FIELD.width / 2, 500);
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `15px ${FONT}`;
      ctx.fillText(`Best survey score: ${best}`, FIELD.width / 2, 540);
    }
  }

  function drawOverlay(title, sub) {
    ctx.fillStyle = 'rgba(5, 7, 15, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 48px ${FONT}`;
    ctx.fillText(title, FIELD.width / 2, 330);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `18px ${FONT}`;
    ctx.fillText(sub, FIELD.width / 2, 372);
  }

  function drawEnd(state, best, won) {
    ctx.fillStyle = 'rgba(5, 7, 15, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = won ? PALETTE.accent : PALETTE.danger;
    ctx.font = `700 52px ${FONT}`;
    ctx.fillText(won ? 'SURVEY COMPLETE!' : 'MISSION OVER', FIELD.width / 2, 280);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `19px ${FONT}`;
    ctx.fillText(
      won ? 'Every world charted. The star map is yours.' : state.overReason,
      FIELD.width / 2, 326,
    );
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `17px ${FONT}`;
    ctx.fillText(`Score ${state.score} · Charted ${state.charted} / 8 · Best ${Math.max(best, state.score)}`, FIELD.width / 2, 366);
    const resources = Object.entries(state.resources).map(([name, value]) => `${name} ${value}`);
    ctx.fillText(resources.length ? `Collected: ${resources.join(' · ')}` : 'No resources collected.', FIELD.width / 2, 396);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `600 20px ${FONT}`;
    ctx.fillText('— Press R or click to fly again —', FIELD.width / 2, 452);
  }

  return { draw };
}
