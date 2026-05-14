const yearEl = document.querySelector("#year");
const visitorCounterEl = document.querySelector("#visitor-counter");
const todayLabelEl = document.querySelector("#today-label");

const platformCanvas = document.querySelector("#platformer-canvas");
const platformCtx = platformCanvas.getContext("2d");
const dodgeCanvas = document.querySelector("#dodger-canvas");
const dodgeCtx = dodgeCanvas.getContext("2d");

const platformHud = {
  score: document.querySelector("#platform-score"),
  lives: document.querySelector("#platform-lives"),
  level: document.querySelector("#platform-level"),
  message: document.querySelector("#platform-message"),
};

const dodgeHud = {
  score: document.querySelector("#dodge-score"),
  best: document.querySelector("#dodge-best"),
  speed: document.querySelector("#dodge-speed"),
  message: document.querySelector("#dodge-message"),
};

const guestbookForm = document.querySelector("#guestbook-form");
const guestbookList = document.querySelector("#guestbook-list");

const keys = {
  left: false,
  right: false,
  jump: false,
  dodgeLeft: false,
  dodgeRight: false,
};

const guestbookStorageKey = "retro-palace-guestbook";
const counterStorageKey = "retro-palace-counter";
const dodgeBestStorageKey = "retro-palace-dodge-best";

const platformState = {
  running: false,
  frameId: 0,
  score: 0,
  lives: 3,
  level: 1,
  message: "Pret",
  lastTime: 0,
  player: null,
  collectibles: [],
  enemies: [],
  platforms: [],
  goal: null,
};

const dodgeState = {
  running: false,
  frameId: 0,
  score: 0,
  best: Number(localStorage.getItem(dodgeBestStorageKey) || "0"),
  spawnTimer: 0,
  speed: 1,
  lastTime: 0,
  player: null,
  meteors: [],
  message: "Pret",
};

document.addEventListener("DOMContentLoaded", () => {
  setCurrentYear();
  setupVisitorCounter();
  registerGlobalControls();
  setupPlatformer();
  setupDodger();
  setupGuestbook();
  registerServiceWorker();
});

function setCurrentYear() {
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

  if (todayLabelEl) {
    todayLabelEl.textContent = new Date().toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  }
}

function setupVisitorCounter() {
  const storedValue = Number(localStorage.getItem(counterStorageKey) || "0");
  const baseValue = storedValue > 0 ? storedValue : 182640;
  const nextValue = baseValue + Math.floor(Math.random() * 7) + 1;
  localStorage.setItem(counterStorageKey, String(nextValue));

  if (visitorCounterEl) {
    visitorCounterEl.textContent = nextValue.toString().padStart(6, "0");
  }
}

function registerGlobalControls() {
  document.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();

    if (key === "arrowleft" || key === "a" || key === "q") {
      keys.left = true;
      keys.dodgeLeft = true;
    }

    if (key === "arrowright" || key === "d") {
      keys.right = true;
      keys.dodgeRight = true;
    }

    if (key === "arrowup" || key === "w" || key === " " || key === "z") {
      keys.jump = true;
      if (["arrowup", " ", "w", "z"].includes(key)) {
        event.preventDefault();
      }
    }
  });

  document.addEventListener("keyup", (event) => {
    const key = event.key.toLowerCase();

    if (key === "arrowleft" || key === "a" || key === "q") {
      keys.left = false;
      keys.dodgeLeft = false;
    }

    if (key === "arrowright" || key === "d") {
      keys.right = false;
      keys.dodgeRight = false;
    }

    if (key === "arrowup" || key === "w" || key === " " || key === "z") {
      keys.jump = false;
    }
  });

  document.querySelector("#platform-start").addEventListener("click", startPlatformer);
  document.querySelector("#platform-reset").addEventListener("click", resetPlatformer);
  document.querySelector("#dodger-start").addEventListener("click", startDodger);
  document.querySelector("#dodger-reset").addEventListener("click", resetDodger);

  bindPressButton("[data-platform-control='left']", () => {
    keys.left = true;
  }, () => {
    keys.left = false;
  });

  bindPressButton("[data-platform-control='right']", () => {
    keys.right = true;
  }, () => {
    keys.right = false;
  });

  bindPressButton("[data-platform-control='jump']", () => {
    keys.jump = true;
  }, () => {
    keys.jump = false;
  });

  bindPressButton("[data-dodger-control='left']", () => {
    keys.dodgeLeft = true;
  }, () => {
    keys.dodgeLeft = false;
  });

  bindPressButton("[data-dodger-control='right']", () => {
    keys.dodgeRight = true;
  }, () => {
    keys.dodgeRight = false;
  });
}

function bindPressButton(selector, onPress, onRelease) {
  const button = document.querySelector(selector);

  if (!button) {
    return;
  }

  const release = () => {
    onRelease();
  };

  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    onPress();
  });

  ["pointerup", "pointerleave", "pointercancel"].forEach((eventName) => {
    button.addEventListener(eventName, release);
  });
}

function setupPlatformer() {
  resetPlatformer();
  drawPlatformer();
}

function resetPlatformer() {
  cancelAnimationFrame(platformState.frameId);
  platformState.running = false;
  platformState.score = 0;
  platformState.lives = 3;
  platformState.level = 1;
  platformState.message = "Pret";
  platformState.lastTime = 0;
  buildPlatformLevel();
  updatePlatformHud();
  drawPlatformer();
}

function startPlatformer() {
  if (platformState.running) {
    return;
  }

  if (dodgeState.running) {
    endDodgerGame("Pause");
  }

  platformState.running = true;
  platformState.message = "En jeu";
  platformState.lastTime = 0;
  updatePlatformHud();
  platformState.frameId = requestAnimationFrame(platformLoop);
}

function buildPlatformLevel() {
  const levelBoost = platformState.level - 1;

  platformState.player = {
    x: 52,
    y: 260,
    w: 28,
    h: 38,
    vx: 0,
    vy: 0,
    onGround: false,
    colorHat: "#ff5252",
    colorBody: "#2b66ff",
  };

  platformState.platforms = [
    { x: 0, y: 320, w: 640, h: 40, color: "#1e8732" },
    { x: 98, y: 252, w: 96, h: 16, color: "#b56a2f" },
    { x: 240, y: 210, w: 112, h: 16, color: "#b56a2f" },
    { x: 402, y: 170, w: 92, h: 16, color: "#b56a2f" },
    { x: 506, y: 240, w: 88, h: 16, color: "#b56a2f" },
  ];

  platformState.collectibles = [
    { x: 132, y: 220, collected: false },
    { x: 280, y: 178, collected: false },
    { x: 434, y: 138, collected: false },
    { x: 542, y: 208, collected: false },
  ];

  platformState.enemies = [
    { x: 170, y: 298, w: 24, h: 18, dir: 1, speed: 1.2 + levelBoost * 0.18, minX: 92, maxX: 228 },
    { x: 446, y: 148, w: 24, h: 18, dir: -1, speed: 1.4 + levelBoost * 0.2, minX: 398, maxX: 470 },
  ];

  platformState.goal = { x: 586, y: 128, w: 18, h: 112 };
}

function platformLoop(timestamp) {
  if (!platformState.running) {
    return;
  }

  const delta = Math.min((timestamp - platformState.lastTime) / 16.67 || 1, 1.5);
  platformState.lastTime = timestamp;

  updatePlatformer(delta);
  drawPlatformer();
  platformState.frameId = requestAnimationFrame(platformLoop);
}

function updatePlatformer(delta) {
  const player = platformState.player;
  player.vx = 0;

  if (keys.left) {
    player.vx = -3.3;
  }

  if (keys.right) {
    player.vx = 3.3;
  }

  if (keys.jump && player.onGround) {
    player.vy = -9.9;
    player.onGround = false;
  }

  player.vy += 0.48 * delta;
  player.x += player.vx * delta;

  if (player.x < 0) {
    player.x = 0;
  }

  if (player.x + player.w > platformCanvas.width) {
    player.x = platformCanvas.width - player.w;
  }

  player.y += player.vy * delta;
  player.onGround = false;

  platformState.platforms.forEach((platform) => {
    const wasAbove = player.y + player.h - player.vy * delta <= platform.y;
    const overlapsX = player.x + player.w > platform.x && player.x < platform.x + platform.w;
    const overlapsY = player.y + player.h >= platform.y && player.y + player.h <= platform.y + platform.h + 12;

    if (player.vy >= 0 && overlapsX && overlapsY && wasAbove) {
      player.y = platform.y - player.h;
      player.vy = 0;
      player.onGround = true;
    }
  });

  platformState.enemies.forEach((enemy) => {
    enemy.x += enemy.speed * enemy.dir * delta;

    if (enemy.x <= enemy.minX || enemy.x + enemy.w >= enemy.maxX) {
      enemy.dir *= -1;
      enemy.x = clamp(enemy.x, enemy.minX, enemy.maxX - enemy.w);
    }

    if (rectsOverlap(player, enemy)) {
      losePlatformLife();
    }
  });

  platformState.collectibles.forEach((item) => {
    if (!item.collected && rectsOverlap(player, { x: item.x, y: item.y, w: 16, h: 16 })) {
      item.collected = true;
      platformState.score += 250;
      platformState.message = "Disquette recuperee";
      updatePlatformHud();
    }
  });

  if (player.y > platformCanvas.height + 40) {
    losePlatformLife();
  }

  if (rectsOverlap(player, platformState.goal)) {
    platformState.score += 1000;
    platformState.level += 1;
    platformState.message = "Niveau termine";
    buildPlatformLevel();
    updatePlatformHud();
  }
}

function losePlatformLife() {
  platformState.lives -= 1;

  if (platformState.lives <= 0) {
    platformState.running = false;
    platformState.message = "Game over";
    updatePlatformHud();
    drawPlatformer();
    return;
  }

  platformState.message = "Aie ! Encore une chance";
  const level = platformState.level;
  const score = platformState.score;
  buildPlatformLevel();
  platformState.level = level;
  platformState.score = score;
  updatePlatformHud();
}

function updatePlatformHud() {
  platformHud.score.textContent = platformState.score;
  platformHud.lives.textContent = platformState.lives;
  platformHud.level.textContent = platformState.level;
  platformHud.message.textContent = platformState.message;
}

function drawPlatformer() {
  const ctx = platformCtx;
  ctx.clearRect(0, 0, platformCanvas.width, platformCanvas.height);

  drawPixelSky(ctx, platformCanvas.width, platformCanvas.height, ["#6ed6ff", "#3f80f6"]);
  drawPixelSun(ctx, 84, 70, 28, "#ffd456");

  platformState.platforms.forEach((platform) => {
    ctx.fillStyle = platform.color;
    ctx.fillRect(platform.x, platform.y, platform.w, platform.h);

    if (platform.y !== 320) {
      ctx.fillStyle = "#7b3f15";
      ctx.fillRect(platform.x, platform.y + 10, platform.w, 6);
    } else {
      ctx.fillStyle = "#8a4e18";
      for (let x = platform.x; x < platform.x + platform.w; x += 24) {
        ctx.fillRect(x, platform.y + 8, 16, 8);
      }
    }
  });

  platformState.collectibles.forEach((item) => {
    if (item.collected) {
      return;
    }

    ctx.fillStyle = "#ffe787";
    ctx.fillRect(item.x, item.y, 16, 16);
    ctx.fillStyle = "#ff6d00";
    ctx.fillRect(item.x + 5, item.y + 4, 6, 8);
  });

  const goal = platformState.goal;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(goal.x, goal.y, 4, goal.h);
  ctx.fillStyle = "#ff4b71";
  ctx.fillRect(goal.x + 4, goal.y, 18, 16);
  ctx.fillStyle = "#fff0f5";
  ctx.fillRect(goal.x + 8, goal.y + 3, 6, 6);

  platformState.enemies.forEach((enemy) => {
    ctx.fillStyle = "#ff744f";
    ctx.fillRect(enemy.x, enemy.y, enemy.w, enemy.h);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(enemy.x + 4, enemy.y + 4, 4, 4);
    ctx.fillRect(enemy.x + 16, enemy.y + 4, 4, 4);
    ctx.fillStyle = "#511212";
    ctx.fillRect(enemy.x + 4, enemy.y + 12, 16, 4);
  });

  drawPlayer(ctx, platformState.player);

  if (!platformState.running) {
    const title =
      platformState.message === "Game over"
        ? "Game over"
        : platformState.message === "Pause"
          ? "Partie en pause"
          : "Appuie sur Lancer la partie";
    const subtitle =
      platformState.message === "Game over"
        ? "Recommence pour battre le score"
        : platformState.message === "Pause"
          ? "Turbo Dodge a repris la main sur le clavier"
          : "Le plombier attend dans la salle d'arcade";
    drawOverlay(ctx, title, subtitle);
  }
}

function drawPlayer(ctx, player) {
  ctx.fillStyle = player.colorHat;
  ctx.fillRect(player.x + 4, player.y, 20, 8);
  ctx.fillRect(player.x + 2, player.y + 8, 24, 4);
  ctx.fillStyle = "#f8d7b4";
  ctx.fillRect(player.x + 8, player.y + 12, 12, 10);
  ctx.fillStyle = player.colorBody;
  ctx.fillRect(player.x + 6, player.y + 22, 16, 12);
  ctx.fillStyle = "#7a3f1b";
  ctx.fillRect(player.x + 6, player.y + 34, 6, 4);
  ctx.fillRect(player.x + 16, player.y + 34, 6, 4);
}

function setupDodger() {
  resetDodger();
  drawDodger();
}

function resetDodger() {
  cancelAnimationFrame(dodgeState.frameId);
  dodgeState.running = false;
  dodgeState.score = 0;
  dodgeState.spawnTimer = 0;
  dodgeState.speed = 1;
  dodgeState.lastTime = 0;
  dodgeState.meteors = [];
  dodgeState.player = {
    x: dodgeCanvas.width / 2 - 20,
    y: dodgeCanvas.height - 44,
    w: 40,
    h: 24,
  };
  dodgeState.message = "Pret";
  updateDodgerHud();
  drawDodger();
}

function startDodger() {
  if (dodgeState.running) {
    return;
  }

  if (platformState.running) {
    cancelAnimationFrame(platformState.frameId);
    platformState.running = false;
    platformState.message = "Pause";
    updatePlatformHud();
    drawPlatformer();
  }

  dodgeState.running = true;
  dodgeState.message = "Survie";
  dodgeState.lastTime = 0;
  updateDodgerHud();
  dodgeState.frameId = requestAnimationFrame(dodgerLoop);
}

function dodgerLoop(timestamp) {
  if (!dodgeState.running) {
    return;
  }

  const delta = Math.min((timestamp - dodgeState.lastTime) / 16.67 || 1, 1.5);
  dodgeState.lastTime = timestamp;

  updateDodger(delta);
  drawDodger();
  dodgeState.frameId = requestAnimationFrame(dodgerLoop);
}

function updateDodger(delta) {
  const player = dodgeState.player;
  const moveSpeed = 4.8 + dodgeState.speed * 0.35;

  if (keys.dodgeLeft) {
    player.x -= moveSpeed * delta;
  }

  if (keys.dodgeRight) {
    player.x += moveSpeed * delta;
  }

  player.x = clamp(player.x, 8, dodgeCanvas.width - player.w - 8);

  dodgeState.spawnTimer += delta;
  dodgeState.score += 1 * delta;
  dodgeState.speed = 1 + Math.floor(dodgeState.score / 150);

  if (dodgeState.spawnTimer > Math.max(18 - dodgeState.speed, 8)) {
    dodgeState.spawnTimer = 0;
    dodgeState.meteors.push({
      x: Math.random() * (dodgeCanvas.width - 26),
      y: -30,
      size: 18 + Math.random() * 18,
      vy: 2.3 + Math.random() * 1.4 + dodgeState.speed * 0.26,
      vx: (Math.random() - 0.5) * 1.2,
    });
  }

  dodgeState.meteors = dodgeState.meteors.filter((meteor) => meteor.y < dodgeCanvas.height + 40);

  dodgeState.meteors.forEach((meteor) => {
    meteor.x += meteor.vx * delta;
    meteor.y += meteor.vy * delta;

    if (rectsOverlap(player, { x: meteor.x, y: meteor.y, w: meteor.size, h: meteor.size })) {
      endDodgerGame("Crash");
    }
  });

  updateDodgerHud();
}

function endDodgerGame(reason = "Crash") {
  cancelAnimationFrame(dodgeState.frameId);
  dodgeState.running = false;
  dodgeState.message = reason;
  dodgeState.score = Math.round(dodgeState.score);

  if (reason === "Crash") {
    dodgeState.best = Math.max(dodgeState.best, dodgeState.score);
    localStorage.setItem(dodgeBestStorageKey, String(dodgeState.best));
  }

  updateDodgerHud();
  drawDodger();
}

function updateDodgerHud() {
  dodgeHud.score.textContent = Math.round(dodgeState.score);
  dodgeHud.best.textContent = dodgeState.best;
  dodgeHud.speed.textContent = dodgeState.speed;
  dodgeHud.message.textContent = dodgeState.message;
}

function drawDodger() {
  const ctx = dodgeCtx;
  ctx.clearRect(0, 0, dodgeCanvas.width, dodgeCanvas.height);

  const gradient = ctx.createLinearGradient(0, 0, 0, dodgeCanvas.height);
  gradient.addColorStop(0, "#0c0f2a");
  gradient.addColorStop(1, "#21003e");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, dodgeCanvas.width, dodgeCanvas.height);

  ctx.strokeStyle = "rgba(76, 232, 248, 0.5)";
  ctx.lineWidth = 2;
  for (let y = dodgeCanvas.height; y > 0; y -= 30) {
    ctx.beginPath();
    ctx.moveTo(dodgeCanvas.width / 2 - (dodgeCanvas.height - y) * 1.35, y);
    ctx.lineTo(dodgeCanvas.width / 2 + (dodgeCanvas.height - y) * 1.35, y);
    ctx.stroke();
  }

  for (let x = 0; x < dodgeCanvas.width; x += 34) {
    ctx.beginPath();
    ctx.moveTo(x, dodgeCanvas.height);
    ctx.lineTo(dodgeCanvas.width / 2, 120);
    ctx.stroke();
  }

  dodgeState.meteors.forEach((meteor) => {
    ctx.fillStyle = "#ff8d5d";
    ctx.beginPath();
    ctx.arc(meteor.x + meteor.size / 2, meteor.y + meteor.size / 2, meteor.size / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffd3a6";
    ctx.beginPath();
    ctx.arc(meteor.x + meteor.size * 0.38, meteor.y + meteor.size * 0.34, meteor.size * 0.14, 0, Math.PI * 2);
    ctx.fill();
  });

  const player = dodgeState.player;
  ctx.fillStyle = "#4ce8f8";
  ctx.fillRect(player.x, player.y + 8, player.w, player.h - 8);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(player.x + 10, player.y, 20, 12);
  ctx.fillStyle = "#ff5ea8";
  ctx.fillRect(player.x + 4, player.y + 16, 8, 8);
  ctx.fillRect(player.x + 28, player.y + 16, 8, 8);

  if (!dodgeState.running) {
    const title =
      dodgeState.message === "Crash"
        ? "Crash cosmique"
        : dodgeState.message === "Pause"
          ? "Borne en pause"
          : "Appuie sur Jouer";
    const subtitle =
      dodgeState.message === "Crash"
        ? "Le record reste en memoire dans la borne"
        : dodgeState.message === "Pause"
          ? "L'autre jeu a repris la main sur le clavier"
          : "Esquive les meteores le plus longtemps possible";
    drawOverlay(ctx, title, subtitle);
  }
}

function drawPixelSky(ctx, width, height, colors) {
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, colors[0]);
  gradient.addColorStop(1, colors[1]);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
  for (let i = 0; i < 28; i += 1) {
    const x = (i * 47) % width;
    const y = (i * 23) % (height / 2);
    ctx.fillRect(x, y, 3, 3);
  }
}

function drawPixelSun(ctx, x, y, size, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = "rgba(255, 255, 255, 0.32)";
  ctx.fillRect(x + 6, y + 6, 6, 6);
}

function drawOverlay(ctx, title, subtitle) {
  ctx.fillStyle = "rgba(6, 14, 33, 0.7)";
  ctx.fillRect(90, 110, ctx.canvas.width - 180, 116);
  ctx.strokeStyle = "#ffe787";
  ctx.lineWidth = 4;
  ctx.strokeRect(90, 110, ctx.canvas.width - 180, 116);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 28px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(title, ctx.canvas.width / 2, 156);
  ctx.font = "18px 'Courier New', monospace";
  ctx.fillStyle = "#90ffdf";
  ctx.fillText(subtitle, ctx.canvas.width / 2, 190);
  ctx.textAlign = "start";
}

function setupGuestbook() {
  renderGuestbookEntries();

  guestbookForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const name = document.querySelector("#guestbook-name").value.trim();
    const message = document.querySelector("#guestbook-message").value.trim();

    if (!name || !message) {
      return;
    }

    const entries = loadGuestbookEntries();
    entries.unshift({
      name: name.slice(0, 18),
      message: message.slice(0, 120),
      date: new Date().toLocaleDateString("fr-FR"),
    });

    localStorage.setItem(guestbookStorageKey, JSON.stringify(entries.slice(0, 8)));
    guestbookForm.reset();
    renderGuestbookEntries();
  });
}

function loadGuestbookEntries() {
  try {
    const rawEntries = JSON.parse(localStorage.getItem(guestbookStorageKey) || "[]");
    if (Array.isArray(rawEntries) && rawEntries.length > 0) {
      return rawEntries;
    }
  } catch (error) {
    console.warn("Impossible de lire le livre d'or :", error);
  }

  return [
    {
      name: "PIXEL-MAX",
      message: "Le plombier saute nickel. J'ai tout de suite pense aux vraies salles d'arcade.",
      date: "14/05/2026",
    },
    {
      name: "RETROGIRL",
      message: "Turbo Dodge a une vraie vibe neon. Tres cool sur mobile aussi.",
      date: "14/05/2026",
    },
  ];
}

function renderGuestbookEntries() {
  const entries = loadGuestbookEntries();
  guestbookList.innerHTML = "";

  entries.forEach((entry) => {
    const item = document.createElement("li");
    const author = document.createElement("strong");
    const meta = document.createElement("p");
    const message = document.createElement("p");

    author.textContent = `${entry.name} | ${entry.date}`;
    meta.textContent = "Message recu dans le cyber-espace";
    message.textContent = entry.message;

    item.append(author, meta, message);
    guestbookList.append(item);
  });
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    return;
  }

  try {
    await navigator.serviceWorker.register("./sw.js");
  } catch (error) {
    console.warn("Service worker registration failed:", error);
  }
}
