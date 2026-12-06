// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the sector. ?shot=start|play|end (with &seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom, hashSeed } from './random.js';
import { EVENT_DISCOVERY, EVENT_DOCKED, EVENT_HIT, EVENT_OVER, EVENT_WIN, createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, clickToWaypoint, createInput } from './input.js';
import { createAudio } from './audio.js';
import { autopilot, steerToward } from './ship.js';
import { scanTarget } from './scan.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, createHud, createRenderer } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = params.get('seed') ?? '';
const seedNumber = Number.parseInt(seedParam, 10);
const seed = Number.isInteger(seedNumber) && seedParam !== '' ? seedNumber
  : seedParam !== '' ? hashSeed(seedParam)
  : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const minimap = document.getElementById('minimap');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas, minimap);
const hud = createHud();
const input = createInput(canvas);
const audio = createAudio();

let screen = SCREEN_TITLE;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function showTitle() {
  screen = SCREEN_TITLE;
  document.getElementById('title-screen').hidden = false;
  document.getElementById('pause-screen').hidden = true;
  document.getElementById('end-screen').hidden = true;
  hud.hide();
}

function showEnd() {
  screen = SCREEN_OVER;
  hud.hide();
  const state = world.state;
  document.getElementById('end-title').textContent = state.won ? 'SURVEY COMPLETE' : 'MISSION OVER';
  document.getElementById('end-story').textContent = state.reason;
  const best = Math.max(readBest(), state.score);
  saveBest(best);
  document.getElementById('end-stats').innerHTML = [
    ['Worlds surveyed', `${Object.keys(state.surveyed).length} of 7`],
    ['Helium-3', String(state.helium)],
    ['Titanium', String(state.titanium)],
    ['Relics recovered', String(state.relics)],
    ['Credits', String(Math.floor(state.credits))],
    ['Final score', String(state.score)],
    ['Best score', String(best)],
    ['Mission time', `${Math.floor(state.time / 60)}m ${String(Math.floor(state.time % 60)).padStart(2, '0')}s`],
  ].map(([label, value]) => `<div>${label}<b>${value}</b></div>`).join('');
  document.getElementById('end-screen').hidden = false;
  hud.update(state, scanTarget(state));
  if (state.won) audio.win();
}

function startGame() {
  world.reset();
  world.state.best = readBest();
  world.state.started = true;
  document.getElementById('title-screen').hidden = true;
  document.getElementById('end-screen').hidden = true;
  document.getElementById('pause-screen').hidden = true;
  hud.show();
  screen = SCREEN_PLAY;
  audio.unlock();
  status.textContent = 'Launched from Meridian Anchorage. Survey all seven worlds.';
}

function runShot(name) {
  const scene = stageShot(name, world);
  world.state.best = readBest();
  hud.show();
  document.getElementById('title-screen').hidden = name !== 'start';
  document.getElementById('end-screen').hidden = name !== 'end';
  if (name === 'end') showEnd();
  let painted = 0;
  function paint() {
    renderer.draw(world, world.state, scene.screen);
    hud.update(world.state, scanTarget(world.state));
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function handleEvents(events) {
  if (events & EVENT_DISCOVERY) audio.discovery();
  if (events & EVENT_DOCKED) audio.dock();
  if (events & EVENT_HIT) audio.hit();
  if (events & EVENT_WIN) showEnd();
  else if (events & EVENT_OVER) showEnd();
}

function driveInput() {
  const state = world.state;
  const held = input.held;
  const manual = held.thrust || held.brake || held.left || held.right;
  if (manual) {
    state.waypoint = null;
    state.targetId = null;
    return { thrust: held.thrust, brake: held.brake, left: held.left, right: held.right, scan: held.scan };
  }
  if (state.waypoint) {
    const drive = steerToward(state.ship, state.waypoint.x, state.waypoint.y);
    drive.scan = held.scan;
    const dist = Math.hypot(state.waypoint.x - state.ship.x, state.waypoint.y - state.ship.y);
    if (dist < 70) {
      state.waypoint = null;
      state.targetId = null;
    }
    return drive;
  }
  return { thrust: false, brake: false, left: false, right: false, scan: held.scan };
}

function frame(now) {
  requestAnimationFrame(frame);
  const pressed = input.takePressed();
  if (pressed.has(ACTION_MUTE)) audio.toggleMute();
  if (screen === SCREEN_TITLE) {
    if (pressed.has(ACTION_CONFIRM)) startGame();
  } else if (screen === SCREEN_PLAY) {
    if (pressed.has(ACTION_PAUSE)) {
      screen = SCREEN_PAUSED;
      audio.setThrust(false);
      document.getElementById('pause-screen').hidden = false;
    }
  } else if (screen === SCREEN_PAUSED) {
    if (pressed.has(ACTION_PAUSE) || pressed.has(ACTION_CONFIRM)) {
      screen = SCREEN_PLAY;
      document.getElementById('pause-screen').hidden = true;
    }
  } else if (screen === SCREEN_OVER) {
    if (pressed.has(ACTION_RESTART) || pressed.has(ACTION_CONFIRM)) startGame();
  }
  if (pressed.has(ACTION_RESTART) && screen !== SCREEN_TITLE) startGame();

  for (const click of input.takeClicks()) {
    if (screen !== SCREEN_PLAY) continue;
    const target = clickToWaypoint(world.state, click.x, click.y, (x, y) => renderer.toWorld(x, y));
    if (target) audio.blip();
  }

  const dt = Math.min(MAX_FRAME, (now - lastNow) / 1000 || 0);
  lastNow = now;
  if (screen === SCREEN_PLAY) {
    let remaining = dt;
    while (remaining > 0) {
      const step = Math.min(STEP, remaining);
      handleEvents(world.step(step, driveInput(), null));
      remaining -= step;
      if (world.state.over) break;
    }
    audio.setThrust(world.state.ship.thrusting);
    // One warning beep each time the tank crosses below a quarter, never a drone of them.
    if (world.state.ship.fuel < 25 && !lowFuelWarned) {
      lowFuelWarned = true;
      audio.warn();
    } else if (world.state.ship.fuel > 30) {
      lowFuelWarned = false;
    }
  } else if (screen === SCREEN_TITLE) {
    world.step(dt, { thrust: false, brake: false, left: false, right: false, scan: false }, autopilotDrift);
  }

  renderer.draw(world, world.state, screen);
  if (screen !== SCREEN_TITLE) hud.update(world.state, scanTarget(world.state));
}

/** On the title screen the Lantern drifts gently near the Anchorage, for a living backdrop. */
function autopilotDrift(state) {
  return steerToward(state.ship, 900, 1080);
}

let lastNow = performance.now();
let lowFuelWarned = false;

document.getElementById('launch-button').addEventListener('click', () => {
  audio.unlock();
  startGame();
});
document.getElementById('resume-button').addEventListener('click', () => {
  screen = SCREEN_PLAY;
  document.getElementById('pause-screen').hidden = true;
});
document.getElementById('restart-button').addEventListener('click', startGame);
document.getElementById('scan-button').addEventListener('click', () => {
  input.held.scan = true;
  setTimeout(() => { input.held.scan = false; }, 120);
});

if (shot) {
  runShot(shot);
} else {
  showTitle();
  requestAnimationFrame(frame);
}
