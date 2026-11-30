// stage.js: stormy cliff-shrine stage rendering and weather updates.

import config from "./config.js";

const RAIN_COUNT = 220;
const CLOUD_BLOBS = 14;
const GROUND_Y = config.scene.groundY;
const WIDTH = config.scene.width;
const HEIGHT = config.scene.height;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function randomRange(min, max) {
  return min + Math.random() * (max - min);
}

function easeOutCubic(x) {
  const t = Math.max(0, Math.min(1, x));
  return 1 - Math.pow(1 - t, 3);
}

function createRainStreak(randomY) {
  const z = 0.35 + Math.random() * 0.65;
  return {
    x: Math.random() * (WIDTH + 200) - 100,
    y: randomY ? Math.random() * HEIGHT : -randomRange(20, HEIGHT),
    length: 14 + z * 22,
    speed: 980 + z * 980,
    drift: 180 + z * 130,
    alpha: 0.2 + z * 0.35
  };
}

function createCloud(layer, index) {
  const speed = layer === 0 ? 8 : 14;
  const size = layer === 0 ? randomRange(120, 240) : randomRange(90, 180);
  return {
    x: index * (WIDTH / CLOUD_BLOBS) + randomRange(-60, 60),
    y: layer === 0 ? randomRange(45, 140) : randomRange(120, 230),
    w: size,
    h: size * 0.34,
    speed: speed + randomRange(-2, 3),
    alpha: layer === 0 ? 0.16 : 0.11
  };
}

function createStageState() {
  const rain = [];
  for (let i = 0; i < RAIN_COUNT; i += 1) {
    rain.push(createRainStreak(true));
  }

  const clouds = [];
  for (let layer = 0; layer < 2; layer += 1) {
    for (let i = 0; i < CLOUD_BLOBS; i += 1) {
      clouds.push(createCloud(layer, i));
    }
  }

  return {
    rain,
    splashes: [],
    clouds,
    lightning: {
      nextAt: randomRange(4, 9),
      active: null
    },
    puddles: [
      { x: 260, y: GROUND_Y + 30, rx: 90, ry: 14 },
      { x: 640, y: GROUND_Y + 42, rx: 120, ry: 16 },
      { x: 1010, y: GROUND_Y + 28, rx: 82, ry: 13 }
    ]
  };
}

function ensureStage(world) {
  if (!world.stage) {
    world.stage = createStageState();
  }
  return world.stage;
}

function spawnSplash(stage) {
  stage.splashes.push({
    x: randomRange(120, WIDTH - 120),
    y: GROUND_Y + randomRange(-4, 18),
    age: 0,
    life: randomRange(0.35, 0.75),
    radius: randomRange(4, 10)
  });
  if (stage.splashes.length > 40) {
    stage.splashes.shift();
  }
}

function createBolt() {
  const startX = randomRange(WIDTH * 0.2, WIDTH * 0.8);
  const points = [];
  let x = startX;
  let y = 20;
  points.push({ x, y });
  while (y < GROUND_Y - 60) {
    y += randomRange(24, 52);
    x += randomRange(-34, 34);
    points.push({ x: clamp(x, 60, WIDTH - 60), y: Math.min(y, GROUND_Y - 40) });
  }
  return {
    points,
    age: 0,
    life: 0.22,
    fade: 0.55,
    strength: randomRange(0.55, 0.9)
  };
}

function scheduleNextLightning(stage, t) {
  stage.lightning.nextAt = t + randomRange(4, 9);
}

export function updateStage(dt, t, world) {
  const stage = ensureStage(world);
  const step = Math.max(0, dt || 0);

  for (let i = 0; i < stage.rain.length; i += 1) {
    const drop = stage.rain[i];
    drop.x += drop.drift * step;
    drop.y += drop.speed * step;
    if (drop.y > GROUND_Y + 30 || drop.x > WIDTH + 140) {
      const next = createRainStreak(false);
      next.y = -randomRange(10, 140);
      next.x = Math.random() * (WIDTH + 240) - 160;
      stage.rain[i] = next;
      if (Math.random() < 0.08) {
        spawnSplash(stage);
      }
    }
  }

  for (let i = 0; i < stage.clouds.length; i += 1) {
    const cloud = stage.clouds[i];
    cloud.x += cloud.speed * step;
    const limit = WIDTH + cloud.w;
    if (cloud.x - cloud.w > limit) {
      cloud.x = -cloud.w;
    }
  }

  if (Math.random() < step * 4.5) {
    spawnSplash(stage);
  }

  for (let i = stage.splashes.length - 1; i >= 0; i -= 1) {
    const splash = stage.splashes[i];
    splash.age += step;
    if (splash.age >= splash.life) {
      stage.splashes.splice(i, 1);
    }
  }

  const lightning = stage.lightning;
  if (!lightning.active && t >= lightning.nextAt) {
    lightning.active = createBolt();
    scheduleNextLightning(stage, t);
  }
  if (lightning.active) {
    lightning.active.age += step;
    if (lightning.active.age >= lightning.active.fade) {
      lightning.active = null;
    }
  }
}

function drawSky(ctx, t, lightning) {
  const gradient = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  const pulse = 0.5 + Math.sin(t * 0.22) * 0.5;
  gradient.addColorStop(0, "#0a1016");
  gradient.addColorStop(0.45, "#13232d");
  gradient.addColorStop(0.72, `rgb(${20 + pulse * 5}, ${46 + pulse * 8}, ${58 + pulse * 8})`);
  gradient.addColorStop(1, "#3f6672");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  if (lightning && lightning.active) {
    const flash = lightning.active;
    const progress = flash.age / 0.15;
    const alpha = flash.age <= 0.15
      ? (1 - easeOutCubic(progress)) * 0.38 * flash.strength
      : 0;
    if (alpha > 0) {
      ctx.fillStyle = `rgba(235, 246, 255, ${alpha})`;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }
  }
}

function drawClouds(ctx, stage) {
  for (let i = 0; i < stage.clouds.length; i += 1) {
    const cloud = stage.clouds[i];
    ctx.fillStyle = `rgba(130, 158, 172, ${cloud.alpha})`;
    ctx.beginPath();
    ctx.ellipse(cloud.x, cloud.y, cloud.w, cloud.h, 0, 0, Math.PI * 2);
    ctx.ellipse(cloud.x - cloud.w * 0.45, cloud.y + 8, cloud.w * 0.55, cloud.h * 0.7, 0, 0, Math.PI * 2);
    ctx.ellipse(cloud.x + cloud.w * 0.45, cloud.y + 10, cloud.w * 0.5, cloud.h * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMountains(ctx) {
  ctx.fillStyle = "#111d24";
  ctx.beginPath();
  ctx.moveTo(0, 430);
  ctx.lineTo(120, 330);
  ctx.lineTo(260, 410);
  ctx.lineTo(420, 280);
  ctx.lineTo(560, 390);
  ctx.lineTo(730, 300);
  ctx.lineTo(900, 410);
  ctx.lineTo(1080, 320);
  ctx.lineTo(1280, 420);
  ctx.lineTo(1280, GROUND_Y);
  ctx.lineTo(0, GROUND_Y);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#162833";
  ctx.beginPath();
  ctx.moveTo(860, 360);
  ctx.lineTo(920, 300);
  ctx.lineTo(980, 360);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(912, 360, 16, 48);
  ctx.fillStyle = "#1d323e";
  ctx.fillRect(898, 342, 44, 8);
  ctx.fillRect(906, 324, 28, 8);
}

function drawCliff(ctx) {
  ctx.fillStyle = "#1a252c";
  ctx.fillRect(0, GROUND_Y, WIDTH, HEIGHT - GROUND_Y);
  ctx.fillStyle = "#24323a";
  ctx.fillRect(0, GROUND_Y, WIDTH, 26);
  ctx.strokeStyle = "rgba(145, 170, 182, 0.25)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y + 1);
  ctx.lineTo(WIDTH, GROUND_Y + 1);
  ctx.stroke();

  ctx.fillStyle = "#151e24";
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y + 56);
  ctx.lineTo(180, GROUND_Y + 95);
  ctx.lineTo(360, GROUND_Y + 70);
  ctx.lineTo(620, GROUND_Y + 110);
  ctx.lineTo(920, GROUND_Y + 72);
  ctx.lineTo(1120, GROUND_Y + 102);
  ctx.lineTo(1280, GROUND_Y + 64);
  ctx.lineTo(1280, HEIGHT);
  ctx.lineTo(0, HEIGHT);
  ctx.closePath();
  ctx.fill();
}

function drawBanner(ctx, x, y, t, phase) {
  ctx.strokeStyle = "#6f7e86";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y + 150);
  ctx.stroke();

  ctx.fillStyle = "#243a44";
  ctx.beginPath();
  const top = y + 16;
  const width = 54;
  const height = 64;
  for (let i = 0; i <= 10; i += 1) {
    const p = i / 10;
    const px = x + p * width;
    const wave = Math.sin(t * 2.2 + phase + p * 2.4) * 4;
    const py = top + p * 6 + wave;
    if (i === 0) {
      ctx.moveTo(px, py);
    } else {
      ctx.lineTo(px, py);
    }
  }
  for (let i = 10; i >= 0; i -= 1) {
    const p = i / 10;
    const px = x + p * width;
    const wave = Math.sin(t * 2.2 + phase + p * 2.4) * 4;
    const py = top + height + p * 6 + wave;
    ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(183, 214, 223, 0.24)";
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawLantern(ctx, x, y, t, phase) {
  const flicker = 0.85 + Math.sin(t * 4.2 + phase) * 0.08 + Math.sin(t * 9.1 + phase * 0.7) * 0.04;
  ctx.fillStyle = "rgba(255, 205, 120, 0.12)";
  ctx.beginPath();
  ctx.arc(x, y - 18, 34 * flicker, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 214, 140, 0.2)";
  ctx.beginPath();
  ctx.arc(x, y - 18, 18 * flicker, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#4a5960";
  ctx.fillRect(x - 5, y - 54, 10, 56);
  ctx.fillStyle = "#39474d";
  ctx.fillRect(x - 14, y - 30, 28, 24);
  ctx.fillStyle = `rgba(255, 196, 110, ${0.7 * flicker})`;
  ctx.fillRect(x - 8, y - 24, 16, 12);
}

function drawBridgeAndProps(ctx, stage, t) {
  ctx.strokeStyle = "rgba(120, 136, 144, 0.55)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(110, GROUND_Y - 10);
  ctx.quadraticCurveTo(300, GROUND_Y + 24, 500, GROUND_Y - 6);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(110, GROUND_Y + 2);
  ctx.quadraticCurveTo(300, GROUND_Y + 38, 500, GROUND_Y + 6);
  ctx.stroke();
  for (let i = 0; i < 8; i += 1) {
    const p = i / 7;
    const x = 110 + p * 390;
    const sag = Math.sin(p * Math.PI) * 24;
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y - 8 + sag * 0.45);
    ctx.lineTo(x, GROUND_Y + 6 + sag);
    ctx.stroke();
  }

  drawBanner(ctx, 215, GROUND_Y - 176, t, 0.0);
  drawBanner(ctx, 1045, GROUND_Y - 176, t, 1.7);

  const lanterns = [150, 420, 640, 860, 1130];
  for (let i = 0; i < lanterns.length; i += 1) {
    drawLantern(ctx, lanterns[i], GROUND_Y - 2, t, i * 0.9);
  }

  drawPuddles(ctx, stage, t);
}

function drawPuddles(ctx, stage, t) {
  for (let i = 0; i < stage.puddles.length; i += 1) {
    const puddle = stage.puddles[i];
    ctx.fillStyle = "rgba(72, 108, 122, 0.22)";
    ctx.beginPath();
    ctx.ellipse(puddle.x, puddle.y, puddle.rx, puddle.ry, 0, 0, Math.PI * 2);
    ctx.fill();

    const shimmer = 0.35 + Math.sin(t * 1.6 + i) * 0.2;
    ctx.strokeStyle = `rgba(180, 225, 235, ${0.14 + shimmer * 0.08})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(puddle.x - 10 + Math.sin(t + i) * 8, puddle.y - 2, puddle.rx * 0.45, puddle.ry * 0.35, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawRain(ctx, stage) {
  ctx.strokeStyle = "rgba(196, 228, 238, 0.35)";
  ctx.lineWidth = 1.2;
  for (let i = 0; i < stage.rain.length; i += 1) {
    const drop = stage.rain[i];
    ctx.globalAlpha = drop.alpha;
    ctx.beginPath();
    ctx.moveTo(drop.x, drop.y);
    ctx.lineTo(drop.x - drop.length * 0.18, drop.y + drop.length);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawSplashes(ctx, stage) {
  for (let i = 0; i < stage.splashes.length; i += 1) {
    const splash = stage.splashes[i];
    const p = splash.age / splash.life;
    const alpha = (1 - p) * 0.35;
    const radius = splash.radius + p * 18;
    ctx.strokeStyle = `rgba(180, 220, 232, ${alpha})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(splash.x, splash.y, radius, radius * 0.35, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawLightning(ctx, stage) {
  const bolt = stage.lightning.active;
  if (!bolt) {
    return;
  }
  const alpha = Math.max(0, 1 - bolt.age / bolt.fade) * bolt.strength;
  ctx.strokeStyle = `rgba(225, 244, 255, ${alpha})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < bolt.points.length; i += 1) {
    const point = bolt.points[i];
    if (i === 0) {
      ctx.moveTo(point.x, point.y);
    } else {
      ctx.lineTo(point.x, point.y);
    }
  }
  ctx.stroke();
  ctx.strokeStyle = `rgba(150, 210, 255, ${alpha * 0.45})`;
  ctx.lineWidth = 7;
  ctx.stroke();
}

export function drawStage(ctx, world, t) {
  const stage = ensureStage(world);
  drawSky(ctx, t, stage.lightning);
  drawClouds(ctx, stage);
  drawLightning(ctx, stage);
  drawMountains(ctx);
  drawCliff(ctx);
  drawBridgeAndProps(ctx, stage, t);
  drawRain(ctx, stage);
  drawSplashes(ctx, stage);
}
