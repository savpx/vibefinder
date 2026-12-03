/*
 * Home screen: the approved "smooth" starfield and the typewriter title.
 * Survey screen: the same field, mounted a second time as a quiet backdrop.
 *
 * Every canvas is deliberately tiny (one canvas pixel = 4 CSS pixels) and is
 * upscaled with `image-rendering: pixelated`. Nothing here allocates inside the
 * frame loop: star objects are reused and colours are constant strings.
 *
 * Only the field of the active screen runs, and only while the tab is visible.
 */

const SCALE = 4;
const TRAIL_STYLE = 'rgba(0,0,0,0.11)';
const CRUISE = 0.42;
const BOOST = 1.45;
const BOOST_MS = 700;
const STAR_DIV = 170;
const MIN_STARS = 120;
const MAX_STARS = 280;
const FOV_FACTOR = 0.55;
const PARALLAX = 0.09;
const TYPE_MS = 75;
const SPACE_MS = 130;

/* The survey keeps the same look at 60% of the home density and drifts slowly. */
const SURVEY_DENSITY = 0.6;
const SURVEY_CRUISE = 0.16;
const SURVEY_MIN_STARS = 36;

const COLORS = [
  { hex: '#c4ccde', alpha: 0.3 },
  { hex: '#82a0e1', alpha: 0.3 },
  { hex: '#f08cbe', alpha: 0.38 },
];

const TITLES = {
  ru: 'НАЙДИ СВОЮ\nАТМОСФЕРУ',
  en: 'FIND YOUR OWN\nATMOSPHERE',
};

const reduceQuery = typeof window.matchMedia === 'function'
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : null;
const finePointerQuery = typeof window.matchMedia === 'function'
  ? window.matchMedia('(hover: hover) and (pointer: fine)')
  : null;

let homeField = null;
let surveyField = null;

let titleEl = null;
let heroWrap = null;
let caretEl = null;
let typeTimer = null;
let fallbackTimer = null;
let entranceToken = 0;

let resizeTimer = null;
let started = false;

function prefersReducedMotion() {
  const forced = document.documentElement.dataset.motion;
  if (forced === 'force') return false;
  if (forced === 'off') return true;
  return Boolean(reduceQuery && reduceQuery.matches);
}

function currentLanguage() {
  return document.documentElement.lang === 'en' ? 'en' : 'ru';
}

function isHomeActive() {
  const shell = document.querySelector('.page-shell');
  return Boolean(shell) && shell.dataset.activeScreen === 'home';
}

function viewportSize() {
  const root = document.documentElement;
  return {
    width: root.clientWidth || window.innerWidth || 1,
    height: root.clientHeight || window.innerHeight || 1,
  };
}

function randomColor() {
  const roll = Math.random();
  if (roll > 0.96) return 2;
  if (roll > 0.8) return 1;
  return 0;
}

function resetStar(star) {
  star.x = Math.random() * 2 - 1;
  star.y = Math.random() * 2 - 1;
  star.z = 1;
  star.color = randomColor();
}

function sizeField(field) {
  if (!field || !field.canvas) return;
  const view = viewportSize();
  field.W = Math.max(2, Math.ceil(view.width / SCALE));
  field.H = Math.max(2, Math.ceil(view.height / SCALE));
  if (field.canvas.width !== field.W || field.canvas.height !== field.H) {
    field.canvas.width = field.W;
    field.canvas.height = field.H;
  }
  buildStars(field);
}

function buildStars(field) {
  const view = viewportSize();
  const mobile = view.width <= 600;
  let count = Math.round((field.W * field.H) / STAR_DIV);
  count = Math.max(MIN_STARS, Math.min(MAX_STARS, count));
  if (mobile) count = Math.max(60, Math.round(count / 2));
  if (field.density !== 1) count = Math.max(SURVEY_MIN_STARS, Math.round(count * field.density));

  field.stars = new Array(count);
  for (let i = 0; i < count; i += 1) {
    const star = { x: 0, y: 0, z: 0, color: 0 };
    resetStar(star);
    star.z = 0.05 + Math.random() * 0.95;
    field.stars[i] = star;
  }
}

function drawStars(field, dt, now) {
  const { ctx, W, H } = field;
  if (!ctx) return;

  const boosting = field.interactive && now < field.boostUntil;
  const target = boosting ? BOOST : field.cruise;
  field.speed += (target - field.speed) * Math.min(1, dt * (boosting ? 6 : 1));

  if (field.interactive) {
    field.px += (field.tpx - field.px) * Math.min(1, dt * 2.5);
    field.py += (field.tpy - field.py) * Math.min(1, dt * 2.5);
  }

  const cx = W / 2 + field.px * W * PARALLAX;
  const cy = H / 2 + field.py * H * PARALLAX;
  const fov = W * FOV_FACTOR;

  ctx.fillStyle = TRAIL_STYLE;
  ctx.fillRect(0, 0, W, H);
  ctx.lineWidth = 1;

  const stars = field.stars;
  for (let i = 0; i < stars.length; i += 1) {
    const star = stars[i];
    const zPrev = star.z;
    star.z -= field.speed * dt;

    if (star.z <= 0.05) {
      resetStar(star);
      continue;
    }

    const x0 = cx + (star.x / zPrev) * fov;
    const y0 = cy + (star.y / zPrev) * fov;
    const x1 = cx + (star.x / star.z) * fov;
    const y1 = cy + (star.y / star.z) * fov;

    if (x1 < -30 || x1 > W + 30 || y1 < -30 || y1 > H + 30) {
      if (x1 > 90 || x1 < -90 || y1 > 90 || y1 < -90) resetStar(star);
      continue;
    }

    const fadeIn = Math.min(1, (1 - star.z) * 2.2);
    const color = COLORS[star.color];
    ctx.globalAlpha = fadeIn * color.alpha;
    ctx.strokeStyle = color.hex;
    ctx.beginPath();
    ctx.moveTo(Math.round(x0) + 0.5, Math.round(y0) + 0.5);
    ctx.lineTo(Math.round(x1) + 0.5, Math.round(y1) + 0.5);
    ctx.stroke();

    ctx.globalAlpha = Math.min(1, fadeIn * color.alpha * 1.8);
    ctx.fillStyle = color.hex;
    ctx.fillRect(Math.round(x1), Math.round(y1), 1, 1);
  }

  ctx.globalAlpha = 1;
}

function drawStatic(field) {
  const { ctx, W, H } = field;
  if (!ctx) return;
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, W, H);
  ctx.lineWidth = 1;

  const cx = W / 2;
  const cy = H / 2;
  const fov = W * FOV_FACTOR;

  const stars = field.stars;
  for (let i = 0; i < stars.length; i += 1) {
    const star = stars[i];
    if (star.z <= 0.06) continue;
    const zPrev = Math.min(1, star.z + 0.02);
    const x0 = cx + (star.x / zPrev) * fov;
    const y0 = cy + (star.y / zPrev) * fov;
    const x1 = cx + (star.x / star.z) * fov;
    const y1 = cy + (star.y / star.z) * fov;
    const fadeIn = Math.min(1, (1 - star.z) * 2.2);
    const color = COLORS[star.color];
    ctx.globalAlpha = fadeIn * color.alpha;
    ctx.strokeStyle = color.hex;
    ctx.beginPath();
    ctx.moveTo(Math.round(x0) + 0.5, Math.round(y0) + 0.5);
    ctx.lineTo(Math.round(x1) + 0.5, Math.round(y1) + 0.5);
    ctx.stroke();
    ctx.fillStyle = color.hex;
    ctx.fillRect(Math.round(x1), Math.round(y1), 1, 1);
  }

  ctx.globalAlpha = 1;
}

function clearField(field) {
  if (!field.ctx) return;
  field.ctx.globalAlpha = 1;
  field.ctx.fillStyle = '#000000';
  field.ctx.fillRect(0, 0, field.W, field.H);
}

function createField({ canvasId, density = 1, cruise = CRUISE, interactive = false }) {
  const field = {
    canvas: document.getElementById(canvasId),
    ctx: null,
    W: 0,
    H: 0,
    stars: [],
    active: false,
    running: false,
    raf: 0,
    lastDrawn: 0,
    speed: 0,
    boostUntil: 0,
    px: 0,
    py: 0,
    tpx: 0,
    tpy: 0,
    density,
    cruise,
    interactive,
  };

  if (field.canvas && typeof field.canvas.getContext === 'function') {
    field.ctx = field.canvas.getContext('2d', { alpha: false });
  }

  field.frame = (now) => {
    if (!field.running) return;
    if (!field.lastDrawn) field.lastDrawn = now;
    const dt = Math.min(0.05, (now - field.lastDrawn) / 1000);
    field.lastDrawn = now;
    drawStars(field, dt, now);
    if (field.running) field.raf = window.requestAnimationFrame(field.frame);
  };

  return field;
}

function startField(field) {
  if (!field || !field.ctx || field.running || !field.active || document.hidden) return;
  if (prefersReducedMotion()) {
    drawStatic(field);
    return;
  }
  field.running = true;
  field.lastDrawn = 0;
  field.speed = 0;
  field.raf = window.requestAnimationFrame(field.frame);
}

function stopField(field) {
  if (!field) return;
  field.running = false;
  if (field.raf) {
    window.cancelAnimationFrame(field.raf);
    field.raf = 0;
  }
}

function setFieldActive(field, on) {
  if (!field) return;
  if (on) {
    if (field.active) return;
    field.active = true;
    if (prefersReducedMotion()) drawStatic(field);
    else startField(field);
    return;
  }
  if (!field.active) return;
  field.active = false;
  stopField(field);
}

/* ------------------------------------------------------------------------- */
/* Title                                                                     */
/* ------------------------------------------------------------------------- */

function clearTypeTimer() {
  if (typeTimer !== null) {
    window.clearTimeout(typeTimer);
    typeTimer = null;
  }
}

function clearFallbackTimer() {
  if (fallbackTimer !== null) {
    window.clearTimeout(fallbackTimer);
    fallbackTimer = null;
  }
}

function setReady() {
  clearFallbackTimer();
  if (heroWrap) heroWrap.classList.remove('is-entering');
}

function titleText() {
  return TITLES[currentLanguage()] || TITLES.ru;
}

function typeCharacter(token, index, title) {
  if (token !== entranceToken || !titleEl) return;
  if (index >= title.length) {
    if (caretEl) {
      caretEl.remove();
      caretEl = null;
    }
    setReady();
    return;
  }

  const char = title[index];
  const next = index + 1;
  titleEl.textContent = title.slice(0, next);
  if (caretEl) titleEl.appendChild(caretEl);
  typeTimer = window.setTimeout(
    () => typeCharacter(token, next, title),
    char === ' ' ? SPACE_MS : TYPE_MS,
  );
}

function introDelay() {
  const mode = document.documentElement.dataset.intro;
  if (mode === 'full') return 900;
  if (mode === 'short') return 400;
  return 250;
}

let hasTyped = false;

function setCompleteTitle() {
  if (!titleEl) return;
  const title = titleText();
  titleEl.setAttribute('aria-label', title.replace(/\n/g, ' '));
  titleEl.textContent = title;
  if (caretEl) {
    caretEl.remove();
    caretEl = null;
  }
  clearTypeTimer();
  clearFallbackTimer();
  setReady();
}

function playEntrance() {
  if (!titleEl || !heroWrap) return;
  const shouldType = !hasTyped
    && document.documentElement.dataset.intro === 'full'
    && !prefersReducedMotion();
  hasTyped = true;

  if (!shouldType) {
    entranceToken += 1;
    setCompleteTitle();
    return;
  }

  const token = ++entranceToken;
  clearTypeTimer();
  clearFallbackTimer();

  const title = titleText();
  titleEl.setAttribute('aria-label', title.replace(/\n/g, ' '));

  heroWrap.classList.add('is-entering');
  titleEl.textContent = '';
  caretEl = document.createElement('span');
  caretEl.className = 'caret';
  caretEl.setAttribute('aria-hidden', 'true');
  titleEl.appendChild(caretEl);

  typeTimer = window.setTimeout(() => typeCharacter(token, 0, title), introDelay());
  fallbackTimer = window.setTimeout(() => {
    if (token !== entranceToken) return;
    setReady();
  }, 7000);
}

/* Language switch while home is visible: show the new title complete. */
function retypeTitle() {
  entranceToken += 1;
  setCompleteTitle();
}

function resetEntrance() {
  entranceToken += 1;
  clearTypeTimer();
  clearFallbackTimer();
  if (caretEl) {
    caretEl.remove();
    caretEl = null;
  }
  setReady();
}

/* ------------------------------------------------------------------------- */
/* Public                                                                    */
/* ------------------------------------------------------------------------- */

export function burstHome() {
  if (!homeField || !homeField.active || prefersReducedMotion()) return;
  homeField.boostUntil = performance.now() + BOOST_MS;
}

export function initStarfield() {
  if (started) return;
  started = true;

  homeField = createField({ canvasId: 'starfield', interactive: true });
  surveyField = createField({
    canvasId: 'survey-starfield',
    density: SURVEY_DENSITY,
    cruise: SURVEY_CRUISE,
  });

  titleEl = document.getElementById('home-title');
  heroWrap = document.querySelector('.hero-wrap');

  sizeField(homeField);
  sizeField(surveyField);
  if (prefersReducedMotion()) drawStatic(homeField);

  window.addEventListener('pointermove', (event) => {
    if (!homeField.active || prefersReducedMotion()) return;
    if (finePointerQuery && !finePointerQuery.matches) return;
    const view = viewportSize();
    homeField.tpx = (event.clientX / Math.max(view.width, 1)) * 2 - 1;
    homeField.tpy = (event.clientY / Math.max(view.height, 1)) * 2 - 1;
  }, { passive: true });

  document.documentElement.addEventListener('pointerleave', () => {
    if (!homeField) return;
    homeField.tpx = 0;
    homeField.tpy = 0;
  });

  window.addEventListener('pointerdown', () => {
    if (!homeField.active || prefersReducedMotion()) return;
    homeField.boostUntil = performance.now() + BOOST_MS;
  }, { passive: true });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopField(homeField);
      stopField(surveyField);
      return;
    }
    [homeField, surveyField].forEach((field) => {
      if (!field.active) return;
      if (prefersReducedMotion()) drawStatic(field);
      else startField(field);
    });
  });

  window.addEventListener('resize', () => {
    if (resizeTimer !== null) window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      resizeTimer = null;
      [homeField, surveyField].forEach((field) => {
        sizeField(field);
        if (!field.active) return;
        if (prefersReducedMotion()) drawStatic(field);
        else if (field.running) {
          field.lastDrawn = 0;
          clearField(field);
        }
      });
    }, 150);
  }, { passive: true });

  window.addEventListener('vibefinder:screen', (event) => {
    const screen = event.detail && event.detail.screen;
    const wasHome = Boolean(homeField && homeField.active);
    setFieldActive(homeField, screen === 'home');
    setFieldActive(surveyField, screen === 'survey');
    if (screen === 'home' && !wasHome) playEntrance();
    else if (screen !== 'home' && wasHome) resetEntrance();
  });

  window.addEventListener('vibe-language-change', () => {
    if (!homeField.active) return;
    retypeTitle();
  });

  const onReducedChange = () => {
    if (prefersReducedMotion()) {
      stopField(homeField);
      stopField(surveyField);
      if (homeField.active) {
        drawStatic(homeField);
        playEntrance();
      }
      if (surveyField.active) drawStatic(surveyField);
      return;
    }
    [homeField, surveyField].forEach((field) => {
      if (field.active && !document.hidden) startField(field);
    });
  };

  if (reduceQuery) {
    if (typeof reduceQuery.addEventListener === 'function') {
      reduceQuery.addEventListener('change', onReducedChange);
    } else if (typeof reduceQuery.addListener === 'function') {
      reduceQuery.addListener(onReducedChange);
    }
  }

  if (isHomeActive()) {
    setFieldActive(homeField, true);
    playEntrance();
  }
}
