const garden = document.querySelector("#garden");
const player = document.querySelector("#player");
const guestLayer = document.querySelector("#guests");
const places = [...document.querySelectorAll(".places button")];
const talk = document.querySelector("#talk");
const nearby = document.querySelector("#nearby");
const dialog = document.querySelector("#note");
const openLetter = document.querySelector("#open-letter");
const progress = document.querySelector("#progress");
const progressText = document.querySelector("#progress-text");
const finalNote = document.querySelector("#final-note");
const satchelList = document.querySelector("#satchel-list");
const storageKey = "lilly-birthday-2026-notes";
const guestsPerArea = 9;
const positions = [
  [17, 25], [48, 20], [81, 26],
  [26, 46], [56, 42], [83, 50],
  [15, 69], [44, 65], [74, 72]
];
const directions = {
  arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
  arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0]
};

const found = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (Array.isArray(saved)) {
    saved.filter(index => Number.isInteger(index) && index >= 0 && index < notes.length)
      .forEach(index => found.add(index));
  }
} catch {
  // The game still works without access to browser storage.
}

let area = 0;
let position = { x: 50, y: 88 };
let guests = [];
let nearest = null;
let destination = null;
let currentLetter = null;
let restoreFocus = null;
let justCompleted = false;
let previousTime = null;
let frame = null;
const keys = new Set();

function place(element, x, y) {
  element.style.left = `${x}%`;
  element.style.top = `${y}%`;
}

function distance(point) {
  return Math.hypot(
    (point.x - position.x) * garden.clientWidth / 100,
    (point.y - position.y) * garden.clientHeight / 100
  );
}

function updateProximity() {
  const closest = guests.reduce((best, guest) => {
    const gap = distance(guest);
    return gap < best.gap ? { guest, gap } : best;
  }, { guest: null, gap: 40 }).guest;
  if (closest === nearest) return;
  nearest?.button.classList.remove("is-near");
  nearest = closest;
  nearest?.button.classList.add("is-near");
  talk.disabled = !nearest;
  nearby.textContent = nearest ? `Say hello to ${guestLines[nearest.index][0]}.` : "";
}

function updateProgress() {
  progress.value = found.size;
  progressText.textContent = `${found.size} of ${notes.length} letters`;
  finalNote.hidden = found.size !== notes.length;
  document.querySelector("#satchel-count").textContent = `(${found.size})`;
  document.querySelector("#satchel-empty").hidden = found.size > 0;
  satchelList.replaceChildren();
  [...found].sort((a, b) => a - b).forEach(index => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = notes[index][0];
    button.addEventListener("click", () => showLetter(index, button));
    item.append(button);
    satchelList.append(item);
  });
  guests.forEach(guest => {
    const collected = found.has(guest.index);
    guest.button.classList.toggle("has-letter", !collected);
    guest.button.setAttribute("aria-label", `Walk to ${guestLines[guest.index][0]}${collected ? ", letter collected" : ", carrying a letter"}`);
  });
}

function stopWalking() {
  destination = null;
  keys.clear();
  if (frame !== null) cancelAnimationFrame(frame);
  frame = null;
  previousTime = null;
  player.classList.remove("walking");
}

function loadArea(nextArea) {
  stopWalking();
  area = nextArea;
  position = { x: 50, y: 88 };
  place(player, position.x, position.y);
  garden.dataset.area = area;
  places.forEach((button, index) => button.setAttribute("aria-pressed", index === area));
  guestLayer.replaceChildren();
  guests = positions.map(([x, y], slot) => {
    const index = area * guestsPerArea + slot;
    const guest = { index, x, y, button: document.createElement("button") };
    const [name] = guestLines[index];
    guest.button.type = "button";
    guest.button.className = "guest";
    guest.button.innerHTML = `<span class="guest-marker" aria-hidden="true"></span><img src="assets/pig-${(index + 1) % 6 + 1}.webp" alt=""><span class="guest-name">${name}</span>`;
    place(guest.button, x, y);
    guest.button.addEventListener("click", () => walkTo(guest));
    guestLayer.append(guest.button);
    return guest;
  });
  updateProximity();
  updateProgress();
}

function startFrame() {
  if (frame === null) frame = requestAnimationFrame(walk);
}

function walkTo(point) {
  keys.clear();
  destination = point;
  startFrame();
}

function walk(time) {
  frame = null;
  const elapsed = previousTime === null ? 16 : Math.min(35, time - previousTime);
  previousTime = time;
  const width = garden.clientWidth / 100;
  const height = garden.clientHeight / 100;
  let dx = 0;
  let dy = 0;
  for (const key of keys) {
    dx += directions[key][0];
    dy += directions[key][1];
  }
  if (destination) {
    dx = (destination.x - position.x) * width;
    dy = (destination.y - position.y) * height;
    if (Math.hypot(dx, dy) <= (destination.button ? 29 : 4)) {
      const arrived = destination;
      stopWalking();
      if (arrived.button) greet(arrived, arrived.button);
      return;
    }
  }
  const length = Math.hypot(dx, dy);
  if (length) {
    const step = Math.min(elapsed * 0.22, destination ? length : Infinity);
    position.x = Math.max(4, Math.min(96, position.x + dx / length * step / width));
    position.y = Math.max(10, Math.min(90, position.y + dy / length * step / height));
    if (dx) player.classList.toggle("faces-left", dx < 0);
    place(player, position.x, position.y);
    updateProximity();
  }
  player.classList.toggle("walking", length > 0);
  if (keys.size || destination) startFrame();
  else previousTime = null;
}

function openDialog(index, trigger) {
  stopWalking();
  currentLetter = index;
  restoreFocus = trigger;
  dialog.showModal();
}

function greet(guest, trigger) {
  const [name, greeting] = guestLines[guest.index];
  document.querySelector("#note-number").textContent = "YOUR BIRTHDAY GUEST";
  document.querySelector("#note-title").textContent = name;
  document.querySelector("#note-body").textContent = greeting;
  document.querySelector("#signature").hidden = true;
  openLetter.hidden = false;
  openLetter.textContent = found.has(guest.index) ? "Read the letter again" : "Open the letter";
  openDialog(guest.index, trigger);
  openLetter.focus();
}

function renderLetter(index) {
  const [title, body] = notes[index];
  document.querySelector("#note-number").textContent = `LOVE LETTER ${index + 1} OF ${notes.length}`;
  document.querySelector("#note-title").textContent = title;
  document.querySelector("#note-body").textContent = body;
  document.querySelector("#signature").hidden = false;
  openLetter.hidden = true;
}

function showLetter(index, trigger) {
  renderLetter(index);
  openDialog(index, trigger);
}

openLetter.addEventListener("click", () => {
  const firstRead = !found.has(currentLetter);
  found.add(currentLetter);
  if (firstRead) {
    try {
      localStorage.setItem(storageKey, JSON.stringify([...found]));
    } catch {
      // Keep progress in memory for this visit.
    }
    updateProgress();
    justCompleted = found.size === notes.length;
  }
  renderLetter(currentLetter);
  document.querySelector("#note-title").focus();
});

dialog.addEventListener("close", () => {
  if (justCompleted) {
    justCompleted = false;
    finalNote.focus({ preventScroll: true });
    finalNote.scrollIntoView({ block: "center" });
    return;
  }
  if (restoreFocus?.isConnected) restoreFocus.focus({ preventScroll: true });
});

garden.addEventListener("click", event => {
  if (event.target.closest("button")) return;
  const bounds = garden.getBoundingClientRect();
  garden.focus({ preventScroll: true });
  walkTo({
    x: Math.max(4, Math.min(96, (event.clientX - bounds.left) / bounds.width * 100)),
    y: Math.max(10, Math.min(90, (event.clientY - bounds.top) / bounds.height * 100))
  });
});

garden.addEventListener("keydown", event => {
  const key = event.key.toLowerCase();
  if (key === "e" && nearest && !event.repeat) {
    event.preventDefault();
    greet(nearest, garden);
  }
  if (!Object.hasOwn(directions, key)) return;
  event.preventDefault();
  destination = null;
  keys.add(key);
  startFrame();
});

window.addEventListener("keyup", event => keys.delete(event.key.toLowerCase()));
window.addEventListener("blur", stopWalking);
window.addEventListener("resize", updateProximity);
talk.addEventListener("click", () => {
  if (nearest) greet(nearest, garden);
});
places.forEach((button, index) => button.addEventListener("click", () => {
  if (area !== index) loadArea(index);
  garden.focus({ preventScroll: true });
}));
document.querySelector(".hero .button").addEventListener("click", event => {
  event.preventDefault();
  document.querySelector("#hunt").scrollIntoView();
  garden.focus({ preventScroll: true });
});

loadArea(0);
