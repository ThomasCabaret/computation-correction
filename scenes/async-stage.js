const WIDTH = 1920, HEIGHT = 1080, BACKGROUND = '#101722';
const COLORS = ['#335f78', '#efd19b'];
const OLD = ['#283746', '#655c4d'];
const PREVIOUS = ['#365064', '#a28f6d'];

/** Time flows down, one square per local logical step. No cell grows partially. */
export class AsyncStage {
  constructor(canvas, annotationCanvas) {
    this.canvas = canvas; this.annotationCanvas = annotationCanvas;
    this.previousVisibility = canvas.style.visibility; canvas.style.visibility = 'hidden';
    annotationCanvas.width = WIDTH; annotationCanvas.height = HEIGHT;
    this.ctx = annotationCanvas.getContext('2d');
  }

  render(frame) {
    const ctx = this.ctx, { columns, ages, view, event } = frame;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
    ctx.fillStyle = BACKGROUND; ctx.fillRect(0, 0, WIDTH, HEIGHT);
    const side = view.side, left = WIDTH / 2 - view.centerX * side;
    const top = 108 - view.top * side;
    const box = (col, row) => [left + col * side, top + row * side, side, side];
    ctx.save();
    ctx.beginPath(); ctx.rect(96, 80, 1728, 920); ctx.clip();
    for (let col = 0; col < columns.length; col++) {
      for (let row = 0; row < columns[col].length; row++) {
        const [x, y] = box(col, row);
        if (x + side < 96 || x > 1824 || y + side < 80 || y > 1000) continue;
        const age = ages[col] - row, bit = columns[col][row].bit;
        ctx.fillStyle = (age === 0 ? COLORS : age === 1 ? PREVIOUS : OLD)[bit];
        ctx.fillRect(x, y, side, side);
        ctx.strokeStyle = BACKGROUND; ctx.lineWidth = Math.max(0.65, side * 0.025);
        ctx.strokeRect(x, y, side, side);
      }
    }
    // The bright staircase joins the lower edges of the current cells. It is a
    // logical-time front, not the footprint of additional physical processors.
    ctx.strokeStyle = '#b7ead2'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let col = 0; col < columns.length; col++) {
      const x = left + col * side, y = top + (ages[col] + 1) * side;
      if (col === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      ctx.lineTo(x + side, y);
    }
    ctx.stroke();
    function outline(col, row, color, width = 3) {
      const [x, y] = box(col, row); ctx.strokeStyle = color; ctx.lineWidth = width;
      ctx.strokeRect(x + 3, y + 3, side - 6, side - 6);
    }
    if (event) {
      if (event.accepted) {
        for (const read of event.reads) {
          outline(read.col, read.row, '#e8cc6f');
          const [x, y] = box(read.col, read.row), [tx, ty] = box(event.index, event.row + 1);
          ctx.strokeStyle = '#e8cc6f'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(x + side / 2, y + side * 0.82);
          ctx.lineTo(tx + side / 2, ty + side * 0.18); ctx.stroke();
          // Retained previous-state reads remain coloured, despite the old row.
          if (read.previous) { ctx.fillStyle = '#e8cc6f'; ctx.beginPath(); ctx.arc(x + side * 0.82, y + side * 0.18, 4, 0, 2 * Math.PI); ctx.fill(); }
        }
        outline(event.index, event.row + 1, '#b7ead2', 4);
      } else {
        outline(event.index, event.row, '#e8cc6f', 4);
        for (const col of event.blockers) outline(col, ages[col], '#e8cc6f');
      }
    }
    ctx.restore();
    this.lastCounts = { width: WIDTH, height: HEIGHT, projection: '2d', textLabels: 0, states: 12, clockModulus: 3,
      front: [...ages], minAge: frame.minAge, maxAge: frame.maxAge,
      visibleCells: columns.reduce((total, column) => total + column.length, 0),
      event: event ? { accepted: event.accepted, index: event.index, previousReads: event.reads.filter(read => read.previous).length } : null };
  }
  inspect() { return this.lastCounts; }
  png() { return this.annotationCanvas.toDataURL('image/png'); }
  dispose() { this.canvas.style.visibility = this.previousVisibility; this.ctx.clearRect(0, 0, WIDTH, HEIGHT); }
}
