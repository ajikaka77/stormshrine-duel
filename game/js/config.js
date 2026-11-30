// config.js: every tunable constant for Stormshrine Duel in one default export.

const config = {
  scene: {
    width: 1280,
    height: 720,
    groundY: 600
  },
  physics: {
    gravity: 2600
  },
  round: {
    timeSeconds: 60,
    bestOf: 3
  },
  fighters: {
    startingHealth: 100,
    meterMax: 100
  },
  meter: {
    gainPerLandedHit: 18,
    gainPerBlockedHit: 8,
    gainPerReceivedHit: 10
  },
  combat: {
    chipDamageFraction: 0.2,
    parryWindowMs: 120,
    hitstopFrames: {
      light: 6,
      heavy: 10,
      throw: 14,
      counter: 14
    }
  },
  camera: {
    midpointFollowLerp: 0.12
  },
  effects: {
    shakeDecayPerSecond: 8
  },
  time: {
    slowMotionTimescale: 0.25,
    slowMotionDurationSeconds: 1.2,
    targetFps: 60,
    fixedStepSeconds: 1 / 60
  }
};

export default config;
