import * as THREE from 'three';

const COLORS = {
  background: '#f5f3ed', unknown: '#a5b0bc', zero: '#273545', one: '#e8b02e',
  AND: '#62bad2', NAND: '#b097d6', MAJ: '#79c9a7', fault: '#e59b75',
};
const OPACITIES = [0.045, 0.13, 0.3, 0.55, 0.78, 1];

function dGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.22, -0.23); shape.lineTo(0.22, -0.23); shape.lineTo(0.22, 0);
  shape.absarc(0, 0, 0.22, 0, Math.PI, false); shape.lineTo(-0.22, -0.23);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.13, bevelEnabled: false, curveSegments: 12 });
  geometry.translate(0, 0, -0.065); return geometry;
}
function majorityGeometry() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const angle = Math.PI / 3 * i, x = Math.cos(angle) * 0.28, y = Math.sin(angle) * 0.28;
    if (!i) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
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
    this.color = new THREE.Color(); this.flashColor = new THREE.Color();
    this.bitColors = [new THREE.Color(COLORS.zero), new THREE.Color(COLORS.one)];
    this.unknown = new THREE.Color(COLORS.unknown);
    this.geometries = {
      wire: new THREE.CylinderGeometry(1, 1, 1, 6),
      node: new THREE.SphereGeometry(1, 10, 7),
      gate: dGeometry(), majority: majorityGeometry(),
      ring: new THREE.TorusGeometry(1, 0.11, 6, 24),
      box: new THREE.BoxGeometry(1, 1, 1),
    };
    this.pools = {
      wire: this.pool(this.geometries.wire, 10500, false),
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
      const options = { transparent: opacity < 1, opacity, depthWrite: opacity === 1 };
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

  segment(a, b, color, opacity, radius = 0.018) {
    this.delta.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const length = this.delta.length();
    if (length < 0.00001) return;
    this.delta.multiplyScalar(1 / length);
    this.add('wire', [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
      [radius, length, radius], color, opacity, this.delta);
  }

  render(frame) {
    for (const bins of Object.values(this.pools)) for (const bin of bins) bin.count = 0;
    const { camera } = this;
    camera.position.fromArray(frame.camera.position); camera.lookAt(...frame.camera.target);
    camera.top = frame.camera.height / 2; camera.bottom = -camera.top;
    camera.right = camera.top * 16 / 9; camera.left = -camera.right;
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();

    for (const wire of frame.wires) {
      const n = wire.points.length - 1;
      const valueColor = wire.bit === null ? this.unknown : this.bitColors[wire.bit];
      for (let i = 0; i < n; i++) {
        const a = wire.points[i], b = wire.points[i + 1], progress = wire.progress * n - i;
        if (progress <= 0 || wire.bit === null) this.segment(a, b, this.unknown, wire.opacity);
        else if (progress >= 1) this.segment(a, b, valueColor, wire.opacity);
        else {
          const middle = a.map((value, j) => value + (b[j] - value) * progress);
          this.segment(a, middle, valueColor, wire.opacity); this.segment(middle, b, this.unknown, wire.opacity);
        }
      }
    }
    for (const gate of frame.gates) {
      const position = [gate.x, gate.y, gate.z];
      this.color.set(COLORS[gate.type]);
      this.add(gate.type === 'MAJ' ? 'majority' : 'gate', position, [1, 1, 1], this.color, gate.opacity);
      if (gate.type === 'NAND') this.add('ring', [gate.x, gate.y + 0.267, gate.z], [0.05, 0.05, 0.05], this.bitColors[0], gate.opacity);
      if (gate.type === 'MAJ') for (const dx of [-0.105, 0, 0.105]) {
        this.add('node', [gate.x + dx, gate.y - 0.015, gate.z + 0.08], [0.027, 0.027, 0.016], this.bitColors[0], gate.opacity);
      }
      const color = gate.bit === null ? this.unknown : this.bitColors[gate.bit];
      this.add('node', [gate.x, gate.y + 0.43, gate.z], [0.046, 0.046, 0.046], color, gate.opacity);
      if (gate.flash > 0.01) {
        this.flashColor.set(gate.type === 'MAJ' ? '#3dba8c' : COLORS.fault);
        const scale = 0.33 + gate.flash * 0.06;
        this.add('ring', [gate.x, gate.y, gate.z + 0.09], [scale, scale, scale], this.flashColor, gate.opacity * gate.flash);
      }
    }
    for (const point of frame.terminals) this.add('node', [point.x, point.y, point.z], [0.075, 0.075, 0.075],
      point.bit === null ? this.unknown : this.bitColors[point.bit], point.opacity);

    this.slabMeshes.forEach(({ mesh, edges }, i) => {
      const box = frame.slabs[i]; mesh.visible = edges.visible = Boolean(box);
      if (!box) return;
      mesh.position.set(box.x, box.y, box.z); mesh.scale.set(box.sx, box.sy, box.sz);
      mesh.material.color.set(COLORS[box.kind === 'compute' ? 'AND' : 'MAJ']); mesh.material.opacity = box.opacity * 0.026;
      edges.position.copy(mesh.position); edges.scale.copy(mesh.scale);
      edges.material.color.set(box.kind === 'compute' ? '#8bb7c8' : '#81baa2'); edges.material.opacity = box.opacity * 0.2;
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
    });
    for (const bins of Object.values(this.pools)) for (const pool of bins) {
      pool.mesh.count = pool.count;
      pool.mesh.instanceMatrix.needsUpdate = true;
      if (pool.mesh.instanceColor) pool.mesh.instanceColor.needsUpdate = true;
    }
    this.renderer.render(this.scene, camera);
    this.overlay.clearRect(0, 0, 1920, 1080);
    const screenX = point => new THREE.Vector3(...point).applyMatrix4(this.content.matrixWorld).project(camera).x;
    this.lastCounts = { copies: frame.copies, wires: frame.wires.length, gates: frame.gates.length,
      majorityGates: frame.gates.filter(g => g.type === 'MAJ').length,
      visibleComputeGates: frame.gates.filter(g => g.type !== 'MAJ' && g.opacity === 1).length,
      visibleComputeTypes: [...new Set(frame.gates.filter(g => g.type !== 'MAJ' && g.opacity === 1).map(g => g.type))],
      wiringMix: frame.wiringMix,
      slabs: frame.slabs.length, focusWeight: frame.focusWeight, highlightedGates: frame.highlightedGates,
      bundleBoxes: frame.bundles.length, bundleValues: frame.bundles.map(box => ({ role: box.role, signal: box.signal, bit: box.bit })),
      inputScreenX: screenX(frame.inputPort), outputScreenX: screenX(frame.outputPort),
      probability: frame.probability, rawErrors: frame.rawErrors, restoredErrors: frame.restoredErrors,
      decodedErrors: frame.decodedErrors, selectedBundle: frame.selectedBundle, selectedBundles: frame.selectedBundles, textLabels: 0 };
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
    this.renderer.dispose();
  }
}
