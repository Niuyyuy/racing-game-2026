// Ashfall Circuit — the track. One clear job: the closed centreline spline,
// its samples, and every geometric question the cars ask about it.
import { TRACK } from './config.js';

// Catmull-Rom interpolation through four control points.
function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sample the closed loop evenly: samples[i] = {x, y, angle, dist} where dist
// is the distance along the loop from the start/finish line.
export function buildTrack() {
  const pts = TRACK.points;
  const n = pts.length;
  const raw = [];
  const per = TRACK.samples / n;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const steps = Math.ceil(per);
    for (let s = 0; s < steps; s++) raw.push(catmull(p0, p1, p2, p3, s / steps));
  }
  // Resample to even arc length so "distance along track" is honest.
  const samples = [];
  let total = 0;
  const cum = [0];
  for (let i = 1; i <= raw.length; i++) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    total += Math.hypot(b[0] - a[0], b[1] - a[1]);
    cum.push(total);
  }
  const step = total / TRACK.samples;
  let j = 0;
  for (let i = 0; i < TRACK.samples; i++) {
    const target = i * step;
    while (j < cum.length - 2 && cum[j + 1] < target) j++;
    const segLen = cum[j + 1] - cum[j] || 1;
    const f = (target - cum[j]) / segLen;
    const a = raw[j % raw.length];
    const b = raw[(j + 1) % raw.length];
    const x = a[0] + (b[0] - a[0]) * f;
    const y = a[1] + (b[1] - a[1]) * f;
    const nx = raw[(j + 2) % raw.length];
    const px = raw[(j - 1 + raw.length) % raw.length];
    const angle = Math.atan2(raw[(j + 1) % raw.length][1] - px[1], raw[(j + 1) % raw.length][0] - px[0]);
    samples.push({ x, y, angle, dist: target });
  }
  return { samples, length: total };
}

// Nearest centreline sample to (x, y), searching locally around `hint` so a
// car that laps the loop never snaps to the wrong side of the circuit.
export function nearestSample(track, x, y, hint) {
  const n = track.samples.length;
  let best = hint % n;
  let bestD = Infinity;
  for (let k = -60; k <= 60; k++) {
    const i = (hint + k + n * 2) % n;
    const s = track.samples[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

// Signed lateral offset from the centreline: positive is left of travel.
export function lateralOffset(track, sampleIndex, x, y) {
  const s = track.samples[sampleIndex];
  const dx = x - s.x;
  const dy = y - s.y;
  const nx = -Math.sin(s.angle);
  const ny = Math.cos(s.angle);
  return dx * nx + dy * ny;
}

// Is the point on the asphalt? The kerb counts as asphalt for grip.
export function onTrack(track, x, y, hint) {
  const near = nearestSample(track, x, y, hint);
  const lat = lateralOffset(track, near.index, x, y);
  return { on: Math.abs(lat) <= TRACK.width / 2, index: near.index, lat, dist: near.dist };
}

// Progress along the loop in [0, length), from a sample index.
export function progressAt(track, index) {
  return track.samples[index].dist;
}
