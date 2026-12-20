// Komodo Aurora Run — canvas renderer. Chase view over a night sea:
// aurora ribbons, a lit seaplane in frame, target rings ahead and a
// full instrument HUD (altitude, airspeed, heading) at all times.
import { COURSE, altitudeM, airspeedKt, headingDeg, rankTitle } from './world.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function project(world, W, H, x, y, z) {
  const s = 30 / (z + 20);
  const horizon = H * 0.575 + world.plane.y * H * 0.035;
  return {
    x: W / 2 + (x - world.plane.x * 0.38) * W * 0.44 * s,
    y: horizon - y * H * 0.42 * s - (1 - s) * H * 0.02,
    s,
  };
}

function drawSky(ctx, world, W, H) {
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  sky.addColorStop(0, '#050914');
  sky.addColorStop(0.45, '#0b1e3a');
  sky.addColorStop(0.8, '#173a5e');
  sky.addColorStop(1, '#1d5a6b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H * 0.62);

  for (const star of world.stars) {
    const tw = 0.55 + 0.45 * Math.sin(world.t * 2.2 + star.tw);
    ctx.globalAlpha = tw * (1 - star.y * 0.9);
    ctx.fillStyle = '#eaf6ff';
    ctx.beginPath();
    ctx.arc(star.x * W, star.y * H, star.r, 0, 6.29);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Moon with a soft halo, upper right.
  const mx = W * 0.845, my = H * 0.14, mr = H * 0.052;
  const halo = ctx.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 4.2);
  halo.addColorStop(0, 'rgba(220,240,255,0.5)');
  halo.addColorStop(1, 'rgba(220,240,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(mx - mr * 4.2, my - mr * 4.2, mr * 8.4, mr * 8.4);
  ctx.fillStyle = '#f4f9ff';
  ctx.beginPath(); ctx.arc(mx, my, mr, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(170,200,230,0.55)';
  for (const [ox, oy, r] of [[-0.3, -0.15, 0.2], [0.25, 0.3, 0.15], [0.1, -0.42, 0.12]]) {
    ctx.beginPath(); ctx.arc(mx + ox * mr, my + oy * mr, r * mr, 0, 6.29); ctx.fill();
  }

  // Aurora ribbons: three translucent sine curtains drifting slowly.
  const ribbons = [
    { base: 0.08, amp: 0.04, hue: 152, alpha: 0.4, speed: 0.35, thick: 0.09 },
    { base: 0.17, amp: 0.055, hue: 186, alpha: 0.3, speed: -0.24, thick: 0.11 },
    { base: 0.27, amp: 0.045, hue: 268, alpha: 0.2, speed: 0.18, thick: 0.08 },
  ];
  for (const rib of ribbons) {
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const u = i / 48;
      const y = H * (rib.base + Math.sin(u * 7.5 + world.t * rib.speed + rib.hue) * rib.amp
        + Math.sin(u * 17 - world.t * rib.speed * 1.7) * rib.amp * 0.35);
      if (i === 0) ctx.moveTo(u * W, y); else ctx.lineTo(u * W, y);
    }
    for (let i = 48; i >= 0; i--) {
      const u = i / 48;
      const y = H * (rib.base + rib.thick + Math.sin(u * 7.5 + world.t * rib.speed + rib.hue) * rib.amp);
      ctx.lineTo(u * W, y);
    }
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, H * rib.base, 0, H * (rib.base + rib.thick));
    grad.addColorStop(0, `hsla(${rib.hue},95%,72%,${rib.alpha})`);
    grad.addColorStop(1, `hsla(${rib.hue + 40},95%,60%,0)`);
    ctx.fillStyle = grad;
    ctx.fill();
  }
}

function drawSea(ctx, world, W, H) {
  const horizon = H * 0.575 + world.plane.y * H * 0.035;
  const sea = ctx.createLinearGradient(0, horizon, 0, H);
  sea.addColorStop(0, '#14506b');
  sea.addColorStop(0.25, '#0b3350');
  sea.addColorStop(1, '#04101f');
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizon, W, H - horizon);

  // Bioluminescent sparkle lanes rushing toward the viewer.
  for (let i = 0; i < 90; i++) {
    const lane = ((i * 37.7) % 100) / 100;
    const depth = ((i * 53.3 + world.distance * 2.6) % 100) / 100;
    const y = horizon + Math.pow(depth, 1.8) * (H - horizon);
    const spread = 0.06 + depth * 0.95;
    const x = W / 2 + (lane - 0.5) * W * spread * 1.7 - world.plane.x * W * 0.08 * depth;
    const wdt = 3 + depth * 46;
    ctx.globalAlpha = 0.1 + depth * 0.5;
    ctx.fillStyle = i % 5 === 0 ? '#7dfcd4' : '#3fb9d8';
    ctx.fillRect(x - wdt / 2, y, wdt, 1.6 + depth * 2.4);
  }
  ctx.globalAlpha = 1;

  // Moon glitter column.
  for (let i = 0; i < 26; i++) {
    const depth = i / 26;
    const y = horizon + Math.pow(depth, 1.6) * (H - horizon) * 0.92;
    const wob = Math.sin(world.t * 3 + i * 1.7) * (4 + depth * 26);
    ctx.globalAlpha = 0.16 + depth * 0.3;
    ctx.fillStyle = '#dff2ff';
    ctx.fillRect(W * 0.845 + wob - (6 + depth * 60) / 2, y, 6 + depth * 60, 2);
  }
  ctx.globalAlpha = 1;
}

function drawIslands(ctx, world, W, H) {
  const sorted = [...world.islands].sort((a, b) => b.z - a.z);
  for (const island of sorted) {
    if (island.z < 4) continue;
    const s = 30 / (island.z + 20);
    const horizon = H * 0.575 + world.plane.y * H * 0.035;
    const cx = W / 2 + island.side * W * (0.34 + 0.3 * s) - world.plane.x * W * 0.05 * s;
    const baseY = horizon + (1 - s) * H * 0.16 + H * 0.012;
    const w = W * island.w * s * 0.85;
    const h = H * island.h * s * 1.5;
    if (w < 6) continue;
    // Volcanic cone silhouette with a lit rim.
    const grad = ctx.createLinearGradient(0, baseY - h, 0, baseY);
    grad.addColorStop(0, '#1c3a57');
    grad.addColorStop(1, '#08182b');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, baseY);
    ctx.quadraticCurveTo(cx - w * 0.18, baseY - h * 0.82, cx - w * 0.05, baseY - h);
    ctx.lineTo(cx + w * 0.07, baseY - h * 0.96);
    ctx.quadraticCurveTo(cx + w * 0.24, baseY - h * 0.7, cx + w / 2, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(125,252,212,0.35)';
    ctx.lineWidth = Math.max(1, 2 * s);
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.05, baseY - h);
    ctx.quadraticCurveTo(cx - w * 0.2, baseY - h * 0.8, cx - w * 0.42, baseY - h * 0.12);
    ctx.stroke();
    // Village lights along the shore.
    for (let i = 0; i < 7; i++) {
      const u = (Math.sin(island.seed + i * 12.9) * 0.5 + 0.5) - 0.5;
      ctx.globalAlpha = 0.55 + 0.4 * Math.sin(world.t * 2 + i * 2.1 + island.seed);
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath();
      ctx.arc(cx + u * w * 0.8, baseY - h * 0.06 - Math.abs(u) * h * 0.1, Math.max(1, 2.2 * s), 0, 6.29);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (island.lighthouse && s > 0.14) {
      const lx = cx + w * 0.16, ly = baseY - h * 0.52;
      const lh = h * 0.42;
      ctx.fillStyle = '#e8eef4';
      ctx.fillRect(lx - 3 * s * 2, ly - lh, 6 * s * 2, lh);
      ctx.fillStyle = '#e4572e';
      ctx.fillRect(lx - 3 * s * 2, ly - lh * 0.66, 6 * s * 2, lh * 0.2);
      ctx.fillRect(lx - 3 * s * 2, ly - lh * 0.3, 6 * s * 2, lh * 0.2);
      const sweep = Math.sin(world.t * 0.9 + island.seed);
      const beam = ctx.createLinearGradient(lx, ly - lh, lx + sweep * W * 0.3 * s + W * 0.12 * s, ly - lh);
      beam.addColorStop(0, 'rgba(255,236,170,0.5)');
      beam.addColorStop(1, 'rgba(255,236,170,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(lx, ly - lh);
      ctx.lineTo(lx + (sweep * 0.3 + 0.14) * W * s, ly - lh - H * 0.05 * s);
      ctx.lineTo(lx + (sweep * 0.3 + 0.14) * W * s, ly - lh + H * 0.05 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath(); ctx.arc(lx, ly - lh, Math.max(2, 5 * s), 0, 6.29); ctx.fill();
    }
  }
}

function drawGate(ctx, world, W, H, gate) {
  if (gate.z < -6) return;
  const pos = project(world, W, H, gate.x, gate.y, Math.max(gate.z, 0.5));
  const r = gate.r * H * 0.44 * pos.s;
  if (r < 2) return;
  const near = clamp(1 - gate.z / 220, 0.25, 1);
  if (gate.kind === 'ring') {
    const pulse = 1 + Math.sin(world.t * 4 + gate.hue) * 0.03;
    ctx.save();
    ctx.globalAlpha = near;
    ctx.shadowColor = `hsl(${gate.hue},100%,68%)`;
    ctx.shadowBlur = 26 * pos.s + 6;
    ctx.strokeStyle = `hsl(${gate.hue},100%,72%)`;
    ctx.lineWidth = Math.max(2, r * 0.085);
    ctx.beginPath(); ctx.arc(pos.x, pos.y, r * pulse, 0, 6.29); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = Math.max(1, r * 0.03);
    ctx.beginPath(); ctx.arc(pos.x, pos.y, r * pulse * 0.93, 0, 6.29); ctx.stroke();
    // Orbiting mail lanterns on the rim.
    for (let i = 0; i < 8; i++) {
      const a = world.t * 1.6 + (i / 8) * Math.PI * 2;
      ctx.fillStyle = '#fff7d6';
      ctx.beginPath();
      ctx.arc(pos.x + Math.cos(a) * r * pulse, pos.y + Math.sin(a) * r * pulse, Math.max(1.4, r * 0.045), 0, 6.29);
      ctx.fill();
    }
    ctx.restore();
  } else if (gate.kind === 'orb') {
    ctx.save();
    ctx.globalAlpha = near;
    ctx.shadowColor = '#ffcf5c';
    ctx.shadowBlur = 30 * pos.s + 8;
    const grad = ctx.createRadialGradient(pos.x, pos.y, 1, pos.x, pos.y, r);
    grad.addColorStop(0, '#fffbe8');
    grad.addColorStop(0.55, '#ffd166');
    grad.addColorStop(1, 'rgba(255,140,40,0.15)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(pos.x, pos.y, r, 0, 6.29); ctx.fill();
    ctx.restore();
  } else if (gate.kind === 'spire') {
    const baseY = pos.y + r * 2.6;
    const grad = ctx.createLinearGradient(0, pos.y - r, 0, baseY);
    grad.addColorStop(0, '#3a2b57');
    grad.addColorStop(1, '#0a1226');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(pos.x - r * 0.85, baseY);
    ctx.lineTo(pos.x - r * 0.16, pos.y - r * 0.7);
    ctx.lineTo(pos.x + r * 0.1, pos.y - r);
    ctx.lineTo(pos.x + r * 0.34, pos.y - r * 0.35);
    ctx.lineTo(pos.x + r * 0.9, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(190,150,255,0.5)';
    ctx.lineWidth = Math.max(1, r * 0.03);
    ctx.stroke();
    // Foam collar where the spire meets the sea.
    ctx.strokeStyle = 'rgba(160,240,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(pos.x, baseY, r * 1.05, r * 0.16, 0, 0, 6.29);
    ctx.stroke();
  } else if (gate.kind === 'storm') {
    ctx.save();
    ctx.globalAlpha = near * 0.96;
    for (let i = 0; i < 7; i++) {
      const ox = Math.sin(i * 2.4 + gate.hue) * r * 0.62;
      const oy = Math.cos(i * 3.1) * r * 0.3;
      const cr = r * (0.42 + (i % 3) * 0.13);
      const grad = ctx.createRadialGradient(pos.x + ox, pos.y + oy - cr * 0.3, 1, pos.x + ox, pos.y + oy, cr);
      grad.addColorStop(0, '#4b3a6e');
      grad.addColorStop(1, '#17102b');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(pos.x + ox, pos.y + oy, cr, 0, 6.29); ctx.fill();
    }
    if (Math.sin(world.t * 7 + gate.hue * 3) > 0.55) {
      ctx.strokeStyle = '#ffe97a';
      ctx.lineWidth = Math.max(1.4, r * 0.05);
      ctx.shadowColor = '#ffe97a';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      let lx = pos.x, ly = pos.y + r * 0.3;
      ctx.moveTo(lx, ly);
      for (let i = 0; i < 4; i++) {
        lx += (i % 2 ? -1 : 1) * r * 0.16;
        ly += r * 0.34;
        ctx.lineTo(lx, ly);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawPlane(ctx, world, W, H) {
  const p = world.plane;
  const cx = W / 2 + p.x * W * 0.3;
  const cy = H * 0.585 - p.y * H * 0.235 + Math.sin(world.t * 2.1) * 3;
  const u = H / 720; // unit scale
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(p.bank * 0.42);
  ctx.scale(1, 1 - Math.abs(p.pitch) * 0.08);

  // Aurora glow washing over the airframe.
  ctx.shadowColor = 'rgba(80,255,205,0.55)';
  ctx.shadowBlur = 26 * u;

  // Main wing (behind fuselage), teal with cream tips and nav lights.
  const wingGrad = ctx.createLinearGradient(-190 * u, 0, 190 * u, 0);
  wingGrad.addColorStop(0, '#12808a');
  wingGrad.addColorStop(0.5, '#2fd3b8');
  wingGrad.addColorStop(1, '#12808a');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-204 * u, -2 * u);
  ctx.quadraticCurveTo(-130 * u, -30 * u, -34 * u, -20 * u);
  ctx.lineTo(34 * u, -20 * u);
  ctx.quadraticCurveTo(130 * u, -30 * u, 204 * u, -2 * u);
  ctx.quadraticCurveTo(130 * u, 26 * u, 30 * u, 30 * u);
  ctx.lineTo(-30 * u, 30 * u);
  ctx.quadraticCurveTo(-130 * u, 26 * u, -204 * u, -2 * u);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(220,255,245,0.65)';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffe8b3';
  ctx.fillRect(-204 * u, -6 * u, 28 * u, 11 * u);
  ctx.fillRect(176 * u, -6 * u, 28 * u, 11 * u);
  // Wing stripes + registration dots.
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  for (const sx of [-150, -105, 105, 150]) ctx.fillRect(sx * u, -2 * u, 7 * u, 24 * u);

  // Tailplane and fin with the whale-tail mark.
  ctx.fillStyle = '#0d4f57';
  ctx.beginPath();
  ctx.moveTo(-72 * u, 74 * u); ctx.lineTo(-14 * u, 62 * u); ctx.lineTo(14 * u, 62 * u);
  ctx.lineTo(72 * u, 74 * u); ctx.lineTo(60 * u, 88 * u); ctx.lineTo(-60 * u, 88 * u);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.moveTo(-7 * u, 66 * u);
  ctx.quadraticCurveTo(-4 * u, 26 * u, 6 * u, 18 * u);
  ctx.quadraticCurveTo(16 * u, 30 * u, 13 * u, 66 * u);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff7e0';
  ctx.beginPath(); ctx.arc(3 * u, 42 * u, 6.5 * u, 0, 6.29); ctx.fill();

  // Fuselage: cream mail-plane body seen from behind-above.
  const body = ctx.createLinearGradient(-42 * u, 0, 42 * u, 0);
  body.addColorStop(0, '#b98d5f');
  body.addColorStop(0.32, '#ffe9c4');
  body.addColorStop(0.55, '#fff6e0');
  body.addColorStop(1, '#a87c50');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -86 * u);
  ctx.quadraticCurveTo(38 * u, -70 * u, 40 * u, -18 * u);
  ctx.quadraticCurveTo(38 * u, 44 * u, 16 * u, 82 * u);
  ctx.quadraticCurveTo(0, 92 * u, -16 * u, 82 * u);
  ctx.quadraticCurveTo(-38 * u, 44 * u, -40 * u, -18 * u);
  ctx.quadraticCurveTo(-38 * u, -70 * u, 0, -86 * u);
  ctx.closePath();
  ctx.fill();
  // Coral cheatline down the spine.
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.moveTo(-9 * u, -80 * u); ctx.lineTo(9 * u, -80 * u);
  ctx.lineTo(6 * u, 78 * u); ctx.lineTo(-6 * u, 78 * u);
  ctx.closePath(); ctx.fill();

  // Lit cockpit canopy with the pilot silhouette.
  const canopy = ctx.createLinearGradient(0, -72 * u, 0, -8 * u);
  canopy.addColorStop(0, '#bfeaff');
  canopy.addColorStop(0.5, '#3d7ea6');
  canopy.addColorStop(1, '#173d5c');
  ctx.fillStyle = canopy;
  ctx.beginPath();
  ctx.ellipse(0, -38 * u, 24 * u, 36 * u, 0, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,200,0.85)';
  ctx.lineWidth = 2.4 * u;
  ctx.stroke();
  ctx.fillStyle = '#10283e';
  ctx.beginPath(); ctx.arc(0, -34 * u, 11 * u, 0, 6.29); ctx.fill(); // helmet
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(-11 * u, -38 * u, 22 * u, 4.5 * u); // goggle strap glow
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.ellipse(-9 * u, -56 * u, 6 * u, 13 * u, 0.5, 0, 6.29); ctx.fill();

  // Instrument glow spilling from the cockpit rim.
  ctx.save();
  ctx.shadowColor = '#7dfcd4';
  ctx.shadowBlur = 16 * u;
  ctx.fillStyle = '#a7ffe9';
  for (const gx of [-15, 0, 15]) {
    ctx.beginPath(); ctx.arc(gx * u, -4 * u, 3.4 * u, 0, 6.29); ctx.fill();
  }
  ctx.restore();

  // Twin floats on struts, with spray when low.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#5b4632';
    ctx.lineWidth = 4 * u;
    ctx.beginPath();
    ctx.moveTo(side * 22 * u, 34 * u); ctx.lineTo(side * 52 * u, 78 * u);
    ctx.moveTo(side * 30 * u, 6 * u); ctx.lineTo(side * 56 * u, 76 * u);
    ctx.stroke();
    const floatGrad = ctx.createLinearGradient(0, 74 * u, 0, 98 * u);
    floatGrad.addColorStop(0, '#f2d5a0');
    floatGrad.addColorStop(1, '#9c7443');
    ctx.fillStyle = floatGrad;
    ctx.beginPath();
    ctx.moveTo(side * 34 * u, 88 * u);
    ctx.quadraticCurveTo(side * 58 * u, 72 * u, side * 76 * u, 86 * u);
    ctx.quadraticCurveTo(side * 58 * u, 100 * u, side * 36 * u, 98 * u);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e4572e';
    ctx.fillRect(side > 0 ? 62 * u : -76 * u, 82 * u, 14 * u, 7 * u);
  }

  // Propeller disc + blades ahead of the nose.
  ctx.save();
  ctx.translate(0, -88 * u);
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#dff4ff';
  ctx.beginPath(); ctx.ellipse(0, 0, 74 * u, 15 * u, 0, 0, 6.29); ctx.fill();
  ctx.globalAlpha = 0.85;
  ctx.rotate(Math.sin(p.prop) * 0.14);
  ctx.fillStyle = '#3a2c1e';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * 40 * u, 0, 38 * u, 6.5 * u, side * 0.1, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.ellipse(side * 72 * u, side * 4 * u, 7 * u, 5.5 * u, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#3a2c1e';
  }
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.arc(0, 0, 10 * u, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath(); ctx.arc(0, 0, 4.5 * u, 0, 6.29); ctx.fill();
  ctx.restore();

  // Navigation lights: red port, green starboard, white tail strobe.
  const blink = Math.sin(world.t * 6) > 0.72;
  ctx.save();
  ctx.shadowBlur = 18 * u;
  ctx.shadowColor = '#ff4d4d'; ctx.fillStyle = '#ff6b6b';
  ctx.beginPath(); ctx.arc(-204 * u, 0, 5 * u, 0, 6.29); ctx.fill();
  ctx.shadowColor = '#39ff88'; ctx.fillStyle = '#5cff9d';
  ctx.beginPath(); ctx.arc(204 * u, 0, 5 * u, 0, 6.29); ctx.fill();
  if (blink) {
    ctx.shadowColor = '#ffffff'; ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 88 * u, 5.5 * u, 0, 6.29); ctx.fill();
  }
  ctx.restore();

  // Boost flame ribbons from the exhausts.
  if (p.boost > 0.08) {
    for (const side of [-1, 1]) {
      const len = (46 + Math.sin(world.t * 34 + side) * 12) * p.boost;
      const flame = ctx.createLinearGradient(side * 26 * u, 40 * u, side * 30 * u, (40 + len) * u);
      flame.addColorStop(0, 'rgba(160,240,255,0.95)');
      flame.addColorStop(0.5, 'rgba(80,200,255,0.55)');
      flame.addColorStop(1, 'rgba(80,120,255,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(side * 20 * u, 38 * u);
      ctx.lineTo(side * 32 * u, 38 * u);
      ctx.lineTo(side * 26 * u, (40 + len) * u);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(4,18,32,0.72)';
  ctx.strokeStyle = 'rgba(125,252,212,0.4)';
  ctx.lineWidth = 1.2;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function drawHud(ctx, world, W, H) {
  const u = H / 720;
  ctx.save();
  ctx.textBaseline = 'middle';

  // Top-left: score + combo.
  panel(ctx, 18 * u, 16 * u, 236 * u, 76 * u);
  ctx.fillStyle = '#9fd8e8';
  ctx.font = `600 ${13 * u}px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText('SCORE', 34 * u, 36 * u);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${30 * u}px system-ui, sans-serif`;
  ctx.fillText(String(world.score).padStart(6, '0'), 34 * u, 66 * u);
  if (world.combo > 1) {
    ctx.fillStyle = '#7dfcd4';
    ctx.font = `800 ${17 * u}px system-ui, sans-serif`;
    ctx.fillText(`COMBO x${world.combo}`, 158 * u, 66 * u);
  }

  // Top-centre: compass tape with heading.
  const cw = 340 * u, cx0 = W / 2 - cw / 2;
  panel(ctx, cx0, 16 * u, cw, 52 * u);
  const hdg = headingDeg(world);
  ctx.save();
  roundRect(ctx, cx0 + 6 * u, 20 * u, cw - 12 * u, 44 * u, 8);
  ctx.clip();
  ctx.font = `700 ${15 * u}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  for (let d = -40; d <= 40; d += 10) {
    const deg = ((hdg + d) % 360 + 360) % 360;
    const x = W / 2 + d * 3.9 * u;
    const label = deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : deg === 270 ? 'W' : String(Math.round(deg / 10));
    ctx.fillStyle = deg % 90 === 0 ? '#ffd166' : '#cfe9f5';
    ctx.fillText(label, x, 38 * u);
    ctx.fillRect(x - 1, 50 * u, 2, 8 * u);
  }
  ctx.restore();
  ctx.fillStyle = '#ffcf5c';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 7 * u, 16 * u); ctx.lineTo(W / 2 + 7 * u, 16 * u); ctx.lineTo(W / 2, 27 * u);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${16 * u}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(`${String(hdg).padStart(3, '0')}°`, W / 2, 82 * u);

  // Top-right: rings + time.
  panel(ctx, W - 254 * u, 16 * u, 236 * u, 76 * u);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#9fd8e8';
  ctx.font = `600 ${13 * u}px system-ui, sans-serif`;
  ctx.fillText('AURORA RINGS', W - 34 * u, 36 * u);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${30 * u}px system-ui, sans-serif`;
  ctx.fillText(`${world.ringsHit} / ${COURSE.ringsToWin}`, W - 34 * u, 66 * u);
  ctx.fillStyle = world.timeLeft < 15 ? '#ff8a7a' : '#7dfcd4';
  ctx.font = `800 ${19 * u}px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText(`${Math.ceil(world.timeLeft)}s`, W - 238 * u, 66 * u);

  // Bottom-left instrument cluster: altitude + airspeed tapes.
  panel(ctx, 18 * u, H - 118 * u, 252 * u, 100 * u);
  ctx.fillStyle = '#9fd8e8';
  ctx.font = `600 ${12 * u}px system-ui, sans-serif`;
  ctx.fillText('ALTITUDE', 34 * u, H - 96 * u);
  ctx.fillText('AIRSPEED', 150 * u, H - 96 * u);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${27 * u}px system-ui, sans-serif`;
  ctx.fillText(`${altitudeM(world)} m`, 34 * u, H - 66 * u);
  ctx.fillText(`${airspeedKt(world)} kt`, 150 * u, H - 66 * u);
  // Throttle bar.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, 34 * u, H - 42 * u, 220 * u, 10 * u, 5 * u); ctx.fill();
  ctx.fillStyle = world.plane.boost > 0.3 ? '#6ee7ff' : '#ffd166';
  roundRect(ctx, 34 * u, H - 42 * u, 220 * u * clamp(world.plane.throttle, 0, 1), 10 * u, 5 * u); ctx.fill();
  ctx.fillStyle = '#9fd8e8';
  ctx.font = `600 ${11 * u}px system-ui, sans-serif`;
  ctx.fillText(world.plane.boost > 0.3 ? 'BOOST' : 'THROTTLE', 34 * u, H - 50 * u);

  // Bottom-right: hull + orbs.
  panel(ctx, W - 270 * u, H - 118 * u, 252 * u, 100 * u);
  ctx.fillStyle = '#9fd8e8';
  ctx.font = `600 ${12 * u}px system-ui, sans-serif`;
  ctx.fillText('HULL', W - 254 * u, H - 96 * u);
  ctx.fillText('LANTERN ORBS', W - 254 * u, H - 52 * u);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, W - 254 * u, H - 84 * u, 220 * u, 13 * u, 6 * u); ctx.fill();
  ctx.fillStyle = world.hull > 45 ? '#5cff9d' : world.hull > 22 ? '#ffd166' : '#ff6b6b';
  roundRect(ctx, W - 254 * u, H - 84 * u, 220 * u * clamp(world.hull / 100, 0, 1), 13 * u, 6 * u); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.font = `800 ${22 * u}px system-ui, sans-serif`;
  ctx.fillText(`✦ ${world.orbs}`, W - 254 * u, H - 30 * u);

  // Centre message toast.
  if (world.message && world.messageT > 0 && world.phase === 'flying') {
    ctx.globalAlpha = clamp(world.messageT, 0, 1);
    ctx.font = `800 ${25 * u}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    const tw = ctx.measureText(world.message).width;
    panel(ctx, W / 2 - tw / 2 - 22 * u, H * 0.16, tw + 44 * u, 46 * u);
    ctx.fillStyle = '#eafff6';
    ctx.fillText(world.message, W / 2, H * 0.16 + 24 * u);
    ctx.globalAlpha = 1;
  }

  // Next-ring guide arrow at screen edge of the nearest ring.
  const next = world.gates.filter((g) => g.kind === 'ring' && g.z > 2)
    .sort((a, b) => a.z - b.z)[0];
  if (next && world.phase === 'flying') {
    const pos = project(world, W, H, next.x, next.y, next.z);
    const gx = clamp(pos.x, 60 * u, W - 60 * u);
    const gy = clamp(pos.y, 120 * u, H - 150 * u);
    ctx.fillStyle = 'rgba(125,252,212,0.9)';
    ctx.font = `800 ${15 * u}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(`▼ ${Math.round(next.z * 9)} m`, gx, gy - next.r * H * 0.44 * pos.s - 16 * u);
  }
  ctx.restore();
}

function drawOverlay(ctx, world, W, H) {
  const u = H / 720;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (world.phase === 'title') {
    ctx.fillStyle = 'rgba(3,10,22,0.34)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#7dfcd4';
    ctx.font = `700 ${19 * u}px system-ui, sans-serif`;
    ctx.fillText('E A Z Y W H A L E   N I G H T   M A I L', W / 2, H * 0.15);
    ctx.shadowColor = 'rgba(80,255,205,0.8)';
    ctx.shadowBlur = 30 * u;
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${74 * u}px system-ui, sans-serif`;
    ctx.fillText('KOMODO AURORA RUN', W / 2, H * 0.245);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffd98a';
    ctx.font = `700 ${24 * u}px system-ui, sans-serif`;
    ctx.fillText('Thread 14 aurora rings before the light fades', W / 2, H * 0.325);
    panel(ctx, W / 2 - 330 * u, H * 0.78, 660 * u, 118 * u);
    ctx.fillStyle = '#eaf6ff';
    ctx.font = `600 ${19 * u}px system-ui, sans-serif`;
    ctx.fillText('Arrows / mouse / touch — steer      W/S — throttle      Space — boost', W / 2, H * 0.78 + 34 * u);
    ctx.fillText('Scoop lantern orbs, dodge rock spires and storm cells', W / 2, H * 0.78 + 66 * u);
    ctx.fillStyle = '#7dfcd4';
    ctx.font = `800 ${22 * u}px system-ui, sans-serif`;
    ctx.fillText('Press ENTER or tap to take off', W / 2, H * 0.78 + 98 * u);
  } else if (world.phase === 'won' || world.phase === 'lost') {
    ctx.fillStyle = 'rgba(3,10,22,0.52)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = world.phase === 'won' ? '#7dfcd4' : '#ffb59d';
    ctx.font = `900 ${62 * u}px system-ui, sans-serif`;
    ctx.shadowColor = 'rgba(80,255,205,0.7)';
    ctx.shadowBlur = 26 * u;
    ctx.fillText(world.phase === 'won' ? 'MAIL DELIVERED!' : 'RUN OVER', W / 2, H * 0.24);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#eaf6ff';
    ctx.font = `600 ${22 * u}px system-ui, sans-serif`;
    ctx.fillText(world.endReason, W / 2, H * 0.315);
    panel(ctx, W / 2 - 270 * u, H * 0.38, 540 * u, 252 * u);
    const rows = [
      ['Final score', String(world.score)],
      ['Rings threaded', `${world.ringsHit} / ${COURSE.ringsToWin}`],
      ['Best combo', `x${world.bestCombo}`],
      ['Lantern orbs', String(world.orbs)],
      ['Hull remaining', `${Math.round(world.hull)}%`],
    ];
    ctx.font = `600 ${21 * u}px system-ui, sans-serif`;
    rows.forEach(([label, value], i) => {
      const y = H * 0.38 + (42 + i * 42) * u;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#9fd8e8';
      ctx.fillText(label, W / 2 - 220 * u, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(value, W / 2 + 220 * u, y);
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.font = `800 ${26 * u}px system-ui, sans-serif`;
    ctx.fillText(rankTitle(world), W / 2, H * 0.745);
    ctx.fillStyle = '#7dfcd4';
    ctx.font = `800 ${21 * u}px system-ui, sans-serif`;
    ctx.fillText('Press R or tap to fly again', W / 2, H * 0.805);
  } else if (world.phase === 'paused') {
    ctx.fillStyle = 'rgba(3,10,22,0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${52 * u}px system-ui, sans-serif`;
    ctx.fillText('PAUSED', W / 2, H * 0.44);
    ctx.fillStyle = '#cfe9f5';
    ctx.font = `600 ${21 * u}px system-ui, sans-serif`;
    ctx.fillText('P to resume · R to restart · M to mute', W / 2, H * 0.52);
  }
  ctx.restore();
}

export function render(ctx, world, W, H) {
  ctx.save();
  if (world.shake > 0.01) {
    const m = world.shake * 9;
    ctx.translate((Math.random() * 2 - 1) * m, (Math.random() * 2 - 1) * m);
  }
  drawSky(ctx, world, W, H);
  drawSea(ctx, world, W, H);
  drawIslands(ctx, world, W, H);
  const gates = [...world.gates].sort((a, b) => b.z - a.z);
  for (const gate of gates) drawGate(ctx, world, W, H, gate);

  // Particles in plane-space around the action.
  for (const pt of world.particles) {
    const pos = project(world, W, H, pt.x, pt.y, 6);
    const alpha = 1 - pt.t / pt.life;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = `hsl(${pt.hue},100%,74%)`;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 3.2 * (H / 720) + alpha * 2, 0, 6.29);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawPlane(ctx, world, W, H);
  ctx.restore();

  if (world.flash > 0.02) {
    ctx.fillStyle = `rgba(150,255,220,${world.flash * 0.16})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (world.lightning > 0.02) {
    ctx.fillStyle = `rgba(230,225,255,${world.lightning * 0.34})`;
    ctx.fillRect(0, 0, W, H);
  }
  // Vignette.
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,10,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  if (world.phase === 'flying' || world.phase === 'paused') drawHud(ctx, world, W, H);
  drawOverlay(ctx, world, W, H);
}

