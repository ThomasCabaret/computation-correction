import * as THREE from 'three';
import { box, label, trace } from './intro-graphics.js';
import { drawVolumeReliability } from './reliability-stage.js';

const palette = {
  zero: '#315f7c', one: '#e1eaf0', orange: '#f0ad79', yellow: '#f1cc68',
  green: '#8fe0b0', muted: '#66849d', edge: '#101722', bg: '#101722',
};
const RULE_3D_VIEW = { left: 1290, width: 570, height: 400 };

function voxelBands(width) {
  const outer = .5, inner = outer - width;
  const strips = [[-outer, -outer, outer, -inner], [-outer, inner, outer, outer],
    [-outer, -inner, -inner, inner], [inner, -inner, outer, inner]];
  const positions = [];
  for (const axis of [0, 1, 2]) for (const face of [-1, 1]) {
    for (const [left, bottom, right, top] of strips) {
      const corners = [[left, bottom], [right, bottom], [right, top], [left, top]].map(([u, v]) => {
        const point = [0, 0, 0];
        point[axis] = face * outer;
        point[(axis + 1) % 3] = u;
        point[(axis + 2) % 3] = v;
        return point;
      });
      for (const index of face > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) positions.push(...corners[index]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geometry;
}

function bandMaterial() {
  return new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
}

/** A film renderer: no controls, simulation clock, or mutable scientific state. */
export class VoxelStage {
  constructor(canvas, annotationCanvas) {
    this.canvas = canvas; this.annotationCanvas = annotationCanvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(1); this.renderer.setSize(1920, 1080, false); this.renderer.setClearColor(palette.bg);
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-16, 16, 9, -9, 0.1, 200);
    this.scene.add(new THREE.AmbientLight('#e1eaf0', 2));
    const light = new THREE.DirectionalLight('#ffffff', 2.2); light.position.set(12, 18, 15); this.scene.add(light);
    this.geometry = new THREE.BoxGeometry(1, 1, 1);
    this.bandGeometry = voxelBands(.074);
    this.unitEdges = new THREE.EdgesGeometry(this.geometry).getAttribute('position');
    this.dummy = new THREE.Object3D(); this.direction = new THREE.Vector3(); this.projected = new THREE.Vector3();
    this.colors = [new THREE.Color(palette.zero), new THREE.Color(palette.one)];
    this.highlightColors = Object.fromEntries(['yellow', 'green', 'orange'].map(color => [color, new THREE.Color(palette[color])]));
    this.tieColor = new THREE.Color(palette.muted);
    this.backColor = new THREE.Color(palette.bg);
    this.ruleScene = new THREE.Scene();
    this.ruleCamera = new THREE.OrthographicCamera(-3.7, 3.7, 2.6, -2.6, 0.1, 50);
    this.ruleCamera.position.set(3.2, 2.5, 9); this.ruleCamera.lookAt(0, 0, 0);
    this.ruleScene.add(new THREE.AmbientLight('#e1eaf0', 2));
    const ruleLight = new THREE.DirectionalLight('#ffffff', 2.2); ruleLight.position.set(12, 18, 15); this.ruleScene.add(ruleLight);
    this.ruleCubes = [-2.7, -1.5, -0.3, 2.5].map(x => {
      const mesh = new THREE.Mesh(this.geometry, new THREE.MeshLambertMaterial({ transparent: true }));
      mesh.position.x = x; mesh.scale.setScalar(0.9); this.ruleScene.add(mesh);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(this.geometry), new THREE.LineBasicMaterial({ color: palette.edge, transparent: true }));
      edges.position.copy(mesh.position); edges.scale.copy(mesh.scale); this.ruleScene.add(edges);
      const bands = new THREE.Mesh(this.bandGeometry, bandMaterial());
      bands.position.copy(mesh.position); bands.scale.copy(mesh.scale); bands.renderOrder = 8; this.ruleScene.add(bands);
      return { mesh, edges, bands };
    });
    this.ruleArrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0.6, 0, 0), 1.15, palette.muted, 0.22, 0.15);
    this.ruleScene.add(this.ruleArrow);
    this.ruleArrow.line.material.transparent = true; this.ruleArrow.cone.material.transparent = true;
    this.meshes = {
      solid: this.createInstances(new THREE.MeshLambertMaterial()),
      glass: this.createInstances(new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.028, depthWrite: false })),
      near: this.createInstances(new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.975, depthWrite: true })),
      fade: this.createInstances(new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.975, depthWrite: false })),
      fault: this.createInstances(new THREE.MeshLambertMaterial({ color: palette.orange })),
    };
    this.meshes.fade.renderOrder = 1; this.meshes.near.renderOrder = 2;
    this.highlights = this.createInstances(bandMaterial(), this.bandGeometry);
    this.highlights.renderOrder = 8;
    this.carpet = this.createInstances(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), this.geometry, 512);
    this.edges = {
      solid: this.createEdges(4096, palette.edge, 0.25),
      near: this.createEdges(4096, palette.edge, 0.55),
      nearInternal: this.createEdges(4096, '#91a5b8', 0.02, true),
      fade: this.createEdges(4096, palette.edge, 0.55),
      fault: this.createEdges(4096, '#855634', 0.7),
      muted: this.createEdges(16, palette.muted, 0.25),
    };
    this.edges.fade.mesh.renderOrder = 3;
    this.edges.near.mesh.renderOrder = 4;
    this.edges.nearInternal.mesh.renderOrder = 5;
    this.arrowPool = Array.from({ length: 33 }, () => {
      const arrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(), 1, palette.muted);
      for (const part of [arrow.line, arrow.cone]) { part.material.depthTest = false; part.material.transparent = true; part.renderOrder = 20; }
      this.scene.add(arrow); return arrow;
    });
    this.overlay = annotationCanvas.getContext('2d');
    this.composite = document.createElement('canvas'); this.composite.width = 1920; this.composite.height = 1080;
  }

  createInstances(material, geometry = this.geometry, capacity = 4096) {
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.count = 0; mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(mesh); return mesh;
  }

  createEdges(capacity, color, opacity, overlay = false) {
    const geometry = new THREE.BufferGeometry();
    const positions = new THREE.BufferAttribute(new Float32Array(capacity * this.unitEdges.count * 3), 3);
    positions.setUsage(THREE.DynamicDrawUsage); geometry.setAttribute('position', positions); geometry.setDrawRange(0, 0);
    const mesh = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthTest: !overlay }));
    mesh.frustumCulled = false; if (overlay) mesh.renderOrder = 15;
    this.scene.add(mesh); return { mesh, positions };
  }

  setEdges(target, boxes, expand = 1) {
    const buffer = target.positions.array;
    let offset = 0;
    for (const box of boxes) for (let i = 0; i < this.unitEdges.count; i++) {
      buffer[offset++] = box.x + this.unitEdges.getX(i) * box.sx * expand;
      buffer[offset++] = box.y + this.unitEdges.getY(i) * box.sy * expand;
      buffer[offset++] = box.z + this.unitEdges.getZ(i) * box.sz * expand;
    }
    target.mesh.geometry.setDrawRange(0, boxes.length * this.unitEdges.count);
    target.positions.clearUpdateRanges(); if (offset) target.positions.addUpdateRange(0, offset);
    target.positions.needsUpdate = true;
  }

  setInstances(mesh, boxes, colorFor) {
    for (let i = 0; i < boxes.length; i++) {
      const box = boxes[i];
      this.dummy.position.set(box.x, box.y, box.z); this.dummy.scale.set(box.sx, box.sy, box.sz); this.dummy.updateMatrix();
      mesh.setMatrixAt(i, this.dummy.matrix);
      if (colorFor) mesh.setColorAt(i, colorFor(box));
    }
    mesh.count = boxes.length; mesh.instanceMatrix.needsUpdate = true;
    if (colorFor && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  setCarpet(carpet) {
    if (!carpet) { this.carpet.count = 0; return; }
    const { pitch, y, opacity, rows } = carpet;
    const tiles = [];
    for (const row of rows) {
      const colors = [...this.colors, this.tieColor].map(color => color.clone().lerp(this.backColor, 1 - row.opacity));
      for (const [i, bit] of row.bits.entries()) {
        tiles.push({ x: (i - (row.bits.length - 1) / 2) * pitch, y, z: row.z,
          sx: pitch * .96, sy: .055, sz: pitch * .96, color: colors[bit < 0 ? 2 : bit] });
      }
    }
    this.carpet.material.opacity = opacity;
    this.setInstances(this.carpet, tiles, tile => tile.color);
  }

  render(frame, annotations = true) {
    const { camera } = this;
    camera.position.fromArray(frame.camera.position); camera.lookAt(...frame.camera.target);
    camera.top = frame.camera.height / 2; camera.bottom = -camera.top;
    const halfWidth = camera.top * 16 / 9;
    const shift = (0.5 - (frame.camera.centerX ?? 0.5)) * 2 * halfWidth;
    camera.right = halfWidth + shift; camera.left = -halfWidth + shift;
    camera.updateProjectionMatrix(); camera.updateMatrixWorld(); camera.getWorldDirection(this.direction);
    const solid = [], glass = [], near = [], fade = [], faults = [], errorEdges = [];
    for (const voxel of frame.voxels) {
      if (voxel.error && (frame.errorEdgeScope === 'all' ||
          frame.errorEdgeScope === 'selected' && voxel.plane === frame.selectedPlane)) errorEdges.push(voxel);
      if (voxel.error && frame.errorStyle === 'fill') faults.push(voxel);
      else if (voxel.kind === 'glass') glass.push(voxel);
      else if (voxel.kind === 'near') near.push(voxel);
      else if (voxel.kind === 'fade') fade.push(voxel);
      else solid.push(voxel);
    }
    const d = this.direction;
    const backToFront = (a, b) => (b.x - a.x) * d.x + (b.y - a.y) * d.y + (b.z - a.z) * d.z;
    glass.sort(backToFront); near.sort(backToFront); fade.sort(backToFront);
    this.meshes.glass.material.opacity = frame.contextOpacity;
    this.meshes.near.material.opacity = frame.nearOpacity;
    this.meshes.fade.material.opacity = frame.fadeOpacity;
    const bitColor = box => this.colors[box.bit];
    this.setInstances(this.meshes.solid, solid, bitColor); this.setInstances(this.meshes.glass, glass, bitColor); this.setInstances(this.meshes.fault, faults);
    this.setInstances(this.meshes.near, near, bitColor); this.setInstances(this.meshes.fade, fade, bitColor);
    this.setCarpet(frame.decodedCarpet);
    this.edges.solid.mesh.material.opacity = frame.edgeOpacity;
    this.edges.near.mesh.material.opacity = frame.edgeOpacity;
    this.edges.fade.mesh.material.opacity = frame.edgeOpacity * frame.fadeOpacity;
    this.edges.fault.mesh.renderOrder = near.length ? 6 : 0;
    this.setEdges(this.edges.solid, solid, 1.001); this.setEdges(this.edges.fault, faults, 1.002);
    this.setEdges(this.edges.near, near, 1.001); this.setEdges(this.edges.nearInternal, near, 1.001);
    this.setEdges(this.edges.fade, fade, 1.001);
    const highlighted = new Map();
    if (frame.errorStyle === 'outline') {
      for (const voxel of errorEdges) highlighted.set(voxel.index, { ...voxel, color: 'orange' });
    }
    for (const voxel of frame.highlights) highlighted.set(voxel.index, voxel);
    this.setInstances(this.highlights, [...highlighted.values()], box => this.highlightColors[box.color]);
    this.setEdges(this.edges.muted, frame.bounds.filter(box => box.color === 'muted'));
    const arrows = [frame.axis && { ...frame.axis, color: 'muted', axis: true }, ...frame.arrows].filter(Boolean);
    this.arrowPool.forEach((arrow, i) => {
      arrow.visible = i < arrows.length;
      if (!arrow.visible) return;
      const spec = arrows[i], from = new THREE.Vector3().fromArray(spec.from), to = new THREE.Vector3().fromArray(spec.to);
      const delta = to.sub(from), fullLength = delta.length(); delta.normalize();
      const trim = spec.trim || 0;
      arrow.position.copy(from.addScaledVector(delta, trim)); arrow.setDirection(delta);
      const length = Math.max(0.01, fullLength - 2 * trim);
      const headLength = spec.axis ? .4 : spec.decoding ? .24 : .16;
      const headWidth = spec.axis ? .2 : spec.decoding ? .19 : .10;
      arrow.setLength(length, Math.min(headLength, length * .32), headWidth);
      arrow.setColor(palette[spec.color] || spec.color);
    });
    this.renderer.render(this.scene, camera);
    if (frame.rulePanel3d?.opacity > 0) {
      const panel = frame.rulePanel3d;
      if (panel.comparison) {
        this.drawRule3d(panel, 466, { 3: 'green' });
        if (panel.applied?.opacity > 0) this.drawRule3d(panel.applied, 166, { 2: 'orange', 3: 'orange' });
      } else this.drawRule3d(panel, 330);
    }
    this.drawOverlay(frame, annotations);
    this.lastCounts = { solid: solid.length, glass: glass.length, near: near.length, fade: fade.length,
      nearOpacity: frame.nearOpacity, fadeOpacity: frame.fadeOpacity, faults: faults.length,
      centerX: frame.camera.centerX ?? 0.5, rule2d: Boolean(frame.rulePanel2d), rule3d: Boolean(frame.rulePanel3d),
      carpetRows: frame.decodedCarpet?.rows.length ?? 0,
      decodingArrows: frame.arrows.filter(arrow => arrow.decoding).length,
      reliabilityChart: Boolean(frame.reliabilityPanel?.chart),
      textLabels: frame.labels.length + Number(Boolean(frame.title)) + Number(Boolean(frame.subtitle)) + Number(Boolean(frame.equation)) +
        (annotations && frame.rulePanel3d?.comparison ? 1 + Number(Boolean(frame.rulePanel3d.applied)) : 0) };
  }

  drawRule3d(panel, bottom, accents = {}) {
    const bits = [...panel.inputs, panel.output];
    this.ruleCubes.forEach(({ mesh, edges, bands }, i) => {
      mesh.material.color.copy(this.colors[bits[i]]); mesh.material.opacity = panel.opacity;
      edges.material.opacity = 0.55 * panel.opacity;
      bands.visible = Boolean(accents[i]);
      if (bands.visible) {
        bands.material.color.copy(this.highlightColors[accents[i]]);
        bands.material.opacity = panel.opacity;
      }
    });
    this.ruleArrow.line.material.opacity = panel.opacity; this.ruleArrow.cone.material.opacity = panel.opacity;
    const { left, width, height } = RULE_3D_VIEW;
    this.renderer.setViewport(left, bottom, width, height);
    this.renderer.setScissor(left, bottom, width, height); this.renderer.setScissorTest(true);
    this.renderer.autoClear = false; this.renderer.clearDepth();
    this.renderer.render(this.ruleScene, this.ruleCamera);
    this.renderer.autoClear = true; this.renderer.setScissorTest(false); this.renderer.setViewport(0, 0, 1920, 1080);
  }

  drawRule2d(panel, textEnabled) {
    const ctx = this.overlay;
    const center = 1572;
    const square = (x, y, size, bit) => box(ctx, x, y, size, size, 1, bit ? palette.one : palette.zero, '#4a6177');
    ctx.save();
    ctx.globalAlpha = panel.opacity;
    if (textEnabled) label(ctx, 'Deux états', center, 170, { size: 31, weight: 650, align: 'center' });
    for (const [offset, title, bit] of [[-105, 'État A', 0], [105, 'État B', 1]]) {
      const x = center + offset - 62;
      square(x, 211, 38, bit);
      if (textEnabled) label(ctx, title, x + 54, 230, { size: 26 });
    }
    ctx.globalAlpha *= panel.rulesOpacity;
    trace(ctx, [[1350, 289], [1793, 289]], '#2a394b', 1);
    if (textEnabled) label(ctx, `Règle ${panel.rule}`, center, 336, { size: 31, weight: 650, align: 'center' });
    for (const [row, transition] of panel.transitions.entries()) {
      const y = 390 + row * 102;
      const active = panel.activeCode === transition.code;
      const outputX = 1710, size = 48;
      if (active) box(ctx, 1330, y - 15, 483, 78, 9, '#f1cc6816', '#f1cc68a0', 2);
      transition.inputs.forEach((bit, i) => square(1350 + i * 55, y, size, bit));
      square(outputX, y, size, transition.output);
      box(ctx, outputX, y, size, size, 0, null, active ? palette.yellow : '#8396aa', 1.65);
      for (const [edge, direction] of [[outputX, -1], [outputX + size, 1]]) {
        const outer = edge + direction * size / 2;
        const fade = ctx.createLinearGradient(edge, y, outer, y);
        fade.addColorStop(0, active ? palette.yellow : '#8396aa');
        fade.addColorStop(1, '#8396aa00');
        trace(ctx, [[edge, y], [outer, y]], fade, 1.65);
        trace(ctx, [[edge, y + size], [outer, y + size]], fade, 1.65);
      }
      const mid = y + size / 2;
      const line = active ? palette.yellow : '#94a6bb';
      trace(ctx, [[1534, mid], [1647, mid]], line, 2);
      trace(ctx, [[1635, mid - 7], [1647, mid], [1635, mid + 7]], line, 2);
    }
    ctx.fillStyle = '#94a6bb';
    for (const dx of [-18, 0, 18]) { ctx.beginPath(); ctx.arc(center + dx, 814, 2.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  screenPoint(position) {
    this.projected.fromArray(position).project(this.camera);
    return [(this.projected.x + 1) * 960, (1 - this.projected.y) * 540];
  }

  drawWallCue({ inputs, result }) {
    const ctx = this.overlay;
    const outline = ({ x, y, z, sx }, color, width, scale) => {
      const [cx, cy] = this.screenPoint([x, y, z]);
      const side = sx * 1080 / (this.camera.top - this.camera.bottom) * scale;
      box(ctx, cx - side / 2, cy - side / 2, side, side, 1, null, color, width);
    };
    inputs.forEach((cell, i) => outline(cell, palette.yellow, i === 1 ? 3.6 : 2.2, i === 1 ? .85 : .92));
    if (result) outline(result, palette.green, 3.6, .85);
  }

  drawWallLens(cue) {
    const ctx = this.overlay;
    const center = cue.inputs[1];
    const [x, rowY] = this.screenPoint([center.x, center.y, center.z]);
    const y = rowY + 13, radius = 65;
    const zoom = 4;
    const lensY = 548, lensRadius = zoom * radius;
    ctx.save();
    ctx.globalAlpha = cue.lensOpacity;
    for (const sign of [-1, 1]) {
      trace(ctx, [[x + sign * radius * .9, y + radius * .42],
        [x + sign * lensRadius * .87, lensY - lensRadius * .49]], '#7791aa70', 1.8);
    }
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.strokeStyle = '#9fb3c9';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, lensY, lensRadius, 0, Math.PI * 2);
    ctx.clip();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.canvas, x - radius, y - radius, 2 * radius, 2 * radius,
      x - lensRadius, lensY - lensRadius, 2 * lensRadius, 2 * lensRadius);
    ctx.translate(x, lensY);
    ctx.scale(zoom, zoom);
    ctx.translate(-x, -y);
    this.drawWallCue(cue);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(x, lensY, lensRadius, 0, Math.PI * 2);
    ctx.strokeStyle = '#9fb3c9';
    ctx.lineWidth = 3.6;
    ctx.stroke();
    ctx.restore();
  }

  drawFailedUpdate(at) {
    const ctx = this.overlay;
    const [x, y] = this.screenPoint(at);
    const cx = x + 93, cy = y - 74;
    box(ctx, cx - 21, cy - 21, 42, 42, 21, palette.bg, palette.orange, 2);
    trace(ctx, [[cx - 7, cy - 7], [cx + 7, cy + 7]], palette.orange, 3);
    trace(ctx, [[cx + 7, cy - 7], [cx - 7, cy + 7]], palette.orange, 3);
  }

  drawOverlay(frame, enabled) {
    const ctx = this.overlay;
    ctx.clearRect(0, 0, 1920, 1080);
    if (frame.rulePanel2d) this.drawRule2d(frame.rulePanel2d, enabled);
    if (frame.wallCue) {
      this.drawWallCue(frame.wallCue);
      if (frame.wallCue.lensOpacity > 0) this.drawWallLens(frame.wallCue);
    }
    if (frame.failedUpdate) this.drawFailedUpdate(frame.failedUpdate);
    if (frame.reliabilityPanel) drawVolumeReliability(ctx, frame.reliabilityPanel, enabled);
    if (!enabled) return;
    if (frame.rulePanel3d?.comparison) {
      const { opacity, applied } = frame.rulePanel3d;
      const center = RULE_3D_VIEW.left + RULE_3D_VIEW.width / 2;
      ctx.save();
      ctx.globalAlpha = opacity;
      label(ctx, 'Transition attendue', center, 297, { size: 25, color: palette.green, align: 'center' });
      if (applied) {
        ctx.globalAlpha = applied.opacity;
        label(ctx, 'Transition appliquée', center, 597, { size: 25, color: palette.orange, align: 'center' });
      }
      ctx.restore();
    }
    ctx.textBaseline = 'alphabetic';
    if (frame.title) {
      ctx.textAlign = 'left'; ctx.font = '500 31px "Segoe UI", sans-serif'; ctx.fillStyle = '#e1eaf0'; ctx.fillText(frame.title, 108, 100);
      ctx.font = '400 22px "Segoe UI", sans-serif'; ctx.fillStyle = '#94a6bb'; ctx.fillText(frame.subtitle, 108, 139);
    }
    if (frame.equation) {
      ctx.textAlign = 'center'; ctx.font = '500 31px "Segoe UI", sans-serif'; ctx.fillStyle = '#e1eaf0'; ctx.fillText(frame.equation, 960, 994);
    }
    for (const label of frame.labels) {
      const [ax, ay] = this.screenPoint(label.at);
      const x = ax + label.offset[0], y = ay + label.offset[1];
      const color = palette[label.color] || '#e1eaf0';
      ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.65;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(x, y - 10); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.font = '500 25px "Segoe UI", sans-serif'; ctx.textAlign = 'center';
      const w = ctx.measureText(label.text).width + 26;
      ctx.fillStyle = '#101722ed'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 30, w, 42, 5); ctx.fill();
      ctx.fillStyle = color; ctx.fillText(label.text, x, y);
    }
  }

  png() {
    const ctx = this.composite.getContext('2d');
    ctx.drawImage(this.canvas, 0, 0, 1920, 1080); ctx.drawImage(this.annotationCanvas, 0, 0, 1920, 1080);
    return this.composite.toDataURL('image/png');
  }

  inspect() { return { ...this.lastCounts, width: this.canvas.width, height: this.canvas.height, projection: 'orthographic' }; }

  dispose() {
    const disposed = new Set();
    for (const scene of [this.scene, this.ruleScene]) scene.traverse(object => {
      for (const resource of [object.geometry, ...[].concat(object.material || [])]) {
        if (resource && !disposed.has(resource)) { resource.dispose(); disposed.add(resource); }
      }
    });
    this.renderer.dispose();
  }
}
