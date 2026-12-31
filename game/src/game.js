// Read the Ice Curling: complete match loop, AI skip, input, sound, screenshots.
// Mechanic: visible FAST FROST / SLOW PEBBLE ice patches bend every throw, and
// sweeping melts a glossy brush trail that carries the stone farther and straighter.
import {
  SHEET, makeRng, layIcePatches, newStone, stepAllStones, anyMoving,
  scoreEnd, closestStone, previewThrow,
} from "./ice-physics.js";
import { VIEW, renderGame } from "./render-sheet.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || 7);
const rng = makeRng(seed);

const g = {
  state: "title", time: 0, end: 1, endsTotal: 4, stonesPerTeam: 6,
  score: { you: 0, rival: 0 }, hammer: "you", stones: [], patches: layIcePatches(rng),
  throwIndex: 0, order: [], left: { you: 6, rival: 6 },
  aimAngle: 0, power: 0.62, spin: 0.35, shotCall: 0,
  activeStone: null, sweeping: false, sweepMeter: 0, sweepHeld: false,
  banner: "Welcome to the sheet", subBanner: "Click to play. H for help.",
  overlayTitle: "", overlayLine: "", paused: false, helpOpen: false,
  muted: false, aiTimer: 0, settleTimer: 0, closestTeam: null, fps: 0,
  lastThrowTeam: null, message: "",
};

let audio = null;
function beep(freq, dur, type, gain) {
  if (g.muted) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator(), amp = audio.createGain();
    osc.type = type || "sine"; osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain || 0.05, audio.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    osc.connect(amp); amp.connect(audio.destination);
    osc.start(); osc.stop(audio.currentTime + dur);
  } catch (err) { /* sound is decoration; never break the game */ }
}

function setBanner(main, sub) { g.banner = main; g.subBanner = sub || ""; }

function throwOrder() {
  const first = g.hammer === "you" ? "rival" : "you";
  const order = [];
  for (let i = 0; i < g.stonesPerTeam; i++) order.push(first, g.hammer);
  return order;
}

function startEnd() {
  g.stones = [];
  g.patches = layIcePatches(rng);
  g.order = throwOrder();
  g.throwIndex = 0;
  g.left = { you: g.stonesPerTeam, rival: g.stonesPerTeam };
  g.activeStone = null; g.sweeping = false; g.sweepMeter = 0;
  nextThrow();
}

function startMatch() {
  g.end = 1; g.endsTotal = 4;
  g.score = { you: 0, rival: 0 };
  g.hammer = "you";
  startEnd();
  setBanner("End 1: you hold the hammer, rival throws first",
    "Read the ice patches, then throw. Closest stone to the button scores.");
}

function currentTeam() { return g.order[g.throwIndex]; }

function nextThrow() {
  updateClosest();
  if (g.throwIndex >= g.order.length) { finishEnd(); return; }
  const team = currentTeam();
  if (team === "you") {
    g.state = "aim";
    applyShotCall(g.shotCall, true);
    setBanner("Your stone: aim, set POWER and SPIN-CURL, throw",
      "Mouse/arrows aim, wheel or W/S power, Q/E spin, 1/2/3 shot call, click/Space throw.");
  } else {
    g.state = "aiWait";
    g.aiTimer = 1.15;
    setBanner("Rival skip is reading the ice...",
      "Watch the patches: fast frost carries, slow pebble grabs.");
  }
}

function applyShotCall(call, keepAim) {
  g.shotCall = call;
  if (call === 0) { g.power = 0.62; if (!keepAim) g.aimAngle = -0.02; }
  if (call === 1) { g.power = 0.47; if (!keepAim) g.aimAngle = 0.10; }
  if (call === 2) { g.power = 0.88; }
  const names = ["DRAW to the button", "GUARD in front of the house", "TAKEOUT: clear their stone"];
  if (g.state === "aim") setBanner("Shot call: " + names[call],
    "Mouse/arrows aim, wheel or W/S power, Q/E spin, click/Space throw.");
}

function launchStone(team, angle, power, spin) {
  const stone = newStone(team, SHEET.hackX, SHEET.houseY);
  const speed = 154 + power * 320; // draw 0.62 rests near the button
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.moving = true;
  g.stones.push(stone);
  g.activeStone = stone;
  g.lastThrowTeam = team;
  g.left[team]--;
  g.throwIndex++;
  g.state = "sliding";
  g.sweepMeter = 0;
  g.settleTimer = 0;
  beep(team === "you" ? 520 : 330, 0.12, "triangle", 0.05);
  setBanner(team === "you" ? "Stone away! HOLD to SWEEP it straight" : "Rival stone sliding...",
    "Sweeping melts a glossy trail: farther and straighter. Let go to let it curl.");
  return stone;
}

function throwPlayerStone() {
  if (g.state !== "aim") return;
  launchStone("you", g.aimAngle, g.power, g.spin);
}

// The rival skip reads the house: take out your shot stone, guard a lead,
// or draw to the button, with seeded error so ends stay contestable.
// The rival skip reads the patches with the same ghost preview the player sees,
// searching for the power whose rest point lands on its target.
function aiPowerFor(angle, spin, targetX, targetY) {
  let best = 0.62, bestErr = Infinity;
  for (let power = 0.32; power <= 0.97; power += 0.01) {
    const rest = previewThrow(g.patches, angle, power, spin).rest;
    const err = Math.hypot(rest.x - targetX, (rest.y - targetY) * 1.4);
    if (err < bestErr) { bestErr = err; best = power; }
  }
  return best;
}

function aiThrow() {
  const mine = closestStone(g.stones, "rival");
  const theirs = closestStone(g.stones, "you");
  const err = () => (rng() - 0.5) * 0.035;
  let angle = err(), power = 0.62 + (rng() - 0.5) * 0.07, spin = (rng() - 0.5) * 0.7;
  if (theirs && theirs.d < SHEET.houseR && (!mine || theirs.d < mine.d)) {
    const t = theirs.stone;
    angle = Math.atan2(t.y - SHEET.houseY, t.x - SHEET.hackX) + err() * 0.5;
    spin = (rng() - 0.5) * 0.3; power = Math.min(0.97, aiPowerFor(angle, spin, t.x + 90, t.y) + 0.05);
    setBanner("Rival calls the takeout on your shot stone", "Hold on: collisions can move everything.");
  } else if (mine && mine.d < 60 && g.throwIndex > 6) {
    angle = 0.10 + err(); power = aiPowerFor(angle, spin, 615, SHEET.houseY - 70) + (rng() - 0.5) * 0.03;
    setBanner("Rival guards their lead", "You will need a draw around it or a takeout.");
  } else {
    power = aiPowerFor(angle, spin, SHEET.houseX - 12, SHEET.houseY) + (rng() - 0.5) * 0.035;
    setBanner("Rival draws toward the button", "Watch where the ice patches bend it.");
  }
  launchStone("rival", angle, power, spin);
}

function removeDeadStones() {
  for (const s of g.stones) {
    if (s.out || s.moving) continue;
    if (s.x < SHEET.hogX) { s.out = true; g.message = "Short of the hog line: removed."; }
    if (s.x > SHEET.backX) { s.out = true; g.message = "Through the house: removed."; }
  }
}

function updateClosest() {
  const best = closestStone(g.stones.filter((s) => !s.out), null);
  g.closestTeam = best && best.d <= SHEET.houseR + SHEET.stoneR ? best.stone : null;
}

function finishEnd() {
  removeDeadStones();
  const result = scoreEnd(g.stones);
  if (result.team) {
    g.score[result.team] += result.points;
    g.hammer = result.team === "you" ? "rival" : "you";
    g.overlayTitle = (result.team === "you" ? "YOU SCORE " : "RIVAL SCORES ") + result.points;
    g.overlayLine = "End " + g.end + " done. Hammer passes to " +
      (g.hammer === "you" ? "YOU" : "RIVAL") + ".";
    beep(result.team === "you" ? 880 : 220, 0.35, "triangle", 0.07);
  } else {
    g.overlayTitle = "BLANK END";
    g.overlayLine = "No stone in the house. Hammer stays with " +
      (g.hammer === "you" ? "YOU" : "RIVAL") + ".";
  }
  const lastEnd = g.end >= g.endsTotal;
  if (lastEnd && g.score.you !== g.score.rival) {
    g.state = "matchEnd";
    g.overlayTitle = g.score.you > g.score.rival ? "YOU WIN THE MATCH!" : "RIVAL WINS THE MATCH";
    g.overlayLine = "Final after " + g.end + " ends. Click for a new match.";
    setBanner(g.overlayTitle, "Final score YOU " + g.score.you + " — " + g.score.rival + " RIVAL.");
  } else {
    if (lastEnd) { g.endsTotal++; g.overlayLine += " Tied: extra end!"; }
    g.state = "endScore";
    setBanner(g.overlayTitle + "  •  YOU " + g.score.you + " — " + g.score.rival + " RIVAL",
      "Click for the next end. Fresh ice patches are laid every end.");
  }
  updateClosest();
}

function update(dt) {
  g.time += dt;
  if (g.frozen) return; // staged screenshot scene: render only
  if (g.paused || g.helpOpen) return;
  if (g.state === "aiWait") {
    g.aiTimer -= dt;
    if (g.aiTimer <= 0) aiThrow();
  }
  if (g.state === "sliding") {
    const active = g.activeStone;
    const playerSweep = active && active.team === "you" && g.sweepHeld;
    const aiSweep = active && active.team === "rival" && active.moving &&
      Math.hypot(active.vx, active.vy) < 205 && Math.hypot(active.vx, active.vy) > 90 && active.x < 640;
    g.sweeping = Boolean(active && active.moving && (playerSweep || aiSweep));
    g.sweepMeter = g.sweeping
      ? Math.min(1, g.sweepMeter + dt * 1.8)
      : Math.max(0, g.sweepMeter - dt * 1.2);
    const hits = stepAllStones(g.stones, dt, g.patches, g.sweeping ? active : null);
    if (hits > 0) beep(180, 0.09, "square", 0.04);
    updateClosest();
    if (!anyMoving(g.stones)) {
      g.settleTimer += dt;
      if (g.settleTimer > 0.45) {
        g.sweeping = false;
        removeDeadStones();
        updateClosest();
        if (g.message) { setBanner(g.message, "Next stone coming up."); g.message = ""; }
        nextThrow();
      }
    } else g.settleTimer = 0;
  }
}

// ---- staged screenshot scenes: real renders of this game's own state ----
function placeStone(team, x, y, angle) {
  const s = newStone(team, x, y);
  s.angle = angle || 0;
  g.stones.push(s);
  return s;
}

function stageScene(name) {
  g.end = 3; g.endsTotal = 4;
  g.score = { you: 5, rival: 4 };
  g.hammer = "you";
  g.patches = layIcePatches(makeRng(11));
  g.stones = [];
  g.left = { you: 2, rival: 2 };
  placeStone("you", SHEET.houseX - 26, SHEET.houseY - 18, 0.6);
  placeStone("rival", SHEET.houseX + 44, SHEET.houseY + 30, -0.4);
  placeStone("you", SHEET.houseX + 70, SHEET.houseY - 58, 1.1);
  placeStone("rival", SHEET.houseX - 92, SHEET.houseY + 66, 0.2);
  placeStone("you", 612, SHEET.houseY - 96, -0.8);   // guard
  placeStone("rival", 648, SHEET.houseY + 104, 0.9);
  if (name === "cover" || name === "takeout") {
    const sliding = placeStone("you", name === "cover" ? 470 : 690,
      name === "cover" ? SHEET.houseY + 22 : SHEET.houseY - 12, 0.5);
    sliding.moving = true; sliding.vx = 210; sliding.vy = -14; sliding.spin = 0.4;
    for (let i = 0; i < 46; i++) {
      sliding.trail.push({
        x: sliding.x - 190 + i * 4.2,
        y: sliding.y + 34 - i * 0.75 + Math.sin(i / 5) * 3,
      });
    }
    g.activeStone = sliding;
    g.sweeping = true; g.sweepMeter = 0.86;
    g.power = 0.78; g.spin = 0.4; g.shotCall = name === "cover" ? 0 : 2;
    g.state = "sliding";
    setBanner(name === "cover"
      ? "SWEEP! The brush trail straightens the curl"
      : "TAKEOUT INCOMING: clear the rival shot stone",
      "End 3, hammer YOU. Fast frost carries, slow pebble grabs.");
  } else if (name === "aim") {
    g.state = "aim";
    g.aimAngle = -0.055; g.power = 0.64; g.spin = 0.55; g.shotCall = 0;
    g.sweepMeter = 0;
    setBanner("READ THE ICE: the ghost bends over the patches",
      "Draw call. Q/E sets SPIN-CURL, wheel sets POWER, click throws.");
  } else if (name === "score") {
    g.state = "endScore";
    g.score = { you: 7, rival: 4 };
    g.overlayTitle = "YOU SCORE 2";
    g.overlayLine = "End 3 done. Hammer passes to RIVAL.";
    g.power = 0.62; g.spin = 0.35; g.sweepMeter = 0.4;
    setBanner("YOU SCORE 2  •  YOU 7 — 4 RIVAL",
      "Closest stones count. Click for the next end, fresh patches laid.");
  }
  updateClosest();
}

// ---- input: keyboard and mouse ----
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * VIEW.w / rect.width,
    y: (event.clientY - rect.top) * VIEW.h / rect.height,
  };
}

canvas.addEventListener("mousemove", (event) => {
  if (g.state !== "aim" || g.paused || g.helpOpen) return;
  const p = canvasPoint(event);
  g.aimAngle = Math.max(-0.30, Math.min(0.30,
    Math.atan2(p.y - SHEET.houseY, Math.max(60, p.x - SHEET.hackX))));
});
canvas.addEventListener("wheel", (event) => {
  event.preventDefault();
  if (g.state === "aim") g.power = Math.max(0.15, Math.min(1, g.power - Math.sign(event.deltaY) * 0.03));
}, { passive: false });
canvas.addEventListener("mousedown", () => {
  if (g.helpOpen) { g.helpOpen = false; return; }
  if (g.paused) { g.paused = false; return; }
  if (g.state === "title" || g.state === "matchEnd") { startMatch(); return; }
  if (g.state === "endScore") { g.end++; startEnd(); return; }
  if (g.state === "aim") { throwPlayerStone(); g.sweepHeld = true; return; }
  g.sweepHeld = true;
});
window.addEventListener("mouseup", () => { g.sweepHeld = false; });

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (key === " ") event.preventDefault();
  if (key === "h") { g.helpOpen = !g.helpOpen; return; }
  if (key === "p") { g.paused = !g.paused; return; }
  if (key === "m") { g.muted = !g.muted; setBanner(g.muted ? "Sound off" : "Sound on", g.subBanner); return; }
  if (key === "r") { startMatch(); return; }
  if (g.paused || g.helpOpen) return;
  if (g.state === "title" || g.state === "matchEnd") {
    if (key === " " || key === "enter") startMatch();
    return;
  }
  if (g.state === "endScore") {
    if (key === " " || key === "enter") { g.end++; startEnd(); }
    return;
  }
  if (g.state === "aim") {
    if (key === "arrowup" || key === "a") g.aimAngle = Math.max(-0.30, g.aimAngle - 0.012);
    if (key === "arrowdown" || key === "d") g.aimAngle = Math.min(0.30, g.aimAngle + 0.012);
    if (key === "w") g.power = Math.min(1, g.power + 0.02);
    if (key === "s") g.power = Math.max(0.15, g.power - 0.02);
    if (key === "q") g.spin = Math.max(-1, g.spin - 0.1);
    if (key === "e") g.spin = Math.min(1, g.spin + 0.1);
    if (key === "1" || key === "2" || key === "3") applyShotCall(Number(key) - 1, false);
    if (key === " " || key === "enter") { throwPlayerStone(); g.sweepHeld = true; }
  } else if (g.state === "sliding" && (key === " " || key === "s")) {
    g.sweepHeld = true;
  }
});
window.addEventListener("keyup", (event) => {
  const key = event.key.toLowerCase();
  if (key === " " || key === "s") g.sweepHeld = false;
});

// ---- main loop with FPS meter ----
let last = performance.now(), frames = 0, fpsClock = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  frames++; fpsClock += dt;
  if (fpsClock >= 0.5) { g.fps = Math.round(frames / fpsClock); frames = 0; fpsClock = 0; }
  update(dt);
  renderGame(ctx, g);
  requestAnimationFrame(frame);
}

const shot = params.get("shot");
if (shot) { stageScene(shot); g.frozen = true; }
else {
  // Title sits over a live sheet with both teams' stones already in the house.
  g.patches = layIcePatches(makeRng(11));
  placeStone("you", SHEET.houseX - 26, SHEET.houseY - 18, 0.6);
  placeStone("rival", SHEET.houseX + 44, SHEET.houseY + 30, -0.4);
  placeStone("you", 612, SHEET.houseY - 96, -0.8);
  const demo = placeStone("you", 470, SHEET.houseY + 22, 0.5);
  for (let i = 0; i < 46; i++) {
    demo.trail.push({ x: demo.x - 190 + i * 4.2, y: demo.y + 34 - i * 0.75 });
  }
  g.end = 1; g.hammer = "you";
  setBanner("Read the ice, sweep it straight, take the button",
    "Click to play. H help, P pause, R restart, M sound.");
  updateClosest();
}
requestAnimationFrame(frame);

// Hooks for the maker's own playtest harness (not used by the game itself).
window.__curling = {
  state: () => ({
    state: g.state, end: g.end, score: { ...g.score }, hammer: g.hammer,
    stones: g.stones.filter((s) => !s.out).length, fps: g.fps,
    paused: g.paused, helpOpen: g.helpOpen, banner: g.banner,
    power: g.power, spin: g.spin, sweeping: g.sweeping,
    left: { ...g.left }, throwIndex: g.throwIndex,
    stoneList: g.stones.map((s) => ({ team: s.team, x: Math.round(s.x), y: Math.round(s.y), out: s.out, moving: s.moving })),
  }),
  start: () => startMatch(),
  throwNow: () => throwPlayerStone(),
  setSweep: (held) => { g.sweepHeld = Boolean(held); },
  fastForward: (seconds) => {
    for (let t = 0; t < seconds * 60; t++) update(1 / 60);
    renderGame(ctx, g);
  },
};
