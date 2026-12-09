import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { VolumeSimulation } from './volume-simulation.js';

const $ = id => document.getElementById(id);
// Every physical cell is a full cube. Center spacing equals cube side on all axes.
const K = 48, L = 8, VOXEL = 0.68, DX = VOXEL, DS = VOXEL;
const colors = { zero: '#315f7c', one: '#e1eaf0', error: '#f0ad79', green: '#8fe0b0', bg: '#121b28' };
let simulation = new VolumeSimulation();
let selected = 24, mode = 'context', probability = 0.003, speed = 2, playing = true, compute = true;
let accumulator = 0, lastStamp, brushDown = false;
const view = $('volume-view');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('volume'), antialias: true });
} catch (error) {
  $('webgl-error').hidden = false;
  throw error;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setClearColor(colors.bg);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 250);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = 0.09;
controls.minDistance = 5; controls.maxDistance = 95;
function recenter() {
  camera.position.set(22, 13, 26);
  controls.target.set(0, 0, 0); controls.update();
}
recenter();

scene.add(new THREE.AmbientLight('#e1eaf0', 2));
const light = new THREE.DirectionalLight('#ffffff', 2.2);
light.position.set(12, 18, 15); scene.add(light);

const voxelGeometry = new THREE.BoxGeometry(VOXEL, VOXEL, VOXEL);
const contextVoxels = new THREE.InstancedMesh(voxelGeometry,
  new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.035, depthWrite: false }), K * L * L);
const selectedVoxels = new THREE.InstancedMesh(voxelGeometry, new THREE.MeshLambertMaterial(), L * L);
const defects = new THREE.InstancedMesh(voxelGeometry, new THREE.MeshLambertMaterial({ color: colors.error }), K * L * L);
for (const mesh of [contextVoxels, selectedVoxels, defects]) {
  mesh.count = 0; mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(mesh);
}
const bitColors = [new THREE.Color(colors.zero), new THREE.Color(colors.one)];
const cells = Array.from({ length: K * L * L }, (_, index) => {
  const plane = Math.floor(index / (L * L)), local = index % (L * L);
  return { index, plane, x: (plane - (K - 1) / 2) * DX,
    y: ((L - 1) / 2 - Math.floor(local / L)) * DS, z: (local % L - (L - 1) / 2) * DS, depth: 0 };
});
const dummy = new THREE.Object3D();
let contextCells = [], contextOrderDirty = true;
const previousCameraPosition = new THREE.Vector3(Infinity, Infinity, Infinity);
const previousCameraQuaternion = new THREE.Quaternion();
const viewDirection = new THREE.Vector3();
function setVoxel(mesh, instance, cell, color) {
  dummy.position.set(cell.x, cell.y, cell.z); dummy.updateMatrix();
  mesh.setMatrixAt(instance, dummy.matrix);
  if (color) mesh.setColorAt(instance, color);
}

// Transparent instances are explicitly sorted after camera moves. Three.js only
// sorts entire meshes by default, which would otherwise scramble touching cubes.
function sortContextVoxels() {
  if (!contextOrderDirty && camera.position.equals(previousCameraPosition) && camera.quaternion.equals(previousCameraQuaternion)) return;
  camera.getWorldDirection(viewDirection);
  for (const cell of contextCells) cell.depth = cell.x * viewDirection.x + cell.y * viewDirection.y + cell.z * viewDirection.z;
  contextCells.sort((a, b) => b.depth - a.depth || a.index - b.index);
  for (let i = 0; i < contextCells.length; i++) {
    const cell = contextCells[i]; setVoxel(contextVoxels, i, cell, bitColors[simulation.state[cell.index]]);
  }
  contextVoxels.instanceMatrix.needsUpdate = true;
  if (contextVoxels.instanceColor) contextVoxels.instanceColor.needsUpdate = true;
  previousCameraPosition.copy(camera.position); previousCameraQuaternion.copy(camera.quaternion);
  contextOrderDirty = false;
}

const box = new THREE.BoxGeometry(K * DX, L * DS, L * DS);
const cage = new THREE.LineSegments(new THREE.EdgesGeometry(box), new THREE.LineBasicMaterial({ color: '#67829c', transparent: true, opacity: 0.32 }));
scene.add(cage);
const selection = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(DX + 0.008, L * DS + 0.008, L * DS + 0.008)), new THREE.LineBasicMaterial({ color: colors.green, transparent: true, opacity: 0.95 }));
scene.add(selection);

// Edges separate adjacent cells visually without shrinking the cubes or making gaps.
const edgeTemplate = new THREE.EdgesGeometry(voxelGeometry).getAttribute('position');
function createVoxelEdges(capacity, color, opacity) {
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(new Float32Array(capacity * edgeTemplate.count * 3), 3);
  positions.setUsage(THREE.DynamicDrawUsage); geometry.setAttribute('position', positions); geometry.setDrawRange(0, 0);
  const mesh = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
  mesh.frustumCulled = false; scene.add(mesh);
  return { mesh, positions };
}
const selectedEdges = createVoxelEdges(L * L, '#526b80', 0.7);
const defectEdges = createVoxelEdges(K * L * L, '#855634', 0.7);
function updateVoxelEdges(target, visibleCells) {
  const buffer = target.positions.array;
  let offset = 0;
  for (const cell of visibleCells) {
    for (let v = 0; v < edgeTemplate.count; v++) {
      buffer[offset++] = cell.x + edgeTemplate.getX(v) * 1.001;
      buffer[offset++] = cell.y + edgeTemplate.getY(v) * 1.001;
      buffer[offset++] = cell.z + edgeTemplate.getZ(v) * 1.001;
    }
  }
  target.mesh.geometry.setDrawRange(0, visibleCells.length * edgeTemplate.count);
  target.positions.clearUpdateRanges();
  if (offset) target.positions.addUpdateRange(0, offset);
  target.positions.needsUpdate = true;
}
const axis = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(-K * DX / 2, -L * DS / 2 - 0.9, L * DS / 2 + 0.7), K * DX, '#638ca6', 0.6, 0.3);
scene.add(axis);

function resize() {
  const { width, height } = view.getBoundingClientRect();
  if (!width || !height) return;
  renderer.setSize(width, height, false);
  camera.aspect = width / height; camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(view);

function updateVolume() {
  const selectedCells = [], visibleDefects = [];
  contextCells = [];
  let selectedCount = 0;
  for (const cell of cells) {
    if (mode === 'slice' && cell.plane !== selected) continue;
    const bit = simulation.state[cell.index];
    if (bit !== simulation.reference[cell.plane]) visibleDefects.push(cell);
    else if (mode !== 'errors') {
      if (cell.plane === selected) setVoxel(selectedVoxels, selectedCount++, cell, bitColors[bit]);
      else contextCells.push(cell);
    }
    if (cell.plane === selected && mode !== 'errors') selectedCells.push(cell);
  }
  contextVoxels.count = contextCells.length; contextOrderDirty = true;
  selectedVoxels.count = selectedCount;
  selectedVoxels.instanceMatrix.needsUpdate = true;
  if (selectedVoxels.instanceColor) selectedVoxels.instanceColor.needsUpdate = true;
  for (let i = 0; i < visibleDefects.length; i++) setVoxel(defects, i, visibleDefects[i]);
  defects.count = visibleDefects.length; defects.instanceMatrix.needsUpdate = true;
  selection.position.x = (selected - (K - 1) / 2) * DX;
  cage.visible = mode !== 'slice'; axis.visible = mode !== 'slice';
  updateVoxelEdges(selectedEdges, selectedCells); updateVoxelEdges(defectEdges, visibleDefects);
  sortContextVoxels();
}

function drawHistory() {
  const canvas = $('history'), ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0c141f'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const step = 6, rowHeight = 4, starts = [16, 336];
  for (let row = 0; row < simulation.history.length; row++) {
    const record = simulation.history[row];
    for (let x = 0; x < K; x++) {
      ctx.fillStyle = record.ideal[x] ? colors.one : colors.zero;
      ctx.fillRect(starts[0] + x * step, 6 + row * rowHeight, step, rowHeight);
      ctx.fillStyle = record.decoded[x] !== record.ideal[x] ? colors.error : record.decoded[x] ? colors.one : colors.zero;
      ctx.fillRect(starts[1] + x * step, 6 + row * rowHeight, step, rowHeight);
    }
  }
  ctx.strokeStyle = colors.green; ctx.lineWidth = 1.4;
  for (const start of starts) ctx.strokeRect(start + selected * step, 4, step, 580);
  ctx.fillStyle = colors.green;
  for (const start of starts) ctx.fillRect(start, 6 + simulation.history.length * rowHeight, K * step, 1);
  const first = simulation.history[0].cycle;
  $('history-range').textContent = `Cycles ${first}–${simulation.cycle}`;
}

function drawSlice(measure) {
  const ctx = $('slice-grid').getContext('2d'), step = 24;
  ctx.fillStyle = '#101722'; ctx.fillRect(0, 0, 192, 192);
  for (let row = 0; row < L; row++) for (let col = 0; col < L; col++) {
    const bit = simulation.state[selected * L * L + row * L + col];
    ctx.fillStyle = bit ? colors.one : colors.zero;
    ctx.fillRect(col * step + 1, row * step + 1, step - 2, step - 2);
    if (bit !== simulation.reference[selected]) {
      ctx.strokeStyle = colors.error; ctx.lineWidth = 2;
      ctx.strokeRect(col * step + 2, row * step + 2, step - 4, step - 4);
    }
  }
  const logical = measure.decoded[selected];
  $('slice-title').textContent = `Plan ${selected} · 64 cellules`;
  $('slice-readout').textContent = `Référence ${simulation.reference[selected]} · majorité ${logical < 0 ? 'égalité' : logical}`;
  $('slice-value').textContent = selected;
}

function refresh() {
  const measure = simulation.measure();
  updateVolume(); drawHistory(); drawSlice(measure);
  $('cycle-label').textContent = `Cycle ${simulation.cycle} · t = ${simulation.generation}`;
  $('physical-errors').textContent = `${measure.physicalErrors} / ${K * L * L} défauts physiques`;
  $('logical-errors').textContent = `${measure.logicalErrors} / ${K} erreurs logiques`;
  $('play').textContent = playing ? 'Pause' : 'Lecture';
}

function step() { simulation.step(probability, compute); }
function reset() {
  simulation = new VolumeSimulation({ rule: Number($('rule').value), pattern: $('pattern').value });
  accumulator = 0; lastStamp = undefined; refresh();
}
function chooseSlice(value) {
  const previous = selected;
  selected = Math.max(0, Math.min(K - 1, value)); $('slice').value = selected;
  if (mode === 'slice') { camera.position.x += (selected - previous) * DX; controls.target.x += (selected - previous) * DX; }
  refresh();
}
function setMode(value) {
  const previous = mode;
  mode = value;
  if (mode === 'slice') {
    const x = (selected - (K - 1) / 2) * DX;
    camera.position.set(x + 10, 5, 6); controls.target.set(x, 0, 0); controls.update();
  } else if (previous === 'slice') recenter();
  for (const button of document.querySelectorAll('[data-mode]')) {
    button.classList.toggle('selected', button.dataset.mode === mode);
    button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
  }
  refresh();
}

$('play').addEventListener('click', () => { playing = !playing; refresh(); });
$('step').addEventListener('click', () => { playing = false; accumulator = 0; step(); refresh(); });
$('reset').addEventListener('click', reset);
$('rule').addEventListener('change', reset); $('pattern').addEventListener('change', reset);
$('speed').addEventListener('input', event => { speed = Number(event.target.value); $('speed-value').textContent = `${speed.toLocaleString('fr-FR')} cycles/s`; });
$('noise').addEventListener('input', event => { probability = Number(event.target.value); $('noise-value').textContent = `${(probability * 100).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`; });
$('compute').addEventListener('change', event => { compute = event.target.checked; });
$('slice').addEventListener('input', event => chooseSlice(Number(event.target.value)));
$('camera-reset').addEventListener('click', recenter);
for (const button of document.querySelectorAll('[data-mode]')) button.addEventListener('click', () => setMode(button.dataset.mode));
$('local-defect').addEventListener('click', () => { simulation.paint(selected, 4 * L + 3, 1); refresh(); });
$('flip-plane').addEventListener('click', () => { simulation.flipPlane(selected); refresh(); });
$('fullscreen').addEventListener('click', () => {
  const action = document.fullscreenElement ? document.exitFullscreen() : document.querySelector('main').requestFullscreen();
  action.catch(() => {});
});

function paintSlice(event) {
  const bounds = $('slice-grid').getBoundingClientRect();
  const col = Math.floor((event.clientX - bounds.left) / bounds.width * L);
  const row = Math.floor((event.clientY - bounds.top) / bounds.height * L);
  if (row >= 0 && row < L && col >= 0 && col < L) { simulation.paint(selected, row * L + col, 1); refresh(); }
}
$('slice-grid').addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  brushDown = true; $('slice-grid').setPointerCapture(event.pointerId); paintSlice(event);
});
$('slice-grid').addEventListener('pointermove', event => { if (brushDown) paintSlice(event); });
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) $('slice-grid').addEventListener(name, () => { brushDown = false; });
$('history').addEventListener('click', event => {
  const bounds = $('history').getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width * 640;
  const start = x >= 336 ? 336 : 16;
  const col = Math.floor((x - start) / 6);
  if (col >= 0 && col < K) chooseSlice(col);
});
document.addEventListener('keydown', event => {
  if (event.code === 'Space' && !['INPUT', 'BUTTON', 'SELECT'].includes(document.activeElement.tagName)) {
    event.preventDefault(); playing = !playing; refresh();
  }
});
document.addEventListener('visibilitychange', () => { lastStamp = undefined; });

window.volumeDemo = {
  inspect() { const m = simulation.measure(); return { cycle: simulation.cycle, generation: simulation.generation, playing, speed, probability, selected, mode, compute, rule: simulation.rule,
    physicalErrors: m.physicalErrors, logicalErrors: m.logicalErrors, renderedDefects: defects.count,
    renderedNormals: contextVoxels.count + selectedVoxels.count, voxelSide: voxelGeometry.parameters.width, voxelSpacing: [DX, DS, DS],
    selectedThickness: voxelGeometry.parameters.width, decoded: Array.from(m.decoded), reference: Array.from(simulation.reference) }; },
  step(count = 1) { playing = false; for (let i = 0; i < count; i++) step(); refresh(); return this.inspect(); },
  reset() { playing = false; reset(); },
};

function animate(stamp) {
  if (lastStamp !== undefined && playing && !document.hidden) {
    accumulator += Math.min((stamp - lastStamp) / 1000, 0.25) * speed;
    let updated = false;
    while (accumulator >= 1) { step(); accumulator--; updated = true; }
    if (updated) refresh();
  }
  lastStamp = stamp; controls.update(); sortContextVoxels(); renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
resize(); refresh(); requestAnimationFrame(animate);
