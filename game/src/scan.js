// Scanning: what the SCAN button and the E key can do from where the ship is right now.
import { SCAN } from './config.js';
import { WORLDS } from './world.js';

/** The world a scan would start on, or null with the reason it cannot start. */
export function scanTarget(state) {
  if (state.scan) {
    const world = WORLDS.find((w) => w.id === state.scan.id);
    return { world, ready: true, scanning: true, reason: `Scanning ${world.name}… ${Math.round(state.scan.progress * 100)}%` };
  }
  let best = null;
  let bestDist = Infinity;
  for (const world of WORLDS) {
    if (world.kind === 'station') continue;
    const d = Math.hypot(world.x - state.ship.x, world.y - state.ship.y) - world.radius;
    if (d < bestDist) {
      bestDist = d;
      best = world;
    }
  }
  if (!best) return { world: null, ready: false, scanning: false, reason: '' };
  if (state.surveyed[best.id]) return { world: best, ready: false, scanning: false, reason: `${best.name} already surveyed` };
  if (bestDist > SCAN.range) {
    const eta = Math.max(1, Math.round(bestDist / 300));
    return { world: best, ready: false, scanning: false, reason: `${best.name} ${Math.round(bestDist)} away — about ${eta}s at cruise` };
  }
  if (state.ship.fuel < 3) return { world: best, ready: false, scanning: false, reason: 'Not enough fuel to run a scan' };
  return { world: best, ready: true, scanning: false, reason: `${best.name} in range — press E or SCAN` };
}
