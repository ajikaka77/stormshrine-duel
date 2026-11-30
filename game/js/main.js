// main.js: boot, fixed timestep loop, rendering, and top-level input wiring.

import config from "./config.js";
import input from "./input.js";
import { drawStage } from "./stage.js";
import { Particles, Camera, Hitstop } from "./effects.js";
import * as audio from "./audio.js";
import { drawFighter } from "./draw.js";
import { drawHud } from "./ui.js";
import { Match } from "./rounds.js";

const canvas = document.getElementById("arena");
const ctx = canvas.getContext("2d");

const world = {
  timeMs: 0,
  shake: 0
};

const systems = {
  input,
  particles: new Particles(),
  camera: new Camera(),
  hitstop: new Hitstop(),
  audio
};

const match = new Match(world, systems);
let lastTime = 0;
let accumulator = 0;
let showFps = false;
let audioReady = false;

function resize() {
  // CSS handles responsive canvas scaling while preserving internal resolution.
}

function unlockAudio() {
  if (audioReady) {
    return;
  }
  audioReady = true;
  audio.init();
}

function handleGlobalKeys(event) {
  if (event.code === "KeyM") {
    if (event.type === "keydown") {
      audio.toggleMuted();
    }
    return;
  }
  if (event.code === "F3" && event.type === "keydown") {
    event.preventDefault();
    showFps = !showFps;
    return;
  }
  if (event.type !== "keydown") {
    return;
  }

  unlockAudio();

  if (match.state === "title" && (event.code === "Enter" || event.code === "NumpadEnter")) {
    match.state = "select";
    audio.play("uiConfirm");
    return;
  }

  if (match.state === "matchEnd") {
    if (event.code === "Enter" || event.code === "NumpadEnter") {
      match.resetToSelect();
      audio.play("uiConfirm");
      return;
    }
    if (event.code === "KeyR") {
      match.resetSameFighters();
      audio.play("uiConfirm");
    }
  }
}

function updateFrame(dt) {
  match.handleInput(input);
  match.update(dt);
  if (world.shake > 0) {
    systems.camera.addShake(world.shake);
    world.shake = 0;
  }
  input.snapshot();
}

function render() {
  ctx.save();
  ctx.clearRect(0, 0, config.scene.width, config.scene.height);
  systems.camera.apply(ctx);

  drawStage(ctx, world, match.timer);

  if (match.state === "fight" || match.state === "roundEnd" || match.state === "matchEnd") {
    if (match.p1) {
      try { drawFighter(ctx, match.p1, match.timer); } catch (err) { console.error(err); }
    }
    if (match.p2) {
      try { drawFighter(ctx, match.p2, match.timer); } catch (err) { console.error(err); }
    }
  }

  systems.particles.draw(ctx);
  let hudDrawnByMatch = false;
  try {
    match.draw(ctx);
    hudDrawnByMatch = (match.state === "fight" || match.state === "roundEnd" || match.state === "matchEnd");
  } catch (err) {
    console.error(err);
  }
  if (!hudDrawnByMatch && (match.state === "fight" || match.state === "roundEnd" || match.state === "matchEnd")) {
    try {
      drawHud(ctx, {
        time: match.timer,
        p1: match.p1,
        p2: match.p2,
        roundTimeLeft: match.roundTimeLeft,
        roundsP1: match.roundsP1,
        roundsP2: match.roundsP2
      });
    } catch (err) {
      console.error(err);
    }
  }

  ctx.restore();

  if (showFps) {
    ctx.save();
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.fillRect(10, 10, 84, 30);
    ctx.fillStyle = "#dff7ff";
    ctx.font = "16px monospace";
    ctx.fillText("FPS " + match.fpsSample, 18, 30);
    ctx.restore();
  }
}

function loop(timestamp) {
  if (!lastTime) {
    lastTime = timestamp;
  }
  const delta = Math.min(0.05, (timestamp - lastTime) / 1000);
  lastTime = timestamp;
  accumulator += delta * (match.timescale || 1);

  const step = config.time.fixedStepSeconds;
  while (accumulator >= step) {
    if (systems.hitstop.active()) {
      systems.hitstop.tick();
      systems.camera.update(step);
      input.snapshot();
      accumulator -= step;
      continue;
    }
    updateFrame(step);
    accumulator -= step;
  }

  render();
  requestAnimationFrame(loop);
}

function boot() {
  input.init();
  window.addEventListener("resize", resize);
  window.addEventListener("keydown", handleGlobalKeys);
  resize();
  requestAnimationFrame(loop);
}

boot();
