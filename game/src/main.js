// main.js — the entry point of the game itself: it wires the canvas, the
// input, the sound and the world together, runs the loop, and owns the
// title / play / game-over states. The simulation lives in world.js, the
// painting in render.js.

import { FIELD } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createWorld, updateWorld } from './world.js';
import { renderGame } from './render.js';
import { buildShotWorld, readShotRequest, shotState } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const input = createInput(canvas);
const audio = createAudio();

const shotRequest = readShotRequest();
const world = shotRequest ? buildShotWorld(shotRequest) : createWorld(7);
let state = shotState(shotRequest);
let lastState = '';
let last = performance.now();
let elapsed = 0;

function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function announce(text) {
  if (status.textContent !== text) status.textContent = text;
}

function describeState() {
  const p = world.player;
  if (state === 'title') return 'Cinderwood title screen. Press Space to begin.';
  if (state === 'over') {
    return `Game over. ${world.overReason}. Survived ${world.day - 1} nights, gathered ${world.gathered}, drove off ${world.kills} wolves. Press R to try again.`;
  }
  const phase = world.clock > 0.52 && world.clock < 0.96 ? 'night' : world.clock > 0.44 ? 'dusk' : world.clock > 0.94 ? 'dawn' : 'morning';
  return `Day ${world.day}, ${phase}. Health ${Math.round(p.hp)}, hunger ${Math.round(p.hunger)}. Wood ${p.inv.wood}, stone ${p.inv.stone}, berries ${p.inv.berry}.`;
}

function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  elapsed += dt;

  // Mouse position in world coordinates, for aiming and gathering.
  const scaleX = FIELD.width / canvas.getBoundingClientRect().width;
  const scaleY = FIELD.height / canvas.getBoundingClientRect().height;
  const camX = Math.max(0, Math.min(2600 - FIELD.width, world.player.x - FIELD.width / 2));
  const camY = Math.max(0, Math.min(1700 - FIELD.height, world.player.y - FIELD.height / 2));
  input.mouse.worldX = input.mouse.x * scaleX + camX;
  input.mouse.worldY = input.mouse.y * scaleY + camY;

  if (!shotRequest) {
    if (state === 'title' && (input.wasPressed('Space', 'Enter') || input.mouse.clicked)) {
      state = 'play';
      audio.unlock();
      audio.dawn();
    } else if (state === 'play') {
      if (input.wasPressed('KeyP')) world.paused = !world.paused;
      if (!world.paused) updateWorld(world, input, dt);
    } else if (state === 'over' && input.wasPressed('KeyR', 'Space', 'Enter')) {
      const fresh = createWorld(Math.floor(Math.random() * 1e9));
      Object.keys(world).forEach((k) => delete world[k]);
      Object.assign(world, fresh);
      state = 'title';
    }
    if (world.over && state === 'play') state = 'over';
  }

  audio.setMuted(world.muted);
  renderGame(ctx, world, state, elapsed);
  const line = describeState();
  if (line !== lastState) {
    lastState = line;
    announce(line);
  }
  input.endFrame();

  if (shotRequest) {
    // A screenshot scene renders one frozen frame, then says it is ready.
    window.__shotReady = true;
    return;
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
