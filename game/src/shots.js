// Staged scenes for screenshots: each shot drives the real simulation with a fixed
// script of stick inputs (or places the plane on final approach), so the picture is
// the game itself, rendered by its own code, never a composed image.
// ?shot=start|play|approach|landed&seed=N picks the scene.

import { COURSE } from './config.js';
import { STATE_LANDED } from './world.js';

const SCRIPT_STEP = 1 / 60;

function drive(world, seconds, controls) {
  const steps = Math.round(seconds / SCRIPT_STEP);
  for (let i = 0; i < steps; i += 1) world.step(SCRIPT_STEP, controls);
}

const CRUISE = { steer: () => 0, climb: () => 0, throttleDelta: () => 0 };

export function stageShot(world, name) {
  const plane = world.plane;
  if (name === 'start') {
    // A gentle cruise over the valley: the title screen's backdrop.
    drive(world, 6, {
      steer: () => 0.25, climb: () => 0, throttleDelta: () => 1,
    });
    return 'title';
  }
  if (name === 'play') {
    // Weave toward the second ring so the chase view shows rings, hills and HUD.
    drive(world, 9, { steer: () => -0.3, climb: () => 0.2, throttleDelta: () => 1 });
    drive(world, 7, { steer: () => 0.35, climb: () => -0.1, throttleDelta: () => 0 });
    const ring = world.nextRing();
    if (ring) {
      plane.x = ring.x - 14;
      plane.altitude = ring.y + 8;
    }
    return 'play';
  }
  if (name === 'approach') {
    // On final: aligned with the runway, low and steady, gear of the mind down.
    // The model's throttle is all-or-nothing, so hold it at zero and let the
    // speed settle toward cruise: braking here would stall the plane.
    plane.z = COURSE.runwayStart - 300;
    plane.x = 4;
    plane.altitude = 36;
    plane.speed = 42;
    drive(world, 2.5, { steer: () => -0.02, climb: () => -0.1, throttleDelta: () => 0 });
    return 'play';
  }
  if (name === 'landed') {
    // Roll the plane onto the runway the honest way: descend onto the strip.
    plane.z = COURSE.runwayStart - 240;
    plane.x = 2;
    plane.altitude = 30;
    plane.speed = 40;
    let guard = 0;
    while (world.state !== STATE_LANDED && guard < 60 * 30) {
      world.step(SCRIPT_STEP, {
        steer: () => 0,
        // A shallow glide: full brake or a steep stick would stall the plane
        // onto the meadow, so hold the throttle at zero and sink about 3 m/s.
        climb: () => (plane.altitude > 3 ? -0.05 : 0),
        throttleDelta: () => 0,
      });
      guard += 1;
    }
    return 'over';
  }
  return 'title';
}

export const SHOT_NAMES = ['start', 'play', 'approach', 'landed'];
