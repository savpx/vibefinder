/*
 * The diagonal pixel wipe used only for home -> survey.
 *
 * The overlay is a low-resolution canvas whose grid is derived from the
 * viewport at the product's 4 CSS px atom: 360x225 cells at 1440x900, 90x200
 * at 360x800. Cells stay square when the canvas is upscaled with
 * `image-rendering: pixelated`. 16 discrete steps, 360 ms in and 300 ms out
 * (30% shorter on phones), so it never reads as a slideshow.
 *
 * One reusable ImageData buffer means a transition allocates nothing per step.
 */

const ATOM = 4;
const STEPS = 16;
const IN_MS = 360;
const OUT_MS = 300;

let overlay = null;
let context = null;
let buffer = null;
let cols = 2;
let rows = 2;
let token = 0;
let reducedCheck = () => false;

function viewportSize() {
  const root = document.documentElement;
  return {
    width: root.clientWidth || window.innerWidth || 1,
    height: root.clientHeight || window.innerHeight || 1,
  };
}

function sizeOverlay() {
  if (!overlay || !context) return;
  const view = viewportSize();
  cols = Math.max(2, Math.ceil(view.width / ATOM));
  rows = Math.max(2, Math.ceil(view.height / ATOM));
  if (overlay.width !== cols || overlay.height !== rows) {
    overlay.width = cols;
    overlay.height = rows;
  }
  buffer = context.createImageData(cols, rows);
}

function duration(base) {
  return window.innerWidth <= 600 ? Math.round(base * 0.7) : base;
}

function draw(progress, mode) {
  if (!context || !buffer) return;
  const pixels = buffer.data;
  const entering = mode === 'in';
  const maxDistance = cols + rows - 2;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const distance = (x + y) / maxDistance;
      const on = entering
        ? progress > distance * 0.92
        : progress < 1 - distance * 0.92;
      const offset = (y * cols + x) * 4;
      pixels[offset] = 0;
      pixels[offset + 1] = 0;
      pixels[offset + 2] = 0;
      pixels[offset + 3] = on ? 255 : 0;
    }
  }
  context.putImageData(buffer, 0, 0);
}

function clear() {
  if (context) context.clearRect(0, 0, cols, rows);
}

function animate(mode, baseDuration, done) {
  if (!context) {
    if (done) done();
    return;
  }
  sizeOverlay();
  const current = ++token;
  const total = duration(baseDuration);
  const startedAt = performance.now();

  const tick = (now) => {
    if (current !== token) return;
    const raw = Math.min(1, (now - startedAt) / total);
    const progress = Math.round(raw * STEPS) / STEPS;
    draw(progress, mode);
    if (raw < 1) {
      window.requestAnimationFrame(tick);
      return;
    }
    if (mode === 'out') clear();
    if (done) done();
  };

  window.requestAnimationFrame(tick);
}

export function initWipe(options = {}) {
  if (overlay) return;
  reducedCheck = typeof options.reducedMotion === 'function'
    ? options.reducedMotion
    : () => false;

  overlay = document.createElement('canvas');
  overlay.className = 'wipe-canvas';
  overlay.setAttribute('aria-hidden', 'true');
  document.body.appendChild(overlay);

  context = overlay.getContext('2d');
  if (!context) {
    overlay.remove();
    overlay = null;
    return;
  }
  sizeOverlay();
  window.addEventListener('resize', sizeOverlay, { passive: true });
}

export function wipeIn(done) {
  if (reducedCheck()) {
    if (done) done();
    return;
  }
  animate('in', IN_MS, done);
}

export function wipeOut(done) {
  if (reducedCheck()) {
    clear();
    if (done) done();
    return;
  }
  animate('out', OUT_MS, done);
}

export function wipeCancel() {
  token += 1;
  clear();
}
