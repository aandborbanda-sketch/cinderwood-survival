// shots.js — deterministic scenes for the maker's screenshots.
// Open the game with ?shot=day|night|craft|storm&seed=7 and it builds one
// frozen moment of the real game (same world, same renderer), so a
// screenshot is always a true render of the code, never a mock-up.

import { createWorld } from './world.js';

export function readShotRequest() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return null;
  return { shot, seed: Number(params.get('seed') || 7) || 7 };
}

// Stage a world so one still frame shows the whole game: the forager, the
// forest, the HUD, something gathered, something built, and a threat.
export function buildShotWorld(request) {
  const world = createWorld(request.seed);
  const p = world.player;
  // Put the forager in a clearing with trees, a pond and bushes in frame.
  p.x = 1150;
  p.y = 820;
  world.pond.x = 1560;
  world.pond.y = 560;
  if (request.shot === 'day') {
    world.clock = 0.18; // bright morning
    world.day = 1;
    p.inv = { wood: 9, stone: 5, fiber: 4, berry: 6, mushroom: 3, torch: 2, meal: 1, hide: 1 };
    p.hunger = 82;
    p.hp = 100;
    world.fires.push({ x: p.x + 150, y: p.y + 90, fuel: 88, lit: true });
    world.trees.push({ x: p.x + 120, y: p.y - 130, hp: 2, size: 1.15, sway: 0 });
    world.trees.push({ x: p.x - 210, y: p.y - 90, hp: 3, size: 1.0, sway: 1 });
    world.bushes.push({ x: p.x - 130, y: p.y + 130, berries: 2, regrow: 0 });
    world.gathered = 14;
    world.crafted = 1;
    world.message = 'Morning — gather before dark';
    world.messageTimer = 99;
  }
  if (request.shot === 'night') {
    world.clock = 0.72; // deep night
    world.day = 2;
    p.inv = { wood: 4, stone: 2, fiber: 1, berry: 2, mushroom: 0, torch: 1, meal: 0, hide: 4 };
    p.hunger = 46;
    p.hp = 64;
    p.torchesLit = 1;
    world.fires.push({ x: p.x + 140, y: p.y + 80, fuel: 64, lit: true });
    // The wolves hold just inside the firelight and torchlight, so the
    // still frame shows the threat clearly instead of hiding it in the dark.
    world.wolves.push(
      { x: p.x + 280, y: p.y - 60, hp: 60, alpha: false, state: 'stalk', stateT: 1.2, lungeX: 0, lungeY: 0, biteCd: 0, growled: true, flash: 0, faceX: -1 },
      { x: p.x - 160, y: p.y + 110, hp: 60, alpha: false, state: 'crouch', stateT: 0.3, lungeX: 0, lungeY: 0, biteCd: 0, growled: true, flash: 0, faceX: 1 },
      { x: p.x + 200, y: p.y - 140, hp: 130, alpha: true, state: 'stalk', stateT: 2.0, lungeX: 0, lungeY: 0, biteCd: 0, growled: true, flash: 0, faceX: -1 },
    );
    world.gathered = 31;
    world.crafted = 3;
    world.kills = 2;
    world.message = 'Night — the wolves are circling';
    world.messageTimer = 99;
  }
  if (request.shot === 'craft') {
    world.clock = 0.47; // dusk, the light going
    world.day = 1;
    p.inv = { wood: 12, stone: 6, fiber: 6, berry: 4, mushroom: 2, torch: 1, meal: 0, hide: 3 };
    p.hunger = 68;
    p.hp = 92;
    world.fires.push({ x: p.x + 150, y: p.y + 90, fuel: 92, lit: true });
    world.shelters.push({ x: p.x - 170, y: p.y + 60 });
    world.wolves.push(
      { x: p.x + 320, y: p.y - 40, hp: 60, alpha: false, state: 'stalk', stateT: 1.0, lungeX: 0, lungeY: 0, biteCd: 0, growled: true, flash: 0, faceX: -1 },
    );
    world.craftOpen = true;
    world.gathered = 22;
    world.crafted = 2;
    world.message = 'Dusk — craft what the night needs';
    world.messageTimer = 99;
  }
  if (request.shot === 'storm') {
    world.clock = 0.55; // night falling under rain
    world.weather = 'rain';
    world.day = 3;
    p.inv = { wood: 3, stone: 1, fiber: 2, berry: 5, mushroom: 1, torch: 0, meal: 2, hide: 2 };
    p.hunger = 38;
    p.hp = 71;
    p.hasCloak = true;
    world.fires.push({ x: p.x + 130, y: p.y + 70, fuel: 40, lit: true });
    world.shelters.push({ x: p.x - 150, y: p.y + 50 });
    world.wolves.push(
      { x: p.x + 240, y: p.y + 140, hp: 60, alpha: false, state: 'crouch', stateT: 0.4, lungeX: 0, lungeY: 0, biteCd: 0, growled: true, flash: 0, faceX: -1 },
      { x: p.x - 200, y: p.y - 100, hp: 60, alpha: false, state: 'stalk', stateT: 1.6, lungeX: 0, lungeY: 0, biteCd: 0, growled: true, flash: 0, faceX: 1 },
    );
    world.gathered = 48;
    world.crafted = 5;
    world.kills = 4;
    world.message = 'Rain — the fire burns lower, the cloak helps';
    world.messageTimer = 99;
  }
  return world;
}

export function shotState(request) {
  if (!request) return 'title';
  return 'play';
}
