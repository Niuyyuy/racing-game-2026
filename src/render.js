// Ashfall Circuit — rendering. One clear job: draw the world, the cars, the
// particles and the HUD onto the canvas, nothing else.
import { TRACK, CAR, RACE, VIEW } from './config.js';

export function fmtTime(ms) {
  if (ms === null || ms === undefined) return '--:--.---';
  const total = Math.max(0, Math.floor(ms));
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const frac = total % 1000;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(frac).padStart(3, '0')}`;
}

export function drawWorld(ctx, state, cam) {
  const { track } = state;
  ctx.save();
  ctx.translate(VIEW.width / 2 - cam.x, VIEW.height / 2 - cam.y);
  drawGround(ctx, state);
  drawTrack(ctx, state);
  drawSkids(ctx, state);
  drawParticles(ctx, state);
  for (const car of state.cars) drawCar(ctx, car);
  ctx.restore();
}

function drawGround(ctx, state) {
  // Ash-grey grass with faint patch noise, plus a dark runoff ring.
  ctx.fillStyle = '#5c6650';
  ctx.fillRect(-1600, -1400, 3200, 2800);
  ctx.fillStyle = '#55604a';
  const rnd = state.groundDots;
  for (let i = 0; i < rnd.length; i++) {
    const d = rnd[i];
    ctx.globalAlpha = 0.16;
    ctx.beginPath();
    ctx.arc(d[0], d[1], d[2], 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Volcanic ash drifts: pale grey patches near the circuit.
  ctx.fillStyle = '#8a8d84';
  for (let i = 0; i < 26; i++) {
    const d = rnd[i];
    ctx.globalAlpha = 0.10;
    ctx.beginPath();
    ctx.ellipse(d[0] * 1.6, d[1] * 1.4, 60 + (i % 5) * 22, 26 + (i % 3) * 12, (i % 7) * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function strokeCentreline(ctx, track, width, style) {
  const s = track.samples;
  ctx.beginPath();
  ctx.moveTo(s[0].x, s[0].y);
  for (let i = 1; i < s.length; i++) ctx.lineTo(s[i].x, s[i].y);
  ctx.closePath();
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

function drawTrack(ctx, state) {
  const { track } = state;
  // Runoff, then kerbs, then asphalt, then centre dashes.
  strokeCentreline(ctx, track, TRACK.width + 46, '#4a4f43');
  strokeCentreline(ctx, track, TRACK.width + TRACK.kerb * 2, '#c8352b');
  // Kerb stripes: short white dashes along both edges.
  const s = track.samples;
  ctx.lineWidth = TRACK.kerb;
  for (let i = 0; i < s.length; i += 2) {
    const p = s[i];
    const nx = -Math.sin(p.angle);
    const ny = Math.cos(p.angle);
    const w = TRACK.width / 2 + TRACK.kerb / 2;
    ctx.strokeStyle = (Math.floor(i / 14) % 2 === 0) ? '#e8e4da' : '#c8352b';
    ctx.beginPath();
    ctx.moveTo(p.x + nx * w, p.y + ny * w);
    ctx.lineTo(p.x + nx * (w + 2), p.y + ny * (w + 2));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p.x - nx * w, p.y - ny * w);
    ctx.lineTo(p.x - nx * (w + 2), p.y - ny * (w + 2));
    ctx.stroke();
  }
  strokeCentreline(ctx, track, TRACK.width, '#33363b');
  // Centre dashes.
  ctx.setLineDash([26, 34]);
  strokeCentreline(ctx, track, 3, '#d8d4c8');
  ctx.setLineDash([]);
  // Start/finish: checkered band across the asphalt at sample 0.
  const p0 = s[0];
  const nx = -Math.sin(p0.angle);
  const ny = Math.cos(p0.angle);
  const half = TRACK.width / 2;
  const cell = TRACK.width / 8;
  for (let r = -4; r < 4; r++) {
    for (let c = 0; c < 2; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f2efe6' : '#1c1e22';
      const ax = p0.x + nx * (r * cell) - Math.cos(p0.angle) * (c * 7 - 7);
      const ay = p0.y + ny * (r * cell) - Math.sin(p0.angle) * (c * 7 - 7);
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(p0.angle);
      ctx.fillRect(-3.5, -cell / 2, 7, cell);
      ctx.restore();
    }
  }
  // Corner number boards: small trackside signs at the sharp turns.
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const boards = [[150, 'T1'], [430, 'T2'], [760, 'T3'], [1080, 'T4']];
  for (const [idx, label] of boards) {
    const p = s[idx % s.length];
    const ox = -Math.sin(p.angle) * (TRACK.width / 2 + 34);
    const oy = Math.cos(p.angle) * (TRACK.width / 2 + 34);
    ctx.fillStyle = '#20242a';
    ctx.fillRect(p.x + ox - 20, p.y + oy - 13, 40, 26);
    ctx.strokeStyle = '#ffc53d';
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x + ox - 20, p.y + oy - 13, 40, 26);
    ctx.fillStyle = '#ffc53d';
    ctx.fillText(label, p.x + ox, p.y + oy + 1);
  }
}

function drawSkids(ctx, state) {
  ctx.strokeStyle = 'rgba(20,20,22,0.55)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const mark of state.skids) {
    ctx.globalAlpha = Math.max(0, mark.life);
    ctx.beginPath();
    ctx.moveTo(mark.x1, mark.y1);
    ctx.lineTo(mark.x2, mark.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawParticles(ctx, state) {
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 4, CAR.length / 2 + 2, CAR.width / 2 + 2, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: long nose, tapered tail, cockpit, nose stripe, number.
  ctx.fillStyle = car.color;
  roundRect(ctx, -CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(-2, -CAR.width / 2 + 2, 12, CAR.width - 4);
  ctx.fillStyle = '#14161a';
  roundRect(ctx, -4, -CAR.width / 2 + 3, 12, CAR.width - 6, 3);
  ctx.fill();
  ctx.fillStyle = '#9fc4e8';
  ctx.fillRect(4, -CAR.width / 2 + 4, 7, CAR.width - 8);
  // Wheels.
  ctx.fillStyle = '#101114';
  ctx.fillRect(-CAR.length / 2 + 3, -CAR.width / 2 - 3, 8, 4);
  ctx.fillRect(-CAR.length / 2 + 3, CAR.width / 2 - 1, 8, 4);
  ctx.fillRect(CAR.length / 2 - 11, -CAR.width / 2 - 3, 8, 4);
  ctx.fillRect(CAR.length / 2 - 11, CAR.width / 2 - 1, 8, 4);
  // Rear wing + headlights.
  ctx.fillStyle = '#14161a';
  ctx.fillRect(-CAR.length / 2 - 3, -CAR.width / 2 - 1, 4, CAR.width + 2);
  ctx.fillStyle = '#fff6c8';
  ctx.fillRect(CAR.length / 2 - 1, -CAR.width / 2 + 3, 2, 4);
  ctx.fillRect(CAR.length / 2 - 1, CAR.width / 2 - 7, 2, 4);
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawHud(ctx, state) {
  const p = state.player;
  const pos = state.positions.get(p) || 1;
  const speedKmh = Math.round(Math.abs(p.speed) * RACE.kmhPerPx);
  ctx.save();
  // Top-left: lap + position.
  ctx.fillStyle = 'rgba(16,18,22,0.72)';
  roundRect(ctx, 18, 16, 250, 92, 10);
  ctx.fill();
  ctx.fillStyle = '#ffc53d';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`LAP ${Math.min(p.lap + 1, TRACK.laps)}/${TRACK.laps}`, 34, 56);
  ctx.fillStyle = '#f2efe6';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${pos}${pos === 1 ? 'ST' : pos === 2 ? 'ND' : pos === 3 ? 'RD' : 'TH'}  / 4`, 34, 92);
  // Top-right: speed.
  ctx.fillStyle = 'rgba(16,18,22,0.72)';
  roundRect(ctx, VIEW.width - 218, 16, 200, 92, 10);
  ctx.fill();
  ctx.fillStyle = '#f2efe6';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${speedKmh}`, VIEW.width - 66, 62);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#9aa0a8';
  ctx.fillText('km/h', VIEW.width - 34, 62);
  ctx.fillStyle = '#ffc53d';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(p.drifting ? 'DRIFT!' : (p.scraping ? 'OFF TRACK' : ''), VIEW.width - 34, 92);
  // Bottom-left: times.
  ctx.fillStyle = 'rgba(16,18,22,0.72)';
  roundRect(ctx, 18, VIEW.height - 96, 330, 78, 10);
  ctx.fill();
  ctx.fillStyle = '#9aa0a8';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LAP', 34, VIEW.height - 66);
  ctx.fillText('BEST', 34, VIEW.height - 38);
  ctx.fillStyle = '#f2efe6';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(fmtTime(state.raceMs - p.lapStart), 96, VIEW.height - 62);
  ctx.fillText(fmtTime(p.bestLapMs), 96, VIEW.height - 34);
  // Bottom-right: lap progress bar + total time.
  ctx.fillStyle = 'rgba(16,18,22,0.72)';
  roundRect(ctx, VIEW.width - 348, VIEW.height - 96, 330, 78, 10);
  ctx.fill();
  ctx.fillStyle = '#9aa0a8';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('RACE', VIEW.width - 332, VIEW.height - 66);
  ctx.fillStyle = '#f2efe6';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(fmtTime(state.raceMs), VIEW.width - 282, VIEW.height - 62);
  const prog = Math.min(1, Math.max(0, p.totalDist / (TRACK.laps * state.track.length)));
  ctx.fillStyle = '#3a3f46';
  roundRect(ctx, VIEW.width - 332, VIEW.height - 48, 298, 10, 5);
  ctx.fill();
  ctx.fillStyle = '#ffc53d';
  roundRect(ctx, VIEW.width - 332, VIEW.height - 48, 298 * prog, 10, 5);
  ctx.fill();
  // Countdown lights.
  if (state.phase === 'countdown') {
    const n = 3 - Math.floor(state.countdownMs / 1000);
    ctx.fillStyle = 'rgba(16,18,22,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(VIEW.width / 2 - 90 + i * 90, VIEW.height / 2 - 40, 34, 0, Math.PI * 2);
      ctx.fillStyle = i < n ? '#e8492f' : '#3a3f46';
      ctx.fill();
      ctx.strokeStyle = '#f2efe6';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.fillStyle = '#f2efe6';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ASHFALL CIRCUIT — 3 LAPS', VIEW.width / 2, VIEW.height / 2 + 70);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#c8ccd2';
    ctx.fillText('Arrows / WASD to drive — brake early for the hairpin', VIEW.width / 2, VIEW.height / 2 + 100);
  }
  ctx.restore();
}

export function drawTitle(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(12,14,17,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffc53d';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText('ASHFALL CIRCUIT', VIEW.width / 2, 240);
  ctx.fillStyle = '#f2efe6';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('3 laps · 4 cars · one volcano road', VIEW.width / 2, 292);
  ctx.fillStyle = '#14161a';
  roundRect(ctx, VIEW.width / 2 - 130, 330, 260, 62, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffc53d';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffc53d';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('CLICK OR PRESS ENTER', VIEW.width / 2, 370);
  ctx.fillStyle = '#c8ccd2';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Arrows / WASD — accelerate, brake, steer · R restart · M mute', VIEW.width / 2, 440);
  ctx.fillText('Brake early for the hairpin at T2. The ash eats your grip off the line.', VIEW.width / 2, 468);
  ctx.restore();
}

export function drawFinish(ctx, state) {
  const p = state.player;
  const pos = state.positions.get(p) || 1;
  ctx.save();
  ctx.fillStyle = 'rgba(12,14,17,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#14161a';
  roundRect(ctx, VIEW.width / 2 - 260, 150, 520, 360, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffc53d';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffc53d';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(pos === 1 ? 'YOU WIN!' : 'RACE OVER', VIEW.width / 2, 220);
  ctx.fillStyle = '#f2efe6';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`Finished ${pos}${pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th'} of 4`, VIEW.width / 2, 268);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#c8ccd2';
  ctx.fillText(`Total time  ${fmtTime(p.finishMs)}`, VIEW.width / 2, 320);
  ctx.fillText(`Best lap  ${fmtTime(p.bestLapMs)}`, VIEW.width / 2, 354);
  ctx.fillText(`Last lap  ${fmtTime(p.lastLapMs)}`, VIEW.width / 2, 388);
  ctx.fillStyle = '#ffc53d';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press R or click to race again', VIEW.width / 2, 452);
  ctx.restore();
}
