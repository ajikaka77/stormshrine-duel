// effects.js: particles, easing helpers, camera shake, and hitstop controls.

export function easeOutCubic(x) {
  const t = Math.max(0, Math.min(1, x));
  return 1 - Math.pow(1 - t, 3);
}

export function easeOutBack(x) {
  const t = Math.max(0, Math.min(1, x));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export function easeInOutQuad(x) {
  const t = Math.max(0, Math.min(1, x));
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

const KIND_CONFIG = {
  spark: { pool: 120, life: 0.22 },
  ember: { pool: 48, life: 0.9 },
  rainSplash: { pool: 80, life: 0.5 },
  dust: { pool: 72, life: 0.55 },
  petal: { pool: 80, life: 0.7 }
};

function createParticle(kind) {
  return {
    active: false,
    kind,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    age: 0,
    life: 1,
    size: 1,
    rotation: 0,
    vr: 0,
    color: "#ffffff",
    alpha: 1
  };
}

function initParticle(particle, kind, x, y, opts) {
  const options = opts || {};
  particle.active = true;
  particle.kind = kind;
  particle.x = x;
  particle.y = y;
  particle.age = 0;
  particle.life = options.life || KIND_CONFIG[kind].life;
  particle.rotation = options.rotation || Math.random() * Math.PI * 2;
  particle.vr = options.vr || 0;
  particle.alpha = options.alpha || 1;

  if (kind === "spark") {
    const angle = options.angle !== undefined ? options.angle : Math.random() * Math.PI * 2;
    const speed = options.speed !== undefined ? options.speed : 120 + Math.random() * 260;
    particle.vx = Math.cos(angle) * speed;
    particle.vy = Math.sin(angle) * speed;
    particle.size = options.size || 5 + Math.random() * 6;
    particle.color = options.color || "#fff4bf";
    particle.life = options.life || 0.12 + Math.random() * 0.16;
  } else if (kind === "ember") {
    particle.vx = options.vx !== undefined ? options.vx : (Math.random() - 0.5) * 22;
    particle.vy = options.vy !== undefined ? options.vy : -24 - Math.random() * 30;
    particle.size = options.size || 2 + Math.random() * 2.5;
    particle.color = options.color || "#ffbf66";
    particle.life = options.life || 0.7 + Math.random() * 0.45;
  } else if (kind === "rainSplash") {
    particle.vx = 0;
    particle.vy = 0;
    particle.size = options.size || 3 + Math.random() * 5;
    particle.color = options.color || "rgba(170, 220, 235, 1)";
    particle.life = options.life || 0.28 + Math.random() * 0.28;
  } else if (kind === "dust") {
    particle.vx = options.vx !== undefined ? options.vx : (Math.random() - 0.5) * 90;
    particle.vy = options.vy !== undefined ? options.vy : -25 - Math.random() * 55;
    particle.size = options.size || 8 + Math.random() * 14;
    particle.color = options.color || "rgba(140, 156, 164, 1)";
    particle.life = options.life || 0.35 + Math.random() * 0.35;
  } else if (kind === "petal") {
    particle.vx = options.vx !== undefined ? options.vx : (Math.random() - 0.5) * 160;
    particle.vy = options.vy !== undefined ? options.vy : -60 - Math.random() * 120;
    particle.size = options.size || 4 + Math.random() * 5;
    particle.vr = options.vr !== undefined ? options.vr : (Math.random() - 0.5) * 8;
    particle.color = options.color || "#9fd8ff";
    particle.life = options.life || 0.45 + Math.random() * 0.35;
  } else {
    particle.vx = options.vx || 0;
    particle.vy = options.vy || 0;
    particle.size = options.size || 3;
    particle.color = options.color || "#ffffff";
  }
}

export class Particles {
  constructor() {
    this.pools = {};
    const kinds = Object.keys(KIND_CONFIG);
    for (let i = 0; i < kinds.length; i += 1) {
      const kind = kinds[i];
      const size = KIND_CONFIG[kind].pool;
      const pool = new Array(size);
      for (let j = 0; j < size; j += 1) {
        pool[j] = createParticle(kind);
      }
      this.pools[kind] = { items: pool, cursor: 0 };
    }
  }

  spawn(kind, x, y, opts) {
    const pool = this.pools[kind];
    if (!pool) {
      return null;
    }
    const items = pool.items;
    for (let i = 0; i < items.length; i += 1) {
      const index = (pool.cursor + i) % items.length;
      const particle = items[index];
      if (!particle.active) {
        pool.cursor = (index + 1) % items.length;
        initParticle(particle, kind, x, y, opts);
        return particle;
      }
    }
    const particle = items[pool.cursor];
    pool.cursor = (pool.cursor + 1) % items.length;
    initParticle(particle, kind, x, y, opts);
    return particle;
  }

  update(dt) {
    const step = Math.max(0, dt || 0);
    const kinds = Object.keys(this.pools);
    for (let k = 0; k < kinds.length; k += 1) {
      const items = this.pools[kinds[k]].items;
      for (let i = 0; i < items.length; i += 1) {
        const p = items[i];
        if (!p.active) {
          continue;
        }
        p.age += step;
        if (p.age >= p.life) {
          p.active = false;
          continue;
        }
        if (p.kind === "spark") {
          p.x += p.vx * step;
          p.y += p.vy * step;
          p.vx *= Math.max(0, 1 - 7 * step);
          p.vy *= Math.max(0, 1 - 7 * step);
        } else if (p.kind === "ember") {
          p.x += p.vx * step + Math.sin(p.age * 8 + p.rotation) * 6 * step;
          p.y += p.vy * step;
          p.vx *= Math.max(0, 1 - 0.6 * step);
        } else if (p.kind === "rainSplash") {
          // Expanding ring only, position stays fixed.
        } else if (p.kind === "dust") {
          p.x += p.vx * step;
          p.y += p.vy * step;
          p.vx *= Math.max(0, 1 - 1.8 * step);
          p.vy += 35 * step;
        } else if (p.kind === "petal") {
          p.x += p.vx * step;
          p.y += p.vy * step;
          p.vy += 180 * step;
          p.rotation += p.vr * step;
          p.vx *= Math.max(0, 1 - 0.8 * step);
        }
      }
    }
  }

  draw(ctx) {
    const kinds = Object.keys(this.pools);
    for (let k = 0; k < kinds.length; k += 1) {
      const items = this.pools[kinds[k]].items;
      for (let i = 0; i < items.length; i += 1) {
        const p = items[i];
        if (!p.active) {
          continue;
        }
        const t = clamp(p.age / p.life, 0, 1);
        if (p.kind === "spark") {
          const alpha = (1 - t) * p.alpha;
          ctx.strokeStyle = p.color;
          ctx.globalAlpha = alpha;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(p.x - p.size, p.y);
          ctx.lineTo(p.x + p.size, p.y);
          ctx.moveTo(p.x, p.y - p.size);
          ctx.lineTo(p.x, p.y + p.size);
          ctx.stroke();
          ctx.globalAlpha = 1;
        } else if (p.kind === "ember") {
          const alpha = (1 - easeOutCubic(t)) * 0.8;
          ctx.fillStyle = p.color;
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1 - t * 0.35), 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        } else if (p.kind === "rainSplash") {
          const alpha = (1 - t) * 0.45;
          const radius = p.size + t * 18;
          ctx.strokeStyle = "rgba(175, 225, 238, " + alpha + ")";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, radius, radius * 0.35, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.kind === "dust") {
          const alpha = (1 - t) * 0.28;
          ctx.fillStyle = "rgba(145, 160, 170, " + alpha + ")";
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (0.7 + t * 0.7), 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === "petal") {
          const alpha = (1 - t) * 0.85;
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size * 0.5, -p.size * 1.4, p.size, p.size * 2.8);
          ctx.restore();
        }
      }
    }
  }
}

export class Camera {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.shake = 0;
  }

  addShake(strength) {
    const amount = Math.max(0, Number(strength) || 0);
    this.shake = Math.min(30, Math.max(this.shake, amount));
  }

  apply(ctx) {
    const shakeX = (Math.random() * 2 - 1) * this.shake;
    const shakeY = (Math.random() * 2 - 1) * this.shake;
    ctx.translate(this.x + shakeX, this.y + shakeY);
  }

  update(dt) {
    const step = Math.max(0, dt || 0);
    const decay = Math.max(0, 1 - 8 * step);
    this.shake *= decay;
    if (this.shake < 0.2) {
      this.shake = 0;
    }
  }
}

export class Hitstop {
  constructor() {
    this.frames = 0;
  }

  set(frames) {
    const value = Math.max(0, Math.floor(Number(frames) || 0));
    this.frames = Math.max(this.frames, value);
  }

  active() {
    return this.frames > 0;
  }

  tick() {
    if (this.frames > 0) {
      this.frames -= 1;
      return true;
    }
    return false;
  }
}
