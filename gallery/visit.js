document.querySelectorAll("[data-exhibit]").forEach(link => {
  link.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    document.querySelector(link.hash).showModal();
  });
});

document.querySelectorAll(".art-detail").forEach(dialog => {
  dialog.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener("click", () => dialog.close());
  });
  dialog.querySelector("[data-print]")?.addEventListener("click", () => window.print());
  const grid = dialog.querySelector(".print-grid");
  for (let i = 0; i < 12; i++) grid.append(document.createElement("span"));
});

function openLinkedArtwork() {
  const dialog = document.getElementById(location.hash.slice(1));
  if (dialog instanceof HTMLDialogElement && !dialog.open) dialog.showModal();
}
window.addEventListener("hashchange", openLinkedArtwork);
openLinkedArtwork();

const hall = document.querySelector(".hall-viewport");
// Mirror display surfaces across the floor plane so reflections follow the camera.
const scene = hall.querySelector(".hall-scene");
const reflection = document.createElement("div");
reflection.className = "hall-reflection";
reflection.setAttribute("aria-hidden", "true");
reflection.inert = true;
scene.querySelectorAll(".room-wall, .room-partition, .room-ceiling, .room-back, .room-tunnel, .room-tunnel-ceiling").forEach(surface => {
  const reflected = surface.cloneNode(true);
  reflected.querySelectorAll(".wall-plaque").forEach(plaque => plaque.remove());
  reflected.querySelectorAll(".art-frame").forEach(link => {
    const frame = document.createElement("span");
    frame.className = link.className;
    frame.append(...link.childNodes);
    link.replaceWith(frame);
  });
  reflection.append(reflected);
});
scene.prepend(reflection);
const controls = document.querySelector(".hall-controls");
const back = controls.querySelector('[data-step="-1"]');
const forward = controls.querySelector('[data-step="1"]');
const position = controls.querySelector(".hall-position");
const stops = document.documentElement.lang === "zh-Hans"
  ? ["展廊入口", "展廊前段", "展廊中央", "展廊深处"]
  : ["Hall entrance", "First bay", "Midway down the hall", "Far end"];
let step = 0;
let heading = 0;
let drag;
let suppressClick = false;

function walk(direction) {
  step = Math.min(stops.length - 1, Math.max(0, step + direction));
  hall.dataset.position = String(step);
  hall.style.setProperty("--travel", `${step * 105}px`);
  position.textContent = stops[step];
  back.setAttribute("aria-disabled", String(step === 0));
  forward.setAttribute("aria-disabled", String(step === stops.length - 1));
}

function look(angle) {
  heading = Math.min(68, Math.max(-68, angle));
  hall.style.setProperty("--heading", `${heading}deg`);
}

back.addEventListener("click", () => walk(-1));
forward.addEventListener("click", () => walk(1));
controls.querySelectorAll("[data-turn]").forEach(button => {
  button.addEventListener("click", () => {
    const direction = Number(button.dataset.turn);
    look(direction ? heading + direction * 24 : 0);
  });
});
hall.addEventListener("keydown", event => {
  switch (event.key) {
    case "ArrowUp": walk(1); break;
    case "ArrowDown": walk(-1); break;
    case "ArrowLeft": look(heading - 24); break;
    case "ArrowRight": look(heading + 24); break;
    default: return;
  }
  event.preventDefault();
});

// Bring an offscreen frame into view when reached by keyboard.
hall.addEventListener("focusin", event => {
  const frame = event.target.closest(".wall-work .art-frame");
  if (!frame?.matches(":focus-visible")) return;
  const bounds = hall.getBoundingClientRect();
  const box = frame.getBoundingClientRect();
  if (box.left >= bounds.left && box.right <= bounds.right) return;
  const work = frame.closest(".wall-work");
  const left = Boolean(work.closest(".room-left"));
  const mount = parseFloat(getComputedStyle(work).getPropertyValue("--mount")) / 100;
  const distance = 1450 * (left ? mount : 1 - mount) - 170 - step * 105;
  look(Math.atan2(left ? -390 : 390, distance) * 180 / Math.PI);
});

hall.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button !== 0) return;
  suppressClick = false;
  drag = { id: event.pointerId, x: event.clientX, heading };
});
hall.addEventListener("pointermove", event => {
  if (drag?.id !== event.pointerId || event.buttons !== 1) return;
  const distance = event.clientX - drag.x;
  if (!suppressClick && Math.abs(distance) < 7) return;
  if (!suppressClick) hall.setPointerCapture(drag.id);
  suppressClick = true;
  hall.setAttribute("data-dragging", "");
  look(drag.heading - distance * (155 / hall.clientWidth));
});
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  hall.addEventListener(type, event => {
    if (drag?.id !== event.pointerId || (type === "lostpointercapture" && event.target !== hall)) return;
    drag = undefined;
    hall.removeAttribute("data-dragging");
  });
}
hall.addEventListener("click", event => {
  if (!suppressClick || !event.detail) return;
  event.preventDefault();
  event.stopPropagation();
  suppressClick = false;
}, true);
controls.hidden = false;
walk(0);
