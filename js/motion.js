const root = document.documentElement;

const reducedMotionQuery = typeof window.matchMedia === 'function'
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : null;

export const motion = {
  gsap: null,
  enabled: false,
  reduced: true,
  introMode: 'none',
};

export function prefersReducedMotion() {
  const forced = root.dataset.motion;
  if (forced === 'force') return false;
  if (forced === 'off') return true;
  return Boolean(reducedMotionQuery && reducedMotionQuery.matches);
}

export function initMotion() {
  const gsap = window.gsap || null;
  const reduced = prefersReducedMotion();

  motion.gsap = gsap;
  motion.reduced = reduced;
  motion.enabled = Boolean(gsap) && !reduced;

  if (motion.enabled) {
    root.classList.add('motion-gsap');
    gsap.defaults({ ease: 'power3.out', duration: 0.7 });
    // Never let a background tab freeze a reveal halfway: GSAP should use real
    // elapsed time, not clamp every throttled frame to ~33ms.
    gsap.ticker.lagSmoothing(0);
    if (typeof gsap.config === 'function') {
      gsap.config({ nullTargetWarn: false, trialWarn: false });
    }
  }

  return motion;
}

export function motionTimeline(options = {}) {
  if (!motion.enabled) return null;
  return motion.gsap.timeline(options);
}

export function motionDuration(seconds) {
  return motion.enabled ? seconds : 0;
}

export function killMotion(targets) {
  if (motion.gsap) motion.gsap.killTweensOf(targets);
}

export function stopMotionTimeline(timeline) {
  if (timeline) timeline.kill();
}
