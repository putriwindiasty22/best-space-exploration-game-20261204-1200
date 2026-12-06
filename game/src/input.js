// Keyboard and mouse: the keys the ship answers to, and turning a click on the starfield into
// a waypoint the autopilot can fly to.
import { WORLDS } from './world.js';

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_MUTE = 'mute';

const KEYMAP = {
  KeyW: 'thrust', ArrowUp: 'thrust',
  KeyS: 'brake', ArrowDown: 'brake',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  KeyE: 'scan',
};

export function createInput(canvas) {
  const held = { thrust: false, brake: false, left: false, right: false, scan: false };
  const pressed = new Set();
  const clickQueue = [];

  function onKeyDown(event) {
    if (event.repeat) return;
    const action = KEYMAP[event.code];
    if (action) {
      held[action] = true;
      event.preventDefault();
    }
    if (event.code === 'Enter' || event.code === 'Space') {
      pressed.add(ACTION_CONFIRM);
      // Space also scrolls the page and clicks a focused button: the game owns it instead.
      event.preventDefault();
    }
    if (event.code === 'KeyP' || event.code === 'Escape') pressed.add(ACTION_PAUSE);
    if (event.code === 'KeyR') pressed.add(ACTION_RESTART);
    if (event.code === 'KeyM') pressed.add(ACTION_MUTE);
  }
  function onKeyUp(event) {
    const action = KEYMAP[event.code];
    if (action) held[action] = false;
  }
  function onClick(event) {
    clickQueue.push({ x: event.clientX, y: event.clientY });
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('click', onClick);

  return {
    /** The live held-key state, as the world step reads it. */
    held,
    /** Actions pressed since the last read; each is reported once. */
    takePressed() {
      const out = new Set(pressed);
      pressed.clear();
      return out;
    },
    /** Clicks since the last read, in screen pixels. */
    takeClicks() {
      return clickQueue.splice(0, clickQueue.length);
    },
  };
}

/**
 * Turn a screen click into a waypoint: a click on a world targets that world, anywhere else
 * targets the open space under the cursor. `toWorld` maps screen pixels to world coordinates.
 */
export function clickToWaypoint(state, screenX, screenY, toWorld) {
  const point = toWorld(screenX, screenY);
  let target = null;
  let bestDist = Infinity;
  for (const world of WORLDS) {
    const d = Math.hypot(world.x - point.x, world.y - point.y);
    if (d < world.radius + 30 && d < bestDist) {
      bestDist = d;
      target = world;
    }
  }
  if (target) {
    const dx = point.x - target.x;
    const dy = point.y - target.y;
    const len = Math.hypot(dx, dy) || 1;
    const stand = target.radius + 200;
    state.waypoint = { x: target.x + (dx / len) * stand, y: target.y + (dy / len) * stand };
    state.targetId = target.id;
    return target;
  }
  state.waypoint = { x: point.x, y: point.y };
  state.targetId = null;
  return null;
}
