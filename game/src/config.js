// Vela Drift — every number that tunes the game lives here, so the balance is one file to read.
export const STEP = 1 / 60;
export const WORLD = { width: 7200, height: 4800 };
export const SHIP = {
  accel: 260,
  brake: 320,
  turn: 3.4,
  drag: 0.10,
  maxSpeed: 430,
  radius: 14,
  fuelMax: 100,
  thrustFuelPerSec: 2.4,
  scanFuelCost: 3,
  hullMax: 100,
};
export const MISSION = {
  sols: 12,
  solSeconds: 60,
  startCredits: 120,
  refuelRate: 30,
  repairRate: 12,
  repairCostPerHull: 1,
  dockRadius: 170,
  /** Fuel the emergency solar trickle restores per second when the tank is empty, so a run can
   * never strand the Lantern with no way home: thrust comes back in short bursts. */
  trickleRate: 0.9,
  lowFuel: 25,
  lowHull: 30,
};
export const SCAN = { range: 260, seconds: 2.5 };
export const SCORE = { survey: 100, helium: 5, titanium: 8, relic: 250, credit: 1 };
export const BEST_KEY = 'vela-drift-best';
