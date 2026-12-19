import { WIDTH, HEIGHT, box, label, trace } from './intro-graphics.js';

const SCREEN = '#122825', PHOSPHOR = '#a4e7b6', CARRY = '#d7ae5d', FAINT = '#618b79';
const PITCH = 39, ROW = 27;

function text(ctx, value, x, y, color, size = 21) {
  label(ctx, String(value), x, y, { color, size, mono: true, align: 'center' });
}

function addition(ctx, history, block, left) {
  const cells = history.at(-1)[block];
  const bitX = index => left + index * PITCH + Math.floor((index + 3) / 4) * 7;
  for (const [key, y, color] of [['a', 214, FAINT], ['b', 258, FAINT], ['sum', 318, PHOSPHOR]]) {
    text(ctx, key === 'sum' ? 'Σ' : key.toUpperCase(), left - 40, y, color, 24);
    for (const [i, cell] of cells.entries()) {
      if (key === 'sum') box(ctx, bitX(i) - 16, y - 17, 32, 34, 0,
        cell.sum === null ? '#182f2b' : '#294f3b', '#39634e');
      text(ctx, cell[key] ?? '·', bitX(i), y, cell[key] === null ? FAINT : color, 24);
    }
  }

  const top = 402;
  for (let row = 0; row <= cells.length; row++) {
    const snapshot = history[row]?.[block];
    const y = top + row * ROW;
    const active = row === history.length - 1;
    text(ctx, String(row).padStart(2, '0'), left - 42, y, active ? PHOSPHOR : '#527361', 17);
    for (let i = 0; i < cells.length; i++) {
      const x = bitX(i), cell = snapshot?.[i];
      const newlySet = row > 0 && i === cells.length - row && cell?.sum != null;
      const value = cell?.sum ?? null;
      box(ctx, x - 16, y - 10, 32, 20, 0,
        value === 1 ? '#77b68e' : value === 0 ? '#2f5e49' : snapshot ? '#203e34' : '#172f28');
      if (newlySet) {
        if (cell.carry) box(ctx, x - 16, y - 10, 4, 20, 0, CARRY);
        if (active) box(ctx, x - 17, y - 11, 34, 22, 0, null, PHOSPHOR, 1.5);
      }
    }
  }
  for (let row = 1; row < history.length - 1; row++) {
    const i = cells.length - row;
    if (!history[row][block][i].carry) continue;
    trace(ctx, [[bitX(i) - 15, top + row * ROW + 8], [bitX(i - 1) + 10, top + (row + 1) * ROW - 9]],
      row === history.length - 2 ? CARRY : '#9a824ba8', 1.8);
  }
}

export function terminalAddition(ctx, frame) {
  ctx.fillStyle = '#182320';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  box(ctx, 110, 108, 1700, 884, 18, '#091511');
  box(ctx, 110, 92, 1700, 884, 18, '#243831', '#50695c', 2);
  box(ctx, 138, 119, 1644, 830, 9, SCREEN, '#547464', 1.5);
  box(ctx, 146, 127, 1628, 814, 8, null, '#0f1f1b', 2);
  trace(ctx, [[960, 174], [960, 892]], '#355a49', 1);
  addition(ctx, frame.history, 0, 221);
  addition(ctx, frame.history, 1, 1034);
  for (const x of [221, 1034]) trace(ctx, [[x - 55, 367], [x + 683, 367]], '#3f6e58', 1);
  ctx.fillStyle = '#0818112b';
  for (let y = 131; y < 938; y += 4) ctx.fillRect(147, y, 1626, 1);
}
