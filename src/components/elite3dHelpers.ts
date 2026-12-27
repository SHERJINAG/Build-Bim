import * as THREE from 'three';
import type { BimProject } from '../bim/types';
import {
  computeSolarStudyState,
  type SnagPin,
  type SolarSeason,
  type SolarStudyState,
} from '../bim/eliteEngineering';

const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();

/**
 * Builds an efficient InstancedMesh 3D Rebar Cage overlay showing Fe500/Fe550
 * longitudinal bars, column/beam stirrups, footing bottom mesh mats, and slab grids.
 */
export function buildRebarXrayGroup(
  project: BimProject,
  isSoftwareGl: boolean
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'elite-rebar-xray-group';

  const barMatrices: THREE.Matrix4[] = [];
  const stirrupMatrices: THREE.Matrix4[] = [];
  const meshMatrices: THREE.Matrix4[] = [];

  const pushBox = (
    list: THREE.Matrix4[],
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    rotY = 0
  ) => {
    _pos.set(x, y, z);
    _euler.set(0, rotY, 0);
    _quat.setFromEuler(_euler);
    _scale.set(Math.max(0.014, sx), Math.max(0.014, sy), Math.max(0.014, sz));
    _mat4.compose(_pos, _quat, _scale);
    list.push(_mat4.clone());
  };

  for (const el of project.elements) {
    const [cx, by, cz] = el.position;
    const [w, h, d] = el.dimensions;

    if (el.category === 'column') {
      const ox = Math.max(0.06, w / 2 - 0.045);
      const oz = Math.max(0.06, d / 2 - 0.045);
      // 4 corner vertical main bars (+ lap projection above slab)
      const lap = isSoftwareGl ? 0.35 : 0.48;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          pushBox(
            barMatrices,
            cx + sx * ox,
            by + (h + lap) / 2,
            cz + sz * oz,
            0.024,
            h + lap,
            0.024,
            el.rotationY
          );
        }
      }
      // Mid bars on wide columns
      if (w >= 0.35 && !isSoftwareGl) {
        pushBox(barMatrices, cx, by + h / 2, cz - oz, 0.022, h, 0.022);
        pushBox(barMatrices, cx, by + h / 2, cz + oz, 0.022, h, 0.022);
      }
      // Closed lateral ties / stirrups
      const tieStep = isSoftwareGl ? 0.48 : 0.28;
      const tieCount = Math.max(3, Math.floor(h / tieStep));
      for (let i = 0; i <= tieCount; i++) {
        const ty = by + 0.1 + (i * (h - 0.2)) / Math.max(1, tieCount);
        pushBox(stirrupMatrices, cx, ty, cz - oz, ox * 2 + 0.015, 0.016, 0.016);
        pushBox(stirrupMatrices, cx, ty, cz + oz, ox * 2 + 0.015, 0.016, 0.016);
        pushBox(stirrupMatrices, cx - ox, ty, cz, 0.016, 0.016, oz * 2 + 0.015);
        pushBox(stirrupMatrices, cx + ox, ty, cz, 0.016, 0.016, oz * 2 + 0.015);
      }
    } else if (el.category === 'beam') {
      const spanX = w >= d;
      const spanLen = Math.max(w, d);
      const halfTrans = Math.max(0.05, Math.min(w, d) / 2 - 0.04);
      const topY = by + h - 0.04;
      const botY = by + 0.04;
      for (const side of [-1, 1]) {
        if (spanX) {
          pushBox(barMatrices, cx, topY, cz + side * halfTrans, spanLen, 0.022, 0.022);
          pushBox(barMatrices, cx, botY, cz + side * halfTrans, spanLen, 0.022, 0.022);
        } else {
          pushBox(barMatrices, cx + side * halfTrans, topY, cz, 0.022, 0.022, spanLen);
          pushBox(barMatrices, cx + side * halfTrans, botY, cz, 0.022, 0.022, spanLen);
        }
      }
      // Beam shear stirrups
      const stStep = isSoftwareGl ? 0.85 : 0.45;
      const stCount = Math.min(18, Math.max(2, Math.floor(spanLen / stStep)));
      for (let i = 0; i <= stCount; i++) {
        const offset = -spanLen / 2 + 0.12 + (i * Math.max(0.1, spanLen - 0.24)) / Math.max(1, stCount);
        if (spanX) {
          pushBox(stirrupMatrices, cx + offset, by + h / 2, cz, 0.014, h - 0.06, halfTrans * 2);
        } else {
          pushBox(stirrupMatrices, cx, by + h / 2, cz + offset, halfTrans * 2, h - 0.06, 0.014);
        }
      }
    } else if (el.category === 'footing') {
      const step = isSoftwareGl ? 0.42 : 0.24;
      const nx = Math.min(8, Math.max(3, Math.floor((w - 0.12) / step)));
      const nz = Math.min(8, Math.max(3, Math.floor((d - 0.12) / step)));
      const matY = by + 0.08;
      for (let i = 0; i <= nx; i++) {
        const px = cx - w / 2 + 0.08 + (i * Math.max(0.1, w - 0.16)) / nx;
        pushBox(meshMatrices, px, matY, cz, 0.018, 0.018, d - 0.14);
      }
      for (let j = 0; j <= nz; j++) {
        const pz = cz - d / 2 + 0.08 + (j * Math.max(0.1, d - 0.16)) / nz;
        pushBox(meshMatrices, cx, matY + 0.018, pz, w - 0.14, 0.018, 0.018);
      }
    } else if (el.category === 'slab' && el.floorLevel !== 99) {
      const step = isSoftwareGl ? 1.35 : 0.72;
      const nx = Math.min(14, Math.max(3, Math.floor(w / step)));
      const nz = Math.min(14, Math.max(3, Math.floor(d / step)));
      const gridY = by + h * 0.45;
      for (let i = 0; i <= nx; i++) {
        const px = cx - w / 2 + 0.12 + (i * Math.max(0.2, w - 0.24)) / nx;
        pushBox(meshMatrices, px, gridY, cz, 0.015, 0.015, d - 0.22);
      }
      for (let j = 0; j <= nz; j++) {
        const pz = cz - d / 2 + 0.12 + (j * Math.max(0.2, d - 0.24)) / nz;
        pushBox(meshMatrices, cx, gridY + 0.015, pz, w - 0.22, 0.015, 0.015);
      }
    }
  }

  const unitBox = new THREE.BoxGeometry(1, 1, 1);

  if (barMatrices.length > 0) {
    const mainMat = new THREE.MeshStandardMaterial({
      color: '#B91C1C', // Crimson Fe500 TMT main bars
      metalness: 0.72,
      roughness: 0.34,
      emissive: '#7F1D1D',
      emissiveIntensity: 0.18,
    });
    const inst = new THREE.InstancedMesh(unitBox, mainMat, barMatrices.length);
    barMatrices.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.userData = { isRebarOverlay: true };
    group.add(inst);
  }

  if (stirrupMatrices.length > 0) {
    const tieMat = new THREE.MeshStandardMaterial({
      color: '#EA580C', // Burnt orange stirrup hoops
      metalness: 0.65,
      roughness: 0.38,
    });
    const inst = new THREE.InstancedMesh(unitBox, tieMat, stirrupMatrices.length);
    stirrupMatrices.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.userData = { isRebarOverlay: true };
    group.add(inst);
  }

  if (meshMatrices.length > 0) {
    const gridMat = new THREE.MeshStandardMaterial({
      color: '#0284C7', // Steel blue slab/footing mesh
      metalness: 0.6,
      roughness: 0.42,
    });
    const inst = new THREE.InstancedMesh(unitBox, gridMat, meshMatrices.length);
    meshMatrices.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.userData = { isRebarOverlay: true };
    group.add(inst);
  }

  return group;
}

/**
 * Builds crisp numbered 3D snag pin markers colored by status.
 */
export function buildSnagPinMarkers(
  pins: SnagPin[],
  floorFilter: number | 'all'
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'elite-snag-pins';

  const statusColor = (status: SnagPin['status']) =>
    status === 'fixed' ? '#10B981' : status === 'in_progress' ? '#F59E0B' : '#EF4444';

  for (const pin of pins) {
    if (floorFilter !== 'all' && pin.floorLevel !== floorFilter) continue;

    const pinRoot = new THREE.Group();
    pinRoot.position.set(pin.position[0], pin.position[1], pin.position[2]);
    pinRoot.userData = { snagPinId: pin.id };

    const col = statusColor(pin.status);
    const stemMat = new THREE.MeshStandardMaterial({ color: '#1E293B', metalness: 0.6, roughness: 0.35 });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.018, 0.92, 8), stemMat);
    stem.position.y = 0.46;
    pinRoot.add(stem);

    const headMat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 0.4,
      roughness: 0.25,
      metalness: 0.2,
    });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), headMat);
    head.position.y = 1.02;
    pinRoot.add(head);

    // Number sprite badge
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(32, 32, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(pin.number), 32, 33);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
    sprite.scale.set(0.68, 0.68, 1);
    sprite.position.y = 1.48;
    sprite.renderOrder = 20;
    pinRoot.add(sprite);

    const baseRing = new THREE.Mesh(
      new THREE.RingGeometry(0.16, 0.28, 16),
      new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
    );
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.03;
    pinRoot.add(baseRing);

    group.add(pinRoot);
  }

  return group;
}

/**
 * Builds the Solar Path sky arc curve + current glowing sun orb for shadow studies.
 */
export function buildSunPathArc(
  radiusM: number,
  latitudeDeg: number,
  season: SolarSeason,
  solarState: SolarStudyState
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'elite-sun-path-arc';

  const arcPts: THREE.Vector3[] = [];
  for (let h = 5; h <= 19.5; h += 0.5) {
    const s = computeSolarStudyState({ latitudeDeg, season, hour: h });
    if (s.sunDir[1] < -0.04) continue;
    arcPts.push(new THREE.Vector3(s.sunDir[0] * radiusM, Math.max(0.2, s.sunDir[1] * radiusM), s.sunDir[2] * radiusM));
  }

  if (arcPts.length >= 2) {
    const curveGeo = new THREE.BufferGeometry().setFromPoints(arcPts);
    const curveMat = new THREE.LineDashedMaterial({
      color: '#F59E0B',
      dashSize: 0.75,
      gapSize: 0.45,
      transparent: true,
      opacity: 0.78,
    });
    const line = new THREE.Line(curveGeo, curveMat);
    line.computeLineDistances();
    group.add(line);
  }

  // Compass base ring
  const ringPts: THREE.Vector3[] = [];
  for (let a = 0; a <= 64; a++) {
    const theta = (a / 64) * Math.PI * 2;
    ringPts.push(new THREE.Vector3(Math.cos(theta) * radiusM, 0.14, Math.sin(theta) * radiusM));
  }
  const ringLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(ringPts),
    new THREE.LineBasicMaterial({ color: '#94A3B8', transparent: true, opacity: 0.35 })
  );
  group.add(ringLine);

  // Active Sun Orb
  const sunPos = new THREE.Vector3(
    solarState.sunDir[0] * radiusM,
    Math.max(0.6, solarState.sunDir[1] * radiusM),
    solarState.sunDir[2] * radiusM
  );
  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(Math.max(0.55, radiusM * 0.045), 16, 12),
    new THREE.MeshBasicMaterial({ color: solarState.elevationDeg > 0 ? '#FBBF24' : '#64748B' })
  );
  orb.position.copy(sunPos);
  group.add(orb);

  // Sun ray vector line to plot center
  const rayGeo = new THREE.BufferGeometry().setFromPoints([
    sunPos,
    new THREE.Vector3(0, 1.0, 0),
  ]);
  const rayLine = new THREE.Line(
    rayGeo,
    new THREE.LineBasicMaterial({ color: '#F59E0B', transparent: true, opacity: 0.32 })
  );
  group.add(rayLine);

  return group;
}

/**
 * Builds subtle framed section-cut plane indicator sheets for X and Z slices.
 */
export function buildSectionPlaneIndicator(
  axis: 'x' | 'z',
  coordM: number,
  widthM: number,
  heightM: number,
  depthM: number
): THREE.Group {
  const group = new THREE.Group();
  const color = axis === 'x' ? '#0EA5E9' : '#8B5CF6';
  const spanA = axis === 'x' ? depthM : widthM;
  const planeGeo = new THREE.PlaneGeometry(spanA, heightM);
  const planeMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(planeGeo, planeMat);
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(planeGeo),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.68 })
  );
  mesh.add(edges);
  if (axis === 'x') {
    mesh.rotation.y = Math.PI / 2;
    mesh.position.set(coordM, heightM / 2, 0);
  } else {
    mesh.position.set(0, heightM / 2, coordM);
  }
  group.add(mesh);
  return group;
}
