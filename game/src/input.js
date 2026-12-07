// Keyboard and mouse state for the human player. The game loop reads
// this object each frame; nothing here touches the match directly.

export const input = {
  up: false,
  down: false,
  left: false,
  right: false,
  sprint: false,
  passHeld: false,
  throughHeld: false,
  shootHeld: false,
  tackleHeld: false,
  switchHeld: false,
  mouseX: 0,
  mouseY: 0,
  mouseDown: false,
  anyKey: false,
};

const KEYMAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ShiftLeft: 'sprint',
  ShiftRight: 'sprint',
  Space: 'passHeld',
  KeyJ: 'passHeld',
  KeyL: 'throughHeld',
  KeyK: 'shootHeld',
  KeyX: 'shootHeld',
  KeyC: 'tackleHeld',
  KeyF: 'tackleHeld',
  KeyQ: 'switchHeld',
  Tab: 'switchHeld',
};

export function attachInput(canvas, toWorld) {
  window.addEventListener('keydown', (event) => {
    const slot = KEYMAP[event.code];
    input.anyKey = true;
    if (slot) {
      input[slot] = true;
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    const slot = KEYMAP[event.code];
    if (slot) {
      input[slot] = false;
      event.preventDefault();
    }
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    const point = toWorld(event.clientX - rect.left, event.clientY - rect.top);
    input.mouseX = point.x;
    input.mouseY = point.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    input.mouseDown = true;
    input.anyKey = true;
    if (event.button === 0) input.shootHeld = true;
    if (event.button === 2) input.passHeld = true;
  });
  window.addEventListener('mouseup', (event) => {
    input.mouseDown = false;
    if (event.button === 0) input.shootHeld = false;
    if (event.button === 2) input.passHeld = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}

export function moveVector() {
  let x = 0;
  let y = 0;
  if (input.left) x -= 1;
  if (input.right) x += 1;
  if (input.up) y -= 1;
  if (input.down) y += 1;
  const len = Math.hypot(x, y);
  if (len === 0) return { x: 0, y: 0 };
  return { x: x / len, y: y / len };
}
