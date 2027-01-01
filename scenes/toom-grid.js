import { toomPalette as C } from '../toom-palette.js';
import { WIDTH, HEIGHT, box, label } from './intro-graphics.js';

const RED = '#ed5d59';
const ORANGE = '#f2a55c';
const FLASH = { wave: '#a5dcee', noise: RED, correction: C.green, spread: ORANGE };

export function toomGridGeometry(size, { x, y, pitch }) {
  const cell = pitch * (94 / 104);
  const span = pitch * (size - 1) + cell;
  return { cell, left: x - span / 2, top: y - span / 2 };
}

export function drawToomGrid(ctx, frame) {
  const parentAlpha = ctx.globalAlpha;
  const { state, cue, vote, highlights, flashes, size = Math.sqrt(state.length),
    camera = { x: WIDTH / 2, y: HEIGHT / 2, pitch: 104 } } = frame;
  const pitch = camera.pitch;
  const { cell, left, top } = toomGridGeometry(size, camera);
  const scale = pitch / 104;
  const crop = camera.crop ?? HEIGHT;
  const extent = camera.extent ?? size;
  const effects = new Map(flashes.flatMap(flash => flash.cells.map(index => [index, flash])));
  const highlight = new Set(highlights);
  const applied = frame.phase === 'correction';

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, WIDTH, crop);
  ctx.clip();
  for (let row = Math.max(0, Math.floor((-top - cell) / pitch)); row < size && top + row * pitch < crop; row++) {
    for (let col = Math.max(0, Math.floor((-left - cell) / pitch)); col < size && left + col * pitch < WIDTH; col++) {
      const distance = Math.max(Math.abs(row + .5 - size / 2), Math.abs(col + .5 - size / 2));
      const reveal = Math.max(0, Math.min(1, extent + .5 - distance));
      const border = row === 0 || col === 0 || row === size - 1 || col === size - 1;
      const visibility = parentAlpha * reveal * (border ? camera.outerAlpha ?? 1 : 1);
      if (!visibility) continue;

      const index = row * size + col;
      const bit = state[index];
      const x = left + col * pitch, y = top + row * pitch;
      const flash = effects.get(index);
      const selected = index === cue?.target;
      const inVote = highlight.has(index);
      const majority = inVote && bit === vote;
      const tint = majority && cue?.emphasis !== 'outline';
      const dim = cue?.emphasis === 'isolated' && !inVote && !selected && !flash ? .76 : 1;

      ctx.save();
      ctx.globalAlpha = visibility * dim;
      box(ctx, x, y, cell, cell, 7 * scale, bit === -1 ? C.panel : bit ? C.one : C.zero, bit === -1 ? C.line : null, 2);
      if (tint) {
        ctx.globalAlpha = visibility * .26;
        box(ctx, x, y, cell, cell, 7 * scale, C.yellow);
        ctx.globalAlpha = visibility;
      }
      if (flash) {
        const color = FLASH[flash.kind];
        const noiseFill = frame.monitor?.placement === 'bottom' ? .46 : .86;
        const fill = flash.kind === 'noise' ? noiseFill : flash.kind === 'spread' ? .73 : .52;
        ctx.globalAlpha = visibility * flash.intensity * fill;
        box(ctx, x, y, cell, cell, 7 * scale, color);
        ctx.globalAlpha = visibility * flash.intensity;
        box(ctx, x + 1.5, y + 1.5, cell - 3, cell - 3, 6 * scale, null, color, 3.2 * scale);
        ctx.globalAlpha = visibility;
      }
      if (bit !== -1) {
        const contrast = flash?.kind === 'correction' && flash.intensity > .55 ? '#152b2f' :
          flash?.kind === 'spread' ? '#3d291b' : bit ? '#405569' : tint ? '#eff7fa' : '#c4dfef';
        label(ctx, String(bit), x + cell / 2, y + cell / 2 + 1, {
          size: 44 * scale, color: contrast, align: 'center', weight: 600,
        });
      }
      if (inVote) {
        ctx.globalAlpha = visibility * (vote === null || majority ? 1 : .47);
        box(ctx, x - 2, y - 2, cell + 4, cell + 4, 8 * scale, null, C.yellow, (majority ? 4.2 : 2.5) * scale);
      }
      if (selected) {
        ctx.globalAlpha = visibility;
        const color = applied ? (bit ? ORANGE : C.green) : C.text;
        box(ctx, x + 5, y + 5, cell - 10, cell - 10, 4 * scale, null, color, (applied ? 3.8 : 2) * scale);
      }
      ctx.restore();
    }
  }
  ctx.restore();
}
