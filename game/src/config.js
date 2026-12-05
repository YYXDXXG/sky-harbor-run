// Sky Harbor Run: every tuning number in one place.
// The view is a fixed 1280x720 logical canvas; the renderer scales it to the window.

export const VIEW = { width: 1280, height: 720, horizonY: 300, focal: 420, viewDepth: 2600 };

/** Fixed simulation step in seconds: 60 updates a second at any display rate. */
export const STEP = 1 / 60;

export const COURSE = {
  length: 6200,          // metres from takeoff roll to the far end of the runway
  runwayStart: 5450,     // where the runway strip begins
  runwayEnd: 6050,       // where it ends; be on it, slow, before here
  valleyHalfWidth: 260,  // flyable valley width either side of the centreline
  ceiling: 420,          // soft ceiling in metres
};

export const PLANE = {
  startSpeed: 38,        // m/s when the run begins
  minSpeed: 22,          // below this the nose drops (stall)
  maxSpeed: 92,
  throttleRate: 26,      // m/s gained per second at full throttle
  dragRate: 7,           // m/s lost per second with the throttle closed
  climbRate: 26,         // m/s of altitude change at full stick
  sinkWithSpeed: 0.045,  // gentle sink that grows with speed
  turnRate: 95,          // metres/second of lateral travel at full stick
  bankRate: 2.6,         // how fast the wings tilt, radians/second toward the target
  maxBank: 0.62,         // radians of wing tilt at full stick
  startAltitude: 120,
};

export const RING = {
  firstAt: 650,          // first target ring, metres down the course
  spacing: 520,          // distance between rings
  count: 8,
  radius: 34,            // ring opening radius in metres
  passScore: 150,        // points for threading a ring
  nearScore: 40,         // points for passing close beside one
};

export const SCORE = {
  landingBonus: 500,
  smoothBonus: 250,      // landing under this sink rate earns it
  smoothSinkMax: 6,
  distancePerPoint: 2,   // one point per this many metres flown
};

export const PALETTE = {
  skyTop: '#2e6db4',
  skyMid: '#7db3e0',
  skyLow: '#cfe6f5',
  sun: '#fff3b0',
  cloud: 'rgba(255,255,255,0.88)',
  farHill: '#5d7f9e',
  nearHill: '#3d5c46',
  ground: '#6f9e57',
  groundDark: '#5d8a48',
  river: '#4d8fc2',
  runway: '#3c4148',
  runwayEdge: '#f5f5f0',
  runwayMark: '#ffd94d',
  ring: '#ff7847',
  ringGlow: '#ffb08a',
  planeBody: '#e8ecf1',
  planeTrim: '#d43d2a',
  planeDark: '#39424e',
  panel: 'rgba(10,18,28,0.72)',
  hudText: '#eaf6ff',
  hudAccent: '#ffd94d',
  hudGood: '#7be382',
  hudBad: '#ff6b5e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'sky-harbor-run.best';
