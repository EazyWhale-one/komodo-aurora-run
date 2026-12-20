// Komodo Aurora Run — world simulation.
// A night-mail seaplane threads glowing aurora rings over a dark
// archipelago. Pure logic, no DOM: the renderer reads this state and
// the headless checks can step it without a browser.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const COURSE = {
  ringsToWin: 14,
  startTime: 62,
  ringTimeBonus: 3,
  laneX: 1, // plane x lives in [-1, 1]
  laneY: 1, // plane y lives in [-1, 1], +1 is high
};

export function createWorld(seed = 7) {
  const rng = makeRng(seed);
  const world = {
    seed,
    rng,
    phase: 'title', // title | flying | paused | won | lost
    t: 0,
    distance: 0,
    score: 0,
    combo: 0,
    bestCombo: 0,
    ringsHit: 0,
    ringsMissed: 0,
    orbs: 0,
    hull: 100,
    timeLeft: COURSE.startTime,
    message: '',
    messageT: 0,
    shake: 0,
    flash: 0,
    plane: {
      x: 0, y: 0.05, vx: 0, vy: 0, bank: 0, pitch: 0,
      throttle: 0.55, speed: 0, boost: 0, prop: 0,
    },
    gates: [], // {kind:'ring'|'orb'|'spire'|'storm', x,y,z, r, done, hue}
    particles: [],
    stars: [],
    islands: [],
    spawnZ: 60,
    gust: 0,
    gustT: 6,
    lightning: 0,
    endReason: '',
  };
  for (let i = 0; i < 220; i++) {
    world.stars.push({ x: rng(), y: rng() * 0.62, r: 0.6 + rng() * 1.7, tw: rng() * 6.28 });
  }
  for (let i = 0; i < 9; i++) {
    world.islands.push({
      side: i % 2 ? 1 : -1,
      z: 30 + i * 46 + rng() * 22,
      w: 0.55 + rng() * 0.8,
      h: 0.16 + rng() * 0.3,
      lighthouse: i % 3 === 0,
      seed: rng() * 100,
    });
  }
  for (let i = 0; i < 7; i++) spawnGate(world, 58 + i * 50);
  return world;
}

function spawnGate(world, z) {
  const rng = world.rng;
  const roll = rng();
  if (roll < 0.62) {
    world.gates.push({
      kind: 'ring',
      x: (rng() * 2 - 1) * 0.72,
      y: (rng() * 2 - 1) * 0.62,
      z, r: 0.34, done: false, hue: 150 + rng() * 90,
    });
  } else if (roll < 0.8) {
    world.gates.push({
      kind: 'orb',
      x: (rng() * 2 - 1) * 0.8,
      y: (rng() * 2 - 1) * 0.7,
      z, r: 0.13, done: false, hue: 42,
    });
  } else if (roll < 0.92) {
    world.gates.push({
      kind: 'spire',
      x: (rng() * 2 - 1) * 0.85,
      y: -0.55 - rng() * 0.3,
      z, r: 0.3, done: false, hue: 265,
    });
  } else {
    world.gates.push({
      kind: 'storm',
      x: (rng() * 2 - 1) * 0.75,
      y: 0.25 + rng() * 0.55,
      z, r: 0.42, done: false, hue: 285,
    });
  }
}

export function startRun(world) {
  const fresh = createWorld(world.seed);
  fresh.phase = 'flying';
  fresh.message = 'Thread the aurora rings!';
  fresh.messageT = 2.4;
  Object.assign(world, fresh);
  return world;
}

function burst(world, x, y, hue, n, spread = 1) {
  for (let i = 0; i < n; i++) {
    const a = world.rng() * Math.PI * 2;
    const sp = (0.25 + world.rng() * 0.9) * spread;
    world.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0.5 + world.rng() * 0.7, t: 0, hue,
    });
  }
}

function say(world, text) {
  world.message = text;
  world.messageT = 2.2;
}

export function headingDeg(world) {
  const base = 118 + world.plane.x * 26 + world.plane.bank * 18;
  return ((Math.round(base) % 360) + 360) % 360;
}

export function altitudeM(world) {
  return Math.round(240 + (world.plane.y + 1) * 310);
}

export function airspeedKt(world) {
  return Math.round(38 + world.plane.speed * 1.55);
}

// input: {steerX:-1..1, steerY:-1..1, throttleDelta, boost:boolean}
export function stepWorld(world, dt, input = {}) {
  if (world.phase !== 'flying') {
    world.t += dt;
    world.plane.prop += dt * 9;
    return world;
  }
  const p = world.plane;
  world.t += dt;
  world.messageT = Math.max(0, world.messageT - dt);
  world.shake = Math.max(0, world.shake - dt * 2.4);
  world.flash = Math.max(0, world.flash - dt * 2.2);
  world.lightning = Math.max(0, world.lightning - dt * 3);

  // Crosswind gusts shove the little seaplane sideways.
  world.gustT -= dt;
  if (world.gustT <= 0) {
    world.gustT = 5 + world.rng() * 6;
    world.gust = (world.rng() * 2 - 1) * 0.55;
    if (Math.abs(world.gust) > 0.34) say(world, world.gust > 0 ? 'Crosswind from port!' : 'Crosswind from starboard!');
  }
  world.gust *= Math.pow(0.45, dt);

  p.throttle = clamp(p.throttle + (input.throttleDelta || 0) * dt, 0.15, 1);
  p.boost = clamp(p.boost + ((input.boost ? 1 : 0) - p.boost) * dt * 3.2, 0, 1);
  const targetSpeed = 16 + p.throttle * 26 + p.boost * 17 + Math.min(9, world.ringsHit * 0.55);
  p.speed += (targetSpeed - p.speed) * Math.min(1, dt * 1.6);
  p.prop += dt * (14 + p.throttle * 30 + p.boost * 16);

  const steerX = clamp(input.steerX || 0, -1, 1);
  const steerY = clamp(input.steerY || 0, -1, 1);
  p.vx += (steerX * 2.5 + world.gust * 1.4 - p.vx * 2.6) * dt;
  p.vy += (steerY * 2.3 - p.vy * 2.7) * dt;
  p.x = clamp(p.x + p.vx * dt, -COURSE.laneX, COURSE.laneX);
  p.y = clamp(p.y + p.vy * dt, -COURSE.laneY, COURSE.laneY);
  if (Math.abs(p.x) >= COURSE.laneX) p.vx *= 0.4;
  if (Math.abs(p.y) >= COURSE.laneY) p.vy *= 0.4;
  p.bank += (clamp(-p.vx * 0.85, -1, 1) - p.bank) * Math.min(1, dt * 5);
  p.pitch += (clamp(p.vy * 0.55, -0.7, 0.7) - p.pitch) * Math.min(1, dt * 5);

  // Skimming the glowing sea costs hull; so does kissing the cloud deck.
  if (p.y < -0.94) {
    world.hull -= dt * 16;
    world.shake = Math.max(world.shake, 0.35);
    say(world, 'Too low — spray over the floats!');
  }

  const dz = p.speed * dt;
  world.distance += dz;
  world.timeLeft -= dt;

  for (const island of world.islands) {
    island.z -= dz * 0.55;
    if (island.z < -30) {
      island.z += 420;
      island.side = world.rng() < 0.5 ? -1 : 1;
      island.lighthouse = world.rng() < 0.4;
    }
  }

  for (const gate of world.gates) {
    const prevZ = gate.z;
    gate.z -= dz;
    if (gate.done || prevZ <= 0 || gate.z > 0) continue;
    gate.done = true;
    const dx = p.x - gate.x;
    const dy = p.y - gate.y;
    const dist = Math.hypot(dx, dy);
    if (gate.kind === 'ring') {
      if (dist <= gate.r) {
        const centred = dist <= gate.r * 0.42;
        world.ringsHit += 1;
        world.combo += 1;
        world.bestCombo = Math.max(world.bestCombo, world.combo);
        const gain = (centred ? 320 : 190) + world.combo * 35;
        world.score += gain;
        world.timeLeft = Math.min(99, world.timeLeft + COURSE.ringTimeBonus);
        world.flash = centred ? 0.8 : 0.45;
        burst(world, gate.x, gate.y, gate.hue, centred ? 42 : 26);
        say(world, centred ? `Dead centre! +${gain}` : `Ring threaded! +${gain}`);
        if (world.ringsHit >= COURSE.ringsToWin) {
          world.phase = 'won';
          world.endReason = 'Every aurora ring threaded before the light faded.';
          world.score += Math.round(world.timeLeft) * 25 + Math.round(world.hull) * 6;
        }
      } else {
        world.ringsMissed += 1;
        world.combo = 0;
        say(world, dist <= gate.r * 1.5 ? 'So close — clipped the rim!' : 'Ring missed.');
        if (dist <= gate.r * 1.18) {
          world.hull -= 7;
          world.shake = Math.max(world.shake, 0.5);
          burst(world, gate.x, gate.y, 18, 16);
        }
      }
    } else if (gate.kind === 'orb') {
      if (dist <= gate.r + 0.12) {
        world.orbs += 1;
        world.score += 120;
        world.hull = Math.min(100, world.hull + 4);
        burst(world, gate.x, gate.y, 45, 22);
        say(world, 'Lantern orb scooped! +120');
      }
    } else if (gate.kind === 'spire') {
      if (dist <= gate.r) {
        world.hull -= 18;
        world.combo = 0;
        world.shake = 1;
        burst(world, p.x, p.y, 20, 30);
        say(world, 'Rock spire! Hull damaged.');
      } else if (dist <= gate.r * 1.7) {
        world.score += 60;
        say(world, 'Near miss +60');
      }
    } else if (gate.kind === 'storm') {
      if (dist <= gate.r) {
        world.hull -= 13;
        world.combo = 0;
        world.shake = 0.9;
        world.lightning = 1;
        p.vx += (p.x < gate.x ? -1 : 1) * 0.9;
        burst(world, gate.x, gate.y, 270, 26);
        say(world, 'Storm cell! Lightning all around.');
      }
    }
  }
  world.gates = world.gates.filter((g) => g.z > -14);
  while (world.gates.length < 8) {
    const far = Math.max(...world.gates.map((g) => g.z), 40);
    spawnGate(world, far + 48 + world.rng() * 18);
  }

  for (const particle of world.particles) {
    particle.t += dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy -= dt * 0.35;
  }
  world.particles = world.particles.filter((pt) => pt.t < pt.life);

  if (world.hull <= 0) {
    world.hull = 0;
    world.phase = 'lost';
    world.endReason = 'The little seaplane limped down onto the glowing sea.';
  } else if (world.timeLeft <= 0) {
    world.timeLeft = 0;
    world.phase = 'lost';
    world.endReason = 'The aurora faded before the mail run was done.';
  }
  return world;
}

export function rankTitle(world) {
  if (world.phase === 'won' && world.hull > 70) return 'Aurora Ace of the Flores Sea';
  if (world.phase === 'won') return 'Night-Mail Captain';
  if (world.ringsHit >= 9) return 'Lantern Runner';
  if (world.ringsHit >= 5) return 'Harbour Hopper';
  return 'Sleepy Seaplane Cadet';
}
