const garden = document.querySelector("#garden");
const player = document.querySelector("#player");
const guestLayer = document.querySelector("#guests");
const world = document.querySelector("#world");
const locationLayer = document.querySelector("#locations");
const mapGuide = document.querySelector("#map-guide");
const currentPlace = document.querySelector("#current-place");
const talk = document.querySelector("#talk");
const nearby = document.querySelector("#nearby");
const dialog = document.querySelector("#note");
const openLetter = document.querySelector("#open-letter");
const finalLetterPortrait = document.querySelector("#final-letter-portrait");
const progress = document.querySelector("#progress");
const progressText = document.querySelector("#progress-text");
const finalNote = document.querySelector("#final-note");
const satchelList = document.querySelector("#satchel-list");
const storageKey = "lilly-birthday-2026-notes";
const cellWidth = 760;
const cellHeight = 510;
const columns = 4;
const rows = 2;
const mapWidth = cellWidth * columns;
const mapHeight = cellHeight * rows;
const guestSpots = [[215, 280], [535, 275], [360, 360], [575, 390]];
world.style.width = `${mapWidth}px`;
world.style.height = `${mapHeight}px`;
mapGuide.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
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

const position = { x: 365, y: 340 };
const camera = { x: 0, y: 0 };
const guests = [];
const districtMarkers = [];
let nearest = null;
let destination = null;
let currentLetter = null;
let restoreFocus = null;
let justCompleted = false;
let previousTime = null;
let frame = null;
const keys = new Set();

function place(element, x, y) {
  element.style.left = `${x}px`;
  element.style.top = `${y}px`;
}

function renderMap() {
  const width = garden.clientWidth;
  const height = garden.clientHeight;
  camera.x = position.x - width / 2;
  camera.y = position.y - height / 2;
  world.style.transform = `translate(${-camera.x}px, ${-camera.y}px)`;
  const district = districtMarkers.find(({ location }) =>
    location.column === Math.floor(position.x / cellWidth) &&
    location.row === Math.floor(position.y / cellHeight));
  if (district && currentPlace.textContent !== district.location.name) {
    currentPlace.textContent = district.location.name;
  }
  districtMarkers.forEach(marker => {
    if (marker === district) marker.button.setAttribute("aria-current", "location");
    else marker.button.removeAttribute("aria-current");
  });
  guests.forEach(({ x, y, button }) => {
    const visible = x >= camera.x + 35 && x <= camera.x + width - 35 &&
      y >= camera.y + 48 && y <= camera.y + height - 30;
    button.tabIndex = visible ? 0 : -1;
    button.setAttribute("aria-hidden", String(!visible));
  });
}

function distance(point) {
  return Math.hypot(point.x - position.x, point.y - position.y);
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
  districtMarkers.forEach(({ guests: residents, count }) => {
    count.textContent = `${residents.filter(guest => found.has(guest.index)).length}/${residents.length}`;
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

function buildMap() {
  for (const location of locations) {
    const x = location.column * cellWidth;
    const y = location.row * cellHeight;
    const tile = document.createElement("div");
    tile.className = "location";
    tile.style.width = `${cellWidth}px`;
    tile.style.height = `${cellHeight}px`;
    tile.innerHTML = `<img src="assets/${location.art}.webp" alt=""><span>${location.name}</span>`;
    place(tile, x, y);
    locationLayer.append(tile);

    const item = document.createElement("li");
    item.style.gridColumn = location.column + 1;
    item.style.gridRow = location.row + 1;
    const button = document.createElement("button");
    button.type = "button";
    const count = document.createElement("small");
    button.append(location.name, count);
    button.addEventListener("click", () => {
      mapGuide.closest("details").open = false;
      garden.focus({ preventScroll: true });
      walkTo({ x: x + 365, y: y + 340 });
    });
    item.append(button);
    mapGuide.append(item);

    const residents = guestSpots.slice(0, location.count).map(([guestX, guestY]) => {
      const index = guests.length;
      const guest = { index, x: x + guestX, y: y + guestY, button: document.createElement("button") };
      const [name] = guestLines[index];
      guest.button.type = "button";
      guest.button.className = "guest";
      guest.button.innerHTML = `<span class="guest-marker" aria-hidden="true"></span><img src="assets/pig-${(index + 1) % 6 + 1}.webp" alt=""><span class="guest-name">${name}</span>`;
      place(guest.button, guest.x, guest.y);
      guest.button.addEventListener("click", () => {
        garden.focus({ preventScroll: true });
        walkTo(guest);
      });
      guestLayer.append(guest.button);
      guests.push(guest);
      return guest;
    });
    districtMarkers.push({ location, button, count, guests: residents });
  }
  renderMap();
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
  let dx = 0;
  let dy = 0;
  for (const key of keys) {
    dx += directions[key][0];
    dy += directions[key][1];
  }
  if (destination) {
    dx = destination.x - position.x;
    dy = destination.y - position.y;
    if (Math.hypot(dx, dy) <= (destination.button ? 29 : 4)) {
      const arrived = destination;
      stopWalking();
      if (arrived.button) greet(arrived, garden);
      return;
    }
  }
  const length = Math.hypot(dx, dy);
  if (length) {
    const step = Math.min(elapsed * 0.31, destination ? length : Infinity);
    position.x = Math.max(24, Math.min(mapWidth - 24, position.x + dx / length * step));
    position.y = Math.max(24, Math.min(mapHeight - 24, position.y + dy / length * step));
    if (dx) player.classList.toggle("faces-left", dx < 0);
    renderMap();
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
  const collected = found.has(guest.index);
  document.querySelector("#note-body").textContent = collected
    ? "Happy birthday again, Lilly! My letter is tucked away under Your letters."
    : greeting;
  document.querySelector("#signature").hidden = true;
  openLetter.hidden = collected;
  finalLetterPortrait.hidden = true;
  openDialog(guest.index, trigger);
  if (!openLetter.hidden) openLetter.focus();
}

function renderLetter(index) {
  const [title, body] = notes[index];
  document.querySelector("#note-number").textContent = `LOVE LETTER ${index + 1} OF ${notes.length}`;
  document.querySelector("#note-title").textContent = title;
  document.querySelector("#note-body").textContent = body;
  document.querySelector("#signature").hidden = false;
  openLetter.hidden = true;
  finalLetterPortrait.hidden = index !== notes.length - 1;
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
    x: Math.max(24, Math.min(mapWidth - 24, event.clientX - bounds.left - garden.clientLeft + camera.x)),
    y: Math.max(24, Math.min(mapHeight - 24, event.clientY - bounds.top - garden.clientTop + camera.y))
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
window.addEventListener("resize", renderMap);
talk.addEventListener("click", () => {
  if (nearest) greet(nearest, garden);
});
document.querySelector(".hero .button").addEventListener("click", event => {
  event.preventDefault();
  document.querySelector("#hunt").scrollIntoView();
  garden.focus({ preventScroll: true });
});

buildMap();
