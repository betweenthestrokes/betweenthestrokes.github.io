// Opening brush animation: 笔画之间 in cursive script.
const paper = document.querySelector(".scroll-paper");
if (paper) {
const roller = document.querySelector(".scroll-rod");
const canvas = paper.querySelector("canvas");
const ink = canvas.getContext("2d");
const fallback = paper.querySelector(".scroll-fallback");
const replay = document.querySelector("#replay");
const entry = document.querySelector("#entry-scroll");
const opening = paper.closest(".opening");
const demo = opening.parentElement;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let entryTimer, animationFrame;

// Layout: four glyphs across the scroll, each from real stroke outlines + medians.
const W = canvas.width, H = canvas.height;
const scale = Math.min(window.devicePixelRatio || 1, 2);
canvas.width = Math.round(W * scale);
canvas.height = Math.round(H * scale);
const settledInk = document.createElement("canvas");
settledInk.width = canvas.width;
settledInk.height = canvas.height;
const settled = settledInk.getContext("2d");
settled.setTransform(scale, 0, 0, scale, 0, 0);
const layouts = [
  [144, 201, 1.70, -4],
  [309, 202, 1.62, 1],
  [471, 195, 1.63, -2],
  [650, 201, 1.67, 2]
];
const strokes = cursiveTitle.flatMap((glyph, index) => {
  const [x, y, size, tilt] = layouts[index];
  const matrix = new DOMMatrix().translate(x, y).rotate(tilt).scale(size).translate(-50, -54);
  const outline = new Path2D();
  outline.addPath(new Path2D(glyph.outline), matrix);
  return glyph.gestures.map((gesture, order) => {
    const points = gesture.map(([px, py]) => {
      const { x, y } = matrix.transformPoint({ x: px, y: py });
      return [x, y];
    });
    const dist = [0];
    for (let i = 1; i < points.length; i++) {
      dist.push(dist[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    }
    return { outline, points, dist, length: dist.at(-1), characterEnd: order === glyph.gestures.length - 1 };
  });
});

// Short strokes land quickly. The brush travels farther between characters.
const timeline = [];
let t = 810;
strokes.forEach((stroke, index) => {
  const duration = Math.max(170, Math.min(1060, stroke.length * 3.3));
  timeline.push({ start: t, end: t + duration });
  const next = strokes[index + 1];
  if (next) {
    const [x, y] = stroke.points.at(-1);
    const [nextX, nextY] = next.points[0];
    const distance = Math.hypot(nextX - x, nextY - y);
    t += duration + (stroke.characterEnd ? 154 : 86) + Math.min(distance * .64, 83);
  }
});
const lastStrokeEnd = timeline.at(-1).end;
const finish = lastStrokeEnd + 240;
const finishedHold = 1400;

// Fine ink grain — isotropic, so no horizontal streaks.
const grain = document.createElement("canvas");
grain.width = grain.height = 96;
const gx = grain.getContext("2d");
const img = gx.createImageData(96, 96);
for (let i = 0; i < img.data.length; i += 4) {
  const n = Math.random();
  img.data[i] = 24; img.data[i + 1] = 19; img.data[i + 2] = 15;
  img.data[i + 3] = n > .05 ? 255 : 205;
}
gx.putImageData(img, 0, 0);
let pigment;

function pressureAt(progress) {
  const bend = value => value * value * (3 - 2 * value);
  const contact = bend(Math.min(1, progress / .19));
  const release = bend(Math.min(1, (1 - progress) / .25));
  return .1 + .9 * contact * release;
}

function layStroke(context, stroke, progress) {
  const reach = progress * stroke.length;
  const points = stroke.points;
  let segment = 1;
  let tip = points[0];
  context.save();
  context.clip(stroke.outline);
  context.fillStyle = pigment;
  context.beginPath();
  const step = 2;
  for (let offset = 0; offset < reach + step; offset += step) {
    const traveled = Math.min(offset, reach);
    while (segment < points.length - 1 && traveled > stroke.dist[segment]) segment++;
    const start = points[segment - 1];
    const end = points[segment];
    const fraction = (traveled - stroke.dist[segment - 1]) / (stroke.dist[segment] - stroke.dist[segment - 1]);
    tip = start.map((value, axis) => value + (end[axis] - value) * fraction);
    const radius = 4 + 15 * pressureAt(traveled / stroke.length);
    context.moveTo(tip[0] + radius, tip[1]);
    context.arc(tip[0], tip[1], radius, 0, 2 * Math.PI);
  }
  context.fill();
  context.restore();
  return tip;
}

function brushTilt(dx, dy) {
  const distance = Math.hypot(dx, dy) || 1;
  return (-.14 * dx + .035 * dy) / distance;
}

function tangentTilt(stroke, progress) {
  const reach = progress * stroke.length;
  // Sample a short span so closely spaced points don't make the handle twitch.
  function sample(distance) {
    let i = 1;
    while (i < stroke.points.length - 1 && stroke.dist[i] < distance) i++;
    const from = stroke.points[i - 1];
    const to = stroke.points[i];
    const span = stroke.dist[i] - stroke.dist[i - 1] || 1;
    return from.map((value, axis) => value + (to[axis] - value) * (distance - stroke.dist[i - 1]) / span);
  }
  const from = sample(Math.max(0, reach - 10));
  const to = sample(Math.min(stroke.length, reach + 10));
  return brushTilt(to[0] - from[0], to[1] - from[1]);
}

function liftBetween(previous, next, fraction) {
  const from = previous.points.at(-1);
  const to = next.points[0];
  const before = previous.points.at(-2);
  const after = next.points[1];
  const distance = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const reach = Math.min(29, 6 + distance * .29);
  const outgoing = Math.hypot(from[0] - before[0], from[1] - before[1]) || 1;
  const incoming = Math.hypot(after[0] - to[0], after[1] - to[1]) || 1;
  const departure = from.map((value, axis) => value + (value - before[axis]) * reach / outgoing);
  const approach = to.map((value, axis) => value - (after[axis] - value) * reach / incoming);
  const t = fraction * fraction * (3 - 2 * fraction);
  const u = 1 - t;
  const tip = from.map((value, axis) =>
    u ** 3 * value + 3 * u * u * t * departure[axis] + 3 * u * t * t * approach[axis] + t ** 3 * to[axis]
  );
  const arc = Math.sin(Math.PI * fraction) ** 2;
  const tangent = from.map((value, axis) =>
    u * u * (departure[axis] - value) +
    2 * u * t * (approach[axis] - departure[axis]) +
    t * t * (to[axis] - approach[axis])
  );
  const restingTilt = (1 - t) * tangentTilt(previous, 1) + t * tangentTilt(next, 0);
  return {
    tip,
    lift: arc * Math.min(previous.characterEnd ? 29 : 19, 7 + distance * .17),
    turn: restingTilt * (1 - arc) + brushTilt(...tangent) * arc
  };
}

function paintBrush(x, y, lift, pressure, turn) {
  ink.save();
  ink.translate(x, y - lift);
  ink.rotate(.48 + turn + lift / 440);
  ink.scale(.62, .62);
  ink.shadowColor = "rgba(40, 30, 20, .23)";
  ink.shadowOffsetX = 2 + lift * .18;
  ink.shadowOffsetY = 2 + lift * .32;
  ink.shadowBlur = 3 + lift * .27;
  const wood = ink.createLinearGradient(-6, 0, 6, 0);
  wood.addColorStop(0, "#2a1a11");
  wood.addColorStop(.45, "#9c6b40");
  wood.addColorStop(1, "#3f2619");
  ink.fillStyle = wood;
  ink.beginPath(); ink.roundRect(-6, -190, 12, 150, 5); ink.fill();
  ink.fillStyle = "#d8bd8b"; ink.fillRect(-6, -50, 12, 9);
  ink.shadowColor = "transparent";
  const hairs = ink.createLinearGradient(0, -40, 0, 0);
  hairs.addColorStop(0, "#a89070");
  hairs.addColorStop(.55, "#574a3e");
  hairs.addColorStop(1, "#1f1712");
  ink.fillStyle = hairs;
  ink.beginPath();
  const spread = 1 + pressure * .55;
  const contact = pressure * 4;
  ink.moveTo(-6, -40);
  ink.bezierCurveTo(-11 * spread, -24, -5 * spread, -9 + contact, 0, 0);
  ink.bezierCurveTo(3 * spread, -8 + contact, 10 * spread, -25, 6, -40);
  ink.closePath(); ink.fill();
  ink.restore();
}

function animateScroll(onFinished) {
  if (!ink || reducedMotion.matches) return;
  cancelAnimationFrame(animationFrame);
  canvas.hidden = false;
  fallback.hidden = true;
  if (!pigment) {
    pigment = ink.createPattern(grain, "repeat");
    pigment?.setTransform(new DOMMatrix().scale(.45));
  }
  ink.setTransform(scale, 0, 0, scale, 0, 0);
  settled.clearRect(0, 0, W, H);
  settled.fillStyle = pigment;
  let completed = 0;
  function draw(start, now) {
    const elapsed = now - start;
    const roll = Math.min(elapsed / 760, 1);
    const open = 1 - (1 - roll) ** 3;
    paper.style.clipPath = `inset(0 ${(1 - open) * 100}% 0 0)`;
    roller.style.left = `calc(${open * 100}% - ${open} * 1.1rem)`;
    while (completed < strokes.length && elapsed >= timeline[completed].end) {
      const stroke = strokes[completed++];
      if (stroke.characterEnd) settled.fill(stroke.outline);
      else layStroke(settled, stroke, 1);
    }
    ink.clearRect(0, 0, W, H);
    ink.drawImage(settledInk, 0, 0, W, H);

    const previous = strokes[completed - 1];
    const next = strokes[completed];
    let tip = previous ? previous.points.at(-1) : strokes[0].points[0];
    let lift = 30 * (1 - Math.min(elapsed / timeline[0].start, 1));
    let pressure = 0;
    let turn = previous ? tangentTilt(previous, 1) : tangentTilt(strokes[0], 0);
    if (next && elapsed >= timeline[completed].start) {
      const { start, end } = timeline[completed];
      const fraction = (elapsed - start) / (end - start);
      const progress = fraction * fraction * (3 - 2 * fraction);
      tip = layStroke(ink, next, progress);
      pressure = pressureAt(progress);
      turn = tangentTilt(next, progress);
    } else if (previous && next) {
      const end = timeline[completed - 1].end;
      const fraction = (elapsed - end) / (timeline[completed].start - end);
      ({ tip, lift, turn } = liftBetween(previous, next, fraction));
    }
    if (elapsed > 620 && elapsed < finish) {
      ink.save();
      const fade = Math.max(0, (elapsed - lastStrokeEnd) / (finish - lastStrokeEnd));
      ink.globalAlpha = 1 - fade;
      const exit = fade * fade;
      paintBrush(tip[0] + exit * 24, tip[1], lift + exit * 49, pressure, turn + exit * .11);
      ink.restore();
    }
    if (elapsed < finish) animationFrame = requestAnimationFrame(time => draw(start, time));
    else onFinished?.();
  }
  animationFrame = requestAnimationFrame(time => draw(time, time));
}

function startEntry() {
  replay.hidden = !ink || reducedMotion.matches;
  if (!ink || reducedMotion.matches || location.hash) return;
  entry.querySelector(".entry-screen").append(opening);
  entry.showModal();
  animateScroll(() => {
    entryTimer = setTimeout(() => {
      entry.classList.add("entry-leaving");
      entryTimer = setTimeout(() => entry.close(), 480);
    }, finishedHold);
  });
}
setTimeout(startEntry, 120);

entry.addEventListener("close", () => {
  clearTimeout(entryTimer);
  cancelAnimationFrame(animationFrame);
  demo.append(opening);
  canvas.hidden = true;
  fallback.hidden = false;
  paper.style.clipPath = "";
  roller.style.left = "";
});
replay.addEventListener("click", () => animateScroll());
reducedMotion.addEventListener("change", () => {
  replay.hidden = !ink || reducedMotion.matches;
  if (reducedMotion.matches) {
    if (entry.open) entry.close();
    cancelAnimationFrame(animationFrame);
    canvas.hidden = true;
    fallback.hidden = false;
    paper.style.clipPath = "";
    roller.style.left = "";
  }
});
} // end brush animation
