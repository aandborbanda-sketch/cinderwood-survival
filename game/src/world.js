// world.js — the simulation of Cinderwood: the forager, the forest, the day
// and night, the wolves, the weather, gathering and crafting. It knows
// nothing about drawing; render.js reads this state and paints it.

import { DAY_SECONDS, PALETTE, PLAYER, RECIPES, WOLF, WORLD } from './config.js';
import { makeRng, pick, range, scatter } from './random.js';

export const ITEMS = ['wood', 'stone', 'fiber', 'berry', 'mushroom', 'torch', 'meal', 'hide'];
export const ITEM_LABEL = {
  wood: 'Wood', stone: 'Stone', fiber: 'Fiber', berry: 'Berries',
  mushroom: 'Mushroom', torch: 'Torch', meal: 'Meal', hide: 'Hide',
};

export function createWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    rng,
    time: 0, // seconds since the game started
    day: 1,
    clock: 0.08, // 0..1 through the day; 0.08 is a bright morning
    weather: 'clear', // clear | rain
    weatherTimer: range(rng, 25, 60),
    rainDrops: [],
    clouds: [],
    fireflies: [],
    player: {
      x: WORLD.width / 2, y: WORLD.height / 2,
      vx: 0, vy: 0, face: 1, aim: 0,
      hp: PLAYER.maxHp, hunger: PLAYER.maxHunger,
      swing: 0, swingHit: false, hurtFlash: 0,
      torchesLit: 0, hasCloak: false, sheltered: false,
      inv: { wood: 0, stone: 0, fiber: 0, berry: 2, mushroom: 1, torch: 1, meal: 0, hide: 0 },
      selected: 0,
    },
    trees: [],
    rocks: [],
    bushes: [],
    mushrooms: [],
    fibers: [],
    pond: { x: WORLD.width * 0.68, y: WORLD.height * 0.30, r: 150 },
    fires: [],
    shelters: [],
    wolves: [],
    drops: [],
    floats: [], // floating pickup / damage text
    toasts: [],
    kills: 0,
    gathered: 0,
    crafted: 0,
    mealsEaten: 0,
    over: false,
    overReason: '',
    paused: false,
    muted: false,
    craftOpen: false,
    message: '',
    messageTimer: 0,
  };

  for (const p of scatter(rng, 90, WORLD.width, WORLD.height, 70, 130)) {
    world.trees.push({ x: p.x, y: p.y, hp: 3, size: range(rng, 0.85, 1.3), sway: range(rng, 0, 6.28) });
  }
  for (const p of scatter(rng, 34, WORLD.width, WORLD.height, 70, 150)) {
    world.rocks.push({ x: p.x, y: p.y, hp: 3, size: range(rng, 0.8, 1.35) });
  }
  for (const p of scatter(rng, 16, WORLD.width, WORLD.height, 90, 170)) {
    world.bushes.push({ x: p.x, y: p.y, berries: 2, regrow: 0 });
  }
  for (const p of scatter(rng, 18, WORLD.width, WORLD.height, 90, 160)) {
    world.mushrooms.push({ x: p.x, y: p.y, taken: false, regrow: 0 });
  }
  for (const p of scatter(rng, 22, WORLD.width, WORLD.height, 90, 150)) {
    world.fibers.push({ x: p.x, y: p.y, taken: false, regrow: 0 });
  }
  for (let i = 0; i < 7; i++) {
    world.clouds.push({ x: range(rng, 0, WORLD.width), y: range(rng, 40, 320), s: range(rng, 0.7, 1.6), v: range(rng, 6, 14) });
  }
  for (let i = 0; i < 26; i++) {
    world.fireflies.push({ x: range(rng, 0, WORLD.width), y: range(rng, 0, WORLD.height), ph: range(rng, 0, 6.28) });
  }
  return world;
}

export function isNight(world) {
  return world.clock > 0.52 && world.clock < 0.96;
}

export function isDusk(world) {
  return world.clock > 0.44 && world.clock <= 0.52;
}

// 0 is pitch dark, 1 is full daylight. Dusk and dawn sit between.
export function daylight(world) {
  const c = world.clock;
  if (c < 0.44) return 1;
  if (c < 0.54) return 1 - (c - 0.44) / 0.10;
  if (c < 0.94) return 0;
  return (c - 0.94) / 0.06;
}

export function nearestFire(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const f of world.fires) {
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < bestD) { bestD = d; best = f; }
  }
  return best ? { fire: best, dist: bestD } : null;
}

export function addToast(world, text) {
  world.toasts.push({ text, t: 0 });
  if (world.toasts.length > 3) world.toasts.shift();
}

export function say(world, text, seconds = 3) {
  world.message = text;
  world.messageTimer = seconds;
}

function give(world, item, n, x, y) {
  world.player.inv[item] = (world.player.inv[item] || 0) + n;
  world.gathered += n;
  world.floats.push({ x, y: y - 20, text: `+${n} ${ITEM_LABEL[item]}`, t: 0, color: '#ffe9a8' });
}

function hurtPlayer(world, dmg, x, y, cause) {
  const p = world.player;
  if (world.over || p.hurtFlash > 0.35) return;
  p.hp -= dmg;
  p.hurtFlash = 0.6;
  world.floats.push({ x, y: y - 30, text: `-${dmg}`, t: 0, color: '#ff6b5e' });
  if (p.hp <= 0) {
    p.hp = 0;
    world.over = true;
    world.overReason = cause;
  }
}

export function tryCraft(world, recipeId) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return false;
  const p = world.player;
  for (const [item, n] of Object.entries(recipe.cost)) {
    if ((p.inv[item] || 0) < n) {
      say(world, `Need ${n} ${ITEM_LABEL[item]} for ${recipe.name}`, 2);
      return false;
    }
  }
  if (recipeId === 'meal') {
    const near = nearestFire(world, p.x, p.y);
    if (!near || near.dist > 170) {
      say(world, 'Cook at a campfire — build one first (key 2)', 3);
      return false;
    }
  }
  for (const [item, n] of Object.entries(recipe.cost)) p.inv[item] -= n;
  world.crafted++;
  if (recipeId === 'campfire') {
    world.fires.push({ x: p.x + 46 * p.face, y: p.y + 30, fuel: 100, lit: true });
    say(world, 'Campfire built — its light keeps the wolves back', 3);
  } else if (recipeId === 'shelter') {
    world.shelters.push({ x: p.x + 60 * p.face, y: p.y + 10 });
    say(world, 'Lean-to raised — rest under it at night', 3);
  } else if (recipeId === 'cloak') {
    p.hasCloak = true;
    say(world, 'Hide Cloak worn — wolves keep their distance', 3);
  } else if (recipeId === 'torch') {
    p.inv.torch += 1;
    say(world, 'Torch crafted — press 6 to light it', 2.5);
  } else if (recipeId === 'meal') {
    p.inv.meal += 1;
    say(world, 'Cooked Meal ready — press 7 to eat', 2.5);
  }
  addToast(world, `Crafted ${recipe.name}`);
  return true;
}

export function eatSelected(world) {
  const p = world.player;
  const slot = ITEMS[p.selected];
  if (slot === 'berry' && p.inv.berry > 0) {
    p.inv.berry--;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + 14);
    world.mealsEaten++;
    world.floats.push({ x: p.x, y: p.y - 30, text: '+14 hunger', t: 0, color: '#ffb3c2' });
    return true;
  }
  if (slot === 'mushroom' && p.inv.mushroom > 0) {
    p.inv.mushroom--;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + 10);
    p.hp = Math.min(PLAYER.maxHp, p.hp + 4);
    world.mealsEaten++;
    return true;
  }
  if (slot === 'meal' && p.inv.meal > 0) {
    p.inv.meal--;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + 45);
    p.hp = Math.min(PLAYER.maxHp, p.hp + 10);
    world.mealsEaten++;
    world.floats.push({ x: p.x, y: p.y - 30, text: '+45 hunger · +10 health', t: 0, color: '#ffe9a8' });
    return true;
  }
  return false;
}

function spawnWolf(world, alpha) {
  const p = world.player;
  const angle = world.rng() * Math.PI * 2;
  const dist = 700 + world.rng() * 200;
  const x = Math.max(60, Math.min(WORLD.width - 60, p.x + Math.cos(angle) * dist));
  const y = Math.max(60, Math.min(WORLD.height - 60, p.y + Math.sin(angle) * dist));
  world.wolves.push({
    x, y, hp: alpha ? WOLF.alphaHp : WOLF.hp, alpha,
    state: 'stalk', stateT: 0, lungeX: 0, lungeY: 0,
    biteCd: 0, growled: false, flash: 0,
  });
  if (!world.wolves.some((w) => w.growled)) {
    say(world, alpha ? 'An alpha wolf hunts tonight…' : 'Wolves are circling — keep to the firelight', 3.5);
  }
}

function updateWolves(world, dt) {
  const p = world.player;
  const night = isNight(world);
  // Wolves arrive after dark, more of them the longer the forager survives.
  const want = night ? Math.min(1 + Math.floor(world.day / 2), 4) : 0;
  if (world.wolves.length < want && world.rng() < dt * 0.25) {
    spawnWolf(world, world.day >= 3 && world.wolves.length === 0 && world.rng() < 0.4);
  }
  for (const w of world.wolves) {
    w.stateT += dt;
    w.biteCd -= dt;
    w.flash -= dt;
    const dx = p.x - w.x;
    const dy = p.y - w.y;
    const dist = Math.hypot(dx, dy) || 1;
    const near = nearestFire(world, w.x, w.y);
    const fireClose = near && near.dist < WOLF.fireKeepAway;
    const torchClose = p.torchesLit > 0 && dist < WOLF.torchKeepAway;
    const shelterClose = world.shelters.some((s) => Math.hypot(s.x - w.x, s.y - w.y) < WOLF.shelterKeepAway);
    const cloakPush = p.hasCloak ? 40 : 0;
    if (w.state === 'stalk') {
      if (fireClose || torchClose || shelterClose) {
        // Circle the light at a wary distance instead of charging in.
        const keep = (fireClose ? WOLF.fireKeepAway + 30 : torchClose ? WOLF.torchKeepAway + 20 : WOLF.shelterKeepAway + 10) + cloakPush;
        const tx = p.x - (dx / dist) * keep;
        const ty = p.y - (dy / dist) * keep;
        const ox = tx - w.x;
        const oy = ty - w.y;
        const od = Math.hypot(ox, oy) || 1;
        w.x += (ox / od) * WOLF.stalkSpeed * 0.7 * dt;
        w.y += (oy / od) * WOLF.stalkSpeed * 0.7 * dt;
      } else if (dist > 260) {
        w.x += (dx / dist) * WOLF.stalkSpeed * dt;
        w.y += (dy / dist) * WOLF.stalkSpeed * dt;
      } else if (dist > 120) {
        // Close in sideways, circling, until the moment to lunge.
        const px = -dy / dist;
        const py = dx / dist;
        w.x += (px * 0.6 + dx / dist * 0.4) * WOLF.stalkSpeed * dt;
        w.y += (py * 0.6 + dy / dist * 0.4) * WOLF.stalkSpeed * dt;
        if (w.stateT > 2.5 && dist < 200) {
          w.state = 'crouch';
          w.stateT = 0;
        }
      } else {
        w.state = 'crouch';
        w.stateT = 0;
      }
      if (!w.growled && dist < 420) {
        w.growled = true;
        world.floats.push({ x: w.x, y: w.y - 30, text: 'grrr…', t: 0, color: '#ff8a7a' });
      }
    } else if (w.state === 'crouch') {
      if (w.stateT > 0.55) {
        w.state = 'lunge';
        w.stateT = 0;
        w.lungeX = dx / dist;
        w.lungeY = dy / dist;
      }
    } else if (w.state === 'lunge') {
      w.x += w.lungeX * WOLF.lungeSpeed * dt;
      w.y += w.lungeY * WOLF.lungeSpeed * dt;
      if (dist < WOLF.biteRange && w.biteCd <= 0) {
        w.biteCd = 1.1;
        hurtPlayer(world, WOLF.biteDamage, p.x, p.y, 'Torn down by wolves under a cold moon');
      }
      if (w.stateT > 0.7) {
        w.state = 'stalk';
        w.stateT = 0;
      }
    }
    // Wolves never leave the forest.
    w.x = Math.max(40, Math.min(WORLD.width - 40, w.x));
    w.y = Math.max(40, Math.min(WORLD.height - 40, w.y));
  }
  // The dead leave hides behind.
  for (const w of [...world.wolves]) {
    if (w.hp <= 0) {
      world.wolves.splice(world.wolves.indexOf(w), 1);
      world.kills++;
      const n = w.alpha ? WOLF.alphaHideDrop : WOLF.hideDrop;
      world.drops.push({ x: w.x, y: w.y, item: 'hide', n, t: 0 });
      addToast(world, `Wolf driven off · +${n} Hide`);
    }
  }
}

function swingAxe(world) {
  const p = world.player;
  p.swing = PLAYER.axeSwingSeconds;
  p.swingHit = false;
}

function axeHits(world) {
  // Called once, at the middle of the swing, so the hit lands with the motion.
  const p = world.player;
  const ax = p.x + Math.cos(p.aim) * 52;
  const ay = p.y + Math.sin(p.aim) * 52;
  let hitSomething = false;
  const inArc = (x, y, range) => {
    const d = Math.hypot(x - p.x, y - p.y);
    if (d > range) return false;
    let a = Math.atan2(y - p.y, x - p.x) - p.aim;
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return Math.abs(a) < PLAYER.axeArc;
  };
  for (const t of world.trees) {
    if (t.hp > 0 && inArc(t.x, t.y, PLAYER.axeRange + 26)) {
      t.hp--;
      hitSomething = true;
      world.floats.push({ x: t.x, y: t.y - 40, text: 'thunk', t: 0, color: '#d8c9a8' });
      if (t.hp <= 0) give(world, 'wood', 3, t.x, t.y);
      break;
    }
  }
  if (!hitSomething) {
    for (const r of world.rocks) {
      if (r.hp > 0 && inArc(r.x, r.y, PLAYER.axeRange + 20)) {
        r.hp--;
        hitSomething = true;
        if (r.hp <= 0) give(world, 'stone', 2, r.x, r.y);
        break;
      }
    }
  }
  for (const w of world.wolves) {
    if (inArc(w.x, w.y, PLAYER.axeRange + 30)) {
      w.hp -= PLAYER.axeDamage;
      w.flash = 0.25;
      w.x += Math.cos(p.aim) * 46;
      w.y += Math.sin(p.aim) * 46;
      w.state = 'stalk';
      w.stateT = 0;
      world.floats.push({ x: w.x, y: w.y - 30, text: `-${PLAYER.axeDamage}`, t: 0, color: '#ffe9a8' });
      hitSomething = true;
    }
  }
  return hitSomething;
}

function gatherNear(world) {
  const p = world.player;
  const near = (x, y) => Math.hypot(x - p.x, y - p.y) < PLAYER.gatherRange;
  for (const b of world.bushes) {
    if (b.berries > 0 && near(b.x, b.y)) {
      b.berries = 0;
      b.regrow = DAY_SECONDS;
      give(world, 'berry', 2, b.x, b.y);
      return true;
    }
  }
  for (const m of world.mushrooms) {
    if (!m.taken && near(m.x, m.y)) {
      m.taken = true;
      m.regrow = DAY_SECONDS * 1.5;
      give(world, 'mushroom', 1, m.x, m.y);
      return true;
    }
  }
  for (const f of world.fibers) {
    if (!f.taken && near(f.x, f.y)) {
      f.taken = true;
      f.regrow = DAY_SECONDS;
      give(world, 'fiber', 2, f.x, f.y);
      return true;
    }
  }
  for (const d of [...world.drops]) {
    if (near(d.x, d.y)) {
      world.drops.splice(world.drops.indexOf(d), 1);
      give(world, d.item, d.n, d.x, d.y);
      return true;
    }
  }
  return false;
}

export function updateWorld(world, input, dt) {
  if (world.over || world.paused) return;
  const p = world.player;
  world.time += dt;
  world.clock += dt / DAY_SECONDS;
  if (world.clock >= 1) {
    world.clock -= 1;
    world.day++;
    say(world, world.day === 2 ? 'Day 2 — the forest grows hungrier' : `Day ${world.day} dawns — you survived the night`, 3.5);
    for (const b of world.bushes) if (b.berries === 0 && b.regrow <= 0) b.berries = 2;
  }

  // Weather: rain comes and goes; it shrinks firelight and hides the moon.
  world.weatherTimer -= dt;
  if (world.weatherTimer <= 0) {
    world.weather = world.weather === 'clear' && world.rng() < 0.45 ? 'rain' : 'clear';
    world.weatherTimer = range(world.rng, 20, 55);
    if (world.weather === 'rain') say(world, 'Rain — the fire burns lower', 2.5);
  }
  if (world.weather === 'rain') {
    for (let i = 0; i < 3; i++) {
      world.rainDrops.push({ x: range(world.rng, 0, WORLD.width), y: -10, v: range(world.rng, 500, 700) });
    }
  }
  for (const d of [...world.rainDrops]) {
    d.y += d.v * dt;
    d.x -= d.v * 0.25 * dt;
    if (d.y > WORLD.height) world.rainDrops.splice(world.rainDrops.indexOf(d), 1);
  }
  for (const c of world.clouds) {
    c.x += c.v * dt;
    if (c.x > WORLD.width + 200) c.x = -200;
  }

  // Movement: WASD or arrows; Shift sprints and burns hunger faster.
  let mx = 0;
  let my = 0;
  if (input.down('KeyA', 'ArrowLeft')) mx -= 1;
  if (input.down('KeyD', 'ArrowRight')) mx += 1;
  if (input.down('KeyW', 'ArrowUp')) my -= 1;
  if (input.down('KeyS', 'ArrowDown')) my += 1;
  const sprinting = input.down('ShiftLeft', 'ShiftRight') && (mx || my) && p.hunger > 4;
  const speed = sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  if (mx || my) {
    const len = Math.hypot(mx, my);
    p.x += (mx / len) * speed * dt;
    p.y += (my / len) * speed * dt;
    p.face = mx !== 0 ? Math.sign(mx) : p.face;
  }
  p.x = Math.max(30, Math.min(WORLD.width - 30, p.x));
  p.y = Math.max(30, Math.min(WORLD.height - 30, p.y));

  // Aim follows the mouse; click swings the axe, E gathers.
  p.aim = Math.atan2(input.mouse.worldY - p.y, input.mouse.worldX - p.x);
  if (input.mouse.clicked && p.swing <= 0) swingAxe(world);
  if (p.swing > 0) {
    p.swing -= dt;
    if (!p.swingHit && p.swing < PLAYER.axeSwingSeconds * 0.55) {
      p.swingHit = true;
      axeHits(world);
    }
  }
  if (input.wasPressed('KeyE')) gatherNear(world);
  if (input.wasPressed('KeyC')) world.craftOpen = !world.craftOpen;
  if (input.wasPressed('KeyM')) world.muted = !world.muted;

  // Hotbar: 1-8 select, Q eats what is selected.
  for (let i = 0; i < ITEMS.length; i++) {
    if (input.wasPressed(`Digit${i + 1}`)) p.selected = i;
  }
  if (input.wasPressed('KeyQ')) eatSelected(world);
  // Crafting shortcuts 1-5 only mean recipes while the craft panel is open.
  if (world.craftOpen) {
    for (const r of RECIPES) {
      if (input.wasPressed(`Digit${r.key}`)) tryCraft(world, r.id);
    }
  }
  if (input.wasPressed('Digit6')) {
    if (p.inv.torch > 0) {
      p.torchesLit = p.torchesLit > 0 ? 0 : 1;
      if (p.torchesLit > 0) p.inv.torch--;
      else p.inv.torch++;
    } else if (p.torchesLit > 0) {
      p.torchesLit = 0;
      p.inv.torch++;
    }
  }

  // Hunger, starvation and mending by the fire.
  const sprintBurn = sprinting ? PLAYER.sprintHungerMultiplier : 1;
  p.hunger -= PLAYER.hungerPerSecond * sprintBurn * dt;
  if (p.hunger <= 0) {
    p.hunger = 0;
    p.hp -= PLAYER.starveHpPerSecond * dt;
    if (p.hp <= 0) {
      p.hp = 0;
      world.over = true;
      world.overReason = 'Hunger took the forager in the dark';
    }
  }
  const near = nearestFire(world, p.x, p.y);
  const byFire = near && near.dist < 150;
  p.sheltered = world.shelters.some((s) => Math.hypot(s.x - p.x, s.y - p.y) < 120);
  if (byFire && p.hunger > 20 && p.hp < PLAYER.maxHp) {
    p.hp = Math.min(PLAYER.maxHp, p.hp + PLAYER.fireHealPerSecond * (p.sheltered ? PLAYER.shelterHealMultiplier : 1) * dt);
  }
  if (p.hasCloak && p.hp < PLAYER.maxHp && p.hunger > 40) {
    p.hp = Math.min(PLAYER.maxHp, p.hp + 0.35 * dt);
  }
  p.hurtFlash = Math.max(0, p.hurtFlash - dt);

  // Fires burn down; rain hurries them. A dead fire is just stones.
  for (const f of [...world.fires]) {
    f.fuel -= dt * (world.weather === 'rain' && !p.sheltered ? 1.6 : 0.7);
    if (f.fuel <= 0) {
      world.fires.splice(world.fires.indexOf(f), 1);
      say(world, 'The campfire has gone out', 2.5);
    }
  }
  for (const b of world.bushes) if (b.regrow > 0) { b.regrow -= dt; if (b.regrow <= 0) b.berries = 2; }
  for (const m of world.mushrooms) if (m.regrow > 0) { m.regrow -= dt; if (m.regrow <= 0) m.taken = false; }
  for (const f of world.fibers) if (f.regrow > 0) { f.regrow -= dt; if (f.regrow <= 0) f.taken = false; }

  updateWolves(world, dt);

  for (const f of [...world.floats]) {
    f.t += dt;
    f.y -= 26 * dt;
    if (f.t > 1.4) world.floats.splice(world.floats.indexOf(f), 1);
  }
  for (const t of [...world.toasts]) {
    t.t += dt;
    if (t.t > 3.2) world.toasts.splice(world.toasts.indexOf(t), 1);
  }
  if (world.messageTimer > 0) {
    world.messageTimer -= dt;
    if (world.messageTimer <= 0) world.message = '';
  }
}

export { PALETTE };
