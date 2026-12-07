// Keyboard and mouse input. Keys are tracked as a set; the mouse gives a
// click-to-move target and a click-to-shoot. Nothing here knows about the
// match — it only reports what the human is asking for.
export function makeInput(canvas) {
  const input = {
    keys: new Set(),
    mouseTarget: null, // {x, y} in world coordinates, or null
    mouseShoot: false,
    shootPressed: false,
    passPressed: false,
    sprintHeld: false,
    enterPressed: false,
    // Render transform the input code uses to undo the canvas scaling.
    worldScale: 1,
    worldOffsetX: 0,
    worldOffsetY: 0,
  };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
  };

  window.addEventListener('keydown', (event) => {
    if (KEYMAP[event.code]) {
      input.keys.add(KEYMAP[event.code]);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    }
    if (event.code === 'Space' || event.code === 'KeyJ') input.shootPressed = true;
    if (event.code === 'KeyX' || event.code === 'KeyK' || event.code === 'KeyF') input.passPressed = true;
    if (event.code === 'Enter') input.enterPressed = true;
  });
  window.addEventListener('keyup', (event) => {
    if (KEYMAP[event.code]) input.keys.delete(KEYMAP[event.code]);
  });
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const world = {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
    // Undo the render transform: world = (screen - offset) / scale.
    const wx = (world.x - input.worldOffsetX) / input.worldScale;
    const wy = (world.y - input.worldOffsetY) / input.worldScale;
    input.mouseTarget = { x: wx, y: wy };
    input.mouseShoot = event.button === 2;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  return input;
}

// Read the current movement wish from keys (and a mouse target, if set).
// Returns {x, y} in -1..1, plus sprint.
export function readMove(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('left')) x -= 1;
  if (input.keys.has('right')) x += 1;
  if (input.keys.has('up')) y -= 1;
  if (input.keys.has('down')) y += 1;
  return { x, y, sprint: input.keys.has('sprint') };
}

// Consume one-shot presses so a single key press fires one action.
export function consumeShoot(input) {
  const pressed = input.shootPressed || input.mouseShoot;
  input.shootPressed = false;
  input.mouseShoot = false;
  return pressed;
}

export function consumePass(input) {
  const pressed = input.passPressed;
  input.passPressed = false;
  return pressed;
}

export function consumeEnter(input) {
  const pressed = input.enterPressed;
  input.enterPressed = false;
  return pressed;
}
