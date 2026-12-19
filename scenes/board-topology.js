import { createRandom } from '../simulation.js';

function isConnected(neighbors) {
  const visited = new Uint8Array(neighbors.length);
  const pending = [0];
  visited[0] = 1;
  for (const index of pending) {
    for (const neighbor of neighbors[index]) {
      if (visited[neighbor]) continue;
      visited[neighbor] = 1;
      pending.push(neighbor);
    }
  }
  return pending.length === neighbors.length;
}

export function boardTopology(chips, gridConnections) {
  const random = createRandom(71438);
  const neighbors = chips.map(() => new Set());
  for (const [a, b] of gridConnections) {
    neighbors[a.index].add(b.index);
    neighbors[b.index].add(a.index);
  }
  const candidates = gridConnections.map((_, i) => i);
  for (let i = candidates.length - 1; i > 0; i--) {
    const swap = Math.floor(random() * (i + 1));
    [candidates[i], candidates[swap]] = [candidates[swap], candidates[i]];
  }
  const removed = new Set();
  for (const edge of candidates) {
    if (removed.size >= Math.round(gridConnections.length * .24)) break;
    const [a, b] = gridConnections[edge];
    const left = neighbors[a.index], right = neighbors[b.index];
    if (left.size <= 2 || right.size <= 2) continue;
    left.delete(b.index);
    right.delete(a.index);
    if (isConnected(neighbors)) removed.add(edge);
    else {
      left.add(b.index);
      right.add(a.index);
    }
  }

  const { col: lastCol, row: lastRow } = chips.at(-1);
  const exits = [];
  for (const chip of chips) {
    const outer = [chip.row === 0, chip.col === lastCol, chip.row === lastRow, chip.col === 0];
    for (const [side, atEdge] of outer.entries()) {
      if (atEdge && random() < .48) exits.push({ chip, side });
    }
  }
  return { connections: gridConnections.filter((_, i) => !removed.has(i)), exits };
}
