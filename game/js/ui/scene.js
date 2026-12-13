// Canvas harbor scene: sky, lighthouse, bell buoys, animated water, pier and angler.
import { drawFish } from './fishart.js';

const PHASES = {
  dawn:  { sky: ['#2e4a72', '#c96f4a', '#f7c873'], sun: '#ffd98a', sunY: 0.46, water: ['#2a6b7a', '#123c4a'], hill: '#33566b', hill2: '#22424f', glow: 0.9 },
  day:   { sky: ['#3f8fd2', '#8fd0ee', '#dff4f7'], sun: '#fff3b0', sunY: 0.16, water: ['#2f93ad', '#14586e'], hill: '#4d7d74', hill2: '#33594f', glow: 0.55 },
  dusk:  { sky: ['#3b2d5e', '#b44a63', '#f79d5c'], sun: '#ffb36b', sunY: 0.48, water: ['#3a5f7d', '#1b2f4a'], hill: '#3d3a5e', hill2: '#2a2a45', glow: 1 },
  night: { sky: ['#060d24', '#12264a', '#1d3a5f'], sun: '#eef3ff', sunY: 0.18, water: ['#173d57', '#081c2e'], hill: '#14283e', hill2: '#0c1c2e', glow: 0.5 },
};
function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function mix(a, b, t) { return a + (b - a) * t; }

export function drawScene(ctx, view, w, h) {
  const t = view.t || 0;
  const phase = PHASES[view.timePhase] || PHASES.dawn;
  const pal = (view.spot && view.spot.palette) || {};
  const horizon = h * 0.52;
  const weatherId = view.weather ? view.weather.id : 'clear';
  const cast = view.cast || { state: 'idle' };
  const fight = view.fight || null;

  // --- sky ---
  const usePal = view.timePhase === 'day';
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, usePal && pal.skyTop ? pal.skyTop : phase.sky[0]);
  sky.addColorStop(0.62, usePal && pal.skyMid ? pal.skyMid : phase.sky[1]);
  sky.addColorStop(1, phase.sky[2]);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, horizon + 2);

  if (view.timePhase === 'night' || view.timePhase === 'dawn') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 90; i++) {
      const sx = hash(i) * w, sy = hash(i + 200) * horizon * 0.7;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.4 + i));
      ctx.globalAlpha = tw * (view.timePhase === 'night' ? 0.95 : 0.4);
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  // sun / moon with glow
  const sunX = w * 0.72, sunY = h * phase.sunY;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, w * 0.3);
  glow.addColorStop(0, phase.sun); glow.addColorStop(0.18, 'rgba(255,205,120,0.45)');
  glow.addColorStop(1, 'rgba(255,205,120,0)');
  ctx.globalAlpha = phase.glow; ctx.fillStyle = glow;
  ctx.fillRect(sunX - w * 0.3, sunY - w * 0.3, w * 0.6, w * 0.6); ctx.globalAlpha = 1;
  ctx.fillStyle = phase.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, view.timePhase === 'night' ? 26 : 34, 0, Math.PI * 2); ctx.fill();
  if (view.timePhase === 'night') {
    ctx.fillStyle = 'rgba(160,180,210,0.5)';
    [[-8, -4, 6], [9, 7, 4.5], [4, -11, 3.5]].forEach(([dx, dy, r]) => {
      ctx.beginPath(); ctx.arc(sunX + dx, sunY + dy, r, 0, Math.PI * 2); ctx.fill();
    });
  }

  // clouds drifting
  ctx.fillStyle = view.timePhase === 'night' ? 'rgba(30,50,85,0.8)' : 'rgba(255,244,225,0.75)';
  for (let i = 0; i < 7; i++) {
    const cx = ((hash(i + 40) * 1.3 + t * 0.006 * (1 + i * 0.14)) % 1.3 - 0.15) * w;
    const cy = h * (0.07 + hash(i + 60) * 0.24), s = 0.7 + hash(i + 80) * 0.9;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 74 * s, 17 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 44 * s, cy + 5 * s, 52 * s, 13 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 48 * s, cy + 6 * s, 46 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // gulls
  ctx.strokeStyle = 'rgba(20,40,55,0.75)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const gx = ((hash(i + 90) + t * 0.014 * (1 + i * 0.1)) % 1.15 - 0.07) * w;
    const gy = h * (0.14 + hash(i + 110) * 0.16) + Math.sin(t * 2 + i * 2) * 5;
    const flap = Math.sin(t * 7 + i * 1.7) * 6;
    ctx.beginPath();
    ctx.moveTo(gx - 13, gy + flap); ctx.quadraticCurveTo(gx - 4, gy - 4, gx, gy);
    ctx.quadraticCurveTo(gx + 4, gy - 4, gx + 13, gy + flap); ctx.stroke();
  }

  // --- layered hills + lighthouse headland (right) ---
  const hillFar = pal.hill || phase.hill;
  ctx.fillStyle = hillFar; ctx.globalAlpha = 0.72;
  ctx.beginPath(); ctx.moveTo(0, horizon);
  for (let x = 0; x <= w; x += 32) {
    const y = horizon - h * (0.1 + 0.075 * Math.sin(x / w * 5.2 + 1.2) + 0.04 * Math.sin(x / w * 13));
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, horizon); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;

  ctx.fillStyle = phase.hill2;
  ctx.beginPath(); ctx.moveTo(w * 0.6, horizon);
  ctx.quadraticCurveTo(w * 0.78, horizon - h * 0.17, w * 0.9, horizon - h * 0.1);
  ctx.quadraticCurveTo(w * 0.98, horizon - h * 0.05, w, horizon - h * 0.02);
  ctx.lineTo(w, horizon); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, horizon);
  ctx.quadraticCurveTo(w * 0.1, horizon - h * 0.09, w * 0.24, horizon - h * 0.015);
  ctx.lineTo(w * 0.3, horizon); ctx.closePath(); ctx.fill();
  // pine silhouettes on headland
  ctx.fillStyle = 'rgba(8,26,30,0.9)';
  for (let i = 0; i < 9; i++) {
    const px = w * (0.66 + i * 0.036), py = horizon - h * (0.055 + 0.05 * Math.sin(i * 1.1));
    const ph = 26 + hash(i + 300) * 22;
    ctx.beginPath();
    ctx.moveTo(px, py - ph); ctx.lineTo(px - 9, py); ctx.lineTo(px + 9, py); ctx.closePath(); ctx.fill();
    ctx.fillRect(px - 2, py - 4, 4, 8);
  }
  drawLighthouse(ctx, w * 0.885, horizon - h * 0.095, t, view.timePhase);

  // --- water ---
  const wat = ctx.createLinearGradient(0, horizon, 0, h);
  wat.addColorStop(0, usePal && pal.waterTop ? pal.waterTop : phase.water[0]);
  wat.addColorStop(1, usePal && pal.waterDeep ? pal.waterDeep : phase.water[1]);
  ctx.fillStyle = wat; ctx.fillRect(0, horizon, w, h - horizon);
  // sun reflection column
  for (let i = 0; i < 46; i++) {
    const ry = horizon + 6 + i * (h - horizon) / 46;
    const spread = 14 + i * 3.4;
    const rx = sunX + Math.sin(t * 2.2 + i * 1.7) * spread * 0.55 + (hash(i + 500) - 0.5) * spread;
    ctx.fillStyle = view.timePhase === 'night' ? 'rgba(210,230,255,0.5)' : 'rgba(255,214,130,0.55)';
    ctx.globalAlpha = 0.16 + 0.5 * hash(i + 520) * (1 - i / 60);
    ctx.fillRect(rx, ry, 16 + hash(i + 540) * 42, 2.6);
  }
  ctx.globalAlpha = 1;
  // animated wave lines
  for (let row = 0; row < 13; row++) {
    const wy = horizon + 12 + row * (h - horizon - 18) / 13;
    const amp = 1.6 + row * 0.35;
    ctx.strokeStyle = `rgba(255,255,255,${0.05 + row * 0.012})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 26) {
      const y = wy + Math.sin(x * 0.014 + t * (1.1 + row * 0.07) + row * 1.9) * amp;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // sparkles
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 70; i++) {
    const sx = hash(i + 700) * w;
    const sy = horizon + 8 + hash(i + 720) * (h - horizon - 16);
    const tw = Math.max(0, Math.sin(t * 3 + i * 2.7));
    ctx.globalAlpha = tw * 0.55;
    ctx.fillRect(sx, sy, 5, 1.8);
  }
  ctx.globalAlpha = 1;

  // distant sailboat
  drawBoat(ctx, w * (0.47 + 0.012 * Math.sin(t * 0.24)), horizon - 4 + Math.sin(t * 0.9) * 2.5, 0.85, view.timePhase);
  // bell buoys — they toll on a 14s cycle; view.bell carries the toll state
  const bell = view.bell || {};
  drawBuoy(ctx, w * 0.585, h * 0.655 + Math.sin(t * 1.5) * 4, 1, t, bell);
  drawBuoy(ctx, w * 0.83, h * 0.6 + Math.sin(t * 1.25 + 2) * 3.4, 0.72, t + 1.6, bell);
  drawBuoy(ctx, w * 0.44, h * 0.83 + Math.sin(t * 1.7 + 4) * 5, 1.3, t + 3.1, bell);

  // fish shadow approaching the bobber
  if (view.fishShadow) {
    const fx = view.fishShadow.x * w, fy = view.fishShadow.y * h;
    const wig = Math.sin(t * 6) * 0.08;
    ctx.save(); ctx.translate(fx, fy); ctx.rotate(wig);
    ctx.fillStyle = 'rgba(6,30,42,0.5)';
    ctx.beginPath(); ctx.ellipse(0, 0, 52, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-48, 0); ctx.lineTo(-74, -15 + Math.sin(t * 8) * 5); ctx.lineTo(-74, 15 + Math.sin(t * 8) * 5);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(fx, fy, 66 + Math.sin(t * 3) * 6, 17, 0, 0, Math.PI * 2); ctx.stroke();
  }

  // --- pier ---
  const deckY = h * 0.665, pierEnd = w * 0.355;
  ctx.fillStyle = 'rgba(5,25,32,0.35)';
  ctx.fillRect(0, deckY + 16, pierEnd, h - deckY);
  for (let i = 0; i < 5; i++) {
    const px = w * (0.03 + i * 0.075);
    ctx.fillStyle = '#3d2b1c'; ctx.fillRect(px, deckY, 13, h - deckY - 6);
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.beginPath(); ctx.ellipse(px + 6, h * 0.9, 30 + Math.sin(t * 2 + i) * 5, 5, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#6b4a2c'; ctx.fillRect(0, deckY, pierEnd, 15);
  ctx.fillStyle = '#845c36'; ctx.fillRect(0, deckY, pierEnd, 6);
  ctx.strokeStyle = 'rgba(40,24,12,0.55)'; ctx.lineWidth = 2;
  for (let x = 24; x < pierEnd; x += 46) { ctx.beginPath(); ctx.moveTo(x, deckY); ctx.lineTo(x, deckY + 15); ctx.stroke(); }
  // crates, bucket, coiled rope, lantern post
  ctx.fillStyle = '#7a5836'; ctx.fillRect(w * 0.045, deckY - 40, 44, 40);
  ctx.fillStyle = '#8d683f'; ctx.fillRect(w * 0.045, deckY - 40, 44, 9);
  ctx.strokeStyle = 'rgba(40,24,12,0.6)'; ctx.strokeRect(w * 0.045, deckY - 40, 44, 40);
  ctx.fillStyle = '#2e6b7a';
  ctx.beginPath(); ctx.moveTo(w * 0.315, deckY - 30); ctx.lineTo(w * 0.315 + 34, deckY - 30);
  ctx.lineTo(w * 0.315 + 29, deckY); ctx.lineTo(w * 0.315 + 5, deckY); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(w * 0.135, deckY - 4, 26, 7, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(w * 0.135, deckY - 9, 19, 5.5, 0, 0, Math.PI * 2); ctx.stroke();
  const lampX = w * 0.055;
  ctx.fillStyle = '#26333a'; ctx.fillRect(lampX, deckY - 118, 7, 118);
  ctx.fillRect(lampX - 3, deckY - 126, 15, 8);
  const lampOn = view.timePhase !== 'day';
  if (lampOn) {
    const lg = ctx.createRadialGradient(lampX + 3, deckY - 104, 2, lampX + 3, deckY - 104, 74);
    lg.addColorStop(0, 'rgba(255,214,130,0.85)'); lg.addColorStop(1, 'rgba(255,214,130,0)');
    ctx.fillStyle = lg; ctx.fillRect(lampX - 72, deckY - 178, 150, 150);
  }
  ctx.fillStyle = lampOn ? '#ffd98a' : '#9db3a8';
  ctx.fillRect(lampX - 5, deckY - 116, 17, 22);
  ctx.strokeStyle = '#26333a'; ctx.lineWidth = 2; ctx.strokeRect(lampX - 5, deckY - 116, 17, 22);

  // --- angler + rod + line ---
  const ax = w * 0.265, ay = deckY;
  const tension = fight ? Math.min(1.2, fight.tension || 0) : 0;
  const lineLimit = view.lineLimit > 0 ? view.lineLimit : 1;
  const tension01 = Math.min(1.25, tension / lineLimit); // 1 = snap point
  const lean = cast.state === 'fight' ? tension01 * 0.22 : cast.state === 'aiming' ? -0.1 - (cast.power || 0) * 0.14 : 0.03;
  drawAngler(ctx, ax, ay, lean, t);
  const handX = ax + 34 + lean * 60, handY = ay - 88;
  let rodAng = -0.72; // radians, up-right
  if (cast.state === 'aiming') rodAng = -1.25 - (cast.power || 0) * 0.35;
  if (cast.state === 'flying') rodAng = -0.28;
  if (cast.state === 'waiting' || cast.state === 'bite') rodAng = -0.55;
  if (cast.state === 'fight') rodAng = -0.66 + tension01 * 0.3;
  const rodLen = w * 0.21;
  const bend = cast.state === 'fight' ? 14 + tension01 * 108
    : cast.state === 'aiming' ? (cast.power || 0) * 40 : 9;
  const tipX = handX + Math.cos(rodAng) * rodLen;
  const tipY = handY + Math.sin(rodAng) * rodLen + bend * 0.55;
  const ctrlX = handX + Math.cos(rodAng) * rodLen * 0.55;
  const ctrlY = handY + Math.sin(rodAng) * rodLen * 0.55 + bend * 0.18;
  ctx.strokeStyle = '#4a3220'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(handX - 16, handY + 12);
  ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY); ctx.stroke();
  ctx.strokeStyle = '#8d683f'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(handX, handY); ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY); ctx.stroke();
  // reel
  ctx.fillStyle = '#d9a441';
  ctx.beginPath(); ctx.arc(handX + 4, handY + 15, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#26333a';
  ctx.beginPath(); ctx.arc(handX + 4, handY + 15, 3.5, 0, Math.PI * 2); ctx.fill();

  // line target: bobber or fighting fish
  let lineX = null, lineY = null;
  if (cast.bobberX != null && cast.state !== 'idle' && cast.state !== 'aiming') {
    lineX = cast.bobberX * w; lineY = cast.bobberY * h;
  }
  let jumpFish = null;
  if (fight && fight.species) {
    const distFrac = Math.max(0.05, Math.min(1, (fight.distance || 20) / 45));
    const fx = mix(w * 0.4, w * 0.88, distFrac);
    const fy = h * 0.72 + Math.sin(t * 2.4) * 4;
    const st = fight.fishState || 'rest';
    if (st === 'jump') {
      const p = Math.min(1, (fight.stateT || 0) / 0.9);
      jumpFish = { x: fx, y: fy - Math.sin(p * Math.PI) * h * 0.17, rot: (p - 0.5) * 1.5 };
      lineX = jumpFish.x; lineY = jumpFish.y;
      drawSplash(ctx, fx, fy + 6, 1.25, t);
    } else {
      lineX = fx; lineY = fy;
      // thrashing shadow + white water at the fish
      ctx.fillStyle = 'rgba(6,30,42,0.55)';
      ctx.beginPath(); ctx.ellipse(fx, fy + 8, 58, 14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2.4;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(fx, fy + 6, 34 + i * 22 + Math.sin(t * 5 + i) * 6, 9 + i * 5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      // the fish itself breaks the surface: flat-out on a run, tail-up on a dive
      ctx.save(); ctx.translate(fx, fy + (st === 'dive' ? 16 : 2));
      if (st === 'run') ctx.rotate(Math.sin(t * 9) * 0.07);
      if (st === 'dive') ctx.rotate(0.85 + Math.sin(t * 7) * 0.1);
      drawFish(ctx, fight.species, 0, 0, st === 'rest' ? 0.8 : 1.0, true, st === 'rest' ? 0.55 : 0.95);
      ctx.restore();
      if (st === 'run' || st === 'dive') drawSplash(ctx, fx, fy + 4, st === 'run' ? 1 : 0.8, t);
    }
  }
  if (lineX != null) {
    const inFight = cast.state === 'fight' && fight;
    const sag = inFight ? Math.max(0, 10 - tension01 * 12) : 42;
    // line color + vibration tell the fight state at a glance
    const lineColors = { run: '#ff9a5c', dive: '#b48ce8', jump: '#f2c96b', rest: 'rgba(246,236,215,0.92)' };
    ctx.strokeStyle = inFight ? (lineColors[fight.fishState] || lineColors.rest)
      : 'rgba(246,236,215,0.9)';
    ctx.lineWidth = inFight ? 1.7 + tension01 * 1.6 : 1.7;
    const vib = inFight ? Math.sin(t * 46) * tension01 * 5 : 0;
    ctx.beginPath(); ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo((tipX + lineX) / 2,
      Math.max(tipY, lineY) + sag - Math.abs(lineX - tipX) * 0.08 + vib, lineX, lineY);
    ctx.stroke();
    if (inFight) {
      // visible hook + lure where the line meets the fish
      ctx.strokeStyle = '#e8eef2'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(lineX + 4, lineY + 7, 7, Math.PI * 0.9, Math.PI * 2.15); ctx.stroke();
      ctx.fillStyle = '#e4573d';
      ctx.beginPath(); ctx.arc(lineX, lineY, 4.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f2c96b';
      ctx.beginPath(); ctx.arc(lineX - 7, lineY + 3, 3.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  // bobber
  if (cast.bobberX != null && ['flying', 'waiting', 'bite'].includes(cast.state)) {
    const bx = cast.bobberX * w;
    const dip = cast.state === 'bite' ? 9 + Math.sin(t * 26) * 4 : Math.sin(t * 2.6) * 3;
    const by = cast.bobberY * h + dip;
    if (cast.state !== 'flying') {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.8;
      for (let i = 0; i < 2; i++) {
        ctx.beginPath();
        ctx.ellipse(bx, cast.bobberY * h + 4, 15 + i * 15 + Math.sin(t * 3 + i * 2) * 4, 4.5 + i * 3.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#e4573d';
    ctx.beginPath(); ctx.arc(bx, by, 9, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#f6ecd7';
    ctx.beginPath(); ctx.arc(bx, by, 9, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#26333a'; ctx.fillRect(bx - 1.6, by - 20, 3.2, 12);
    if (cast.state === 'bite') {
      ctx.font = 'bold 54px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#f2c96b'; ctx.strokeStyle = '#7a4a05'; ctx.lineWidth = 5;
      const ey = by - 44 + Math.sin(t * 10) * 4;
      ctx.strokeText('!', bx, ey); ctx.fillText('!', bx, ey);
    }
  }
  if (jumpFish && fight.species) {
    ctx.save(); ctx.translate(jumpFish.x, jumpFish.y); ctx.rotate(jumpFish.rot);
    drawFish(ctx, fight.species, 0, 0, 1.05, true, 1);
    ctx.restore();
  }
  if (view.caughtFish) {
    const bob = Math.sin(t * 2.2) * 5;
    ctx.strokeStyle = 'rgba(246,236,215,0.9)'; ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.moveTo(tipX, tipY); ctx.lineTo(ax + 118, ay - 128 + bob); ctx.stroke();
    drawFish(ctx, view.caughtFish, ax + 118, ay - 104 + bob, 1.15, false, 1);
  }

  // splash particles (x,y fractions; vy fraction/sec; life 0..1)
  if (view.particles) {
    for (const p of view.particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.fillStyle = p.kind === 'gold' ? '#f2c96b' : 'rgba(240,250,255,0.95)';
      ctx.beginPath(); ctx.arc(p.x * w, p.y * h, p.size || 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // weather overlays
  if (weatherId === 'rain' || weatherId === 'storm') {
    ctx.strokeStyle = 'rgba(200,225,245,0.5)'; ctx.lineWidth = 1.6;
    const n = weatherId === 'storm' ? 150 : 85;
    for (let i = 0; i < n; i++) {
      const rx = (hash(i + 900) * w + t * 260) % w;
      const ry = (hash(i + 950) * h + t * 640) % h;
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 7, ry + 19); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(30,50,70,0.16)'; ctx.fillRect(0, 0, w, h);
  }
  if (weatherId === 'fog') {
    for (let i = 0; i < 4; i++) {
      const fy = horizon - 26 + i * 44 + Math.sin(t * 0.5 + i) * 7;
      const fg = ctx.createLinearGradient(0, fy - 30, 0, fy + 30);
      fg.addColorStop(0, 'rgba(225,235,238,0)'); fg.addColorStop(0.5, 'rgba(225,235,238,0.5)');
      fg.addColorStop(1, 'rgba(225,235,238,0)');
      ctx.fillStyle = fg; ctx.fillRect(0, fy - 30, w, 60);
    }
  }
  // vignette
  const vg = ctx.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, w * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(4,20,28,0.34)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
}

// Deterministic splash droplets arcing off the surface (always visible in a still).
function drawSplash(ctx, x, y, s, t) {
  ctx.fillStyle = 'rgba(240,250,255,0.95)';
  for (let i = 0; i < 26; i++) {
    const cyc = (t * (0.9 + hash(i + 31) * 0.7) + hash(i + 47)) % 1;
    const vx = (hash(i + 61) - 0.5) * 150 * s;
    const vy = -(70 + hash(i + 83) * 130) * s;
    const px = x + vx * cyc;
    const py = y + vy * cyc + 210 * s * cyc * cyc;
    if (py > y + 8) continue;
    ctx.globalAlpha = 0.95 * (1 - cyc * 0.55);
    ctx.beginPath(); ctx.arc(px, py, (1.8 + hash(i + 97) * 3) * s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.ellipse(x, y + 3, 52 * s, 10 * s, 0, 0, Math.PI * 2); ctx.stroke();
}

function drawLighthouse(ctx, x, baseY, t, phase) {
  const H = 128;
  if (phase === 'dusk' || phase === 'night' || phase === 'dawn') {
    const ang = Math.sin(t * 0.45) * 0.5 - 0.12;
    ctx.save(); ctx.translate(x, baseY - H + 12); ctx.rotate(ang);
    const beam = ctx.createLinearGradient(0, 0, -430, 0);
    beam.addColorStop(0, 'rgba(255,230,160,0.5)'); beam.addColorStop(1, 'rgba(255,230,160,0)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-430, -42); ctx.lineTo(-430, 42); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#5a4a3a';
  ctx.beginPath(); ctx.moveTo(x - 30, baseY + 8); ctx.lineTo(x + 32, baseY + 8);
  ctx.lineTo(x + 18, baseY - 14); ctx.lineTo(x - 18, baseY - 14); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 4; i++) {
    const y0 = baseY - 12 - i * 27, y1 = y0 - 27;
    const w0 = 17 - i * 1.7, w1 = 17 - (i + 1) * 1.7;
    ctx.fillStyle = i % 2 ? '#c94f3d' : '#f2ead8';
    ctx.beginPath();
    ctx.moveTo(x - w0, y0); ctx.lineTo(x + w0, y0); ctx.lineTo(x + w1, y1); ctx.lineTo(x - w1, y1);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#26333a'; ctx.fillRect(x - 15, baseY - H - 2, 30, 7);
  ctx.fillStyle = '#ffd98a'; ctx.fillRect(x - 10, baseY - H + 5, 20, 17);
  ctx.strokeStyle = '#26333a'; ctx.lineWidth = 2; ctx.strokeRect(x - 10, baseY - H + 5, 20, 17);
  ctx.fillStyle = '#26333a';
  ctx.beginPath(); ctx.moveTo(x - 14, baseY - H - 2); ctx.lineTo(x, baseY - H - 22);
  ctx.lineTo(x + 14, baseY - H - 2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3a2c22'; ctx.fillRect(x - 5, baseY - 34, 10, 22);
}

function drawBuoy(ctx, x, y, s, t, bell = {}) {
  // toll ring wave: expanding golden rings for ~1.6s after each toll
  if (bell.tollAge != null && bell.tollAge < 1.6) {
    for (let i = 0; i < 3; i++) {
      const age = bell.tollAge - i * 0.28;
      if (age < 0) continue;
      const r = 26 + age * 130;
      ctx.strokeStyle = `rgba(242,201,107,${Math.max(0, 0.85 - age * 0.55)})`;
      ctx.lineWidth = 3.4 - i * 0.7;
      ctx.beginPath(); ctx.ellipse(x, y + 12 * s, r * s, r * 0.24 * s, 0, 0, Math.PI * 2); ctx.stroke();
    }
    const halo = ctx.createRadialGradient(x, y - 40 * s, 2, x, y - 40 * s, 66 * s);
    halo.addColorStop(0, 'rgba(255,220,140,0.75)'); halo.addColorStop(1, 'rgba(255,220,140,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(x - 66 * s, y - 106 * s, 132 * s, 132 * s);
  } else if (bell.nextIn != null && bell.nextIn < 2) {
    // the bell is about to toll: a soft anticipatory glow so players can time it
    const pulse = 0.25 + 0.3 * Math.abs(Math.sin(t * 6));
    const halo = ctx.createRadialGradient(x, y - 40 * s, 2, x, y - 40 * s, 52 * s);
    halo.addColorStop(0, `rgba(255,220,140,${pulse})`); halo.addColorStop(1, 'rgba(255,220,140,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(x - 52 * s, y - 92 * s, 104 * s, 104 * s);
  }
  const tilt = Math.sin(t * 1.5) * 0.09;
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.scale(s, s);
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, 14, 40 + Math.sin(t * 2.4) * 5, 8, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#b8432f';
  ctx.beginPath(); ctx.moveTo(-26, 12); ctx.lineTo(26, 12); ctx.lineTo(15, -14); ctx.lineTo(-15, -14);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2ead8'; ctx.fillRect(-19, -4, 38, 7);
  ctx.strokeStyle = '#4a3220'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-13, -14); ctx.lineTo(0, -44); ctx.lineTo(13, -14); ctx.stroke();
  // the bell itself — swings hard while tolling
  const swingAmp = bell.tolling ? 0.55 : 0.22;
  const swing = Math.sin(t * (bell.tolling ? 7 : 2.1)) * swingAmp;
  ctx.save(); ctx.translate(0, -42); ctx.rotate(swing);
  ctx.fillStyle = '#d9a441';
  ctx.beginPath(); ctx.moveTo(-11, 16); ctx.quadraticCurveTo(-11, -4, 0, -8);
  ctx.quadraticCurveTo(11, -4, 11, 16); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#9a6d14'; ctx.fillRect(-13, 14, 26, 5);
  ctx.beginPath(); ctx.arc(0, 23, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawBoat(ctx, x, y, s, phase) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = phase === 'night' ? '#0d2036' : '#274b5c';
  ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(38, 0); ctx.lineTo(26, 13); ctx.lineTo(-24, 13);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(-2, -52, 3.5, 52);
  ctx.fillStyle = phase === 'night' ? 'rgba(190,205,230,0.85)' : 'rgba(246,236,215,0.95)';
  ctx.beginPath(); ctx.moveTo(3, -50); ctx.lineTo(3, -4); ctx.lineTo(30, -4); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-4, -44); ctx.lineTo(-4, -4); ctx.lineTo(-24, -4); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawAngler(ctx, x, y, lean, t) {
  const sway = Math.sin(t * 1.3) * 1.6;
  ctx.save(); ctx.translate(x, y); ctx.rotate(lean * 0.55);
  ctx.fillStyle = 'rgba(5,25,32,0.4)';
  ctx.beginPath(); ctx.ellipse(4, 3, 40, 7, 0, 0, Math.PI * 2); ctx.fill();
  // legs + boots
  ctx.strokeStyle = '#22363f'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, -58); ctx.lineTo(-13, -6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, -58); ctx.lineTo(20, -6); ctx.stroke();
  ctx.fillStyle = '#16262e';
  ctx.fillRect(-24, -9, 22, 9); ctx.fillRect(12, -9, 24, 9);
  // coat
  const coat = ctx.createLinearGradient(0, -128, 0, -50);
  coat.addColorStop(0, '#d97b36'); coat.addColorStop(1, '#b45a24');
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-17, -52); ctx.quadraticCurveTo(-21, -104, -11 + sway, -122);
  ctx.quadraticCurveTo(8 + sway, -132, 19, -120);
  ctx.quadraticCurveTo(25, -88, 19, -52);
  ctx.quadraticCurveTo(0, -45, -17, -52); ctx.fill();
  ctx.strokeStyle = 'rgba(90,45,15,0.7)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(3 + sway, -124); ctx.lineTo(2, -52); ctx.stroke();
  ctx.fillStyle = '#f2c96b';
  [-108, -92, -76].forEach(by => { ctx.beginPath(); ctx.arc(3 + sway * 0.6, by, 2.6, 0, Math.PI * 2); ctx.fill(); });
  // scarf
  ctx.fillStyle = '#2e6b7a';
  ctx.beginPath(); ctx.ellipse(4 + sway, -124, 14, 6.5, 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-8 + sway, -120);
  ctx.quadraticCurveTo(-26 + sway + Math.sin(t * 2.4) * 4, -104, -20 + sway, -88);
  ctx.lineTo(-7 + sway, -94); ctx.closePath(); ctx.fill();
  // arms reaching to the rod grip
  ctx.strokeStyle = '#c96a2e'; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(13, -112); ctx.quadraticCurveTo(30, -102, 36, -88); ctx.stroke();
  ctx.strokeStyle = '#b45a24';
  ctx.beginPath(); ctx.moveTo(8, -104); ctx.quadraticCurveTo(24, -92, 30, -79); ctx.stroke();
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(37, -88, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(31, -78, 5.5, 0, Math.PI * 2); ctx.fill();
  // head + sou'wester hat
  ctx.fillStyle = '#eebd97';
  ctx.beginPath(); ctx.arc(5 + sway, -140, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5a4028';
  ctx.beginPath(); ctx.arc(0 + sway, -146, 14, Math.PI * 0.95, Math.PI * 1.85); ctx.fill();
  ctx.fillStyle = '#f2c96b';
  ctx.beginPath(); ctx.ellipse(4 + sway, -150, 27, 7, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(4 + sway, -152, 15, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#d9a441'; ctx.fillRect(-11 + sway, -155, 30, 5);
  ctx.fillStyle = '#22363f';
  ctx.beginPath(); ctx.arc(13 + sway, -140, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(90,50,30,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(13 + sway, -133, 4.5, 0.2, 1.7); ctx.stroke();
  ctx.restore();
}
