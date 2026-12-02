// Ashfall Circuit — the game loop. One clear job: own the race state machine
// (title → countdown → racing → finished), step the cars, and paint frames.
import { VIEW, TRACK, RACE, mulberry32 } from './config.js';
import { buildTrack } from './track.js';
import { makeCar, placeOnGrid, stepPlayer, stepRival, positions } from './car.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { drawWorld, drawHud, drawTitle, drawFinish } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const track = buildTrack();
const audio = makeAudio();
const input = makeInput(canvas);

// Ground speckles: fixed seed so every load paints the same ground.
const groundRnd = mulberry32(20261203);
const groundDots = [];
for (let i = 0; i < 420; i++) {
  groundDots.push([(groundRnd() - 0.5) * 2600, (groundRnd() - 0.5) * 2200, 2 + groundRnd() * 7]);
}

const player = makeCar(0, 0, 0, RACE.playerColor, 'YOU');
const rivals = RACE.rivals.map((r) => makeCar(0, 0, 0, r.color, r.name));
const cars = [player, ...rivals];

const state = {
  track, cars, player,
  phase: 'title', // title | countdown | racing | finished
  countdownMs: RACE.countdownMs,
  raceMs: 0,
  positions: new Map(),
  skids: [],
  particles: [],
  groundDots,
  camMode: 'overview',
  camX: 0, camY: 0,
  paused: false,
};

function resetRace() {
  // Grid: rivals ahead, player at the back — the comeback is the game.
  const grid = [rivals[2], rivals[1], rivals[0], player];
  grid.forEach((car, i) => {
    placeOnGrid(track, car, 8 + Math.floor(i / 2) * 42, (i % 2 === 0 ? -26 : 26));
    car.speed = 0;
    car.slide = 0;
    car.lap = 0;
    car.lapStart = 0;
    car.lastLapMs = null;
    car.bestLapMs = null;
    car.finished = false;
    car.finishMs = null;
    car.totalDist = -8 - Math.floor(i / 2) * 42;
  });
  state.skids = [];
  state.particles = [];
  state.raceMs = 0;
  state.phase = 'countdown';
  state.countdownMs = RACE.countdownMs;
  state.camMode = 'follow';
  state.positions = positions(cars);
  audio.unlock();
}

function startRace() {
  if (state.phase === 'title' || state.phase === 'finished') resetRace();
}

window.addEventListener('race-start', startRace);
window.addEventListener('race-restart', () => { if (state.phase !== 'title') resetRace(); });
window.addEventListener('race-mute', () => audio.setMuted(!audio.isMuted()));
window.addEventListener('race-pause', () => {
  if (state.phase === 'racing') state.paused = !state.paused;
});
canvas.addEventListener('pointerdown', () => {
  audio.unlock();
  if (state.phase === 'title' || state.phase === 'finished') startRace();
});

// Staged screenshots: ?shot=title|start|race|finish renders one fixed frame.
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  resetRace();
  stageShot(state, shot);
  state.positions = positions(cars);
  state.camX = state.camMode === 'overview' ? 0 : player.x;
  state.camY = state.camMode === 'overview' ? 0 : player.y;
  render(0);
} else {
  resetRace();
  state.phase = 'title';
  state.camMode = 'overview';
  let last = performance.now();
  requestAnimationFrame(function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!state.paused) step(dt);
    render(dt);
    requestAnimationFrame(frame);
  });
}

function step(dt) {
  if (state.phase === 'countdown') {
    const lightsBefore = Math.ceil(state.countdownMs / 1000);
    state.countdownMs -= dt * 1000;
    const lightsNow = Math.ceil(state.countdownMs / 1000);
    if (state.countdownMs <= 0) {
      state.phase = 'racing';
      state.raceMs = 0;
      for (const car of cars) { car.lapStart = 0; }
      audio.go();
    } else if (lightsNow !== lightsBefore) {
      audio.countTick();
    }
    return;
  }
  if (state.phase !== 'racing') return;
  state.raceMs += dt * 1000;
  const wasLap = player.lap;
  stepPlayer(player, input.ctl, dt, track, state.raceMs);
  if (player.lap > wasLap && player.lap < TRACK.laps) audio.lap();
  if (player.lap > wasLap && player.lap >= TRACK.laps) audio.finish();
  rivals.forEach((rival, i) => stepRival(rival, dt, track, state.raceMs, RACE.rivals[i].pace));
  state.positions = positions(cars);
  // Skid marks while drifting; dust and sparks while scraping.
  if (player.drifting && Math.abs(player.speed) > 200) {
    const bx = player.x - Math.cos(player.angle) * 14;
    const by = player.y - Math.sin(player.angle) * 14;
    state.skids.push({ x1: bx, y1: by - 7, x2: bx - Math.cos(player.angle) * 10, y2: by - 7 - Math.sin(player.angle) * 10, life: 1 });
    state.skids.push({ x1: bx, y1: by + 7, x2: bx - Math.cos(player.angle) * 10, y2: by + 7 - Math.sin(player.angle) * 10, life: 1 });
    if (state.skids.length > 420) state.skids.splice(0, state.skids.length - 420);
    state.particles.push({ x: bx, y: by, r: 4 + Math.random() * 4, life: 0.6, color: '#cfc9bd' });
  }
  if (player.scraping && Math.abs(player.speed) > 120) {
    state.particles.push({ x: player.x + (Math.random() - 0.5) * 20, y: player.y + (Math.random() - 0.5) * 20, r: 2 + Math.random() * 2, life: 0.4, color: '#ffb03a' });
  }
  for (const m of state.skids) m.life -= dt * 0.02;
  for (const pt of state.particles) pt.life -= dt * 1.6;
  state.skids = state.skids.filter((m) => m.life > 0);
  state.particles = state.particles.filter((p) => p.life > 0);
  audio.update(Math.min(1, Math.abs(player.speed) / 560), player.drifting, true);
  if (player.finished) state.phase = 'finished';
}

function render(dt) {
  // Camera: follow the player, eased; overview pulls back to show the loop.
  if (state.camMode === 'overview') {
    const target = state.phase === 'title' ? { x: 0, y: 0, zoom: 0.55 } : { x: player.x, y: player.y, zoom: 1 };
    state.camX += (target.x - state.camX) * 0.04;
    state.camY += (target.y - state.camY) * 0.04;
    state.zoom = (state.zoom ?? 0.55) + ((target.zoom ?? 1) - (state.zoom ?? 0.55)) * 0.04;
  } else {
    const k = 1 - Math.pow(0.001, dt || 0.016);
    state.camX += (player.x + Math.cos(player.angle) * 70 - state.camX) * k;
    state.camY += (player.y + Math.sin(player.angle) * 70 - state.camY) * k;
    state.zoom = 1;
  }
  const zoom = state.zoom ?? 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#20242a';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.save();
  ctx.translate(VIEW.width / 2, VIEW.height / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-VIEW.width / 2, -VIEW.height / 2);
  drawWorld(ctx, state, { x: state.camX, y: state.camY });
  ctx.restore();
  if (state.phase === 'title') drawTitle(ctx, state);
  else if (state.phase === 'finished') { drawHud(ctx, state); drawFinish(ctx, state); }
  else drawHud(ctx, state);
  if (state.paused) {
    ctx.fillStyle = 'rgba(12,14,17,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#f2efe6';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
  }
}
