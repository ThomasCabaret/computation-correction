import { toomPalette as C } from '../toom-palette.js';
import { WIDTH, HEIGHT, box, label } from './intro-graphics.js';
import { TOOM_SIZE } from './toom-part-one.js';

const CELL = 94;
const PITCH = 104;
const SIDE = CELL + (TOOM_SIZE - 1) * PITCH;
const LEFT = (WIDTH - SIDE) / 2;
const TOP = (HEIGHT - SIDE) / 2;
const RED = '#ed5d59';
const FLASH = { wave: '#a5dcee', noise: RED, correction: C.green };

export function drawToomPartOne(ctx, frame) {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const { state, cue, vote, highlights, flashes } = frame;
  const effects = new Map(flashes.flatMap(flash => flash.cells.map(index => [index, flash])));
  const highlight = new Set(highlights);
  const applied = frame.phase === 'correction';

  for (const [index, bit] of state.entries()) {
    const x = LEFT + (index % TOOM_SIZE) * PITCH;
    const y = TOP + Math.floor(index / TOOM_SIZE) * PITCH;
    const flash = effects.get(index);
    const selected = index === cue?.target;
    const inVote = highlight.has(index);
    const majority = inVote && bit === vote;

    ctx.save();
    ctx.globalAlpha = cue && !inVote && !selected && !flash ? .76 : 1;
    box(ctx, x, y, CELL, CELL, 7, bit === -1 ? C.panel : bit ? C.one : C.zero, bit === -1 ? C.line : null, 2);
    if (majority) {
      ctx.globalAlpha = .26;
      box(ctx, x, y, CELL, CELL, 7, C.yellow);
      ctx.globalAlpha = 1;
    }
    if (flash) {
      const color = FLASH[flash.kind];
      ctx.globalAlpha = flash.intensity * (flash.kind === 'noise' ? .86 : .52);
      box(ctx, x, y, CELL, CELL, 7, color);
      ctx.globalAlpha = flash.intensity;
      box(ctx, x + 1.5, y + 1.5, CELL - 3, CELL - 3, 6, null, color, 3.2);
      ctx.globalAlpha = 1;
    }
    if (bit !== -1) {
      const contrast = flash?.kind === 'correction' && flash.intensity > .55 ? '#152b2f' :
        bit ? '#405569' : majority ? '#eff7fa' : '#c4dfef';
      label(ctx, String(bit), x + CELL / 2, y + CELL / 2 + 1, {
        size: 44, color: contrast, align: 'center', weight: 600,
      });
    }
    if (inVote) {
      ctx.globalAlpha = vote === null || majority ? 1 : .47;
      box(ctx, x - 2, y - 2, CELL + 4, CELL + 4, 8, null, C.yellow, majority ? 4.2 : 2.5);
    }
    if (selected) {
      ctx.globalAlpha = 1;
      box(ctx, x + 5, y + 5, CELL - 10, CELL - 10, 4, null, applied ? C.green : C.text, applied ? 3.8 : 2);
    }
    ctx.restore();
  }
}
