import * as THREE from 'three';
import type { BimProject } from './types';

export interface SolarPanelPlacement {
  id: string;
  position: [number, number, number]; // world center of panel face
  widthM: number;
  depthM: number;
  tiltRad: number;
  row: number;
  col: number;
  ratedWp: number;
}

export interface SolarOverlayLayout {
  panelCount: number;
  capacityKw: number;
  dailyGenKwh: number;
  annualGenKwh: number;
  annualSavingsInr: number;
  co2OffsetTonsPerYear: number;
  roofAreaSqm: number;
  panelAreaSqm: number;
  roofCoveragePct: number;
  estimatedCostInr: number;
  paybackYears: number;
  inverterRatingKw: number;
  tiltDeg: number;
  panels: SolarPanelPlacement[];
  inverterPos: [number, number, number] | null;
  roofTopY: number;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number } | null;
}

const PANEL_W = 1.13; // standard 540Wp half-cut monocrystalline width (m)
const PANEL_D = 1.72; // length along tilt (m)
const PANEL_WP = 540;
const PANEL_GAP_X = 0.08;
const ROW_PITCH_Z = 2.25; // prevents inter-row winter shading

/**
 * Pure calculation: derives a realistic, obstruction-free rooftop solar PV
 * array layout and live energy / financial KPIs from the BIM geometry.
 */
export function computeSolarOverlayLayout(
  project: BimProject,
  latitudeDeg = 13.08,
  tiltDegOverride?: number
): SolarOverlayLayout {
  const empty: SolarOverlayLayout = {
    panelCount: 0,
    capacityKw: 0,
    dailyGenKwh: 0,
    annualGenKwh: 0,
    annualSavingsInr: 0,
    co2OffsetTonsPerYear: 0,
    roofAreaSqm: 0,
    panelAreaSqm: 0,
    roofCoveragePct: 0,
    estimatedCostInr: 0,
    paybackYears: 0,
    inverterRatingKw: 0,
    tiltDeg: 14,
    panels: [],
    inverterPos: null,
    roofTopY: 0,
    bounds: null,
  };

  // Pick the highest structural slab or roof deck (in BuildBIM AI, floorLevel=99 is Terrace/Roof and position[1] is the bottom face)
  const roofCandidates = project.elements.filter(
    (e) =>
      (e.category === 'slab' || e.category === 'roof') &&
      e.dimensions[0] >= 3.0 &&
      e.dimensions[2] >= 3.0 &&
      !e.name.toLowerCase().includes('waterproof') &&
      !e.name.toLowerCase().includes('ground plinth') &&
      !e.name.toLowerCase().includes('paver')
  );
  if (roofCandidates.length === 0) return empty;

  const terraceCandidates = roofCandidates.filter((e) => e.floorLevel === 99);
  const candidatePool = terraceCandidates.length > 0 ? terraceCandidates : roofCandidates;

  let maxTopY = -Infinity;
  for (const el of candidatePool) {
    const topY = el.position[1] + el.dimensions[1];
    if (topY > maxTopY) maxTopY = topY;
  }

  // Group top-level slabs within 0.65m of highest roof surface
  const topSlabs = candidatePool.filter(
    (el) => maxTopY - (el.position[1] + el.dimensions[1]) <= 0.65
  );
  const primary = topSlabs.reduce((best, cur) =>
    cur.dimensions[0] * cur.dimensions[2] > best.dimensions[0] * best.dimensions[2] ? cur : best
  );

  const roofTopY = primary.position[1] + primary.dimensions[1];
  const setback = 0.65; // clear parapet walls & maintenance walkway
  const minX = primary.position[0] - primary.dimensions[0] / 2 + setback;
  const maxX = primary.position[0] + primary.dimensions[0] / 2 - setback;
  const minZ = primary.position[2] - primary.dimensions[2] / 2 + setback;
  const maxZ = primary.position[2] + primary.dimensions[2] / 2 - setback;

  const roofAreaSqm = Number((primary.dimensions[0] * primary.dimensions[2]).toFixed(1));
  if (maxX - minX < PANEL_W || maxZ - minZ < PANEL_D) return { ...empty, roofAreaSqm, roofTopY };

  // Detect obstructions sitting on or piercing through the roof deck (tanks, headroom, HVAC, parapets)
  const obstructions = project.elements.filter((e) => {
    if (e.bimId === primary.bimId) return false;
    const isObsCat =
      e.category === 'tank' ||
      e.category === 'stair' ||
      e.category === 'ac_unit' ||
      e.category === 'wall' ||
      e.category === 'parapet' ||
      (e.category === 'roof' && e.dimensions[1] >= 0.6);
    if (!isObsCat) return false;
    const btmY = e.position[1];
    const topY = e.position[1] + e.dimensions[1];
    return topY > roofTopY + 0.15 && btmY <= roofTopY + 0.85;
  });

  const absLat = Math.max(8, Math.min(35, Math.abs(latitudeDeg)));
  const tiltDeg = Math.round(tiltDegOverride ?? Math.max(10, Math.min(24, absLat * 0.92)));
  const tiltRad = (tiltDeg * Math.PI) / 180;
  const projDepth = PANEL_D * Math.cos(tiltRad);

  const usableW = maxX - minX;
  const usableD = maxZ - minZ;

  const numCols = Math.max(0, Math.floor((usableW + PANEL_GAP_X) / (PANEL_W + PANEL_GAP_X)));
  const numRows = Math.max(0, Math.floor((usableD - projDepth) / ROW_PITCH_Z) + 1);

  const gridW = numCols * PANEL_W + Math.max(0, numCols - 1) * PANEL_GAP_X;
  const gridD = (numRows - 1) * ROW_PITCH_Z + projDepth;
  const startX = (minX + maxX) / 2 - gridW / 2 + PANEL_W / 2;
  const startZ = (minZ + maxZ) / 2 - gridD / 2 + projDepth / 2;

  const panels: SolarPanelPlacement[] = [];
  const obsMargin = 0.3;

  for (let r = 0; r < numRows; r++) {
    for (let c = 0; c < numCols; c++) {
      const px = startX + c * (PANEL_W + PANEL_GAP_X);
      const pz = startZ + r * ROW_PITCH_Z;

      const blocked = obstructions.some((ob) => {
        const ox1 = ob.position[0] - ob.dimensions[0] / 2 - obsMargin;
        const ox2 = ob.position[0] + ob.dimensions[0] / 2 + obsMargin;
        const oz1 = ob.position[2] - ob.dimensions[2] / 2 - obsMargin;
        const oz2 = ob.position[2] + ob.dimensions[2] / 2 + obsMargin;
        return (
          px + PANEL_W / 2 > ox1 &&
          px - PANEL_W / 2 < ox2 &&
          pz + projDepth / 2 > oz1 &&
          pz - projDepth / 2 < oz2
        );
      });
      if (blocked) continue;

      const mountCenterY = roofTopY + 0.42 + (PANEL_D * Math.sin(tiltRad)) / 2;
      panels.push({
        id: `PV-R${r + 1}C${c + 1}`,
        position: [Number(px.toFixed(3)), Number(mountCenterY.toFixed(3)), Number(pz.toFixed(3))],
        widthM: PANEL_W,
        depthM: PANEL_D,
        tiltRad,
        row: r + 1,
        col: c + 1,
        ratedWp: PANEL_WP,
      });
    }
  }

  // Fallback: if obstructions blocked everything on a tight roof, leave at least a clean compact row near the rear edge
  const capacityKw = Number(((panels.length * PANEL_WP) / 1000).toFixed(2));
  const peakSunHours = 5.1; // typical India / tropical rooftop insolation
  const performanceRatio = 0.81; // inverter + thermal + wiring losses
  const dailyGenKwh = Number((capacityKw * peakSunHours * performanceRatio).toFixed(1));
  const annualGenKwh = Math.round(dailyGenKwh * 365);
  const tariffInr = 7.5;
  const annualSavingsInr = Math.round(annualGenKwh * tariffInr);
  const co2OffsetTonsPerYear = Number(((annualGenKwh * 0.82) / 1000).toFixed(2));
  const panelAreaSqm = Number((panels.length * PANEL_W * PANEL_D).toFixed(1));
  const roofCoveragePct = roofAreaSqm > 0 ? Math.min(100, Math.round((panelAreaSqm / roofAreaSqm) * 100)) : 0;
  const estimatedCostInr = Math.round(capacityKw * 52000);
  const paybackYears = annualSavingsInr > 0 ? Number((estimatedCostInr / annualSavingsInr).toFixed(1)) : 0;
  const inverterRatingKw = capacityKw > 0 ? Math.max(1, Math.ceil(capacityKw)) : 0;

  const inverterPos: [number, number, number] | null =
    panels.length > 0
      ? [Number((maxX - 0.35).toFixed(2)), Number((roofTopY + 0.55).toFixed(2)), Number((minZ + 0.35).toFixed(2))]
      : null;

  return {
    panelCount: panels.length,
    capacityKw,
    dailyGenKwh,
    annualGenKwh,
    annualSavingsInr,
    co2OffsetTonsPerYear,
    roofAreaSqm,
    panelAreaSqm,
    roofCoveragePct,
    estimatedCostInr,
    paybackYears,
    inverterRatingKw,
    tiltDeg,
    panels,
    inverterPos,
    roofTopY,
    bounds: { minX, maxX, minZ, maxZ },
  };
}

let cachedCellTexture: THREE.CanvasTexture | null = null;

function getSolarCellTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (cachedCellTexture) return cachedCellTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Deep monocrystalline silicon cell background
  ctx.fillStyle = '#0B1A3A';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const cols = 6;
  const rows = 10;
  const cw = canvas.width / cols;
  const rh = canvas.height / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const grad = ctx.createLinearGradient(c * cw, r * rh, (c + 1) * cw, (r + 1) * rh);
      grad.addColorStop(0, '#0F2557');
      grad.addColorStop(0.5, '#13306E');
      grad.addColorStop(1, '#0C1F48');
      ctx.fillStyle = grad;
      ctx.fillRect(c * cw + 2, r * rh + 2, cw - 4, rh - 4);

      // Subtle silver micro-busbars
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.32)';
      ctx.lineWidth = 0.8;
      for (const frac of [0.22, 0.5, 0.78]) {
        const bx = c * cw + cw * frac;
        ctx.beginPath();
        ctx.moveTo(bx, r * rh + 2);
        ctx.lineTo(bx, (r + 1) * rh - 2);
        ctx.stroke();
      }
    }
  }

  // White backsheet border gaps
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  for (let c = 1; c < cols; c++) {
    ctx.beginPath();
    ctx.moveTo(c * cw, 0);
    ctx.lineTo(c * cw, canvas.height);
    ctx.stroke();
  }
  for (let r = 1; r < rows; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * rh);
    ctx.lineTo(canvas.width, r * rh);
    ctx.stroke();
  }

  // Subtle corner diamond cutouts (classic mono cells)
  ctx.fillStyle = '#CBD5E1';
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      ctx.beginPath();
      ctx.moveTo(c * cw, r * rh - 3);
      ctx.lineTo(c * cw + 3, r * rh);
      ctx.lineTo(c * cw, r * rh + 3);
      ctx.lineTo(c * cw - 3, r * rh);
      ctx.closePath();
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cachedCellTexture = tex;
  return tex;
}

/**
 * Builds the Three.js group containing realistic tilted PV panels,
 * aluminum frames, galvanized mounting rails/struts, and inverter combiner box.
 */
export function buildSolarOverlay3DGroup(layout: SolarOverlayLayout): THREE.Group {
  const group = new THREE.Group();
  group.name = 'solarPanelOverlayGroup';
  group.userData = { solarOverlay: true, excludeFromExport: false };

  if (layout.panels.length === 0) return group;

  const cellTex = getSolarCellTexture();
  const pvMat = new THREE.MeshStandardMaterial({
    color: cellTex ? '#FFFFFF' : '#102A63',
    ...(cellTex ? { map: cellTex } : {}),
    metalness: 0.62,
    roughness: 0.18,
    emissive: new THREE.Color('#0C2350'),
    emissiveIntensity: 0.16,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: '#CBD5E1',
    metalness: 0.85,
    roughness: 0.25,
  });
  const railMat = new THREE.MeshStandardMaterial({
    color: '#64748B',
    metalness: 0.78,
    roughness: 0.35,
  });
  const footMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    metalness: 0.5,
    roughness: 0.55,
  });

  const panelGeo = new THREE.BoxGeometry(PANEL_W - 0.05, 0.018, PANEL_D - 0.05);
  const frameTopGeo = new THREE.BoxGeometry(PANEL_W, 0.04, 0.032);
  const frameSideGeo = new THREE.BoxGeometry(0.032, 0.04, PANEL_D);
  const railGeo = new THREE.BoxGeometry(PANEL_W + 0.04, 0.035, 0.04);
  const legBaseGeo = new THREE.BoxGeometry(0.14, 0.04, 0.14);

  for (const p of layout.panels) {
    const unit = new THREE.Group();
    unit.position.set(p.position[0], p.position[1], p.position[2]);

    const tilted = new THREE.Group();
    tilted.rotation.x = p.tiltRad;

    const glass = new THREE.Mesh(panelGeo, pvMat);
    glass.position.y = 0.008;
    glass.castShadow = true;
    glass.receiveShadow = true;
    tilted.add(glass);

    // Anodized aluminum perimeter frame
    const topBar = new THREE.Mesh(frameTopGeo, frameMat);
    topBar.position.set(0, 0, -PANEL_D / 2 + 0.016);
    const botBar = new THREE.Mesh(frameTopGeo, frameMat);
    botBar.position.set(0, 0, PANEL_D / 2 - 0.016);
    const leftBar = new THREE.Mesh(frameSideGeo, frameMat);
    leftBar.position.set(-PANEL_W / 2 + 0.016, 0, 0);
    const rightBar = new THREE.Mesh(frameSideGeo, frameMat);
    rightBar.position.set(PANEL_W / 2 - 0.016, 0, 0);
    tilted.add(topBar, botBar, leftBar, rightBar);

    // Under-module mounting rails
    const railBack = new THREE.Mesh(railGeo, railMat);
    railBack.position.set(0, -0.032, -PANEL_D * 0.28);
    const railFront = new THREE.Mesh(railGeo, railMat);
    railFront.position.set(0, -0.032, PANEL_D * 0.28);
    tilted.add(railBack, railFront);

    unit.add(tilted);

    // Vertical galvanized support legs anchored to roof top slab
    const roofLocalY = layout.roofTopY - p.position[1];
    const dz = PANEL_D * 0.28 * Math.cos(p.tiltRad);
    const dyBack = PANEL_D * 0.28 * Math.sin(p.tiltRad);
    const legSpecs = [
      { x: -PANEL_W * 0.34, z: -dz, topY: dyBack - 0.03 },
      { x: PANEL_W * 0.34, z: -dz, topY: dyBack - 0.03 },
      { x: -PANEL_W * 0.34, z: dz, topY: -dyBack - 0.03 },
      { x: PANEL_W * 0.34, z: dz, topY: -dyBack - 0.03 },
    ];
    for (const ls of legSpecs) {
      const h = Math.max(0.08, ls.topY - roofLocalY);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.038, h, 0.038), railMat);
      leg.position.set(ls.x, roofLocalY + h / 2, ls.z);
      unit.add(leg);

      const foot = new THREE.Mesh(legBaseGeo, footMat);
      foot.position.set(ls.x, roofLocalY + 0.02, ls.z);
      unit.add(foot);
    }

    group.add(unit);
  }

  // Rooftop DC String Inverter + Combiner Box
  if (layout.inverterPos) {
    const invGroup = new THREE.Group();
    invGroup.position.set(layout.inverterPos[0], layout.roofTopY, layout.inverterPos[2]);

    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.65, 0.06), footMat);
    stand.position.set(0, 0.325, -0.14);
    invGroup.add(stand);

    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.52, 0.18),
      new THREE.MeshStandardMaterial({ color: '#F1F5F9', roughness: 0.35, metalness: 0.25 })
    );
    chassis.position.set(0, 0.68, 0);
    chassis.castShadow = true;
    invGroup.add(chassis);

    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.11, 0.015),
      new THREE.MeshStandardMaterial({
        color: '#0EA5E9',
        emissive: new THREE.Color('#0284C7'),
        emissiveIntensity: 0.75,
        roughness: 0.2,
      })
    );
    screen.position.set(0, 0.76, 0.095);
    invGroup.add(screen);

    const accentStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.04, 0.01),
      new THREE.MeshStandardMaterial({ color: '#10B981', emissive: '#059669', emissiveIntensity: 0.4 })
    );
    accentStrip.position.set(0, 0.54, 0.092);
    invGroup.add(accentStrip);

    group.add(invGroup);
  }

  return group;
}
