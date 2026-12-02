// Ashfall Circuit — staged shots. One clear job: put the race into a fixed,
// deterministic state for each ?shot= scene so the parent's screenshots are
// stable renders of the real game code.
import { TRACK } from './config.js';
import { placeOnGrid } from './car.js';

// scene: title | start | race | finish
export function stageShot(state, scene) {
  const { track, cars, player } = state;
  state.phase = 'racing';
  state.raceMs = 0;
  state.skids = [];
  state.particles = [];
  // Line the four cars up on the grid, player at the back.
  const grid = [cars[3], cars[2], cars[1], cars[0]];
  grid.forEach((car, i) => {
    placeOnGrid(track, car, 8 + Math.floor(i / 2) * 42, (i % 2 === 0 ? -26 : 26));
    car.speed = 0;
    car.slide = 0;
    car.lap = 0;
    car.totalDist = -8 - Math.floor(i / 2) * 42;
    car.lapStart = 0;
    car.finished = false;
  });
  // Player is the yellow car; put it last on the grid for the title shot.
  state.camMode = 'follow';
  state.camX = player.x;
  state.camY = player.y;

  if (scene === 'title') {
    state.phase = 'title';
    state.camMode = 'overview';
    return;
  }
  if (scene === 'start') {
    state.phase = 'countdown';
    state.countdownMs = 1100; // two red lights lit
    return;
  }
  if (scene === 'race') {
    // Mid-race, lap 2: player drifting through the sweeper, rivals ahead.
    state.phase = 'racing';
    state.raceMs = 87400;
    player.lap = 1;
    player.lapStart = 52000;
    player.bestLapMs = 42180;
    player.totalDist = track.length + track.length * 0.62;
    const s = track.samples[760];
    player.x = s.x + 18;
    player.y = s.y - 12;
    player.angle = s.angle + 0.35;
    player.speed = 430;
    player.slide = -95;
    player.drifting = true;
    player.sample = 760;
    cars[1].totalDist = player.totalDist + 260;
    cars[1].x = track.samples[820].x;
    cars[1].y = track.samples[820].y;
    cars[1].angle = track.samples[820].angle;
    cars[1].sample = 820;
    cars[2].totalDist = player.totalDist + 120;
    cars[2].x = track.samples[790].x + 20;
    cars[2].y = track.samples[790].y;
    cars[2].angle = track.samples[790].angle;
    cars[2].sample = 790;
    cars[3].totalDist = player.totalDist - 90;
    cars[3].x = track.samples[720].x - 14;
    cars[3].y = track.samples[720].y + 8;
    cars[3].angle = track.samples[720].angle;
    cars[3].sample = 720;
    // A few skid marks and dust behind the player.
    for (let i = 0; i < 8; i++) {
      state.skids.push({
        x1: player.x - Math.cos(player.angle) * (30 + i * 12),
        y1: player.y - Math.sin(player.angle) * (30 + i * 12) + (i % 2 ? 8 : -8),
        x2: player.x - Math.cos(player.angle) * (40 + i * 12),
        y2: player.y - Math.sin(player.angle) * (40 + i * 12) + (i % 2 ? 8 : -8),
        life: 0.7,
      });
    }
    for (let i = 0; i < 10; i++) {
      state.particles.push({
        x: player.x - Math.cos(player.angle) * (20 + i * 6) + (i % 3 - 1) * 14,
        y: player.y - Math.sin(player.angle) * (20 + i * 6) + (i % 2 ? 10 : -10),
        r: 3 + (i % 4),
        life: 0.5,
        color: '#cfc9bd',
      });
    }
    return;
  }
  if (scene === 'finish') {
    state.phase = 'finished';
    state.raceMs = 132480;
    player.lap = TRACK.laps;
    player.lapStart = 88400;
    player.bestLapMs = 41890;
    player.lastLapMs = 44080;
    player.finishMs = 132480;
    player.finished = true;
    player.totalDist = TRACK.laps * track.length + 12;
    const s = track.samples[12];
    player.x = s.x;
    player.y = s.y;
    player.angle = s.angle;
    player.speed = 120;
    player.sample = 12;
    cars[1].totalDist = player.totalDist - 180;
    cars[1].x = track.samples[1360].x;
    cars[1].y = track.samples[1360].y;
    cars[1].angle = track.samples[1360].angle;
    cars[1].sample = 1360;
    return;
  }
  // Unknown scene: fall back to the title.
  state.phase = 'title';
  state.camMode = 'overview';
}
