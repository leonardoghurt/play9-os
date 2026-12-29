const CONFIG = {
  dataUrl: "xmbentries.json",
  backgroundMode: "hour",
  cycleIntervalMs: 10000,
  wallpapers: {
    blue: { file: "wallpaper/blue.webp", accent: "#8fb4cc", deep: "#2e4f68", particle: "rgba(210,235,255,0.85)" },
    pink: { file: "wallpaper/pink.webp", accent: "#e8b4c8", deep: "#7d3d5e", particle: "rgba(255,205,230,0.85)" },
    green: { file: "wallpaper/green.webp", accent: "#a9d1a2", deep: "#35683a", particle: "rgba(195,240,190,0.85)" },
    lime: { file: "wallpaper/lime.webp", accent: "#d6dd94", deep: "#66762f", particle: "rgba(235,242,175,0.85)" },
    yellow: { file: "wallpaper/yellow.webp", accent: "#edd38f", deep: "#8a6b24", particle: "rgba(250,235,170,0.85)" },
    cyan: { file: "wallpaper/cyan.webp", accent: "#9ad0d3", deep: "#265d68", particle: "rgba(180,240,245,0.85)" },
    orange: { file: "wallpaper/orange.webp", accent: "#f0bd8c", deep: "#8a5322", particle: "rgba(255,215,170,0.85)" },
    red: { file: "wallpaper/red.webp", accent: "#d96a66", deep: "#64171d", particle: "rgba(255,195,185,0.85)" },
    brown: { file: "wallpaper/brown.webp", accent: "#cbb091", deep: "#573f28", particle: "rgba(230,205,175,0.85)" },
    purple: { file: "wallpaper/purple.webp", accent: "#bda3dc", deep: "#4a3472", particle: "rgba(215,195,250,0.85)" },
    gray: { file: "wallpaper/gray.webp", accent: "#c2c9cd", deep: "#454f55", particle: "rgba(220,228,235,0.85)" },
    indigo: { file: "wallpaper/indigo.webp", accent: "#8b99cc", deep: "#28335f", particle: "rgba(185,200,255,0.85)" }
  },
  monthWallpaper: ["blue", "pink", "green", "lime", "yellow", "cyan", "orange", "red", "brown", "purple", "gray", "indigo"],
  hourWallpaper: ["indigo", "indigo", "indigo", "indigo", "indigo", "indigo", "blue", "blue", "cyan", "cyan", "green", "green", "lime", "yellow", "yellow", "orange", "orange", "red", "pink", "purple", "purple", "indigo", "indigo", "indigo"],
  cycleOrder: ["blue", "cyan", "green", "lime", "yellow", "orange", "red", "pink", "purple", "indigo", "gray", "brown"],
  openInNewTab: false,
  use24Hour: true,
  showSeconds: false,
  showDate: true,
  dateOrder: "DMY",
  hintEnterIcon: "images/enter.svg",
  hintEnterLabel: "Open",
  hintMoveLabel: "Move",
  hintBackLabel: "Back",
  keys: {
    left: "ArrowLeft",
    right: "ArrowRight",
    up: "ArrowUp",
    down: "ArrowDown",
    activate: ["Enter", " "],
    back: ["Escape", "Backspace"]
  },
  hoverDelayAfterKeysMs: 600,
  gamepad: {
    axisDeadZone: 0.6,
    repeatMs: 220,
    activateButton: 0,
    backButton: 1,
    upButton: 12,
    downButton: 13,
    leftButton: 14,
    rightButton: 15
  },
  particles: {
    count: 30,
    minSize: 1,
    maxSize: 2.4,
    minSpeed: 0.1,
    maxSpeed: 0.38
  },
  messages: {
    loadError: "Could not load xmbentries.json. Serve this folder over HTTP, for example: python3 -m http.server"
  }
};

const elements = {
  wallpaper: document.getElementById("wallpaper"),
  particles: document.getElementById("particles"),
  clock: document.getElementById("clock"),
  date: document.getElementById("date"),
  categories: document.getElementById("categories"),
  entries: document.getElementById("entries"),
  entryList: document.getElementById("entry-list"),
  message: document.getElementById("message"),
  hints: document.getElementById("hints")
};

let data = [];
let categoryIndex = 0;
let entryIndex = 0;
let lastNavAt = -10000;
let stack = [];
let entriesSignature = "";
let cycleIndex = 0;
let currentWallpaperName = "";
let particleColor = CONFIG.wallpapers.blue.particle;

function currentCategory() {
  return data[categoryIndex] || null;
}

function currentEntries() {
  if (stack.length) return stack[stack.length - 1].item.entries || [];
  return (currentCategory() && currentCategory().entries) || [];
}

function selectedEntry() {
  return currentEntries()[entryIndex] || null;
}

function makeIcon(item) {
  if (item.image) {
    const image = document.createElement("img");
    image.src = item.image;
    image.alt = item.name || "";
    image.draggable = false;
    return image;
  }
  const fallback = document.createElement("span");
  fallback.className = "icon-fallback";
  fallback.textContent = (item.name || "?").trim().charAt(0).toUpperCase();
  return fallback;
}

function resolveWallpaperName(now) {
  if (CONFIG.backgroundMode === "hour") return CONFIG.hourWallpaper[now.getHours()];
  if (CONFIG.backgroundMode === "cycle") return CONFIG.cycleOrder[cycleIndex % CONFIG.cycleOrder.length];
  return CONFIG.monthWallpaper[now.getMonth()];
}

function applyWallpaper(name) {
  const wallpaper = CONFIG.wallpapers[name];
  if (!wallpaper || name === currentWallpaperName) return;
  currentWallpaperName = name;
  elements.wallpaper.src = wallpaper.file;
  document.documentElement.style.setProperty("--accent", wallpaper.accent);
  document.documentElement.style.setProperty("--accent-deep", wallpaper.deep);
  particleColor = wallpaper.particle;
}

function refreshWallpaper() {
  applyWallpaper(resolveWallpaperName(new Date()));
}

function buildHints() {
  const enterHint = document.createElement("span");
  enterHint.className = "hint";
  const enterIcon = document.createElement("img");
  enterIcon.src = CONFIG.hintEnterIcon;
  enterIcon.alt = "";
  enterIcon.draggable = false;
  enterHint.append(enterIcon, document.createTextNode(CONFIG.hintEnterLabel));

  const moveHint = document.createElement("span");
  moveHint.className = "hint";
  const moveKey = document.createElement("kbd");
  moveKey.textContent = "← → ↑ ↓";
  moveHint.append(moveKey, document.createTextNode(CONFIG.hintMoveLabel));

  const backHint = document.createElement("span");
  backHint.className = "hint";
  const backKey = document.createElement("kbd");
  backKey.textContent = "Esc";
  backHint.append(backKey, document.createTextNode(CONFIG.hintBackLabel));

  elements.hints.append(enterHint, moveHint, backHint);
}

function buildCategories() {
  elements.categories.replaceChildren();
  data.forEach((item, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "category";
    button.dataset.index = String(index);
    button.setAttribute("aria-label", item.name || "");
    button.tabIndex = -1;
    const label = document.createElement("span");
    label.className = "category-label";
    label.textContent = item.name || "";
    button.append(makeIcon(item), label);
    button.addEventListener("mouseenter", () => {
      if (Date.now() - lastNavAt < CONFIG.hoverDelayAfterKeysMs) return;
      selectCategory(index);
    });
    button.addEventListener("click", (event) => {
      event.currentTarget.blur();
      selectCategory(index);
      if (!(item.entries && item.entries.length)) activate(item);
    });
    elements.categories.append(button);
  });
}

function entriesKey() {
  return categoryIndex + "|" + stack.map((level) => level.item.name).join("/");
}

function buildEntries() {
  const entries = currentEntries();
  elements.entryList.replaceChildren();
  elements.entries.hidden = !entries.length;
  entries.forEach((item, index) => {
    const row = document.createElement("li");
    row.className = "entry";
    row.dataset.index = String(index);
    const iconWrap = document.createElement("span");
    iconWrap.className = "entry-icon";
    iconWrap.append(makeIcon(item));
    const label = document.createElement("span");
    label.className = "entry-label";
    label.textContent = item.name || "";
    row.append(iconWrap, label);
    row.addEventListener("mouseenter", () => {
      if (Date.now() - lastNavAt < CONFIG.hoverDelayAfterKeysMs) return;
      entryIndex = index;
      render();
    });
    row.addEventListener("click", () => {
      entryIndex = index;
      pressEnter();
    });
    elements.entryList.append(row);
  });
  entriesSignature = entriesKey();
}

function positionEntries() {
  if (elements.entries.hidden) return;
  const button = elements.categories.children[categoryIndex];
  if (!button) return;
  const rect = button.getBoundingClientRect();
  const center = rect.left + rect.width / 2;
  const width = elements.entries.offsetWidth || rect.width;
  const left = Math.max(8, Math.min(center - 40, window.innerWidth - width - 8));
  elements.entries.style.left = left + "px";
}

function render() {
  const category = currentCategory();
  if (!category) return;
  if (entriesSignature !== entriesKey()) buildEntries();
  elements.categories.querySelectorAll(".category").forEach((node, index) => {
    const selected = index === categoryIndex;
    node.classList.toggle("selected", selected);
    node.setAttribute("aria-current", selected ? "true" : "false");
  });
  elements.entryList.querySelectorAll(".entry").forEach((node, index) => {
    const offset = index - entryIndex;
    node.classList.toggle("selected", offset === 0);
    node.classList.toggle("prev", offset === -1);
    node.classList.toggle("next", offset > 0 && offset <= 4);
    node.classList.toggle("distant", offset < -1 || offset > 4);
  });
  elements.entries.classList.toggle("has-prev", entryIndex > 0 && currentEntries().length > 0);
  requestAnimationFrame(positionEntries);
}

function selectCategory(index) {
  if (!data.length) return;
  stack = [];
  categoryIndex = (index + data.length) % data.length;
  entryIndex = 0;
  render();
}

function moveCategory(direction) {
  selectCategory(categoryIndex + direction);
}

function moveEntry(direction) {
  const entries = currentEntries();
  if (!entries.length) return;
  entryIndex = (entryIndex + direction + entries.length) % entries.length;
  render();
}

function activate(item) {
  if (!item) return;
  if (item.entries && item.entries.length) {
    stack.push({ item: item, index: entryIndex });
    entryIndex = 0;
    render();
    return;
  }
  if (item.url) {
    if (CONFIG.openInNewTab) window.open(item.url, "_blank", "noopener");
    else window.location.href = item.url;
  }
}

function pressEnter() {
  const entry = selectedEntry();
  if (entry) {
    activate(entry);
    return;
  }
  const category = currentCategory();
  if (category && category.url) activate(category);
}

function pressBack() {
  if (!stack.length) return;
  const level = stack.pop();
  entryIndex = level.index;
  render();
}

function moveLeft() {
  moveCategory(-1);
}

function moveRight() {
  moveCategory(1);
}

function moveUp() {
  moveEntry(-1);
}

function moveDown() {
  moveEntry(1);
}

function handleKey(event) {
  const key = event.key;
  if (key === CONFIG.keys.left) { event.preventDefault(); lastNavAt = Date.now(); moveLeft(); }
  else if (key === CONFIG.keys.right) { event.preventDefault(); lastNavAt = Date.now(); moveRight(); }
  else if (key === CONFIG.keys.up) { event.preventDefault(); lastNavAt = Date.now(); moveUp(); }
  else if (key === CONFIG.keys.down) { event.preventDefault(); lastNavAt = Date.now(); moveDown(); }
  else if (CONFIG.keys.activate.includes(key)) { event.preventDefault(); lastNavAt = Date.now(); pressEnter(); }
  else if (CONFIG.keys.back.includes(key)) { event.preventDefault(); lastNavAt = Date.now(); pressBack(); }
  else if (key === "Home") {
    lastNavAt = Date.now();
    stack = [];
    categoryIndex = 0;
    entryIndex = 0;
    render();
  }
}

function updateClock() {
  const now = new Date();
  elements.clock.textContent = now.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
    ...(CONFIG.showSeconds ? { second: "2-digit" } : {}),
    hour12: !CONFIG.use24Hour
  });
  const day = String(now.getDate());
  const month = String(now.getMonth() + 1);
  elements.date.textContent = CONFIG.dateOrder === "MDY" ? month + "/" + day : day + "/" + month;
  elements.date.hidden = !CONFIG.showDate;
}

let particles = [];
let lastPadActionAt = 0;
let padButtons = {};

function sizeParticles() {
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  elements.particles.width = Math.floor(window.innerWidth * scale);
  elements.particles.height = Math.floor(window.innerHeight * scale);
  elements.particles.style.width = window.innerWidth + "px";
  elements.particles.style.height = window.innerHeight + "px";
  particles = Array.from({ length: CONFIG.particles.count }, () => ({
    x: Math.random() * window.innerWidth,
    y: window.innerHeight * (0.3 + Math.random() * 0.45),
    size: CONFIG.particles.minSize + Math.random() * (CONFIG.particles.maxSize - CONFIG.particles.minSize),
    speed: CONFIG.particles.minSpeed + Math.random() * (CONFIG.particles.maxSpeed - CONFIG.particles.minSpeed),
    drift: Math.random() * Math.tau,
    scale: scale
  }));
  render();
}

function drawParticles(timestamp) {
  const context = elements.particles.getContext("2d");
  if (!context) return;
  context.clearRect(0, 0, elements.particles.width, elements.particles.height);
  context.fillStyle = particleColor;
  context.globalCompositeOperation = "lighter";
  particles.forEach((particle) => {
    particle.y -= particle.speed;
    particle.x += Math.sin(timestamp / 1600 + particle.drift) * 0.15;
    if (particle.y < window.innerHeight * 0.28) {
      particle.y = window.innerHeight * 0.78;
      particle.x = Math.random() * window.innerWidth;
    }
    context.globalAlpha = 0.55;
    context.beginPath();
    context.arc(particle.x * particle.scale, particle.y * particle.scale, particle.size * particle.scale, 0, Math.tau);
    context.fill();
  });
  context.globalAlpha = 1;
  context.globalCompositeOperation = "source-over";
}

function pollGamepad(timestamp) {
  const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
  const pad = Array.from(gamepads || []).find((item) => item && item.connected);
  if (!pad) return;
  const pressed = (index) => Boolean(pad.buttons[index] && pad.buttons[index].pressed);
  if (pressed(CONFIG.gamepad.activateButton) && !padButtons.activate) { lastNavAt = Date.now(); pressEnter(); }
  if (pressed(CONFIG.gamepad.backButton) && !padButtons.back) { lastNavAt = Date.now(); pressBack(); }
  padButtons.activate = pressed(CONFIG.gamepad.activateButton);
  padButtons.back = pressed(CONFIG.gamepad.backButton);
  if (timestamp - lastPadActionAt < CONFIG.gamepad.repeatMs) return;
  const axisX = pad.axes[0] || 0;
  const axisY = pad.axes[1] || 0;
  let acted = true;
  if (pressed(CONFIG.gamepad.leftButton) || axisX < -CONFIG.gamepad.axisDeadZone) moveLeft();
  else if (pressed(CONFIG.gamepad.rightButton) || axisX > CONFIG.gamepad.axisDeadZone) moveRight();
  else if (pressed(CONFIG.gamepad.upButton) || axisY < -CONFIG.gamepad.axisDeadZone) moveUp();
  else if (pressed(CONFIG.gamepad.downButton) || axisY > CONFIG.gamepad.axisDeadZone) moveDown();
  else acted = false;
  if (acted) {
    lastPadActionAt = timestamp;
    lastNavAt = Date.now();
  }
}

function animationLoop(timestamp) {
  drawParticles(timestamp);
  pollGamepad(timestamp);
  requestAnimationFrame(animationLoop);
}

function bindTouch() {
  let startX = 0;
  let startY = 0;
  document.getElementById("app").addEventListener("touchstart", (event) => {
    startX = event.changedTouches[0].clientX;
    startY = event.changedTouches[0].clientY;
  }, { passive: true });
  document.getElementById("app").addEventListener("touchend", (event) => {
    const dx = event.changedTouches[0].clientX - startX;
    const dy = event.changedTouches[0].clientY - startY;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 40) return;
    lastNavAt = Date.now();
    if (Math.abs(dx) > Math.abs(dy)) dx < 0 ? moveRight() : moveLeft();
    else if (dy < 0) moveDown();
    else moveUp();
  }, { passive: true });
}

async function loadData() {
  const response = await fetch(CONFIG.dataUrl + "?t=" + Date.now(), { cache: "no-store" });
  if (!response.ok) throw new Error(String(response.status));
  const result = await response.json();
  if (!Array.isArray(result)) throw new Error("Invalid data");
  data = result;
}

async function init() {
  refreshWallpaper();
  buildHints();
  updateClock();
  setInterval(updateClock, 1000);
  setInterval(refreshWallpaper, 60000);
  if (CONFIG.backgroundMode === "cycle") {
    setInterval(() => {
      cycleIndex += 1;
      refreshWallpaper();
    }, CONFIG.cycleIntervalMs);
  }
  window.addEventListener("keydown", handleKey);
  window.addEventListener("resize", sizeParticles);
  bindTouch();
  sizeParticles();
  requestAnimationFrame(animationLoop);
  try {
    await loadData();
    if (!data.length) throw new Error("Empty data");
    buildCategories();
    buildEntries();
    render();
  } catch (error) {
    elements.message.textContent = CONFIG.messages.loadError;
    elements.message.hidden = false;
  }
}

init();
