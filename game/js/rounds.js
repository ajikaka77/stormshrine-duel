// rounds.js: match state machine for title, select, versus, fight, and match end.

import config from "./config.js";
import { ROSTER, makeFighter } from "./fighters.js";
import { updateFighter, resolveHits } from "./combat.js";
import { drawHud, drawTitle, drawSelect } from "./ui.js";
import { drawStage, updateStage } from "./stage.js";

const STATES = {
  TITLE: "title",
  SELECT: "select",
  VERSUS: "versus",
  FIGHT: "fight",
  ROUND_END: "roundEnd",
  MATCH_END: "matchEnd"
};

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function roundLabel(roundNumber) {
  const labels = ["ROUND ONE", "ROUND TWO", "ROUND THREE", "ROUND FOUR", "ROUND FIVE"];
  return labels[roundNumber - 1] || "ROUND " + roundNumber;
}

export class Match {
  constructor(world, systems) {
    this.world = world;
    this.systems = systems;
    this.state = STATES.TITLE;
    this.timer = 0;
    this.roundNumber = 1;
    this.roundTimeLeft = config.round.timeSeconds;
    this.p1 = null;
    this.p2 = null;
    this.p1Index = 0;
    this.p2Index = ROSTER.length > 2 ? 2 : 1;
    this.p1Confirmed = false;
    this.p2Confirmed = false;
    this.roundsP1 = 0;
    this.roundsP2 = 0;
    this.winner = null;
    this.loser = null;
    this.roundEndReason = "";
    this.roundEndTimer = 0;
    this.versusTimer = 0;
    this.introTimer = 0;
    this.fightBannerTimer = 0;
    this.slowMotionTimer = 0;
    this.timescale = 1;
    this.fpsSample = 60;
    this.fpsAccum = 0;
    this.fpsFrames = 0;
    this.fpsTimer = 0;
    this.message = "";
    this.roundState = "intro";
    this.selectReadyTimer = 0;
  }

  start(fighterIndexP1, fighterIndexP2) {
    const p1 = Number.isInteger(fighterIndexP1) ? fighterIndexP1 : 0;
    const p2 = Number.isInteger(fighterIndexP2) ? fighterIndexP2 : 1;
    this.p1Index = clamp(p1, 0, ROSTER.length - 1);
    this.p2Index = clamp(p2, 0, ROSTER.length - 1);
    if (this.p1Index === this.p2Index) {
      this.p2Index = (this.p1Index + 1) % ROSTER.length;
    }
    this.roundsP1 = 0;
    this.roundsP2 = 0;
    this.roundNumber = 1;
    this.winner = null;
    this.loser = null;
    this.beginVersus();
  }

  beginVersus() {
    this.state = STATES.VERSUS;
    this.versusTimer = 1.6;
    this.introTimer = 1.2;
    this.fightBannerTimer = 0.7;
    this.roundTimeLeft = config.round.timeSeconds;
    this.roundEndReason = "";
    this.slowMotionTimer = 0;
    this.timescale = 1;
    this.createFighters();
  }

  createFighters() {
    const prevP1Meter = this.p1 ? this.p1.meter : 0;
    const prevP2Meter = this.p2 ? this.p2.meter : 0;
    this.p1Index = clamp(Number.isInteger(this.p1Index) ? this.p1Index : 0, 0, ROSTER.length - 1);
    this.p2Index = clamp(Number.isInteger(this.p2Index) ? this.p2Index : 1, 0, ROSTER.length - 1);
    if (this.p1Index === this.p2Index) {
      this.p2Index = (this.p1Index + 1) % ROSTER.length;
    }
    this.p1 = makeFighter(this.p1Index, 1, 360, 1);
    this.p2 = makeFighter(this.p2Index, 2, 920, -1);
    if (this.roundNumber > 1) {
      this.p1.meter = prevP1Meter;
      this.p2.meter = prevP2Meter;
    }
    this.p1.displayChip = this.p1.health;
    this.p2.displayChip = this.p2.health;
  }

  resetToSelect() {
    this.state = STATES.SELECT;
    this.p1Confirmed = false;
    this.p2Confirmed = false;
    this.selectReadyTimer = 0;
    this.winner = null;
    this.roundsP1 = 0;
    this.roundsP2 = 0;
    this.roundNumber = 1;
  }

  resetSameFighters() {
    this.roundsP1 = 0;
    this.roundsP2 = 0;
    this.roundNumber = 1;
    this.winner = null;
    this.beginVersus();
  }

  handleInput(input) {
    if (this.state === STATES.TITLE) {
      if (input.pressed("p1", "light") || input.pressed("p1", "throw") || input.pressed("p2", "light") || input.pressed("p2", "throw")) {
        // Accept confirm keys too via direct raw mapping if main passes. Keep simple here.
      }
      return;
    }

    if (this.state === STATES.SELECT) {
      if (!this.p1Confirmed) {
        if (input.pressed("p1", "left")) {
          this.p1Index = (this.p1Index + ROSTER.length - 1) % ROSTER.length;
          this.systems.audio.play("uiMove");
        }
        if (input.pressed("p1", "right")) {
          this.p1Index = (this.p1Index + 1) % ROSTER.length;
          this.systems.audio.play("uiMove");
        }
        if (input.pressed("p1", "light")) {
          this.p1Confirmed = true;
          this.systems.audio.play("uiConfirm");
        }
      }
      if (!this.p2Confirmed) {
        if (input.pressed("p2", "left")) {
          this.p2Index = (this.p2Index + ROSTER.length - 1) % ROSTER.length;
          this.systems.audio.play("uiMove");
        }
        if (input.pressed("p2", "right")) {
          this.p2Index = (this.p2Index + 1) % ROSTER.length;
          this.systems.audio.play("uiMove");
        }
        if (input.pressed("p2", "light")) {
          this.p2Confirmed = true;
          this.systems.audio.play("uiConfirm");
        }
      }
      return;
    }

    if (this.state === STATES.MATCH_END) {
      if (input.pressed("p1", "throw") || input.pressed("p2", "throw")) {
        // Handled in main with Enter/R raw keys as fallback.
      }
    }
  }

  updateHudChip(fighter, dt) {
    if (!fighter) {
      return;
    }
    if (fighter.displayChip === undefined) {
      fighter.displayChip = fighter.health;
    }
    if (fighter.displayChip > fighter.health) {
      fighter.displayChip = Math.max(fighter.health, fighter.displayChip - dt * 28);
    } else {
      fighter.displayChip = fighter.health;
    }
  }

  spawnHitEffects(events) {
    if (!events || !events.length) {
      return;
    }
    const particles = this.systems.particles;
    for (let i = 0; i < events.length; i += 1) {
      const ev = events[i];
      if (ev.type === "spark") {
        for (let j = 0; j < 8; j += 1) {
          particles.spawn("spark", ev.x, ev.y, { color: ev.color || "#fff3c0" });
        }
        this.systems.audio.play("hit");
        this.systems.camera.addShake(ev.strength || 4);
      } else if (ev.type === "clink") {
        for (let j = 0; j < 4; j += 1) {
          particles.spawn("spark", ev.x, ev.y, { color: "#d7f2ff", size: 4 });
        }
        this.systems.audio.play("clink");
        this.systems.camera.addShake(ev.strength || 2);
      } else if (ev.type === "flash") {
        for (let j = 0; j < 14; j += 1) {
          particles.spawn("spark", ev.x, ev.y, { color: "#efffff", size: 7 });
        }
        this.systems.audio.play("parry");
        this.systems.camera.addShake(ev.strength || 7);
      } else if (ev.type === "shake") {
        this.systems.camera.addShake(ev.strength || 2);
      } else if (ev.type === "ko") {
        this.systems.audio.play("ko");
      }
    }
  }

  updateFps(dt) {
    this.fpsAccum += dt;
    this.fpsFrames += 1;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 0.5) {
      this.fpsSample = Math.round(this.fpsFrames / this.fpsTimer);
      this.fpsFrames = 0;
      this.fpsTimer = 0;
      this.fpsAccum = 0;
    }
  }

  update(dt) {
    const step = Math.max(0, dt || 0);
    this.updateFps(step);
    this.timer += step;
    this.world.timeMs = (this.world.timeMs || 0) + step * 1000;
    updateStage(step, this.timer, this.world);
    this.systems.particles.update(step);
    this.systems.camera.update(step);

    if (this.state === STATES.TITLE) {
      return;
    }

    if (this.state === STATES.SELECT) {
      if (this.p1Confirmed && this.p2Confirmed) {
        this.selectReadyTimer = (this.selectReadyTimer || 0) + step;
        if (this.selectReadyTimer >= 1.0) {
          this.selectReadyTimer = 0;
          this.start(this.p1Index, this.p2Index);
        }
      } else {
        this.selectReadyTimer = 0;
      }
      return;
    }

    if (this.state === STATES.VERSUS) {
      this.versusTimer -= step;
      if (this.versusTimer <= 0) {
        this.state = STATES.FIGHT;
        this.roundState = "intro";
      }
      return;
    }

    if (this.state === STATES.FIGHT) {
      this.updateFight(step);
      return;
    }

    if (this.state === STATES.ROUND_END) {
      this.roundEndTimer -= step;
      if (this.slowMotionTimer > 0) {
        this.slowMotionTimer -= step;
        this.timescale = config.time.slowMotionTimescale;
      } else {
        this.timescale = 1;
      }
      if (this.roundEndTimer <= 0) {
        if (this.roundsP1 >= 2 || this.roundsP2 >= 2) {
          this.state = STATES.MATCH_END;
          this.winner = this.roundsP1 > this.roundsP2 ? this.p1 : this.p2;
        } else {
          this.roundNumber += 1;
          this.beginVersus();
        }
      }
      this.updateHudChip(this.p1, step);
      this.updateHudChip(this.p2, step);
      return;
    }

    if (this.state === STATES.MATCH_END) {
      this.timescale = 1;
      return;
    }
  }

  updateFight(dt) {
    if (this.roundState === "intro") {
      this.introTimer -= dt;
      this.updateHudChip(this.p1, dt);
      this.updateHudChip(this.p2, dt);
      if (this.introTimer <= 0) {
        this.roundState = "banner";
        this.systems.audio.play("round");
      }
      return;
    }

    if (this.roundState === "banner") {
      this.fightBannerTimer -= dt;
      this.updateHudChip(this.p1, dt);
      this.updateHudChip(this.p2, dt);
      if (this.fightBannerTimer <= 0) {
        this.roundState = "live";
      }
      return;
    }

    const input = this.systems.input;
    const p1Input = input.poll()[0];
    const p2Input = input.poll()[1];
    const combatDt = dt;

    if (!this.systems.hitstop.active()) {
      this.roundTimeLeft = Math.max(0, this.roundTimeLeft - combatDt);
      updateFighter(this.p1, p1Input, this.p2, combatDt, this.world);
      updateFighter(this.p2, p2Input, this.p1, combatDt, this.world);
      const fx = [];
      resolveHits(this.p1, this.p2, fx, this.systems.audio);
      this.spawnHitEffects(fx);
      if (this.p1.hitstopFrames > 0 || this.p2.hitstopFrames > 0) {
        this.systems.hitstop.set(Math.max(this.p1.hitstopFrames, this.p2.hitstopFrames));
        this.p1.hitstopFrames = 0;
        this.p2.hitstopFrames = 0;
      }
    } else {
      this.systems.hitstop.tick();
    }

    const midpoint = (this.p1.x + this.p2.x) / 2;
    const targetX = clamp(midpoint - config.scene.width / 2, -80, 80);
    this.systems.camera.x = lerp(this.systems.camera.x, -targetX * 0.15, config.camera.midpointFollowLerp);

    this.updateHudChip(this.p1, dt);
    this.updateHudChip(this.p2, dt);
    this.checkRoundEnd();
  }

  checkRoundEnd() {
    if (this.state !== STATES.FIGHT) {
      return;
    }
    let ended = false;
    let reason = "";
    let winner = null;

    if (this.p1.health <= 0 || this.p2.health <= 0) {
      if (this.p1.health <= 0 && this.p2.health <= 0) {
        reason = "DOUBLE KO";
        winner = null;
      } else if (this.p2.health <= 0) {
        reason = "KO";
        winner = this.p1;
        this.roundsP1 += 1;
      } else {
        reason = "KO";
        winner = this.p2;
        this.roundsP2 += 1;
      }
      ended = true;
    } else if (this.roundTimeLeft <= 0) {
      if (this.p1.health === this.p2.health) {
        reason = "DRAW";
        winner = null;
      } else if (this.p1.health > this.p2.health) {
        reason = "TIME UP";
        winner = this.p1;
        this.roundsP1 += 1;
      } else {
        reason = "TIME UP";
        winner = this.p2;
        this.roundsP2 += 1;
      }
      ended = true;
    }

    if (ended) {
      this.state = STATES.ROUND_END;
      this.roundEndReason = reason;
      this.roundEndTimer = 2.2;
      this.slowMotionTimer = config.time.slowMotionDurationSeconds;
      this.timescale = config.time.slowMotionTimescale;
      this.winner = winner;
    }
  }

  draw(ctx) {
    if (this.state === STATES.TITLE) {
      drawTitle(ctx, this.timer);
      return;
    }

    if (this.state === STATES.SELECT) {
      drawSelect(ctx, {
        roster: ROSTER,
        p1Index: this.p1Index,
        p2Index: this.p2Index,
        p1Confirmed: this.p1Confirmed,
        p2Confirmed: this.p2Confirmed
      }, this.timer);
      return;
    }

    if (this.state === STATES.VERSUS) {
      this.drawVersus(ctx);
      return;
    }

    if (this.state === STATES.FIGHT || this.state === STATES.ROUND_END || this.state === STATES.MATCH_END) {
      this.drawFight(ctx);
    }
  }

  drawCenteredText(ctx, text, y, size, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    ctx.fillStyle = color || "#eef7fb";
    ctx.font = "700 " + size + "px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, config.scene.width / 2, y);
    ctx.restore();
  }

  drawVersus(ctx) {
    const p1 = ROSTER[this.p1Index] || ROSTER[0];
    const p2 = ROSTER[this.p2Index] || ROSTER[1] || ROSTER[0];
    ctx.save();
    ctx.fillStyle = "rgba(6, 12, 18, 0.35)";
    ctx.fillRect(0, 0, config.scene.width, config.scene.height);
    const slide = clamp(1 - this.versusTimer / 1.6, 0, 1);
    const x1 = lerp(-220, config.scene.width * 0.28, easeOut(slide));
    const x2 = lerp(config.scene.width + 220, config.scene.width * 0.72, easeOut(slide));
    ctx.fillStyle = p1.colors.body;
    ctx.fillRect(x1 - 130, 240, 260, 220);
    ctx.fillStyle = p2.colors.body;
    ctx.fillRect(x2 - 130, 240, 260, 220);
    ctx.fillStyle = "#f3fbff";
    ctx.font = "700 42px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(p1.name, x1, 350);
    ctx.fillText(p2.name, x2, 350);
    this.drawCenteredText(ctx, "VS", 350, 84, "#ffe6a8", 0.95);
    this.drawCenteredText(ctx, roundLabel(this.roundNumber), 540, 44, "#d0e6f2", 0.95);
    ctx.restore();
  }

  drawFight(ctx) {
    // Fighters and particles are drawn by main for camera composition; draw overlays here.
    drawHud(ctx, {
      time: this.timer,
      p1: this.p1,
      p2: this.p2,
      roundTimeLeft: this.roundTimeLeft,
      roundsP1: this.roundsP1,
      roundsP2: this.roundsP2
    });

    if (this.state === STATES.FIGHT && this.roundState === "intro") {
      this.drawCenteredText(ctx, roundLabel(this.roundNumber), 320, 72, "#edf8ff", 0.96);
    }
    if (this.state === STATES.FIGHT && this.roundState === "banner") {
      this.drawCenteredText(ctx, "FIGHT", 330, 96, "#fff0bf", 0.98);
    }

    if (this.state === STATES.ROUND_END) {
      const label = this.roundEndReason === "KO" ? "K.O." : this.roundEndReason;
      this.drawCenteredText(ctx, label, 300, 96, "#fff1bf", 0.96);
      if (this.winner && this.winner.def) {
        this.drawCenteredText(ctx, this.winner.def.name + " wins the round", 380, 34, "#dcecf5", 0.95);
      } else {
        this.drawCenteredText(ctx, "Round drawn", 380, 34, "#dcecf5", 0.95);
      }
    }

    if (this.state === STATES.MATCH_END) {
      const winnerName = this.winner && this.winner.def ? this.winner.def.name : "Nobody";
      this.drawCenteredText(ctx, winnerName.toUpperCase() + " WINS", 290, 72, "#fff1bf", 0.98);
      this.drawCenteredText(ctx, "Press Enter for select  |  Press R for rematch", 380, 28, "#d4e6f1", 0.95);
    }
  }
}

function easeOut(t) {
  const x = clamp(t, 0, 1);
  return 1 - Math.pow(1 - x, 3);
}
