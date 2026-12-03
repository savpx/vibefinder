
import { questions } from './data/questions.js?v=43';
import { vibeThemes, vibeShareSlugs, vibeKeysByShareSlug } from './data/themes.js?v=47';
import { rankVibes, selectNextQuestion, questionIndexById } from './data/scoring.js?v=48';
import { initI18n, translateText, translateFor, closeLanguageOptions } from './i18n/index.js?v=57';
import { initCinematicIntro } from './intro.js?v=46';
import { initMotion, stopMotionTimeline } from './motion.js?v=3';
import {
  computePoint,
  describeResult,
  formatHistoryLabel,
  createSkyRenderer,
  drawShareMap,
  skyCalibration,
} from './sky-map.js?v=9';
import { read as readSkyHistory, recordDaily as recordSkyDay, localDateKey } from './data/history.js?v=3';
import { SKY_ANCHORS } from './data/skyAnchors.js?v=1';
import { initStarfield, burstHome } from './starfield.js?v=6';
import { initWipe, wipeIn, wipeOut, wipeCancel } from './wipe.js?v=2';

const motionState = initMotion();
initCinematicIntro();

const screens = {
  home: document.getElementById('home-screen'),
  survey: document.getElementById('survey-screen'),
  creation: document.getElementById('creation-screen'),
  vibe: document.getElementById('vibe-screen'),
  share: document.getElementById('share-screen'),
};

const startButton = document.getElementById('start-btn');
const profileToggle = document.getElementById('profile-toggle');
const profileMenu = document.getElementById('profile-menu');
const vibeMenuToggle = document.getElementById('vibe-menu-toggle');
const vibeMenu = document.getElementById('vibe-menu');
const vibeReturnAction = document.getElementById('vibe-return-action');
const vibeShareAction = document.getElementById('vibe-share-action');
const shareVibeName = document.getElementById('share-vibe-name');
const shareMap = document.getElementById('share-map');
const shareButton = document.getElementById('share-button');
const shareFeedback = document.getElementById('share-feedback');
const progressFill = document.getElementById('progress-fill');
const progressBar = document.querySelector('.progress-bar');
const backButton = document.getElementById('survey-back-btn');
const questionText = document.getElementById('question-text');
const answersContainer = document.getElementById('answers');
const surveyStage = document.querySelector('.survey-stage');
const optionButtons = [];
const NARROW_LAYOUT = typeof window.matchMedia === 'function'
  ? window.matchMedia('(max-width: 600px)').matches
  : window.innerWidth <= 600;
const SURVEY_LEAVE_MS = NARROW_LAYOUT ? 105 : 150;
const SURVEY_ENTER_MS = NARROW_LAYOUT ? 170 : 240;
const SURVEY_STAGGER_MS = NARROW_LAYOUT ? 25 : 35;
let surveyLocked = false;
let surveyToken = 0;
let surveyLeaveTimer = null;
let surveyEnterTimer = null;
const pageShell = document.querySelector('.page-shell');
let wipeReady = false;
const themeName = document.getElementById('theme-name');
const themeDescription = document.getElementById('theme-description');
const vibeLead = document.getElementById('vibe-lead');
const vibeMap = document.getElementById('vibe-map');
const vibeMapCanvas = document.getElementById('vibe-map-canvas');
const vibeMapLabels = document.getElementById('vibe-map-labels');
const vibeMapSr = document.getElementById('vibe-map-sr');
const vibeHistory = document.getElementById('sky-history');
const vibeHistoryToggle = document.getElementById('sky-history-toggle');
const vibeHistoryLabel = document.getElementById('sky-history-label');
const creationMap = document.getElementById('creation-map');
const creationMapCanvas = document.getElementById('creation-map-canvas');
const creationCaption = document.getElementById('creation-caption');

const reducedMotionQuery = typeof window.matchMedia === 'function'
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : null;

const state = {
  order: [],
  stepIndex: 0,
  answers: {},
  history: [],
  activeVibe: null,
  activeRanked: null,
  activePoint: null,
  activeTop: null,
  skyHistory: [],
  historyVisible: true,
  shareFeedbackTimer: null,
  shareVibeKey: null,
};

const UI_CLICK_VOLUME = 0.09;
const TRANSITION_VOLUME = 0.11;

const AUDIO_VERSION = 37;
const UI_CLICK_SRC = 'audio/ui/ui-click.mp3';
const TRANSITION_SRC = 'audio/ui/transition.mp3';
const canUseHowler = typeof window.Howl === 'function';
const uiButtonAudio = canUseHowler
  ? new window.Howl({
    src: [`${UI_CLICK_SRC}?v=${AUDIO_VERSION}`],
    preload: true,
    volume: UI_CLICK_VOLUME,
    pool: 4,
  })
  : null;
const transitionAudio = canUseHowler
  ? new window.Howl({
    src: [`${TRANSITION_SRC}?v=${AUDIO_VERSION}`],
    preload: false,
    volume: TRANSITION_VOLUME,
    pool: 1,
  })
  : null;

const CREATION_REDUCED_HOLD_MS = 700;
const CREATION_FALLBACK_HOLD_MS = 900;

let creationTimer = null;
let creationSequence = 0;
let creationTimeline = null;
let resultTimeline = null;
let sequenceSkipCleanup = null;
let creationRenderer = null;
let resultRenderer = null;

function stopTransitionAudio() {
  if (!transitionAudio) return;
  transitionAudio.stop();
  transitionAudio.volume(TRANSITION_VOLUME);
}

document.addEventListener('click', (event) => {
  if (!(event.target instanceof Element)) return;
  const clickedButton = event.target.closest('button');
  if (
    !clickedButton ||
    clickedButton.disabled ||
    clickedButton.getAttribute('aria-disabled') === 'true'
  ) return;

  uiButtonAudio?.play();
}, true);

const FLOW_MS = 280;
let flowTimer = null;
let leavingScreen = null;

function clearFlow() {
  if (flowTimer !== null) {
    window.clearTimeout(flowTimer);
    flowTimer = null;
  }
  if (leavingScreen) {
    leavingScreen.classList.remove('is-leaving', 'is-fading');
    leavingScreen.style.removeProperty('z-index');
    leavingScreen = null;
  }
}

/*
 * Cross-fade the outgoing screen over the incoming one. The incoming screen is
 * already visible underneath, so screens that share a sky (result -> home,
 * survey -> creation) never pass through a black cover. The outgoing keeps its
 * last painted frame while it fades.
 */
function flowTo(name, swap) {
  wipeCancel();
  const runSwap = typeof swap === 'function' ? swap : () => showScreen(name);
  if (!wipeReady || reducedMotionPref()) {
    runSwap();
    return;
  }
  const outgoing = document.querySelector('.screen.active');
  const incoming = screens[name];
  if (!outgoing || !incoming || outgoing === incoming) {
    runSwap();
    return;
  }

  clearFlow();
  runSwap();

  if (outgoing.classList.contains('active')) return;
  leavingScreen = outgoing;
  outgoing.classList.add('is-leaving');
  outgoing.style.zIndex = '5';
  void outgoing.offsetWidth;
  outgoing.classList.add('is-fading');
  flowTimer = window.setTimeout(() => {
    flowTimer = null;
    if (leavingScreen !== outgoing) return;
    outgoing.classList.remove('is-leaving', 'is-fading');
    outgoing.style.removeProperty('z-index');
    leavingScreen = null;
  }, FLOW_MS + 80);
}

/* The one remaining wipe: home -> survey, where nothing is shared. */
function wipeToSurvey(swap) {
  const runSwap = typeof swap === 'function' ? swap : () => showScreen('survey');
  wipeCancel();
  if (!wipeReady || reducedMotionPref()) {
    runSwap();
    return;
  }
  wipeIn(() => {
    runSwap();
    wipeOut();
  });
}

let shareRevealTimeline = null;

function stopShareReveal() {
  stopMotionTimeline(shareRevealTimeline);
  shareRevealTimeline = null;
}

function prepareShareReveal() {
  if (!motionState.enabled || !screens.share) return;
  const gsap = motionState.gsap;
  const targets = [
    screens.share.querySelector('.share-kicker'),
    shareVibeName,
    screens.share.querySelector('.share-invitation'),
    shareButton,
  ].filter(Boolean);
  gsap.killTweensOf(targets);
  gsap.set(targets, { autoAlpha: 0, y: 12 });
}

function playShareReveal() {
  if (!motionState.enabled || !screens.share) return;
  stopShareReveal();
  const gsap = motionState.gsap;
  const kicker = screens.share.querySelector('.share-kicker');
  const invitation = screens.share.querySelector('.share-invitation');
  const timeline = gsap.timeline();
  if (kicker) timeline.to(kicker, { autoAlpha: 1, y: 0, duration: 0.44, ease: 'none' }, 0.08);
  if (shareVibeName) timeline.to(shareVibeName, { autoAlpha: 1, y: 0, duration: 0.6, ease: 'none' }, 0.28);
  if (invitation) timeline.to(invitation, { autoAlpha: 1, y: 0, duration: 0.44, ease: 'none' }, 0.52);
  if (shareButton && !shareButton.hidden) {
    timeline.to(shareButton, { autoAlpha: 1, y: 0, duration: 0.44, ease: 'none' }, 0.72);
  }
  shareRevealTimeline = timeline;
}

function resultRevealTargets() {
  return {
    tag: screens.vibe ? screens.vibe.querySelector('.theme-tag') : null,
    headline: themeName,
    lead: vibeLead,
    description: themeDescription ? themeDescription.closest('.vibe-description-wrap') : null,
    divider: screens.vibe ? screens.vibe.querySelector('.vibe-divider') : null,
    menu: vibeMenuToggle,
    history: vibeHistory,
  };
}

function prepareResultReveal() {
  if (!motionState.enabled || !screens.vibe) return;
  const gsap = motionState.gsap;
  const { tag, headline, lead, description, divider, menu, history } = resultRevealTargets();
  const targets = [tag, headline, lead, description, divider, menu, history].filter(Boolean);
  gsap.killTweensOf(targets);
  gsap.set(targets, { autoAlpha: 0, y: 12 });
  if (headline) gsap.set(headline, { y: 16 });
  if (divider) gsap.set(divider, { scaleX: 0, transformOrigin: 'left center' });
  if (vibeMapLabels) vibeMapLabels.classList.remove('is-visible');
}

function settleVibeResult() {
  stopMotionTimeline(creationTimeline);
  creationTimeline = null;
  stopMotionTimeline(resultTimeline);
  resultTimeline = null;
  unbindSequenceSkip();
  if (creationTimer !== null) {
    window.clearTimeout(creationTimer);
    creationTimer = null;
  }
  if (screens.creation) screens.creation.classList.remove('is-handoff-out');
  if (vibeMap) {
    vibeMap.style.removeProperty('transform');
    vibeMap.style.removeProperty('transform-origin');
  }
  const { tag, headline, lead, description, divider, menu, history } = resultRevealTargets();
  const targets = [tag, headline, lead, description, divider, menu, history].filter(Boolean);
  if (motionState.gsap) motionState.gsap.set(targets, { clearProps: 'all' });
  if (vibeMapLabels) vibeMapLabels.classList.add('is-visible');
  if (resultRenderer) resultRenderer.settle();
  if (creationCaption) creationCaption.style.removeProperty('opacity');
}

function finishVibeSequence() {
  if (creationTimeline) creationTimeline.progress(1);
  if (resultTimeline) resultTimeline.progress(1);
  if (!creationTimeline && !resultTimeline) settleVibeResult();
}

function unbindSequenceSkip() {
  if (typeof sequenceSkipCleanup === 'function') sequenceSkipCleanup();
  sequenceSkipCleanup = null;
}

function bindSequenceSkip() {
  unbindSequenceSkip();
  const skip = () => finishVibeSequence();
  window.addEventListener('pointerdown', skip, { capture: true, passive: true });
  window.addEventListener('keydown', skip, { capture: true });
  sequenceSkipCleanup = () => {
    window.removeEventListener('pointerdown', skip, { capture: true });
    window.removeEventListener('keydown', skip, { capture: true });
  };
}

function showScreen(name) {
  Object.entries(screens).forEach(([key, screen]) => {
    screen.classList.toggle('active', key === name);
  });
  if (pageShell) pageShell.dataset.activeScreen = name;
  document.documentElement.classList.toggle('home-locked', name === 'home');
  window.dispatchEvent(new CustomEvent('vibefinder:screen', { detail: { screen: name } }));
  if (name !== 'share') stopShareReveal();
  if (name !== 'vibe') closeVibeMenu();
  closeProfileMenu();
  if (name !== 'vibe' && name !== 'creation') cancelVibeCreation();
  if (name !== 'creation' && creationRenderer) creationRenderer.stop();
  if (name !== 'vibe') {
    stopVibeInteraction();
    if (resultRenderer) resultRenderer.stop();
  }
  if (name === 'share') playShareReveal();
  if (name === 'creation' && creationRenderer) creationRenderer.resize();
  if (name === 'vibe' && resultRenderer) resultRenderer.resize();
}

function animateMenuOpen(menu) {
  if (!motionState.enabled || !menu) return;
  const gsap = motionState.gsap;
  gsap.killTweensOf(menu);
  gsap.fromTo(menu, { opacity: 0, y: -8 }, {
    opacity: 1,
    y: 0,
    duration: 0.2,
    ease: 'none',
  });
}

function closeVibeMenu(returnFocus = false) {
  vibeMenu.hidden = true;
  vibeMenuToggle.setAttribute('aria-expanded', 'false');
  if (returnFocus) vibeMenuToggle.focus();
}

function closeProfileMenu(returnFocus = false) {
  if (!profileMenu || !profileToggle) return;
  profileMenu.hidden = true;
  profileToggle.setAttribute('aria-expanded', 'false');
  closeLanguageOptions();
  if (returnFocus) profileToggle.focus();
}

/*
 * All text written here is the Russian source string: the i18n layer observes
 * the DOM and translates it for the active locale. Passing an already
 * translated string would make the observer store the English text as the
 * source and break switching back to Russian.
 */
function setShareFeedback(message) {
  if (state.shareFeedbackTimer !== null) {
    window.clearTimeout(state.shareFeedbackTimer);
  }
  shareFeedback.textContent = message;
  state.shareFeedbackTimer = window.setTimeout(() => {
    shareFeedback.textContent = '';
    state.shareFeedbackTimer = null;
  }, 2400);
}

function renderSharePage(vibeKey, animate = false) {
  const config = vibeThemes[vibeKey];
  state.shareVibeKey = config ? vibeKey : null;
  delete screens.share.dataset.vibe;
  shareFeedback.textContent = '';
  if (state.shareFeedbackTimer !== null) {
    window.clearTimeout(state.shareFeedbackTimer);
    state.shareFeedbackTimer = null;
  }

  if (config) {
    screens.share.dataset.vibe = vibeKey;
    shareVibeName.textContent = config.title;
    shareButton.hidden = false;
  } else {
    shareVibeName.textContent = 'Неизвестный вайб';
    shareButton.hidden = true;
  }

  drawShareMap(shareMap, config ? vibeKey : null);
  prepareShareReveal();
  if (animate) flowTo('share', () => showScreen('share'));
  else showScreen('share');
}

function handleHashRoute(animate = false) {
  const match = window.location.hash.match(/^#\/share\/([a-z0-9-]+)\/?$/i);
  if (match) {
    renderSharePage(vibeKeysByShareSlug[match[1].toLowerCase()], animate);
    return;
  }

  if (window.location.hash === '#home') {
    if (animate) flowTo('home', () => showScreen('home'));
    else showScreen('home');
    return;
  }

  if (!window.location.hash || window.location.hash === '#') {
    const target = state.activeVibe ? 'vibe' : 'home';
    if (animate) flowTo(target, () => showScreen(target));
    else showScreen(target);
    return;
  }

  if (animate) flowTo('home', () => showScreen('home'));
  else showScreen('home');
}

function sharePageUrl(vibeKey) {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = `/share/${vibeShareSlugs[vibeKey]}`;
  return url.href;
}

async function copyShareText(text) {
  let clipboardError = null;
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch (error) {
      clipboardError = error;
    }
  }

  const temporaryInput = document.createElement('textarea');
  temporaryInput.value = text;
  temporaryInput.setAttribute('readonly', '');
  temporaryInput.style.position = 'fixed';
  temporaryInput.style.opacity = '0';
  document.body.appendChild(temporaryInput);
  temporaryInput.select();
  try {
    if (!document.execCommand('copy')) {
      throw clipboardError || new Error('Clipboard copy command was rejected.');
    }
  } finally {
    temporaryInput.remove();
  }
}

async function shareCurrentVibe() {
  const vibeKey = state.shareVibeKey;
  if (!vibeKey) return;

  const url = sharePageUrl(vibeKey);
  const message = translateText('Узнай, какой вайб у тебя сегодня!');
  shareButton.disabled = true;
  try {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: shareVibeName.textContent, text: message, url });
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
        console.error('Native vibe sharing failed.', error);
      }
    }

    await copyShareText(`${message}\n${url}`);
    setShareFeedback('Скопировано!');
  } catch (error) {
    console.error('Vibe share clipboard fallback failed.', error);
    setShareFeedback('Не удалось поделиться. Попробуй ещё раз.');
  } finally {
    shareButton.disabled = false;
  }
}

function cancelVibeCreation() {
  creationSequence += 1;
  stopMotionTimeline(creationTimeline);
  creationTimeline = null;
  stopMotionTimeline(resultTimeline);
  resultTimeline = null;
  unbindSequenceSkip();
  if (creationTimer !== null) {
    window.clearTimeout(creationTimer);
    creationTimer = null;
  }
  if (screens.creation) screens.creation.classList.remove('is-handoff-out');
  if (vibeMap) {
    vibeMap.style.removeProperty('transform');
    vibeMap.style.removeProperty('transform-origin');
  }
  const { tag, headline, lead, description, divider, menu, history } = resultRevealTargets();
  const targets = [tag, headline, lead, description, divider, menu, history].filter(Boolean);
  if (motionState.gsap) motionState.gsap.set(targets, { clearProps: 'all' });
  if (vibeMapLabels) vibeMapLabels.classList.add('is-visible');
  if (creationCaption) creationCaption.style.removeProperty('opacity');
  if (creationRenderer) creationRenderer.stop();
  if (resultRenderer) resultRenderer.stop();
  stopTransitionAudio();
}

function initSkyMaps() {
  creationRenderer = createSkyRenderer();
  resultRenderer = createSkyRenderer();

  if (creationMapCanvas) {
    creationRenderer.mount(creationMapCanvas, { mode: 'creation' });
  }

  if (vibeMapCanvas) {
    resultRenderer.mount(vibeMapCanvas, { mode: 'result' });
  }

  window.addEventListener('pointermove', onResultPointerMove, { passive: true });
  document.documentElement.addEventListener('pointerleave', resetParallax);
  window.addEventListener('blur', resetParallax);

  if (vibeMap) {
    vibeMap.addEventListener('pointerdown', onMapPointerDown);
    vibeMap.addEventListener('pointermove', onMapPointerMove);
    vibeMap.addEventListener('pointerup', onMapPointerUp);
    vibeMap.addEventListener('pointercancel', onMapPointerUp);
  }
}

function setCreationData() {
  if (!creationRenderer) return;
  creationRenderer.setData({
    ranked: state.activeRanked,
    top: state.activeTop,
    point: state.activePoint,
    history: [],
  });
  creationRenderer.setVisual({
    mode: 'creation',
    appear: 0,
    travel: 0,
    pulse: 0,
    markerBorn: 0,
    markerTx: 0,
    markerTy: 0,
    lineProgress: [0, 0, 0],
    cameraScale: 1,
    cameraY: 0,
    parallaxX: 0,
    parallaxY: 0,
    dragX: 0,
    dragY: 0,
    dragHeld: false,
  });
}

function startVibeCreation(vibeKey) {
  cancelVibeCreation();
  const sequence = creationSequence;
  setCreationData();

  const begin = () => {
    if (sequence !== creationSequence) return;
    showScreen('creation');
    if (creationCaption) creationCaption.style.opacity = motionState.enabled ? '0' : '1';

    if (transitionAudio) {
      transitionAudio.stop();
      transitionAudio.volume(0);
      transitionAudio.play();
      transitionAudio.fade(0, TRANSITION_VOLUME, 100);
    }

    if (motionState.enabled) {
      playCreationTimeline(sequence, vibeKey);
      return;
    }

    if (creationRenderer) creationRenderer.settle();
    creationTimer = window.setTimeout(() => {
      creationTimer = null;
      if (sequence !== creationSequence) return;
      handoffToResult(sequence, vibeKey, true);
    }, reducedMotionPref() ? CREATION_REDUCED_HOLD_MS : CREATION_FALLBACK_HOLD_MS);
  };

  if (!wipeReady || reducedMotionPref()) {
    begin();
    return;
  }

  /* The survey card steps out over the sky that is already forming. */
  flowTo('creation', begin);
}

function playCreationTimeline(sequence, vibeKey) {
  const gsap = motionState.gsap;
  const proxy = { appear: 0, travel: 0, pulse: 0, born: 0, mx: 0, my: 0 };
  const apply = () => {
    if (!creationRenderer) return;
    creationRenderer.setVisual({
      mode: 'creation',
      appear: proxy.appear,
      travel: proxy.travel,
      pulse: proxy.pulse,
      markerBorn: proxy.born,
      markerTx: proxy.mx,
      markerTy: proxy.my,
    });
  };

  const timeline = gsap.timeline({
    onComplete: () => {
      creationTimeline = null;
      handoffToResult(sequence, vibeKey, false);
    },
  });

  timeline
    .to(proxy, { appear: 1, duration: 0.45, ease: 'none', onUpdate: apply }, 0)
    .to(proxy, { travel: 1, duration: 1.2, ease: 'none', onUpdate: apply }, 0.90)
    .to(proxy, { pulse: 1, duration: 0.84, ease: 'none', onUpdate: apply }, 2.10)
    .to(proxy, { born: 1, duration: 0.35, ease: 'none', onUpdate: apply }, 2.60)
    .to(proxy, { mx: 1, duration: 0.9, ease: 'none', onUpdate: apply }, 3.00)
    .to(proxy, { my: 1, duration: 0.9, ease: 'none', onUpdate: apply }, 3.00);

  if (creationCaption) {
    timeline
      .to(creationCaption, { opacity: 1, duration: 0.8, ease: 'none' }, 0.70)
      .to(creationCaption, { opacity: 0, duration: 0.3, ease: 'none' }, 3.55);
  }

  timeline.call(() => {
    if (transitionAudio) transitionAudio.fade(TRANSITION_VOLUME, 0, 350);
  }, null, 3.55);

  creationTimeline = timeline;
  bindSequenceSkip();
}

function handoffToResult(sequence, vibeKey, instant) {
  if (sequence !== creationSequence) return;
  unbindSequenceSkip();

  const fromElement = creationMapCanvas || creationMap;
  const fromRect = fromElement ? fromElement.getBoundingClientRect() : null;

  const swap = () => {
    if (sequence !== creationSequence) return;
    renderVibe(vibeKey);
    if (screens.vibe) screens.vibe.style.transition = 'none';
    showScreen('vibe');
    if (screens.vibe) {
      void screens.vibe.offsetWidth;
      screens.vibe.style.removeProperty('transition');
    }
    if (screens.creation) screens.creation.classList.add('is-handoff-out');
    stopTransitionAudio();
    if (resultRenderer) resultRenderer.resize();
  };

  if (instant || !motionState.enabled || reducedMotionPref()) {
    swap();
    settleVibeResult();
    return;
  }

  /* One continuous sky: the result map is inverted over the creation canvas,
     the creation screen is hidden in the same frame, then the camera settles. */
  swap();
  playResultReveal(fromRect);
}

function playResultReveal(fromRect) {
  const gsap = motionState.gsap;
  const { tag, headline, lead, description, divider, menu, history } = resultRevealTargets();

  if (resultRenderer) {
    resultRenderer.setVisual({
      mode: 'result',
      appear: 1,
      travel: 1,
      pulse: 0,
      markerBorn: 1,
      markerTx: 1,
      markerTy: 1,
      lineProgress: [0, 0, 0],
      cameraScale: 1,
      cameraY: 0,
      parallaxX: 0,
      parallaxY: 0,
      dragX: 0,
      dragY: 0,
      dragHeld: false,
    });
  }

  let flipped = false;
  if (fromRect && vibeMap) {
    const toRect = vibeMap.getBoundingClientRect();
    if (toRect.width > 0 && fromRect.width > 0) {
      const scale = fromRect.width / toRect.width;
      const dx = fromRect.left - toRect.left;
      const dy = fromRect.top - toRect.top;
      gsap.set(vibeMap, { x: dx, y: dy, scale, transformOrigin: '0 0' });
      flipped = true;
    }
  }

  const lineProxies = [0, 1, 2].map(() => ({ value: 0 }));
  const applyLines = () => {
    if (!resultRenderer) return;
    resultRenderer.setVisual({ lineProgress: lineProxies.map((entry) => entry.value) });
  };

  const timeline = gsap.timeline({
    onComplete: () => {
      resultTimeline = null;
      unbindSequenceSkip();
      if (vibeMap) {
        vibeMap.style.removeProperty('transform');
        vibeMap.style.removeProperty('transform-origin');
      }
      if (screens.creation) screens.creation.classList.remove('is-handoff-out');
      if (creationCaption) creationCaption.style.removeProperty('opacity');
      if (resultRenderer) resultRenderer.settle();
    },
  });

  if (flipped) {
    timeline.to(vibeMap, { x: 0, y: 0, scale: 1, duration: 0.7, ease: 'steps(24)' }, 0);
  }

  lineProxies.forEach((proxy, index) => {
    if (index >= state.activeTop.length) return;
    timeline.to(proxy, {
      value: 1,
      duration: 0.5,
      ease: 'none',
      onUpdate: applyLines,
    }, index * 0.08);
  });

  timeline.call(() => {
    if (vibeMapLabels) vibeMapLabels.classList.add('is-visible');
  }, null, 0.20);

  if (tag) timeline.to(tag, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'none' }, 0);
  if (headline) timeline.to(headline, { autoAlpha: 1, y: 0, duration: 0.6, ease: 'none' }, 0.35);
  if (lead && !lead.hidden) timeline.to(lead, { autoAlpha: 1, y: 0, duration: 0.44, ease: 'none' }, 0.60);
  if (description) timeline.to(description, { autoAlpha: 1, y: 0, duration: 0.44, ease: 'none' }, 0.80);
  if (divider) timeline.to(divider, { autoAlpha: 1, y: 0, scaleX: 1, duration: 0.32, ease: 'none' }, 1.00);
  if (history) timeline.to(history, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'none' }, 1.05);
  if (menu) timeline.to(menu, { autoAlpha: 1, y: 0, duration: 0.32, ease: 'none' }, 1.10);

  resultTimeline = timeline;
}

/* ------------------------------------------------------------------------- */
/* Result map interaction: pointer parallax and decorative drag              */
/* ------------------------------------------------------------------------- */

const finePointerQuery = typeof window.matchMedia === 'function'
  ? window.matchMedia('(hover: hover) and (pointer: fine)')
  : null;

const pointerState = {
  targetX: 0,
  targetY: 0,
  x: 0,
  y: 0,
  raf: 0,
  last: 0,
  dragActive: false,
  dragId: null,
  dragStartX: 0,
  dragStartY: 0,
  dragX: 0,
  dragY: 0,
};

function clampUnit(value) {
  return Math.max(-1, Math.min(1, value));
}

function updateLabelOffset() {
  if (!vibeMap) return;
  const x = pointerState.x * 5 - pointerState.dragX * 9.6;
  const y = pointerState.y * 5 - pointerState.dragY * 9.6;
  vibeMap.style.setProperty('--label-parallax-x', `${x.toFixed(2)}px`);
  vibeMap.style.setProperty('--label-parallax-y', `${y.toFixed(2)}px`);
}

function applyResultParallax() {
  if (resultRenderer) {
    resultRenderer.setVisual({ parallaxX: pointerState.x, parallaxY: pointerState.y });
  }
  updateLabelOffset();
}

function parallaxFrame(now) {
  pointerState.raf = 0;
  if (!screens.vibe.classList.contains('active')) return;
  if (!pointerState.last) pointerState.last = now;
  const delta = Math.min((now - pointerState.last) / 1000, 0.05);
  pointerState.last = now;
  const factor = Math.min(1, delta * 6 + 0.05);
  pointerState.x += (pointerState.targetX - pointerState.x) * factor;
  pointerState.y += (pointerState.targetY - pointerState.y) * factor;
  applyResultParallax();

  const restX = Math.abs(pointerState.targetX - pointerState.x) * 12;
  const restY = Math.abs(pointerState.targetY - pointerState.y) * 12;
  if (restX > 0.05 || restY > 0.05) {
    pointerState.raf = window.requestAnimationFrame(parallaxFrame);
  } else {
    pointerState.last = 0;
    pointerState.x = pointerState.targetX;
    pointerState.y = pointerState.targetY;
    applyResultParallax();
  }
}

function requestParallax() {
  if (pointerState.raf) return;
  pointerState.last = 0;
  pointerState.raf = window.requestAnimationFrame(parallaxFrame);
}

function resetParallax() {
  if (!screens.vibe.classList.contains('active')) return;
  pointerState.targetX = 0;
  pointerState.targetY = 0;
  requestParallax();
}

function onResultPointerMove(event) {
  if (!screens.vibe.classList.contains('active')) return;
  if (reducedMotionPref() || pointerState.dragActive) return;
  if (finePointerQuery && !finePointerQuery.matches) return;
  pointerState.targetX = clampUnit((event.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2);
  pointerState.targetY = clampUnit((event.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2);
  requestParallax();
}

function onMapPointerDown(event) {
  if (reducedMotionPref()) return;
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  pointerState.dragActive = true;
  pointerState.dragId = event.pointerId;
  pointerState.dragStartX = event.clientX;
  pointerState.dragStartY = event.clientY;
  pointerState.dragX = 0;
  pointerState.dragY = 0;
  if (resultRenderer) resultRenderer.setVisual({ dragX: 0, dragY: 0, dragHeld: true });
  updateLabelOffset();
  if (vibeMap && typeof vibeMap.setPointerCapture === 'function') {
    try { vibeMap.setPointerCapture(event.pointerId); } catch (error) { }
  }
}

function onMapPointerMove(event) {
  if (!pointerState.dragActive || event.pointerId !== pointerState.dragId) return;
  const x = clampUnit((event.clientX - pointerState.dragStartX) / 90);
  const y = clampUnit((event.clientY - pointerState.dragStartY) / 90);
  pointerState.dragX = x;
  pointerState.dragY = y;
  if (resultRenderer) resultRenderer.setVisual({ dragX: x, dragY: y, dragHeld: true });
  updateLabelOffset();
  if (event.cancelable) event.preventDefault();
}

function onMapPointerUp(event) {
  if (!pointerState.dragActive) return;
  if (event.pointerId !== undefined && event.pointerId !== pointerState.dragId) return;
  pointerState.dragActive = false;
  pointerState.dragId = null;

  const release = () => {
    pointerState.dragX = 0;
    pointerState.dragY = 0;
    if (resultRenderer) resultRenderer.setVisual({ dragX: 0, dragY: 0, dragHeld: false });
    updateLabelOffset();
  };

  if (motionState.enabled && (pointerState.dragX || pointerState.dragY)) {
    const proxy = { x: pointerState.dragX, y: pointerState.dragY };
    motionState.gsap.to(proxy, {
      x: 0,
      y: 0,
      duration: 0.9,
      ease: 'none',
      onUpdate: () => {
        pointerState.dragX = proxy.x;
        pointerState.dragY = proxy.y;
        if (resultRenderer) resultRenderer.setVisual({ dragX: proxy.x, dragY: proxy.y, dragHeld: true });
        updateLabelOffset();
      },
      onComplete: release,
    });
    return;
  }

  release();
}

function stopVibeInteraction() {
  if (pointerState.raf) {
    window.cancelAnimationFrame(pointerState.raf);
    pointerState.raf = 0;
  }
  pointerState.last = 0;
  pointerState.targetX = 0;
  pointerState.targetY = 0;
  pointerState.x = 0;
  pointerState.y = 0;
  pointerState.dragActive = false;
  pointerState.dragId = null;
  pointerState.dragX = 0;
  pointerState.dragY = 0;
  if (resultRenderer) {
    resultRenderer.setVisual({ parallaxX: 0, parallaxY: 0, dragX: 0, dragY: 0, dragHeld: false });
  }
  updateLabelOffset();
}

function prefersMotion() {
  return !reducedMotionPref();
}

function updateProgress() {
  const step = state.stepIndex + 1;
  const total = questions.length;
  if (progressFill) {
    if (progressFill.childElementCount !== total) {
      progressFill.textContent = '';
      const fragment = document.createDocumentFragment();
      for (let index = 0; index < total; index += 1) {
        fragment.appendChild(document.createElement('span'));
      }
      progressFill.appendChild(fragment);
    }
    const squares = progressFill.children;
    for (let index = 0; index < squares.length; index += 1) {
      squares[index].classList.toggle('is-filled', index < step);
    }
  }
  progressBar.setAttribute('aria-valuemax', String(total));
  progressBar.setAttribute('aria-valuenow', String(step));
  updateBackButton();
}

function updateBackButton() {
  if (!backButton) return;
  const canGoBack = state.stepIndex > 0;
  backButton.hidden = !canGoBack;
  backButton.setAttribute('aria-hidden', String(!canGoBack));
}

function currentQuestion() {
  return questions[questionIndexById.get(state.order[state.stepIndex])];
}

function focusQuestion(attempt = 0) {
  if (!questionText || !screens.survey.classList.contains('active')) return;
  void questionText.offsetWidth;
  questionText.focus({ preventScroll: true });
  /*
   * With reduced motion the screen becomes visible through the blanket
   * 0.01 ms visibility transition, which can still be pending in the same
   * task. Retry for a couple of frames until the heading actually takes
   * focus instead of leaving it on BODY.
   */
  if (document.activeElement !== questionText && attempt < 3) {
    window.requestAnimationFrame(() => focusQuestion(attempt + 1));
  }
}

function transitionStage(direction, renderContent, done) {
  if (surveyLeaveTimer !== null) { window.clearTimeout(surveyLeaveTimer); surveyLeaveTimer = null; }
  if (surveyEnterTimer !== null) { window.clearTimeout(surveyEnterTimer); surveyEnterTimer = null; }

  if (!surveyStage || !prefersMotion()) {
    if (surveyStage) surveyStage.classList.remove('is-leave', 'is-enter');
    renderContent();
    done();
    focusQuestion();
    return;
  }

  const token = ++surveyToken;

  if (motionState.enabled) {
    const gsap = motionState.gsap;
    const outgoing = [questionText, ...optionButtons].filter(Boolean);
    gsap.killTweensOf(outgoing);
    gsap.timeline()
      .to(outgoing, {
        autoAlpha: 0,
        x: direction > 0 ? -16 : 16,
        duration: SURVEY_LEAVE_MS / 1000,
        stagger: 0.012,
        ease: 'steps(6)',
      }, 0)
      .call(() => {
        if (token !== surveyToken) return;
        renderContent();
        const incoming = [questionText, ...optionButtons].filter(Boolean);
        gsap.set(incoming, { autoAlpha: 0, x: direction > 0 ? 16 : -16 });
        gsap.to(incoming, {
          autoAlpha: 1,
          x: 0,
          duration: SURVEY_ENTER_MS / 1000,
          stagger: SURVEY_STAGGER_MS / 1000,
          ease: 'steps(8)',
          onComplete: () => {
            if (token !== surveyToken) return;
            done();
            focusQuestion();
          },
        });
      });
    return;
  }

  surveyStage.style.setProperty('--leave-x', direction > 0 ? '-16px' : '16px');
  surveyStage.classList.remove('is-enter');
  surveyStage.classList.add('is-leave');

  surveyLeaveTimer = window.setTimeout(() => {
    surveyLeaveTimer = null;
    if (token !== surveyToken) return;
    surveyStage.classList.remove('is-leave');
    renderContent();
    surveyStage.style.setProperty('--enter-x', direction > 0 ? '16px' : '-16px');
    void surveyStage.offsetWidth; 
    surveyStage.classList.add('is-enter');
    surveyEnterTimer = window.setTimeout(() => {
      surveyEnterTimer = null;
      if (token !== surveyToken) return;
      surveyStage.classList.remove('is-enter');
      done();
      focusQuestion();
    }, SURVEY_ENTER_MS + SURVEY_STAGGER_MS * 4 + 30);
  }, SURVEY_LEAVE_MS);
}

function renderQuestionContent() {
  const current = currentQuestion();
  if (questionText) {
    questionText.style.removeProperty('transform');
    questionText.style.removeProperty('opacity');
    questionText.style.removeProperty('visibility');
  }
  answersContainer.classList.remove('is-locked');
  surveyLocked = false;
  questionText.textContent = current ? current.text : '';
  answersContainer.innerHTML = '';
  optionButtons.length = 0;

  if (current) {
    const chosen = state.answers[current.id];
    const fragment = document.createDocumentFragment();
    current.options.forEach((option, optionIndex) => {
      const button = document.createElement('button');
      button.className = 'option-btn';
      button.type = 'button';
      button.textContent = option.label;
      button.dataset.optionIndex = String(optionIndex);
      button.style.setProperty('--option-enter-delay', `${optionIndex * SURVEY_STAGGER_MS}ms`);
      if (chosen === optionIndex) button.classList.add('selected');
      fragment.appendChild(button);
      optionButtons.push(button);
    });
    answersContainer.appendChild(fragment);
  }
  updateProgress();
}

function renderQuestion() {
  surveyLocked = false;
  if (!state.order.length) state.order.push(questions[0].id);
  if (surveyStage) surveyStage.classList.remove('is-leave', 'is-enter');
  renderQuestionContent();
}

function handleAnswersClick(event) {
  if (surveyLocked) return;
  const button = event.target.closest('.option-btn');
  if (!button || !answersContainer.contains(button)) return;
  const current = currentQuestion();
  if (!current) return;
  const optionIndex = Number(button.dataset.optionIndex);
  if (!current.options[optionIndex]) return;
  if (state.answers[current.id] === optionIndex) return;
  applyAnswer(optionIndex, button);
}

function applyAnswer(optionIndex, button) {
  if (surveyLocked) return;
  const current = currentQuestion();
  if (!current) return;
  surveyLocked = true;

  state.answers[current.id] = optionIndex;
  state.history.push({
    order: [...state.order],
    stepIndex: state.stepIndex,
    answers: { ...state.answers },
  });

  optionButtons.forEach((item) => {
    item.classList.toggle('selected', item === button);
    item.disabled = true;
  });
  answersContainer.classList.add('is-locked');

  const isLast = state.stepIndex >= questions.length - 1;

  if (isLast) {
    const finish = () => {
      surveyLocked = false;
      determineVibe();
    };
    if (!surveyStage || !prefersMotion()) { finish(); return; }
    if (motionState.enabled) {
      const gsap = motionState.gsap;
      const outgoing = [questionText, ...optionButtons].filter(Boolean);
      gsap.killTweensOf(outgoing);
      gsap.to(outgoing, {
        autoAlpha: 0,
        x: -16,
        duration: SURVEY_LEAVE_MS / 1000,
        stagger: 0.012,
        ease: 'steps(6)',
        onComplete: finish,
      });
      return;
    }
    const token = ++surveyToken;
    surveyStage.style.setProperty('--leave-x', '-16px');
    surveyStage.classList.remove('is-enter');
    surveyStage.classList.add('is-leave');
    surveyLeaveTimer = window.setTimeout(() => {
      surveyLeaveTimer = null;
      if (token !== surveyToken) return;
      finish();
    }, SURVEY_LEAVE_MS);
    return;
  }

  transitionStage(1, () => {
    if (state.stepIndex + 1 < state.order.length) {
      state.stepIndex += 1;
    } else {
      let nextIndex = selectNextQuestion(state.answers, new Set(state.order));
      if (nextIndex < 0) {
        nextIndex = questions.findIndex(
          (question) => question.id !== undefined
            && state.answers[question.id] === undefined
            && !state.order.includes(question.id),
        );
      }
      if (nextIndex < 0) { determineVibe(); return; }
      state.order.push(questions[nextIndex].id);
      state.stepIndex += 1;
    }
    renderQuestionContent();
  }, () => {
    answersContainer.classList.remove('is-locked');
    surveyLocked = false;
  });
}

function determineVibe() {
  const ranked = rankVibes(state.answers);
  const chosen = ranked.length ? ranked[0].id : Object.keys(vibeThemes)[0];
  const point = computePoint(ranked);
  state.activeVibe = chosen;
  state.activeRanked = ranked;
  state.activePoint = point;
  state.activeTop = point.top;
  state.historyVisible = true;

  try {
    recordSkyDay(chosen);
  } catch (error) {
  }
  try {
    const today = localDateKey();
    state.skyHistory = readSkyHistory().filter((entry) => entry.date < today);
  } catch (error) {
    state.skyHistory = [];
  }

  startVibeCreation(chosen);
}

function currentLocale() {
  return document.documentElement.lang === 'en' ? 'en' : 'ru';
}

const LABEL_ALTERNATES = { right: 'left', left: 'right', top: 'bottom', bottom: 'top' };
const LABEL_OFFSETS = [0, 14, -14, 28, -28, 42, -42];

function labelBoxesOverlap(first, second, margin = 2) {
  return !(
    first.right + margin <= second.left
    || second.right + margin <= first.left
    || first.bottom + margin <= second.top
    || second.bottom + margin <= first.top
  );
}

function renderResultLabels(copy, locale) {
  if (!vibeMapLabels) return;
  vibeMapLabels.textContent = '';
  const narrow = typeof window.matchMedia === 'function'
    && window.matchMedia('(max-width: 600px)').matches;
  const named = copy.top || [];
  const ids = narrow ? named.slice(0, 1) : named;
  if (!ids.length) return;

  vibeMapLabels.classList.add('is-visible');
  ids.forEach((id, index) => {
    const anchor = SKY_ANCHORS[id];
    const theme = vibeThemes[id];
    if (!anchor || !theme) return;
    const label = document.createElement('span');
    label.className = `sky-map__label sky-map__label--${anchor.side}${index === 0 ? ' sky-map__label--lead' : ''}`;
    label.textContent = translateFor(locale, theme.title);
    label.dataset.side = anchor.side;
    label.dataset.baseTop = ((1 - anchor.y) * 100).toFixed(2);
    label.style.left = `${(anchor.x * 100).toFixed(2)}%`;
    label.style.top = `${label.dataset.baseTop}%`;
    label.style.setProperty('--label-index', String(index));
    label.style.setProperty('--label-alpha', String(index === 0 ? 0.92 : index === 1 ? 0.72 : 0.62));
    vibeMapLabels.appendChild(label);
  });

  const placed = [];
  Array.from(vibeMapLabels.children).forEach((label, index) => {
    let side = label.dataset.side;
    const leader = index === 0;
    let rect = label.getBoundingClientRect();
    let attempt = 0;

    while (placed.some((other) => labelBoxesOverlap(other, rect)) && attempt < LABEL_OFFSETS.length) {
      if (attempt === 0 && !leader) {
        side = LABEL_ALTERNATES[side] || side;
        label.classList.remove(`sky-map__label--${label.dataset.side}`);
        label.classList.add(`sky-map__label--${side}`);
        label.dataset.side = side;
      } else {
        const offset = LABEL_OFFSETS[attempt] || 0;
        label.style.top = `calc(${label.dataset.baseTop}% + ${offset}px)`;
      }
      attempt += 1;
      rect = label.getBoundingClientRect();
    }

    if (placed.some((other) => labelBoxesOverlap(other, rect))) {
      label.style.display = 'none';
      return;
    }
    placed.push(rect);
  });
}

function formatResult(locale) {
  if (!state.activeRanked) return;
  const copy = describeResult(state.activeRanked, state.activeTop, locale);
  if (themeName) themeName.textContent = copy.headline;
  if (vibeLead) {
    vibeLead.textContent = copy.lead || '';
    vibeLead.hidden = !copy.lead;
  }
  if (vibeMapSr) vibeMapSr.textContent = copy.srText;
  if (vibeMap) vibeMap.setAttribute('aria-label', copy.sentence);
  renderResultLabels(copy, locale);
}

function renderResultHistory() {
  if (!vibeHistory) return;
  const entries = state.skyHistory;
  const hasHistory = entries.length > 0;
  vibeHistory.hidden = !hasHistory;
  if (vibeHistoryToggle) {
    vibeHistoryToggle.hidden = !hasHistory;
    vibeHistoryToggle.setAttribute('aria-pressed', String(state.historyVisible));
  }
  if (vibeHistoryLabel) {
    vibeHistoryLabel.textContent = formatHistoryLabel(currentLocale(), entries.length);
  }
  if (resultRenderer) resultRenderer.setHistoryVisible(state.historyVisible);
}

function renderVibe(vibeKey) {
  const config = vibeThemes[vibeKey];
  if (!config) return;

  themeDescription.textContent = config.description;

  formatResult(currentLocale());
  renderResultHistory();
  prepareResultReveal();

  if (resultRenderer) {
    resultRenderer.setData({
      ranked: state.activeRanked,
      top: state.activeTop,
      point: state.activePoint,
      history: state.skyHistory,
    });
    resultRenderer.setHistoryVisible(state.historyVisible);
  }
}

if (vibeHistoryToggle) {
  vibeHistoryToggle.addEventListener('click', () => {
    state.historyVisible = !state.historyVisible;
    vibeHistoryToggle.setAttribute('aria-pressed', String(state.historyVisible));
    if (resultRenderer) resultRenderer.setHistoryVisible(state.historyVisible);
  });
}

function resetSurvey() {
  cancelVibeCreation();
  surveyToken += 1;
  surveyLocked = false;
  if (surveyLeaveTimer !== null) {
    window.clearTimeout(surveyLeaveTimer);
    surveyLeaveTimer = null;
  }
  if (surveyEnterTimer !== null) {
    window.clearTimeout(surveyEnterTimer);
    surveyEnterTimer = null;
  }
  if (surveyStage) surveyStage.classList.remove('is-leave', 'is-enter');
  if (questionText) {
    questionText.style.removeProperty('transform');
    questionText.style.removeProperty('translate');
    questionText.style.removeProperty('opacity');
    questionText.style.removeProperty('visibility');
    if (motionState.gsap) motionState.gsap.killTweensOf(questionText);
  }
  if (answersContainer) answersContainer.classList.remove('is-locked');
  state.order = [questions[0].id];
  state.stepIndex = 0;
  state.answers = {};
  state.history = [];
  state.activeVibe = null;
  renderQuestion();
  wipeToSurvey(() => {
    showScreen('survey');
    focusQuestion();
  });
}

function handleBackRequest() {
  if (surveyLocked) return;
  if (state.history.length === 0) return;
  const snapshot = state.history.pop();
  state.order = snapshot.order;
  state.stepIndex = snapshot.stepIndex;
  state.answers = snapshot.answers;
  surveyLocked = true;
  transitionStage(-1, renderQuestionContent, () => {
    surveyLocked = false;
  });
}

if (backButton) {
  backButton.addEventListener('click', handleBackRequest);
}

if (answersContainer) {
  answersContainer.addEventListener('click', handleAnswersClick);
}

startButton.addEventListener('click', () => {
  burstHome();
  resetSurvey();
});

function performReturn() {
  closeVibeMenu();
  cancelVibeCreation();
  stopVibeInteraction();
  state.order = [];
  state.stepIndex = 0;
  state.answers = {};
  state.history = [];
  state.activeVibe = null;
  state.activeRanked = null;
  state.activePoint = null;
  state.activeTop = null;
  state.skyHistory = [];
  state.historyVisible = true;
  state.shareVibeKey = null;
  delete screens.share.dataset.vibe;
  if (window.location.hash) {
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
  }
  flowTo('home', () => showScreen('home'));
}

vibeMenuToggle.addEventListener('click', () => {
  const isOpen = !vibeMenu.hidden;
  vibeMenu.hidden = isOpen;
  vibeMenuToggle.setAttribute('aria-expanded', String(!isOpen));
  if (!isOpen) {
    animateMenuOpen(vibeMenu);
    vibeMenu.querySelector('[role="menuitem"]')?.focus();
  }
});

vibeReturnAction.addEventListener('click', performReturn);
vibeShareAction.addEventListener('click', () => {
  const vibeKey = state.activeVibe;
  closeVibeMenu();
  if (!vibeKey || !vibeShareSlugs[vibeKey]) return;
  window.location.hash = `/share/${vibeShareSlugs[vibeKey]}`;
});
shareButton.addEventListener('click', shareCurrentVibe);
window.addEventListener('hashchange', () => handleHashRoute(true));
window.addEventListener('vibe-language-change', (event) => {
  if (state.shareVibeKey) {
    shareVibeName.textContent = vibeThemes[state.shareVibeKey].title;
  } else if (screens.share.classList.contains('active')) {
    shareVibeName.textContent = 'Неизвестный вайб';
  }
  const locale = event.detail && event.detail.language === 'en' ? 'en' : 'ru';
  if (state.activeRanked) {
    formatResult(locale);
    renderResultHistory();
  }
  shareFeedback.textContent = '';
});

let labelResizeTimer = null;
window.addEventListener('resize', () => {
  if (!state.activeRanked || !screens.vibe.classList.contains('active')) return;
  if (labelResizeTimer !== null) window.clearTimeout(labelResizeTimer);
  labelResizeTimer = window.setTimeout(() => {
    labelResizeTimer = null;
    if (!state.activeRanked) return;
    const locale = currentLocale();
    renderResultLabels(describeResult(state.activeRanked, state.activeTop, locale), locale);
  }, 150);
}, { passive: true });
document.addEventListener('click', (event) => {
  if (!event.target.closest('.vibe-navigation') && !vibeMenu.hidden) {
    closeVibeMenu();
  }
});

document.addEventListener('visibilitychange', () => {
  if (creationTimeline || resultTimeline) finishVibeSequence();
  if (document.hidden) return;
  if (shareRevealTimeline) {
    shareRevealTimeline.progress(1);
    shareRevealTimeline = null;
  }
  if (resultRenderer) resultRenderer.redraw();
  if (creationRenderer) creationRenderer.redraw();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !vibeMenu.hidden) {
    event.preventDefault();
    closeVibeMenu(true);
  }
});

if (profileToggle && profileMenu) {
  profileToggle.addEventListener('click', (event) => {
    event.stopPropagation();
    const open = profileMenu.hidden;
    profileMenu.hidden = !open;
    profileToggle.setAttribute('aria-expanded', String(open));
    if (open) {
      animateMenuOpen(profileMenu);
      profileMenu.querySelector('.profile-menu__item')?.focus();
    }
    if (!open) closeLanguageOptions();
  });

  profileMenu.addEventListener('click', (event) => {
    if (event.target.closest('.profile-menu__item--language')) return;
    if (event.target.closest('.profile-menu__item')) closeProfileMenu();
  });

  document.addEventListener('click', (event) => {
    if (!profileMenu.hidden && !event.target.closest('#profile-nav')) {
      closeProfileMenu();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || profileMenu.hidden) return;
    if (event.defaultPrevented) return;
    const options = document.getElementById('language-options');
    if (options && !options.hidden) return;
    event.preventDefault();
    closeProfileMenu(true);
  });
}

function reducedMotionPref() {
  const forced = document.documentElement.dataset.motion;
  if (forced === 'force') return false;
  if (forced === 'off') return true;
  return Boolean(reducedMotionQuery && reducedMotionQuery.matches);
}

initI18n('ru');
renderQuestion();
initSkyMaps();
initWipe({ reducedMotion: reducedMotionPref });
initStarfield();
showScreen('home');
handleHashRoute();
wipeReady = true;
try {
  const debugParams = new URLSearchParams(window.location.search);
  if (debugParams.get('debug') === 'map') {
    window.__skyMap = {
      calibration: skyCalibration,
      anchors: SKY_ANCHORS,
      computePoint,
      describeResult,
      formatHistoryLabel,
    };
  }
} catch (error) {
}

let audioPrimed = false;

function primeAudioUnlock() {
  if (audioPrimed) return;
  audioPrimed = true;
  if (transitionAudio && transitionAudio.state() === 'unloaded') {
    transitionAudio.load();
  }
  const context = window.Howler && window.Howler.ctx;
  if (context && context.state === 'suspended') {
    context.resume().catch(() => {});
  }
}

document.addEventListener('pointerdown', primeAudioUnlock, { once: true });
document.addEventListener('keydown', primeAudioUnlock, { once: true });
document.addEventListener('touchstart', primeAudioUnlock, { once: true, passive: true });
