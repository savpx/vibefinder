/*
 * 2D moon fallback.
 *
 * The home screen uses the WebGL moon in js/moon3d.js. This module stays as the
 * no-WebGL fallback and is still mounted while the survey/creation screens are
 * visible: a black canvas with the pre-rendered crimson moon, pointer parallax,
 * and a very slow float. There are no stars or particle animations.
 */

let canvas = null;
let ctx = null;
let rafId = 0;
let running = false;
let active = false;
let suppressed = false;

let dpr = 1;
let width = 0;
let height = 0;

let moonImage = null;
let moonVisible = true;
let pointerX = 0;
let pointerY = 0;
let pointerSmoothX = 0;
let pointerSmoothY = 0;
let homeScroll = 0;
let wheelTarget = 0;
let wheelOffset = 0;

let lastTime = 0;
const reduceQuery = typeof window.matchMedia === 'function'
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : null;
let reduce = false;

function prefersReduce() {
  const forced = document.documentElement.dataset.motion;
  if (forced === 'force') return false;
  if (forced === 'off') return true;
  return Boolean(reduceQuery && reduceQuery.matches);
}

function onPointerMove(event) {
  pointerX = (event.clientX / Math.max(width, 1) - 0.5) * 2;
  pointerY = (event.clientY / Math.max(height, 1) - 0.5) * 2;
}

function onTouchMove(event) {
  const touch = event.touches[0];
  if (!touch) return;
  pointerX = (touch.clientX / Math.max(width, 1) - 0.5) * 2;
  pointerY = (touch.clientY / Math.max(height, 1) - 0.5) * 2;
}

function onWheel(event) {
  if (document.querySelector('.page-shell')?.dataset.activeScreen !== 'home') return;
  wheelTarget = Math.max(-1, Math.min(1, wheelTarget - event.deltaY * 0.00022));
}

function onHomeScroll() {
  const home = document.getElementById('home-screen');
  if (!home) return;
  const max = Math.max(1, home.scrollHeight - home.clientHeight);
  homeScroll = Math.min(1, Math.max(0, home.scrollTop / max));
}

function drawMoon(shiftX, shiftY, time) {
  if (!moonImage || !moonImage.complete || !moonVisible) return;
  const radius = height * 0.52;
  const size = radius * 2;
  const x = width / 2 - radius + shiftX * 0.7 + Math.sin(time * 0.07) * 5;
  const y = height - radius * 0.94 + shiftY * 0.7 + Math.cos(time * 0.05) * 4;
  ctx.save();
  ctx.globalAlpha = 0.94;
  ctx.drawImage(moonImage, x, y, size, size);
  ctx.restore();
}

function draw(dt, time) {
  if (!ctx) return;
  ctx.clearRect(0, 0, width, height);

  pointerSmoothX += (pointerX - pointerSmoothX) * Math.min(1, dt * 7 + 0.05);
  pointerSmoothY += (pointerY - pointerSmoothY) * Math.min(1, dt * 7 + 0.05);
  wheelOffset += (wheelTarget - wheelOffset) * Math.min(1, dt * 5 + 0.04);
  const shiftX = pointerSmoothX * 11 + wheelOffset * 16;
  const shiftY = pointerSmoothY * 7 - homeScroll * 24 - wheelOffset * 46;

  drawMoon(shiftX, shiftY, time);
}

function frame(now) {
  if (!running) return;
  if (!lastTime) lastTime = now;
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  draw(dt, now / 1000);
  rafId = window.requestAnimationFrame(frame);
}

function drawStatic() {
  draw(0, 0);
}

function start() {
  if (running) return;
  if (!ctx) return;
  if (reduce) {
    drawStatic();
    return;
  }
  running = true;
  lastTime = 0;
  rafId = window.requestAnimationFrame(frame);
}

function stop() {
  running = false;
  if (rafId) {
    window.cancelAnimationFrame(rafId);
    rafId = 0;
  }
}

function resize() {
  if (!canvas || !ctx) return;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = Math.max(window.innerWidth, 1);
  height = Math.max(window.innerHeight, 1);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (reduce) drawStatic();
}

function onVisibility() {
  if (document.hidden) {
    stop();
  } else if (active && !suppressed && !reduce) {
    start();
  }
}

function onResize() {
  resize();
}

function onReduceChange() {
  reduce = prefersReduce();
  if (reduce) {
    stop();
    drawStatic();
  } else if (active && !suppressed && !document.hidden) {
    start();
  }
}

let resizeRaf = 0;
function onResizeThrottled() {
  if (resizeRaf) return;
  resizeRaf = window.requestAnimationFrame(() => {
    resizeRaf = 0;
    onResize();
  });
}

export function initSky() {
  canvas = document.getElementById('sky-canvas');
  if (!canvas || typeof canvas.getContext !== 'function') return;

  ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  moonImage = new Image();
  moonImage.decoding = 'async';
  moonImage.src = 'img/moon/moon-disc.webp?v=1';
  moonImage.onload = () => {
    if (reduce) drawStatic();
  };

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('touchmove', onTouchMove, { passive: true });
  window.addEventListener('wheel', onWheel, { passive: true });
  document.getElementById('home-screen')?.addEventListener('scroll', onHomeScroll, { passive: true });
  window.addEventListener('vibefinder:screen', (event) => {
    moonVisible = event.detail?.screen === 'home';
    if (!moonVisible) {
      wheelTarget = 0;
      wheelOffset = 0;
    }
    if (reduce) drawStatic();
  });

  reduce = prefersReduce();
  if (reduceQuery) {
    if (typeof reduceQuery.addEventListener === 'function') {
      reduceQuery.addEventListener('change', onReduceChange);
    } else if (typeof reduceQuery.addListener === 'function') {
      reduceQuery.addListener(onReduceChange);
    }
  }

  window.addEventListener('resize', onResizeThrottled, { passive: true });
  window.addEventListener('orientationchange', onResizeThrottled, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);

  resize();

  if (active && !document.hidden && !reduce && !suppressed) start();
}

export function setSkyActive(isActive) {
  active = Boolean(isActive);
  if (active && !document.hidden && !suppressed) {
    start();
  } else {
    stop();
  }
}

export function setSkySuppressed(isSuppressed) {
  suppressed = Boolean(isSuppressed);
  if (suppressed) {
    stop();
  } else if (active && !document.hidden && !reduce) {
    start();
  }
}
