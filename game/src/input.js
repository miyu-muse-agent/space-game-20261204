// Keyboard and mouse input. The ship flies with arrows or WASD, scans with Space or E,
// pauses with P, restarts with R, and confirms menus with Enter or a click.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_SCAN = 8;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let clicked = false;

  function keyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Enter' || event.code === 'Space') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'KeyR') actions |= ACTION_RESTART;
    if (event.code === 'KeyE') actions |= ACTION_SCAN;
  }

  function keyUp(event) {
    keys.delete(event.code);
  }

  function onClick() {
    clicked = true;
    actions |= ACTION_CONFIRM;
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  canvas.addEventListener('pointerdown', onClick);

  return {
    /** -1 left, 0 none, 1 right, from A/D or the arrow keys. */
    turn() {
      const left = keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0;
      const right = keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0;
      return right - left;
    },
    /** True while W or Up is held: the main thruster. */
    thrusting() {
      return keys.has('ArrowUp') || keys.has('KeyW');
    },
    /** True while Space or E is held: the scanner. Held keys keep scanning. */
    scanning() {
      return keys.has('Space') || keys.has('KeyE');
    },
    /** One-shot actions since the last call (confirm, pause, restart, scan tap). */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** True if the player clicked since the last call. */
    takeClick() {
      const taken = clicked;
      clicked = false;
      return taken;
    },
  };
}
