// fighters.js: original Stormshrine roster, movesets, and fighter state factory.

import config from "./config.js";

const FULL_METER = config.fighters.meterMax;

export const ROSTER = [
  {
    id: "nimbus",
    name: "Nimbus",
    tagline: "Ride the gale, strike like mist",
    walkSpeed: 320,
    jumpVelocity: 1150,
    weight: 0.8,
    dashSpeed: 520,
    colors: {
      body: "#8fe3d6",
      trim: "#cfd8df",
      accent: "#f7fbff"
    },
    body: {
      torsoRadius: 23,
      headRadius: 16,
      armLength: 66,
      legLength: 84,
      limbWidth: 7,
      shoulderWidth: 42,
      hipWidth: 30
    },
    moves: {
      light: {
        name: "Zephyr Lash",
        startupMs: 55,
        activeMs: 80,
        recoveryMs: 130,
        damage: 6,
        hitbox: { offsetX: 45, offsetY: -92, width: 90, height: 56, reach: 90 },
        knockback: 220,
        hardKnockdown: false,
        hitstopFrames: 6,
        shakeStrength: 4,
        meterGain: 18,
        meterCost: 0
      },
      heavy: {
        name: "Cloudsplitter",
        startupMs: 130,
        activeMs: 100,
        recoveryMs: 250,
        damage: 12,
        hitbox: { offsetX: 65, offsetY: -100, width: 130, height: 76, reach: 130 },
        knockback: 420,
        hardKnockdown: false,
        hitstopFrames: 10,
        shakeStrength: 9,
        meterGain: 18,
        meterCost: 0
      },
      special: {
        name: "Mistral Coil",
        startupMs: 190,
        activeMs: 150,
        recoveryMs: 330,
        damage: 20,
        hitbox: { offsetX: 75, offsetY: -108, width: 150, height: 120, reach: 150 },
        knockback: 520,
        hardKnockdown: false,
        hitstopFrames: 14,
        shakeStrength: 14,
        meterGain: 0,
        meterCost: FULL_METER,
        projectile: false
      },
      throw: {
        name: "Skyward Toss",
        startupMs: 70,
        activeMs: 80,
        recoveryMs: 210,
        damage: 10,
        hitbox: { offsetX: 30, offsetY: -94, width: 60, height: 68, reach: 60 },
        knockback: 300,
        hardKnockdown: true,
        hitstopFrames: 14,
        shakeStrength: 6,
        meterGain: 18,
        meterCost: 0
      }
    }
  },
  {
    id: "rampike",
    name: "Rampike",
    tagline: "Unmoving stone beneath the thunder's roar",
    walkSpeed: 190,
    jumpVelocity: 900,
    weight: 1.4,
    dashSpeed: 240,
    colors: {
      body: "#4d5158",
      trim: "#df7a36",
      accent: "#ffb070"
    },
    body: {
      torsoRadius: 34,
      headRadius: 21,
      armLength: 70,
      legLength: 76,
      limbWidth: 12,
      shoulderWidth: 66,
      hipWidth: 40
    },
    moves: {
      light: {
        name: "Stone Fist",
        startupMs: 95,
        activeMs: 100,
        recoveryMs: 190,
        damage: 8,
        hitbox: { offsetX: 50, offsetY: -90, width: 100, height: 58, reach: 100 },
        knockback: 220,
        hardKnockdown: false,
        hitstopFrames: 6,
        shakeStrength: 4,
        meterGain: 18,
        meterCost: 0
      },
      heavy: {
        name: "Avalanche Drive",
        startupMs: 210,
        activeMs: 130,
        recoveryMs: 360,
        damage: 16,
        hitbox: { offsetX: 75, offsetY: -98, width: 150, height: 84, reach: 150 },
        knockback: 420,
        hardKnockdown: false,
        hitstopFrames: 10,
        shakeStrength: 9,
        meterGain: 18,
        meterCost: 0
      },
      special: {
        name: "Thunderroot Slam",
        startupMs: 290,
        activeMs: 170,
        recoveryMs: 430,
        damage: 26,
        hitbox: { offsetX: 85, offsetY: -102, width: 170, height: 100, reach: 170 },
        knockback: 520,
        hardKnockdown: false,
        hitstopFrames: 14,
        shakeStrength: 14,
        meterGain: 0,
        meterCost: FULL_METER,
        projectile: false
      },
      throw: {
        name: "Mountain Breaker",
        startupMs: 120,
        activeMs: 90,
        recoveryMs: 280,
        damage: 10,
        hitbox: { offsetX: 30, offsetY: -88, width: 60, height: 72, reach: 60 },
        knockback: 300,
        hardKnockdown: true,
        hitstopFrames: 14,
        shakeStrength: 6,
        meterGain: 18,
        meterCost: 0
      }
    }
  },
  {
    id: "gale",
    name: "Gale",
    tagline: "Split the storm with a tide",
    walkSpeed: 260,
    jumpVelocity: 1000,
    weight: 1.0,
    dashSpeed: 380,
    colors: {
      body: "#3f78b8",
      trim: "#3fae94",
      accent: "#b9f0e4"
    },
    body: {
      torsoRadius: 27,
      headRadius: 18,
      armLength: 78,
      legLength: 88,
      limbWidth: 9,
      shoulderWidth: 48,
      hipWidth: 32
    },
    moves: {
      light: {
        name: "Reed Stab",
        startupMs: 70,
        activeMs: 90,
        recoveryMs: 160,
        damage: 7,
        hitbox: { offsetX: 55, offsetY: -92, width: 110, height: 56, reach: 110 },
        knockback: 220,
        hardKnockdown: false,
        hitstopFrames: 6,
        shakeStrength: 4,
        meterGain: 18,
        meterCost: 0
      },
      heavy: {
        name: "Spear Sweep",
        startupMs: 165,
        activeMs: 115,
        recoveryMs: 290,
        damage: 14,
        hitbox: { offsetX: 72, offsetY: -100, width: 145, height: 78, reach: 145 },
        knockback: 420,
        hardKnockdown: false,
        hitstopFrames: 10,
        shakeStrength: 9,
        meterGain: 18,
        meterCost: 0
      },
      special: {
        name: "Tidecutter",
        startupMs: 230,
        activeMs: 700,
        recoveryMs: 320,
        damage: 22,
        hitbox: { offsetX: 60, offsetY: -102, width: 120, height: 48, reach: 120 },
        knockback: 520,
        hardKnockdown: false,
        hitstopFrames: 14,
        shakeStrength: 14,
        meterGain: 0,
        meterCost: FULL_METER,
        projectile: true,
        projectileSpeed: 640,
        projectileLifeMs: 700
      },
      throw: {
        name: "Windward Throw",
        startupMs: 80,
        activeMs: 80,
        recoveryMs: 220,
        damage: 10,
        hitbox: { offsetX: 30, offsetY: -92, width: 60, height: 68, reach: 60 },
        knockback: 300,
        hardKnockdown: true,
        hitstopFrames: 14,
        shakeStrength: 6,
        meterGain: 18,
        meterCost: 0
      }
    }
  },
  {
    id: "wicket",
    name: "Wicket",
    tagline: "Rise on the wind, never fall",
    walkSpeed: 280,
    jumpVelocity: 1050,
    weight: 1.0,
    dashSpeed: 420,
    colors: {
      body: "#6d8d4e",
      trim: "#b08a4f",
      accent: "#e3c27a"
    },
    body: {
      torsoRadius: 26,
      headRadius: 18,
      armLength: 64,
      legLength: 86,
      limbWidth: 9,
      shoulderWidth: 46,
      hipWidth: 32
    },
    moves: {
      light: {
        name: "Moss Jab",
        startupMs: 65,
        activeMs: 85,
        recoveryMs: 150,
        damage: 7,
        hitbox: { offsetX: 47, offsetY: -92, width: 95, height: 56, reach: 95 },
        knockback: 220,
        hardKnockdown: false,
        hitstopFrames: 6,
        shakeStrength: 4,
        meterGain: 18,
        meterCost: 0
      },
      heavy: {
        name: "Bramble Kick",
        startupMs: 155,
        activeMs: 105,
        recoveryMs: 275,
        damage: 13,
        hitbox: { offsetX: 67, offsetY: -98, width: 135, height: 78, reach: 135 },
        knockback: 420,
        hardKnockdown: false,
        hitstopFrames: 10,
        shakeStrength: 9,
        meterGain: 18,
        meterCost: 0
      },
      special: {
        name: "Stormrise Uppercut",
        startupMs: 185,
        activeMs: 160,
        recoveryMs: 350,
        damage: 24,
        hitbox: { offsetX: 55, offsetY: -132, width: 110, height: 190, reach: 110 },
        knockback: 520,
        hardKnockdown: false,
        hitstopFrames: 14,
        shakeStrength: 14,
        meterGain: 0,
        meterCost: FULL_METER,
        projectile: false
      },
      throw: {
        name: "Root Toss",
        startupMs: 75,
        activeMs: 85,
        recoveryMs: 215,
        damage: 10,
        hitbox: { offsetX: 30, offsetY: -92, width: 60, height: 68, reach: 60 },
        knockback: 300,
        hardKnockdown: true,
        hitstopFrames: 14,
        shakeStrength: 6,
        meterGain: 18,
        meterCost: 0
      }
    }
  }
];

function emptyInput() {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    light: false,
    heavy: false,
    block: false,
    throw: false,
    special: false
  };
}

export function makeFighter(index, playerNumber, x, facing) {
  let def = null;
  if (typeof index === "string") {
    def = ROSTER.find((fighter) => fighter.id === index) || null;
  } else if (Number.isInteger(index) && index >= 0 && index < ROSTER.length) {
    def = ROSTER[index];
  }
  if (!def) {
    throw new Error("Unknown fighter index: " + index);
  }

  const player = playerNumber === 2 ? 2 : 1;
  const startX = Number.isFinite(x) ? x : (player === 2 ? 960 : 320);
  const startFacing = facing === -1 ? -1 : 1;

  return {
    def,
    playerNumber: player,
    x: startX,
    y: config.scene.groundY,
    vx: 0,
    vy: 0,
    facing: startFacing,
    health: config.fighters.startingHealth,
    meter: 0,
    state: "idle",
    stateTimer: 0,
    currentMove: null,
    currentMoveData: null,
    moveElapsedMs: 0,
    movePhase: null,
    hasHitThisAttack: false,
    parryArmedAt: -Infinity,
    hitstopFrames: 0,
    trail: [],
    grounded: true,
    crouching: false,
    projectile: null,
    timeMs: 0,
    world: null,
    inputPrev: emptyInput(),
    ko: false,
    koEmitted: false
  };
}
