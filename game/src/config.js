// config.js — every tuning number and colour of Cinderwood in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };
export const WORLD = { width: 2600, height: 1700 };

// A full day lasts this long in real seconds. Dawn 0.00, noon 0.25,
// dusk 0.50, midnight 0.75, dawn again 1.00.
export const DAY_SECONDS = 150;

export const PLAYER = {
  radius: 16,
  walkSpeed: 175,
  sprintSpeed: 265,
  maxHp: 100,
  maxHunger: 100,
  // Hunger drains over roughly four minutes of walking; sprinting burns faster.
  hungerPerSecond: 0.42,
  sprintHungerMultiplier: 2.1,
  starveHpPerSecond: 1.6,
  // Standing by a lit campfire while fed mends the forager slowly.
  fireHealPerSecond: 1.4,
  shelterHealMultiplier: 2,
  axeDamage: 34,
  axeRange: 78,
  axeArc: 1.15,
  axeSwingSeconds: 0.30,
  gatherRange: 92,
  interactRange: 96,
};

export const WOLF = {
  radius: 18,
  hp: 60,
  alphaHp: 130,
  stalkSpeed: 118,
  lungeSpeed: 330,
  biteDamage: 12,
  biteRange: 42,
  // A wolf will not step closer than this to a lit campfire or a lit torch.
  fireKeepAway: 150,
  torchKeepAway: 105,
  shelterKeepAway: 215,
  hideDrop: 2,
  alphaHideDrop: 4,
};

export const RECIPES = [
  { id: 'torch', name: 'Torch', cost: { wood: 2, fiber: 1 }, key: '1',
    blurb: 'Light that pushes wolves back' },
  { id: 'campfire', name: 'Campfire', cost: { wood: 5, stone: 3 }, key: '2',
    blurb: 'Warmth, light, cooking, healing' },
  { id: 'meal', name: 'Cooked Meal', cost: { berry: 1, mushroom: 1 }, key: '3',
    blurb: 'Needs a campfire nearby · +45 hunger' },
  { id: 'shelter', name: 'Lean-to', cost: { wood: 8, fiber: 4 }, key: '4',
    blurb: 'A roof wolves will not cross' },
  { id: 'cloak', name: 'Hide Cloak', cost: { hide: 3 }, key: '5',
    blurb: 'Wolves keep their distance · slow mend' },
];

export const PALETTE = {
  grassDay: '#5d8a4a',
  grassDusk: '#4a6b44',
  grassNight: '#1d2f24',
  grassRain: '#47663f',
  dirt: '#7a5c3e',
  pond: '#3f7d8c',
  pondNight: '#1d3a44',
  pine: '#2e5d33',
  pineDark: '#224627',
  trunk: '#5d4128',
  rock: '#8d8d94',
  rockDark: '#6b6b72',
  berry: '#c94f6d',
  mushroomCap: '#d8d3c3',
  mushroomSpot: '#c94f6d',
  fireCore: '#ffd76a',
  fireMid: '#ff9a3d',
  fireEdge: '#e4572e',
  playerCloak: '#2f6f6a',
  playerScarf: '#e07840',
  playerSkin: '#e8b98a',
  wolf: '#7a7f8c',
  wolfDark: '#565b66',
  wolfEye: '#ff4d3d',
  alpha: '#4a4f5c',
  hudPanel: 'rgba(16, 22, 18, 0.72)',
  hudText: '#f2e8d5',
  hudAccent: '#ffd76a',
  danger: '#ff6b5e',
};
