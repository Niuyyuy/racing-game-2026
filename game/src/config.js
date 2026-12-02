// Ashfall Circuit — tuning and world constants. One clear job: every number
// the track, cars and race logic share lives here, so a tweak is one edit.
export const TRACK = {
  // Control points of the circuit centreline, world pixels. The loop runs
  // clockwise: long start straight, hairpin, S-curves, a fast sweeper.
  points: [
    [0, -620], [260, -600], [470, -520], [560, -340], [520, -140],
    [620, 60], [560, 280], [330, 380], [120, 300], [-80, 380],
    [-320, 330], [-520, 180], [-560, -60], [-480, -300], [-280, -480],
    [-120, -560],
  ],
  width: 116, // asphalt width in px
  kerb: 14, // kerb strip width on each edge
  samples: 1400, // centreline samples around the loop
  laps: 3,
};

export const CAR = {
  length: 34,
  width: 18,
  accel: 620, // px/s^2 on tarmac
  brake: 980,
  reverseAccel: 320,
  maxSpeed: 560, // px/s ≈ 201 km/h at the display scale
  maxReverse: 140,
  drag: 0.55, // per-second speed loss factor at full speed
  offTrackGrip: 0.52, // accel multiplier on grass
  offTrackDrag: 1.6, // extra drag off the asphalt
  steerRate: 2.9, // rad/s at low speed
  steerAtSpeed: 1.55, // rad/s at top speed
  driftGrip: 0.86, // how much sideways velocity survives per second
};

export const RACE = {
  // Display scale: 1 px/s reads as this many km/h.
  kmhPerPx: 0.36,
  countdownMs: 3000,
  rivals: [
    { name: 'EMBER', color: '#e8492f', pace: 0.985, startOffset: -26 },
    { name: 'SLATE', color: '#3f8cff', pace: 0.965, startOffset: -52 },
    { name: 'MOSS', color: '#37b24d', pace: 0.945, startOffset: -78 },
  ],
  playerColor: '#ffc53d',
};

export const VIEW = { width: 1280, height: 720 };

// Deterministic PRNG (mulberry32) so staged shots render identically.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
