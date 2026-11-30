// audio.js: WebAudio synthesizer for hits, UI, and storm ambience.

let context = null;
let master = null;
let ambience = null;
let muted = false;
let unlocked = false;

function ensureContext() {
  if (context) {
    return context;
  }
  const AudioContextClass = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AudioContextClass) {
    return null;
  }
  context = new AudioContextClass();
  master = context.createGain();
  master.gain.value = muted ? 0 : 0.7;
  master.connect(context.destination);
  return context;
}

function now() {
  return context ? context.currentTime : 0;
}

function makeGain(value) {
  const gain = context.createGain();
  gain.gain.value = value;
  gain.connect(master);
  return gain;
}

function playTone(freqStart, freqEnd, duration, type, gainValue, when) {
  const osc = context.createOscillator();
  const gain = makeGain(gainValue);
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, when);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), when + duration);
  }
  gain.gain.setValueAtTime(gainValue, when);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
  osc.connect(gain);
  osc.start(when);
  osc.stop(when + duration + 0.02);
}

function playNoise(duration, gainValue, when, filterType, filterFreq, filterEndFreq) {
  const bufferSize = Math.max(1, Math.floor(context.sampleRate * duration));
  const buffer = context.createBuffer(1, bufferSize, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = filterType || "lowpass";
  filter.frequency.setValueAtTime(filterFreq || 1200, when);
  if (filterEndFreq) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, filterEndFreq), when + duration);
  }
  const gain = makeGain(gainValue);
  gain.gain.setValueAtTime(gainValue, when);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
  source.connect(filter);
  filter.connect(gain);
  source.start(when);
  source.stop(when + duration + 0.02);
}

function startAmbience() {
  if (!context || ambience) {
    return;
  }
  const bufferSize = context.sampleRate * 2;
  const buffer = context.createBuffer(1, bufferSize, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 750;
  filter.Q.value = 0.7;
  const gain = context.createGain();
  gain.gain.value = 0.028;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start();
  ambience = { source, gain, filter };
}

export function init() {
  const ctx = ensureContext();
  if (!ctx) {
    return null;
  }
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
  unlocked = true;
  startAmbience();
  return ctx;
}

export function setMuted(value) {
  muted = !!value;
  if (master) {
    master.gain.value = muted ? 0 : 0.7;
  }
}

export function toggleMuted() {
  setMuted(!muted);
  return muted;
}

export function play(name) {
  if (!unlocked) {
    init();
  }
  if (!context || !master || context.state === "suspended") {
    if (context && context.state === "suspended") {
      context.resume().catch(() => {});
    }
    if (!context) {
      return;
    }
  }

  const t = now() + 0.01;

  if (name === "hit" || name === "hitHeavy") {
    const heavy = name === "hitHeavy";
    playTone(heavy ? 170 : 180, 60, heavy ? 0.14 : 0.11, "sine", heavy ? 0.18 : 0.14, t);
    playNoise(heavy ? 0.09 : 0.07, heavy ? 0.08 : 0.06, t, "lowpass", 900, 220);
  } else if (name === "clink" || name === "block") {
    playTone(1200, 760, 0.06, "square", 0.045, t);
    playTone(1800, 1100, 0.04, "triangle", 0.02, t + 0.005);
  } else if (name === "parry") {
    playTone(880, 880, 0.18, "sine", 0.045, t);
    playTone(1320, 1320, 0.24, "sine", 0.035, t + 0.05);
  } else if (name === "whoosh" || name === "attack") {
    playNoise(0.14, 0.06, t, "bandpass", 500, 2200);
  } else if (name === "ko") {
    playTone(96, 42, 1.1, "sine", 0.2, t);
    playTone(144, 54, 0.9, "triangle", 0.05, t);
  } else if (name === "jump") {
    playTone(180, 420, 0.11, "sine", 0.05, t);
  } else if (name === "uiMove") {
    playTone(420, 520, 0.05, "triangle", 0.025, t);
  } else if (name === "uiConfirm" || name === "confirm") {
    playTone(520, 660, 0.07, "triangle", 0.03, t);
    playTone(780, 920, 0.09, "sine", 0.02, t + 0.04);
  } else if (name === "round") {
    playTone(300, 220, 0.3, "sine", 0.05, t);
  }
}
