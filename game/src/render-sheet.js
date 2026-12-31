// Rendering for Read the Ice Curling: top-down sheet, house, stones of both
// teams, brush trail, and the big END / HAMMER / SCORE + POWER / SPIN / SWEEP
// readouts that must be readable at a glance in every screenshot.
import { SHEET, previewThrow } from "./ice-physics.js";

export const VIEW = { w: 1280, h: 720 };
const INK = "#0b1e3a";
const TEAM = {
  you: { body: "#d7263d", dark: "#8f1224", name: "YOU", light: "#ff8fa0" },
  rival: { body: "#f2b705", dark: "#9a7400", name: "RIVAL", light: "#ffe27a" },
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function pill(ctx, x, y, w, h, text, fill, fg, size) {
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = fill; ctx.fill();
  ctx.fillStyle = fg;
  ctx.font = "800 " + size + "px system-ui, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(text, x + w / 2, y + h / 2 + 1);
}

export function drawHeader(ctx, g) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, "#0a1830"); grad.addColorStop(1, "#123a6b");
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 34px system-ui, sans-serif";
  ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.fillText("READ THE ICE", 36, 42);
  ctx.font = "700 17px system-ui, sans-serif";
  ctx.fillStyle = "#9fd8ff";
  ctx.fillText("sweep-straight curling", 36, 70);
  const hammer = g.hammer === "you" ? "HAMMER: YOU" : "HAMMER: RIVAL";
  pill(ctx, 430, 16, 150, 52, "END " + g.end + " / " + g.endsTotal, "#ffffff", INK, 26);
  pill(ctx, 594, 16, 232, 52, hammer, g.hammer === "you" ? "#d7263d" : "#f2b705",
    g.hammer === "you" ? "#ffffff" : INK, 25);
  pill(ctx, 840, 16, 404, 52,
    "SCORE  YOU " + g.score.you + " — " + g.score.rival + " RIVAL", "#ffd23f", INK, 27);
}

export function drawSheet(ctx, g) {
  const s = SHEET;
  // Ice sheet, seen from above.
  const ice = ctx.createLinearGradient(s.left, s.top, s.right, s.bottom);
  ice.addColorStop(0, "#eaf6ff"); ice.addColorStop(0.55, "#cfe9fb"); ice.addColorStop(1, "#e8f7ff");
  roundRect(ctx, s.left, s.top, s.right - s.left, s.bottom - s.top, 26);
  ctx.fillStyle = ice; ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = "#7fb6dd"; ctx.stroke();
  ctx.save();
  roundRect(ctx, s.left, s.top, s.right - s.left, s.bottom - s.top, 26);
  ctx.clip();
  // Pebbled ice speckle (deterministic pattern, no randomness per frame).
  ctx.fillStyle = "rgba(90,150,200,0.20)";
  for (let i = 0; i < 340; i++) {
    const x = s.left + ((i * 173) % (s.right - s.left));
    const y = s.top + ((i * 271) % (s.bottom - s.top));
    ctx.fillRect(x, y, 3, 2);
  }
  drawPatches(ctx, g);
  // Centre line, hog line, back line, hack.
  ctx.strokeStyle = "rgba(20,70,140,0.35)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(s.left, s.houseY); ctx.lineTo(s.right, s.houseY); ctx.stroke();
  ctx.strokeStyle = "#d7263d"; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(s.hogX, s.top + 8); ctx.lineTo(s.hogX, s.bottom - 8); ctx.stroke();
  ctx.fillStyle = "#d7263d"; ctx.font = "800 15px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillText("HOG LINE", s.hogX, s.top + 26);
  ctx.strokeStyle = "rgba(20,70,140,0.55)"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(s.backX, s.top + 8); ctx.lineTo(s.backX, s.bottom - 8); ctx.stroke();
  ctx.fillStyle = "#14468c"; ctx.fillText("BACK", s.backX - 4, s.top + 26);
  ctx.fillStyle = "#33506e";
  roundRect(ctx, s.hackX - 26, s.houseY - 8, 34, 16, 6); ctx.fill();
  ctx.fillStyle = "#33506e"; ctx.font = "800 14px system-ui, sans-serif";
  ctx.fillText("HACK", s.hackX - 8, s.houseY + 34);
  drawHouse(ctx);
  drawPatchLabels(ctx, g);
  ctx.restore();
}

function drawPatches(ctx, g) {
  for (const p of g.patches) {
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
    if (p.kind === "fast") {
      ctx.fillStyle = "rgba(120,220,255,0.55)"; ctx.fill();
      ctx.strokeStyle = "rgba(0,140,200,0.85)"; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(p.x - p.rx * 0.55, p.y + p.ry * 0.25);
      ctx.quadraticCurveTo(p.x, p.y - p.ry * 0.55, p.x + p.rx * 0.55, p.y - p.ry * 0.1);
      ctx.stroke();
    } else {
      ctx.fillStyle = "rgba(235,240,245,0.92)"; ctx.fill();
      ctx.strokeStyle = "rgba(110,130,150,0.9)"; ctx.setLineDash([7, 6]); ctx.lineWidth = 3; ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(90,110,135,0.75)";
      for (let i = 0; i < 26; i++) {
        const a = i * 2.39996, r = 0.25 + ((i * 37) % 60) / 100;
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(a) * p.rx * r, p.y + Math.sin(a) * p.ry * r, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawPatchLabels(ctx, g) {
  ctx.font = "900 16px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  for (const p of g.patches) {
    ctx.lineWidth = 4; ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.strokeText(p.label, p.x, p.y);
    ctx.fillStyle = p.kind === "fast" ? "#00679e" : "#42566b";
    ctx.fillText(p.label, p.x, p.y);
  }
}

function drawHouse(ctx) {
  const s = SHEET;
  const rings = [
    [s.houseR, "#1d4e9e"], [s.houseR * 0.74, "#ffffff"],
    [s.houseR * 0.48, "#d7263d"], [s.houseR * 0.24, "#ffffff"],
  ];
  for (const [r, fill] of rings) {
    ctx.beginPath(); ctx.arc(s.houseX, s.houseY, r, 0, Math.PI * 2);
    ctx.fillStyle = fill; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = "rgba(11,30,58,0.35)"; ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(s.houseX, s.houseY, 9, 0, Math.PI * 2);
  ctx.fillStyle = "#0b1e3a"; ctx.fill();
}

export function drawStone(ctx, stone, highlight) {
  const t = TEAM[stone.team], r = SHEET.stoneR;
  ctx.beginPath(); ctx.ellipse(stone.x + 4, stone.y + 6, r, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(20,50,90,0.30)"; ctx.fill();
  const body = ctx.createRadialGradient(stone.x - 6, stone.y - 7, 3, stone.x, stone.y, r + 2);
  body.addColorStop(0, "#ffffff"); body.addColorStop(0.35, "#c9d6e2"); body.addColorStop(1, "#72879c");
  ctx.beginPath(); ctx.arc(stone.x, stone.y, r, 0, Math.PI * 2);
  ctx.fillStyle = body; ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = "#41576e"; ctx.stroke();
  ctx.beginPath(); ctx.arc(stone.x, stone.y, r * 0.72, 0, Math.PI * 2);
  ctx.fillStyle = t.body; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = t.dark; ctx.stroke();
  // Handle, rotated by spin so curl direction reads on the stone itself.
  ctx.save();
  ctx.translate(stone.x, stone.y); ctx.rotate(stone.angle);
  roundRect(ctx, -r * 0.62, -4.5, r * 1.24, 9, 4.5);
  ctx.fillStyle = "#ffffff"; ctx.fill();
  ctx.strokeStyle = t.dark; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(r * 0.45, 0, 4, 0, Math.PI * 2);
  ctx.fillStyle = t.dark; ctx.fill();
  ctx.restore();
  if (highlight) {
    ctx.beginPath(); ctx.arc(stone.x, stone.y, r + 7, 0, Math.PI * 2);
    ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = 4; ctx.setLineDash([8, 6]); ctx.stroke(); ctx.setLineDash([]);
  }
}

// The glossy melted lane the brushes leave behind a swept stone.
export function drawBrushTrail(ctx, stone) {
  if (stone.trail.length < 2) return;
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (const [width, style] of [[30, "rgba(140,225,255,0.40)"], [17, "rgba(210,245,255,0.75)"], [6, "rgba(255,255,255,0.95)"]]) {
    ctx.beginPath();
    ctx.moveTo(stone.trail[0].x, stone.trail[0].y);
    for (const p of stone.trail) ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = style; ctx.lineWidth = width; ctx.stroke();
  }
}

function drawSweeper(ctx, x, y, team, phase, flip) {
  const t = TEAM[team];
  const bob = Math.sin(phase * 14) * 3;
  ctx.save(); ctx.translate(x, y + bob); ctx.scale(flip, 1);
  // Legs and torso.
  ctx.strokeStyle = "#22364f"; ctx.lineWidth = 7; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(-9, 30); ctx.moveTo(0, 12); ctx.lineTo(10, 29); ctx.stroke();
  roundRect(ctx, -11, -14, 22, 30, 9); ctx.fillStyle = t.body; ctx.fill();
  ctx.strokeStyle = t.dark; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -24, 10, 0, Math.PI * 2);
  ctx.fillStyle = "#f4c99b"; ctx.fill(); ctx.strokeStyle = "#8a5a33"; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -27, 10.5, Math.PI, Math.PI * 2);
  ctx.fillStyle = t.dark; ctx.fill();
  // Brush sweeping the ice ahead of the stone.
  const sweepX = 30 + Math.sin(phase * 16) * 9;
  ctx.strokeStyle = "#7a4a21"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(6, -2); ctx.lineTo(sweepX, 30); ctx.stroke();
  roundRect(ctx, sweepX - 15, 28, 30, 9, 4);
  ctx.fillStyle = "#ffd23f"; ctx.fill(); ctx.strokeStyle = "#9a7400"; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}

export function drawSweepers(ctx, g) {
  const s = g.activeStone;
  if (!s || !s.moving || !g.sweeping) return;
  drawSweeper(ctx, s.x + 44, s.y - 46, s.team, g.time, 1);
  drawSweeper(ctx, s.x + 44, s.y + 46, s.team, g.time + 0.35, 1);
}

export function drawAimPreview(ctx, g) {
  if (g.state !== "aim") return;
  const preview = previewThrow(g.patches, g.aimAngle, g.power, g.spin);
  ctx.fillStyle = "rgba(11,30,58,0.85)";
  preview.path.forEach((p, i) => {
    if (i % 2) return;
    ctx.beginPath(); ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2); ctx.fill();
  });
  const rest = preview.rest;
  ctx.beginPath(); ctx.arc(rest.x, rest.y, SHEET.stoneR + 4, 0, Math.PI * 2);
  ctx.strokeStyle = preview.out ? "#d7263d" : "#0b7a3e"; ctx.lineWidth = 4;
  ctx.setLineDash([7, 6]); ctx.stroke(); ctx.setLineDash([]);
  ctx.font = "900 17px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.lineWidth = 5; ctx.strokeStyle = "rgba(255,255,255,0.9)";
  const label = preview.out ? "THROUGH THE HOUSE!" : "RESTS HERE";
  ctx.strokeText(label, rest.x, rest.y - 34);
  ctx.fillStyle = preview.out ? "#b30f27" : "#0b5c2e";
  ctx.fillText(label, rest.x, rest.y - 34);
  // Stone waiting in the hack.
  drawStone(ctx, { team: "you", x: SHEET.hackX, y: SHEET.houseY, angle: g.spin * 0.8 }, true);
}

function meter(ctx, x, y, w, label, frac, text, color, zones) {
  ctx.fillStyle = "#ffffff"; ctx.font = "900 21px system-ui, sans-serif";
  ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.fillText(label, x, y);
  ctx.textAlign = "right"; ctx.fillStyle = "#ffd23f";
  ctx.fillText(text, x + w, y);
  roundRect(ctx, x, y + 16, w, 26, 13);
  ctx.fillStyle = "rgba(255,255,255,0.16)"; ctx.fill();
  if (zones) {
    for (const [from, to, fill] of zones) {
      ctx.fillStyle = fill;
      ctx.fillRect(x + from * w, y + 16, (to - from) * w, 26);
    }
  }
  const filled = Math.max(0, Math.min(1, frac));
  if (filled > 0.01) {
    roundRect(ctx, x, y + 16, Math.max(26, filled * w), 26, 13);
    ctx.fillStyle = color; ctx.fill();
  }
  ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 2;
  roundRect(ctx, x, y + 16, w, 26, 13); ctx.stroke();
}

export function drawPanel(ctx, g) {
  const x = 948, w = 296;
  roundRect(ctx, x - 8, 92, w + 16, 474, 22);
  ctx.fillStyle = "rgba(6,20,42,0.82)"; ctx.fill();
  ctx.strokeStyle = "rgba(159,216,255,0.5)"; ctx.lineWidth = 2; ctx.stroke();
  // Stones remaining this end, both teams.
  ctx.fillStyle = "#ffffff"; ctx.font = "900 19px system-ui, sans-serif";
  ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.fillText("STONES LEFT", x, 122);
  for (const [team, yy] of [["you", 150], ["rival", 184]]) {
    ctx.fillStyle = TEAM[team].body; ctx.font = "900 18px system-ui, sans-serif";
    ctx.fillText(TEAM[team].name, x, yy);
    for (let i = 0; i < g.stonesPerTeam; i++) {
      ctx.beginPath(); ctx.arc(x + 86 + i * 34, yy, 13, 0, Math.PI * 2);
      ctx.fillStyle = i < g.left[team] ? TEAM[team].body : "rgba(255,255,255,0.14)";
      ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,0.6)"; ctx.lineWidth = 2; ctx.stroke();
    }
  }
  // The three big meters: never decluttered away.
  meter(ctx, x, 228, w, "POWER", g.power, Math.round(g.power * 100) + "%", "#ff5964",
    [[0.42, 0.55, "rgba(255,210,63,0.35)"], [0.55, 0.72, "rgba(60,220,130,0.35)"], [0.86, 1, "rgba(215,38,61,0.45)"]]);
  const spinFrac = (g.spin + 1) / 2;
  meter(ctx, x, 308, w, "SPIN-CURL", spinFrac,
    g.spin === 0 ? "STRAIGHT" : (g.spin > 0 ? "CURL DOWN " : "CURL UP ") + Math.abs(Math.round(g.spin * 100)),
    "#4cc9f0", [[0.485, 0.515, "rgba(255,255,255,0.8)"]]);
  meter(ctx, x, 388, w, "SWEEP", g.sweepMeter, g.sweeping ? "SWEEPING!" : Math.round(g.sweepMeter * 100) + "%",
    "#ffd23f", null);
  // Shot call.
  ctx.fillStyle = "#ffffff"; ctx.font = "900 19px system-ui, sans-serif"; ctx.textAlign = "left";
  ctx.fillText("SHOT CALL  [1] [2] [3]", x, 472);
  const calls = ["1 DRAW", "2 GUARD", "3 TAKEOUT"];
  calls.forEach((label, i) => {
    const bx = x + i * 100;
    roundRect(ctx, bx, 490, 94, 38, 12);
    ctx.fillStyle = g.shotCall === i ? "#ffd23f" : "rgba(255,255,255,0.14)"; ctx.fill();
    ctx.fillStyle = g.shotCall === i ? INK : "#ffffff";
    ctx.font = "900 16px system-ui, sans-serif"; ctx.textAlign = "center";
    ctx.fillText(label, bx + 47, 510);
  });
  ctx.fillStyle = "#9fd8ff"; ctx.font = "700 15.5px system-ui, sans-serif"; ctx.textAlign = "left";
  const help = g.state === "aim"
    ? ["Mouse / arrows: aim line", "Wheel or W/S: power, Q/E: spin", "Click / Space: throw the stone"]
    : g.state === "sliding"
      ? ["HOLD Space / mouse / S: SWEEP", "Sweeping = farther + straighter", "Watch the brush trail melt the ice"]
      : ["H help   P pause   R restart", "M sound on/off", "Read the ice patches first!"];
  ctx.fillStyle = "#9fd8ff"; ctx.font = "700 15px system-ui, sans-serif"; ctx.textAlign = "left";
  ctx.fillText(help[0], x, 548);
}

export function drawBanner(ctx, g) {
  roundRect(ctx, 36, 580, 1208, 56, 18);
  ctx.fillStyle = "rgba(6,20,42,0.88)"; ctx.fill();
  ctx.strokeStyle = "rgba(255,210,63,0.65)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = "#ffffff"; ctx.font = "800 24px system-ui, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(g.banner, 640, 609);
  ctx.fillStyle = "#9fd8ff"; ctx.font = "700 16px system-ui, sans-serif";
  ctx.fillText(g.subBanner, 640, 662);
}

export function drawOverlay(ctx, g) {
  if (g.state === "title") {
    ctx.fillStyle = "rgba(6,20,42,0.55)"; ctx.fillRect(36, 92, 892, 474);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff"; ctx.font = "900 64px system-ui, sans-serif";
    ctx.fillText("READ THE ICE", 482, 220);
    ctx.fillStyle = "#ffd23f"; ctx.font = "800 27px system-ui, sans-serif";
    ctx.fillText("Fast frost carries. Slow pebble grabs. Sweeping straightens.", 482, 272);
    ctx.fillStyle = "#ffffff"; ctx.font = "700 23px system-ui, sans-serif";
    ctx.fillText("4 ends, 6 stones a side. Closest to the button scores.", 482, 322);
    ctx.fillText("Aim with the mouse, set POWER and SPIN-CURL, throw, then SWEEP.", 482, 356);
    pill(ctx, 332, 402, 300, 62, "CLICK TO PLAY", "#d7263d", "#ffffff", 30);
  }
  if (g.state === "endScore" || g.state === "matchEnd") {
    roundRect(ctx, 222, 196, 520, 268, 26);
    ctx.fillStyle = "rgba(6,20,42,0.92)"; ctx.fill();
    ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = 4; ctx.stroke();
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffd23f"; ctx.font = "900 42px system-ui, sans-serif";
    ctx.fillText(g.overlayTitle, 482, 248);
    ctx.fillStyle = "#ffffff"; ctx.font = "800 30px system-ui, sans-serif";
    ctx.fillText("YOU " + g.score.you + " — " + g.score.rival + " RIVAL", 482, 306);
    ctx.font = "700 22px system-ui, sans-serif"; ctx.fillStyle = "#9fd8ff";
    ctx.fillText(g.overlayLine, 482, 352);
    pill(ctx, 342, 388, 280, 54, g.state === "matchEnd" ? "CLICK: NEW MATCH" : "CLICK: NEXT END",
      "#d7263d", "#ffffff", 24);
  }
  if (g.paused) {
    ctx.fillStyle = "rgba(6,20,42,0.72)"; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.fillStyle = "#ffffff"; ctx.font = "900 58px system-ui, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("PAUSED", 640, 330);
    ctx.font = "700 24px system-ui, sans-serif"; ctx.fillStyle = "#9fd8ff";
    ctx.fillText("Press P or click to keep curling", 640, 386);
  }
  if (g.helpOpen) {
    roundRect(ctx, 240, 120, 800, 470, 26);
    ctx.fillStyle = "rgba(6,20,42,0.96)"; ctx.fill();
    ctx.strokeStyle = "#4cc9f0"; ctx.lineWidth = 3; ctx.stroke();
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffd23f"; ctx.font = "900 36px system-ui, sans-serif";
    ctx.fillText("HOW TO CURL HERE", 290, 168);
    ctx.fillStyle = "#ffffff"; ctx.font = "700 22px system-ui, sans-serif";
    const lines = [
      "Aim: mouse or arrow keys. The dotted ghost bends over the ice patches.",
      "POWER: mouse wheel or W/S.  SPIN-CURL: Q/E.  Shot call: 1 Draw, 2 Guard, 3 Takeout.",
      "Throw: click or Space. Then HOLD Space, mouse or S to sweep.",
      "Sweeping melts a glossy brush trail: the stone runs farther and straighter.",
      "FAST FROST patches are slick, SLOW PEBBLE patches grab. Read them first.",
      "Stones that stop before the hog line, or run through the house, are removed.",
      "Only the closest team scores each end. Hammer throws last. Blank end keeps hammer.",
      "P pause, H help, M sound, R restart. 4 ends, extra end if tied.",
    ];
    lines.forEach((line, i) => ctx.fillText(line, 290, 222 + i * 42));
    ctx.fillStyle = "#9fd8ff"; ctx.font = "800 21px system-ui, sans-serif";
    ctx.fillText("Press H or click to close", 290, 560);
  }
}

export function renderGame(ctx, g) {
  drawHeader(ctx, g);
  drawSheet(ctx, g);
  for (const stone of g.stones) if (!stone.out) drawBrushTrail(ctx, stone);
  drawAimPreview(ctx, g);
  const closest = g.closestTeam;
  for (const stone of g.stones) {
    if (!stone.out) drawStone(ctx, stone, closest && stone === closest);
  }
  drawSweepers(ctx, g);
  drawPanel(ctx, g);
  drawBanner(ctx, g);
  drawOverlay(ctx, g);
}
