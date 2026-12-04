(() => {
  const studio = document.querySelector(".studio");
  const board = studio.querySelector(".studio-board");
  const canvas = board.querySelector("canvas");
  const ink = canvas.getContext("2d");
  if (!ink || !window.PointerEvent) return;

  const character = studio.querySelector("#studio-character");
  const trace = studio.querySelector("#studio-trace");
  const grid = studio.querySelector("#studio-grid");
  const undo = studio.querySelector("#studio-undo");
  const clear = studio.querySelector("#studio-clear");
  const save = studio.querySelector("#studio-save");
  const reference = studio.querySelector(".studio-reference img");
  const models = { ren: "/ren-study.jpg", bi: "/practice/bi.jpg", xing: "/practice/xing.jpg", wen: "/practice/wen.jpg" };
  const drawings = new Map();
  let pointer = null;
  let stroke;

  function drawing() {
    return drawings.get(character.value);
  }

  ink.strokeStyle = ink.fillStyle = "#261813";
  ink.lineWidth = 12;
  ink.lineCap = "round";
  ink.lineJoin = "round";

  function dot([x, y]) {
    ink.beginPath();
    ink.arc(x, y, ink.lineWidth / 2, 0, Math.PI * 2);
    ink.fill();
  }

  function line(from, to) {
    ink.beginPath();
    ink.moveTo(...from);
    ink.lineTo(...to);
    ink.stroke();
  }

  function redraw() {
    const { strokes, cleared } = drawing();
    ink.clearRect(0, 0, canvas.width, canvas.height);
    for (const points of strokes) {
      dot(points[0]);
      for (let i = 1; i < points.length; i++) line(points[i - 1], points[i]);
    }
    clear.disabled = save.disabled = !strokes.length;
    undo.disabled = !strokes.length && !cleared.length;
  }

  function selectCharacter() {
    if (pointer !== null && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
    pointer = null;
    const key = character.value;
    if (!drawings.has(key)) drawings.set(key, { strokes: [], cleared: [] });
    reference.src = models[key];
    board.style.setProperty("--trace-image", 'url("' + models[key] + '")');
    redraw();
  }

  function point(event) {
    const rect = canvas.getBoundingClientRect();
    return [
      (event.clientX - rect.left) * canvas.width / rect.width,
      (event.clientY - rect.top) * canvas.height / rect.height
    ];
  }

  canvas.addEventListener("pointerdown", event => {
    if (pointer !== null || event.button !== 0) return;
    pointer = event.pointerId;
    canvas.setPointerCapture(pointer);
    stroke = [point(event)];
    drawing().strokes.push(stroke);
    dot(stroke[0]);
    clear.disabled = save.disabled = undo.disabled = false;
  });

  canvas.addEventListener("pointermove", event => {
    if (event.pointerId !== pointer) return;
    const current = point(event);
    line(stroke.at(-1), current);
    stroke.push(current);
  });

  for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) {
    canvas.addEventListener(event, event => {
      if (event.pointerId === pointer) pointer = null;
    });
  }

  character.addEventListener("change", selectCharacter);
  trace.addEventListener("change", () => board.classList.toggle("has-trace", trace.checked));
  grid.addEventListener("change", () => board.classList.toggle("has-grid", grid.checked));

  undo.addEventListener("click", () => {
    const current = drawing();
    if (current.strokes.length) current.strokes.pop();
    else {
      current.strokes = current.cleared;
      current.cleared = [];
    }
    redraw();
  });

  clear.addEventListener("click", () => {
    const current = drawing();
    current.cleared = current.strokes;
    current.strokes = [];
    redraw();
  });

  save.addEventListener("click", () => {
    const output = document.createElement("canvas");
    output.width = canvas.width;
    output.height = canvas.height;
    const paper = output.getContext("2d");
    paper.fillStyle = "#fffaf0";
    paper.fillRect(0, 0, output.width, output.height);
    paper.drawImage(canvas, 0, 0);
    const download = document.createElement("a");
    download.href = output.toDataURL("image/png");
    download.download = "between-the-strokes-" + character.value + ".png";
    download.click();
  });

  selectCharacter();
  studio.hidden = false;
})();
