import type { exposure } from "./kq-four-study";

type Marker = { x: number; y: number; side: number; light: number };
type Slot = { x: number; y: number };

// Use CSS pixels so both the loupe and high-DPI screens preserve the gap
// between the two axils, even when their atlas positions nearly coincide.
export function drawPlantMarkers(c: CanvasRenderingContext2D, e: ReturnType<typeof exposure>, k: number): void {
  if (!(k > 0) || !c.canvas.width || !c.canvas.height) return;
  const view = c.getTransform(), ratio = view.a / k;
  const w = c.canvas.width / ratio, h = c.canvas.height / ratio;
  const marks: Marker[] = [];
  function add(site: { p: [number, number]; direct: number; field: number; scale: number }, side: number) {
    const x = site.p[0] * k + view.e / ratio, y = site.p[1] * k + view.f / ratio;
    // The simulation already reserves a zero-length tip while an axil wakes.
    if (site.scale <= 0 || x < 0 || x > w || y < 0 || y > h) return;
    // Direct light only. The simulation also includes diffuse light in site.light.
    marks.push({ x, y, side, light: site.direct * site.field });
  }
  for (const t of e.tips) add(t, 0);
  for (const n of e.nodes) if (n.status !== "removed") add(n, n.side);
  if (!marks.length) return;

  // Reserve one separate space per reading, with left/right slots for paired
  // axils. Keep even a dense family within the visible part of the canvas.
  const cols = Math.ceil(Math.sqrt(marks.length * w / h));
  const rows = Math.ceil(marks.length / cols);
  const preferred = Math.max(12, Math.sqrt(w * h / (8 * marks.length)));
  const pitch = Math.min(k > 1 ? 20 : 16, preferred, w / cols, h / rows);
  const nx = Math.max(cols, Math.floor(w / pitch)), ny = Math.max(rows, Math.floor(h / pitch));
  const free: Slot[] = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    free.push({ x: (i + .5) * w / nx, y: (j + .5) * h / ny });
  }
  const targets = marks.map(m => ({ x: m.x + m.side * pitch * .68, y: m.y }));
  const slots = targets.map(t => {
    let best = 0, distance = Infinity;
    for (let i = 0; i < free.length; i++) {
      const d = (t.x - free[i].x) ** 2 + (t.y - free[i].y) ** 2;
      if (d < distance) { best = i; distance = d; }
    }
    return free.splice(best, 1)[0];
  });

  // Pull the discs back towards their anchors wherever there is space.
  const r = pitch * .38;
  for (const f of [1, .5, .25]) slots.forEach((s, i) => {
    const x = s.x + (targets[i].x - s.x) * f, y = s.y + (targets[i].y - s.y) * f;
    if (x < r + 1 || x > w - r - 1 || y < r + 1 || y > h - r - 1) return;
    if (slots.some(p => p !== s && (p.x - x) ** 2 + (p.y - y) ** 2 < (pitch * .94) ** 2)) return;
    s.x = x; s.y = y;
  });

  // Reduce the sum of squared leader lengths to limit crossings in dense areas.
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < slots.length; i++) for (let j = 0; j < i; j++) {
      const a = marks[i], b = marks[j], u = slots[i], v = slots[j];
      if ((a.x - b.x) * (u.x - v.x) + (a.y - b.y) * (u.y - v.y) < 0) {
        slots[i] = v; slots[j] = u;
      }
    }
  }

  c.save();
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.lineCap = "round";
  c.beginPath();
  marks.forEach((m, i) => {
    const s = slots[i];
    if (Math.hypot(s.x - m.x, s.y - m.y) > r) {
      c.moveTo(m.x, m.y); c.lineTo(s.x, s.y);
    }
  });
  const ink = "#102d26", cream = "#fff8d7";
  c.strokeStyle = ink; c.lineWidth = 2.6; c.stroke();
  c.strokeStyle = cream; c.lineWidth = 1; c.stroke();

  const top = -Math.PI / 2, turn = 2 * Math.PI;
  c.lineWidth = pitch * .09;
  slots.forEach(({ x, y }, i) => {
    c.fillStyle = ink;
    c.beginPath(); c.arc(x, y, r, 0, turn); c.fill(); c.stroke();
    if (marks[i].light > 0) {
      c.fillStyle = "#ffca42";
      c.beginPath(); c.moveTo(x, y);
      c.arc(x, y, r * .8, top, top + turn * marks[i].light);
      c.fill();
    }
  });
  c.beginPath();
  c.restore();
}
