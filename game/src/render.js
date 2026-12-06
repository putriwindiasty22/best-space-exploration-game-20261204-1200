// Painting the Reach: the starfield, the worlds, the Lantern herself, and the console panels
// around the canvas. The renderer never changes the world — it only shows it.
import { WORLD } from './config.js';
import { WORLDS, missionClock, surveyedCount, surveyableCount } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function planetSurface(ctx, world, time) {
  const g = ctx.createRadialGradient(
    world.x - world.radius * 0.35, world.y - world.radius * 0.4, world.radius * 0.1,
    world.x, world.y, world.radius,
  );
  g.addColorStop(0, world.color);
  g.addColorStop(0.75, world.deep);
  g.addColorStop(1, '#05070d');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(world.x, world.y, world.radius, 0, Math.PI * 2);
  ctx.fill();
  // Surface marks: a few darker patches seeded by the world's own position, so each world
  // keeps its face from frame to frame.
  ctx.save();
  ctx.beginPath();
  ctx.arc(world.x, world.y, world.radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  for (let i = 0; i < 5; i += 1) {
    const a = (world.x * 0.13 + i * 1.7) % (Math.PI * 2);
    const d = world.radius * (0.25 + ((i * 37) % 50) / 100);
    ctx.beginPath();
    ctx.arc(world.x + Math.cos(a) * d, world.y + Math.sin(a) * d, world.radius * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
  if (world.id === 'velas-tear') {
    ctx.strokeStyle = 'rgba(220, 240, 235, 0.55)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(world.x, world.y, world.radius * 1.7, world.radius * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(220, 240, 235, 0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(world.x, world.y, world.radius * 1.95, world.radius * 0.5, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  // Name tag under the world, and a tick when it is surveyed.
  ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(223, 232, 242, 0.9)';
  ctx.fillText(world.name.toUpperCase(), world.x, world.y + world.radius + 22);
  if (world.kind !== 'station') {
    ctx.fillStyle = '#7be3c3';
    ctx.font = '11px "Segoe UI", Arial, sans-serif';
  }
}

function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flicker = 16 + Math.sin(time * 40) * 5;
    const flame = ctx.createLinearGradient(-12, 0, -12 - flicker, 0);
    flame.addColorStop(0, 'rgba(255, 210, 122, 0.95)');
    flame.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - flicker, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8eef5';
  ctx.strokeStyle = '#ffd27a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -10);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-12, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#57c8ff';
  ctx.beginPath();
  ctx.arc(5, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function createRenderer(canvas, minimap) {
  const ctx = canvas.getContext('2d');
  const mapCtx = minimap.getContext('2d');
  let viewW = 0;
  let viewH = 0;
  let dpr = 1;
  /** The state of the last frame drawn: the camera for click mapping follows the last paint. */
  let lastState = null;
  let lastScreen = SCREEN_PLAY;

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  function camera(state, screen) {
    const ship = state.ship;
    // On the title screen the card covers the middle of the frame, so the camera looks a little
    // past and above the ship: the Lantern and the Anchorage sit in the open strip left of it.
    const lookX = screen === SCREEN_TITLE ? ship.x + 500 : ship.x;
    const lookY = screen === SCREEN_TITLE ? ship.y - 150 : ship.y;
    const x = Math.max(viewW / 2, Math.min(WORLD.width - viewW / 2, lookX));
    const y = Math.max(viewH / 2, Math.min(WORLD.height - viewH / 2, lookY));
    return { x: x - viewW / 2, y: y - viewH / 2 };
  }

  function drawWorld(worldObj, state, screen) {
    lastState = state;
    lastScreen = screen;
    const cam = camera(state, screen);
    const time = state.time;
    const grad = ctx.createLinearGradient(0, 0, 0, viewH);
    grad.addColorStop(0, '#070b18');
    grad.addColorStop(1, '#04060c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);

    const sector = worldObj.sector;
    for (const nebula of sector.nebulae) {
      const nx = nebula.x - cam.x * 0.85;
      const ny = nebula.y - cam.y * 0.85;
      const g = ctx.createRadialGradient(nx, ny, 0, nx, ny, nebula.r);
      g.addColorStop(0, nebula.color);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(nx, ny, nebula.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const star of sector.stars) {
      const px = star.x - cam.x * (0.55 + star.layer * 0.12);
      const py = star.y - cam.y * (0.55 + star.layer * 0.12);
      if (px < -4 || px > viewW + 4 || py < -4 || py > viewH + 4) continue;
      const twinkle = 0.55 + 0.45 * Math.sin(time * 1.5 + star.tw);
      ctx.fillStyle = `rgba(230, 240, 255, ${0.4 + 0.6 * twinkle})`;
      ctx.beginPath();
      ctx.arc(px, py, star.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    // Kestrel, the Reach's star, burning at the centre of the map.
    const sun = sector.star;
    const glow = ctx.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, sun.radius * 2.6);
    glow.addColorStop(0, 'rgba(255, 214, 130, 0.5)');
    glow.addColorStop(0.4, 'rgba(255, 160, 60, 0.16)');
    glow.addColorStop(1, 'rgba(255, 160, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, sun.radius * 2.6, 0, Math.PI * 2);
    ctx.fill();
    const core = ctx.createRadialGradient(sun.x - 40, sun.y - 50, 10, sun.x, sun.y, sun.radius);
    core.addColorStop(0, '#fff6d8');
    core.addColorStop(0.6, '#ffc46b');
    core.addColorStop(1, '#e07b2e');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, sun.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 214, 130, 0.9)';
    ctx.fillText('KESTREL', sun.x, sun.y + sun.radius + 22);

    for (const world of WORLDS) {
      if (world.id === 'anchorage') {
        ctx.save();
        ctx.translate(world.x, world.y);
        ctx.rotate(Math.sin(time * 0.4) * 0.08);
        ctx.strokeStyle = '#ffd27a';
        ctx.lineWidth = 3;
        ctx.strokeRect(-46, -14, 92, 28);
        ctx.fillStyle = '#ffd27a';
        ctx.fillRect(-14, -30, 28, 16);
        ctx.fillStyle = 'rgba(255, 210, 122, 0.25)';
        ctx.beginPath();
        ctx.arc(0, 0, 70, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255, 210, 122, 0.95)';
        ctx.fillText('MERIDIAN ANCHORAGE', world.x, world.y + 96);
        ctx.fillStyle = '#7be3c3';
        ctx.font = '11px "Segoe UI", Arial, sans-serif';
        ctx.fillText('DOCK · REFUEL · REPAIR', world.x, world.y + 114);
      } else {
        planetSurface(ctx, world, time);
        if (state.surveyed[world.id]) {
          ctx.strokeStyle = '#7be3c3';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(world.x, world.y, world.radius + 10, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#7be3c3';
          ctx.font = '600 12px "Segoe UI", Arial, sans-serif';
          ctx.fillText('✓ SURVEYED', world.x, world.y + world.radius + 40);
        }
      }
    }

    for (const rock of sector.asteroids) {
      ctx.save();
      ctx.translate(rock.x, rock.y);
      ctx.rotate(rock.rot + time * rock.spin);
      ctx.fillStyle = '#6b7280';
      ctx.strokeStyle = '#9aa3b2';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        const rr = rock.r * (0.75 + ((i * 53) % 40) / 100);
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    for (const cache of sector.caches) {
      if (cache.taken) continue;
      const pulse = 0.6 + 0.4 * Math.sin(time * 3 + cache.x);
      ctx.strokeStyle = `rgba(127, 216, 200, ${pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cache.x, cache.y, 12 + Math.sin(time * 3) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(127, 216, 200, ${pulse})`;
      ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('◆', cache.x, cache.y + 5);
    }

    const ship = state.ship;
    if (state.waypoint) {
      ctx.strokeStyle = 'rgba(143, 216, 255, 0.55)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(state.waypoint.x, state.waypoint.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.save();
      ctx.translate(state.waypoint.x, state.waypoint.y);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = '#8fd8ff';
      ctx.lineWidth = 2;
      ctx.strokeRect(-8, -8, 16, 16);
      ctx.restore();
    }

    if (state.scan) {
      const target = WORLDS.find((w) => w.id === state.scan.id);
      const sweep = state.scan.progress * Math.PI * 2;
      ctx.strokeStyle = '#ffd27a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(target.x, target.y, target.radius + 22, -Math.PI / 2, -Math.PI / 2 + sweep);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 210, 122, 0.35)';
      ctx.beginPath();
      ctx.arc(ship.x, ship.y, 26, 0, Math.PI * 2);
      ctx.stroke();
    }

    drawShip(ctx, ship, time);
    ctx.restore();

    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(3, 6, 12, 0.22)';
      ctx.fillRect(0, 0, viewW, viewH);
    }
    drawMinimap(worldObj, state);
  }

  function drawMinimap(worldObj, state) {
    const w = minimap.width;
    const h = minimap.height;
    const sx = w / WORLD.width;
    const sy = h / WORLD.height;
    mapCtx.clearRect(0, 0, w, h);
    mapCtx.fillStyle = 'rgba(10, 20, 36, 0.9)';
    mapCtx.fillRect(0, 0, w, h);
    mapCtx.fillStyle = '#ffcf7d';
    mapCtx.beginPath();
    mapCtx.arc(worldObj.sector.star.x * sx, worldObj.sector.star.y * sy, 5, 0, Math.PI * 2);
    mapCtx.fill();
    for (const world of WORLDS) {
      mapCtx.fillStyle = state.surveyed[world.id] ? '#7be3c3' : world.color;
      mapCtx.beginPath();
      mapCtx.arc(world.x * sx, world.y * sy, world.id === 'anchorage' ? 4 : 3.5, 0, Math.PI * 2);
      mapCtx.fill();
    }
    mapCtx.strokeStyle = '#8fd8ff';
    mapCtx.lineWidth = 1.5;
    mapCtx.strokeRect(0.5, 0.5, w - 1, h - 1);
    const ship = state.ship;
    mapCtx.save();
    mapCtx.translate(ship.x * sx, ship.y * sy);
    mapCtx.rotate(ship.angle);
    mapCtx.fillStyle = '#ffffff';
    mapCtx.beginPath();
    mapCtx.moveTo(7, 0);
    mapCtx.lineTo(-5, -4);
    mapCtx.lineTo(-5, 4);
    mapCtx.closePath();
    mapCtx.fill();
    mapCtx.restore();
  }

  return {
    draw(worldObj, state, screen) {
      drawWorld(worldObj, state, screen);
    },
    /** Screen pixels to world coordinates, for click-to-fly. */
    toWorld(screenX, screenY) {
      if (!lastState) return { x: screenX, y: screenY };
      const cam = camera(lastState, lastScreen);
      return { x: screenX + cam.x, y: screenY + cam.y };
    },
    resize,
  };
}

// The HUD is DOM, updated from the state each frame; only changed text is rewritten.
export function createHud() {
  const els = {
    clock: document.getElementById('hud-clock'),
    score: document.getElementById('hud-score'),
    surveyed: document.getElementById('hud-surveyed'),
    fuel: document.getElementById('meter-fuel'),
    fuelNum: document.getElementById('fuel-num'),
    hull: document.getElementById('meter-hull'),
    hullNum: document.getElementById('hull-num'),
    helium: document.getElementById('res-helium'),
    titanium: document.getElementById('res-titanium'),
    relics: document.getElementById('res-relics'),
    credits: document.getElementById('res-credits'),
    target: document.getElementById('target-line'),
    scan: document.getElementById('scan-line'),
    warn: document.getElementById('warn-line'),
    log: document.getElementById('log-list'),
    scanButton: document.getElementById('scan-button'),
    dockButton: document.getElementById('dock-button'),
    status: document.getElementById('status'),
  };
  let lastLogLength = -1;
  let lastTarget = '';

  function setText(el, value) {
    if (el && el.textContent !== value) el.textContent = value;
  }

  return {
    els,
    show() {
      for (const id of ['hud-top', 'panel-left', 'panel-log', 'minimap', 'panel-bottom']) {
        document.getElementById(id).hidden = false;
      }
    },
    hide() {
      for (const id of ['hud-top', 'panel-left', 'panel-log', 'minimap', 'panel-bottom']) {
        document.getElementById(id).hidden = true;
      }
    },
    update(state, scanInfo) {
      setText(els.clock, missionClock(state.time));
      setText(els.score, `SCORE ${state.score}`);
      setText(els.surveyed, `SURVEYED ${surveyedCount(state)}/${surveyableCount()}`);
      els.fuel.style.width = `${state.ship.fuel}%`;
      els.fuel.classList.toggle('low', state.ship.fuel < 25);
      setText(els.fuelNum, String(Math.round(state.ship.fuel)));
      els.hull.style.width = `${state.ship.hull}%`;
      els.hull.classList.toggle('low', state.ship.hull < 30);
      setText(els.hullNum, String(Math.round(state.ship.hull)));
      setText(els.helium, String(state.helium));
      setText(els.titanium, String(state.titanium));
      setText(els.relics, String(state.relics));
      setText(els.credits, String(Math.floor(state.credits)));
      let targetText = 'No target — click a world to set course';
      if (state.targetId) {
        const world = WORLDS.find((w) => w.id === state.targetId);
        targetText = world ? `Course set: ${world.name}${state.surveyed[world.id] ? ' (surveyed)' : ''}` : targetText;
      } else if (state.waypoint) {
        targetText = 'Course set: open space';
      }
      if (state.docked) targetText = 'Docked at Meridian Anchorage — refuelling…';
      if (targetText !== lastTarget) {
        setText(els.target, targetText);
        lastTarget = targetText;
      }
      setText(els.scan, scanInfo.reason);
      const warnings = [];
      if (state.ship.fuel < 25) warnings.push('LOW FUEL');
      if (state.ship.hull < 30) warnings.push('HULL CRITICAL');
      setText(els.warn, warnings.join(' · '));
      els.scanButton.disabled = !scanInfo.ready;
      els.dockButton.hidden = !state.docked;
      if (state.log.length !== lastLogLength) {
        lastLogLength = state.log.length;
        els.log.innerHTML = state.log.slice(-14).map((entry) =>
          `<li class="${entry.discovery ? 'discovery' : ''}"><span class="log-time">${entry.time}</span>${entry.text}</li>`).join('');
        els.log.scrollTop = els.log.scrollHeight;
        const last = state.log[state.log.length - 1];
        if (last) setText(els.status, last.text.replace(/<[^>]+>/g, ''));
      }
    },
  };
}
