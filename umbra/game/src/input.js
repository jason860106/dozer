// input.js — keyboard and mouse state, with edge detection for one-shot actions.

const keys = new Set();
const pressedThisFrame = new Set();

const MAP = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  sneak: ['ShiftLeft', 'ShiftRight'],
  confirm: ['Enter', 'Space'],
  restart: ['KeyR'],
};

const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

addEventListener('keydown', (e) => {
  if (PREVENT.has(e.code)) e.preventDefault();
  if (!keys.has(e.code)) pressedThisFrame.add(e.code);
  keys.add(e.code);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

/** True while any key mapped to `action` is held. */
export function isDown(action) {
  return MAP[action].some((code) => keys.has(code));
}

/** True only on the frame a key mapped to `action` went down. */
export function pressed(action) {
  return MAP[action].some((code) => pressedThisFrame.has(code));
}

/** Movement direction as a unit-ish vector from WASD/arrows. */
export function moveVector() {
  let x = (isDown('right') ? 1 : 0) - (isDown('left') ? 1 : 0);
  let y = (isDown('down') ? 1 : 0) - (isDown('up') ? 1 : 0);
  if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
  return { x, y };
}

/** Call at the end of every frame to clear one-shot edges. */
export function endFrame() {
  pressedThisFrame.clear();
}