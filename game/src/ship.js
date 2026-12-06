// Steering the Lantern: turn toward a point, thrust when the nose is near it, and the full
// autopilot the click-to-fly control and the screenshot scenes both use.
import { MISSION, SCAN, SHIP } from './config.js';
import { WORLDS, nearestUnsurveyed } from './world.js';

/** Turn and thrust flags that steer `ship` toward (tx, ty). */
export function steerToward(ship, tx, ty) {
  const want = Math.atan2(ty - ship.y, tx - ship.x);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const dist = Math.hypot(tx - ship.x, ty - ship.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  const stopAt = 60 + speed * 0.55;
  return {
    thrust: Math.abs(diff) < 0.6 && dist > stopAt && ship.fuel > 0,
    brake: dist <= stopAt && speed > 40,
    left: diff < -0.08,
    right: diff > 0.08,
    scan: false,
  };
}

/** Kestrel's asteroid belt is an ellipse around the star; this is its shape for routing. */
const BELT = { x: 3600, y: 2400, rx: 1900, ry: 1560 };

/** How deep inside the belt ellipse a point is: 1 on its rim, below 1 inside it. */
function beltDepth(x, y) {
  const dx = (x - BELT.x) / BELT.rx;
  const dy = (y - BELT.y) / BELT.ry;
  return Math.sqrt(dx * dx + dy * dy);
}

/** True when the straight leg from the ship to (tx, ty) would cross the belt's rocks. */
function legCrossesBelt(ship, tx, ty) {
  for (let i = 1; i < 12; i += 1) {
    const t = i / 12;
    const depth = beltDepth(ship.x + (tx - ship.x) * t, ship.y + (ty - ship.y) * t);
    if (depth > 0.72 && depth < 1.32) return true;
  }
  return false;
}

/** A point outside the belt on the far side of the leg's midpoint, to fly around the rocks. */
function beltDetour(ship, tx, ty) {
  const mx = (ship.x + tx) / 2;
  const my = (ship.y + ty) / 2;
  let dx = mx - BELT.x;
  let dy = my - BELT.y;
  const len = Math.hypot(dx, dy) || 1;
  dx /= len;
  dy /= len;
  const rim = 1 / Math.sqrt((dx * dx) / (BELT.rx * BELT.rx) + (dy * dy) / (BELT.ry * BELT.ry));
  let px = BELT.x + dx * rim * 1.45;
  let py = BELT.y + dy * rim * 1.45;
  px = Math.max(120, Math.min(7080, px));
  py = Math.max(120, Math.min(4680, py));
  return { x: px, y: py };
}

/**
 * The autopilot: scan when a world is in range, fly to the nearest unsurveyed world, and run
 * for the Anchorage when fuel runs low. It routes around the asteroid belt instead of through
 * it, and says which world it is flying to. Returns the same input shape the keyboard produces.
 */
export function autopilot(state) {
  const ship = state.ship;
  if (state.scan) return { thrust: false, brake: true, left: false, right: false, scan: false };
  const station = WORLDS.find((w) => w.id === 'anchorage');
  const stationDist = Math.hypot(station.x - ship.x, station.y - ship.y);
  if (state.docked && ship.fuel < SHIP.fuelMax - 1) {
    // Hold at the Anchorage until the tank is full: leaving half-fuelled strands the run.
    return { thrust: false, brake: true, left: false, right: false, scan: false };
  }
  if (ship.fuel < 30 && stationDist > MISSION.dockRadius) {
    state.targetId = 'anchorage';
    return steerToward(ship, station.x, station.y + 190);
  }
  const target = nearestUnsurveyed(state);
  if (!target) return { thrust: false, brake: true, left: false, right: false, scan: false };
  state.targetId = target.id;
  const d = Math.hypot(target.x - ship.x, target.y - ship.y);
  if (d < target.radius + SCAN.range - 30) {
    return { thrust: false, brake: true, left: false, right: false, scan: true };
  }
  // Approach from a standoff point so the scan starts at a comfortable distance.
  const approach = 1 - (target.radius + SCAN.range - 60) / Math.max(1, d);
  const ax = ship.x + (target.x - ship.x) * approach;
  const ay = ship.y + (target.y - ship.y) * approach;
  if (state.detour) {
    if (state.detour.for !== target.id) state.detour = null;
    else if (Math.hypot(state.detour.x - ship.x, state.detour.y - ship.y) < 90) state.detour = null;
    else return steerToward(ship, state.detour.x, state.detour.y);
  }
  if (legCrossesBelt(ship, ax, ay) && beltDepth(ship.x, ship.y) > 1.35) {
    // Only detour when the ship is still outside the belt and the detour is a real leg:
    // a ship already among the rocks, or nearly at the rim point, just flies direct.
    const point = beltDetour(ship, ax, ay);
    if (Math.hypot(point.x - ship.x, point.y - ship.y) > 250) {
      state.detour = { x: point.x, y: point.y, for: target.id };
      return steerToward(ship, point.x, point.y);
    }
  }
  return steerToward(ship, ax, ay);
}
