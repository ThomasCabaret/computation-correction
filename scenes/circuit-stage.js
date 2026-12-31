import * as THREE from 'three';
import { box as roundedBox, label, lamp, trace } from './intro-graphics.js';
import { MAJORITY_LAYOUT } from './multiplexing.js';
import { drawCircuitTopologies } from './circuit-toom-topology.js';
import { drawCircuitReliability } from './reliability-stage.js';

const COLORS = {
  background: '#f5f3ed', unknown: '#a5b0bc', zero: '#273545', one: '#e8b02e',
  AND: '#62bad2', NAND: '#b097d6', MAJ: '#79c9a7', fault: '#ed3549', repair: '#13a973',
};
const OPACITIES = [0.045, 0.13, 0.3, 0.39, 0.55, 0.78, 1];

function drawBundleReadout(ctx, readout, project, annotations) {
  const x = 1530, top = 363, step = 65;
  const centerY = top + (readout.bits.length - 1) * step / 2;
  const height = (readout.bits.length - 1) * step + 70;
  const ends = readout.origin.map(project);
  const origin = ends[0].map((value, dimension) => (value + ends.at(-1)[dimension]) / 2);
  const bitColor = bit => COLORS[bit ? 'one' : 'zero'];
  ctx.save();
  ctx.globalAlpha = readout.opacity * readout.copy;
  ctx.setLineDash([5, 8]);
  trace(ctx, [origin, [x - 110, centerY], [x - 33, centerY]], '#867b68', 2);
  ctx.setLineDash([]);
  roundedBox(ctx, x - 33, top - 35, 66, height, 12, '#efe9dc', '#ab9b80', 2);
  ctx.globalAlpha = readout.opacity;
  readout.bits.forEach((bit, i) => {
    const [u, v] = ends[i];
    const px = u + (x - u) * readout.copy, py = v + (top + i * step - v) * readout.copy;
    if (bit === readout.result && readout.vote > 0) {
      ctx.globalAlpha = readout.opacity * readout.vote;
      lamp(ctx, px, py, '#c19c60', 19);
      lamp(ctx, px, py, '#f5f3ed', 17);
    }
    ctx.globalAlpha = readout.opacity;
    lamp(ctx, px, py, bitColor(bit), 4 + 9 * readout.copy);
  });
  ctx.globalAlpha = readout.opacity * readout.vote;
  trace(ctx, [[x + 53, centerY], [1684, centerY]], '#867b68', 3);
  trace(ctx, [[1673, centerY - 8], [1684, centerY], [1673, centerY + 8]], '#867b68', 3);
  lamp(ctx, 1741, centerY, bitColor(readout.result), 39);
  if (annotations) label(ctx, String(readout.result), 1741, centerY, {
    size: 49, weight: 700, align: 'center', mono: true, color: readout.result ? COLORS.zero : '#ffffff',
  });
  ctx.restore();
}

function wireGeometry() {
  const geometry = new THREE.BoxGeometry(2, 1, 2);
  const normals = geometry.getAttribute('normal');
  const colors = new Float32Array(normals.count * 3);
  for (let i = 0; i < normals.count; i++) {
    // The circuit's local -x faces up after rotation to the landscape layout.
    const tone = normals.getX(i) < -.5 ? .52 : normals.getZ(i) < -.5 ? .77 : 1;
    colors.fill(tone, 3 * i, 3 * i + 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext('2d');
  const light = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  light.addColorStop(0, '#fff');
  light.addColorStop(.38, '#ffffffcc');
  light.addColorStop(.68, '#ffffff45');
  light.addColorStop(1, '#ffffff00');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 96, 96);
  return new THREE.CanvasTexture(canvas);
}

function dGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.22, -0.23); shape.lineTo(0.22, -0.23); shape.lineTo(0.22, 0);
  shape.absarc(0, 0, 0.22, 0, Math.PI, false); shape.lineTo(-0.22, -0.23);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.13, bevelEnabled: false, curveSegments: 12 });
  geometry.translate(0, 0, -0.065); return geometry;
}
function majorityGeometry() {
  const { halfBase, base, tip } = MAJORITY_LAYOUT;
  const shape = new THREE.Shape();
  shape.moveTo(-halfBase, base);
  shape.lineTo(halfBase, base);
  shape.lineTo(0, tip);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.13, bevelEnabled: false });
  geometry.translate(0, 0, -0.065); return geometry;
}

/** An independent renderer for circuit films, sharing only the player contract. */
export class CircuitStage {
  constructor(canvas, annotationCanvas) {
    this.canvas = canvas; this.annotationCanvas = annotationCanvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(1); this.renderer.setSize(1920, 1080, false);
    this.renderer.setClearColor(COLORS.background);
    this.scene = new THREE.Scene();
    // Local +y follows the blueprint; rotate the complete circuit clockwise so
    // its inputs are left and outputs right, including gate symbols and boxes.
    this.content = new THREE.Group(); this.content.rotation.z = -Math.PI / 2;
    this.scene.add(this.content);
    this.camera = new THREE.OrthographicCamera(-16, 16, 9, -9, 0.1, 200);
    this.scene.add(new THREE.AmbientLight('#ffffff', 2.2));
    const light = new THREE.DirectionalLight('#ffffff', 2.6);
    light.position.set(-7, 18, 30); this.scene.add(light);
    this.dummy = new THREE.Object3D(); this.delta = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0);
    this.glowOffset = new THREE.Vector3();
    this.color = new THREE.Color();
    this.bitColors = [new THREE.Color(COLORS.zero), new THREE.Color(COLORS.one)];
    this.unknown = new THREE.Color(COLORS.unknown);
    this.glowColors = Object.fromEntries(['fault', 'repair'].map(kind => [kind, new THREE.Color(COLORS[kind])]));
    this.glowTexture = glowTexture();
    this.glowMaterials = Object.fromEntries(['fault', 'repair'].map(kind => [kind,
      new THREE.SpriteMaterial({ map: this.glowTexture, color: COLORS[kind], opacity: .8, depthWrite: false })]));
    this.glows = [];
    this.geometries = {
      wire: wireGeometry(),
      node: new THREE.SphereGeometry(1, 10, 7),
      gate: dGeometry(), majority: majorityGeometry(),
      ring: new THREE.TorusGeometry(1, 0.11, 6, 24),
      box: new THREE.BoxGeometry(1, 1, 1),
    };
    this.pools = {
      wire: this.pool(this.geometries.wire, 18000, false),
      node: this.pool(this.geometries.node, 2500, false),
      gate: this.pool(this.geometries.gate, 850, true),
      majority: this.pool(this.geometries.majority, 850, true),
      ring: this.pool(this.geometries.ring, 1200, false),
    };
    this.slabMeshes = Array.from({ length: 8 }, () => {
      const mesh = new THREE.Mesh(this.geometries.box, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
      mesh.renderOrder = -2; this.content.add(mesh);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(this.geometries.box),
        new THREE.LineBasicMaterial({ transparent: true, opacity: 0.15, depthWrite: false }));
      this.content.add(edges); return { mesh, edges };
    });
    this.bundleMeshes = Array.from({ length: 18 }, () => {
      const mesh = new THREE.Mesh(this.geometries.box, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
      mesh.renderOrder = -1; this.content.add(mesh);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(this.geometries.box),
        new THREE.LineBasicMaterial({ transparent: true, depthWrite: false }));
      this.content.add(edges); return { mesh, edges };
    });
    this.composite = document.createElement('canvas'); this.composite.width = 1920; this.composite.height = 1080;
    this.overlay = annotationCanvas.getContext('2d');
  }

  pool(geometry, capacity, lit) {
    return OPACITIES.map(opacity => {
      const options = { transparent: opacity < 1, opacity, depthWrite: opacity === 1, vertexColors: geometry.hasAttribute('color') };
      const material = lit ? new THREE.MeshLambertMaterial(options) : new THREE.MeshBasicMaterial(options);
      const mesh = new THREE.InstancedMesh(geometry, material, capacity);
      mesh.count = 0; mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.content.add(mesh); return { mesh, count: 0, capacity };
    });
  }

  add(kind, position, scale, color, opacity = 1, along = null) {
    if (opacity < 0.015) return;
    let bin = 0;
    for (let i = 1; i < OPACITIES.length; i++) {
      if (Math.abs(OPACITIES[i] - opacity) < Math.abs(OPACITIES[bin] - opacity)) bin = i;
    }
    const pool = this.pools[kind][bin];
    if (pool.count >= pool.capacity) throw new RangeError(`Circuit geometry capacity exceeded: ${kind}`);
    this.dummy.position.set(...position); this.dummy.scale.set(...scale);
    if (along) this.dummy.quaternion.setFromUnitVectors(this.up, along);
    else this.dummy.quaternion.identity();
    this.dummy.updateMatrix();
    pool.mesh.setMatrixAt(pool.count, this.dummy.matrix);
    pool.mesh.setColorAt(pool.count, color); pool.count++;
  }

  segment(a, b, color, opacity, radius) {
    this.delta.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const length = this.delta.length();
    if (length < 0.00001) return;
    this.delta.multiplyScalar(1 / length);
    this.add('wire', [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
      [radius, length + .006, radius], color, opacity, this.delta);
  }

  showGlow(index, position, kind) {
    let sprite = this.glows[index];
    if (!sprite) {
      sprite = new THREE.Sprite();
      sprite.material.dispose();
      sprite.renderOrder = 4;
      this.glows.push(sprite);
      this.content.add(sprite);
    }
    sprite.material = this.glowMaterials[kind];
    // Bias the halo away from the camera so the solid gate stays cleanly in front.
    sprite.position.set(...position).add(this.glowOffset);
    sprite.scale.set(1.3, 1.3, 1);
    sprite.visible = true;
  }

  render(frame, annotations = true) {
    for (const bins of Object.values(this.pools)) for (const bin of bins) bin.count = 0;
    const { camera } = this;
    camera.position.fromArray(frame.camera.position);
    camera.up.fromArray(frame.camera.up ?? [0, 1, 0]);
    camera.lookAt(...frame.camera.target);
    camera.top = frame.camera.height / 2; camera.bottom = -camera.top;
    const halfWidth = camera.top * 16 / 9;
    const shift = (0.5 - (frame.camera.centerX ?? .5)) * 2 * halfWidth;
    camera.right = halfWidth + shift; camera.left = -halfWidth + shift;
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    const glow = camera.getWorldDirection(this.glowOffset);
    glow.set(-glow.y, glow.x, glow.z).multiplyScalar(.38);

    for (const wire of frame.wires) {
      if (wire.opacity < .015) continue;
      const radius = frame.wireRadius * wire.thickness;
      const n = wire.points.length - 1;
      const valueColor = wire.bit === null ? this.unknown : this.bitColors[wire.bit];
      for (let i = 0; i < n; i++) {
        const a = wire.points[i], b = wire.points[i + 1], progress = wire.progress * n - i;
        if (progress <= 0 || wire.bit === null) this.segment(a, b, this.unknown, wire.opacity, radius);
        else if (progress >= 1) this.segment(a, b, valueColor, wire.opacity, radius);
        else {
          const middle = a.map((value, j) => value + (b[j] - value) * progress);
          this.segment(a, middle, valueColor, wire.opacity, radius);
          this.segment(middle, b, this.unknown, wire.opacity, radius);
        }
      }
    }
    let activeGlows = 0, faultGlows = 0, repairGlows = 0;
    for (const gate of frame.gates) {
      if (gate.opacity < .015) continue;
      const position = [gate.x, gate.y, gate.z];
      const unlit = frame.neutral && gate.bit === null;
      this.color.set(COLORS[unlit ? 'unknown' : gate.type]);
      if (gate.glow) {
        this.color.lerp(this.glowColors[gate.glow], gate.glow === 'fault' ? .74 : .49);
        this.showGlow(activeGlows++, position, gate.glow);
        if (gate.glow === 'fault') faultGlows++;
        else repairGlows++;
      }
      this.add(gate.type === 'MAJ' ? 'majority' : 'gate', position, [1, 1, 1], this.color, gate.opacity);
      const pinColor = unlit ? this.unknown : this.bitColors[0];
      if (gate.type === 'NAND') this.add('ring', [gate.x, gate.y + 0.267, gate.z], [0.05, 0.05, 0.05], pinColor, gate.opacity);
      if (gate.type === 'MAJ') for (const dx of MAJORITY_LAYOUT.pins) {
        this.add('node', [gate.x + dx, gate.y - .15, gate.z + .08], [.027, .027, .016], pinColor, gate.opacity);
      }
      const color = gate.bit === null ? this.unknown : this.bitColors[gate.bit];
      this.add('node', [gate.x, gate.y + 0.43, gate.z], [0.046, 0.046, 0.046], color, gate.opacity);
    }
    for (let i = activeGlows; i < this.glows.length; i++) this.glows[i].visible = false;
    for (const point of frame.terminals) this.add('node', [point.x, point.y, point.z], [0.075, 0.075, 0.075],
      point.bit === null ? this.unknown : this.bitColors[point.bit], point.opacity);

    this.slabMeshes.forEach(({ mesh, edges }, i) => {
      const box = frame.slabs[i]; mesh.visible = edges.visible = Boolean(box);
      if (!box) return;
      mesh.position.set(box.x, box.y, box.z); mesh.scale.set(box.sx, box.sy, box.sz);
      mesh.material.color.set(COLORS[frame.neutral ? 'unknown' : box.kind === 'compute' ? 'AND' : 'MAJ']);
      mesh.material.opacity = box.opacity * (.035 + .20 * box.emphasis);
      edges.position.copy(mesh.position); edges.scale.copy(mesh.scale);
      edges.material.color.set(frame.neutral ? '#89949f' : box.kind === 'compute' ? '#4a9eb8' : '#439779');
      edges.material.opacity = box.opacity * (.27 + .65 * box.emphasis);
    });
    this.bundleMeshes.forEach(({ mesh, edges }, i) => {
      const box = frame.bundles[i]; mesh.visible = edges.visible = Boolean(box);
      if (!box) return;
      mesh.position.set(box.x, box.y, box.z); mesh.scale.set(box.sx, box.sy, box.sz);
      this.color.copy(this.unknown);
      if (box.bit !== null) this.color.lerp(this.bitColors[box.bit], box.progress);
      mesh.material.color.copy(this.color); mesh.material.opacity = box.opacity * 0.16;
      edges.position.copy(mesh.position); edges.scale.copy(mesh.scale);
      edges.material.color.copy(this.color); edges.material.opacity = box.opacity * 0.43;
      if (box.emphasis > 0) {
        mesh.material.opacity += .12 * box.emphasis;
        edges.material.color.lerp(this.color.set('#a67927'), box.emphasis);
        edges.material.opacity += .48 * box.emphasis;
      }
    });
    for (const bins of Object.values(this.pools)) for (const pool of bins) {
      pool.mesh.count = pool.count;
      pool.mesh.instanceMatrix.needsUpdate = true;
      if (pool.mesh.instanceColor) pool.mesh.instanceColor.needsUpdate = true;
    }
    this.renderer.render(this.scene, camera);
    this.overlay.clearRect(0, 0, 1920, 1080);
    const project = point => new THREE.Vector3(...point).applyMatrix4(this.content.matrixWorld).project(camera);
    let textLabels = 0;
    if (annotations) for (const bit of frame.bitLabels) {
      if (bit.opacity <= 0) continue;
      const p = project(bit.at);
      this.overlay.globalAlpha = bit.opacity;
      label(this.overlay, String(bit.bit), (1 + p.x) * 960, (1 - p.y) * 540, {
        size: 31, align: 'center', mono: true, weight: 650, color: bit.bit ? '#805908' : COLORS.zero,
      });
      textLabels++;
    }
    this.overlay.globalAlpha = 1;
    if (frame.topology) {
      drawCircuitTopologies(this.overlay, frame.topology, annotations);
      if (annotations && frame.topology.opacity > 0) textLabels += 2;
    }
    if (frame.readout) {
      drawBundleReadout(this.overlay, frame.readout, point => {
        const p = project(point);
        return [(1 + p.x) * 960, (1 - p.y) * 540];
      }, annotations);
      if (annotations && frame.readout.vote > 0) textLabels++;
    }
    if (frame.reliabilityPanel) {
      drawCircuitReliability(this.overlay, frame.reliabilityPanel, annotations);
      if (annotations && frame.reliabilityPanel.gauge > 0) textLabels += frame.reliabilityPanel.chart > 0 ? 6 : 2;
    }
    this.lastCounts = { copies: frame.copies, wires: frame.wires.length, gates: frame.gates.length,
      majorityGates: frame.gates.filter(g => g.type === 'MAJ').length,
      visibleComputeGates: frame.gates.filter(g => g.type !== 'MAJ' && g.opacity === 1).length,
      visibleComputeTypes: [...new Set(frame.gates.filter(g => g.type !== 'MAJ' && g.opacity === 1).map(g => g.type))],
      wiringMix: frame.wiringMix,
      slabs: frame.slabs.length, focusWeight: frame.focusWeight, highlightedGates: frame.highlightedGates, faultGlows, repairGlows,
      topologyWires: frame.topology ? 2 * frame.topology.wiring.filter(progress => progress === 1).length : 0,
      bundleBoxes: frame.bundles.length, bundleValues: frame.bundles.map(box => ({ role: box.role, signal: box.signal, bit: box.bit })),
      inputScreenX: project(frame.inputPort).x, outputScreenX: project(frame.outputPort).x,
      view: frame.view, visibleWires: frame.wires.filter(wire => wire.opacity >= .015).length,
      readout: frame.readout && { signal: frame.readout.signal, bits: frame.readout.bits, result: frame.readout.result },
      reliabilityChart: Boolean(frame.reliabilityPanel?.chart),
      probability: frame.probability, rawErrors: frame.rawErrors, restoredErrors: frame.restoredErrors,
      decodedErrors: frame.decodedErrors, selectedBundle: frame.selectedBundle, selectedBundles: frame.selectedBundles, textLabels };
  }

  png() {
    const ctx = this.composite.getContext('2d');
    ctx.drawImage(this.canvas, 0, 0); ctx.drawImage(this.annotationCanvas, 0, 0);
    return this.composite.toDataURL('image/png');
  }

  inspect() { return { ...this.lastCounts, width: this.canvas.width, height: this.canvas.height, projection: 'orthographic' }; }

  dispose() {
    const disposed = new Set();
    this.scene.traverse(object => {
      for (const resource of [object.geometry, ...[].concat(object.material || [])]) {
        if (resource && !disposed.has(resource)) { resource.dispose(); disposed.add(resource); }
      }
    });
    for (const material of Object.values(this.glowMaterials)) if (!disposed.has(material)) material.dispose();
    this.glowTexture.dispose();
    this.renderer.dispose();
  }
}
