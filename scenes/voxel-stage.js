import * as THREE from 'three';

const palette = {
  zero: '#315f7c', one: '#e1eaf0', orange: '#f0ad79', yellow: '#f1cc68',
  green: '#8fe0b0', muted: '#66849d', edge: '#101722', bg: '#101722',
};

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
    this.unitEdges = new THREE.EdgesGeometry(this.geometry).getAttribute('position');
    this.dummy = new THREE.Object3D(); this.direction = new THREE.Vector3(); this.projected = new THREE.Vector3();
    this.colors = [new THREE.Color(palette.zero), new THREE.Color(palette.one)];
    this.orange = new THREE.Color(palette.orange);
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
      return { mesh, edges };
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
    this.edges = {
      solid: this.createEdges(4096, palette.edge, 0.25),
      near: this.createEdges(4096, palette.edge, 0.55),
      nearInternal: this.createEdges(4096, '#91a5b8', 0.02, true),
      fade: this.createEdges(4096, palette.edge, 0.55),
      fault: this.createEdges(4096, '#855634', 0.7),
      yellow: this.createEdges(256, palette.yellow, 1, true),
      green: this.createEdges(256, palette.green, 1, true),
      orange: this.createEdges(256, palette.orange, 1, true),
      muted: this.createEdges(16, palette.muted, 0.25),
      boundary: this.createEdges(16, palette.green, 0.55),
    };
    this.edges.fade.mesh.renderOrder = 3;
    this.edges.near.mesh.renderOrder = 4;
    this.edges.nearInternal.mesh.renderOrder = 5;
    this.arrowPool = Array.from({ length: 10 }, () => {
      const arrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(), 1, palette.muted);
      for (const part of [arrow.line, arrow.cone]) { part.material.depthTest = false; part.material.transparent = true; part.renderOrder = 20; }
      this.scene.add(arrow); return arrow;
    });
    this.overlay = annotationCanvas.getContext('2d');
    this.composite = document.createElement('canvas'); this.composite.width = 1920; this.composite.height = 1080;
  }

  createInstances(material) {
    const mesh = new THREE.InstancedMesh(this.geometry, material, 4096);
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

  setInstances(mesh, boxes, withColors) {
    for (let i = 0; i < boxes.length; i++) {
      const box = boxes[i];
      this.dummy.position.set(box.x, box.y, box.z); this.dummy.scale.set(box.sx, box.sy, box.sz); this.dummy.updateMatrix();
      mesh.setMatrixAt(i, this.dummy.matrix);
      if (withColors) mesh.setColorAt(i, this.colors[box.bit]);
    }
    mesh.count = boxes.length; mesh.instanceMatrix.needsUpdate = true;
    if (withColors && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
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
      if (voxel.error && (frame.errorEdgeScope !== 'selected' || voxel.plane === frame.selectedPlane)) errorEdges.push(voxel);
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
    this.setInstances(this.meshes.solid, solid, true); this.setInstances(this.meshes.glass, glass, true); this.setInstances(this.meshes.fault, faults, false);
    this.setInstances(this.meshes.near, near, true); this.setInstances(this.meshes.fade, fade, true);
    this.edges.solid.mesh.material.opacity = frame.edgeOpacity;
    this.edges.near.mesh.material.opacity = frame.edgeOpacity;
    this.edges.fade.mesh.material.opacity = frame.edgeOpacity * frame.fadeOpacity;
    this.edges.boundary.mesh.material.opacity = frame.boundaryOpacity;
    this.edges.boundary.mesh.renderOrder = near.length ? 6 : 0;
    this.edges.fault.mesh.renderOrder = near.length ? 6 : 0;
    this.setEdges(this.edges.solid, solid, 1.001); this.setEdges(this.edges.fault, errorEdges, 1.002);
    this.setEdges(this.edges.near, near, 1.001); this.setEdges(this.edges.nearInternal, near, 1.001);
    this.setEdges(this.edges.fade, fade, 1.001);
    for (const color of ['yellow', 'green', 'orange']) this.setEdges(this.edges[color], frame.highlights.filter(box => box.color === color));
    this.setEdges(this.edges.muted, frame.bounds.filter(box => box.color === 'muted'));
    this.setEdges(this.edges.boundary, frame.bounds.filter(box => box.color === 'green'));
    const arrows = [frame.axis && { ...frame.axis, color: 'muted', axis: true }, ...frame.arrows].filter(Boolean);
    this.arrowPool.forEach((arrow, i) => {
      arrow.visible = i < arrows.length;
      if (!arrow.visible) return;
      const spec = arrows[i], from = new THREE.Vector3().fromArray(spec.from), to = new THREE.Vector3().fromArray(spec.to);
      const delta = to.sub(from), fullLength = delta.length(); delta.normalize();
      const trim = spec.trim || 0;
      arrow.position.copy(from.addScaledVector(delta, trim)); arrow.setDirection(delta);
      const length = Math.max(0.01, fullLength - 2 * trim);
      arrow.setLength(length, spec.axis ? 0.4 : Math.min(0.16, length * 0.32), spec.axis ? 0.2 : 0.10);
      arrow.setColor(palette[spec.color] || spec.color);
    });
    this.renderer.render(this.scene, camera);
    if (frame.rulePanel3d?.opacity > 0) this.drawRule3d(frame.rulePanel3d);
    this.drawOverlay(frame, annotations);
    this.lastCounts = { solid: solid.length, glass: glass.length, near: near.length, fade: fade.length,
      nearOpacity: frame.nearOpacity, fadeOpacity: frame.fadeOpacity, faults: faults.length,
      centerX: frame.camera.centerX ?? 0.5, rule2d: Boolean(frame.rulePanel2d), rule3d: Boolean(frame.rulePanel3d),
      textLabels: frame.labels.length + Number(Boolean(frame.title)) + Number(Boolean(frame.subtitle)) + Number(Boolean(frame.equation)) };
  }

  drawRule3d(panel) {
    const bits = [...panel.inputs, panel.output];
    this.ruleCubes.forEach(({ mesh, edges }, i) => {
      mesh.material.color.copy(this.colors[bits[i]]); mesh.material.opacity = panel.opacity;
      edges.material.opacity = 0.55 * panel.opacity;
    });
    this.ruleArrow.line.material.opacity = panel.opacity; this.ruleArrow.cone.material.opacity = panel.opacity;
    this.renderer.setViewport(1290, 330, 570, 400);
    this.renderer.setScissor(1290, 330, 570, 400); this.renderer.setScissorTest(true);
    this.renderer.autoClear = false; this.renderer.clearDepth();
    this.renderer.render(this.ruleScene, this.ruleCamera);
    this.renderer.autoClear = true; this.renderer.setScissorTest(false); this.renderer.setViewport(0, 0, 1920, 1080);
  }

  drawRule2d(panel, textEnabled) {
    const ctx = this.overlay;
    ctx.save(); ctx.globalAlpha = panel.opacity;
    if (textEnabled) {
      ctx.font = '500 30px "Segoe UI", sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#e1eaf0';
      ctx.fillText(`Règle ${panel.rule}`, 1375, 210);
    }
    for (let row = 0; row < panel.transitions.length; row++) {
      const transition = panel.transitions[row], y = 275 + row * 120;
      const square = (x, bit) => {
        ctx.fillStyle = bit ? palette.one : palette.zero; ctx.fillRect(x, y, 48, 48);
        ctx.strokeStyle = '#203246'; ctx.lineWidth = 1; ctx.strokeRect(x, y, 48, 48);
      };
      transition.inputs.forEach((bit, i) => square(1375 + i * 56, bit));
      square(1665, transition.output);
      ctx.strokeStyle = '#94a6bb'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(1560, y + 24); ctx.lineTo(1630, y + 24);
      ctx.moveTo(1618, y + 17); ctx.lineTo(1630, y + 24); ctx.lineTo(1618, y + 31); ctx.stroke();
    }
    ctx.fillStyle = '#94a6bb';
    for (const x of [1545, 1563, 1581]) { ctx.beginPath(); ctx.arc(x, 805, 2.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  drawOverlay(frame, enabled) {
    const ctx = this.overlay;
    ctx.clearRect(0, 0, 1920, 1080);
    if (frame.rulePanel2d) this.drawRule2d(frame.rulePanel2d, enabled);
    if (!enabled) return;
    ctx.textBaseline = 'alphabetic';
    if (frame.title) {
      ctx.textAlign = 'left'; ctx.font = '500 31px "Segoe UI", sans-serif'; ctx.fillStyle = '#e1eaf0'; ctx.fillText(frame.title, 108, 100);
      ctx.font = '400 22px "Segoe UI", sans-serif'; ctx.fillStyle = '#94a6bb'; ctx.fillText(frame.subtitle, 108, 139);
    }
    if (frame.equation) {
      ctx.textAlign = 'center'; ctx.font = '500 31px "Segoe UI", sans-serif'; ctx.fillStyle = '#e1eaf0'; ctx.fillText(frame.equation, 960, 994);
    }
    for (const label of frame.labels) {
      this.projected.fromArray(label.at).project(this.camera);
      const ax = (this.projected.x + 1) * 960, ay = (1 - this.projected.y) * 540;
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
