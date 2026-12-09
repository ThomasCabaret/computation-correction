import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { VolumeSimulation } from './volume-simulation.js';

const $ = id => document.getElementById(id);
const K = 48, L = 8, DX = 0.62, DS = 0.68;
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
  camera.position.set(20, 12, 24);
  controls.target.set(0, 0, 0); controls.update();
}
recenter();

const planeGeometry = new THREE.PlaneGeometry(L * DS, L * DS);
const planes = [];
for (let x = 0; x < K; x++) {
  const data = new Uint8Array(L * L * 4);
  const texture = new THREE.DataTexture(data, L, L, THREE.RGBAFormat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter; texture.minFilter = THREE.NearestFilter;
  const material = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, transparent: true, opacity: 0.12, depthWrite: false });
  const mesh = new THREE.Mesh(planeGeometry, material);
  mesh.rotation.y = -Math.PI / 2;
  mesh.position.x = (x - (K - 1) / 2) * DX;
  scene.add(mesh); planes.push({ mesh, texture, data });
}

const box = new THREE.BoxGeometry(K * DX, L * DS, L * DS);
const cage = new THREE.LineSegments(new THREE.EdgesGeometry(box), new THREE.LineBasicMaterial({ color: '#67829c', transparent: true, opacity: 0.32 }));
scene.add(cage);
const selection = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.06, L * DS + 0.08, L * DS + 0.08)), new THREE.LineBasicMaterial({ color: colors.green, transparent: true, opacity: 0.95 }));
scene.add(selection);

const gridVertices = [];
for (let i = 0; i <= L; i++) {
  const v = (i - L / 2) * DS, h = L * DS / 2;
  gridVertices.push(0, -h, v, 0, h, v, 0, v, -h, 0, v, h);
}
const gridGeometry = new THREE.BufferGeometry();
gridGeometry.setAttribute('position', new THREE.Float32BufferAttribute(gridVertices, 3));
const selectedGrid = new THREE.LineSegments(gridGeometry, new THREE.LineBasicMaterial({ color: '#819cb1', transparent: true, opacity: 0.4, depthTest: false }));
selectedGrid.renderOrder = 5; scene.add(selectedGrid);

const defectGeometry = new THREE.BoxGeometry(1, 1, 1);
const defects = new THREE.InstancedMesh(defectGeometry, new THREE.MeshBasicMaterial({ color: colors.error }), K * L * L);
defects.count = 0; defects.frustumCulled = false;
defects.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(defects);
const dummy = new THREE.Object3D();
const axis = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(-K * DX / 2, -L * DS / 2 - 0.9, L * DS / 2 + 0.7), K * DX, '#638ca6', 0.6, 0.3);
scene.add(axis);

function resize() {
  const { width, height } = view.getBoundingClientRect();
  if (!width || !height) return;
  renderer.setSize(width, height, false);
  camera.aspect = width / height; camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(view);

function updateVolume(measure) {
  for (let x = 0; x < K; x++) {
    const { mesh, texture, data } = planes[x];
    mesh.visible = mode === 'context' || (mode === 'slice' && x === selected);
    mesh.material.opacity = x === selected ? 0.94 : 0.085;
    for (let r = 0; r < L; r++) for (let c = 0; c < L; c++) {
      const bit = simulation.state[x * L * L + r * L + c];
      const offset = ((L - 1 - r) * L + c) * 4;
      const color = bit ? [225, 234, 240] : [49, 95, 124];
      data[offset] = color[0]; data[offset + 1] = color[1]; data[offset + 2] = color[2]; data[offset + 3] = 255;
    }
    texture.needsUpdate = true;
  }
  selection.position.x = (selected - (K - 1) / 2) * DX;
  selectedGrid.position.x = selection.position.x;
  selectedGrid.visible = mode !== 'errors';
  cage.visible = mode !== 'slice'; axis.visible = mode !== 'slice';
  let count = 0;
  for (const index of measure.errorIndices) {
    const x = Math.floor(index / (L * L)), local = index % (L * L);
    if (mode === 'slice') continue;
    const row = Math.floor(local / L), col = local % L;
    dummy.position.set((x - (K - 1) / 2) * DX, ((L - 1) / 2 - row) * DS, (col - (L - 1) / 2) * DS);
    dummy.scale.setScalar(mode === 'context' ? 0.27 : 0.46);
    dummy.updateMatrix(); defects.setMatrixAt(count++, dummy.matrix);
  }
  defects.count = count; defects.instanceMatrix.needsUpdate = true;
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
  updateVolume(measure); drawHistory(); drawSlice(measure);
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
    physicalErrors: m.physicalErrors, logicalErrors: m.logicalErrors, renderedDefects: defects.count, decoded: Array.from(m.decoded), reference: Array.from(simulation.reference) }; },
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
  lastStamp = stamp; controls.update(); renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
resize(); refresh(); requestAnimationFrame(animate);
