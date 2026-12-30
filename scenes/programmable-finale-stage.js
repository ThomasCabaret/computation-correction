import { LOGICAL_COLORS, MICRO_COLORS, ROW_TOP, TARGET_RULE, colorOf } from './programmable-automaton.js';
import { EMULATOR_LEVELS, EMULATOR_PALETTE, RECURSIVE_BLOCK, emulatorChild, recursiveShade } from './recursive-colonies.js';
import { AMBER, DIM, WIDTH, box, label, trace } from './intro-graphics.js';

const PANEL = '#172231', EDGE = '#2c4055', WIRE = '#849db4', FAULT = '#ff5364';
const BOARD_COLUMNS = 600, BOARD_ROWS = 35 * RECURSIVE_BLOCK, RASTER = 4;
const TERMINAL_GRAIN = .1;
const percent = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 2 });
const identity = state => state;

function layerImage(hierarchy, level, atlas) {
  const terminal = level === EMULATOR_LEVELS;
  const rows = Array.from({ length: BOARD_ROWS }, (_, y) => Uint8Array.from({ length: BOARD_COLUMNS }, (_, i) => {
    const x = i - BOARD_COLUMNS / 2;
    const state = hierarchy.stateAt(level, x, y);
    return terminal ? state : 2 * state + recursiveShade(x, y);
  }));
  return atlas(rows, terminal ? LOGICAL_COLORS : EMULATOR_PALETTE, identity, RASTER);
}

export function drawHierarchy(ctx, frame, cache, annotations, atlas) {
  const { level, rows, side, blend, opacity } = frame;
  const levels = cache.levels ??= [];
  function drawLevel(index, pitch, visibleRows, alpha) {
    if (visibleRows === 0) return;
    const image = levels[index] ??= layerImage(frame.hierarchy, index, atlas);
    ctx.globalAlpha = opacity * alpha;
    ctx.imageSmoothingEnabled = pitch < RASTER;
    ctx.drawImage(image, 0, 0, image.width, visibleRows * RASTER,
      (WIDTH - BOARD_COLUMNS * pitch) / 2, ROW_TOP, BOARD_COLUMNS * pitch, visibleRows * pitch);
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(92, ROW_TOP, WIDTH - 184, 840);
  ctx.clip();
  drawLevel(level, side, rows, 1);
  if (level === EMULATOR_LEVELS) {
    drawLevel(level - 1, side / RECURSIVE_BLOCK, rows * RECURSIVE_BLOCK, TERMINAL_GRAIN);
  } else if (blend > 0) {
    const coverage = level + 1 === EMULATOR_LEVELS ? 1 - TERMINAL_GRAIN : 1;
    drawLevel(level + 1, side * RECURSIVE_BLOCK, Math.floor(rows / RECURSIVE_BLOCK), blend * coverage);
  }
  ctx.restore();

  if (annotations) {
    ctx.save();
    ctx.globalAlpha = opacity;
    for (let i = 0; i < EMULATOR_LEVELS; i++) {
      box(ctx, 93 + i * 19, 84, 11, 11, 1, i < level ? AMBER : i === level ? DIM : EDGE);
    }
    const caption = level === EMULATOR_LEVELS ? `Règle ${TARGET_RULE}` : `Niveau ${level + 1}`;
    label(ctx, caption, 181, 90, { size: 25 });
    ctx.restore();
  }
}

export function drawReliability(ctx, frame, cache, annotations, atlas) {
  const { reliability, rows, opacity, correspondence } = frame;
  const { cells, width, height, directRate, macroRate, focusColumn } = reliability;
  const block = RECURSIVE_BLOCK, pitch = 88, top = 268;
  const size = width * pitch, bottom = top + height * pitch;
  const xDirect = 136, xMacro = WIDTH - xDirect - size;
  const tiles = cache.comparisonTiles ??= atlas(
    cells.flatMap(row => Array.from({ length: block }, (_, dy) => row.flatMap(cell => [...cell.tile[dy]]))),
    EMULATOR_PALETTE, identity);

  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.imageSmoothingEnabled = false;
  trace(ctx, [[960, 200], [960, 861]], EDGE, 1.5);
  if (annotations) {
    label(ctx, 'Microcellules', xDirect, 205, { size: 37 });
    label(ctx, 'Macrocellules', xMacro, 205, { size: 37 });
    label(ctx, 'Taux illustratifs', WIDTH / 2, 922, { size: 24, color: DIM, align: 'center' });
  }
  for (const x of [xDirect, xMacro]) box(ctx, x, top, size, height * pitch, 0, PANEL, EDGE);
  if (rows > 0) ctx.drawImage(tiles, 0, 0, tiles.width, rows * block, xMacro, top, size, rows * pitch);

  const tileEdge = '#101722';
  for (let y = 0; y < rows; y++) {
    for (const [x, cell] of cells[y].entries()) {
      const dy = top + y * pitch, dx = x * pitch;
      const color = EMULATOR_PALETTE[cell.color];
      box(ctx, xDirect + dx, dy, pitch, pitch, 0, color, tileEdge, 2);
      ctx.globalAlpha = opacity * .67;
      box(ctx, xMacro + dx, dy, pitch, pitch, 0, color);
      ctx.globalAlpha = opacity;
      box(ctx, xMacro + dx, dy, pitch, pitch, 0, null, tileEdge, 2);
    }
  }

  for (const [left, rate, color] of [[xDirect, directRate, FAULT], [xMacro, macroRate, AMBER]]) {
    const center = left + (focusColumn + .5) * pitch;
    if (correspondence > 0) {
      ctx.globalAlpha = opacity * correspondence;
      box(ctx, center - pitch / 2 + 1, bottom - pitch + 1, pitch - 2, pitch - 2, 0, null, '#ecf2f1', 3);
      if (annotations) arrow(ctx, center, bottom + 12, center, 801, color);
    }
    if (annotations) {
      ctx.globalAlpha = opacity;
      label(ctx, percent.format(rate), center, 847, { size: 44, color, align: 'center', mono: true });
    }
  }
  ctx.restore();
}

function arrow(ctx, fromX, fromY, toX, toY, color = WIRE) {
  trace(ctx, [[fromX, fromY], [toX, toY]], color, 2);
  const angle = Math.atan2(toY - fromY, toX - fromX);
  const point = offset => [toX - 10 * Math.cos(angle + offset), toY - 10 * Math.sin(angle + offset)];
  trace(ctx, [point(.55), [toX, toY], point(-.55)], color, 2);
}

function depths(ctx, depth, x, y, side, spacing, active) {
  for (let i = depth - 1; i >= 0; i--) {
    const offset = i * spacing;
    box(ctx, x + offset, y - offset, side, side, 1, PANEL, active ? EMULATOR_PALETTE[i * 2 + 1] : EDGE, 2);
  }
}

export function drawSummary(ctx, frame, cache, annotations, atlas, ruleExample) {
  const { depth, layersShown, load, opacity, result, codedRow, initial } = frame;
  ctx.save();
  ctx.globalAlpha = opacity;
  box(ctx, 176, 113, 1568, 235, 13, PANEL, EDGE, 1.6);
  for (const x of [843, 1400]) trace(ctx, [[x, 137], [x, 324]], EDGE, 1.5);
  if (annotations) {
    label(ctx, `Règle ${TARGET_RULE}`, 220, 162, { size: 29 });
    label(ctx, 'État initial', 886, 162, { size: 29 });
    label(ctx, 'Profondeur', 1443, 162, { size: 29 });
  }
  for (let code = 7; code >= 0; code--) {
    const i = 7 - code;
    ruleExample(ctx, 220 + (i % 4) * 148, 212 + Math.floor(i / 4) * 57, 19,
      [(code >> 2) & 1, (code >> 1) & 1, code & 1], (TARGET_RULE >> code) & 1, LOGICAL_COLORS, identity);
  }
  initial.forEach((state, x) => box(ctx, 886 + x * 9.4, 233, 8.4, 20, 0, LOGICAL_COLORS[state]));
  depths(ctx, depth, 1460, 228, 52, 11, true);
  if (annotations) label(ctx, `${depth} niveaux`, 1573, 246, { size: 24, color: DIM });

  for (const x of [503, 1122, 1572]) trace(ctx, [[x, 348], [x, 390], [960, 390]], EDGE, 1.7);
  trace(ctx, [[960, 390], [960, 418]], WIRE);
  box(ctx, 860, 418, 200, 46, 8, '#21364a', WIRE, 1);
  if (annotations) label(ctx, 'Encodage', 960, 441, { size: 24, align: 'center' });
  arrow(ctx, 960, 464, 960, 509);
  const pitch = 8, left = (WIDTH - codedRow.length * pitch) / 2;
  codedRow.forEach((state, x) => {
    const distance = Math.abs(x + .5 - codedRow.length / 2) / (codedRow.length / 2);
    const palette = load > distance ? MICRO_COLORS[colorOf(state)] : EDGE;
    box(ctx, left + x * pitch, 524, pitch - .8, 16, 0, palette);
  });
  arrow(ctx, 960, 559, 960, 632, load === 1 ? WIRE : EDGE);

  const dx = 220, first = 456, y = 737;
  for (let i = 0; i < depth; i++) {
    const x = first + i * dx, active = i < layersShown;
    depths(ctx, depth - i, x, y, 67, 8, active);
    if (active) {
      for (let v = 0; v < 8; v++) for (let u = 0; u < 8; u++) {
        box(ctx, x + 10 + u * 6, y + 10 + v * 6, 6, 6, 0, EMULATOR_PALETTE[2 * emulatorChild(0, u, v)]);
      }
    }
    arrow(ctx, x + 103, y + 34, x + dx - 27, y + 34, active ? WIRE : EDGE);
    if (annotations) label(ctx, `${i + 1}`, x + 34, y + 97, { size: 23, color: active ? DIM : EDGE, align: 'center' });
    box(ctx, x + 4, y + 123, 59, 5, 2, EDGE);
    if (active) box(ctx, x + 4, y + 123, 59 * .55 ** i, 5, 2, FAULT);
  }
  if (result > 0) {
    ctx.globalAlpha *= result;
    const image = cache.summary ??= atlas(frame.history.logical, LOGICAL_COLORS, identity);
    const rows = 17, columns = 35, side = 9;
    const x = 1360, top = 675;
    ctx.drawImage(image, Math.floor((image.width - columns) / 2), 0, columns, rows, x, top, columns * side, rows * side);
    if (annotations) {
      label(ctx, 'Règle 90', x + columns * side / 2, 855, { size: 28, align: 'center' });
      label(ctx, 'Risque d’erreur', 826, 908, { size: 24, color: DIM, align: 'center' });
    }
  }
  ctx.restore();
}
