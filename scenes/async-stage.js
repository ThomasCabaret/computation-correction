import { ASYNC_RULE } from './asynchronous.js';
import { WIDTH, HEIGHT, DIM, INK, box, label, trace } from './intro-graphics.js';

const BACKGROUND = '#101722', PANEL = '#213247', TRACK = '#647b91';
const COLORS = ['#335f78', '#efd19b'];
const OLD = ['#273746', '#60584d'];
const PREVIOUS = ['#3b5f74', '#ba9f74'];
const CURRENT_LINE = '#b7ead2', MEMORY_LINE = '#84b2e3';
const FOCUS = '#f1cee0', READ = '#f4d382', WAIT = '#efa875';
const BOARD = { left: 158, top: 182, right: 1762, bottom: 963 };

function tip(ctx, x, y, angle, color, size, weight) {
  const end = delta => [x - size * Math.cos(angle + delta), y - size * Math.sin(angle + delta)];
  trace(ctx, [end(.55), [x, y], end(-.55)], color, weight);
}

function arrow(ctx, points, color = TRACK, weight = 2, size = 10) {
  trace(ctx, points, color, weight);
  const [x, y] = points.at(-1), [fromX, fromY] = points.at(-2);
  tip(ctx, x, y, Math.atan2(y - fromY, x - fromX), color, size, weight);
}

function clockDial(ctx, x, y, radius, active, annotations) {
  const step = 2 * Math.PI / 3, start = -Math.PI / 2;
  const point = angle => [x + radius * Math.cos(angle), y + radius * Math.sin(angle)];
  const weight = Math.max(1.7, radius * .024);
  for (let i = 0; i < 3; i++) {
    const a = start + i * step + .28, b = start + (i + 1) * step - .30;
    ctx.beginPath();
    ctx.arc(x, y, radius, a, b);
    ctx.strokeStyle = TRACK;
    ctx.lineWidth = weight;
    ctx.stroke();
    tip(ctx, ...point(b), b + Math.PI / 2, TRACK, radius * .12, weight);
  }
  for (let i = 0; i < 3; i++) {
    const [cx, cy] = point(start + i * step);
    ctx.beginPath();
    ctx.arc(cx, cy, radius * .22, 0, Math.PI * 2);
    ctx.fillStyle = i === active ? '#345b76' : PANEL;
    ctx.fill();
    ctx.strokeStyle = i === active ? MEMORY_LINE : TRACK;
    ctx.lineWidth = weight;
    ctx.stroke();
    if (annotations) label(ctx, i, cx, cy, { size: radius * .34, mono: true, align: 'center' });
  }
}

function square(ctx, x, y, side, color, stroke = BACKGROUND, weight = 1) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, side, side);
  if (!stroke) return;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = weight;
  ctx.strokeRect(x, y, side, side);
}

function drawSynchronous(ctx, frame, annotations) {
  ctx.save();
  ctx.globalAlpha = frame.opacity;
  const side = 18, x = 132, y = 177;
  for (let row = 0; row < frame.rows; row++) {
    frame.synchronous[row].forEach((bit, col) => square(ctx, x + col * side, y + row * side, side, COLORS[bit]));
  }
  trace(ctx, [[1332, 157], [1332, 894]], PANEL);
  const origin = 1432, output = origin + 185, symbol = 32, pitch = 38;
  const center = (origin + output + symbol) / 2;
  if (annotations) label(ctx, `Règle ${ASYNC_RULE}`, center, 184, { size: 31, align: 'center' });
  for (let code = 7; code >= 0; code--) {
    const top = 255 + (7 - code) * 70;
    for (let i = 0; i < 3; i++) {
      square(ctx, origin + i * pitch, top, symbol, COLORS[(code >> (2 - i)) & 1], i === 1 ? INK : null, 1.8);
    }
    arrow(ctx, [[origin + 122, top + 16], [origin + 163, top + 16]]);
    square(ctx, output, top, symbol, COLORS[(ASYNC_RULE >> code) & 1], null);
  }
  ctx.restore();
}

function drawTransformation(ctx, frame, annotations) {
  const { current, previous, clock, opacity, modifiedOpacity, previousOpacity, clockOpacity } = frame;
  const base = '#172332', border = '#3a5067';
  const left = 140, right = 948, top = 255, height = 554;
  const widthLeft = 552, widthRight = 832;
  const centerLeft = left + widthLeft / 2, centerRight = right + widthRight / 2;
  const size = 126, xState = 1153, yPrevious = 424, yCurrent = 562;
  const xClock = 1451, yClock = 413, clockWidth = 266;
  ctx.save();
  ctx.globalAlpha = opacity;
  box(ctx, left, top, widthLeft, height, 16, base, border, 2);
  trace(ctx, [[left + 36, 364], [left + widthLeft - 36, 364]], border);
  square(ctx, centerLeft - size / 2, 483, size, COLORS[current], CURRENT_LINE, 2.8);
  if (annotations) {
    label(ctx, 'Automate cellulaire classique', centerLeft, 313, { align: 'center', size: 34 });
    label(ctx, 'État courant', centerLeft, 648, { align: 'center', size: 28 });
  }

  const cardAlpha = opacity * modifiedOpacity;
  ctx.globalAlpha = cardAlpha;
  const arrowY = 548, into = right - 29;
  for (const y of [arrowY - 5, arrowY + 5]) trace(ctx, [[left + widthLeft + 29, y], [into - 7, y]], MEMORY_LINE, 3);
  trace(ctx, [[into - 22, arrowY - 16], [into, arrowY], [into - 22, arrowY + 16]], MEMORY_LINE, 3);
  box(ctx, right, top, widthRight, height, 16, base, border, 2);
  trace(ctx, [[right + 36, 364], [right + widthRight - 36, 364]], border);
  square(ctx, xState, yCurrent, size, COLORS[current], CURRENT_LINE, 2.8);
  if (annotations) {
    label(ctx, 'Transformation', (left + widthLeft + right) / 2, 504, { align: 'center', size: 22, color: DIM });
    label(ctx, 'Automate cellulaire modifié', centerRight, 313, { align: 'center', size: 34 });
    label(ctx, 'État courant', xState - 19, yCurrent + size / 2, { align: 'right', size: 23, color: CURRENT_LINE });
  }
  if (previousOpacity > 0) {
    ctx.globalAlpha = cardAlpha * previousOpacity;
    square(ctx, xState, yPrevious, size, PREVIOUS[previous], MEMORY_LINE, 2.6);
    if (annotations) label(ctx, 'État précédent', xState - 19, yPrevious + size / 2,
      { align: 'right', size: 23, color: MEMORY_LINE });
  }
  if (clockOpacity > 0) {
    ctx.globalAlpha = cardAlpha * clockOpacity;
    box(ctx, xClock, yClock, clockWidth, 312, 12, BACKGROUND, border, 1.8);
    clockDial(ctx, xClock + clockWidth / 2, 588, 77, clock, annotations);
    if (annotations) {
      label(ctx, 'Datation modulo 3', xClock + clockWidth / 2, 455, { align: 'center', size: 25 });
      const dateX = xState + size - 47, dateY = yCurrent + 13, dateSize = 34, leaderY = dateY + dateSize / 2;
      trace(ctx, [[dateX + dateSize, leaderY], [xClock, leaderY]], MEMORY_LINE, 2);
      box(ctx, dateX, dateY, dateSize, dateSize, 4, BACKGROUND, MEMORY_LINE, 1.6);
      label(ctx, clock, dateX + dateSize / 2, leaderY, { align: 'center', mono: true, size: 23 });
    }
  }
  ctx.restore();
}

function front(ctx, offsets, left, top, side, color) {
  const points = offsets.flatMap((row, col) => {
    const y = top + row * side;
    return [[left + col * side, y], [left + (col + 1) * side, y]];
  });
  trace(ctx, points, color, 2.3);
}

function outline(ctx, locate, col, row, color, width = 3) {
  const [x, y, side] = locate(col, row);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.strokeRect(x + 3, y + 3, side - 6, side - 6);
}

function phaseBadge(ctx, locate, col, row, color) {
  const [x, y, side] = locate(col, row);
  box(ctx, x + side - 30, y + 8, 22, 23, 3, BACKGROUND);
  label(ctx, row % 3, x + side - 19, y + 20, { align: 'center', mono: true, size: 15, color });
}

function drawFocus(ctx, frame, locate, annotations) {
  const { event, explain, opacity } = frame.focus;
  const { row, index, accepted, blockers, reads } = event;
  const applied = accepted && frame.time >= event.time;
  const [x, y, side] = locate(index, row);

  ctx.save();
  ctx.globalAlpha *= opacity;
  outline(ctx, locate, index, row, FOCUS, 4);
  if (annotations) phaseBadge(ctx, locate, index, row, FOCUS);
  if (explain && !accepted) {
    for (const col of blockers) {
      const neighborRow = frame.ages[col];
      outline(ctx, locate, col, neighborRow, WAIT);
      if (annotations) phaseBadge(ctx, locate, col, neighborRow, WAIT);
      const [nx, ny] = locate(col, neighborRow);
      const edgeX = nx < x ? x : x + side;
      trace(ctx, [[nx + side / 2, ny + side * .84], [edgeX, y + side * .36]], WAIT, 2.6);
      trace(ctx, [[edgeX, y + side * .23], [edgeX, y + side * .49]], WAIT, 4);
    }
  }
  if (explain && accepted) {
    for (const read of reads) {
      const color = read.previous ? MEMORY_LINE : READ;
      outline(ctx, locate, read.col, read.row, color, read.previous ? 4.5 : 3.2);
      if (annotations && read.col !== index) {
        phaseBadge(ctx, locate, read.col, read.row, color);
        if (read.previous) phaseBadge(ctx, locate, read.col, frame.ages[read.col], CURRENT_LINE);
      }
      if (applied || read.col !== index) {
        const [rx, ry] = locate(read.col, read.row);
        const start = [rx + side / 2, ry + side * .85];
        const target = applied ? [x + side / 2, y + side * 1.18] : [x + side / 2, y + side * .89];
        arrow(ctx, [start, target], color, 2.5);
      }
    }
    if (applied) {
      outline(ctx, locate, index, row + 1, CURRENT_LINE, 4.3);
      if (annotations) phaseBadge(ctx, locate, index, row + 1, CURRENT_LINE);
    }
  }
  ctx.restore();
}

function drawAsynchronous(ctx, frame, annotations) {
  const { view, ages, columns, opacity, focus } = frame;
  const side = view.side, left = WIDTH / 2 - view.centerX * side, top = BOARD.top - view.top * side;
  const locate = (col, row) => [left + col * side, top + row * side, side];
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.save();
  ctx.beginPath(); ctx.rect(BOARD.left, BOARD.top, BOARD.right - BOARD.left, BOARD.bottom - BOARD.top); ctx.clip();
  for (let col = 0; col < columns.length; col++) {
    columns[col].forEach(({ bit }, row) => {
      const [x, y] = locate(col, row);
      if (x + side < BOARD.left || x > BOARD.right || y + side < BOARD.top || y > BOARD.bottom) return;
      const age = ages[col] - row;
      square(ctx, x, y, side, (age === 0 ? COLORS : age === 1 ? PREVIOUS : OLD)[bit],
        BACKGROUND, Math.max(.7, side * .022));
    });
  }
  front(ctx, ages.map(age => Math.max(0, age - 1)), left, top, side, MEMORY_LINE);
  front(ctx, ages.map(age => age + 1), left, top, side, CURRENT_LINE);
  if (frame.wake) {
    const { event, opacity: wakeOpacity } = frame.wake;
    ctx.save();
    ctx.globalAlpha *= wakeOpacity;
    outline(ctx, locate, event.index, event.row + Number(event.accepted), event.accepted ? CURRENT_LINE : WAIT, 2.6);
    ctx.restore();
  }
  if (focus) drawFocus(ctx, frame, locate, annotations);
  ctx.restore();

  clockDial(ctx, 118, 99, 40, focus ? ages[focus.event.index] % 3 : null, annotations);
  if (annotations) {
    const start = Math.max(0, Math.ceil(view.top - .5));
    for (let row = start; row <= frame.maxAge; row++) {
      const y = top + (row + .5) * side;
      if (y > BOARD.bottom - 8) break;
      label(ctx, row % 3, 123, y, { align: 'center', mono: true, color: DIM, size: Math.min(24, side * .7) });
    }
    for (const [x, text, color] of [[1135, 'Limite de la mémoire', MEMORY_LINE], [1486, 'Front courant', CURRENT_LINE]]) {
      trace(ctx, [[x, 102], [x + 29, 102]], color, 3);
      label(ctx, text, x + 45, 102, { size: 24, color: DIM });
    }
    if (focus?.explain) {
      const { event, opacity: focusOpacity } = focus;
      const caption = !event.accepted ? 'Voisin en retard · la cellule attend'
        : frame.time < event.time ? 'Voisin en avance · lire son état précédent' : 'La cellule avance d’un pas';
      ctx.globalAlpha *= focusOpacity;
      label(ctx, caption, WIDTH / 2, 1007, { size: 29, align: 'center' });
    }
  }
  ctx.restore();
}

export class AsyncStage {
  constructor(canvas, annotationCanvas) {
    this.canvas = canvas; this.annotationCanvas = annotationCanvas;
    this.previousVisibility = canvas.style.visibility; canvas.style.visibility = 'hidden';
    annotationCanvas.width = WIDTH; annotationCanvas.height = HEIGHT;
    this.ctx = annotationCanvas.getContext('2d');
  }

  render(frame, annotations = true) {
    const ctx = this.ctx;
    ctx.fillStyle = BACKGROUND; ctx.fillRect(0, 0, WIDTH, HEIGHT);
    if (frame.phase === 'synchronous') drawSynchronous(ctx, frame, annotations);
    else if (frame.phase === 'transformation') drawTransformation(ctx, frame, annotations);
    else drawAsynchronous(ctx, frame, annotations);
    this.details = { width: WIDTH, height: HEIGHT, projection: '2d', states: 12, clockModulus: 3,
      phase: frame.phase, clock: frame.clock ?? null, rows: frame.rows ?? null,
      front: frame.ages ?? [], minAge: frame.minAge, maxAge: frame.maxAge,
      visibleCells: frame.columns?.reduce((total, column) => total + column.length, 0) ?? 0,
      event: frame.event ? { accepted: frame.event.accepted, index: frame.event.index,
        previousReads: frame.event.reads.filter(read => read.previous).length } : null };
  }

  inspect() { return this.details; }
  png() { return this.annotationCanvas.toDataURL('image/png'); }
  dispose() {
    this.canvas.style.visibility = this.previousVisibility;
    this.ctx.clearRect(0, 0, WIDTH, HEIGHT);
  }
}
