// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward from
// a fresh world for a fixed number of steps, steered by the same autopilot a player gets, so the
// frame is what a short game really looks like — and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN, logEntry, surveyedCount } from './world.js';
import { autopilot } from './ship.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 240;
const SURVEY_SECONDS = 420;
const END_LIMIT_SECONDS = 720;
const SAMPLE_INPUT = { thrust: false, brake: false, left: false, right: false, scan: false };

/**
 * Set `world` to the named scene (start, play, survey or end; any other name is start) and
 * return the screen to draw over it and the best score to show. The play scenes stop the
 * moment a survey lands, so the ship is caught beside the world it just charted.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'survey' && name !== 'end') {
    logEntry(world, 'Launched from <b>Meridian Anchorage</b> — the Reach awaits.', false);
    logEntry(world, 'Mission: survey all seven worlds before SOL 12.', false);
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, SAMPLE_INPUT, null);
    }
    return { screen: SCREEN_TITLE, best: state.best };
  }
  state.started = true;
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'survey' ? SURVEY_SECONDS : PLAY_SECONDS;
  const stopAt = name === 'end' ? Infinity : name === 'survey' ? 4 : 2;
  for (let index = 0; index < limit / STEP; index += 1) {
    const events = world.step(STEP, SAMPLE_INPUT, autopilot);
    if (events & EVENT_WIN) break;
    if (events & EVENT_OVER) break;
    if (surveyedCount(state) >= stopAt) break;
  }
  const over = state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
}
