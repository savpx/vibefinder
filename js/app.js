
import { questions } from './data/questions.js?v=43';
import { vibeThemes, vibeShareSlugs, vibeKeysByShareSlug } from './data/themes.js?v=44';
import { rankVibes, selectNextQuestion, questionIndexById } from './data/scoring.js?v=46';
import { initI18n, translateText, closeLanguageOptions } from './i18n/index.js?v=51';
import { initCinematicIntro } from './intro.js?v=45';
import { initSky, setSkyActive } from './sky.js?v=53';
import { initMoon3D } from './moon3d.js?v=7';
import { createMatch3Game } from './games/match3.js?v=3';
import { initMotion, stopMotionTimeline } from './motion.js?v=2';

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
const shareButton = document.getElementById('share-button');
const shareFeedback = document.getElementById('share-feedback');
const progressFill = document.getElementById('progress-fill');
const progressBar = document.querySelector('.progress-bar');
const backButton = document.getElementById('survey-back-btn');
const questionText = document.getElementById('question-text');
const answersContainer = document.getElementById('answers');
const surveyStage = document.querySelector('.survey-stage');
const optionButtons = [];
const SURVEY_LEAVE_MS = 150;
const SURVEY_ENTER_MS = 240;
const SURVEY_STAGGER_MS = 35;
let surveyLocked = false;
let surveyToken = 0;
let surveyLeaveTimer = null;
let surveyEnterTimer = null;
const pageShell = document.querySelector('.page-shell');
const SWIPE_SCREENS = ['home', 'survey'];
const SWIPE_DURATION = 400;
const SWIPE_EASING = 'cubic-bezier(0.32, 0.72, 0, 1)';
let swipeBusy = false;
let swipeTimer = null;
const themeName = document.getElementById('theme-name');
const themeDescription = document.getElementById('theme-description');
const vibeGame = document.getElementById('vibe-game');
const tetrisBox = document.getElementById('tetris-box');
const tetrisCanvas = document.getElementById('tetris-canvas');
const match3Box = document.getElementById('match3-box');
const match3Canvas = document.getElementById('match3-canvas');
const match3Score = document.getElementById('match3-score');
const match3Best = document.getElementById('match3-best');
const match3Combo = document.getElementById('match3-combo');
const match3Status = document.getElementById('match3-status');
const match3RestartBtn = document.getElementById('match3-restart-btn');
const vibeQuoteText = document.getElementById('vibe-quote-text');
const tetrisGameOver = document.getElementById('tetris-game-over');
const tetrisRestartBtn = document.getElementById('tetris-restart-btn');
const vibeDevelopment = document.getElementById('vibe-development');

const READY_VIBES = new Set(['night', 'cosmos']);

const VIBE_PALETTES = Object.values(vibeThemes).map((vibe) => vibe.palette);
const reducedMotionQuery = typeof window.matchMedia === 'function'
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : null;

function clearPaletteClasses() {
  if (VIBE_PALETTES.length) document.body.classList.remove(...VIBE_PALETTES);
}

const state = {
  order: [],
  stepIndex: 0,
  answers: {},
  history: [],
  activeVibe: null,
  shareFeedbackTimer: null,
  shareVibeKey: null,
  quoteList: null,
};

const UI_CLICK_VOLUME = 0.09;
const TRANSITION_VOLUME = 0.11;

const TRANSITION_FORM_MS = 2200;      
const TRANSITION_HOLD_MS = 1400;      
const TRANSITION_DISSOLVE_MS = 900;   
const TRANSITION_TOTAL_MS = TRANSITION_FORM_MS + TRANSITION_HOLD_MS; 
const TRANSITION_REVEAL_MS = TRANSITION_DISSOLVE_MS - 80; 
const TRANSITION_REDUCED_FORM_MS = 700;
const TRANSITION_REDUCED_DISSOLVE_MS = 450;
const TRANSITION_LINE_BASE_DELAY_MS = 600;
const TRANSITION_LINE_STEP_MS = 90;

const TRANSITION_STAR_PATTERN = [
  [0.50, 0.12], 
  [0.47, 0.34], 
  [0.42, 0.56], 
  [0.37, 0.82], 
  [0.68, 0.66], 
  [0.14, 0.30], 
  [0.78, 0.24], 
];
const TRANSITION_LINKS = [
  [0, 1], [1, 2], [2, 3], [1, 5], [2, 4], [5, 6], [6, 4], [0, 5],
];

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
const constellationEl = document.getElementById('constellation');
const constellationStarsEl = constellationEl
  ? constellationEl.querySelector('.constellation__stars')
  : null;
const constellationLinesEl = constellationEl
  ? constellationEl.querySelector('.constellation__lines')
  : null;
let creationTimer = null;
let vibeRevealTimer = null;
let creationSequence = 0;
let revealCleanupTimer = null;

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

function init3DTiltEffect(elementSelector, maxTiltAngle) {
  const element = typeof elementSelector === 'string'
    ? document.querySelector(elementSelector)
    : elementSelector;
  if (!element) return null;

  if (reducedMotionPref()) return null;

  const state = { rect: null, pointer: null, frame: 0, max: maxTiltAngle };

  const apply = () => {
    state.frame = 0;
    if (!state.rect || !state.pointer) return;
    const { left, top, width, height } = state.rect;
    if (!width || !height) return;
    const relativeX = (state.pointer.x - left) / width;
    const relativeY = (state.pointer.y - top) / height;
    const tiltX = (relativeX - 0.5) * 2;
    const tiltY = (relativeY - 0.5) * 2;
    element.style.setProperty('--rotate-x', `${(-tiltY * state.max).toFixed(2)}deg`);
    element.style.setProperty('--rotate-y', `${(tiltX * state.max).toFixed(2)}deg`);
    element.style.setProperty('--scale', '1.018');
  };

  const scheduleUpdate = (clientX, clientY) => {
    if (!state.rect) state.rect = element.getBoundingClientRect();
    state.pointer = { x: clientX, y: clientY };
    if (state.frame) return;
    state.frame = window.requestAnimationFrame(apply);
  };

  const onEnter = () => {
    state.rect = element.getBoundingClientRect();
    element.classList.add('is-tilting');
  };

  const onMove = (event) => {
    scheduleUpdate(event.clientX, event.clientY);
  };

  const onLeave = () => {
    state.rect = null;
    state.pointer = null;
    if (state.frame) {
      window.cancelAnimationFrame(state.frame);
      state.frame = 0;
    }
    element.classList.remove('is-tilting');
    element.style.setProperty('--rotate-x', '0deg');
    element.style.setProperty('--rotate-y', '0deg');
    element.style.setProperty('--scale', '1');
  };

  /*
   * Touch only drives the tilt horizontally: vertical gestures are left to the
   * browser so the page still scrolls when the finger starts on a button.
   * Because of that the touchmove listener can stay passive and never has to
   * call preventDefault().
   */
  const onTouchStart = (event) => {
    const touch = event.touches[0];
    if (!touch) return;
    state.rect = element.getBoundingClientRect();
    element.classList.add('is-tilting');
    scheduleUpdate(touch.clientX, touch.clientY);
  };

  const onTouchMove = (event) => {
    const touch = event.touches[0];
    if (!touch) return;
    scheduleUpdate(touch.clientX, touch.clientY);
  };

  const onTouchEnd = () => {
    onLeave();
  };

  element.addEventListener('mouseenter', onEnter);
  element.addEventListener('mousemove', onMove);
  element.addEventListener('mouseleave', onLeave);
  element.addEventListener('touchstart', onTouchStart, { passive: true });
  element.addEventListener('touchmove', onTouchMove, { passive: true });
  element.addEventListener('touchend', onTouchEnd, { passive: true });
  element.addEventListener('touchcancel', onTouchEnd, { passive: true });
}

function initGlassTilt() {
  init3DTiltEffect('#start-btn', 7);
  init3DTiltEffect('#vibe-menu-toggle', 7);
}




function canSwipeAnimate() {
  return !reducedMotionPref()
    && (motionState.enabled || typeof Element.prototype.animate === 'function')
    && screens.home && screens.survey;
}

function runScreenSwipe(fromScreen, toScreen, onDone) {
  const distance = window.innerWidth || 1;
  const animations = [];
  let timeline = null;

  if (motionState.enabled) {
    const gsap = motionState.gsap;
    timeline = gsap.timeline({ onComplete: finish });
    if (fromScreen) {
      timeline.to(fromScreen, {
        x: distance,
        duration: SWIPE_DURATION / 1000,
        ease: 'power2.inOut',
      }, 0);
    }
    if (toScreen) {
      timeline.fromTo(toScreen, { x: -distance }, {
        x: 0,
        duration: SWIPE_DURATION / 1000,
        ease: 'power2.inOut',
      }, 0);
    }
  } else {
    const options = { duration: SWIPE_DURATION, easing: SWIPE_EASING, fill: 'both' };
    if (fromScreen) {
      animations.push(fromScreen.animate(
        [{ transform: 'translateX(0)' }, { transform: `translateX(${distance}px)` }],
        options,
      ));
    }
    if (toScreen) {
      animations.push(toScreen.animate(
        [{ transform: `translateX(${-distance}px)` }, { transform: 'translateX(0)' }],
        options,
      ));
    }
    animations.forEach((animation) => { animation.onfinish = finish; });
  }

  let settled = false;
  function finish() {
    if (settled) return;
    settled = true;
    if (swipeTimer !== null) { window.clearTimeout(swipeTimer); swipeTimer = null; }
    if (timeline) {
      timeline.kill();
      timeline = null;
    }
    if (fromScreen) fromScreen.style.transform = `translateX(${distance}px)`;
    if (toScreen) toScreen.style.transform = 'translateX(0)';
    animations.forEach((animation) => { try { animation.cancel(); } catch (error) {} });
    onDone();
    if (fromScreen) fromScreen.style.transform = '';
    if (toScreen) toScreen.style.transform = '';
    window.requestAnimationFrame(() => {
      if (pageShell) pageShell.classList.remove('is-swiping');
      SWIPE_SCREENS.forEach((key) => {
        if (screens[key]) screens[key].classList.remove('is-swipe-incoming');
      });
      swipeBusy = false;
    });
  }

  swipeTimer = window.setTimeout(finish, SWIPE_DURATION + 150);
}

function swipeToScreen(targetName, forward) {
  if (swipeBusy) return true; 
  if (!canSwipeAnimate()) return false;

  const fromScreen = forward ? screens.home : screens.survey;
  const toScreen = forward ? screens.survey : screens.home;
  const targetScreen = screens[targetName];
  if (!fromScreen || !toScreen || !targetScreen) return false;

  swipeBusy = true;
  if (pageShell) pageShell.classList.add('is-swiping');
  targetScreen.classList.add('is-swipe-incoming');

  runScreenSwipe(fromScreen, toScreen, () => showScreen(targetName));
  return true;
}

// Matches the .vibe-game entrance animation delay used in style.css.
const GAME_REVEAL_DELAY_MS = 2550;
const GAME_REVEAL_REDUCED_MS = 640;
const COSMOS_GAME_REVEAL_DELAY_MS = 1700;
const COSMOS_GAME_REVEAL_REDUCED_MS = 320;
let gameStartTimer = null;
let vibeRevealTimeline = null;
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
  gsap.set(targets, { autoAlpha: 0, y: 14 });
}

function playShareReveal() {
  if (!motionState.enabled || !screens.share) return;
  stopShareReveal();
  const gsap = motionState.gsap;
  const kicker = screens.share.querySelector('.share-kicker');
  const invitation = screens.share.querySelector('.share-invitation');
  const timeline = gsap.timeline();
  if (kicker) timeline.to(kicker, { autoAlpha: 1, y: 0, duration: 0.6 }, 0.08);
  if (shareVibeName) timeline.to(shareVibeName, { autoAlpha: 1, y: 0, duration: 0.9 }, 0.34);
  if (invitation) timeline.to(invitation, { autoAlpha: 1, y: 0, duration: 0.6 }, 0.62);
  if (shareButton && !shareButton.hidden) timeline.to(shareButton, { autoAlpha: 1, y: 0, duration: 0.6 }, 0.88);
  shareRevealTimeline = timeline;
}

function stopVibeReveal() {
  stopMotionTimeline(vibeRevealTimeline);
  vibeRevealTimeline = null;
}

function prepareVibeReveal() {
  if (!motionState.enabled || !screens.vibe) return;
  const gsap = motionState.gsap;
  const targets = [
    screens.vibe.querySelector('.theme-tag'),
    themeName,
    themeDescription ? themeDescription.closest('.vibe-description-wrap') : null,
    screens.vibe.querySelector('.vibe-divider'),
    vibeGame && !vibeGame.hidden ? vibeGame : null,
    vibeDevelopment && !vibeDevelopment.hidden ? vibeDevelopment : null,
    vibeMenuToggle,
  ].filter(Boolean);
  if (!targets.length) return;
  gsap.killTweensOf(targets);
  gsap.set(targets, { autoAlpha: 0, y: 16 });
}

function playVibeReveal(vibeKey) {
  if (!motionState.enabled || !screens.vibe) {
    schedulePendingVibeGame();
    return;
  }

  stopVibeReveal();
  const gsap = motionState.gsap;
  const isCosmos = vibeKey === 'cosmos';
  const gameDelay = isCosmos ? COSMOS_GAME_REVEAL_DELAY_MS / 1000 : GAME_REVEAL_DELAY_MS / 1000;
  const menuDelay = isCosmos ? 2.65 : 3.4;
  const tag = screens.vibe.querySelector('.theme-tag');
  const descriptionWrap = themeDescription ? themeDescription.closest('.vibe-description-wrap') : null;
  const divider = screens.vibe.querySelector('.vibe-divider');
  const timeline = gsap.timeline();

  if (tag) timeline.to(tag, { autoAlpha: 1, y: 0, duration: 0.85 }, 0.15);
  if (themeName) timeline.to(themeName, { autoAlpha: 1, y: 0, duration: 1.15 }, 0.85);
  if (descriptionWrap) timeline.to(descriptionWrap, { autoAlpha: 1, y: 0, duration: 0.85 }, 1.7);
  if (divider) timeline.to(divider, { autoAlpha: 1, y: 0, duration: 0.85 }, 2.4);
  if (vibeDevelopment && !vibeDevelopment.hidden) {
    timeline.to(vibeDevelopment, { autoAlpha: 1, y: 0, duration: 1 }, 1.7);
  }
  if (vibeGame && !vibeGame.hidden) {
    timeline.to(vibeGame, {
      autoAlpha: 1,
      y: 0,
      duration: 0.95,
      onStart: startPendingVibeGame,
    }, gameDelay);
  }
  if (vibeMenuToggle) {
    timeline.to(vibeMenuToggle, { autoAlpha: 1, y: 0, duration: 0.7 }, menuDelay);
  }

  vibeRevealTimeline = timeline;
}

function clearGameStartTimer() {
  if (gameStartTimer === null) return;
  window.clearTimeout(gameStartTimer);
  gameStartTimer = null;
}

function schedulePendingVibeGame() {
  clearGameStartTimer();
  if (!game.pendingStart) return;
  const isCosmos = state.activeVibe === 'cosmos';
  const delay = reducedMotionPref()
    ? (isCosmos ? COSMOS_GAME_REVEAL_REDUCED_MS : GAME_REVEAL_REDUCED_MS)
    : (isCosmos ? COSMOS_GAME_REVEAL_DELAY_MS : GAME_REVEAL_DELAY_MS);
  gameStartTimer = window.setTimeout(() => {
    gameStartTimer = null;
    startPendingVibeGame();
  }, delay);
}

function playHomeEntrance() {
  if (!motionState.enabled || !screens.home) return null;
  const gsap = motionState.gsap;
  const header = screens.home.querySelector('.home-header');
  const title = screens.home.querySelector('.hero-wrap > h1');
  const subtitle = screens.home.querySelector('.subtitle');
  const actions = screens.home.querySelector('.hero-actions');
  const targets = [header, title, subtitle, actions].filter(Boolean);
  if (!targets.length) return null;

  gsap.killTweensOf(targets);
  gsap.set(targets, { autoAlpha: 0, y: 22 });
  gsap.set(title, { clipPath: 'inset(0 0 42% 0)' });

  const mode = document.documentElement.dataset.intro;
  const full = mode === 'full';
  const short = mode === 'short';
  const timeline = gsap.timeline({
    defaults: { ease: 'power3.out' },
    onComplete: () => {
      if (title) gsap.set(title, { clearProps: 'clipPath' });
    },
  });

  if (full) {
    timeline
      .to(header, { autoAlpha: 1, y: 0, duration: 0.9 }, 0.56)
      .to(title, { autoAlpha: 1, y: 0, clipPath: 'inset(0 0 0% 0)', duration: 0.9 }, 0.72)
      .to(subtitle, { autoAlpha: 1, y: 0, duration: 0.9 }, 0.88)
      .to(actions, { autoAlpha: 1, y: 0, duration: 0.9 }, 0.98);
  } else if (short) {
    timeline
      .to(header, { autoAlpha: 1, y: 0, duration: 0.3 }, 0)
      .to(title, { autoAlpha: 1, y: 0, clipPath: 'inset(0 0 0% 0)', duration: 0.34 }, 0.06)
      .to(subtitle, { autoAlpha: 1, y: 0, duration: 0.34 }, 0.13)
      .to(actions, { autoAlpha: 1, y: 0, duration: 0.36 }, 0.12);
  } else {
    timeline
      .to(header, { autoAlpha: 1, y: 0, duration: 0.55 }, 0)
      .to(title, { autoAlpha: 1, y: 0, clipPath: 'inset(0 0 0% 0)', duration: 0.7 }, 0.08)
      .to(subtitle, { autoAlpha: 1, y: 0, duration: 0.65 }, 0.18)
      .to(actions, { autoAlpha: 1, y: 0, duration: 0.6 }, 0.26);
  }

  return timeline;
}

function showScreen(name) {
  const wasActive = screens[name] ? screens[name].classList.contains('active') : false;
  Object.entries(screens).forEach(([key, screen]) => {
    screen.classList.toggle('active', key === name);
  });
  if (pageShell) pageShell.dataset.activeScreen = name;
  window.dispatchEvent(new CustomEvent('vibefinder:screen', { detail: { screen: name } }));
  if (name !== 'share') stopShareReveal();
  if (name === 'home' && !wasActive) playHomeEntrance();
  if (name !== 'vibe') screens.vibe.classList.remove('vibe-screen-reveal');
  if (name !== 'vibe') closeVibeMenu();
  closeProfileMenu();
  if (name !== 'vibe') {
    clearGameStartTimer();
    stopVibeGame();
  } else {
    screens.vibe.classList.remove('vibe-screen-reveal');
    void screens.vibe.offsetWidth;
    screens.vibe.classList.add('vibe-screen-reveal');
    playVibeReveal(state.activeVibe);
  }
  if (name === 'share') playShareReveal();
  setSkyActive(name === 'home' || name === 'survey' || name === 'creation');
}

function animateMenuOpen(menu) {
  if (!motionState.enabled || !menu) return;
  const gsap = motionState.gsap;
  gsap.killTweensOf(menu);
  gsap.fromTo(menu, { autoAlpha: 0, y: -8 }, {
    autoAlpha: 1,
    y: 0,
    duration: 0.24,
    ease: 'power2.out',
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

function renderSharePage(vibeKey) {
  const config = vibeThemes[vibeKey];
  state.shareVibeKey = config ? vibeKey : null;
  clearPaletteClasses();
  delete screens.share.dataset.vibe;
  shareFeedback.textContent = '';
  if (state.shareFeedbackTimer !== null) {
    window.clearTimeout(state.shareFeedbackTimer);
    state.shareFeedbackTimer = null;
  }

  if (config) {
    document.body.classList.add(config.palette);
    screens.share.dataset.vibe = vibeKey;
    shareVibeName.textContent = config.title;
    shareButton.hidden = false;
  } else {
    shareVibeName.textContent = 'Неизвестный вайб';
    shareButton.hidden = true;
  }

  prepareShareReveal();
  showScreen('share');
}

function handleHashRoute() {
  const match = window.location.hash.match(/^#\/share\/([a-z0-9-]+)\/?$/i);
  if (match) {
    renderSharePage(vibeKeysByShareSlug[match[1].toLowerCase()]);
    return;
  }

  if (window.location.hash === '#home') {
    showScreen('home');
    return;
  }

  if (!window.location.hash || window.location.hash === '#') {
    showScreen(state.activeVibe ? 'vibe' : 'home');
    return;
  }

  showScreen('home');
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
  stopConstellationMotion();
  if (creationTimer !== null) {
    clearTimeout(creationTimer);
    creationTimer = null;
  }
  if (vibeRevealTimer !== null) {
    clearTimeout(vibeRevealTimer);
    vibeRevealTimer = null;
  }
  if (revealCleanupTimer !== null) {
    clearTimeout(revealCleanupTimer);
    revealCleanupTimer = null;
  }
  if (pageShell) pageShell.classList.remove('is-revealing', 'is-reveal-end');
  if (constellationEl) {
    constellationEl.classList.remove('is-forming', 'is-holding', 'is-dissolving');
  }
  stopTransitionAudio();
}

function buildConstellation() {
  if (!constellationEl || !constellationStarsEl || !constellationLinesEl) return;
  const svgNs = 'http://www.w3.org/2000/svg';
  const scene = constellationEl.querySelector('.constellation__scene');
  const size = scene && scene.clientWidth ? scene.clientWidth : 320;

  constellationStarsEl.textContent = '';
  constellationLinesEl.textContent = '';

  for (let index = 0; index < TRANSITION_STAR_PATTERN.length; index += 1) {
    const [nx, ny] = TRANSITION_STAR_PATTERN[index];
    const star = document.createElement('span');
    star.className = 'constellation__star';
    star.dataset.moveX = String((nx - 0.5) * size);
    star.dataset.moveY = String((ny - 0.5) * size);
    star.style.setProperty('--star-move-x', `${(nx - 0.5) * size}px`);
    star.style.setProperty('--star-move-y', `${(ny - 0.5) * size}px`);
    constellationStarsEl.appendChild(star);
  }

  for (let index = 0; index < TRANSITION_LINKS.length; index += 1) {
    const [from, to] = TRANSITION_LINKS[index];
    const line = document.createElementNS(svgNs, 'line');
    line.setAttribute('x1', String(TRANSITION_STAR_PATTERN[from][0] * 100));
    line.setAttribute('y1', String(TRANSITION_STAR_PATTERN[from][1] * 100));
    line.setAttribute('x2', String(TRANSITION_STAR_PATTERN[to][0] * 100));
    line.setAttribute('y2', String(TRANSITION_STAR_PATTERN[to][1] * 100));
    line.setAttribute('pathLength', '1');
    line.setAttribute('class', 'constellation__line');
    line.style.setProperty(
      '--line-delay',
      `${TRANSITION_LINE_BASE_DELAY_MS + index * TRANSITION_LINE_STEP_MS}ms`,
    );
    constellationLinesEl.appendChild(line);
  }
}

function constellationParts() {
  return {
    scene: constellationEl ? constellationEl.querySelector('.constellation__scene') : null,
    caption: constellationEl ? constellationEl.querySelector('.constellation__caption') : null,
    stars: constellationStarsEl ? Array.from(constellationStarsEl.children) : [],
    lines: constellationLinesEl ? Array.from(constellationLinesEl.children) : [],
  };
}

function stopConstellationMotion() {
  if (!motionState.enabled) return;
  const { scene, caption, stars, lines } = constellationParts();
  motionState.gsap.killTweensOf([scene, caption, ...stars, ...lines].filter(Boolean));
}

function animateConstellationForm() {
  if (!motionState.enabled) return;
  const gsap = motionState.gsap;
  const { scene, caption, stars, lines } = constellationParts();
  stopConstellationMotion();
  if (scene) gsap.set(scene, { opacity: 1 });
  if (caption) {
    gsap.fromTo(caption, { opacity: 0 }, {
      opacity: 1,
      duration: 1,
      delay: 0.7,
      ease: 'power2.out',
    });
  }
  stars.forEach((star, index) => {
    const x = Number(star.dataset.moveX) || 0;
    const y = Number(star.dataset.moveY) || 0;
    gsap.fromTo(star, { x: 0, y: 0, scale: 0.3, opacity: 0 }, {
      x,
      y,
      scale: 1,
      opacity: 1,
      duration: 2,
      delay: index * 0.04,
      ease: 'power3.out',
    });
  });
  lines.forEach((line, index) => {
    gsap.set(line, { strokeDasharray: 1, strokeDashoffset: 1, opacity: 0 });
    gsap.to(line, {
      strokeDashoffset: 0,
      opacity: 0.6,
      duration: 0.7,
      delay: 0.6 + index * 0.09,
      ease: 'power2.out',
    });
  });
}

function animateConstellationHold() {
  if (!motionState.enabled) return;
  const gsap = motionState.gsap;
  const { stars, lines } = constellationParts();
  stars.forEach((star, index) => {
    gsap.to(star, {
      scale: 1.12,
      opacity: 0.82,
      duration: 1.35,
      delay: index * 0.03,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inOut',
    });
  });
  lines.forEach((line, index) => {
    gsap.to(line, {
      opacity: 0.35,
      duration: 1.25,
      delay: index * 0.03,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inOut',
    });
  });
}

function animateConstellationDissolve() {
  if (!motionState.enabled) return;
  const gsap = motionState.gsap;
  const { scene, caption, stars, lines } = constellationParts();
  stopConstellationMotion();
  if (scene) gsap.to(scene, { opacity: 0, duration: 0.82, ease: 'power2.in' });
  if (caption) gsap.to(caption, { opacity: 0, duration: 0.5, ease: 'power2.in' });
  stars.forEach((star, index) => {
    gsap.to(star, {
      scale: 0.4,
      opacity: 0,
      duration: 0.75,
      delay: index * 0.02,
      ease: 'power2.in',
    });
  });
  if (lines.length) {
    gsap.to(lines, { opacity: 0, duration: 0.5, ease: 'power2.in' });
  }
}

function startVibeCreation(vibeKey) {
  cancelVibeCreation();
  const sequence = creationSequence;
  const reducedMotion = reducedMotionPref();
  buildConstellation();
  showScreen('creation');

  if (transitionAudio) {
    transitionAudio.stop();
    transitionAudio.volume(0);
    transitionAudio.play();
    transitionAudio.fade(0, TRANSITION_VOLUME, 100);
  }

  const revealVibe = () => {
    if (sequence !== creationSequence) return;
    vibeRevealTimer = null;
    renderVibe(vibeKey);
    showScreen('vibe');
    stopTransitionAudio();
    if (pageShell) pageShell.classList.add('is-revealing');
    revealCleanupTimer = window.setTimeout(() => {
      if (pageShell) pageShell.classList.add('is-reveal-end');
      revealCleanupTimer = window.setTimeout(() => {
        revealCleanupTimer = null;
        if (pageShell) pageShell.classList.remove('is-revealing', 'is-reveal-end');
      }, 620);
    }, 120);
    constellationEl.classList.remove('is-forming', 'is-holding', 'is-dissolving');
    stopConstellationMotion();
  };

  if (reducedMotion) {
    constellationEl.classList.add('is-forming');
    creationTimer = window.setTimeout(() => {
      creationTimer = null;
      if (sequence !== creationSequence) return;
      constellationEl.classList.add('is-dissolving');
      transitionAudio?.fade(TRANSITION_VOLUME, 0, TRANSITION_REDUCED_DISSOLVE_MS);
      vibeRevealTimer = window.setTimeout(revealVibe, TRANSITION_REDUCED_DISSOLVE_MS);
    }, TRANSITION_REDUCED_FORM_MS);
    return;
  }

  constellationEl.classList.add('is-forming');
  animateConstellationForm();
  creationTimer = window.setTimeout(() => {
    if (sequence !== creationSequence) return;
    creationTimer = null;
    void constellationEl.offsetWidth;
    constellationEl.classList.remove('is-forming');
    constellationEl.classList.add('is-holding');
    animateConstellationHold();
  }, TRANSITION_FORM_MS);

  vibeRevealTimer = window.setTimeout(() => {
    if (sequence !== creationSequence) return;
    constellationEl.classList.remove('is-holding');
    constellationEl.classList.add('is-dissolving');
    animateConstellationDissolve();
    transitionAudio?.fade(TRANSITION_VOLUME, 0, TRANSITION_DISSOLVE_MS);
    vibeRevealTimer = window.setTimeout(revealVibe, TRANSITION_REVEAL_MS);
  }, TRANSITION_TOTAL_MS);
}

function prefersMotion() {
  return !reducedMotionPref();
}

function updateProgress() {
  const step = state.stepIndex + 1;
  const total = questions.length;
  const ratio = total > 0 ? step / total : 0;
  progressFill.style.transform = `scaleX(${ratio})`;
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

function transitionStage(direction, renderContent, done) {
  if (surveyLeaveTimer !== null) { window.clearTimeout(surveyLeaveTimer); surveyLeaveTimer = null; }
  if (surveyEnterTimer !== null) { window.clearTimeout(surveyEnterTimer); surveyEnterTimer = null; }

  if (!surveyStage || !prefersMotion()) {
    if (surveyStage) surveyStage.classList.remove('is-leave', 'is-enter');
    renderContent();
    done();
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
        ease: 'power2.in',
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
          ease: 'power2.out',
          onComplete: () => {
            if (token !== surveyToken) return;
            done();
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
    }, SURVEY_ENTER_MS + SURVEY_STAGGER_MS * 4 + 30);
  }, SURVEY_LEAVE_MS);
}

function renderQuestionContent() {
  const current = currentQuestion();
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

  state.history.push({
    order: [...state.order],
    stepIndex: state.stepIndex,
    answers: { ...state.answers },
  });

  state.answers[current.id] = optionIndex;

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
        ease: 'power2.in',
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
  state.activeVibe = chosen;
  startVibeCreation(chosen);
}

function renderVibe(vibeKey) {
  const config = vibeThemes[vibeKey];
  if (!config) return;

  screens.vibe.classList.remove('vibe-screen-reveal');
  clearPaletteClasses();
  document.body.classList.add(config.palette);
  screens.vibe.dataset.vibe = vibeKey;

  const isReady = READY_VIBES.has(vibeKey);
  screens.vibe.classList.toggle('is-under-development', !isReady);
  if (vibeDevelopment) vibeDevelopment.hidden = isReady;

  themeName.textContent = config.title;
  themeDescription.textContent = config.description;

  initVibeGame(vibeKey);
  prepareVibeReveal();
}


const TETRIS_COLS = 10;
const TETRIS_ROWS = 20;
const TETRIS_GRAVITY_MS = 800;
const QUOTE_ROTATE_MS = 10000;
const QUOTE_FADE_MS = 800;

const TETRIS_SHAPES = [
  { color: '#5be1ff', cells: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]] },
  { color: '#7f9bff', cells: [[1, 0, 0], [1, 1, 1], [0, 0, 0]] },
  { color: '#ffb45b', cells: [[0, 0, 1], [1, 1, 1], [0, 0, 0]] },
  { color: '#ffd76a', cells: [[1, 1], [1, 1]] },
  { color: '#5bffb0', cells: [[0, 1, 1], [1, 1, 0], [0, 0, 0]] },
  { color: '#b58cff', cells: [[0, 1, 0], [1, 1, 1], [0, 0, 0]] },
  { color: '#ff6fa5', cells: [[1, 1, 0], [0, 1, 1], [0, 0, 0]] },
];

const game = {
  active: false,
  over: false,
  gravityTimer: 0,
  keyHandler: null,
  restartHandler: null,
  touchStart: null,
  touchHandlers: null,
  quoteTimer: 0,
  quoteFadeTimer: 0,
  quoteIndex: 0,
  field: [],
  piece: null,
  context: null,
  pendingStart: false,
};

const match3Game = createMatch3Game({
  canvas: match3Canvas,
  scoreEl: match3Score,
  bestEl: match3Best,
  comboEl: match3Combo,
  statusEl: match3Status,
  restartBtn: match3RestartBtn,
  reducedMotion: reducedMotionPref,
  onCelebrate: celebrateMatch3,
});

function celebrateMatch3({ combo }) {
  if (!window.confetti || reducedMotionPref() || !match3Canvas) return;
  const rect = match3Canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const compact = window.innerWidth < 600;
  window.confetti({
    particleCount: (compact ? 14 : 22) + combo * (compact ? 2 : 4),
    spread: compact ? 42 : 52,
    startVelocity: compact ? 14 : 18,
    gravity: 0.72,
    decay: 0.92,
    scalar: compact ? 0.45 : 0.55,
    ticks: 90,
    zIndex: 40,
    disableForReducedMotion: true,
    colors: ['#80d8ff', '#b58cff', '#e8f4ff', '#5b8cff'],
    origin: {
      x: (rect.left + rect.width / 2) / window.innerWidth,
      y: (rect.top + rect.height * 0.34) / window.innerHeight,
    },
  });
}

function createField() {
  return Array.from({ length: TETRIS_ROWS }, () => new Array(TETRIS_COLS).fill(null));
}

function spawnPiece() {
  const shape = TETRIS_SHAPES[Math.floor(Math.random() * TETRIS_SHAPES.length)];
  const matrix = shape.cells.map((row) => [...row]);
  return {
    color: shape.color,
    matrix,
    x: Math.floor((TETRIS_COLS - matrix[0].length) / 2),
    y: 0,
  };
}

function collides(field, piece, offsetX, offsetY, matrix) {
  const shape = matrix || piece.matrix;
  for (let y = 0; y < shape.length; y += 1) {
    for (let x = 0; x < shape[y].length; x += 1) {
      if (!shape[y][x]) continue;
      const boardX = piece.x + x + offsetX;
      const boardY = piece.y + y + offsetY;
      if (boardX < 0 || boardX >= TETRIS_COLS || boardY >= TETRIS_ROWS) return true;
      if (boardY >= 0 && field[boardY][boardX]) return true;
    }
  }
  return false;
}

function paintGame() {
  const ctx = game.context;
  if (!ctx) return;
  const cell = tetrisCanvas.width / TETRIS_COLS;
  ctx.clearRect(0, 0, tetrisCanvas.width, tetrisCanvas.height);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  for (let x = 1; x < TETRIS_COLS; x += 1) {
    ctx.moveTo(x * cell, 0);
    ctx.lineTo(x * cell, tetrisCanvas.height);
  }
  for (let y = 1; y < TETRIS_ROWS; y += 1) {
    ctx.moveTo(0, y * cell);
    ctx.lineTo(tetrisCanvas.width, y * cell);
  }
  ctx.stroke();

  game.field.forEach((row, y) => {
    row.forEach((value, x) => {
      if (!value) return;
      ctx.fillStyle = value;
      ctx.globalAlpha = 0.55;
      ctx.fillRect(x * cell + 1, y * cell + 1, cell - 2, cell - 2);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = value;
      ctx.lineWidth = 1;
      ctx.strokeRect(x * cell + 1.5, y * cell + 1.5, cell - 3, cell - 3);
    });
  });

  if (!game.piece) return;
  game.piece.matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (!value) return;
      const boardX = game.piece.x + x;
      const boardY = game.piece.y + y;
      if (boardY < 0) return;
      ctx.fillStyle = game.piece.color;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(boardX * cell + 1, boardY * cell + 1, cell - 2, cell - 2);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = game.piece.color;
      ctx.strokeRect(boardX * cell + 1.5, boardY * cell + 1.5, cell - 3, cell - 3);
    });
  });
}

function lockPiece() {
  let overflowed = false;
  game.piece.matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (!value) return;
      const boardY = game.piece.y + y;
      const boardX = game.piece.x + x;
      if (boardY < 0) {
        overflowed = true;
        return;
      }
      game.field[boardY][boardX] = game.piece.color;
    });
  });
  if (overflowed) {
    endVibeGame();
    return;
  }
  clearLines();
  game.piece = spawnPiece();
  if (collides(game.field, game.piece, 0, 0)) endVibeGame();
}

function clearLines() {
  for (let y = TETRIS_ROWS - 1; y >= 0; y -= 1) {
    if (game.field[y].every((value) => value)) {
      game.field.splice(y, 1);
      game.field.unshift(new Array(TETRIS_COLS).fill(null));
      y += 1;
    }
  }
}

function stepPiece() {
  if (!game.active || game.over) return;
  if (!collides(game.field, game.piece, 0, 1)) {
    game.piece.y += 1;
  } else {
    lockPiece();
  }
  paintGame();
}

function movePiece(direction) {
  if (!game.active || game.over) return;
  if (!collides(game.field, game.piece, direction, 0)) {
    game.piece.x += direction;
    paintGame();
  }
}

function rotatePiece() {
  if (!game.active || game.over) return;
  const rotated = game.piece.matrix[0].map((_, index) =>
    game.piece.matrix.map((row) => row[index]).reverse()
  );
  if (!collides(game.field, game.piece, 0, 0, rotated)) {
    game.piece.matrix = rotated;
  } else if (!collides(game.field, game.piece, 1, 0, rotated)) {
    game.piece.x += 1;
    game.piece.matrix = rotated;
  } else if (!collides(game.field, game.piece, -1, 0, rotated)) {
    game.piece.x -= 1;
    game.piece.matrix = rotated;
  }
  paintGame();
}

/*
 * Gravity runs on a plain timeout instead of a requestAnimationFrame loop:
 * the board only changes once per TETRIS_GRAVITY_MS, so a 60 Hz loop spent
 * almost every frame doing nothing. Canvas repaints happen on actual piece
 * movement, which is where the visual update is needed anyway.
 */
function scheduleGravity() {
  if (!game.active || game.over) return;
  window.clearTimeout(game.gravityTimer);
  game.gravityTimer = window.setTimeout(() => {
    game.gravityTimer = 0;
    if (!game.active || game.over) return;
    stepPiece();
    scheduleGravity();
  }, TETRIS_GRAVITY_MS);
}

function handleTetrisInput(event) {
  if (!game.active || game.over) return;
  if (!screens.vibe.classList.contains('active')) return;
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
  switch (event.code) {
    case 'KeyA':
      event.preventDefault();
      movePiece(-1);
      break;
    case 'KeyD':
      event.preventDefault();
      movePiece(1);
      break;
    case 'KeyS':
      event.preventDefault();
      stepPiece();
      break;
    case 'KeyW':
      event.preventDefault();
      rotatePiece();
      break;
    default:
      break;
  }
}

function showQuote(index) {
  if (!vibeQuoteText) return;
  const quotes = state.quoteList;
  if (!quotes || !quotes.length) return;
  const key = quotes[index % quotes.length];
  vibeQuoteText.textContent = '';
  vibeQuoteText.appendChild(document.createTextNode(key));
}

function rotateQuote() {
  const quotes = state.quoteList;
  if (!vibeQuoteText || !quotes || quotes.length < 2) return;
  vibeQuoteText.style.opacity = '0';
  game.quoteFadeTimer = window.setTimeout(() => {
    game.quoteFadeTimer = 0;
    game.quoteIndex = (game.quoteIndex + 1) % quotes.length;
    showQuote(game.quoteIndex);
    vibeQuoteText.style.opacity = '1';
  }, QUOTE_FADE_MS);
}

function stopVibeGame() {
  clearGameStartTimer();
  stopVibeReveal();
  match3Game.stop();
  if (game.gravityTimer) {
    window.clearTimeout(game.gravityTimer);
    game.gravityTimer = 0;
  }
  if (game.quoteTimer) {
    window.clearInterval(game.quoteTimer);
    game.quoteTimer = 0;
  }
  if (game.quoteFadeTimer) {
    window.clearTimeout(game.quoteFadeTimer);
    game.quoteFadeTimer = 0;
  }
  if (game.keyHandler) {
    window.removeEventListener('keydown', game.keyHandler);
    game.keyHandler = null;
  }
  if (game.restartHandler && tetrisRestartBtn) {
    tetrisRestartBtn.removeEventListener('click', game.restartHandler);
    game.restartHandler = null;
  }
  if (game.touchHandlers && tetrisCanvas) {
    const { touchStart, touchMove, touchEnd } = game.touchHandlers;
    tetrisCanvas.removeEventListener('touchstart', touchStart);
    tetrisCanvas.removeEventListener('touchmove', touchMove);
    tetrisCanvas.removeEventListener('touchend', touchEnd);
    game.touchHandlers = null;
  }
  game.touchStart = null;
  game.active = false;
  game.over = false;
  game.piece = null;
  game.pendingStart = false;
  hideGameOver();
}

function onTetrisTouchStart(event) {
  if (!game.active || game.over) return;
  const touch = event.changedTouches[0];
  if (!touch) return;
  game.touchStart = { x: touch.clientX, y: touch.clientY, moved: false };
}

function onTetrisTouchMove(event) {
  if (!game.active || game.over || !game.touchStart) return;
  const touch = event.changedTouches[0];
  if (!touch) return;
  if (event.cancelable) event.preventDefault();
  const cell = tetrisCanvas.width / TETRIS_COLS;
  const threshold = Math.max(18, cell);
  const deltaX = touch.clientX - game.touchStart.x;
  if (Math.abs(deltaX) >= threshold) {
    const steps = Math.trunc(deltaX / threshold);
    for (let index = 0; index < Math.abs(steps); index += 1) {
      movePiece(deltaX > 0 ? 1 : -1);
    }
    game.touchStart.x += steps * threshold;
    game.touchStart.moved = true;
  }
}

function onTetrisTouchEnd(event) {
  if (!game.active || game.over || !game.touchStart) return;
  const touch = event.changedTouches[0];
  if (!touch) {
    game.touchStart = null;
    return;
  }
  const deltaX = touch.clientX - game.touchStart.x;
  const deltaY = touch.clientY - game.touchStart.y;
  const isTap = !game.touchStart.moved && Math.abs(deltaX) < 12 && Math.abs(deltaY) < 12;
  if (isTap) {
    if (event.cancelable) event.preventDefault();
    rotatePiece();
  } else if (!game.touchStart.moved && deltaY > 36) {
    if (event.cancelable) event.preventDefault();
    stepPiece();
  }
  game.touchStart = null;
}

function bindTetrisTouch() {
  if (!tetrisCanvas) return;
  const touchStart = onTetrisTouchStart;
  const touchMove = onTetrisTouchMove;
  const touchEnd = onTetrisTouchEnd;
  tetrisCanvas.addEventListener('touchstart', touchStart, { passive: true });
  tetrisCanvas.addEventListener('touchmove', touchMove, { passive: false });
  tetrisCanvas.addEventListener('touchend', touchEnd, { passive: false });
  game.touchHandlers = { touchStart, touchMove, touchEnd };
}

function hideGameOver() {
  if (tetrisGameOver) {
    tetrisGameOver.hidden = true;
    tetrisGameOver.classList.remove('is-visible');
  }
}

function showGameOver() {
  if (!tetrisGameOver) return;
  tetrisGameOver.hidden = false;
  void tetrisGameOver.offsetWidth;
  tetrisGameOver.classList.add('is-visible');
}

function startTetrisLoop() {
  if (!game.context) return;
  game.pendingStart = false;
  game.field = createField();
  game.piece = spawnPiece();
  game.active = true;
  game.over = false;
  hideGameOver();
  paintGame();
  scheduleGravity();
}

function focusTetrisCanvas() {
  if (!tetrisCanvas || !screens.vibe.classList.contains('active')) return;
  try { tetrisCanvas.focus({ preventScroll: true }); } catch (error) { tetrisCanvas.focus(); }
}

function startQuoteRotation() {
  if (game.quoteTimer) return;
  if (state.quoteList && state.quoteList.length > 1) {
    game.quoteTimer = window.setInterval(rotateQuote, QUOTE_ROTATE_MS);
  }
}

function startPendingVibeGame() {
  if (!game.pendingStart) return;
  if (state.activeVibe === 'cosmos') {
    game.pendingStart = false;
    startQuoteRotation();
    match3Game.start();
    return;
  }
  focusTetrisCanvas();
  startTetrisLoop();
}

function initVibeGame(vibeKey) {
  stopVibeGame();
  const config = vibeThemes[vibeKey];
  const isNight = vibeKey === 'night' && vibeGame && tetrisCanvas;
  const isCosmos = vibeKey === 'cosmos' && vibeGame && match3Canvas;

  if (!isNight && !isCosmos) {
    if (vibeGame) vibeGame.hidden = true;
    if (tetrisBox) tetrisBox.hidden = true;
    if (match3Box) match3Box.hidden = true;
    state.quoteList = null;
    return;
  }

  if (vibeGame) vibeGame.hidden = false;
  state.quoteList = Array.isArray(config.quotes) ? config.quotes : null;
  game.quoteIndex = 0;
  if (vibeQuoteText) vibeQuoteText.style.opacity = '1';
  showQuote(0);

  if (isNight) {
    if (match3Box) match3Box.hidden = true;
    if (tetrisBox) tetrisBox.hidden = false;

    game.context = tetrisCanvas.getContext('2d');

    game.keyHandler = handleTetrisInput;
    window.addEventListener('keydown', game.keyHandler);

    game.restartHandler = restartVibeGame;
    if (tetrisRestartBtn) {
      tetrisRestartBtn.addEventListener('click', game.restartHandler);
    }

    bindTetrisTouch();

    if (screens.vibe.classList.contains('active')) {
      focusTetrisCanvas();
      startTetrisLoop();
    } else {
      game.pendingStart = true;
      game.field = createField();
      game.piece = spawnPiece();
      game.over = false;
      hideGameOver();
      paintGame();
    }

    if (state.quoteList && state.quoteList.length > 1) {
      game.quoteTimer = window.setInterval(rotateQuote, QUOTE_ROTATE_MS);
    }
    return;
  }

  if (tetrisBox) tetrisBox.hidden = true;
  if (match3Box) match3Box.hidden = false;
  match3Game.init();

  if (screens.vibe.classList.contains('active')) {
    game.pendingStart = false;
    startQuoteRotation();
    match3Game.start();
  } else {
    game.pendingStart = true;
  }
}

function restartVibeGame() {
  window.clearTimeout(game.gravityTimer);
  game.gravityTimer = 0;
  startTetrisLoop();
}

function endVibeGame() {
  if (game.over) return;
  game.over = true;
  window.clearTimeout(game.gravityTimer);
  game.gravityTimer = 0;
  showGameOver();
}

function resetSurvey() {
  cancelVibeCreation();
  state.order = [questions[0].id];
  state.stepIndex = 0;
  state.answers = {};
  state.history = [];
  state.activeVibe = null;
  renderQuestion();
  if (!swipeToScreen('survey', true)) showScreen('survey');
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
  resetSurvey();
});

function performReturn() {
  closeVibeMenu();
  cancelVibeCreation();
  stopVibeGame();
  state.order = [];
  state.stepIndex = 0;
  state.answers = {};
  state.history = [];
  state.activeVibe = null;
  state.shareVibeKey = null;
  clearPaletteClasses();
  delete screens.vibe.dataset.vibe;
  delete screens.share.dataset.vibe;
  if (window.location.hash) {
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
  }
  const leavingSurvey = pageShell && pageShell.dataset.activeScreen === 'survey';
  if (leavingSurvey && swipeToScreen('home', false)) return;
  showScreen('home');
}

vibeMenuToggle.addEventListener('click', () => {
  const isOpen = !vibeMenu.hidden;
  vibeMenu.hidden = isOpen;
  vibeMenuToggle.setAttribute('aria-expanded', String(!isOpen));
  if (!isOpen) animateMenuOpen(vibeMenu);
});

vibeReturnAction.addEventListener('click', performReturn);
vibeShareAction.addEventListener('click', () => {
  const vibeKey = state.activeVibe;
  closeVibeMenu();
  if (!vibeKey || !vibeShareSlugs[vibeKey]) return;
  window.location.hash = `/share/${vibeShareSlugs[vibeKey]}`;
});
shareButton.addEventListener('click', shareCurrentVibe);
window.addEventListener('hashchange', handleHashRoute);
window.addEventListener('vibe-language-change', () => {
  if (state.shareVibeKey) {
    shareVibeName.textContent = vibeThemes[state.shareVibeKey].title;
  } else if (screens.share.classList.contains('active')) {
    shareVibeName.textContent = 'Неизвестный вайб';
  }
  if (state.quoteList && state.quoteList.length) {
    showQuote(game.quoteIndex);
  }
  shareFeedback.textContent = '';
});
document.addEventListener('click', (event) => {
  if (!event.target.closest('.vibe-navigation') && !vibeMenu.hidden) {
    closeVibeMenu();
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (vibeRevealTimeline) {
    vibeRevealTimeline.progress(1);
    vibeRevealTimeline = null;
  }
  if (shareRevealTimeline) {
    shareRevealTimeline.progress(1);
    shareRevealTimeline = null;
  }
  if (game.pendingStart && screens.vibe.classList.contains('active')) {
    startPendingVibeGame();
  }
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
    if (open) animateMenuOpen(profileMenu);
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
initGlassTilt();
renderQuestion();
showScreen('home');
handleHashRoute();

initSky();
initMoon3D();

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
