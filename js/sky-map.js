import { SKY_ANCHORS, SKY_ANCHOR_IDS, SKY_CENTROID } from './data/skyAnchors.js?v=1';
import { vibeThemes } from './data/themes.js?v=47';
import { translateFor } from './i18n/index.js?v=57';

/*
 * Result sky map.
 *
 * The 14 atmospheres are fixed stars. The answers produce one point between
 * them; the copy names the nearest stars and the canvas draws the relationship.
 *
 * The renderer is a deliberately low-resolution canvas (about 3 CSS pixels per
 * canvas pixel, capped at 170) that the CSS upscales with
 * `image-rendering: pixelated`. Stars are fixed 2x2 blocks, hairlines are
 * dotted, and the marker glow is a pre-rendered sprite made of square pixels.
 * Nothing runs after `settle()`.
 */

export const skyCalibration = {
  gamma: 1.8,
  noSignalRadius: 0.02,
  clampMin: 0.08,
  clampMax: 0.92,
  anchorClearance: 0.035,
  thirdShareRatio: 0.6,
};

const REFERENCE = 140;
const PIXELS_PER_CSS = 4;
const MIN_SIZE = 64;
const MAX_SIZE = 170;
const APPEAR_STEP = 0.0333;
const TRAVEL_STEP = 0.0333;
const PULSE_STEP = 0.0714;
const DOT_STEP = 3;

const COLORS = {
  ink: '#ece9f4',
  dim: '#9b97ad',
  line: '#2a2a3a',
  pink: '#ff8dc4',
  pinkHot: '#ff5aa0',
  blue: '#5b6cff',
  blueSoft: '#7fa8ff',
};

const PINK_HOT_RGB = [255, 90, 160];

const MAP_STAR_COLORS = [
  { hex: '#c4ccde', alpha: 0.16 },
  { hex: '#82a0e1', alpha: 0.14 },
  { hex: '#f08cbe', alpha: 0.12 },
];

const MAP_STARS = (() => {
  let seed = 0x6d2b79f5;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return Array.from({ length: 90 }, () => {
    const roll = random();
    return {
      x: random(),
      y: random(),
      color: roll > 0.94 ? 2 : roll > 0.78 ? 1 : 0,
    };
  });
})();

function drawMapStarfield(context, size, offsetX, offsetY) {
  const toX = (value) => Math.round(value * size);
  const toY = (value) => Math.round((1 - value) * size);
  for (let index = 0; index < MAP_STARS.length; index += 1) {
    const star = MAP_STARS[index];
    const color = MAP_STAR_COLORS[star.color];
    context.globalAlpha = color.alpha;
    context.fillStyle = color.hex;
    context.fillRect(toX(star.x) + offsetX, toY(star.y) + offsetY, 1, 1);
  }
  context.globalAlpha = 1;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function lerp(from, to, progress) {
  return from + (to - from) * progress;
}

function staggered(progress, index, count, step) {
  const total = 1 + step * Math.max(0, count - 1);
  return clamp(progress * total - step * index, 0, 1);
}

function pulseBell(progress) {
  return Math.sin(clamp(progress, 0, 1) * Math.PI);
}

function vibeTitle(id, language) {
  const theme = vibeThemes[id];
  if (!theme) return id;
  return translateFor(language, theme.title);
}

/* Russian needs the genitive after «примесью» / «каплей». */
function vibeTitleGen(id, language) {
  const theme = vibeThemes[id];
  if (!theme) return id;
  if (language === 'en') return vibeTitle(id, language);
  return theme.titleGen || theme.title;
}

function computeShares(ranked) {
  if (!Array.isArray(ranked) || !ranked.length) return null;
  const norms = ranked.map((entry) => Math.max(0, Number(entry && entry.norm) || 0));
  const total = norms.reduce((sum, value) => sum + value, 0);
  if (!(total > 0)) return null;
  const powered = norms.map((value) => Math.pow(value, skyCalibration.gamma));
  const poweredTotal = powered.reduce((sum, value) => sum + value, 0);
  if (!(poweredTotal > 0)) return null;
  return powered.map((value) => value / poweredTotal);
}

function anchorPoint(id) {
  return Object.hasOwn(SKY_ANCHORS, id) ? SKY_ANCHORS[id] : null;
}

function nearestAnchor(x, y) {
  let nearest = null;
  let distance = Infinity;
  SKY_ANCHOR_IDS.forEach((id) => {
    const anchor = SKY_ANCHORS[id];
    const current = Math.hypot(x - anchor.x, y - anchor.y);
    if (current < distance) {
      distance = current;
      nearest = { id, x: anchor.x, y: anchor.y, distance: current };
    }
  });
  return nearest;
}

export function computePoint(ranked) {
  const list = Array.isArray(ranked) ? ranked.filter((entry) => entry && anchorPoint(entry.id)) : [];
  const shares = computeShares(list);
  if (!shares) {
    return {
      x: SKY_CENTROID.x,
      y: SKY_CENTROID.y,
      shares: [],
      top: [],
      noSignal: true,
    };
  }

  let x = 0;
  let y = 0;
  list.forEach((entry, index) => {
    const anchor = SKY_ANCHORS[entry.id];
    x += shares[index] * anchor.x;
    y += shares[index] * anchor.y;
  });

  if (Math.hypot(x - SKY_CENTROID.x, y - SKY_CENTROID.y) < skyCalibration.noSignalRadius) {
    return {
      x: SKY_CENTROID.x,
      y: SKY_CENTROID.y,
      shares,
      top: [],
      noSignal: true,
    };
  }

  x = clamp(x, skyCalibration.clampMin, skyCalibration.clampMax);
  y = clamp(y, skyCalibration.clampMin, skyCalibration.clampMax);

  const nearest = nearestAnchor(x, y);
  if (nearest && nearest.distance < skyCalibration.anchorClearance) {
    let dx = x - nearest.x;
    let dy = y - nearest.y;
    let length = Math.hypot(dx, dy);
    if (length < 1e-6) {
      dx = SKY_CENTROID.x - nearest.x;
      dy = SKY_CENTROID.y - nearest.y;
      length = Math.hypot(dx, dy) || 1;
    }
    x = nearest.x + (dx / length) * skyCalibration.anchorClearance;
    y = nearest.y + (dy / length) * skyCalibration.anchorClearance;
  }

  const ratio = shares[1] !== undefined && shares[0] > 0 ? shares[1] / shares[0] : 0;
  const top = [list[0].id];
  if (list[1] && ratio >= 0.55) top.push(list[1].id);
  if (list[2] && shares[2] >= skyCalibration.thirdShareRatio * shares[0]) top.push(list[2].id);

  return { x, y, shares, top, noSignal: false };
}

const NO_SIGNAL_COPY = {
  ru: {
    headline: 'Середина неба',
    lead: 'ни одна звезда пока не ближе других',
    sentence: 'Середина неба — ни одна звезда пока не ближе других.',
    srText: 'Середина неба: ни одна звезда пока не ближе других.',
  },
  en: {
    headline: 'Middle of the sky',
    lead: 'no star is closer than another yet',
    sentence: 'Middle of the sky — no star is closer than another yet.',
    srText: 'Middle of the sky: no star is closer than another yet.',
  },
};

function buildCopy(language, headline, lead, sentence, srText, top) {
  return {
    headline,
    lead: lead || null,
    sentence,
    srText,
    top: top ? [...top] : [],
  };
}

export function describeResult(ranked, top, locale) {
  const language = locale === 'en' ? 'en' : 'ru';
  const list = Array.isArray(ranked) ? ranked.filter((entry) => entry && anchorPoint(entry.id)) : [];
  const shares = computeShares(list);
  const named = Array.isArray(top) ? top.filter((id) => anchorPoint(id)) : [];

  if (!shares || !named.length) {
    return buildCopy(
      language,
      NO_SIGNAL_COPY[language].headline,
      NO_SIGNAL_COPY[language].lead,
      NO_SIGNAL_COPY[language].sentence,
      NO_SIGNAL_COPY[language].srText,
      [],
    );
  }

  const first = vibeTitle(named[0], language);
  const second = named[1] ? vibeTitle(named[1], language) : null;
  const secondGen = named[1] ? vibeTitleGen(named[1], language) : null;
  const third = named[2] ? vibeTitle(named[2], language) : null;
  const thirdGen = named[2] ? vibeTitleGen(named[2], language) : null;
  const ratio = shares[1] !== undefined && shares[0] > 0 ? shares[1] / shares[0] : 0;

  let headline = first;
  let lead = null;

  if (ratio < 0.55 || !second) {
    headline = language === 'en' ? `Almost ${first}` : `Почти ${first}`;
  } else if (ratio < 0.75) {
    headline = first;
    lead = language === 'en'
      ? `with a noticeable trace of ${second}`
      : `с заметной примесью ${secondGen}`;
    if (third) {
      lead += language === 'en'
        ? ` and a hint of ${third}`
        : ` и каплей ${thirdGen}`;
    }
  } else if (ratio < 0.88) {
    headline = first;
    lead = language === 'en'
      ? `and ${second} almost level`
      : `и ${second} почти наравне`;
  } else {
    headline = language === 'en' ? `${first} and ${second}` : `${first} и ${second}`;
    lead = language === 'en'
      ? 'neither won — you are on the border'
      : 'ни одна не перевесила — ты на границе';
  }

  const sentence = lead
    ? `${headline}, ${lead}.`
    : `${headline}.`;

  const parts = [];
  if (language === 'en') {
    parts.push(`${first} is the closest star to your point.`);
    if (second) {
      parts.push(ratio >= 0.75 ? `${second} is almost level.` : `${second} is a noticeable trace.`);
    }
    if (third) parts.push(`${third} is a faint trace.`);
    parts.push('The other atmospheres are farther away and unnamed.');
  } else {
    parts.push(`${first} — ближайшая звезда к твоей точке.`);
    if (second) {
      parts.push(ratio >= 0.75 ? `${second} — почти наравне.` : `${second} — заметная примесь.`);
    }
    if (third) parts.push(`${third} — едва заметная примесь.`);
    parts.push('Остальные атмосферы дальше и не названы.');
  }

  return buildCopy(language, headline, lead, sentence, parts.join(' '), named);
}

export function formatHistoryLabel(locale, count) {
  const total = Math.max(0, Math.floor(Number(count) || 0));
  return locale === 'en' ? `Past days · ${total}` : `Прошлые дни · ${total}`;
}

/* ------------------------------------------------------------------------- */
/* Canvas renderer                                                            */
/* ------------------------------------------------------------------------- */

const SCATTER = SKY_ANCHOR_IDS.map((id, index) => {
  const angle = index * 2.399963229728653 + 0.4;
  const radius = 0.18 * (0.55 + 0.45 * (((index * 5) % SKY_ANCHOR_IDS.length) / (SKY_ANCHOR_IDS.length - 1)));
  return {
    x: 0.5 + Math.cos(angle) * radius,
    y: 0.5 + Math.sin(angle) * radius * 0.92,
  };
});

function defaultVisual(mode) {
  const creation = mode === 'creation';
  return {
    mode: creation ? 'creation' : 'result',
    appear: creation ? 0 : 1,
    travel: creation ? 0 : 1,
    pulse: 0,
    markerBorn: creation ? 0 : 1,
    markerTx: creation ? 0 : 1,
    markerTy: creation ? 0 : 1,
    lineProgress: creation ? [0, 0, 0] : [1, 1, 1],
    cameraScale: 1,
    cameraY: 0,
    parallaxX: 0,
    parallaxY: 0,
    dragX: 0,
    dragY: 0,
    dragHeld: false,
    historyVisible: true,
  };
}

function normalizeData(next) {
  const source = next || {};
  const ranked = Array.isArray(source.ranked)
    ? source.ranked.filter((entry) => entry && Object.hasOwn(SKY_ANCHORS, entry.id))
    : [];
  const point = source.point && Number.isFinite(source.point.x) && Number.isFinite(source.point.y)
    ? source.point
    : { x: SKY_CENTROID.x, y: SKY_CENTROID.y, shares: [], top: [], noSignal: true };
  const top = Array.isArray(source.top) ? source.top.filter((id) => Object.hasOwn(SKY_ANCHORS, id)) : [];
  const history = Array.isArray(source.history)
    ? source.history.filter((entry) => entry && Object.hasOwn(SKY_ANCHORS, entry.vibe))
    : [];
  const rankById = new Map(ranked.map((entry, index) => [entry.id, index]));
  const shares = Array.isArray(point.shares) ? point.shares : [];
  const thirdVisible = Boolean(
    ranked[2]
    && shares[2] !== undefined
    && shares[0] > 0
    && shares[2] >= skyCalibration.thirdShareRatio * shares[0],
  );
  return {
    ranked,
    point,
    top,
    history,
    rankById,
    thirdVisible,
    noSignal: Boolean(point.noSignal),
  };
}

function createGlowSprite(radius) {
  const size = radius * 2 + 1;
  const sprite = document.createElement('canvas');
  sprite.width = size;
  sprite.height = size;
  const context = sprite.getContext('2d');
  if (!context) return sprite;
  const image = context.createImageData(size, size);
  const pixels = image.data;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = x - radius;
      const dy = y - radius;
      const distance = Math.sqrt(dx * dx + dy * dy);
      if (distance > radius) continue;
      const falloff = 1 - distance / radius;
      const alpha = 0.55 * falloff * falloff;
      if (alpha < 0.02) continue;
      const offset = (y * size + x) * 4;
      pixels[offset] = PINK_HOT_RGB[0];
      pixels[offset + 1] = PINK_HOT_RGB[1];
      pixels[offset + 2] = PINK_HOT_RGB[2];
      pixels[offset + 3] = Math.round(alpha * 255);
    }
  }
  context.putImageData(image, 0, 0);
  return sprite;
}

export function createSkyRenderer() {
  const state = {
    canvas: null,
    ctx: null,
    data: normalizeData(null),
    size: 0,
    visual: defaultVisual('result'),
    glow: null,
    glowRadius: 0,
    observer: null,
    visibilityHandler: null,
  };

  function dottedLine(x1, y1, x2, y2, color, alpha, progress) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const steps = Math.max(Math.abs(dx), Math.abs(dy));
    if (steps < 1) return;
    const limit = Math.min(steps, Math.round(steps * clamp(progress, 0, 1)));
    const { ctx } = state;
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha;
    for (let step = 0; step <= limit; step += DOT_STEP) {
      const t = step / steps;
      ctx.fillRect(Math.round(x1 + dx * t), Math.round(y1 + dy * t), 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  function drawMarker(context, x, y, born, visual) {
    if (born <= 0) return;
    const radius = state.glowRadius;
    if (state.glow && radius) {
      context.globalAlpha = Math.min(1, 0.55 * born * (visual.dragHeld ? 1.2 : 1));
      context.drawImage(state.glow, x - radius, y - radius);
    }
    context.globalAlpha = born;
    context.fillStyle = COLORS.pink;
    context.fillRect(x - 1, y - 1, 3, 3);
    context.fillStyle = COLORS.pinkHot;
    context.fillRect(x - 3, y, 1, 1);
    context.fillRect(x + 3, y, 1, 1);
    context.fillRect(x, y - 3, 1, 1);
    context.fillRect(x, y + 3, 1, 1);
    context.globalAlpha = 1;
  }

  function draw() {
    const { ctx } = state;
    const size = state.size;
    if (!ctx || !size) return;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, size, size);

    const visual = state.visual;
    const data = state.data;
    const creation = visual.mode === 'creation';
    const scale = size / REFERENCE;
    const skyX = Math.round((visual.parallaxX * 12 + visual.dragX * 24) * scale);
    const skyY = Math.round((visual.parallaxY * 12 + visual.dragY * 24) * scale);
    const markerX = Math.round((visual.parallaxX * 5 - visual.dragX * 9.6) * scale);
    const markerY = Math.round((visual.parallaxY * 5 - visual.dragY * 9.6) * scale);

    const toX = (value) => Math.round(value * size);
    const toY = (value) => Math.round((1 - value) * size);

    const cameraScale = Math.max(0.5, Math.round(visual.cameraScale * 16) / 16);
    ctx.save();
    if (Math.abs(cameraScale - 1) > 0.001 || visual.cameraY) {
      ctx.translate(size / 2, size / 2 + Math.round(visual.cameraY * scale));
      ctx.scale(cameraScale, cameraScale);
      ctx.translate(-size / 2, -size / 2);
    }

    const markerPointX = toX(data.point.x) + markerX;
    const markerPointY = toY(data.point.y) + markerY;

    drawMapStarfield(ctx, size, skyX, skyY);

    if (!creation && visual.historyVisible && data.history.length) {
      const points = data.history.map((entry) => {
        const anchor = SKY_ANCHORS[entry.vibe];
        return { x: toX(anchor.x) + skyX, y: toY(anchor.y) + skyY };
      });
      ctx.fillStyle = COLORS.blueSoft;
      ctx.globalAlpha = 0.22;
      for (let i = 1; i < points.length; i += 1) {
        dottedLine(points[i - 1].x, points[i - 1].y, points[i].x, points[i].y, COLORS.blueSoft, 0.22, 1);
      }
      ctx.globalAlpha = 0.32;
      ctx.fillStyle = COLORS.blueSoft;
      points.forEach((point) => {
        ctx.fillRect(point.x - 1, point.y - 1, 2, 2);
      });
      ctx.globalAlpha = 1;
    }

    if (!creation) {
      data.top.forEach((id, index) => {
        const anchor = SKY_ANCHORS[id];
        if (!anchor) return;
        const progress = clamp(visual.lineProgress[index] || 0, 0, 1);
        if (progress <= 0) return;
        const fromX = toX(anchor.x) + skyX;
        const fromY = toY(anchor.y) + skyY;
        dottedLine(
          fromX,
          fromY,
          markerPointX,
          markerPointY,
          index === 0 ? COLORS.pink : COLORS.blueSoft,
          index === 0 ? 0.8 : 0.5,
          progress,
        );
      });
    }

    for (let index = 0; index < SKY_ANCHOR_IDS.length; index += 1) {
      const id = SKY_ANCHOR_IDS[index];
      const anchor = SKY_ANCHORS[id];
      let x = toX(anchor.x) + skyX;
      let y = toY(anchor.y) + skyY;
      let color = COLORS.dim;
      let alpha = 0.35;

      if (creation) {
        const appear = staggered(visual.appear, index, SKY_ANCHOR_IDS.length, APPEAR_STEP);
        if (appear <= 0) continue;
        const travel = staggered(visual.travel, index, SKY_ANCHOR_IDS.length, TRAVEL_STEP);
        const startX = toX(SCATTER[index].x);
        const startY = toY(SCATTER[index].y);
        x = Math.round(lerp(startX, x, travel));
        y = Math.round(lerp(startY, y, travel));
        const bell = pulseBell(staggered(visual.pulse, index, SKY_ANCHOR_IDS.length, PULSE_STEP));
        color = COLORS.ink;
        alpha = 0.7 + 0.3 * bell;
      } else if (!data.noSignal) {
        const rank = data.rankById.get(id);
        if (rank === 0) {
          color = COLORS.ink;
          alpha = 1;
        } else if (rank === 1) {
          color = COLORS.blueSoft;
          alpha = 0.95;
        } else if (rank === 2 && data.thirdVisible) {
          color = COLORS.dim;
          alpha = 0.75;
        }
      }

      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      const blockSize = 2;
      ctx.fillRect(x - 1, y - 1, blockSize, blockSize);
    }

    const born = clamp(visual.markerBorn, 0, 1);
    if (creation) {
      if (born > 0) {
        const startX = toX(SKY_CENTROID.x) + markerX;
        const startY = toY(SKY_CENTROID.y) + markerY;
        const tx = clamp(visual.markerTx, 0, 1);
        const ty = clamp(visual.markerTy, 0, 1);
        drawMarker(
          ctx,
          Math.round(lerp(startX, markerPointX, tx)),
          Math.round(lerp(startY, markerPointY, ty)),
          born,
          visual,
        );
      }
    } else {
      drawMarker(ctx, markerPointX, markerPointY, 1, visual);
    }

    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function resize() {
    if (!state.canvas) return;
    const rect = state.canvas.getBoundingClientRect();
    const cssSize = Math.min(rect.width, rect.height);
    if (!cssSize) return;
    const size = clamp(Math.round(cssSize / PIXELS_PER_CSS), MIN_SIZE, MAX_SIZE);
    if (state.canvas.width !== size || state.canvas.height !== size) {
      state.canvas.width = size;
      state.canvas.height = size;
    }
    state.size = size;
    const radius = size >= 120 ? 7 : 5;
    if (!state.glow || state.glowRadius !== radius) {
      state.glow = createGlowSprite(radius);
      state.glowRadius = radius;
    }
    draw();
  }

  function setData(next) {
    state.data = normalizeData(next);
    if (!state.size) resize();
    draw();
  }

  function setVisual(partial) {
    if (!partial) return;
    const next = { ...partial };
    if (Array.isArray(next.lineProgress)) next.lineProgress = next.lineProgress.slice(0, 3);
    Object.assign(state.visual, next);
    draw();
  }

  function settle() {
    state.visual = {
      ...state.visual,
      appear: 1,
      travel: 1,
      pulse: 0,
      markerBorn: 1,
      markerTx: 1,
      markerTy: 1,
      lineProgress: [1, 1, 1],
      cameraScale: 1,
      cameraY: 0,
      parallaxX: 0,
      parallaxY: 0,
      dragX: 0,
      dragY: 0,
      dragHeld: false,
    };
    draw();
  }

  function stop() {
    /* There is no frame loop after settle; kept for the existing call sites. */
  }

  function destroy() {
    stop();
    if (state.observer) {
      state.observer.disconnect();
      state.observer = null;
    }
    if (state.visibilityHandler) {
      document.removeEventListener('visibilitychange', state.visibilityHandler);
      state.visibilityHandler = null;
    }
    if (state.canvas && state.ctx) {
      state.ctx.setTransform(1, 0, 0, 1, 0, 0);
      state.ctx.clearRect(0, 0, state.canvas.width, state.canvas.height);
    }
    state.ctx = null;
    state.canvas = null;
  }

  function mount(canvas, options = {}) {
    if (!canvas || typeof canvas.getContext !== 'function') return false;
    let context = null;
    try {
      context = canvas.getContext('2d');
    } catch (error) {
      context = null;
    }
    if (!context) {
      canvas.hidden = true;
      canvas.style.display = 'none';
      return false;
    }

    state.canvas = canvas;
    state.ctx = context;
    const mode = options.mode === 'creation' ? 'creation' : 'result';
    state.visual = defaultVisual(mode);
    state.data = normalizeData(null);
    state.size = 0;
    state.glow = null;
    state.glowRadius = 0;

    if (typeof ResizeObserver === 'function') {
      state.observer = new ResizeObserver(() => resize());
      state.observer.observe(canvas.parentElement || canvas);
    } else {
      window.addEventListener('resize', resize, { passive: true });
    }

    state.visibilityHandler = () => {
      if (!document.hidden) draw();
    };
    document.addEventListener('visibilitychange', state.visibilityHandler);

    resize();
    draw();
    return true;
  }

  return {
    mount,
    setData,
    setVisual,
    setHistoryVisible(visible) {
      state.visual.historyVisible = Boolean(visible);
      draw();
    },
    settle,
    stop,
    redraw: draw,
    destroy,
    resize,
  };
}

/* ------------------------------------------------------------------------- */
/* Share card mini-map                                                       */
/* ------------------------------------------------------------------------- */

let shareGlow = null;

export function drawShareMap(canvas, leaderId) {
  if (!canvas || typeof canvas.getContext !== 'function') return;
  const context = canvas.getContext('2d');
  if (!context) return;

  const size = canvas.width;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, size, size);
  if (!shareGlow) shareGlow = createGlowSprite(4);

  SKY_ANCHOR_IDS.forEach((id) => {
    const anchor = SKY_ANCHORS[id];
    const x = Math.round(anchor.x * size);
    const y = Math.round((1 - anchor.y) * size);
    if (id === leaderId) {
      context.globalAlpha = 0.55;
      context.drawImage(shareGlow, x - 4, y - 4);
      context.globalAlpha = 1;
      context.fillStyle = COLORS.pink;
      context.fillRect(x - 1, y - 1, 3, 3);
      context.fillStyle = COLORS.pinkHot;
      context.fillRect(x - 5, y, 1, 1);
      context.fillRect(x + 5, y, 1, 1);
      context.fillRect(x, y - 5, 1, 1);
      context.fillRect(x, y + 5, 1, 1);
      return;
    }
    context.globalAlpha = 0.45;
    context.fillStyle = COLORS.dim;
    context.fillRect(x, y, 1, 1);
    context.globalAlpha = 1;
  });
}
