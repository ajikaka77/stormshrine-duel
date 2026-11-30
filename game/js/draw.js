// draw.js: renders fighter poses, limbs, trails, and ground shadows.

import config from "./config.js";

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function strokeLimb(ctx, x1, y1, x2, y2, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawShadow(ctx, fighter) {
  const height = config.scene.groundY - fighter.y;
  const scale = clamp(1 - height / 500, 0.35, 1);
  const alpha = 0.18 * scale;
  ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(fighter.x, config.scene.groundY + 8, 44 * scale, 12 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
}

function poseFor(fighter, t) {
  const state = fighter.state;
  const phase = fighter.movePhase;
  const breathing = Math.sin(t * 3.2 + fighter.playerNumber) * 2;
  const pose = {
    bob: breathing,
    lean: 0,
    crouch: 0,
    armFront: -0.5,
    armBack: 0.7,
    legFront: 0.35,
    legBack: -0.25,
    torsoTilt: 0,
    headTilt: 0,
    lunge: 0
  };

  if (state === "walk") {
    const stride = Math.sin(t * 10 + fighter.playerNumber);
    pose.bob = Math.sin(t * 10) * 3;
    pose.lean = 0.12;
    pose.armFront = -0.7 + stride * 0.45;
    pose.armBack = 0.9 - stride * 0.45;
    pose.legFront = 0.55 * stride;
    pose.legBack = -0.55 * stride;
  } else if (state === "jump") {
    pose.bob = -6;
    pose.crouch = 0.1;
    pose.armFront = -1.1;
    pose.armBack = -0.4;
    pose.legFront = 0.8;
    pose.legBack = -0.2;
  } else if (state === "crouch") {
    pose.bob = 12;
    pose.crouch = 0.38;
    pose.armFront = -0.2;
    pose.armBack = 0.35;
    pose.legFront = 0.9;
    pose.legBack = -0.8;
  } else if (state === "block") {
    pose.bob = 4;
    pose.armFront = -1.45;
    pose.armBack = -1.1;
    pose.legFront = 0.2;
    pose.legBack = -0.15;
    pose.lean = -0.04;
  } else if (state === "blockstun") {
    pose.bob = 6;
    pose.lean = -0.1;
    pose.armFront = -1.2;
    pose.armBack = -0.9;
  } else if (state === "hitstun") {
    pose.bob = 3;
    pose.lean = -0.2;
    pose.headTilt = -0.18;
    pose.armFront = -0.1;
    pose.armBack = 0.8;
  } else if (state === "knockdown" || state === "ko") {
    pose.bob = 38;
    pose.crouch = 0.5;
    pose.lean = -0.7;
    pose.armFront = 0.5;
    pose.armBack = 1.0;
    pose.legFront = 0.3;
    pose.legBack = -0.1;
  } else if (state === "attack" || state === "throw") {
    const move = fighter.currentMove;
    const phaseBoost = phase === "active" ? 1 : phase === "recovery" ? 0.35 : 0.12;
    pose.lean = 0.16 + phaseBoost * 0.12;
    pose.lunge = (move === "heavy" ? 14 : 10) * phaseBoost;
    pose.armFront = -1.4 - phaseBoost * 0.7;
    pose.armBack = 0.35;
    pose.legFront = 0.45 + phaseBoost * 0.15;
    pose.legBack = -0.4;
    if (move === "special") {
      pose.armFront = -1.8;
      pose.lean = 0.22;
      pose.lunge = 16 * phaseBoost;
    }
    if (move === "throw") {
      pose.armFront = -1.0 - phaseBoost * 0.3;
      pose.armBack = -0.6;
      pose.lunge = 8 * phaseBoost;
    }
  }

  return pose;
}

function drawMotionTrail(ctx, fighter) {
  const trail = fighter.trail || [];
  if (trail.length < 2) {
    return;
  }
  const color = fighter.def.colors.trim;
  for (let i = 0; i < trail.length; i += 1) {
    const p = trail[i];
    const alpha = (i / trail.length) * 0.12;
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 72, 16, 34, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawAttackArc(ctx, fighter, bodyX, bodyY) {
  const move = fighter.currentMove;
  if ((move !== "heavy" && move !== "special") || fighter.movePhase !== "active") {
    return;
  }
  const reach = (fighter.currentMoveData && fighter.currentMoveData.hitbox && fighter.currentMoveData.hitbox.reach) || 120;
  ctx.strokeStyle = fighter.def.colors.accent;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(bodyX, bodyY - 20, reach * 0.55, -0.8 * fighter.facing + (fighter.facing < 0 ? Math.PI : 0), 0.8 * fighter.facing + (fighter.facing < 0 ? Math.PI : 0));
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawRibbon(ctx, fighter, anchorX, anchorY, t) {
  const color = fighter.def.colors.accent;
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i <= 10; i += 1) {
    const p = i / 10;
    const x = anchorX - fighter.facing * p * 54;
    const wave = Math.sin(t * 6 + fighter.playerNumber + p * 4) * (4 + p * 7);
    const y = anchorY + p * 26 + wave;
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.stroke();
}

export function drawFighter(ctx, f, t) {
  if (!f || !f.def || !f.def.body || !f.def.colors) {
    return;
  }
  const def = f.def;
  const body = def.body;
  const colors = def.colors;
  const pose = poseFor(f, t);
  const dir = f.facing === -1 ? -1 : 1;
  const lying = f.state === "knockdown" || f.state === "ko";

  drawShadow(ctx, f);
  drawMotionTrail(ctx, f);

  ctx.save();
  ctx.translate(f.x, f.y);
  if (lying) {
    ctx.translate(0, -20);
    ctx.rotate(-Math.PI / 2 * dir * 0.95);
    ctx.translate(0, 20);
  }

  const crouchOffset = body.legLength * pose.crouch;
  const torsoH = body.torsoRadius * 2;
  const hipY = -body.legLength + crouchOffset;
  const shoulderY = hipY - torsoH + pose.bob;
  const headY = shoulderY - body.headRadius - 4;
  const centerX = pose.lunge * dir;

  ctx.strokeStyle = def.colors.body;
  ctx.fillStyle = def.colors.body;
  ctx.lineCap = "round";

  // Legs
  const legW = body.limbWidth || 9;
  const hipSpread = body.hipWidth * 0.25;
  const legFrontX = centerX + hipSpread * dir;
  const legBackX = centerX - hipSpread * dir * 0.2;
  const legBaseY = hipY;
  const footY = -2;
  const kneeFrontX = legFrontX + Math.sin(pose.legFront) * body.legLength * 0.45 * dir;
  const kneeFrontY = lerp(legBaseY, footY, 0.52);
  const kneeBackX = legBackX + Math.sin(pose.legBack) * body.legLength * 0.45 * dir;
  const kneeBackY = lerp(legBaseY, footY, 0.52);
  strokeLimb(ctx, legBackX, legBaseY, kneeBackX, kneeBackY, legW, def.colors.trim);
  strokeLimb(ctx, kneeBackX, kneeBackY, legBackX + Math.sin(pose.legBack) * body.legLength * 0.5 * dir, footY, legW * 0.9, def.colors.trim);
  strokeLimb(ctx, legFrontX, legBaseY, kneeFrontX, kneeFrontY, legW, def.colors.body);
  strokeLimb(ctx, kneeFrontX, kneeFrontY, legFrontX + Math.sin(pose.legFront) * body.legLength * 0.55 * dir, footY, legW * 0.9, def.colors.body);

  // Torso
  ctx.save();
  ctx.translate(centerX, shoulderY + torsoH / 2);
  ctx.rotate(pose.torsoTilt + pose.lean * 0.3);
  ctx.fillStyle = def.colors.body;
  roundRectLocal(ctx, -body.torsoRadius, -torsoH / 2, body.torsoRadius * 2, torsoH, 12);
  ctx.fill();
  ctx.strokeStyle = def.colors.trim;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();

  // Arms
  const armW = (body.limbWidth || 9) * 0.85;
  const shoulderX = centerX + body.shoulderWidth * 0.2 * dir;
  const shoulderBackX = centerX - body.shoulderWidth * 0.15 * dir;
  const shoulderArmY = shoulderY + 10;
  const armLen = body.armLength;
  const frontElbowX = shoulderX + Math.cos(pose.armFront) * armLen * 0.5 * dir;
  const frontElbowY = shoulderArmY + Math.sin(pose.armFront) * armLen * 0.5;
  const frontHandX = shoulderX + Math.cos(pose.armFront) * armLen * dir;
  const frontHandY = shoulderArmY + Math.sin(pose.armFront) * armLen;
  const backElbowX = shoulderBackX + Math.cos(pose.armBack) * armLen * 0.5 * dir;
  const backElbowY = shoulderArmY + Math.sin(pose.armBack) * armLen * 0.5;
  const backHandX = shoulderBackX + Math.cos(pose.armBack) * armLen * dir;
  const backHandY = shoulderArmY + Math.sin(pose.armBack) * armLen;

  strokeLimb(ctx, shoulderBackX, shoulderArmY, backElbowX, backElbowY, armW, def.colors.trim);
  strokeLimb(ctx, backElbowX, backElbowY, backHandX, backHandY, armW * 0.85, def.colors.trim);
  strokeLimb(ctx, shoulderX, shoulderArmY, frontElbowX, frontElbowY, armW, def.colors.body);
  strokeLimb(ctx, frontElbowX, frontElbowY, frontHandX, frontHandY, armW * 0.85, def.colors.body);

  // Head
  ctx.fillStyle = "#dbe5ea";
  ctx.beginPath();
  ctx.arc(centerX, headY + pose.headTilt * 8, body.headRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = def.colors.trim;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Eyes
  ctx.fillStyle = "#15232b";
  ctx.beginPath();
  ctx.arc(centerX + dir * 5, headY - 2, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // Ribbon / scarf
  drawRibbon(ctx, f, centerX - dir * 8, shoulderY + 4, t);
  drawAttackArc(ctx, f, centerX, shoulderY + 26);

  ctx.restore();
}

function roundRectLocal(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
