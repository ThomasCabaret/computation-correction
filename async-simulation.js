/** Marching soldiers: a local synchronous-to-asynchronous compiler, radius 1.
 * The only stored fields are (current, previous, phase mod 3): 12 binary states.
 * Absolute ages and the drawn space-time history do not participate in updates.
 * Start with equal phases. Under fair activation, each logical history advances.
 */
export class AsyncAutomaton {
  constructor({ initial, rule = 54 }) {
    if (!initial || initial.length < 3 || !Array.from(initial).every(bit => bit === 0 || bit === 1)) throw new RangeError('Une ligne binaire d’au moins trois cellules est requise.');
    if (!Number.isInteger(rule) || rule < 0 || rule > 255) throw new RangeError('Règle élémentaire invalide.');
    this.rule = rule;
    this.cells = Array.from(initial, current => ({ current, previous: 0, phase: 0 }));
  }

  activate(index) {
    const n = this.cells.length;
    if (!Number.isInteger(index) || index < 0 || index >= n) throw new RangeError('Cellule invalide.');
    const center = this.cells[index];
    const neighbors = [(index + n - 1) % n, index, (index + 1) % n];
    const blockers = neighbors.filter(col => (this.cells[col].phase - center.phase + 3) % 3 === 2);
    if (blockers.length) return { accepted: false, index, blockers, reads: [] };
    const reads = neighbors.map(col => {
      const neighbor = this.cells[col], previous = neighbor.phase !== center.phase;
      return { col, previous, bit: previous ? neighbor.previous : neighbor.current };
    });
    const code = reads[0].bit * 4 + reads[1].bit * 2 + reads[2].bit;
    const bit = (this.rule >> code) & 1;
    this.cells[index] = { current: bit, previous: center.current, phase: (center.phase + 1) % 3 };
    return { accepted: true, index, reads, bit, blockers: [] };
  }
}
