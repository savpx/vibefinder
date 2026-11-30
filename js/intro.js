
import { motion } from './motion.js?v=2';

const STORAGE_KEY = 'vibefinder:entrance:v1';

const FULL_HOLD_MS = 850; 
const FULL_FADE_MS = 1150; 
const SHORT_HOLD_MS = 40;
const SHORT_FADE_MS = 320;
const SETTLE_MARGIN_MS = 600;
const SKIP_FADE_MS = 240;

const root = document.documentElement;
const reducedMotionQuery = typeof window.matchMedia === 'function'
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : null;

function readVisited() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === '1';
  } catch (error) {
    return false;
  }
}

function markVisited() {
  try {
    window.localStorage.setItem(STORAGE_KEY, '1');
  } catch (error) {
  }
}

function prefersReducedMotion() {
  const forced = root.dataset.motion;
  if (forced === 'force') return false;
  if (forced === 'off') return true;
  return Boolean(reducedMotionQuery && reducedMotionQuery.matches);
}

function isHomeRoute() {
  return !/^#\/share\/[a-z0-9-]+\/?$/i.test(window.location.hash);
}

function forcedMode() {
  try {
    const value = new URLSearchParams(window.location.search).get('intro');
    if (value === 'full' || value === 'short' || value === 'none') return value;
  } catch (error) {
  }
  return null;
}

function playGsapIntro(veil, mode) {
  const gsap = motion.gsap;
  const bloom = veil.querySelector('.cinematic-intro__bloom');
  const vignette = veil.querySelector('.cinematic-intro__vignette');
  const grain = veil.querySelector('.cinematic-intro__grain');
  const full = mode === 'full';
  const hold = (full ? FULL_HOLD_MS : SHORT_HOLD_MS) / 1000;
  const fade = (full ? FULL_FADE_MS : SHORT_FADE_MS) / 1000;
  let finished = false;
  let timeline = null;
  const listeners = [];

  const removeListeners = () => {
    listeners.forEach(({ target, type, handler, options }) => {
      target.removeEventListener(type, handler, options);
    });
    listeners.length = 0;
  };

  const settle = () => {
    if (finished) return;
    finished = true;
    if (timeline) {
      timeline.kill();
      timeline = null;
    }
    removeListeners();
    root.dataset.intro = 'done';
    veil.style.removeProperty('opacity');
    veil.style.removeProperty('visibility');
  };

  const reveal = (skip = false) => {
    if (finished) return;
    if (timeline) {
      timeline.kill();
      timeline = null;
    }
    gsap.to(veil, {
      autoAlpha: 0,
      duration: skip ? SKIP_FADE_MS / 1000 : fade,
      ease: 'power2.inOut',
      onComplete: settle,
    });
  };

  const skip = () => reveal(true);
  const listen = (target, type, handler, options) => {
    target.addEventListener(type, handler, options);
    listeners.push({ target, type, handler, options });
  };

  listen(window, 'pointerdown', skip, { passive: true });
  listen(window, 'keydown', skip, { passive: true });
  listen(window, 'touchstart', skip, { passive: true });
  listen(window, 'wheel', skip, { passive: true });
  listen(document, 'visibilitychange', () => {
    if (document.hidden) settle();
  });
  listen(window, 'pagehide', settle);

  gsap.set(veil, { autoAlpha: 1 });
  if (bloom) gsap.set(bloom, { opacity: 0, scale: full ? 0.72 : 0.9 });
  if (vignette) gsap.set(vignette, { opacity: 0 });
  if (grain) gsap.set(grain, { opacity: 0 });

  timeline = gsap.timeline({ onComplete: settle });
  if (bloom) {
    timeline.to(bloom, {
      opacity: full ? 0.5 : 0.45,
      scale: full ? 1.12 : 1.04,
      duration: full ? 1.9 : 0.42,
      ease: 'power3.out',
    }, 0);
  }
  if (vignette) {
    timeline.to(vignette, {
      opacity: full ? 1 : 0.6,
      duration: full ? 0.7 : 0.36,
      ease: 'power2.out',
    }, 0);
  }
  if (grain) {
    timeline.to(grain, {
      opacity: full ? 0.22 : 0.18,
      duration: full ? 1.2 : 0.42,
      ease: 'power2.out',
    }, 0);
  }
  timeline.to(veil, {
    autoAlpha: 0,
    duration: fade,
    ease: 'power2.inOut',
  }, hold);
}

export function initCinematicIntro() {
  const veil = document.getElementById('cinematic-intro');
  if (!veil) return 'none';

  if (root.dataset.intro === 'none') return 'none';

  const forced = forcedMode();
  if (!forced && prefersReducedMotion()) {
    root.dataset.intro = 'none';
    motion.introMode = 'none';
    return 'none';
  }

  const mode = forced
    || (!isHomeRoute() ? 'none' : readVisited() ? 'short' : 'full');

  if (mode === 'none') {
    root.dataset.intro = 'none';
    motion.introMode = 'none';
    return 'none';
  }

  root.dataset.intro = mode;
  motion.introMode = mode;
  if (!forced) markVisited();

  if (motion.enabled && window.gsap) {
    playGsapIntro(veil, mode);
    return mode;
  }

  let activeFade = mode === 'full' ? FULL_FADE_MS : SHORT_FADE_MS;
  let holdTimer = null;
  let settleTimer = null;
  let finished = false;
  const listeners = [];

  const removeListeners = () => {
    listeners.forEach(({ target, type, handler, options }) => {
      target.removeEventListener(type, handler, options);
    });
    listeners.length = 0;
  };

  const settle = () => {
    if (finished) return;
    finished = true;
    if (settleTimer !== null) {
      window.clearTimeout(settleTimer);
      settleTimer = null;
    }
    if (holdTimer !== null) {
      window.clearTimeout(holdTimer);
      holdTimer = null;
    }
    removeListeners();
    root.dataset.intro = 'done';
  };

  const reveal = () => {
    if (finished || veil.classList.contains('is-revealed')) return;
    veil.classList.add('is-revealed');
    settleTimer = window.setTimeout(settle, activeFade + SETTLE_MARGIN_MS);
  };

  function onVisibilityChange() {
    if (document.hidden) settle();
  }

  const listen = (target, type, handler, options) => {
    target.addEventListener(type, handler, options);
    listeners.push({ target, type, handler, options });
  };

  const skip = () => {
    if (!veil.classList.contains('is-revealed')) {
      activeFade = SKIP_FADE_MS;
      veil.style.transitionDuration = `${SKIP_FADE_MS}ms`;
    }
    reveal();
  };

  listen(window, 'pointerdown', skip, { passive: true });
  listen(window, 'keydown', skip, { passive: true });
  listen(window, 'touchstart', skip, { passive: true });
  listen(window, 'wheel', skip, { passive: true });
  listen(document, 'visibilitychange', onVisibilityChange);
  listen(window, 'pagehide', settle);

  const holdMs = mode === 'full' ? FULL_HOLD_MS : SHORT_HOLD_MS;
  if (holdMs > 0) {
    holdTimer = window.setTimeout(reveal, holdMs);
  } else {
    reveal();
  }

  return mode;
}
