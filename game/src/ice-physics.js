// Ice physics for Read the Ice Curling: friction patches, curl, sweeping, collisions.
// Pure functions only, so the same code can be self-tested outside the browser.

export const SHEET = {
  left: 36, top: 92, right: 928, bottom: 566,
  hackX: 118, hogX: 300, houseX: 762, houseY: 329, houseR: 118, backX: 906,
  stoneR: 17,
};

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function nextRandom() {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

// Each end lays five visible ice patches. FAST FROST is glossy and slick,
// SLOW PEBBLE is matte and grabby. Reading them is the core skill.
export function layIcePatches(rng) {
  const kinds = ["fast", "slow", "fast", "slow", "fast"];
  return kinds.map((kind, i) => ({
    kind,
    x: 320 + i * 108 + rng() * 36,
    y: 176 + rng() * 306,
    rx: 54 + rng() * 26,
    ry: 36 + rng() * 22,
    friction: kind === "fast" ? 0.62 : 1.5,
    label: kind === "fast" ? "FAST FROST" : "SLOW PEBBLE",
  }));
}

export function patchAt(patches, x, y) {
  for (const p of patches) {
    const dx = (x - p.x) / p.rx, dy = (y - p.y) / p.ry;
    if (dx * dx + dy * dy <= 1) return p;
  }
  return null;
}

export function newStone(team, x, y) {
  return {
    team, x, y, vx: 0, vy: 0, spin: 0, moving: false, out: false,
    trail: [], swept: 0, angle: 0,
  };
}

const BASE_FRICTION = 96;      // px/s^2 deceleration on plain ice
const CURL_ACCEL = 30;         // px/s^2 sideways at full spin
export const SWEEP_FRICTION = 0.76;  // sweeping melts a glossy lane: stone carries farther
export const SWEEP_CURL = 0.42;      // ...and straighter: curl is mostly cancelled

// Advance one stone. Sweeping only helps while the stone is moving.
export function stepStone(stone, dt, patches, sweeping) {
  if (!stone.moving) return;
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 5) { stone.vx = 0; stone.vy = 0; stone.moving = false; return; }
  const patch = patchAt(patches, stone.x, stone.y);
  let friction = BASE_FRICTION * (patch ? patch.friction : 1);
  let curl = CURL_ACCEL * stone.spin;
  if (sweeping) {
    friction *= SWEEP_FRICTION;
    curl *= SWEEP_CURL;
    stone.swept = Math.min(1, stone.swept + dt * 2.4);
    stone.trail.push({ x: stone.x, y: stone.y });
    if (stone.trail.length > 260) stone.trail.shift();
  }
  const ux = stone.vx / speed, uy = stone.vy / speed;
  // Curl bends the stone sideways, stronger as it slows (real curling behaviour).
  const curlScale = Math.min(1.6, 240 / Math.max(90, speed));
  stone.vx += (-uy * curl * curlScale - ux * friction) * dt;
  stone.vy += (ux * curl * curlScale - uy * friction) * dt;
  stone.x += stone.vx * dt;
  stone.y += stone.vy * dt;
  stone.angle += stone.spin * dt * 1.7;
  if (stone.x < SHEET.left - 30 || stone.x > SHEET.right + 40 ||
      stone.y < SHEET.top - 24 || stone.y > SHEET.bottom + 24) {
    stone.out = true; stone.moving = false; stone.vx = 0; stone.vy = 0;
  }
}

// Equal-mass elastic collisions between every pair of stones in play.
export function collideStones(stones) {
  let hits = 0;
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.out || b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy), min = SHEET.stoneR * 2;
      if (dist === 0 || dist >= min) continue;
      const nx = dx / dist, ny = dy / dist, overlap = (min - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const restitution = 0.94;
      a.vx -= rel * restitution * nx; a.vy -= rel * restitution * ny;
      b.vx += rel * restitution * nx; b.vy += rel * restitution * ny;
      a.moving = Math.hypot(a.vx, a.vy) > 5;
      b.moving = Math.hypot(b.vx, b.vy) > 5;
      hits++;
    }
  }
  return hits;
}

export function stepAllStones(stones, dt, patches, sweepingStone) {
  const sub = 4, h = dt / sub;
  let hits = 0;
  for (let k = 0; k < sub; k++) {
    for (const s of stones) stepStone(s, h, patches, s === sweepingStone);
    hits += collideStones(stones);
  }
  return hits;
}

export function anyMoving(stones) {
  return stones.some((s) => s.moving && !s.out);
}

// Simulate a throw for the dotted aim preview. Returns the ghost path and rest point.
export function previewThrow(patches, angle, power, spin) {
  const ghost = newStone("you", SHEET.hackX, SHEET.houseY);
  const speed = 154 + power * 320; // draw 0.62 rests near the button
  ghost.vx = Math.cos(angle) * speed;
  ghost.vy = Math.sin(angle) * speed;
  ghost.spin = spin;
  ghost.moving = true;
  const path = [{ x: ghost.x, y: ghost.y }];
  for (let t = 0; t < 900 && ghost.moving && !ghost.out; t++) {
    stepStone(ghost, 1 / 60, patches, false);
    if (t % 7 === 0) path.push({ x: ghost.x, y: ghost.y });
  }
  return { path, rest: { x: ghost.x, y: ghost.y }, out: ghost.out };
}

// Curling scoring: only the team with the closest stone scores, one point per
// stone closer than the opponent's best, stones in the house only.
export function scoreEnd(stones) {
  const inHouse = stones
    .filter((s) => !s.out)
    .map((s) => ({ team: s.team, d: Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY) }))
    .filter((s) => s.d <= SHEET.houseR + SHEET.stoneR)
    .sort((a, b) => a.d - b.d);
  if (!inHouse.length) return { team: null, points: 0, closest: null };
  const winner = inHouse[0].team;
  const oppBest = inHouse.find((s) => s.team !== winner);
  const limit = oppBest ? oppBest.d : Infinity;
  const points = inHouse.filter((s) => s.team === winner && s.d < limit).length;
  return { team: winner, points, closest: inHouse[0].d };
}

export function closestStone(stones, team) {
  let best = null;
  for (const s of stones) {
    if (s.out || (team && s.team !== team)) continue;
    const d = Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY);
    if (!best || d < best.d) best = { stone: s, d };
  }
  return best;
}
