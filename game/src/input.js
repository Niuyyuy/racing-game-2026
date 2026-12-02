// Ashfall Circuit — input. One clear job: keyboard, mouse and touch state,
// kept as plain flags the game loop reads each frame.
export function makeInput(canvas) {
  const keys = new Set();
  const ctl = { up: false, down: false, left: false, right: false };
  const clicks = { x: 0, y: 0, pressed: false };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
  };

  function refresh() {
    ctl.up = keys.has('up');
    ctl.down = keys.has('down');
    ctl.left = keys.has('left');
    ctl.right = keys.has('right');
  }

  window.addEventListener('keydown', (e) => {
    const name = KEYMAP[e.code];
    if (name) { keys.add(name); refresh(); e.preventDefault(); }
    if (e.code === 'KeyR') window.dispatchEvent(new CustomEvent('race-restart'));
    if (e.code === 'KeyM') window.dispatchEvent(new CustomEvent('race-mute'));
    if (e.code === 'KeyP' || e.code === 'Space') window.dispatchEvent(new CustomEvent('race-pause'));
    if (e.code === 'Enter') window.dispatchEvent(new CustomEvent('race-start'));
  });
  window.addEventListener('keyup', (e) => {
    const name = KEYMAP[e.code];
    if (name) { keys.delete(name); refresh(); }
  });
  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    clicks.x = (e.clientX - r.left) * (canvas.width / r.width);
    clicks.y = (e.clientY - r.top) * (canvas.height / r.height);
    clicks.pressed = true;
  });
  // Touch steering: drag left/right of centre steers, upper half accelerates.
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch') return;
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    keys.delete('left'); keys.delete('right');
    if (x < 0.42) keys.add('left');
    if (x > 0.58) keys.add('right');
    if (y < 0.5) keys.add('up'); else keys.delete('up');
    refresh();
  });
  canvas.addEventListener('pointerup', () => {
    keys.delete('left'); keys.delete('right'); keys.delete('up');
    refresh();
  });
  return { ctl, clicks };
}
