// render.js — everything the player sees: the forest, the pond, the forager,
// the wolves, the firelight, the weather and the HUD. It reads the world
// and paints it; it never changes the simulation.

import { FIELD, PALETTE, PLAYER, RECIPES, WOLF } from './config.js';
import { ITEMS, ITEM_LABEL, daylight, isDusk, isNight, nearestFire } from './world.js';

const ITEM_COLOR = {
  wood: '#a4713d', stone: '#9a9aa2', fiber: '#c9b458', berry: '#c94f6d',
  mushroom: '#d8d3c3', torch: '#ff9a3d', meal: '#e07840', hide: '#8a6f4d',
};

// One reusable offscreen layer for the night darkness; see renderGame.
let darkCanvas = null;

function drawPine(ctx, x, y, size, t, night) {
  ctx.save();
  ctx.translate(x, y);
  const sway = Math.sin(t * 0.9 + x * 0.01) * 2;
  ctx.fillStyle = PALETTE.trunk;
  ctx.fillRect(-3 * size, -14 * size, 6 * size, 16 * size);
  const green = night ? PALETTE.pineDark : PALETTE.pine;
  ctx.fillStyle = green;
  for (let i = 0; i < 3; i++) {
    const w = (46 - i * 12) * size;
    const h = 30 * size;
    const top = -14 * size - i * 20 * size;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + sway * (i + 1) * 0.4, top + h);
    ctx.lineTo(sway * (i + 1) * 0.4, top);
    ctx.lineTo(w / 2 + sway * (i + 1) * 0.4, top + h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawRock(ctx, x, y, size, night) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = night ? PALETTE.rockDark : PALETTE.rock;
  ctx.beginPath();
  ctx.moveTo(-22 * size, 8 * size);
  ctx.lineTo(-14 * size, -14 * size);
  ctx.lineTo(6 * size, -18 * size);
  ctx.lineTo(22 * size, 2 * size);
  ctx.lineTo(14 * size, 10 * size);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.moveTo(-14 * size, -14 * size);
  ctx.lineTo(6 * size, -18 * size);
  ctx.lineTo(10 * size, -4 * size);
  ctx.lineTo(-6 * size, -6 * size);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx, world, t) {
  const p = world.player;
  const bob = Math.sin(t * 9) * 1.5;
  ctx.save();
  ctx.translate(p.x, p.y + bob * 0.4);
  if (p.hurtFlash > 0) {
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 40);
  }
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak and hood.
  ctx.fillStyle = PALETTE.playerCloak;
  ctx.beginPath();
  ctx.moveTo(-11, -6);
  ctx.quadraticCurveTo(0, -26, 11, -6);
  ctx.lineTo(14, 12);
  ctx.quadraticCurveTo(0, 18, -14, 12);
  ctx.closePath();
  ctx.fill();
  // Orange scarf, the forager's one bright mark.
  ctx.fillStyle = PALETTE.playerScarf;
  ctx.fillRect(-9, -8, 18, 5);
  ctx.fillRect(4, -4, 5, 12);
  // Hooded head.
  ctx.fillStyle = PALETTE.playerCloak;
  ctx.beginPath();
  ctx.arc(0, -16, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.playerSkin;
  ctx.beginPath();
  ctx.arc(p.face * 3, -15, 5.5, 0, Math.PI * 2);
  ctx.fill();
  // Lantern in hand when a torch is lit.
  if (p.torchesLit > 0) {
    ctx.fillStyle = '#3a2c14';
    ctx.fillRect(12, -2, 3, 8);
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.arc(13, -4, 5 + Math.sin(t * 7) * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Axe swing: the blade sweeps through the aim arc.
  if (p.swing > 0) {
    const sweep = 1 - p.swing / PLAYER.axeSwingSeconds;
    const a = p.aim - 0.9 + sweep * 1.8;
    ctx.save();
    ctx.rotate(a);
    ctx.strokeStyle = '#6b4a26';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(34, 0);
    ctx.stroke();
    ctx.fillStyle = '#cfd3da';
    ctx.beginPath();
    ctx.moveTo(34, -8);
    ctx.lineTo(44, 0);
    ctx.lineTo(34, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawWolf(ctx, w, t) {
  ctx.save();
  ctx.translate(w.x, w.y);
  if (w.flash > 0) ctx.globalAlpha = 0.6;
  const dir = Math.sign(w.x - (w.homeX ?? w.x)) || 1;
  const crouch = w.state === 'crouch' ? 5 : 0;
  const size = w.alpha ? 1.35 : 1;
  ctx.scale(size, size);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body, low and long.
  ctx.fillStyle = w.alpha ? PALETTE.alpha : PALETTE.wolf;
  ctx.beginPath();
  ctx.ellipse(0, 2 + crouch, 24, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head and snout, facing the forager.
  const face = w.faceX >= 0 ? 1 : -1;
  ctx.beginPath();
  ctx.arc(face * 22, -6 + crouch, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(face * 28, -8 + crouch);
  ctx.lineTo(face * 38, -3 + crouch);
  ctx.lineTo(face * 28, 0 + crouch);
  ctx.closePath();
  ctx.fill();
  // Ears.
  ctx.beginPath();
  ctx.moveTo(face * 16, -14 + crouch);
  ctx.lineTo(face * 20, -24 + crouch);
  ctx.lineTo(face * 25, -14 + crouch);
  ctx.closePath();
  ctx.fill();
  // Tail.
  ctx.strokeStyle = w.alpha ? PALETTE.alpha : PALETTE.wolfDark;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-22, 0 + crouch);
  ctx.quadraticCurveTo(-34, -6 + crouch + Math.sin(t * 3) * 3, -36, 4 + crouch);
  ctx.stroke();
  // Eyes: two red points that read in the dark, with a faint glow.
  ctx.fillStyle = 'rgba(255,77,61,0.35)';
  ctx.beginPath();
  ctx.arc(face * 25, -8 + crouch, 5, 0, Math.PI * 2);
  ctx.arc(face * 20, -8 + crouch, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.wolfEye;
  ctx.beginPath();
  ctx.arc(face * 25, -8 + crouch, 2.6, 0, Math.PI * 2);
  ctx.arc(face * 20, -8 + crouch, 2.6, 0, Math.PI * 2);
  ctx.fill();
  if (w.alpha) {
    ctx.fillStyle = '#d8d3c3';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ALPHA', 0, -30);
  }
  ctx.restore();
}

function drawFire(ctx, f, t, sheltered) {
  const flick = 1 + Math.sin(t * 11 + f.x) * 0.12 + Math.sin(t * 23) * 0.06;
  ctx.save();
  ctx.translate(f.x, f.y);
  // Stone ring.
  ctx.fillStyle = PALETTE.rockDark;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 20, Math.sin(a) * 8, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Logs.
  ctx.strokeStyle = '#4a2f1a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-12, 4);
  ctx.lineTo(12, -4);
  ctx.moveTo(-12, -4);
  ctx.lineTo(12, 4);
  ctx.stroke();
  // Flames, three tongues.
  const flame = (h, wdt, col) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(-wdt, 0);
    ctx.quadraticCurveTo(-wdt * 0.4, -h * 0.7, 0, -h * flick);
    ctx.quadraticCurveTo(wdt * 0.4, -h * 0.7, wdt, 0);
    ctx.closePath();
    ctx.fill();
  };
  flame(34, 13, PALETTE.fireEdge);
  flame(26, 9, PALETTE.fireMid);
  flame(17, 5, PALETTE.fireCore);
  ctx.restore();
}

function drawShelter(ctx, s, t) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 46, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Two posts and a slanted roof of woven branches.
  ctx.fillStyle = '#5d4128';
  ctx.fillRect(-34, -34, 5, 44);
  ctx.fillRect(29, -34, 5, 44);
  ctx.fillStyle = '#7a5c3e';
  ctx.save();
  ctx.rotate(-0.22);
  ctx.fillRect(-44, -40, 88, 10);
  ctx.restore();
  ctx.strokeStyle = '#4a6b44';
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(-38 + i * 14, -38);
    ctx.lineTo(-30 + i * 14, -28);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHud(ctx, world, t) {
  const p = world.player;
  const W = FIELD.width;
  ctx.save();
  // Top-left: health hearts and the hunger bar.
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, 14, 12, 250, 64, 10);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const filled = p.hp > i * 20;
    const half = !filled && p.hp > (i * 20 - 10);
    ctx.fillStyle = filled ? '#ff6b5e' : half ? '#ff9a7a' : 'rgba(255,255,255,0.18)';
    drawHeart(ctx, 34 + i * 26, 32, 9);
  }
  ctx.fillStyle = '#ffb3c2';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HUNGER', 24, 62);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, 92, 50, 150, 12, 6);
  ctx.fill();
  ctx.fillStyle = p.hunger < 25 ? '#ff6b5e' : '#ffb347';
  roundRect(ctx, 92, 50, 150 * (p.hunger / 100), 12, 6);
  ctx.fill();

  // Top-centre: the day and the sun-moon arc, the arc inside the panel.
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, W / 2 - 130, 12, 260, 88, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  const phase = isNight(world) ? 'Night' : isDusk(world) ? 'Dusk' : world.clock > 0.94 ? 'Dawn' : 'Morning';
  ctx.fillText(`Day ${world.day} · ${phase}`, W / 2, 32);
  // Arc with a sun or moon travelling across it.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(W / 2, 88, 26, Math.PI, 0);
  ctx.stroke();
  const a = Math.PI + world.clock * Math.PI;
  const ox = W / 2 + Math.cos(a) * 26;
  const oy = 88 - Math.sin(a) * 26;
  ctx.fillStyle = isNight(world) ? '#e8e4d2' : PALETTE.hudAccent;
  ctx.beginPath();
  ctx.arc(ox, oy, 6, 0, Math.PI * 2);
  ctx.fill();

  // Top-right: the tally.
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, W - 214, 12, 200, 64, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Gathered ${world.gathered}`, W - 28, 32);
  ctx.fillText(`Wolves driven off ${world.kills}`, W - 28, 50);
  ctx.fillText(`Crafted ${world.crafted}`, W - 28, 68);

  // Bottom: the hotbar — eight small slots, the selected one lit.
  const slotW = 58;
  const total = ITEMS.length * slotW + 7 * 6;
  let x = (W - total) / 2;
  const y = FIELD.height - 66;
  for (let i = 0; i < ITEMS.length; i++) {
    const item = ITEMS[i];
    const n = p.inv[item] || 0;
    ctx.fillStyle = i === p.selected ? 'rgba(255,215,106,0.28)' : PALETTE.hudPanel;
    roundRect(ctx, x, y, slotW, 52, 8);
    ctx.fill();
    if (i === p.selected) {
      ctx.strokeStyle = PALETTE.hudAccent;
      ctx.lineWidth = 2;
      roundRect(ctx, x, y, slotW, 52, 8);
      ctx.stroke();
    }
    ctx.fillStyle = ITEM_COLOR[item];
    ctx.beginPath();
    ctx.arc(x + slotW / 2, y + 18, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ITEM_LABEL[item], x + slotW / 2, y + 38);
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(String(n), x + slotW / 2, y + 50);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '10px sans-serif';
    ctx.fillText(String(i + 1), x + 8, y + 12);
    x += slotW + 6;
  }

  // Toasts under the day panel.
  ctx.textAlign = 'center';
  world.toasts.forEach((toast, i) => {
    ctx.globalAlpha = Math.max(0, 1 - toast.t / 3.2);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '14px sans-serif';
    ctx.fillText(toast.text, W / 2, 118 + i * 20);
  });
  ctx.globalAlpha = 1;

  // The running message line.
  if (world.message) {
    ctx.fillStyle = 'rgba(16,22,18,0.72)';
    const mw = ctx.measureText(world.message).width + 28;
    roundRect(ctx, W / 2 - mw / 2, FIELD.height - 132, mw, 30, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(world.message, W / 2, FIELD.height - 112);
  }

  // Controls hint, under the health panel where the hotbar never reaches.
  ctx.fillStyle = 'rgba(242,232,213,0.75)';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD move · Mouse aim · Click chop / fight · E gather · C craft · Q eat · Shift run · P pause', 16, 92);

  if (world.weather === 'rain') {
    ctx.fillStyle = 'rgba(180,200,220,0.8)';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('☂ rain — fire burns lower', W - 16, FIELD.height - 14);
  }
  ctx.restore();
}

function drawCraftPanel(ctx, world) {
  const p = world.player;
  const W = FIELD.width;
  const H = FIELD.height;
  ctx.save();
  ctx.fillStyle = 'rgba(10,14,10,0.55)';
  ctx.fillRect(0, 0, W, H);
  const pw = 460;
  const ph = 92 + RECIPES.length * 62;
  const px = (W - pw) / 2;
  const py = (H - ph) / 2;
  ctx.fillStyle = 'rgba(20,28,20,0.94)';
  roundRect(ctx, px, py, pw, ph, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudAccent;
  ctx.lineWidth = 2;
  roundRect(ctx, px, py, pw, ph, 12);
  ctx.stroke();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Craft at the workbench of the forest', W / 2, py + 34);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = 'rgba(242,232,213,0.7)';
  ctx.fillText('Press 1–5 or click a recipe · C closes', W / 2, py + 56);
  let y = py + 78;
  for (const r of RECIPES) {
    const afford = Object.entries(r.cost).every(([item, n]) => (p.inv[item] || 0) >= n);
    ctx.fillStyle = afford ? 'rgba(255,215,106,0.14)' : 'rgba(255,255,255,0.05)';
    roundRect(ctx, px + 16, y, pw - 32, 52, 8);
    ctx.fill();
    ctx.fillStyle = afford ? PALETTE.hudAccent : 'rgba(242,232,213,0.5)';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`[${r.key}] ${r.name}`, px + 30, y + 21);
    ctx.fillStyle = 'rgba(242,232,213,0.75)';
    ctx.font = '12px sans-serif';
    ctx.fillText(r.blurb, px + 30, y + 40);
    const cost = Object.entries(r.cost).map(([item, n]) => `${n} ${ITEM_LABEL[item]}`).join(' + ');
    ctx.fillStyle = afford ? '#a8e6a1' : '#ff9a8a';
    ctx.textAlign = 'right';
    ctx.fillText(cost, px + pw - 30, y + 21);
    ctx.fillStyle = 'rgba(242,232,213,0.6)';
    ctx.fillText(`have: ${Object.keys(r.cost).map((i) => p.inv[i] || 0).join(' / ')}`, px + pw - 30, y + 40);
    y += 62;
  }
  ctx.restore();
}

function drawTitle(ctx, world, t) {
  const W = FIELD.width;
  const H = FIELD.height;
  ctx.save();
  ctx.fillStyle = 'rgba(10,16,10,0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2e8d5';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('CINDERWOOD', W / 2, H / 2 - 90);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText('a lantern-lit survival game', W / 2, H / 2 - 56);
  ctx.fillStyle = 'rgba(242,232,213,0.92)';
  ctx.font = '16px sans-serif';
  ctx.fillText('Gather wood, stone and food. Craft a campfire before dark.', W / 2, H / 2 - 8);
  ctx.fillText('The wolves come out at night — and they can smell hunger.', W / 2, H / 2 + 18);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = 'bold 18px sans-serif';
  const blink = 0.6 + 0.4 * Math.sin(t * 4);
  ctx.globalAlpha = blink;
  ctx.fillText('Press SPACE to begin', W / 2, H / 2 + 66);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(242,232,213,0.7)';
  ctx.font = '13px sans-serif';
  ctx.fillText('WASD move · Mouse aim · Click chop · E gather · C craft · Q eat', W / 2, H / 2 + 100);
  ctx.restore();
}

function drawGameOver(ctx, world) {
  const W = FIELD.width;
  const H = FIELD.height;
  ctx.save();
  ctx.fillStyle = 'rgba(12,8,8,0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8a7a';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText('The forest keeps you', W / 2, H / 2 - 80);
  ctx.fillStyle = '#f2e8d5';
  ctx.font = '18px Georgia, serif';
  ctx.fillText(world.overReason, W / 2, H / 2 - 44);
  ctx.font = '16px sans-serif';
  ctx.fillText(`You survived ${world.day - 1} night${world.day - 1 === 1 ? '' : 's'} · gathered ${world.gathered} · drove off ${world.kills} wolves · cooked ${world.mealsEaten} meals`, W / 2, H / 2 + 4);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Press R to try again', W / 2, H / 2 + 52);
  ctx.restore();
}

function drawPaused(ctx) {
  const W = FIELD.width;
  const H = FIELD.height;
  ctx.save();
  ctx.fillStyle = 'rgba(10,14,10,0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#f2e8d5';
  ctx.font = 'bold 36px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Paused', W / 2, H / 2);
  ctx.font = '15px sans-serif';
  ctx.fillText('Press P to return to the forest', W / 2, H / 2 + 32);
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawHeart(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, s * 0.7);
  ctx.bezierCurveTo(-s, 0, -s * 0.6, -s, 0, -s * 0.35);
  ctx.bezierCurveTo(s * 0.6, -s, s, 0, 0, s * 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function renderGame(ctx, world, state, t) {
  const W = FIELD.width;
  const H = FIELD.height;
  const p = world.player;
  const light = daylight(world);
  const rain = world.weather === 'rain';

  // Camera: follow the forager, clamped to the world.
  const camX = Math.max(0, Math.min(2600 - W, p.x - W / 2));
  const camY = Math.max(0, Math.min(1700 - H, p.y - H / 2));
  ctx.save();
  ctx.clearRect(0, 0, W, H);

  // Sky-tinted ground.
  const ground = light > 0.6 ? PALETTE.grassDay : light > 0.25 ? PALETTE.grassDusk : PALETTE.grassNight;
  ctx.fillStyle = rain ? PALETTE.grassRain : ground;
  ctx.fillRect(0, 0, W, H);

  // Ground texture: soft patches and grass tufts, fixed to the world.
  ctx.save();
  ctx.translate(-camX, -camY);
  for (let i = 0; i < 260; i++) {
    const gx = ((i * 397) % 2600) + 20;
    const gy = ((i * 251) % 1700) + 20;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.045)';
    ctx.beginPath();
    ctx.ellipse(gx, gy, 26 + (i % 5) * 6, 14 + (i % 3) * 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Pond.
  ctx.fillStyle = light > 0.25 ? PALETTE.pond : PALETTE.pondNight;
  ctx.beginPath();
  ctx.ellipse(world.pond.x, world.pond.y, world.pond.r, world.pond.r * 0.62, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(world.pond.x - 20, world.pond.y - 10, 60, 18, 0.2, 0.2, 1.6);
  ctx.stroke();

  // Clouds drift over the ground as soft shadows.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  for (const c of world.clouds) {
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, 120 * c.s, 34 * c.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gatherables and scenery, far ones first.
  const drawables = [];
  for (const tr of world.trees) if (tr.hp > 0) drawables.push({ y: tr.y, f: () => drawPine(ctx, tr.x, tr.y, tr.size, t + tr.sway, light < 0.25) });
  for (const r of world.rocks) if (r.hp > 0) drawables.push({ y: r.y, f: () => drawRock(ctx, r.x, r.y, r.size, light < 0.25) });
  for (const b of world.bushes) {
    drawables.push({ y: b.y, f: () => {
      ctx.fillStyle = '#3c6b34';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 20, 0, Math.PI * 2);
      ctx.fill();
      if (b.berries > 0) {
        ctx.fillStyle = PALETTE.berry;
        for (let i = 0; i < 5; i++) {
          ctx.beginPath();
          ctx.arc(b.x - 10 + i * 5, b.y - 6 + (i % 2) * 8, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } });
  }
  for (const m of world.mushrooms) {
    if (m.taken) continue;
    drawables.push({ y: m.y, f: () => {
      ctx.fillStyle = '#e8dcc0';
      ctx.fillRect(m.x - 2, m.y - 6, 4, 10);
      ctx.fillStyle = PALETTE.mushroomCap;
      ctx.beginPath();
      ctx.arc(m.x, m.y - 6, 9, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = PALETTE.mushroomSpot;
      ctx.beginPath();
      ctx.arc(m.x - 3, m.y - 9, 2, 0, Math.PI * 2);
      ctx.arc(m.x + 4, m.y - 11, 2, 0, Math.PI * 2);
      ctx.fill();
    } });
  }
  for (const f of world.fibers) {
    if (f.taken) continue;
    drawables.push({ y: f.y, f: () => {
      ctx.strokeStyle = '#c9b458';
      ctx.lineWidth = 2;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(f.x + i * 4, f.y + 4);
        ctx.quadraticCurveTo(f.x + i * 5, f.y - 10, f.x + i * 7, f.y - 16);
        ctx.stroke();
      }
    } });
  }
  for (const d of world.drops) {
    drawables.push({ y: d.y, f: () => {
      ctx.fillStyle = ITEM_COLOR[d.item];
      ctx.beginPath();
      ctx.arc(d.x, d.y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.hudText;
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${d.n} Hide`, d.x, d.y - 16);
    } });
  }
  for (const s of world.shelters) drawables.push({ y: s.y + 10, f: () => drawShelter(ctx, s, t) });
  for (const f of world.fires) drawables.push({ y: f.y, f: () => drawFire(ctx, f, t, false) });
  for (const w of world.wolves) {
    w.faceX = p.x - w.x;
    drawables.push({ y: w.y, f: () => drawWolf(ctx, w, t) });
  }
  drawables.push({ y: p.y, f: () => drawPlayer(ctx, world, t) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.f();

  // Floating text.
  ctx.textAlign = 'center';
  for (const f of world.floats) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.4);
    ctx.fillStyle = f.color;
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Night darkness, cut by every light in the world. The darkness lives on
  // its own layer: punching light holes in it must not erase the world
  // painted underneath, so the holes are cut on an offscreen canvas first.
  if (light < 0.95) {
    const dark = (1 - light) * 0.82;
    if (!darkCanvas) darkCanvas = document.createElement('canvas');
    darkCanvas.width = W;
    darkCanvas.height = H;
    const dctx = darkCanvas.getContext('2d');
    dctx.clearRect(0, 0, W, H);
    dctx.fillStyle = `rgba(6, 10, 22, ${dark})`;
    dctx.fillRect(0, 0, W, H);
    dctx.globalCompositeOperation = 'destination-out';
    const cutLight = (x, y, r) => {
      const g = dctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.6, 'rgba(0,0,0,0.85)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = g;
      dctx.beginPath();
      dctx.arc(x, y, r, 0, Math.PI * 2);
      dctx.fill();
    };
    const px = p.x - camX;
    const py = p.y - camY;
    cutLight(px, py, p.torchesLit > 0 ? 210 : 120);
    for (const f of world.fires) {
      const r = (rain ? 190 : 260) * (0.7 + f.fuel / 100 * 0.3);
      cutLight(f.x - camX, f.y - camY, r);
    }
    ctx.drawImage(darkCanvas, 0, 0, W, H);
    // Warm tint over the lit ground, so firelight reads as warm.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const f of world.fires) {
      const g = ctx.createRadialGradient(f.x - camX, f.y - camY, 0, f.x - camX, f.y - camY, 240);
      g.addColorStop(0, 'rgba(255,150,50,0.20)');
      g.addColorStop(1, 'rgba(255,150,50,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(f.x - camX, f.y - camY, 240, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Rain streaks across the screen.
  if (rain) {
    ctx.save();
    ctx.strokeStyle = 'rgba(190,210,230,0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 90; i++) {
      const rx = ((i * 137 + t * 40) % (W + 40)) - 20;
      const ry = ((i * 211 + t * 520) % (H + 40)) - 20;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 8, ry + 22);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Fireflies drift after dark.
  if (light < 0.4) {
    ctx.save();
    for (const f of world.fireflies) {
      const fx = f.x - camX + Math.sin(t * 0.7 + f.ph) * 20;
      const fy = f.y - camY + Math.cos(t * 0.5 + f.ph) * 14;
      if (fx < -10 || fx > W + 10 || fy < -10 || fy > H + 10) continue;
      ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 1.4 + f.ph));
      ctx.fillStyle = '#d8ff9a';
      ctx.beginPath();
      ctx.arc(fx, fy, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // The dusk warning, once, as the light goes.
  if (state === 'play') drawHud(ctx, world, t);
  if (state === 'title') drawTitle(ctx, world, t);
  if (state === 'over') drawGameOver(ctx, world);
  if (world.paused && state === 'play') drawPaused(ctx);
  if (world.craftOpen && state === 'play') drawCraftPanel(ctx, world);
}
