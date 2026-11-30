// random.js — the seeded dice of Cinderwood. Every world is drawn from one
// seed, so a screenshot scene and a fresh game with the same seed match.

// mulberry32: a small, fast seeded generator with a decent spread.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function range(rng, min, max) {
  return min + rng() * (max - min);
}

export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

export function scatter(rng, count, width, height, margin, minGap) {
  // Points spread over the world with a minimum gap, for trees and rocks.
  const points = [];
  let guard = 0;
  while (points.length < count && guard < count * 40) {
    guard++;
    const x = range(rng, margin, width - margin);
    const y = range(rng, margin, height - margin);
    if (points.every((p) => (p.x - x) ** 2 + (p.y - y) ** 2 > minGap * minGap)) {
      points.push({ x, y });
    }
  }
  return points;
}
