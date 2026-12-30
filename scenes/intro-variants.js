import { program, turingRules } from './intro-scenes.js';
import { WIDTH, HEIGHT, box, label, lamp, pulse, route, trace } from './intro-graphics.js';

const RETRO = {
  ground: '#102824', shadow: '#081b18', blank: '#25473e',
  teal: '#2baf90', mint: '#a1d4b1', gold: '#f1a512', orange: '#dd4111', wine: '#8c0027',
};
const STATE_COLORS = { A: RETRO.teal, B: RETRO.gold, C: RETRO.orange, D: RETRO.wine, H: RETRO.mint };
const KEY_FINISHES = {
  [RETRO.blank]: ['#52786b', '#173129'],
  [RETRO.gold]: ['#ffd082', '#a76412'],
  [RETRO.teal]: ['#78d8ba', '#176b59'],
  [RETRO.orange]: ['#ff9361', '#902e17'],
  [RETRO.wine]: ['#bc536e', '#510b20'],
  [RETRO.mint]: ['#d3eed7', '#547c69'],
  '#19362d': ['#395b4d', '#122822'],
};

function keycap(ctx, x, y, size, face, flash = 0) {
  const left = x - size / 2, top = y - size / 2;
  const radius = size * .2, crown = size * .105;
  const [light, dark] = KEY_FINISHES[face];
  const skirt = ctx.createLinearGradient(left, top, left + size * .2, top + size);
  skirt.addColorStop(0, light);
  skirt.addColorStop(.57, face);
  skirt.addColorStop(1, dark);
  box(ctx, left + size * .035, top + size * .10, size, size, radius, RETRO.shadow);
  box(ctx, left, top + size * .038, size, size, radius, skirt, dark, Math.max(.55, size * .017));
  const finish = ctx.createLinearGradient(left + size * .17, top, left + size * .45, top + size);
  finish.addColorStop(0, light);
  finish.addColorStop(.51, face);
  finish.addColorStop(.76, face);
  finish.addColorStop(1, dark);
  box(ctx, left + crown, top + crown * .59, size - 2 * crown, size - 2 * crown,
    radius * .7, finish, '#fff3c42a', Math.max(.52, size * .011));
  if (flash > 0) {
    ctx.save();
    ctx.globalAlpha *= flash * .73;
    box(ctx, left + crown, top + crown * .59, size - 2 * crown, size - 2 * crown,
      radius * .7, face === RETRO.gold ? '#ffdb72' : RETRO.mint);
    ctx.restore();
  }
}

function stateMark(ctx, state, x, y, size) {
  keycap(ctx, x, y, size, STATE_COLORS[state]);
  if (state === 'H') {
    box(ctx, x - size * .16, y - size * .16, size * .32, size * .32, size * .045, RETRO.ground);
    return;
  }
  const marks = 'ABCD'.indexOf(state) + 1;
  for (let i = 0; i < marks; i++) {
    const markX = x + (i % 2 - .5) * size * .3;
    const markY = y + (Math.floor(i / 2) - .5) * size * .3;
    const width = size * .17;
    box(ctx, markX - width / 2, markY - width / 2, width, width, size * .028, state === 'D' ? RETRO.mint : RETRO.ground);
  }
}

function tapeCell(ctx, x, y, size, bit, flash = 0) {
  keycap(ctx, x, y, size, bit ? RETRO.gold : RETRO.blank, flash);
  if (bit) lamp(ctx, x, y, RETRO.ground, size * .125);
}

function ruleTape(ctx, x, y, bit, state, offset) {
  const size = 30, pitch = 38;
  for (const neighbor of [-1, 1]) {
    keycap(ctx, x + neighbor * pitch, y, size, '#19362d');
  }
  tapeCell(ctx, x, y, size, bit);
  const head = x + offset * pitch;
  box(ctx, head - 18, y - 18, 36, 37, 8, null, STATE_COLORS[state], 2.5);
  stateMark(ctx, state, head, y - 29, 15);
}

export function retroTuring(ctx, frame) {
  ctx.fillStyle = RETRO.ground;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const { center, pitch } = frame.camera;
  const screenX = position => WIDTH / 2 + (position - center) * pitch;
  const y = 357, extent = 798;
  const size = pitch - 9;
  ctx.save();
  ctx.beginPath();
  ctx.rect(WIDTH / 2 - extent, 187, 2 * extent, 300);
  ctx.clip();
  box(ctx, 137, y - size / 2 - 9, 1658, size + 27, 0, RETRO.shadow);
  box(ctx, 137, y - size / 2 - 9, 1658, size + 18, 0, '#1b3c33');
  for (let i = Math.floor(center - extent / pitch); i <= Math.ceil(center + extent / pitch); i++) {
    const written = frame.write?.position === i;
    const bit = written ? frame.write.rule.write : frame.tape.get(i) ?? 0;
    tapeCell(ctx, screenX(i), y, size, bit, written ? frame.flash : 0);
  }
  ctx.restore();

  const head = screenX(frame.position);
  const edge = size / 2 + 5;
  const color = STATE_COLORS[frame.state];
  for (const xDirection of [-1, 1]) for (const yDirection of [-1, 1]) {
    const x = head + xDirection * edge, cornerY = y + yDirection * edge;
    const points = [[x - xDirection * 23, cornerY], [x, cornerY], [x, cornerY - yDirection * 23]];
    trace(ctx, points.map(([px, py]) => [px + 4, py + 7]), RETRO.shadow, 10);
    trace(ctx, points, RETRO.mint, 6);
  }
  box(ctx, head - 2, y - edge - 25, 4, 25, 0, color);
  stateMark(ctx, frame.state, head, y - edge - 47, 42);

  box(ctx, 162, 550, 1596, 2, 0, '#54796b');
  for (const [i, rule] of turingRules.entries()) {
    const x = 162 + Math.floor(i / 2) * 405;
    const y = 613 + (i % 2) * 149;
    const active = frame.ruleIndex === i;
    box(ctx, x + 5, y + 8, 381, 126, 0, RETRO.shadow);
    box(ctx, x, y, 381, 126, 0, active ? '#345c4d' : '#1a3830', active ? RETRO.mint : '#3a5e52', active ? 2 : 1);
    box(ctx, x, y, 4, 126, 0, STATE_COLORS[rule.state]);
    ruleTape(ctx, x + 81, y + 73, rule.read, rule.state, 0);
    ruleTape(ctx, x + 300, y + 73, rule.write, rule.next, rule.direction);
    const arrow = active ? RETRO.mint : '#769785';
    trace(ctx, [[x + 169, y + 73], [x + 210, y + 73]], arrow, 3);
    trace(ctx, [[x + 204, y + 67], [x + 211, y + 73], [x + 204, y + 79]], arrow, 3);
  }
}

const TECH = {
  background: '#21272a', face: '#2a343a', raised: '#303c43', edge: '#55666e',
  shadow: '#151b1f', cyan: '#31a4d0', ink: '#e1eaec', dim: '#a4b7c0', lit: '#c4f1ff',
};
const OPCODES = { CHARGE: 'LOAD', AJOUTE: 'ADD', STOCKE: 'STORE', SAUTE: 'JMP' };
const word = value => value === null ? '––' : String(value).padStart(2, '0');
const memoryY = index => 350 + index * 64 + (index >= program.length ? 18 : 0);
const terminal = (ctx, value, x, y, options = {}) => label(ctx, value, x, y, {
  mono: true, color: TECH.ink, size: 23, ...options,
});

function technicalBox(ctx, x, y, width, height, face, edge = TECH.edge) {
  const housing = height > 240;
  ctx.save();
  ctx.shadowColor = '#080d12b8';
  ctx.shadowOffsetX = housing ? 22 : 11;
  ctx.shadowOffsetY = housing ? 25 : 15;
  ctx.shadowBlur = housing ? 23 : 12;
  box(ctx, x, y, width, height, 1, face);
  ctx.restore();
  box(ctx, x, y, width, height, 1, null, edge, 1.4);
  box(ctx, x + 1, y + 1, width - 2, 2, 0, '#d4ecfa10');
}

function reg(ctx, x, y, width, key, value, active) {
  technicalBox(ctx, x, y, width, 92, active ? '#29434e' : '#253137', active ? TECH.cyan : TECH.edge);
  terminal(ctx, key, x + 15, y + 22, { size: 18, color: TECH.dim });
  terminal(ctx, value, x + 15, y + 60, { size: 29, color: active ? TECH.lit : TECH.ink });
}

export function technicalArchitecture(ctx, frame) {
  const { event, progress } = frame;
  ctx.fillStyle = TECH.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  technicalBox(ctx, 133, 186, 504, 701, TECH.face);
  technicalBox(ctx, 1019, 186, 768, 701, TECH.face);
  technicalBox(ctx, 738, 256, 169, 557, '#243944', '#4d8da5');
  terminal(ctx, 'MEMORY', 169, 232, { size: 30 });
  terminal(ctx, 'CPU', 1055, 232, { size: 30 });
  terminal(ctx, 'BUS', 822, 224, { align: 'center', color: TECH.lit });
  terminal(ctx, 'ADDRESS', 171, 288, { size: 17, color: TECH.dim });
  terminal(ctx, 'WORD', 316, 288, { size: 17, color: TECH.dim });

  for (const x of [776, 823, 870]) {
    trace(ctx, [[x, 280], [x, 789]], '#467b8d', 2);
    for (const y of [280, 789]) box(ctx, x - 3, y - 3, 6, 6, 0, TECH.cyan);
  }
  const cells = [...program.map(({ op, address }, index) => [index, `${OPCODES[op]} ${word(address)}`]),
    ...Object.entries(event.data).map(([address, value]) => [Number(address), word(value)])];
  for (const [index, [address, value]] of cells.entries()) {
    const y = memoryY(index), active = address === event.address;
    box(ctx, 164, y - 26, 437, 52, 1, active ? '#335261' : '#253137', active ? TECH.cyan : TECH.edge);
    box(ctx, 287, y - 25, 1, 50, 0, TECH.edge);
    terminal(ctx, word(address), 181, y, { color: active ? TECH.lit : TECH.dim });
    terminal(ctx, value, 316, y, { size: 25 });
    trace(ctx, [[601, y], [776, y]], active ? TECH.cyan : '#476775', 2);
    for (const x of [603, 739, 776]) box(ctx, x - 3, y - 3, 6, 6, 0, active ? TECH.lit : '#5793a7');
  }

  const [opcode, argument] = event.instruction.split(' ');
  const command = opcode ? `${OPCODES[opcode]} ${argument}` : '––';
  const control = event.unit === 'control', registers = event.unit === 'registers', calcul = event.unit === 'alu';
  reg(ctx, 1092, 292, 153, 'PC', word(event.pc), control);
  reg(ctx, 1363, 292, 344, 'IR', command, control);
  reg(ctx, 1092, 488, 241, 'ACC', word(event.acc), registers || calcul);
  reg(ctx, 1398, 488, 309, 'OPERAND', word(event.operand), registers || calcul);
  technicalBox(ctx, 1092, 706, 615, 125, calcul ? '#29434e' : TECH.raised, calcul ? TECH.cyan : TECH.edge);
  terminal(ctx, 'ALU', 1110, 740, { color: TECH.dim });
  const equation = calcul ? `${word(event.acc)} + ${word(event.operand)}${event.route === 'result' ? ` = ${word(event.result)}` : ''}` : '+';
  terminal(ctx, equation, 1399, 782, { size: 32, align: 'center', color: calcul ? TECH.lit : TECH.dim });

  const internal = {
    decode: [[1245, 338], [1363, 338]],
    calculate: [[1555, 580], [1555, 647], [1465, 647], [1465, 706]],
    result: [[1213, 706], [1213, 580]],
    jump: [[1555, 384], [1555, 438], [1169, 438], [1169, 384]],
  };
  const busEnds = {
    address: [1092, 338, 776],
    fetch: [1434, 384, 823],
    read: [1398, 534, 870],
    store: [1092, 534, 823],
  };
  const fetchConnector = [[907, 411], [1434, 411], [1434, 384]];
  const readConnector = [[907, 631], [1364, 631], [1364, 534], [1398, 534]];
  const connectors = [
    [[776, 338], [1092, 338]], [[823, 411], ...fetchConnector],
    [[870, 631], ...readConnector], [[823, 534], [1092, 534]],
    ...Object.values(internal),
  ];
  for (const points of connectors) {
    trace(ctx, points, TECH.shadow, 6);
    trace(ctx, points, '#608593', 2);
    for (const [x, y] of [points[0], points.at(-1)]) box(ctx, x - 3, y - 3, 6, 6, 0, '#73adc1');
  }
  let path = internal[event.route];
  if (busEnds[event.route]) {
    const [x, y, lane] = busEnds[event.route];
    const row = memoryY(cells.findIndex(([address]) => address === event.address));
    if (event.route === 'fetch') path = [[601, row], [lane, row], [lane, 411], ...fetchConnector];
    else if (event.route === 'read') path = [[601, row], [lane, row], [lane, 631], ...readConnector];
    else path = [[x, y], [lane, y], [lane, row], [601, row]];
  }
  if (path) {
    trace(ctx, path, '#51bbeaa1', 4);
    pulse(ctx, route(path), progress * 1.15, { color: '#b7ebff', radius: 5.3, spacing: .09 });
  }
}
