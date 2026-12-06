// The Kestrel Reach itself: seven worlds, a home anchorage, an asteroid belt and stray signal
// caches, all placed by a seed. The world owns the mission state and advances it one fixed step
// at a time; it never touches the DOM or the canvas.
import { MISSION, SCAN, SCORE, SHIP, WORLD } from './config.js';
import { createRandom, pick, rangeInt } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_DISCOVERY = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_WIN = 8;
export const EVENT_DOCKED = 16;

export const KIND_HELIUM = 'helium';
export const KIND_TITANIUM = 'titanium';
export const KIND_RELIC = 'relic';

/** The seven worlds of the Reach, in the order the log counts them. */
export const WORLDS = [
  { id: 'threnody', name: 'Threnody', kind: KIND_HELIUM, x: 1500, y: 3300, radius: 92, color: '#a8d8f0', deep: '#3d6f92', blurb: 'a locked ice world; its glaciers hide helium-3 pockets under blue pressure ridges', yield: 14 },
  { id: 'emberwake', name: 'Emberwake', kind: KIND_TITANIUM, x: 2700, y: 800, radius: 78, color: '#ff9a4d', deep: '#8a2f14', blurb: 'a volcanic ember-world; titanium veins cool in its lava fields', yield: 11 },
  { id: 'velas-tear', name: "Vela's Tear", kind: KIND_HELIUM, x: 4400, y: 1100, radius: 148, color: '#7fd8c8', deep: '#1d5f66', blurb: 'a ringed gas giant weeping helium-3 from its upper storms', yield: 18, ring: true },
  { id: 'hollow-choir', name: 'The Hollow Choir', kind: KIND_RELIC, x: 5600, y: 2600, radius: 62, color: '#c9b8f2', deep: '#4a3a78', blurb: 'a dead ring-station humming one note; something aboard still answers a scan', yield: 1 },
  { id: 'brighthollow', name: 'Brighthollow', kind: KIND_RELIC, x: 5200, y: 4000, radius: 100, color: '#e8c877', deep: '#8a6a2a', blurb: 'a desert of glass dunes and buried ruins; the sand keeps old machines', yield: 1 },
  { id: 'nadir-deep', name: 'Nadir Deep', kind: KIND_TITANIUM, x: 2200, y: 4100, radius: 108, color: '#4d8fd8', deep: '#123a6e', blurb: 'an ocean world with no shore; titanium nodules rest on its black floor', yield: 12 },
  { id: 'sable-verge', name: 'Sable Verge', kind: KIND_HELIUM, x: 6100, y: 1300, radius: 66, color: '#b8a8d8', deep: '#3a2f5e', blurb: 'a rogue planetoid adrift from its star; its dark ice still holds helium-3', yield: 12 },
  { id: 'anchorage', name: 'Meridian Anchorage', kind: 'station', x: 900, y: 900, radius: 70, color: '#ffd27a', deep: '#8a6a2a', blurb: 'home station; dock here to refuel and repair before the next leg', yield: 0 },
];

const CACHE_COUNT = 9;

/** Build a fresh sector from `seed`: stars, nebulae, asteroids and signal caches. */
export function buildSector(seed) {
  const random = createRandom(seed);
  const stars = [];
  for (let i = 0; i < 2200; i += 1) {
    stars.push({ x: random() * WORLD.width, y: random() * WORLD.height, r: 0.6 + random() * 1.9, layer: 1 + Math.floor(random() * 3), tw: random() * Math.PI * 2 });
  }
  const nebulae = [];
  const nebulaColors = ['rgba(90, 60, 160, 0.20)', 'rgba(30, 110, 130, 0.19)', 'rgba(160, 70, 90, 0.16)', 'rgba(60, 90, 180, 0.18)'];
  for (let i = 0; i < 14; i += 1) {
    nebulae.push({ x: random() * WORLD.width, y: random() * WORLD.height, r: 420 + random() * 520, color: pick(random, nebulaColors) });
  }
  const asteroids = [];
  for (let i = 0; i < 90; i += 1) {
    const angle = random() * Math.PI * 2;
    const dist = 1350 + random() * 520;
    asteroids.push({
      x: 3600 + Math.cos(angle) * dist, y: 2400 + Math.sin(angle) * dist * 0.82,
      r: 10 + random() * 22, spin: (random() - 0.5) * 0.6, rot: random() * Math.PI * 2,
    });
  }
  for (let i = 0; i < 26; i += 1) {
    asteroids.push({ x: 300 + random() * (WORLD.width - 600), y: 300 + random() * (WORLD.height - 600), r: 9 + random() * 18, spin: (random() - 0.5) * 0.6, rot: random() * Math.PI * 2 });
  }
  const caches = [];
  for (let i = 0; i < CACHE_COUNT; i += 1) {
    caches.push({ x: 500 + random() * (WORLD.width - 1000), y: 500 + random() * (WORLD.height - 1000), taken: false, value: rangeInt(random, 15, 40) });
  }
  return { seed, stars, nebulae, asteroids, caches, star: { x: 3600, y: 2400, radius: 210 } };
}

export function createWorld(seed) {
  const sector = buildSector(seed);
  return {
    sector,
    state: freshState(),
    reset() {
      this.state = freshState();
    },
    step(dt, input, autopilot) {
      return stepWorld(this, dt, input, autopilot);
    },
  };
}

function freshState() {
  return {
    time: 0,
    /** False on the title screen: the mission clock only runs once the Lantern launches. */
    started: false,
    /** Set once when the tank first runs dry, so the trickle warning logs a single time. */
    fuelWarned: false,
    ship: { x: 900, y: 1080, vx: 0, vy: 0, angle: -Math.PI / 2, fuel: SHIP.fuelMax, hull: SHIP.hullMax, thrusting: false },
    helium: 0,
    titanium: 0,
    relics: 0,
    credits: MISSION.startCredits,
    surveyed: {},
    scan: null,
    waypoint: null,
    targetId: null,
    /** A detour point around the asteroid belt the autopilot is currently flying to, if any. */
    detour: null,
    /** The last mission time an asteroid strike was logged, so the log is not one long wail. */
    lastHitLog: -100,
    /** The last mission time a docking was logged; a ship bobbing on the dock edge logs once. */
    lastDockLog: -100,
    docked: false,
    log: [],
    score: 0,
    over: false,
    won: false,
    reason: '',
    best: 0,
  };
}

/** Format mission time as "SOL n · mm:ss". */
export function missionClock(seconds) {
  const sol = 1 + Math.floor(seconds / MISSION.solSeconds);
  const within = Math.floor(seconds % MISSION.solSeconds);
  return `SOL ${sol} · ${String(Math.floor(within / 60)).padStart(2, '0')}:${String(within % 60).padStart(2, '0')}`;
}

export function surveyedCount(state) {
  return WORLDS.filter((w) => w.kind !== 'station' && state.surveyed[w.id]).length;
}

export function surveyableCount() {
  return WORLDS.filter((w) => w.kind !== 'station').length;
}

function addLog(state, text, discovery) {
  state.log.push({ time: missionClock(state.time), text, discovery: Boolean(discovery) });
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

/** Write one line into the survey log from outside the step (openings, staged scenes). */
export function logEntry(worldObj, text, discovery) {
  addLog(worldObj.state, text, discovery);
}

function nearestWorld(state, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const world of WORLDS) {
    const d = Math.hypot(world.x - x, world.y - y) - world.radius;
    if (d < bestDist) {
      bestDist = d;
      best = world;
    }
  }
  return { world: best, dist: bestDist };
}

function finishScan(world, state, worldObj) {
  const target = WORLDS.find((w) => w.id === world.id);
  state.surveyed[target.id] = true;
  state.score += SCORE.survey;
  let gained = '';
  if (target.kind === KIND_HELIUM) {
    state.helium += target.yield;
    state.score += SCORE.helium * target.yield;
    gained = `+${target.yield} Helium-3`;
  } else if (target.kind === KIND_TITANIUM) {
    state.titanium += target.yield;
    state.score += SCORE.titanium * target.yield;
    gained = `+${target.yield} titanium`;
  } else if (target.kind === KIND_RELIC) {
    state.relics += target.yield;
    state.score += SCORE.relic * target.yield;
    gained = `+${target.yield} relic recovered`;
  }
  addLog(state, `<b>${target.name}</b> surveyed — ${target.blurb}. ${gained}.`, true);
  state.scan = null;
  if (surveyedCount(state) >= surveyableCount()) {
    state.won = true;
    state.over = true;
    state.reason = 'All seven worlds charted. The Lantern turns for home with a full survey.';
    addLog(state, '<b>Survey complete.</b> Seven worlds charted — the Reach is mapped.', true);
    return EVENT_WIN | EVENT_DISCOVERY;
  }
  return EVENT_DISCOVERY;
}

/** One fixed step of the mission. `input` is {thrust, brake, left, right, scan}; `autopilot` may steer instead. */
function stepWorld(worldObj, dt, input, autopilot) {
  const state = worldObj.state;
  if (state.over) return EVENT_NONE;
  let events = EVENT_NONE;
  if (state.started) state.time += dt;
  const ship = state.ship;

  if (state.started && state.time >= MISSION.sols * MISSION.solSeconds) {
    state.over = true;
    state.reason = `Twelve sols spent. ${surveyedCount(state)} of ${surveyableCount()} worlds charted — the Reach keeps the rest.`;
    addLog(state, '<b>Mission clock expired.</b> The survey ends where it stands.', false);
    return EVENT_OVER;
  }

  const drive = autopilot ? autopilot(state) : input;
  const turning = (drive.left ? -1 : 0) + (drive.right ? 1 : 0);
  ship.angle += turning * SHIP.turn * dt;

  const wantThrust = drive.thrust && ship.fuel > 0;
  const wantBrake = drive.brake;
  if (wantThrust) {
    ship.vx += Math.cos(ship.angle) * SHIP.accel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.accel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.thrustFuelPerSec * dt);
    ship.thrusting = true;
  } else {
    ship.thrusting = false;
  }
  if (wantBrake) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const cut = Math.min(speed, SHIP.brake * dt);
      ship.vx -= (ship.vx / speed) * cut;
      ship.vy -= (ship.vy / speed) * cut;
    }
  }
  // An empty tank is never a dead end: the emergency solar trickle refills a little fuel,
  // so the Lantern can always limp home in short bursts.
  if (ship.fuel <= 0 && !state.docked) {
    if (!state.fuelWarned) {
      state.fuelWarned = true;
      addLog(state, 'Fuel empty — emergency solar trickle engaged. Thrust in short bursts to reach the Anchorage.');
    }
    ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + MISSION.trickleRate * dt);
  }
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(40, Math.min(WORLD.width - 40, ship.x));
  ship.y = Math.max(40, Math.min(WORLD.height - 40, ship.y));

  // Docking at the Anchorage refuels and repairs while the ship holds still nearby.
  const station = WORLDS.find((w) => w.id === 'anchorage');
  const stationDist = Math.hypot(station.x - ship.x, station.y - ship.y);
  const wasDocked = state.docked;
  state.docked = stationDist < MISSION.dockRadius && speed < 60;
  if (state.docked) {
    if (!wasDocked && state.time - state.lastDockLog > 10) {
      state.lastDockLog = state.time;
      addLog(state, 'Docked at <b>Meridian Anchorage</b> — refuelling and repairs under way.');
      events |= EVENT_DOCKED;
    }
    ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + MISSION.refuelRate * dt);
    if (ship.hull < SHIP.hullMax && state.credits > 0) {
      const fix = Math.min(MISSION.repairRate * dt, SHIP.hullMax - ship.hull, state.credits / MISSION.repairCostPerHull);
      ship.hull += fix;
      state.credits -= fix * MISSION.repairCostPerHull;
    }
  }

  // Scanning: hold near a world and the survey runs to completion.
  if (state.scan) {
    const target = WORLDS.find((w) => w.id === state.scan.id);
    const d = Math.hypot(target.x - ship.x, target.y - ship.y);
    if (d > SCAN.range + target.radius) {
      state.scan = null;
      addLog(state, `Scan of <b>${target.name}</b> broken — drifted out of range.`);
    } else {
      state.scan.progress += dt / SCAN.seconds;
      if (state.scan.progress >= 1) events |= finishScan(target, state, worldObj);
    }
  } else if (drive.scan) {
    const { world, dist } = nearestWorld(state, ship.x, ship.y);
    if (world && world.kind !== 'station' && !state.surveyed[world.id] && dist < SCAN.range && ship.fuel >= SHIP.scanFuelCost) {
      ship.fuel -= SHIP.scanFuelCost;
      state.scan = { id: world.id, progress: 0 };
    }
  }

  // Planet contact: a soft bounce, no damage — the worlds are the goal, not the hazard.
  for (const world of WORLDS) {
    const d = Math.hypot(world.x - ship.x, world.y - ship.y);
    const min = world.radius + SHIP.radius;
    if (d < min && d > 0.01) {
      const nx = (ship.x - world.x) / d;
      const ny = (ship.y - world.y) / d;
      ship.x = world.x + nx * min;
      ship.y = world.y + ny * min;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= 1.6 * into * nx;
        ship.vy -= 1.6 * into * ny;
      }
    }
  }

  // Asteroids: a hard hit costs hull and knocks the ship away.
  for (const rock of worldObj.sector.asteroids) {
    const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    const min = rock.r + SHIP.radius;
    if (d < min && d > 0.01) {
      const nx = (ship.x - rock.x) / d;
      const ny = (ship.y - rock.y) / d;
      ship.x = rock.x + nx * min;
      ship.y = rock.y + ny * min;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= 1.8 * into * nx;
        ship.vy -= 1.8 * into * ny;
        ship.hull = Math.max(0, ship.hull - 9);
        if (state.time - state.lastHitLog > 8) {
          state.lastHitLog = state.time;
          addLog(state, 'Asteroid strike — hull down. The belt does not forgive a straight line.');
        }
        events |= EVENT_HIT;
        if (ship.hull <= 0) {
          state.over = true;
          state.reason = 'Hull breached in the asteroid belt. The Lantern is lost with her survey.';
          addLog(state, '<b>Hull lost.</b> The Lantern breaks up among the rocks.', false);
          return events | EVENT_OVER;
        }
      }
    }
  }

  // Signal caches: fly through one to pick up its credits.
  for (const cache of worldObj.sector.caches) {
    if (cache.taken) continue;
    if (Math.hypot(cache.x - ship.x, cache.y - ship.y) < 34) {
      cache.taken = true;
      state.credits += cache.value;
      state.score += SCORE.credit * cache.value;
      addLog(state, `Signal cache recovered — <b>+${cache.value} credits</b> of lost survey data.`, true);
      events |= EVENT_DISCOVERY;
    }
  }

  return events;
}

/** The nearest unsurveyed world to the ship, for the autopilot and the hint line. */
export function nearestUnsurveyed(state) {
  let best = null;
  let bestDist = Infinity;
  for (const world of WORLDS) {
    if (world.kind === 'station' || state.surveyed[world.id]) continue;
    const d = Math.hypot(world.x - state.ship.x, world.y - state.ship.y);
    if (d < bestDist) {
      bestDist = d;
      best = world;
    }
  }
  return best;
}
