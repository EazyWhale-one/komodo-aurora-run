// Komodo Aurora Run — boot, input and the frame loop.
// Keyboard, mouse and touch all steer the same little seaplane.
import { createWorld, startRun, stepWorld } from './world.js';
import { render } from './render.js';
import { AuroraAudio } from './audio.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 7;
const shot = params.get('shot');

const world = createWorld(seed);
const audio = new AuroraAudio();
const keys = new Set();
let pointer = null; // {x,y} in lane space while steering with mouse/touch
let lastPhase = world.phase;
let lastRings = 0;
let lastHull = 100;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
  canvas.style.width = `${innerWidth}px`;
  canvas.style.height = `${innerHeight}px`;
}
addEventListener('resize', resize);
resize();

// Deterministic screenshot poses (shots.json): real world states,
// stepped with scripted input so renders show genuine gameplay.
function poseForShot(name) {
  startRun(world);
  const steerTo = (tx, ty, seconds, boost = false) => {
    const steps = Math.round(seconds * 60);
    for (let i = 0; i < steps; i++) {
      stepWorld(world, 1 / 60, {
        steerX: Math.max(-1, Math.min(1, (tx - world.plane.x) * 2.4)),
        steerY: Math.max(-1, Math.min(1, (ty - world.plane.y) * 2.4)),
        throttleDelta: 0.4,
        boost,
      });
    }
  };
  if (name === 'start') {
    Object.assign(world, createWorld(seed));
    world.t = 3.2;
  } else if (name === 'play') {
    steerTo(0.18, 0.22, 3.4);
    world.message = 'Dead centre! +390';
    world.messageT = 2;
    world.combo = 3;
    world.score = 1870;
    world.ringsHit = 4;
    world.orbs = 2;
  } else if (name === 'battle') {
    steerTo(-0.3, 0.1, 6.5, true);
    world.lightning = 0.55;
    world.message = 'Storm cell! Lightning all around.';
    world.messageT = 2;
    world.hull = 64;
  } else if (name === 'end') {
    steerTo(0.1, 0.15, 5);
    world.phase = 'won';
    world.ringsHit = 14;
    world.bestCombo = 8;
    world.orbs = 5;
    world.hull = 82;
    world.score = 6840;
    world.endReason = 'Every aurora ring threaded before the light faded.';
  }
  render(ctx, world, canvas.width, canvas.height);
}
if (shot) poseForShot(shot);

function announce() {
  if (status) {
    status.textContent = world.phase === 'flying'
      ? `Flying. Rings ${world.ringsHit} of 14. Score ${world.score}. Hull ${Math.round(world.hull)} percent.`
      : `Komodo Aurora Run. ${world.phase}. Press Enter to take off.`;
  }
}

function begin() {
  audio.ensure();
  if (world.phase === 'title' || world.phase === 'won' || world.phase === 'lost') {
    startRun(world);
    lastRings = 0;
    lastHull = 100;
    announce();
  }
}

addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  keys.add(key);
  if (key === 'enter') begin();
  if (key === 'r' && world.phase !== 'title') { audio.ensure(); startRun(world); }
  if (key === 'p') {
    if (world.phase === 'flying') world.phase = 'paused';
    else if (world.phase === 'paused') world.phase = 'flying';
  }
  if (key === 'm') {
    audio.ensure();
    audio.setMuted(!audio.muted);
  }
});
addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));

function pointerLane(event) {
  return {
    x: (event.clientX / innerWidth) * 2 - 1,
    y: 1 - (event.clientY / innerHeight) * 2,
  };
}
canvas.addEventListener('pointerdown', (event) => {
  canvas.setPointerCapture(event.pointerId);
  pointer = pointerLane(event);
  if (world.phase !== 'flying') begin();
});
canvas.addEventListener('pointermove', (event) => {
  if (pointer) pointer = pointerLane(event);
});
canvas.addEventListener('pointerup', () => { pointer = null; });
canvas.addEventListener('pointercancel', () => { pointer = null; });

function readInput() {
  let steerX = 0;
  let steerY = 0;
  if (keys.has('arrowleft') || keys.has('a')) steerX -= 1;
  if (keys.has('arrowright') || keys.has('d')) steerX += 1;
  if (keys.has('arrowup')) steerY += 1;
  if (keys.has('arrowdown')) steerY -= 1;
  if (pointer && world.phase === 'flying') {
    steerX = Math.max(-1, Math.min(1, (pointer.x * 1.15 - world.plane.x) * 2.6));
    steerY = Math.max(-1, Math.min(1, (pointer.y * 0.95 - world.plane.y) * 2.6));
  }
  let throttleDelta = 0;
  if (keys.has('w')) throttleDelta += 0.85;
  if (keys.has('s')) throttleDelta -= 0.85;
  const boost = keys.has(' ') || keys.has('shift');
  return { steerX, steerY, throttleDelta, boost };
}

let last = performance.now();
let announceT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (shot) return; // screenshot poses stay frozen
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  stepWorld(world, dt, readInput());
  render(ctx, world, canvas.width, canvas.height);
  audio.update(world.plane.throttle, world.plane.boost, world.phase === 'flying');

  if (world.ringsHit > lastRings) {
    audio.ring(world.message.startsWith('Dead'), world.combo);
    lastRings = world.ringsHit;
  }
  if (world.hull < lastHull - 4) {
    if (world.lightning > 0.4) audio.thunder();
    audio.thud();
  }
  lastHull = world.hull;
  if (world.phase !== lastPhase) {
    if (world.phase === 'won' || world.phase === 'lost') audio.fanfare(world.phase === 'won');
    lastPhase = world.phase;
    announce();
  }
  announceT -= dt;
  if (announceT <= 0) {
    announceT = 4;
    announce();
  }
}
if (!shot) requestAnimationFrame(frame);
announce();
