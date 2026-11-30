const SIZE = 8;
const TYPE_COUNT = 6;
const SWAP_MS = 150;
const CLEAR_MS = 170;
const FALL_MS = 190;
const BASE_POINTS = 10;
const BEST_KEY = 'vibefinder:match3:best';
const STATUS_CLEAR_MS = 2400;

function randomType() {
  return Math.floor(Math.random() * TYPE_COUNT);
}

function cellIndex(row, col) {
  return row * SIZE + col;
}

function inBounds(cell) {
  return Boolean(
    cell
    && cell.row >= 0 && cell.row < SIZE
    && cell.col >= 0 && cell.col < SIZE,
  );
}

function isAdjacent(a, b) {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
}

function swapCells(board, a, b) {
  const value = board[a.row][a.col];
  board[a.row][a.col] = board[b.row][b.col];
  board[b.row][b.col] = value;
}

function hasMatchAt(board, row, col) {
  const type = board[row][col];
  if (type === undefined) return false;

  let count = 1;
  for (let c = col - 1; c >= 0 && board[row][c] === type; c -= 1) count += 1;
  for (let c = col + 1; c < SIZE && board[row][c] === type; c += 1) count += 1;
  if (count >= 3) return true;

  count = 1;
  for (let r = row - 1; r >= 0 && board[r][col] === type; r -= 1) count += 1;
  for (let r = row + 1; r < SIZE && board[r][col] === type; r += 1) count += 1;
  return count >= 3;
}

function findMatchesIn(board) {
  const matched = new Set();

  for (let row = 0; row < SIZE; row += 1) {
    let runStart = 0;
    for (let col = 1; col <= SIZE; col += 1) {
      if (col < SIZE && board[row][col] === board[row][runStart]) continue;
      if (col - runStart >= 3) {
        for (let index = runStart; index < col; index += 1) matched.add(cellIndex(row, index));
      }
      runStart = col;
    }
  }

  for (let col = 0; col < SIZE; col += 1) {
    let runStart = 0;
    for (let row = 1; row <= SIZE; row += 1) {
      if (row < SIZE && board[row][col] === board[runStart][col]) continue;
      if (row - runStart >= 3) {
        for (let index = runStart; index < row; index += 1) matched.add(cellIndex(index, col));
      }
      runStart = row;
    }
  }

  return matched;
}

function hasMovesIn(board) {
  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      if (col + 1 < SIZE) {
        const a = { row, col };
        const b = { row, col: col + 1 };
        swapCells(board, a, b);
        const hasMatch = hasMatchAt(board, row, col) || hasMatchAt(board, b.row, b.col);
        swapCells(board, a, b);
        if (hasMatch) return true;
      }
      if (row + 1 < SIZE) {
        const a = { row, col };
        const b = { row: row + 1, col };
        swapCells(board, a, b);
        const hasMatch = hasMatchAt(board, row, col) || hasMatchAt(board, b.row, b.col);
        swapCells(board, a, b);
        if (hasMatch) return true;
      }
    }
  }
  return false;
}

function createBoard() {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const board = Array.from({ length: SIZE }, () => new Array(SIZE).fill(0));
    for (let row = 0; row < SIZE; row += 1) {
      for (let col = 0; col < SIZE; col += 1) {
        const banned = new Set();
        if (col >= 2 && board[row][col - 1] === board[row][col - 2]) {
          banned.add(board[row][col - 1]);
        }
        if (row >= 2 && board[row - 1][col] === board[row - 2][col]) {
          banned.add(board[row - 1][col]);
        }
        const options = [];
        for (let type = 0; type < TYPE_COUNT; type += 1) {
          if (!banned.has(type)) options.push(type);
        }
        board[row][col] = options[Math.floor(Math.random() * options.length)];
      }
    }
    if (hasMovesIn(board)) return board;
  }

  return Array.from({ length: SIZE }, () => (
    Array.from({ length: SIZE }, () => randomType())
  ));
}

function shuffleBoardInPlace(board) {
  const types = board.flat();
  for (let attempt = 0; attempt < 80; attempt += 1) {
    for (let index = types.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      const value = types[index];
      types[index] = types[swapIndex];
      types[swapIndex] = value;
    }
    let cursor = 0;
    for (let row = 0; row < SIZE; row += 1) {
      for (let col = 0; col < SIZE; col += 1) {
        board[row][col] = types[cursor];
        cursor += 1;
      }
    }
    if (findMatchesIn(board).size === 0 && hasMovesIn(board)) return;
  }

  const fresh = createBoard();
  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      board[row][col] = fresh[row][col];
    }
  }
}

function readBest() {
  try {
    const value = Number(window.localStorage.getItem(BEST_KEY));
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  } catch (error) {
    return 0;
  }
}

function writeBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch (error) {
    // Storage can be unavailable in private mode; the game still works.
  }
}

function roundedRectPath(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, width, height, r);
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function drawGlyph(ctx, type, cx, cy, radius) {
  ctx.beginPath();
  if (type === 0) {
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  } else if (type === 1) {
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.moveTo(cx + radius * 0.32, cy);
    ctx.arc(cx, cy, radius * 0.32, 0, Math.PI * 2);
  } else if (type === 2) {
    ctx.moveTo(cx, cy - radius);
    ctx.lineTo(cx + radius * 0.92, cy + radius * 0.72);
    ctx.lineTo(cx - radius * 0.92, cy + radius * 0.72);
    ctx.closePath();
  } else if (type === 3) {
    ctx.moveTo(cx, cy - radius);
    ctx.lineTo(cx + radius, cy);
    ctx.lineTo(cx, cy + radius);
    ctx.lineTo(cx - radius, cy);
    ctx.closePath();
  } else if (type === 4) {
    const inner = radius * 0.34;
    for (let point = 0; point < 8; point += 1) {
      const angle = -Math.PI / 2 + (point * Math.PI) / 4;
      const pointRadius = point % 2 === 0 ? radius : inner;
      const x = cx + Math.cos(angle) * pointRadius;
      const y = cy + Math.sin(angle) * pointRadius;
      if (point === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  } else {
    for (let point = 0; point < 6; point += 1) {
      const angle = -Math.PI / 2 + (point * Math.PI) / 3;
      const x = cx + Math.cos(angle) * radius;
      const y = cy + Math.sin(angle) * radius;
      if (point === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }
  ctx.stroke();
}

function drawTile(ctx, cell, col, row, type, alpha, scale, highlighted) {
  const padding = cell * 0.08;
  const size = cell - padding * 2;
  const x = col * cell + padding;
  const y = row * cell + padding;
  const centerX = x + size / 2;
  const centerY = y + size / 2;
  const safeScale = Math.max(0.01, scale);
  const width = size * safeScale;
  const height = size * safeScale;
  const left = centerX - width / 2;
  const top = centerY - height / 2;

  ctx.save();
  ctx.globalAlpha = alpha;
  roundedRectPath(ctx, left, top, width, height, cell * 0.16);
  ctx.fillStyle = highlighted ? 'rgba(128, 216, 255, 0.14)' : 'rgba(190, 220, 255, 0.035)';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = highlighted ? 'rgba(128, 216, 255, 0.62)' : 'rgba(185, 215, 255, 0.16)';
  ctx.stroke();

  ctx.strokeStyle = highlighted ? 'rgba(220, 244, 255, 0.95)' : 'rgba(214, 234, 255, 0.78)';
  ctx.lineWidth = 1.4;
  drawGlyph(ctx, type, centerX, centerY, cell * 0.2 * safeScale);
  ctx.restore();
}

function drawSelection(ctx, cell, col, row, strong) {
  ctx.save();
  ctx.strokeStyle = strong ? 'rgba(128, 216, 255, 0.95)' : 'rgba(128, 216, 255, 0.42)';
  ctx.lineWidth = strong ? 2 : 1;
  if (!strong) ctx.setLineDash([4, 4]);
  roundedRectPath(ctx, col * cell + 3, row * cell + 3, cell - 6, cell - 6, cell * 0.18);
  ctx.stroke();
  ctx.restore();
}

export function createMatch3Game({
  canvas,
  scoreEl,
  bestEl,
  comboEl,
  statusEl,
  restartBtn,
  reducedMotion = () => false,
  onCelebrate = () => {},
}) {
  if (!canvas) {
    return {
      init() {},
      start() {},
      stop() {},
      restart() {},
      focus() {},
      isActive: () => false,
    };
  }

  const ctx = canvas.getContext('2d');
  let mounted = false;
  let active = false;
  let board = [];
  let score = 0;
  let best = 0;
  let combo = 0;
  let phase = 'idle';
  let selected = null;
  let keyboardMode = false;
  let cursor = { row: Math.floor(SIZE / 2), col: Math.floor(SIZE / 2) };
  let swapState = null;
  let matched = null;
  let clearProgress = 0;
  let falls = null;
  let fallProgress = 0;
  let pointerStart = null;
  let rafId = 0;
  let animationToken = 0;
  let statusTimer = 0;

  function paint() {
    if (!ctx) return;
    const width = canvas.width;
    const height = canvas.height;
    const cell = width / SIZE;

    ctx.clearRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let index = 1; index < SIZE; index += 1) {
      const position = index * cell;
      ctx.moveTo(position, 0);
      ctx.lineTo(position, height);
      ctx.moveTo(0, position);
      ctx.lineTo(width, position);
    }
    ctx.stroke();

    for (let row = 0; row < SIZE; row += 1) {
      if (!board[row]) continue;
      for (let col = 0; col < SIZE; col += 1) {
        let type = board[row][col];
        let drawRow = row;
        let drawCol = col;
        let alpha = 1;
        let scale = 1;
        let highlighted = false;

        if (swapState) {
          if (row === swapState.a.row && col === swapState.a.col) {
            type = swapState.a.type;
            drawCol += swapState.dir.col * swapState.progress;
            drawRow += swapState.dir.row * swapState.progress;
            highlighted = true;
          } else if (row === swapState.b.row && col === swapState.b.col) {
            type = swapState.b.type;
            drawCol -= swapState.dir.col * swapState.progress;
            drawRow -= swapState.dir.row * swapState.progress;
            highlighted = true;
          }
        }

        if (falls && falls[row] && falls[row][col] !== undefined) {
          const fromRow = falls[row][col];
          drawRow = fromRow + (row - fromRow) * fallProgress;
        }

        if (matched && matched.has(cellIndex(row, col))) {
          alpha = 1 - clearProgress;
          scale = 1 - clearProgress * 0.22;
          highlighted = true;
        }

        drawTile(ctx, cell, drawCol, drawRow, type, alpha, scale, highlighted);
      }
    }

    const hasFocus = document.activeElement === canvas;
    if (active && phase === 'idle' && hasFocus && keyboardMode) {
      drawSelection(ctx, cell, cursor.col, cursor.row, false);
    }
    if (selected) {
      drawSelection(ctx, cell, selected.col, selected.row, true);
    }
  }

  function updateHud() {
    if (scoreEl) scoreEl.textContent = String(score);
    if (bestEl) bestEl.textContent = String(best);
    if (comboEl) {
      comboEl.hidden = combo < 2;
      comboEl.textContent = combo >= 2 ? `×${combo}` : '';
    }
  }

  function setStatus(message) {
    if (!statusEl) return;
    if (statusTimer) {
      window.clearTimeout(statusTimer);
      statusTimer = 0;
    }
    statusEl.textContent = message;
    statusTimer = window.setTimeout(() => {
      statusTimer = 0;
      statusEl.textContent = '';
    }, STATUS_CLEAR_MS);
  }

  function animate(duration, onFrame, onDone) {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    animationToken += 1;
    const token = animationToken;

    if (!active || duration <= 0 || reducedMotion()) {
      onFrame(1);
      window.setTimeout(() => {
        if (active && token === animationToken) onDone();
      }, 0);
      return;
    }

    const startedAt = window.performance.now();
    function step(now) {
      if (!active || token !== animationToken) return;
      const progress = Math.min(1, (now - startedAt) / duration);
      onFrame(progress);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        rafId = 0;
        onDone();
      }
    }
    rafId = window.requestAnimationFrame(step);
  }

  function addScore(count) {
    score += count * BASE_POINTS * combo;
    if (score > best) {
      best = score;
      writeBest(best);
    }
    updateHud();
  }

  function collapseAndRefill(matches) {
    const next = Array.from({ length: SIZE }, () => new Array(SIZE).fill(0));
    const nextFalls = Array.from({ length: SIZE }, () => new Array(SIZE).fill(0));

    for (let col = 0; col < SIZE; col += 1) {
      const survivors = [];
      for (let row = SIZE - 1; row >= 0; row -= 1) {
        if (!matches.has(cellIndex(row, col))) {
          survivors.push({ type: board[row][col], row });
        }
      }

      let destination = SIZE - 1;
      for (const survivor of survivors) {
        next[destination][col] = survivor.type;
        nextFalls[destination][col] = survivor.row;
        destination -= 1;
      }

      let spawnRow = -1;
      while (destination >= 0) {
        next[destination][col] = randomType();
        nextFalls[destination][col] = spawnRow;
        spawnRow -= 1;
        destination -= 1;
      }
    }

    board = next;
    falls = nextFalls;
    fallProgress = 0;
    phase = 'fall';
    paint();

    animate(FALL_MS, (progress) => {
      fallProgress = progress;
      paint();
    }, () => {
      falls = null;
      fallProgress = 0;
      resolveMatches();
    });
  }

  function resolveMatches() {
    const matches = findMatchesIn(board);
    if (!matches.size) {
      combo = 0;
      updateHud();
      ensureMoves();
      return;
    }

    combo += 1;
    matched = matches;
    clearProgress = 0;
    phase = 'clear';
    addScore(matches.size);
    if (combo >= 2) {
      setStatus('Комбо!');
      if (combo === 2) onCelebrate({ combo, score });
    }
    paint();

    animate(CLEAR_MS, (progress) => {
      clearProgress = progress;
      paint();
    }, () => {
      matched = null;
      clearProgress = 0;
      collapseAndRefill(matches);
    });
  }

  function ensureMoves() {
    if (hasMovesIn(board)) {
      phase = 'idle';
      paint();
      return;
    }

    shuffleBoardInPlace(board);
    combo = 0;
    updateHud();
    setStatus('Поле перемешано');
    phase = 'idle';
    paint();
  }

  function attemptSwap(a, b) {
    if (!active || phase !== 'idle' || !inBounds(a) || !inBounds(b) || !isAdjacent(a, b)) return;

    const typeA = board[a.row][a.col];
    const typeB = board[b.row][b.col];
    swapCells(board, a, b);
    const valid = findMatchesIn(board).size > 0;
    swapCells(board, a, b);

    selected = null;
    swapState = {
      a: { row: a.row, col: a.col, type: typeA },
      b: { row: b.row, col: b.col, type: typeB },
      dir: { row: b.row - a.row, col: b.col - a.col },
      progress: 0,
    };
    phase = 'swap';
    paint();

    animate(SWAP_MS, (progress) => {
      swapState.progress = progress;
      paint();
    }, () => {
      if (valid) {
        swapCells(board, a, b);
        swapState = null;
        combo = 0;
        resolveMatches();
        return;
      }

      animate(SWAP_MS, (progress) => {
        swapState.progress = 1 - progress;
        paint();
      }, () => {
        swapState = null;
        phase = 'idle';
        paint();
      });
    });
  }

  function cellFromEvent(event) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const col = Math.floor(((event.clientX - rect.left) / rect.width) * SIZE);
    const row = Math.floor(((event.clientY - rect.top) / rect.height) * SIZE);
    const cell = { row, col };
    return inBounds(cell) ? cell : null;
  }

  function focus() {
    try {
      canvas.focus({ preventScroll: true });
    } catch (error) {
      canvas.focus();
    }
  }

  function onPointerDown(event) {
    if (!active || phase !== 'idle') return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const cell = cellFromEvent(event);
    if (!cell) return;

    focus();
    keyboardMode = false;
    pointerStart = {
      row: cell.row,
      col: cell.col,
      x: event.clientX,
      y: event.clientY,
      pointerId: event.pointerId,
    };
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch (error) {
      // Pointer capture is best-effort.
    }
    event.preventDefault();
  }

  function onPointerUp(event) {
    if (!active || phase !== 'idle' || !pointerStart) return;
    const start = pointerStart;
    pointerStart = null;
    try {
      canvas.releasePointerCapture(event.pointerId);
    } catch (error) {
      // The pointer may already be released.
    }

    const rect = canvas.getBoundingClientRect();
    const threshold = (rect.width / SIZE) * 0.35;
    const deltaX = event.clientX - start.x;
    const deltaY = event.clientY - start.y;
    const isSwipe = Math.abs(deltaX) >= threshold || Math.abs(deltaY) >= threshold;

    if (isSwipe) {
      let target;
      if (Math.abs(deltaX) >= Math.abs(deltaY)) {
        target = { row: start.row, col: start.col + (deltaX > 0 ? 1 : -1) };
      } else {
        target = { row: start.row + (deltaY > 0 ? 1 : -1), col: start.col };
      }
      if (!inBounds(target)) return;
      attemptSwap({ row: start.row, col: start.col }, target);
      return;
    }

    const target = cellFromEvent(event) || { row: start.row, col: start.col };
    if (selected) {
      if (selected.row === target.row && selected.col === target.col) {
        selected = null;
        paint();
        return;
      }
      if (isAdjacent(selected, target)) {
        const from = selected;
        selected = null;
        attemptSwap(from, target);
        return;
      }
    }

    selected = { row: target.row, col: target.col };
    paint();
  }

  function onPointerCancel() {
    pointerStart = null;
  }

  function onKeyDown(event) {
    if (!active || phase !== 'idle') return;
    const key = event.key;
    let handled = true;
    keyboardMode = true;

    if (key === 'ArrowLeft') {
      cursor = { row: cursor.row, col: Math.max(0, cursor.col - 1) };
    } else if (key === 'ArrowRight') {
      cursor = { row: cursor.row, col: Math.min(SIZE - 1, cursor.col + 1) };
    } else if (key === 'ArrowUp') {
      cursor = { row: Math.max(0, cursor.row - 1), col: cursor.col };
    } else if (key === 'ArrowDown') {
      cursor = { row: Math.min(SIZE - 1, cursor.row + 1), col: cursor.col };
    } else if (key === 'Enter' || key === ' ' || key === 'Spacebar') {
      if (!selected) {
        selected = { row: cursor.row, col: cursor.col };
      } else if (selected.row === cursor.row && selected.col === cursor.col) {
        selected = null;
      } else if (isAdjacent(selected, cursor)) {
        const from = selected;
        selected = null;
        attemptSwap(from, { row: cursor.row, col: cursor.col });
      } else {
        selected = { row: cursor.row, col: cursor.col };
      }
    } else if (key === 'Escape') {
      selected = null;
    } else {
      handled = false;
    }

    if (handled) {
      event.preventDefault();
      paint();
    }
  }

  function init() {
    if (mounted || !ctx) return;
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
    canvas.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('blur', paint);
    if (restartBtn) restartBtn.addEventListener('click', restart);
    mounted = true;

    best = readBest();
    board = createBoard();
    updateHud();
    paint();
  }

  function start() {
    init();
    if (!ctx) return;

    active = true;
    animationToken += 1;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (statusTimer) {
      window.clearTimeout(statusTimer);
      statusTimer = 0;
    }
    if (statusEl) statusEl.textContent = '';

    board = createBoard();
    if (!hasMovesIn(board)) shuffleBoardInPlace(board);
    score = 0;
    combo = 0;
    selected = null;
    keyboardMode = false;
    cursor = { row: Math.floor(SIZE / 2), col: Math.floor(SIZE / 2) };
    phase = 'idle';
    swapState = null;
    matched = null;
    clearProgress = 0;
    falls = null;
    fallProgress = 0;
    pointerStart = null;

    updateHud();
    paint();
    focus();
  }

  function stop() {
    active = false;
    animationToken += 1;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (statusTimer) {
      window.clearTimeout(statusTimer);
      statusTimer = 0;
    }
    phase = 'idle';
    selected = null;
    keyboardMode = false;
    swapState = null;
    matched = null;
    falls = null;
    pointerStart = null;
    combo = 0;
    if (statusEl) statusEl.textContent = '';
    updateHud();
  }

  function restart() {
    if (!active) return;
    start();
  }

  return {
    init,
    start,
    stop,
    restart,
    focus,
    isActive: () => active,
  };
}
