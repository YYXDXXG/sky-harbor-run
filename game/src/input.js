// Keyboard and mouse input. The world reads a plain state object each step:
// steer (-1..1), climb (-1..1), throttle (0..1), plus one-shot action flags
// that the game loop consumes and clears.

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ShiftLeft: 'boost', ShiftRight: 'boost',
  ControlLeft: 'brake', ControlRight: 'brake',
};

export function createInput(target) {
  const held = new Set();
  const actions = new Set();
  const pointer = { active: false, x: 0, y: 0 };

  function onKeyDown(event) {
    const name = KEYMAP[event.code];
    if (name) {
      held.add(name);
      event.preventDefault();
    }
    if (event.code === 'Space' || event.code === 'Enter') {
      actions.add(ACTION_CONFIRM);
      event.preventDefault();
    }
    if (event.code === 'KeyP' || event.code === 'Escape') actions.add(ACTION_PAUSE);
    if (event.code === 'KeyR') actions.add(ACTION_RESTART);
  }
  function onKeyUp(event) {
    const name = KEYMAP[event.code];
    if (name) held.delete(name);
  }
  function onPointerDown(event) {
    pointer.active = true;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    actions.add(ACTION_CONFIRM);
  }
  function onPointerMove(event) {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  }
  function onPointerUp() {
    pointer.active = false;
  }
  function onBlur() {
    held.clear();
    pointer.active = false;
  }

  target.addEventListener('keydown', onKeyDown);
  target.addEventListener('keyup', onKeyUp);
  target.addEventListener('pointerdown', onPointerDown);
  target.addEventListener('pointermove', onPointerMove);
  target.addEventListener('pointerup', onPointerUp);
  target.addEventListener('blur', onBlur);

  return {
    /** Lateral stick: -1 hard left, +1 hard right. Mouse position steers too. */
    steer() {
      let value = 0;
      if (held.has('left')) value -= 1;
      if (held.has('right')) value += 1;
      if (value === 0 && pointer.active) {
        const mid = target.innerWidth / 2;
        value = Math.max(-1, Math.min(1, (pointer.x - mid) / (mid * 0.6)));
      }
      return value;
    },
    /** Pitch stick: +1 climb, -1 descend. Up arrow climbs, as a yoke pulled toward you would not; arcade rules here. */
    climb() {
      let value = 0;
      if (held.has('up')) value += 1;
      if (held.has('down')) value -= 1;
      return value;
    },
    /** Throttle delta: Shift (boost) adds power, Ctrl (brake) sheds it. The W/up climb keys never touch the throttle. */
    throttleDelta() {
      let value = 0;
      if (held.has('boost')) value += 1;
      if (held.has('brake')) value -= 1;
      return value;
    },
    takeAction(name) {
      if (!actions.has(name)) return false;
      actions.delete(name);
      return true;
    },
    dispose() {
      target.removeEventListener('keydown', onKeyDown);
      target.removeEventListener('keyup', onKeyUp);
      target.removeEventListener('pointerdown', onPointerDown);
      target.removeEventListener('pointermove', onPointerMove);
      target.removeEventListener('pointerup', onPointerUp);
      target.removeEventListener('blur', onBlur);
    },
  };
}
