// The flight model and the valley it flies through. Pure simulation, no drawing:
// a plane state (distance down the course, lateral offset, altitude, speed, bank),
// a seeded chain of hills and pine clusters, eight target rings, and one runway.
// Outcomes: still flying, landed (scored), crashed into terrain, or ditched past
// the runway. Everything advances in fixed steps, so a seed replays exactly.

import { COURSE, PLANE, RING, SCORE } from './config.js';

export const STATE_FLYING = 'flying';
export const STATE_LANDED = 'landed';
export const STATE_CRASHED = 'crashed';
export const STATE_DITCHED = 'ditched';

export const EVENT_RING = 'ring';
export const EVENT_RING_NEAR = 'ring-near';
export const EVENT_RING_MISSED = 'ring-missed';
export const EVENT_LANDED = 'landed';
export const EVENT_CRASHED = 'crashed';
export const EVENT_DITCHED = 'ditched';

/** Ground height (metres) of the valley floor under a lateral offset. */
export function groundHeightAt(x) {
  const ax = Math.abs(x);
  if (ax < 90) return 0; // the flat meadow strip down the middle
  const t = Math.min(1, (ax - 90) / (COURSE.valleyHalfWidth + 260));
  return t * t * 190; // the valley walls rise on both sides
}

function buildScenery(random) {
  const hills = [];
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 26; i += 1) {
      hills.push({
        side,
        z: 240 + i * 245 + random.range(-70, 70),
        offset: random.range(300, 560),
        height: random.range(120, 300),
        width: random.range(150, 320),
      });
    }
  }
  const pines = [];
  for (let i = 0; i < 90; i += 1) {
    const side = random.next() < 0.5 ? -1 : 1;
    pines.push({
      side,
      z: random.range(120, COURSE.length - 120),
      offset: random.range(105, 300),
      size: random.range(9, 20),
    });
  }
  const clouds = [];
  for (let i = 0; i < 22; i += 1) {
    clouds.push({
      z: random.range(200, COURSE.length),
      x: random.range(-700, 700),
      y: random.range(230, 400),
      size: random.range(50, 130),
    });
  }
  return { hills, pines, clouds };
}

function buildRings(random) {
  const rings = [];
  for (let i = 0; i < RING.count; i += 1) {
    rings.push({
      z: RING.firstAt + i * RING.spacing,
      x: random.range(-110, 110),
      y: random.range(55, 150),
      judged: false,
      threaded: false,
    });
  }
  return rings;
}

export function createWorld(random) {
  const scenery = buildScenery(random);
  const rings = buildRings(random);
  const plane = {
    z: 0,
    x: 0,
    altitude: PLANE.startAltitude,
    speed: PLANE.startSpeed,
    bank: 0,
    sink: 0,
    heading: 0,
  };
  let state = STATE_FLYING;
  let score = 0;
  let ringsThreaded = 0;
  let elapsed = 0;
  let landingSink = 0;

  function finish(kind) {
    state = kind;
    if (kind === STATE_LANDED) {
      landingSink = Math.abs(plane.sink);
      score += SCORE.landingBonus;
      if (landingSink <= SCORE.smoothSinkMax) score += SCORE.smoothBonus;
    }
  }

  return {
    plane,
    rings,
    scenery,
    get state() { return state; },
    get score() { return Math.floor(score); },
    get ringsThreaded() { return ringsThreaded; },
    get elapsed() { return elapsed; },
    get landingSink() { return landingSink; },
    get progress() { return Math.min(1, plane.z / COURSE.runwayEnd); },

    /** The next ring the plane has not reached yet, or null. */
    nextRing() {
      for (const ring of rings) if (!ring.judged) return ring;
      return null;
    },

    step(dt, controls) {
      if (state !== STATE_FLYING) return [];
      const events = [];
      elapsed += dt;

      // Speed: boost adds power, brake sheds it, otherwise it settles toward cruise.
      const throttle = controls.throttleDelta();
      if (throttle > 0) plane.speed += PLANE.throttleRate * dt;
      else if (throttle < 0) plane.speed -= PLANE.throttleRate * 1.2 * dt;
      else plane.speed += (PLANE.startSpeed - plane.speed) * 0.12 * dt;
      plane.speed = Math.max(0, Math.min(PLANE.maxSpeed, plane.speed));

      // Altitude: stick climbs or sinks; a stall drops the nose on its own.
      const stick = controls.climb();
      let vertical = stick * PLANE.climbRate - plane.speed * PLANE.sinkWithSpeed;
      if (plane.speed < PLANE.minSpeed) vertical -= (PLANE.minSpeed - plane.speed) * 1.4;
      plane.sink = -vertical;
      plane.altitude += vertical * dt;
      if (plane.altitude > COURSE.ceiling) plane.altitude = COURSE.ceiling;

      // Lateral travel follows the stick; the wings bank toward it and heading follows.
      const steer = controls.steer();
      plane.x += steer * PLANE.turnRate * dt * (0.55 + plane.speed / PLANE.maxSpeed);
      const targetBank = steer * PLANE.maxBank;
      const bankStep = PLANE.bankRate * dt;
      plane.bank += Math.max(-bankStep, Math.min(bankStep, targetBank - plane.bank));
      plane.heading = (steer * 14 + 360) % 360;

      plane.z += plane.speed * dt;
      score += (plane.speed * dt) / SCORE.distancePerPoint * 0.1;

      // Rings: judge each one as the plane passes its plane of the course.
      for (const ring of rings) {
        if (ring.judged || plane.z < ring.z) continue;
        ring.judged = true;
        const dx = plane.x - ring.x;
        const dy = plane.altitude - ring.y;
        const gap = Math.hypot(dx, dy);
        if (gap <= RING.radius) {
          ring.threaded = true;
          ringsThreaded += 1;
          score += RING.passScore;
          events.push(EVENT_RING);
        } else if (gap <= RING.radius * 2.1) {
          score += RING.nearScore;
          events.push(EVENT_RING_NEAR);
        } else {
          events.push(EVENT_RING_MISSED);
        }
      }

      // Terrain and the runway decide how the flight ends.
      const ground = groundHeightAt(plane.x);
      const onRunwayStrip = plane.z >= COURSE.runwayStart && plane.z <= COURSE.runwayEnd && Math.abs(plane.x) < 26;
      if (plane.altitude <= ground + 2) {
        if (onRunwayStrip && plane.speed <= 55) {
          plane.altitude = ground;
          finish(STATE_LANDED);
          events.push(EVENT_LANDED);
        } else {
          finish(STATE_CRASHED);
          events.push(EVENT_CRASHED);
        }
      } else if (plane.z > COURSE.runwayEnd + 260) {
        finish(STATE_DITCHED);
        events.push(EVENT_DITCHED);
      }
      return events;
    },
  };
}
