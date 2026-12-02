// Ashfall Circuit — the cars. One clear job: how a car moves, drifts, and
// how the rivals drive the racing line.
import { CAR, TRACK } from './config.js';
import { nearestSample, lateralOffset, onTrack } from './track.js';

export function makeCar(x, y, angle, color, name) {
  return {
    x, y, angle, color, name,
    speed: 0, // forward speed along heading, px/s
    slide: 0, // lateral velocity, px/s (drifting)
    sample: 0, // nearest centreline sample index
    lap: 0, lapStart: 0, lastLapMs: null, bestLapMs: null,
    totalDist: 0, // laps * trackLength + dist, for position
    finished: false, finishMs: null,
    drifting: false, scraping: false,
    prevDist: 0, crossed: false,
  };
}

// Place a car on the grid: `behind` px back from the start line, `lane`
// lateral offset so the four cars sit two abreast. The car's unwrapped
// distance starts negative (behind the line) so positions rank honestly.
export function placeOnGrid(track, car, behind, lane) {
  const step = track.length / track.samples.length;
  const backIndex = (track.samples.length - Math.round(behind / step)) % track.samples.length;
  const back = track.samples[backIndex];
  const nx = -Math.sin(back.angle);
  const ny = Math.cos(back.angle);
  car.x = back.x + nx * lane;
  car.y = back.y + ny * lane;
  car.angle = back.angle;
  car.sample = backIndex;
  car.prevDist = back.dist;
  car.unwrapped = -behind;
  car.totalDist = -behind;
}

// One physics step for the player's car. `ctl` is {up, down, left, right}.
export function stepPlayer(car, ctl, dt, track, nowMs) {
  const surf = onTrack(track, car.x, car.y, car.sample);
  car.sample = surf.index;
  const grip = surf.on ? 1 : CAR.offTrackGrip;
  const speedAbs = Math.abs(car.speed);
  const steerMax = CAR.steerRate + (CAR.steerAtSpeed - CAR.steerRate) * Math.min(1, speedAbs / CAR.maxSpeed);
  const steer = (ctl.left ? 1 : 0) - (ctl.right ? 1 : 0);
  const dir = car.speed >= 0 ? 1 : -1;
  car.angle += steer * steerMax * dir * dt * (0.35 + 0.65 * Math.min(1, speedAbs / 180));

  if (ctl.up) car.speed += CAR.accel * grip * dt;
  if (ctl.down) {
    if (car.speed > 30) car.speed -= CAR.brake * dt;
    else car.speed -= CAR.reverseAccel * grip * dt;
  }
  // Rolling drag, stronger off the asphalt.
  const drag = CAR.drag * (surf.on ? 1 : CAR.offTrackDrag);
  car.speed -= car.speed * drag * dt * 0.35;
  if (car.speed > CAR.maxSpeed) car.speed = CAR.maxSpeed;
  if (car.speed < -CAR.maxReverse) car.speed = -CAR.maxReverse;
  if (!ctl.up && !ctl.down && Math.abs(car.speed) < 8) car.speed = 0;

  // Drift: hard steering at speed throws the tail out; lateral velocity
  // decays with grip, so the car slides wide and leaves marks.
  const hardTurn = Math.abs(steer) > 0 && speedAbs > 260;
  car.drifting = hardTurn;
  const targetSlide = hardTurn ? -steer * speedAbs * 0.32 : 0;
  car.slide += (targetSlide - car.slide) * Math.min(1, (hardTurn ? 5.5 : 8) * dt * (surf.on ? 1 : 0.7));

  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const lx = -fy;
  const ly = fx;
  car.x += (fx * car.speed + lx * car.slide) * dt;
  car.y += (fy * car.speed + ly * car.slide) * dt;

  // Scrape: past the kerb the car drags and sparks, and loses speed.
  car.scraping = !surf.on && Math.abs(surf.lat) > TRACK.width / 2 + 26;
  if (car.scraping) car.speed *= (1 - 0.9 * dt);

  updateLap(car, track, nowMs);
  return surf;
}

// One step for a rival: chase the centreline a little ahead, brake for
// corners, keep its own pace. `pace` scales its target speed.
export function stepRival(car, dt, track, nowMs, pace) {
  const look = track.samples[(car.sample + 26) % track.samples.length];
  const ahead = track.samples[(car.sample + 90) % track.samples.length];
  const dx = look.x - car.x;
  const dy = look.y - car.y;
  const want = Math.atan2(dy, dx);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  // Corner ahead? Slow down in proportion to how much the line bends.
  const bend = Math.abs(((ahead.angle - look.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  const target = (CAR.maxSpeed * 0.82 - bend * 620) * pace;
  const speedTarget = Math.max(170, target);
  if (car.speed < speedTarget) car.speed += CAR.accel * 0.9 * dt;
  else car.speed -= CAR.brake * 0.55 * dt;
  car.angle += Math.max(-1, Math.min(1, diff * 3.2)) * 2.6 * dt;
  car.slide *= (1 - 6 * dt);
  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;
  const surf = onTrack(track, car.x, car.y, car.sample);
  car.sample = surf.index;
  updateLap(car, track, nowMs);
}

// Lap counting on unwrapped distance: each frame adds the (wrapped) delta
// along the loop, so the start-line crossing at the race start counts as
// distance zero, not a lap — a lap completes only after a full loop.
export function updateLap(car, track, nowMs) {
  const d = track.samples[car.sample].dist;
  let delta = d - car.prevDist;
  if (delta > track.length / 2) delta -= track.length;
  if (delta < -track.length / 2) delta += track.length;
  car.unwrapped = (car.unwrapped ?? 0) + delta;
  car.prevDist = d;
  car.totalDist = car.unwrapped;
  const lap = Math.floor(car.unwrapped / track.length);
  if (lap > car.lap) {
    car.lap = lap;
    const lapMs = nowMs - car.lapStart;
    car.lastLapMs = lapMs;
    if (car.bestLapMs === null || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
    car.lapStart = nowMs;
    if (car.lap >= TRACK.laps) {
      car.finished = true;
      car.finishMs = nowMs;
    }
  }
}

// Rank the cars by total distance covered; returns 1-based positions.
export function positions(cars) {
  const order = [...cars].sort((a, b) => b.totalDist - a.totalDist);
  const pos = new Map();
  order.forEach((c, i) => pos.set(c, i + 1));
  return pos;
}
