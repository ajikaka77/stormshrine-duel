// input.js: keyboard state, edge presses, and control mappings for both players.

const ACTIONS = ["left", "right", "up", "down", "light", "heavy", "block", "throw"];

const BINDINGS = {
  KeyA: [{ player: "p1", action: "left" }],
  KeyD: [{ player: "p1", action: "right" }],
  KeyW: [{ player: "p1", action: "up" }],
  KeyS: [{ player: "p1", action: "down" }],
  KeyJ: [{ player: "p1", action: "light" }],
  KeyK: [{ player: "p1", action: "heavy" }],
  KeyL: [{ player: "p1", action: "block" }],
  KeyI: [{ player: "p1", action: "throw" }],
  ArrowLeft: [{ player: "p2", action: "left" }],
  ArrowRight: [{ player: "p2", action: "right" }],
  ArrowUp: [{ player: "p2", action: "up" }],
  ArrowDown: [{ player: "p2", action: "down" }],
  Numpad1: [{ player: "p2", action: "light" }],
  Numpad2: [{ player: "p2", action: "heavy" }],
  Numpad3: [{ player: "p2", action: "block" }],
  Numpad0: [{ player: "p2", action: "throw" }],
  NumpadEnter: [{ player: "p2", action: "throw" }],
  KeyNumpadEnter: [{ player: "p2", action: "throw" }]
};

function createState() {
  const state = {};
  for (const action of ACTIONS) {
    state[action] = false;
  }
  return state;
}

const players = {
  p1: createState(),
  p2: createState()
};

const previous = {
  p1: createState(),
  p2: createState()
};

const latched = {
  p1: createState(),
  p2: createState()
};

const heldKeys = new Set();
let initialized = false;

function isGameKey(code) {
  return code.startsWith("Arrow") || code.startsWith("Numpad") || code === "KeyNumpadEnter";
}

function setActionFromHeldKeys(playerName, action) {
  let isHeld = false;
  for (const code of heldKeys) {
    const bindings = BINDINGS[code];
    if (!bindings) {
      continue;
    }
    for (const binding of bindings) {
      if (binding.player === playerName && binding.action === action) {
        isHeld = true;
        break;
      }
    }
    if (isHeld) {
      break;
    }
  }
  players[playerName][action] = isHeld;
}

function onKeyDown(event) {
  if (isGameKey(event.code)) {
    event.preventDefault();
  }
  const bindings = BINDINGS[event.code];
  if (!bindings) {
    return;
  }
  const wasHeld = heldKeys.has(event.code);
  heldKeys.add(event.code);
  for (const binding of bindings) {
    players[binding.player][binding.action] = true;
    if (!wasHeld) {
      latched[binding.player][binding.action] = true;
    }
  }
}

function onKeyUp(event) {
  if (isGameKey(event.code)) {
    event.preventDefault();
  }
  const bindings = BINDINGS[event.code];
  if (!bindings) {
    return;
  }
  heldKeys.delete(event.code);
  for (const binding of bindings) {
    setActionFromHeldKeys(binding.player, binding.action);
  }
}

function releaseAll() {
  heldKeys.clear();
  for (const playerName of ["p1", "p2"]) {
    for (const action of ACTIONS) {
      players[playerName][action] = false;
      latched[playerName][action] = false;
    }
  }
}

function init() {
  if (initialized) {
    return;
  }
  initialized = true;
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", releaseAll);
}

function poll() {
  const states = [players.p1, players.p2];
  states.p1 = players.p1;
  states.p2 = players.p2;
  return states;
}

function normalizePlayer(player) {
  if (player === players.p1 || player === 1 || player === 0 || player === "p1" || player === "player1" || player === "one") {
    return "p1";
  }
  if (player === players.p2 || player === 2 || player === "p2" || player === "player2" || player === "two") {
    return "p2";
  }
  return null;
}

function pressed(player, action) {
  const playerName = normalizePlayer(player);
  if (!playerName || !ACTIONS.includes(action)) {
    return false;
  }
  return !!previous[playerName][action];
}

function snapshot() {
  for (const playerName of ["p1", "p2"]) {
    for (const action of ACTIONS) {
      previous[playerName][action] = latched[playerName][action];
      latched[playerName][action] = false;
    }
  }
}

const input = {
  init,
  poll,
  pressed,
  snapshot
};

export default input;
