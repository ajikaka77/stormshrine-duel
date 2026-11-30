// combat.js: fighter physics, attack state machine, and hit resolution.

import config from "./config.js";

const PARRY_METER_BONUS = 24;
const PARRY_STUN_MS = 700;
const BLOCKSTUN_MS = 320;
const KNOCKDOWN_MS = 900;
const KNOCKDOWN_THRESHOLD = 40;
const DEFAULT_HITSTUN_MIN_MS = 300;
const DEFAULT_HITSTUN_MAX_MS = 500;
const TRAIL_LIMIT = 14;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function addMeter(fighter, amount) {
  fighter.meter = clamp(fighter.meter + amount, 0, config.fighters.meterMax);
}

function hitstunFor(damage) {
  return clamp(DEFAULT_HITSTUN_MIN_MS + damage * 10, DEFAULT_HITSTUN_MIN_MS, DEFAULT_HITSTUN_MAX_MS);
}

function digits(value) {
  if (value > 0) {
    return 1;
  }
  if (value < 0) {
    return -1;
  }
  return 0;
}

function pushTrail(fighter) {
  fighter.trail.push({ x: fighter.x, y: fighter.y });
  if (fighter.trail.length > TRAIL_LIMIT) {
    fighter.trail.shift();
  }
}

function copyInput(input) {
  return {
    left: !!input.left,
    right: !!input.right,
    up: !!input.up,
    down: !!input.down,
    light: !!input.light,
    heavy: !!input.heavy,
    block: !!input.block,
    throw: !!input.throw,
    special: !!input.special
  };
}

function finishFrame(fighter, input) {
  clampX(fighter);
  fighter.inputPrev = copyInput(input);
  pushTrail(fighter);
}

function clampX(fighter) {
  const margin = 32;
  fighter.x = clamp(fighter.x, margin, config.scene.width - margin);
}

function setNeutral(fighter) {
  fighter.state = fighter.grounded ? "idle" : "jump";
  fighter.stateTimer = 0;
  fighter.currentMove = null;
  fighter.currentMoveData = null;
  fighter.moveElapsedMs = 0;
  fighter.movePhase = null;
  fighter.hasHitThisAttack = false;
  fighter.crouching = false;
}

function enterBlock(fighter, input) {
  const previouslyBlocking = !!(fighter.inputPrev && fighter.inputPrev.block);
  fighter.state = "block";
  fighter.crouching = !!input.down;
  fighter.stateTimer = 0;
  fighter.currentMove = null;
  fighter.currentMoveData = null;
  fighter.movePhase = null;
  fighter.hasHitThisAttack = false;
  fighter.vx = 0;
  if (!previouslyBlocking) {
    fighter.parryArmedAt = fighter.timeMs;
  }
}

function jump(fighter, direction) {
  fighter.state = "jump";
  fighter.stateTimer = 0;
  fighter.grounded = false;
  fighter.vy = -fighter.def.jumpVelocity;
  fighter.vx = direction * fighter.def.walkSpeed;
  fighter.crouching = false;
}

function startMove(fighter, key, opponent) {
  const move = fighter.def.moves[key];
  if (!move) {
    return false;
  }
  const cost = move.meterCost || 0;
  if (fighter.meter < cost) {
    return false;
  }
  fighter.meter = clamp(fighter.meter - cost, 0, config.fighters.meterMax);
  if (opponent) {
    fighter.facing = opponent.x >= fighter.x ? 1 : -1;
  }
  fighter.currentMove = key;
  fighter.currentMoveData = move;
  fighter.moveElapsedMs = 0;
  fighter.movePhase = "startup";
  fighter.state = key === "throw" ? "throw" : "attack";
  fighter.stateTimer = move.startupMs + move.activeMs + move.recoveryMs;
  fighter.hasHitThisAttack = false;
  fighter.crouching = false;
  fighter.vx = 0;
  fighter.vy = 0;
  fighter.projectile = null;
  if (move.projectile) {
    spawnProjectile(fighter);
  }
  return true;
}

function applyAirPhysics(fighter, step) {
  if (fighter.grounded) {
    fighter.y = config.scene.groundY;
    return;
  }
  fighter.vy += config.physics.gravity * step;
  fighter.y += fighter.vy * step;
  if (fighter.y >= config.scene.groundY) {
    fighter.y = config.scene.groundY;
    fighter.vy = 0;
    fighter.grounded = true;
    fighter.vx *= 0.2;
    if (Math.abs(fighter.vx) < 12) {
      fighter.vx = 0;
    }
  }
}

function applyDrift(fighter, step) {
  const drag = Math.max(0, 1 - 8 * step);
  if (fighter.grounded) {
    fighter.vx *= drag;
    if (Math.abs(fighter.vx) < 8) {
      fighter.vx = 0;
    }
  }
  fighter.x += fighter.vx * step;
  clampX(fighter);
}

function updateAttack(fighter, step, dtMs) {
  const move = fighter.currentMoveData;
  if (!move) {
    setNeutral(fighter);
    return;
  }

  fighter.moveElapsedMs += dtMs;
  const activeEnd = move.startupMs + move.activeMs;
  const total = activeEnd + move.recoveryMs;

  if (fighter.moveElapsedMs >= total) {
    if (fighter.projectile) {
      fighter.projectile.active = false;
      fighter.projectile = null;
    }
    setNeutral(fighter);
    return;
  }

  if (fighter.moveElapsedMs < move.startupMs) {
    fighter.movePhase = "startup";
    fighter.stateTimer = move.startupMs - fighter.moveElapsedMs;
  } else if (fighter.moveElapsedMs < activeEnd) {
    if (fighter.movePhase !== "active") {
      fighter.movePhase = "active";
      if (fighter.projectile) {
        fighter.projectile.active = true;
      }
    }
    fighter.stateTimer = activeEnd - fighter.moveElapsedMs;
  } else {
    fighter.movePhase = "recovery";
    fighter.stateTimer = total - fighter.moveElapsedMs;
  }

  fighter.stateTimer = Math.max(0, fighter.stateTimer);
  if (!fighter.grounded) {
    applyAirPhysics(fighter, step);
  }
  if (fighter.grounded) {
    fighter.vx *= Math.max(0, 1 - 10 * step);
    if (Math.abs(fighter.vx) < 8) {
      fighter.vx = 0;
    }
  }
}

function updateNeutral(fighter, input, opponent, step) {
  const previous = fighter.inputPrev || {};
  const lightPressed = !!input.light && !previous.light;
  const heavyPressed = !!input.heavy && !previous.heavy;
  const throwPressed = !!input.throw && !previous.throw;
  const upPressed = !!input.up && !previous.up;
  const specialPressed = input.special !== undefined
    ? (!!input.special && !previous.special)
    : ((lightPressed && !!input.heavy) || (heavyPressed && !!input.light));

  if (throwPressed) {
    startMove(fighter, "throw", opponent);
    return;
  }
  if (specialPressed && startMove(fighter, "special", opponent)) {
    return;
  }
  if (heavyPressed) {
    startMove(fighter, "heavy", opponent);
    return;
  }
  if (lightPressed) {
    startMove(fighter, "light", opponent);
    return;
  }
  if (input.block) {
    enterBlock(fighter, input);
    return;
  }
  if (input.down) {
    fighter.state = "crouch";
    fighter.stateTimer = 0;
    fighter.crouching = true;
    fighter.vx = 0;
    return;
  }
  if (upPressed) {
    const direction = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    jump(fighter, direction);
    return;
  }

  const direction = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (direction !== 0) {
    fighter.state = "walk";
    fighter.vx = direction * fighter.def.walkSpeed;
  } else {
    fighter.state = "idle";
    fighter.vx = 0;
  }
  fighter.crouching = false;
  fighter.x += fighter.vx * step;
  clampX(fighter);
}

function updateFighter(f, input, opponent, dt, world) {
  if (!f) {
    return;
  }
  const keys = input || {};
  const step = Number.isFinite(dt) && dt > 0 ? dt : config.time.fixedStepSeconds;
  const dtMs = step * 1000;

  f.world = world || f.world || null;
  if (world && Number.isFinite(world.timeMs)) {
    f.timeMs = world.timeMs;
  } else {
    f.timeMs += dtMs;
  }

  if (f.hitstopFrames > 0) {
    f.hitstopFrames = Math.max(0, f.hitstopFrames - 1);
    pushTrail(f);
    return;
  }

  if (f.health <= 0 || f.state === "ko") {
    f.health = 0;
    f.state = "ko";
    f.stateTimer = 0;
    f.vx = 0;
    f.vy = 0;
    f.currentMove = null;
    f.currentMoveData = null;
    f.movePhase = null;
    f.projectile = null;
    finishFrame(f, keys);
    return;
  }

  if (f.state !== "attack" && f.state !== "throw" && f.state !== "knockdown" && f.state !== "ko") {
    if (opponent) {
      f.facing = opponent.x >= f.x ? 1 : -1;
    }
  }

  if (f.state === "attack" || f.state === "throw") {
    updateAttack(f, step, dtMs);
    finishFrame(f, keys);
    return;
  }

  if (f.state === "knockdown") {
    f.stateTimer -= dtMs;
    applyAirPhysics(f, step);
    applyDrift(f, step);
    if (f.grounded && f.stateTimer <= 0) {
      setNeutral(f);
    }
    finishFrame(f, keys);
    return;
  }

  if (f.state === "hitstun" || f.state === "blockstun") {
    f.stateTimer -= dtMs;
    applyAirPhysics(f, step);
    applyDrift(f, step);
    if (f.stateTimer <= 0) {
      setNeutral(f);
    }
    finishFrame(f, keys);
    return;
  }

  if (f.state === "block") {
    applyAirPhysics(f, step);
    f.vx = 0;
    f.crouching = !!keys.down;
    if (!keys.block) {
      setNeutral(f);
    }
    finishFrame(f, keys);
    return;
  }

  if (f.state === "crouch") {
    applyAirPhysics(f, step);
    f.vx = 0;
    if (keys.block) {
      enterBlock(f, keys);
    } else if (!keys.down) {
      setNeutral(f);
    }
    finishFrame(f, keys);
    return;
  }

  if (f.state === "jump") {
    f.vx *= Math.max(0, 1 - 6 * step);
    if (Math.abs(f.vx) < 8) {
      f.vx = 0;
    }
    f.x += f.vx * step;
    clampX(f);
    applyAirPhysics(f, step);
    if (f.grounded) {
      setNeutral(f);
    }
    finishFrame(f, keys);
    return;
  }

  if (f.state !== "idle" && f.state !== "walk") {
    setNeutral(f);
  }
  updateNeutral(f, keys, opponent, step);
  finishFrame(f, keys);
}

function hurtbox(f) {
  const body = f.def.body;
  let width = body.torsoRadius * 2;
  let height = body.legLength + body.torsoRadius * 2 + body.headRadius * 2;

  if (f.state === "crouch" || (f.state === "block" && f.crouching)) {
    width *= 0.92;
    height *= 0.62;
  } else if (f.state === "knockdown") {
    width *= 1.3;
    height *= 0.4;
  }

  return {
    x: f.x - width / 2,
    y: f.y - height,
    width,
    height
  };
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y;
}

function hitboxRect(fighter, move) {
  const hb = move.hitbox;
  const centerX = fighter.x + fighter.facing * hb.offsetX;
  return {
    x: centerX - hb.width / 2,
    y: fighter.y + hb.offsetY,
    width: hb.width,
    height: hb.height
  };
}

function spawnProjectile(f) {
  const move = f.currentMoveData || f.def.moves[f.currentMove] || f.def.moves.special;
  if (!move || !move.projectile) {
    return null;
  }
  const hb = move.hitbox;
  const projectile = {
    owner: f,
    move,
    x: f.x + f.facing * hb.offsetX - hb.width / 2,
    y: f.y + hb.offsetY,
    vx: f.facing * (move.projectileSpeed || 640),
    vy: 0,
    width: hb.width,
    height: hb.height,
    lifeMs: move.projectileLifeMs || 700,
    ageMs: 0,
    active: false,
    hit: false,
    color: f.def.colors.accent
  };
  f.projectile = projectile;
  return projectile;
}

function pushFx(fx, event) {
  if (!fx) {
    return;
  }
  if (typeof fx === "function") {
    fx(event);
    return;
  }
  if (Array.isArray(fx)) {
    fx.push(event);
    return;
  }
  if (typeof fx.push === "function") {
    fx.push(event);
    return;
  }
  if (typeof fx.add === "function") {
    fx.add(event);
    return;
  }
  if (typeof fx[event.type] === "function") {
    fx[event.type](event);
  }
}

function playAudio(audio, name, data) {
  if (!audio) {
    return;
  }
  if (typeof audio === "function") {
    audio(name, data);
    return;
  }
  if (typeof audio.play === "function") {
    audio.play(name, data);
    return;
  }
  if (typeof audio[name] === "function") {
    audio[name](data);
  }
}

function requestShake(world, strength) {
  if (!world || !Number.isFinite(strength)) {
    return;
  }
  if (typeof world.shake === "number") {
    world.shake = Math.max(world.shake, strength);
  } else if (world.shake && typeof world.shake === "object") {
    world.shake.strength = Math.max(world.shake.strength || 0, strength);
  }
}

function isFacingOpponent(defender, attacker) {
  if (attacker.x > defender.x) {
    return defender.facing === 1;
  }
  if (attacker.x < defender.x) {
    return defender.facing === -1;
  }
  return true;
}

function isParryArmed(fighter) {
  if (!Number.isFinite(fighter.parryArmedAt)) {
    return false;
  }
  const elapsed = fighter.timeMs - fighter.parryArmedAt;
  return elapsed >= 0 && elapsed <= config.combat.parryWindowMs;
}

function checkKo(fighter, fx, audio) {
  if (fighter.health > 0 || fighter.koEmitted) {
    return;
  }
  fighter.health = 0;
  fighter.ko = true;
  fighter.koEmitted = true;
  fighter.state = "ko";
  fighter.stateTimer = 0;
  fighter.vx = 0;
  fighter.currentMove = null;
  fighter.currentMoveData = null;
  fighter.movePhase = null;
  fighter.hasHitThisAttack = false;
  fighter.projectile = null;
  fighter.parryArmedAt = -Infinity;
  pushFx(fx, {
    type: "ko",
    fighter,
    playerNumber: fighter.playerNumber,
    x: fighter.x,
    y: fighter.y
  });
  playAudio(audio, "ko", { fighter });
}

function clearAttack(fighter) {
  fighter.currentMove = null;
  fighter.currentMoveData = null;
  fighter.movePhase = null;
  fighter.moveElapsedMs = 0;
  fighter.hasHitThisAttack = false;
  fighter.projectile = null;
}

function applyBlock(attacker, defender, move, contact, fx, audio) {
  const chip = move.damage * config.combat.chipDamageFraction;
  defender.health = Math.max(0, defender.health - chip);
  defender.state = "blockstun";
  defender.stateTimer = BLOCKSTUN_MS;
  defender.parryArmedAt = -Infinity;
  defender.crouching = false;
  defender.vx = digits(defender.x - attacker.x) * move.knockback * 0.3;
  addMeter(attacker, config.meter.gainPerBlockedHit);
  addMeter(defender, config.meter.gainPerReceivedHit);
  pushFx(fx, {
    type: "clink",
    x: contact.x,
    y: contact.y,
    strength: 3,
    color: "#d8f5ff"
  });
  pushFx(fx, { type: "shake", strength: 2 });
  playAudio(audio, "clink", { x: contact.x, y: contact.y });
  checkKo(defender, fx, audio);
}

function applyParry(attacker, defender, contact, fx, audio) {
  defender.parryArmedAt = -Infinity;
  addMeter(defender, PARRY_METER_BONUS);
  attacker.state = "hitstun";
  attacker.stateTimer = PARRY_STUN_MS;
  attacker.vx = digits(attacker.x - defender.x) * 260;
  clearAttack(attacker);
  pushFx(fx, {
    type: "flash",
    x: contact.x,
    y: contact.y,
    strength: 1,
    color: "#f2ffff",
    reason: "parry"
  });
  pushFx(fx, { type: "shake", strength: 7 });
  playAudio(audio, "parry", { x: contact.x, y: contact.y });
}

function applyHit(attacker, defender, move, contact, fx, audio) {
  const before = defender.health;
  defender.health = Math.max(0, defender.health - move.damage);
  const crossedThreshold = before > KNOCKDOWN_THRESHOLD && defender.health <= KNOCKDOWN_THRESHOLD;
  const knockedDown = move.hardKnockdown === true || (crossedThreshold && defender.health > 0);
  const direction = digits(defender.x - attacker.x) || attacker.facing || 1;

  defender.parryArmedAt = -Infinity;
  clearAttack(defender);
  defender.state = knockedDown ? "knockdown" : "hitstun";
  defender.stateTimer = knockedDown ? KNOCKDOWN_MS : hitstunFor(move.damage);
  defender.crouching = false;
  defender.vx = direction * (knockedDown ? move.knockback * 0.75 : move.knockback);
  if (knockedDown && defender.grounded) {
    defender.grounded = false;
    defender.vy = -340;
  }

  addMeter(attacker, move.meterGain === undefined ? config.meter.gainPerLandedHit : move.meterGain);
  addMeter(defender, config.meter.gainPerReceivedHit);
  attacker.hitstopFrames = Math.max(attacker.hitstopFrames, move.hitstopFrames);
  defender.hitstopFrames = Math.max(defender.hitstopFrames, move.hitstopFrames);

  pushFx(fx, {
    type: "spark",
    x: contact.x,
    y: contact.y,
    strength: move.shakeStrength,
    color: attacker.def.colors.trim,
    damage: move.damage
  });
  pushFx(fx, { type: "shake", strength: move.shakeStrength });
  requestShake(attacker.world, move.shakeStrength);
  playAudio(audio, "hit", { x: contact.x, y: contact.y, damage: move.damage });
  checkKo(defender, fx, audio);
}

function applyContact(attacker, defender, move, contact, fx, audio) {
  const parryActive = isParryArmed(defender);
  const blocking = (defender.state === "block" || defender.state === "blockstun") &&
    defender.grounded &&
    isFacingOpponent(defender, attacker) &&
    move.hardKnockdown !== true;

  if (blocking) {
    if (parryActive) {
      applyParry(attacker, defender, contact, fx, audio);
    } else {
      applyBlock(attacker, defender, move, contact, fx, audio);
    }
    return;
  }

  if (parryActive) {
    applyParry(attacker, defender, contact, fx, audio);
    return;
  }

  applyHit(attacker, defender, move, contact, fx, audio);
}

function bodyContact(attacker, defender) {
  const box = hurtbox(defender);
  return {
    x: (attacker.x + defender.x) / 2,
    y: box.y + box.height * 0.45
  };
}

function processProjectile(attacker, defender, fx, audio) {
  const p = attacker.projectile;
  if (!p || !p.active || p.hit) {
    return;
  }
  const move = p.move;
  if (!move || attacker.movePhase !== "active") {
    return;
  }

  const step = config.time.fixedStepSeconds;
  p.x += p.vx * step;
  p.ageMs += step * 1000;
  if (p.ageMs >= p.lifeMs) {
    p.active = false;
    attacker.projectile = null;
    return;
  }

  const box = {
    x: p.x,
    y: p.y,
    width: p.width,
    height: p.height
  };
  if (rectsOverlap(box, hurtbox(defender))) {
    p.hit = true;
    p.active = false;
    attacker.hasHitThisAttack = true;
    attacker.projectile = null;
    applyContact(attacker, defender, move, {
      x: p.x + p.width / 2,
      y: p.y + p.height / 2
    }, fx, audio);
  }
}

function processBodyHit(attacker, defender, fx, audio) {
  const move = attacker.currentMoveData;
  if (!move || move.projectile || attacker.hasHitThisAttack) {
    return;
  }
  if (attacker.movePhase !== "active") {
    return;
  }
  const box = hitboxRect(attacker, move);
  if (rectsOverlap(box, hurtbox(defender))) {
    attacker.hasHitThisAttack = true;
    applyContact(attacker, defender, move, bodyContact(attacker, defender), fx, audio);
  }
}

function processAttacker(attacker, defender, fx, audio) {
  if (attacker.health <= 0 || defender.health <= 0) {
    return;
  }
  const move = attacker.currentMoveData;
  if (!move || attacker.movePhase !== "active") {
    return;
  }
  if (move.projectile) {
    processProjectile(attacker, defender, fx, audio);
  } else {
    processBodyHit(attacker, defender, fx, audio);
  }
}

function resolveHits(a, b, fx, audio) {
  if (!a || !b) {
    return;
  }
  processAttacker(a, b, fx, audio);
  processAttacker(b, a, fx, audio);
}

export { updateFighter, resolveHits, hurtbox, spawnProjectile };
