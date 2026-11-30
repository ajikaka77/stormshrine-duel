// ui.js: HUD, title, and character-select drawing for Stormshrine Duel.

import config from "./config.js";
import { easeOutCubic } from "./effects.js";

const WIDTH = config.scene.width;
const HEIGHT = config.scene.height;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawDiamond(ctx, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = color;
  ctx.fillRect(-size / 2, -size / 2, size, size);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
  ctx.lineWidth = 2;
  ctx.strokeRect(-size / 2, -size / 2, size, size);
  ctx.restore();
}

function playerName(fighter, fallback) {
  if (fighter && fighter.def && fighter.def.name) {
    return fighter.def.name;
  }
  if (fighter && fighter.name) {
    return fighter.name;
  }
  return fallback;
}

function playerColor(fighter, fallback) {
  if (fighter && fighter.def && fighter.def.colors) {
    return fighter.def.colors.body;
  }
  return fallback;
}

function drawHealthBar(ctx, fighter, x, y, w, h, side, match) {
  const maxHealth = config.fighters.startingHealth;
  const health = clamp(fighter ? fighter.health : maxHealth, 0, maxHealth);
  const chip = clamp(fighter && fighter.displayChip !== undefined ? fighter.displayChip : health, 0, maxHealth);
  const healthRatio = health / maxHealth;
  const chipRatio = chip / maxHealth;
  const skew = side === "left" ? 14 : -14;

  ctx.save();
  ctx.translate(x, y);
  ctx.transform(1, 0, skew / h, 1, 0, 0);
  ctx.fillStyle = "rgba(10, 16, 22, 0.72)";
  roundRect(ctx, 0, 0, w, h, 8);
  ctx.fill();

  const innerX = 4;
  const innerY = 4;
  const innerW = w - 8;
  const innerH = h - 8;
  ctx.fillStyle = "rgba(35, 42, 50, 0.9)";
  ctx.fillRect(innerX, innerY, innerW, innerH);

  ctx.fillStyle = "rgba(240, 245, 250, 0.82)";
  if (side === "left") {
    ctx.fillRect(innerX, innerY, innerW * chipRatio, innerH);
  } else {
    ctx.fillRect(innerX + innerW * (1 - chipRatio), innerY, innerW * chipRatio, innerH);
  }

  const grad = ctx.createLinearGradient(0, 0, 0, innerH);
  grad.addColorStop(0, side === "left" ? "#89e0d0" : "#7fc0e8");
  grad.addColorStop(1, side === "left" ? "#2d8f80" : "#2b6694");
  ctx.fillStyle = grad;
  if (side === "left") {
    ctx.fillRect(innerX, innerY, innerW * healthRatio, innerH);
  } else {
    ctx.fillRect(innerX + innerW * (1 - healthRatio), innerY, innerW * healthRatio, innerH);
  }

  ctx.strokeStyle = "rgba(195, 220, 230, 0.45)";
  ctx.lineWidth = 2;
  roundRect(ctx, 0, 0, w, h, 8);
  ctx.stroke();
  ctx.restore();

  const roundsWon = side === "left" ? (match.roundsP1 || 0) : (match.roundsP2 || 0);
  for (let i = 0; i < 2; i += 1) {
    const pipX = side === "left" ? x + 20 + i * 22 : x + w - 20 - i * 22;
    const pipY = y + h + 16;
    ctx.beginPath();
    ctx.arc(pipX, pipY, 6, 0, Math.PI * 2);
    ctx.fillStyle = i < roundsWon ? "#f3cf7a" : "rgba(80, 95, 110, 0.55)";
    ctx.fill();
    ctx.strokeStyle = "rgba(220, 230, 240, 0.4)";
    ctx.stroke();
  }
}

function drawTimer(ctx, timeLeft) {
  const x = WIDTH / 2;
  const y = 56;
  ctx.fillStyle = "rgba(10, 15, 20, 0.72)";
  ctx.beginPath();
  ctx.arc(x, y, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(170, 200, 215, 0.55)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y, 34, -Math.PI / 2, Math.PI * 1.5);
  ctx.stroke();
  ctx.strokeStyle = "rgba(124, 201, 224, 0.8)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  const ratio = clamp(timeLeft / config.round.timeSeconds, 0, 1);
  ctx.arc(x, y, 28, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
  ctx.stroke();
  ctx.fillStyle = "#ecf6fb";
  ctx.font = "700 28px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(Math.max(0, Math.ceil(timeLeft))), x, y + 1);
}

function drawMeter(ctx, fighter, x, y, w, h, side, t) {
  const ratio = clamp((fighter ? fighter.meter : 0) / config.fighters.meterMax, 0, 1);
  const full = ratio >= 0.999;
  const pulse = full ? 0.55 + Math.sin(t * 6) * 0.45 : 0;
  ctx.fillStyle = "rgba(10, 14, 20, 0.72)";
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();

  ctx.fillStyle = "rgba(50, 58, 68, 0.85)";
  ctx.fillRect(x + 4, y + 4, w - 8, h - 8);

  const fillW = (w - 8) * ratio;
  if (fillW > 0) {
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    if (full) {
      grad.addColorStop(0, "#ffe39b");
      grad.addColorStop(1, "#d79d2f");
    } else {
      grad.addColorStop(0, "#78d5d0");
      grad.addColorStop(1, "#4a90b5");
    }
    ctx.fillStyle = grad;
    if (side === "left") {
      ctx.fillRect(x + 4, y + 4, fillW, h - 8);
    } else {
      ctx.fillRect(x + w - 4 - fillW, y + 4, fillW, h - 8);
    }
  }

  if (full) {
    ctx.shadowColor = "rgba(255, 210, 110, 0.9)";
    ctx.shadowBlur = 16 + pulse * 12;
    ctx.strokeStyle = `rgba(255, 225, 150, ${0.7 + pulse * 0.3})`;
  } else {
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(170, 200, 220, 0.35)";
  }
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 8);
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.fillStyle = full ? "#ffe8ad" : "#9cb2c4";
  ctx.font = "700 12px system-ui, sans-serif";
  ctx.textAlign = side === "left" ? "left" : "right";
  ctx.textBaseline = "middle";
  ctx.fillText("SUPER", side === "left" ? x + 10 : x + w - 10, y + h / 2);
}

export function drawHud(ctx, match) {
  const t = match.time || 0;
  const p1 = match.p1 || match.players && match.players[0] || null;
  const p2 = match.p2 || match.players && match.players[1] || null;
  const timeLeft = match.roundTimeLeft !== undefined ? match.roundTimeLeft : config.round.timeSeconds;

  ctx.save();
  drawHealthBar(ctx, p1, 74, 34, 450, 34, "left", match);
  drawHealthBar(ctx, p2, WIDTH - 524, 34, 450, 34, "right", match);

  const p1Name = playerName(p1, "PLAYER 1");
  const p2Name = playerName(p2, "PLAYER 2");
  drawDiamond(ctx, 52, 50, 20, playerColor(p1, "#8fe3d6"));
  drawDiamond(ctx, WIDTH - 52, 50, 20, playerColor(p2, "#3f78b8"));

  ctx.fillStyle = "#edf5fa";
  ctx.font = "700 18px system-ui, sans-serif";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(p1Name.toUpperCase(), 90, 24);
  ctx.textAlign = "right";
  ctx.fillText(p2Name.toUpperCase(), WIDTH - 90, 24);

  drawTimer(ctx, timeLeft);
  drawMeter(ctx, p1, 54, HEIGHT - 52, 360, 24, "left", t);
  drawMeter(ctx, p2, WIDTH - 414, HEIGHT - 52, 360, 24, "right", t);
  ctx.restore();
}

export function drawTitle(ctx, t) {
  ctx.save();
  ctx.fillStyle = "rgba(5, 10, 14, 0.18)";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const pulse = 0.45 + Math.sin(t * 2.2) * 0.35;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillStyle = "#eef8ff";
  ctx.font = "700 84px system-ui, sans-serif";
  ctx.fillText("STORMSHRINE  DUEL", WIDTH / 2, HEIGHT * 0.36);

  ctx.strokeStyle = "rgba(160, 225, 255, 0.95)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(WIDTH / 2 - 10, HEIGHT * 0.36 - 54);
  ctx.lineTo(WIDTH / 2 + 10, HEIGHT * 0.36 - 16);
  ctx.lineTo(WIDTH / 2 - 4, HEIGHT * 0.36 - 8);
  ctx.lineTo(WIDTH / 2 + 16, HEIGHT * 0.36 + 46);
  ctx.stroke();

  ctx.fillStyle = "#9db8c7";
  ctx.font = "500 24px system-ui, sans-serif";
  ctx.fillText("A cold monsoon duel at the cliff shrine", WIDTH / 2, HEIGHT * 0.45);

  ctx.fillStyle = `rgba(220, 236, 245, ${0.35 + pulse})`;
  ctx.font = "600 22px system-ui, sans-serif";
  ctx.fillText("Press Enter to begin", WIDTH / 2, HEIGHT * 0.58);

  ctx.fillStyle = "rgba(160, 185, 200, 0.72)";
  ctx.font = "400 16px system-ui, sans-serif";
  ctx.fillText("P1: WASD + J K L I    P2: Arrows + Numpad 1 2 3 0", WIDTH / 2, HEIGHT * 0.68);
  ctx.restore();
}

function drawSelectCard(ctx, fighter, x, y, w, h, selectedP1, selectedP2, confirmedP1, confirmedP2) {
  if (!fighter) {
    return;
  }
  const color = (fighter.colors && fighter.colors.body) || "#88a";
  ctx.save();
  ctx.fillStyle = "rgba(12, 20, 28, 0.72)";
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();

  if (selectedP1) {
    ctx.strokeStyle = "#87e4d4";
    ctx.lineWidth = 4;
    roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 16);
    ctx.stroke();
  }
  if (selectedP2) {
    ctx.strokeStyle = "#7bc0ff";
    ctx.lineWidth = 4;
    roundRect(ctx, x + 4, y + 4, w - 8, h - 8, 12);
    ctx.stroke();
  }

  drawDiamond(ctx, x + w / 2, y + 72, 52, color);
  ctx.fillStyle = "#edf6fb";
  ctx.font = "700 28px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(fighter.name, x + w / 2, y + 148);
  ctx.fillStyle = "#9bb2bf";
  ctx.font = "400 14px system-ui, sans-serif";
  wrapText(ctx, fighter.tagline, x + w / 2, y + 184, w - 30, 20);

  const statusY = y + h - 28;
  ctx.font = "700 14px system-ui, sans-serif";
  if (confirmedP1 && selectedP1) {
    ctx.fillStyle = "#87e4d4";
    ctx.fillText("P1 READY", x + w * 0.32, statusY);
  }
  if (confirmedP2 && selectedP2) {
    ctx.fillStyle = "#7bc0ff";
    ctx.fillText("P2 READY", x + w * 0.68, statusY);
  }
  ctx.restore();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = String(text).split(" ");
  let line = "";
  let offsetY = y;
  for (let i = 0; i < words.length; i += 1) {
    const test = line ? line + " " + words[i] : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, offsetY);
      line = words[i];
      offsetY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, offsetY);
  }
}

export function drawSelect(ctx, options, t) {
  const roster = options.roster || options.fighters || [];
  const p1Index = options.p1Index !== undefined ? options.p1Index : 0;
  const p2Index = options.p2Index !== undefined ? options.p2Index : 1;
  const p1Confirmed = !!options.p1Confirmed;
  const p2Confirmed = !!options.p2Confirmed;

  ctx.save();
  ctx.fillStyle = "rgba(4, 10, 14, 0.24)";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#eef8ff";
  ctx.font = "700 52px system-ui, sans-serif";
  ctx.fillText("CHOOSE YOUR FIGHTER", WIDTH / 2, 78);

  ctx.fillStyle = "#96b0bf";
  ctx.font = "400 18px system-ui, sans-serif";
  ctx.fillText("P1: WASD move, J confirm    P2: Arrows move, Numpad 1 confirm", WIDTH / 2, 118);

  const cardW = 250;
  const cardH = 320;
  const gap = 28;
  const totalW = roster.length * cardW + (roster.length - 1) * gap;
  const startX = (WIDTH - totalW) / 2;
  const y = 170;

  for (let i = 0; i < roster.length; i += 1) {
    const fighter = roster[i];
    drawSelectCard(
      ctx,
      fighter,
      startX + i * (cardW + gap),
      y,
      cardW,
      cardH,
      i === p1Index,
      i === p2Index,
      p1Confirmed,
      p2Confirmed
    );
  }

  if (p1Confirmed && p2Confirmed) {
    const alpha = 0.75 + Math.sin(t * 6) * 0.15;
    ctx.fillStyle = `rgba(7, 14, 20, ${0.35 + alpha * 0.1})`;
    ctx.fillRect(0, HEIGHT * 0.72, WIDTH, 90);
    ctx.fillStyle = `rgba(255, 236, 185, ${alpha})`;
    ctx.font = "700 64px system-ui, sans-serif";
    ctx.fillText("VS", WIDTH / 2, HEIGHT * 0.785);
    ctx.fillStyle = `rgba(190, 245, 255, ${0.7 + Math.sin(t * 10) * 0.3})`;
    ctx.font = "700 28px system-ui, sans-serif";
    ctx.fillText("BOTH READY", WIDTH / 2, HEIGHT * 0.72 - 24);
  }

  ctx.restore();
}
