import { createDefaultFloorConfigs, generateProjectFromSpec } from './generator';
import { extractBBS, extractBOQ, extractQuantities } from './quantities';
import { extractConstructionPlan } from './constructionPlan';
import type {
  BbsRow,
  BimElement,
  BimProject,
  BoqItem,
  ClashIssue,
  ConstructionPlan,
  ProjectSpec,
  QuantityItem,
} from './types';

// ── 1. PBR Material Finish Swapper ───────────────────────────────────────────

export type PbrFinishId =
  | 'default'
  | 'vitrified'
  | 'marble'
  | 'granite'
  | 'exposed_concrete'
  | 'timber'
  | 'fluted_glass';

export interface PbrFinishPreset {
  id: PbrFinishId;
  label: string;
  shortLabel: string;
  swatchHex: string;
  floorColor: string;
  wallColor: string;
  facadeColor: string;
  roughness: number;
  metalness: number;
  description: string;
}

export const PBR_FINISH_PRESETS: PbrFinishPreset[] = [
  {
    id: 'default',
    label: 'Original Spec',
    shortLabel: 'Original',
    swatchHex: '#E8DFCA',
    floorColor: '#E5E7EB',
    wallColor: '#F4EDE4',
    facadeColor: '#B45339',
    roughness: 0.72,
    metalness: 0.04,
    description: 'Project paint & material specification',
  },
  {
    id: 'vitrified',
    label: 'Vitrified Tile',
    shortLabel: 'Vitrified',
    swatchHex: '#ECE8E1',
    floorColor: '#F0ECE4',
    wallColor: '#F8F7F4',
    facadeColor: '#D6D3CD',
    roughness: 0.24,
    metalness: 0.06,
    description: 'Double-charged matte-gloss porcelain tile',
  },
  {
    id: 'marble',
    label: 'Italian Marble',
    shortLabel: 'Marble',
    swatchHex: '#F3F1EC',
    floorColor: '#F6F4EF',
    wallColor: '#FAF9F6',
    facadeColor: '#C5B399',
    roughness: 0.14,
    metalness: 0.08,
    description: 'Polished Calacatta honed stone & bronze trim',
  },
  {
    id: 'granite',
    label: 'Absolute Granite',
    shortLabel: 'Granite',
    swatchHex: '#3B4048',
    floorColor: '#4B525C',
    wallColor: '#E2E8F0',
    facadeColor: '#272C33',
    roughness: 0.18,
    metalness: 0.14,
    description: 'Flamed & honed Sadarahalli dark granite',
  },
  {
    id: 'exposed_concrete',
    label: 'Exposed Concrete',
    shortLabel: 'Concrete',
    swatchHex: '#94A3B8',
    floorColor: '#8B95A1',
    wallColor: '#A3ACB6',
    facadeColor: '#64748B',
    roughness: 0.86,
    metalness: 0.02,
    description: 'Architectural board-formed Brutalist RCC',
  },
  {
    id: 'timber',
    label: 'Warm Timber',
    shortLabel: 'Timber',
    swatchHex: '#9A6338',
    floorColor: '#A47148',
    wallColor: '#F3E9DC',
    facadeColor: '#7C4A21',
    roughness: 0.62,
    metalness: 0.04,
    description: 'Burma teak soffits, louvers & engineered oak',
  },
  {
    id: 'fluted_glass',
    label: 'Fluted Glass',
    shortLabel: 'Glass',
    swatchHex: '#99C7DB',
    floorColor: '#DCE8EE',
    wallColor: '#EDF4F8',
    facadeColor: '#3B82A6',
    roughness: 0.12,
    metalness: 0.28,
    description: 'Low-iron architectural fluted curtain glazing',
  },
];

export function getPbrFinishPreset(id: PbrFinishId): PbrFinishPreset {
  return PBR_FINISH_PRESETS.find((p) => p.id === id) ?? PBR_FINISH_PRESETS[0];
}

// ── 2. Sun Path & Shadow Study Dial ──────────────────────────────────────────

export type SolarSeason = 'summer' | 'equinox' | 'winter';

export interface SolarStudyInput {
  latitudeDeg: number; // -60..+60 (positive = Northern Hemisphere, e.g., 13.08 Chennai)
  season: SolarSeason;
  hour: number; // 0..24 local solar time
}

export interface SolarStudyState {
  azimuthDeg: number; // 0=North, 90=East, 180=South, 270=West
  elevationDeg: number; // -90..90 above horizon
  sunDir: [number, number, number]; // unit vector [x=East, y=Up, z=South]
  daylightFactor: number; // 0..1
  heatAdvisory: string;
  label: string;
}

const SEASON_DECLINATION_DEG: Record<SolarSeason, number> = {
  summer: 23.44,
  equinox: 0,
  winter: -23.44,
};

const SEASON_LABEL: Record<SolarSeason, string> = {
  summer: 'Summer Solstice (Jun 21)',
  equinox: 'Equinox (Mar/Sep 21)',
  winter: 'Winter Solstice (Dec 21)',
};

export function computeSolarStudyState(input: SolarStudyInput): SolarStudyState {
  const latDeg = Math.max(-60, Math.min(60, input.latitudeDeg));
  const hour = Math.max(0, Math.min(24, input.hour));
  const declDeg = SEASON_DECLINATION_DEG[input.season];

  const lat = (latDeg * Math.PI) / 180;
  const decl = (declDeg * Math.PI) / 180;
  // Hour angle: negative before noon (East), positive afternoon (West)
  const hDeg = (hour - 12) * 15;
  const h = (hDeg * Math.PI) / 180;

  const sinEl = Math.max(
    -1,
    Math.min(1, Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(h))
  );
  const el = Math.asin(sinEl);
  const cosEl = Math.max(1e-4, Math.cos(el));

  const cosAz = (Math.sin(decl) - Math.sin(lat) * Math.sin(el)) / (Math.cos(lat) * cosEl);
  const clampedCosAz = Math.max(-1, Math.min(1, cosAz));
  let azDeg = (Math.acos(clampedCosAz) * 180) / Math.PI;
  if (hDeg > 0) azDeg = 360 - azDeg; // Afternoon in West

  const azRad = (azDeg * Math.PI) / 180;
  const sunX = Number((cosEl * Math.sin(azRad)).toFixed(4)); // +X = East
  const sunY = Number(sinEl.toFixed(4)); // +Y = Up
  const sunZ = Number((-cosEl * Math.cos(azRad)).toFixed(4)); // +Z = South (scene front)

  const elevationDeg = Number(((el * 180) / Math.PI).toFixed(1));
  const azimuthDeg = Number(azDeg.toFixed(1));
  const daylightFactor = Number(
    Math.max(0, Math.min(1, Math.sin(Math.max(0, el)) * 1.15)).toFixed(3)
  );

  let heatAdvisory = 'Night / pre-dawn — passive cooling optimal.';
  if (elevationDeg > 55) {
    heatAdvisory = 'High overhead solar gain — roof insulation & pergolas critical.';
  } else if (elevationDeg > 32 && azimuthDeg >= 205 && azimuthDeg <= 295) {
    heatAdvisory = 'Strong west afternoon radiation — shade west glazing with louvers/chajjas.';
  } else if (elevationDeg > 18 && azimuthDeg >= 70 && azimuthDeg <= 145) {
    heatAdvisory = 'Pleasant morning east light — ideal for kitchens, living & dining.';
  } else if (elevationDeg > 0) {
    heatAdvisory = 'Low-angle daylight — gentle shadows, watch glare on vertical glass.';
  }

  return {
    azimuthDeg,
    elevationDeg,
    sunDir: [sunX, sunY, sunZ],
    daylightFactor,
    heatAdvisory,
    label: `${SEASON_LABEL[input.season]} · Lat ${latDeg.toFixed(1)}°`,
  };
}

// ── 3. Structural Load & Column Utilization Heatmap ──────────────────────────

export interface StructuralLoadEntry {
  loadKn: number;
  capacityKn: number;
  utilization: number; // 0..1.4
  status: 'safe' | 'moderate' | 'critical';
  colorHex: string;
  reason: string;
}

const FCK_MPA: Record<string, number> = {
  M10: 10,
  M20: 20,
  M25: 25,
  M30: 30,
};

export function computeStructuralHeatmap(
  project: BimProject
): Record<string, StructuralLoadEntry> {
  const result: Record<string, StructuralLoadEntry> = {};
  const { spec, elements } = project;
  const fck = FCK_MPA[spec.concreteGrade] ?? 25;
  const fy = spec.steelGrade === 'Fe550' ? 550 : 500;
  const floors = Math.max(1, spec.floorsCount);
  const cols = elements.filter((e) => e.category === 'column');
  const floorArea = spec.plotWidthM * spec.plotLengthM * 0.72;
  const colsPerFloor = Math.max(
    4,
    cols.filter((c) => c.floorLevel === 0).length || Math.ceil(cols.length / floors)
  );
  const tributaryAreaPerCol = Math.max(4, Math.min(36, floorArea / colsPerFloor));

  const classify = (u: number): { status: StructuralLoadEntry['status']; colorHex: string } => {
    if (u >= 0.85) return { status: 'critical', colorHex: '#DC2626' }; // Red
    if (u >= 0.62) return { status: 'moderate', colorHex: '#F59E0B' }; // Amber
    return { status: 'safe', colorHex: '#10B981' }; // Emerald
  };

  for (const el of elements) {
    if (el.category === 'column') {
      const levelsAbove = Math.max(1, floors - Math.max(0, el.floorLevel));
      // Typical factored gravity load ~16 kN/m² per slab (DL + LL + wall share)
      const isCorner =
        Math.abs(el.position[0]) > spec.plotWidthM * 0.25 &&
        Math.abs(el.position[2]) > spec.plotLengthM * 0.25;
      const tribFactor = isCorner ? 0.68 : 1.08;
      const loadKn = Number((tributaryAreaPerCol * levelsAbove * 16.5 * tribFactor).toFixed(1));
      const areaMm2 = el.dimensions[0] * el.dimensions[2] * 1_000_000;
      const steelRatio = spec.buildingType === 'Industrial Facility' ? 0.018 : 0.014;
      const asc = areaMm2 * steelRatio;
      const ac = areaMm2 - asc;
      // IS 456 Cl. 39.3 axial capacity Pu = 0.4 fck Ac + 0.67 fy Asc
      const capacityKn = Number(((0.4 * fck * ac + 0.67 * fy * asc) / 1000).toFixed(1));
      const utilization = Number(Math.max(0.12, Math.min(1.35, loadKn / Math.max(1, capacityKn))).toFixed(2));
      const { status, colorHex } = classify(utilization);
      result[el.bimId] = {
        loadKn,
        capacityKn,
        utilization,
        status,
        colorHex,
        reason: `${levelsAbove} level(s) above · ${(tributaryAreaPerCol * tribFactor).toFixed(1)}m² tributary`,
      };
    } else if (el.category === 'beam' || el.category === 'lintel') {
      const span = Math.max(el.dimensions[0], el.dimensions[2]);
      const depthM = el.dimensions[1];
      const widthM = Math.min(el.dimensions[0], el.dimensions[2]);
      const loadKn = Number((span * (el.category === 'lintel' ? 8 : 22) * (1 + floors * 0.06)).toFixed(1));
      const capacityKn = Number((widthM * depthM * depthM * fck * 180 + 42).toFixed(1));
      const utilization = Number(Math.max(0.15, Math.min(1.35, loadKn / Math.max(1, capacityKn))).toFixed(2));
      const { status, colorHex } = classify(utilization);
      result[el.bimId] = {
        loadKn,
        capacityKn,
        utilization,
        status,
        colorHex,
        reason: `Span ${span.toFixed(1)}m / depth ${(depthM * 1000).toFixed(0)}mm (${(span / Math.max(0.15, depthM)).toFixed(1)}× ratio)`,
      };
    } else if (el.category === 'slab') {
      const thicknessM = el.dimensions[1];
      const areaM2 = el.dimensions[0] * el.dimensions[2];
      const loadKn = Number((areaM2 * (el.floorLevel === 99 ? 9.5 : 12.2)).toFixed(1));
      const capacityKn = Number((areaM2 * (thicknessM / 0.125) * (fck / 20) * 14.2).toFixed(1));
      const utilization = Number(Math.max(0.18, Math.min(1.25, loadKn / Math.max(1, capacityKn))).toFixed(2));
      const { status, colorHex } = classify(utilization);
      result[el.bimId] = {
        loadKn,
        capacityKn,
        utilization,
        status,
        colorHex,
        reason: `${(thicknessM * 1000).toFixed(0)}mm slab carrying ${el.floorLevel === 99 ? 'roof live' : 'floor DL+LL'}`,
      };
    } else if (el.category === 'footing') {
      const fArea = el.dimensions[0] * el.dimensions[2];
      const sbcKnM2 = spec.foundationType === 'Raft Foundation' ? 180 : 165;
      const loadKn = Number((tributaryAreaPerCol * floors * 15.8).toFixed(1));
      const capacityKn = Number((fArea * sbcKnM2 * 1.35).toFixed(1));
      const utilization = Number(Math.max(0.18, Math.min(1.3, loadKn / Math.max(1, capacityKn))).toFixed(2));
      const { status, colorHex } = classify(utilization);
      result[el.bimId] = {
        loadKn,
        capacityKn,
        utilization,
        status,
        colorHex,
        reason: `${fArea.toFixed(1)}m² footing on ${sbcKnM2} kN/m² soil SBC`,
      };
    }
  }

  return result;
}

// ── 4. Automated Smart Clash Resolver ────────────────────────────────────────

export interface ClashFixPlan {
  targetElementId: string;
  targetName: string;
  deltaX: number;
  deltaY: number;
  deltaZ: number;
  note: string;
}

const MEP_DISC = new Set(['Plumbing', 'Electrical', 'HVAC']);

export function suggestClashFix(elements: BimElement[], clash: ClashIssue): ClashFixPlan | null {
  const elA = elements.find((e) => e.bimId === clash.elementAId);
  const elB = elements.find((e) => e.bimId === clash.elementBId);
  if (!elA || !elB) return null;

  const target = MEP_DISC.has(clash.disciplineA)
    ? elA
    : MEP_DISC.has(clash.disciplineB)
      ? elB
      : elB;
  const obstacle = target.bimId === elA.bimId ? elB : elA;

  const clearanceM = Math.max(0.18, clash.overlapCm / 100 + 0.14);

  // Ducts / pipes running across beams: drop below beam soffit
  if (obstacle.category === 'beam' || obstacle.category === 'lintel') {
    const obsBottom = obstacle.position[1];
    const targetTop = target.routePoints?.length
      ? Math.max(...target.routePoints.map((p) => p[1])) + (target.diameterMm ?? 120) / 2000
      : target.position[1] + target.dimensions[1];
    const dropY = Math.max(clearanceM, targetTop - obsBottom + 0.12);
    return {
      targetElementId: target.bimId,
      targetName: target.name,
      deltaX: 0,
      deltaY: Number((-dropY).toFixed(2)),
      deltaZ: 0,
      note: `Dropped ${target.name} by ${Math.round(dropY * 1000)}mm below ${obstacle.name} soffit.`,
    };
  }

  // Pipes/conduits/ducts hitting vertical columns or footings: shift perpendicular to route axis
  let runsAlongX = false;
  if (target.routePoints && target.routePoints.length >= 2) {
    const xs = target.routePoints.map((p) => p[0]);
    const zs = target.routePoints.map((p) => p[2]);
    runsAlongX = Math.max(...xs) - Math.min(...xs) >= Math.max(...zs) - Math.min(...zs);
  } else {
    runsAlongX = target.dimensions[0] > target.dimensions[2];
  }

  const rad = Math.max(0.06, (target.diameterMm ?? 120) / 2000);
  if (runsAlongX) {
    const dirZ = target.position[2] >= obstacle.position[2] ? 1 : -1;
    const shiftZ = Math.max(clearanceM, obstacle.dimensions[2] / 2 + rad + 0.18);
    return {
      targetElementId: target.bimId,
      targetName: target.name,
      deltaX: 0,
      deltaY: target.category === 'duct' ? -0.1 : 0,
      deltaZ: Number((dirZ * shiftZ).toFixed(2)),
      note: `Offset ${target.name} along Z by ${Math.round(shiftZ * 1000)}mm clear of ${obstacle.name}.`,
    };
  }

  const dirX = target.position[0] >= obstacle.position[0] ? 1 : -1;
  const shiftX = Math.max(clearanceM, obstacle.dimensions[0] / 2 + rad + 0.18);
  return {
    targetElementId: target.bimId,
    targetName: target.name,
    deltaX: Number((dirX * shiftX).toFixed(2)),
    deltaY: target.category === 'duct' ? -0.1 : 0,
    deltaZ: 0,
    note: `Offset ${target.name} along X by ${Math.round(shiftX * 1000)}mm clear of ${obstacle.name}.`,
  };
}

export function applyClashResolution(
  elements: BimElement[],
  clash: ClashIssue
): { elements: BimElement[]; fix: ClashFixPlan | null } {
  const fix = suggestClashFix(elements, clash);
  if (!fix) return { elements, fix: null };

  const updated = elements.map((el) => {
    if (el.bimId !== fix.targetElementId) return el;
    if (el.routePoints && el.routePoints.length > 0) {
      return {
        ...el,
        position: [
          Number((el.position[0] + fix.deltaX).toFixed(3)),
          Number((el.position[1] + fix.deltaY).toFixed(3)),
          Number((el.position[2] + fix.deltaZ).toFixed(3)),
        ] as [number, number, number],
        routePoints: el.routePoints.map(
          ([rx, ry, rz]) =>
            [
              Number((rx + fix.deltaX).toFixed(3)),
              Number((ry + fix.deltaY).toFixed(3)),
              Number((rz + fix.deltaZ).toFixed(3)),
            ] as [number, number, number]
        ),
      };
    }
    return {
      ...el,
      position: [
        Number((el.position[0] + fix.deltaX).toFixed(3)),
        Number((el.position[1] + fix.deltaY).toFixed(3)),
        Number((el.position[2] + fix.deltaZ).toFixed(3)),
      ] as [number, number, number],
    };
  });

  return { elements: updated, fix };
}

// ── 5. IS-Code Compliance Checker (IS 456 / NBC 2016) ────────────────────────

export interface IsCodeCheck {
  id: string;
  code: string;
  title: string;
  status: 'pass' | 'warn' | 'fail';
  actualValue: string;
  requiredValue: string;
  recommendation: string;
  affectedElementIds: string[];
}

export interface IsCodeReport {
  checks: IsCodeCheck[];
  passCount: number;
  warnCount: number;
  failCount: number;
  scorePct: number;
}

export function runIsCodeChecks(
  project: BimProject,
  quantities: QuantityItem[],
  bbs: BbsRow[]
): IsCodeReport {
  const { spec, elements, rooms } = project;
  const checks: IsCodeCheck[] = [];

  // 1. Concrete Grade Durability (IS 456 Table 5)
  const gradeOk =
    spec.concreteGrade === 'M25' ||
    spec.concreteGrade === 'M30' ||
    (spec.concreteGrade === 'M20' && spec.floorsCount <= 2);
  checks.push({
    id: 'IS-456-GRD',
    code: 'IS 456 Cl. 6.1',
    title: 'Minimum RCC Concrete Grade',
    status: gradeOk ? 'pass' : 'fail',
    actualValue: `${spec.concreteGrade} (${spec.floorsCount}F)`,
    requiredValue: spec.floorsCount > 2 ? '≥ M25' : '≥ M20',
    recommendation: gradeOk
      ? 'Concrete grade satisfies durability & exposure criteria.'
      : 'Upgrade structural grade to M25 or M30 for multi-storey durability.',
    affectedElementIds: elements
      .filter((e) => e.category === 'column')
      .slice(0, 6)
      .map((e) => e.bimId),
  });

  // 2. Column Minimum Dimension (IS 13920 / IS 456)
  const cols = elements.filter((e) => e.category === 'column');
  const slenderCols = cols.filter((c) => Math.min(c.dimensions[0], c.dimensions[2]) < 0.225);
  const minColMm = cols.length
    ? Math.round(Math.min(...cols.map((c) => Math.min(c.dimensions[0], c.dimensions[2]))) * 1000)
    : 230;
  checks.push({
    id: 'IS-13920-COL',
    code: 'IS 13920 Cl. 7.1',
    title: 'Minimum Column Width',
    status: slenderCols.length === 0 ? (minColMm >= 300 ? 'pass' : 'warn') : 'fail',
    actualValue: `${minColMm} mm min`,
    requiredValue: '≥ 230 mm (300 mm ductile)',
    recommendation:
      slenderCols.length === 0
        ? 'Column section satisfies basic gravity sizing.'
        : 'Widen narrow columns to at least 230×300mm to resist seismic shear.',
    affectedElementIds: (slenderCols.length ? slenderCols : cols).slice(0, 6).map((c) => c.bimId),
  });

  // 3. Slab Thickness vs Span (IS 456 Cl. 23.2)
  const slabs = elements.filter((e) => e.category === 'slab');
  const thinSlabs = slabs.filter((s) => s.dimensions[1] < 0.115);
  const minSlabMm = slabs.length
    ? Math.round(Math.min(...slabs.map((s) => s.dimensions[1])) * 1000)
    : 125;
  checks.push({
    id: 'IS-456-SLB',
    code: 'IS 456 Cl. 23.2',
    title: 'Slab Minimum Thickness',
    status: thinSlabs.length === 0 ? 'pass' : 'warn',
    actualValue: `${minSlabMm} mm`,
    requiredValue: '≥ 120 mm',
    recommendation:
      thinSlabs.length === 0
        ? 'Slab thickness meets deflection control guidelines.'
        : 'Increase thin slabs to ≥125mm to avoid long-term sagging.',
    affectedElementIds: (thinSlabs.length ? thinSlabs : slabs).slice(0, 4).map((s) => s.bimId),
  });

  // 4. Beam Depth-to-Span Ratio (IS 456 Cl. 23.2.1)
  const beams = elements.filter((e) => e.category === 'beam');
  const shallowBeams = beams.filter(
    (b) => Math.max(b.dimensions[0], b.dimensions[2]) / Math.max(0.2, b.dimensions[1]) > 18
  );
  checks.push({
    id: 'IS-456-BM',
    code: 'IS 456 Cl. 23.2.1',
    title: 'Beam Span-to-Depth Ratio',
    status: shallowBeams.length === 0 ? 'pass' : shallowBeams.length <= 2 ? 'warn' : 'fail',
    actualValue: `${shallowBeams.length} slender beam(s)`,
    requiredValue: 'L/d ≤ 18',
    recommendation:
      shallowBeams.length === 0
        ? 'All RCC beams satisfy serviceability deflection limits.'
        : 'Deepen highlighted beams by 75–100mm for crack control.',
    affectedElementIds: (shallowBeams.length ? shallowBeams : beams).slice(0, 6).map((b) => b.bimId),
  });

  // 5. Steel Reinforcement Density (kg/m³ of RCC)
  const rccVol = quantities
    .filter((q) => ['Q-FTG', 'Q-COL', 'Q-BM', 'Q-SLB', 'Q-STR'].includes(q.id))
    .reduce((s, q) => s + q.metricQty, 0);
  const totalSteelKg = bbs.reduce((s, r) => s + r.totalWeightKg, 0);
  const steelDensity = rccVol > 0 ? totalSteelKg / rccVol : 0;
  checks.push({
    id: 'SP-34-STL',
    code: 'SP 34 / BBS',
    title: 'Steel Consumption Density',
    status:
      steelDensity >= 55 && steelDensity <= 165
        ? 'pass'
        : steelDensity > 0
          ? 'warn'
          : 'fail',
    actualValue: `${steelDensity.toFixed(1)} kg/m³`,
    requiredValue: '65 – 150 kg/m³',
    recommendation:
      steelDensity >= 55 && steelDensity <= 165
        ? 'Balanced rebar ratio relative to RCC concrete volume.'
        : 'Review bar spacing and slab/column reinforcement ratio.',
    affectedElementIds: cols.slice(0, 4).map((c) => c.bimId),
  });

  // 6. Plot Setback & Fire Tender Clearance (NBC 2016 Part 3)
  const walls = elements.filter((e) => e.category === 'wall' && e.floorLevel === 0);
  let minSetback = spec.plotWidthM;
  if (walls.length > 0) {
    const minX = Math.min(...walls.map((w) => w.position[0] - w.dimensions[0] / 2));
    const maxX = Math.max(...walls.map((w) => w.position[0] + w.dimensions[0] / 2));
    const minZ = Math.min(...walls.map((w) => w.position[2] - w.dimensions[2] / 2));
    const maxZ = Math.max(...walls.map((w) => w.position[2] + w.dimensions[2] / 2));
    minSetback = Math.min(
      spec.plotWidthM / 2 + minX,
      spec.plotWidthM / 2 - maxX,
      spec.plotLengthM / 2 + minZ,
      spec.plotLengthM / 2 - maxZ
    );
  }
  const reqSetback = spec.buildingType === 'Industrial Facility' ? 2.5 : 0.9;
  checks.push({
    id: 'NBC-SBK',
    code: 'NBC 2016 Pt 3',
    title: 'Minimum Building Setback',
    status: minSetback >= reqSetback ? 'pass' : minSetback >= 0.5 ? 'warn' : 'fail',
    actualValue: `${Math.max(0, minSetback).toFixed(2)} m`,
    requiredValue: `≥ ${reqSetback.toFixed(1)} m`,
    recommendation:
      minSetback >= reqSetback
        ? 'Adequate perimeter margin for ventilation & maintenance.'
        : 'Pull exterior walls inward to satisfy local setback norms.',
    affectedElementIds: walls.slice(0, 4).map((w) => w.bimId),
  });

  // 7. Staircase Clear Width (NBC Part 4 Fire Safety)
  const stairs = elements.filter((e) => e.category === 'stair');
  const minStairW = stairs.length ? Math.min(...stairs.map((s) => s.dimensions[0])) : 0;
  const reqStairW = spec.buildingType === 'Hospital' ? 1.5 : 1.0;
  checks.push({
    id: 'NBC-STR',
    code: 'NBC 2016 Pt 4',
    title: 'Staircase Escape Width',
    status:
      stairs.length === 0 && spec.floorsCount === 1
        ? 'pass'
        : minStairW >= reqStairW
          ? 'pass'
          : 'warn',
    actualValue: stairs.length ? `${minStairW.toFixed(2)} m` : 'Single-storey',
    requiredValue: `≥ ${reqStairW.toFixed(2)} m`,
    recommendation:
      minStairW >= reqStairW || spec.floorsCount === 1
        ? 'Staircase clear width meets egress norm.'
        : 'Widen staircase core for comfortable two-way evacuation.',
    affectedElementIds: stairs.map((s) => s.bimId),
  });

  // 8. Wet-Room Ventilation (NBC Part 8 Lighting & Ventilation)
  const wetRooms = rooms.filter(
    (r) =>
      !r.isVoid &&
      (r.name.toLowerCase().includes('bath') || r.name.toLowerCase().includes('toilet'))
  );
  const exhaustCount = elements.filter(
    (e) => e.category === 'exhaust' || (e.category === 'window' && e.name.toLowerCase().includes('vent'))
  ).length;
  const ventOk = wetRooms.length === 0 || exhaustCount >= Math.max(1, Math.ceil(wetRooms.length * 0.5));
  checks.push({
    id: 'NBC-VNT',
    code: 'NBC 2016 Pt 8',
    title: 'Wet-Room Ventilation & Exhaust',
    status: ventOk ? 'pass' : 'warn',
    actualValue: `${exhaustCount} vents/exhausts for ${wetRooms.length} wet room(s)`,
    requiredValue: '≥ 1 ventilator/exhaust per wet shaft',
    recommendation: ventOk
      ? 'Cross-ventilation / mechanical exhaust coverage looks adequate.'
      : 'Add ventilator windows or exhaust fans in unventilated bathrooms.',
    affectedElementIds: elements
      .filter((e) => e.category === 'exhaust' || e.category === 'toilet')
      .slice(0, 4)
      .map((e) => e.bimId),
  });

  const passCount = checks.filter((c) => c.status === 'pass').length;
  const warnCount = checks.filter((c) => c.status === 'warn').length;
  const failCount = checks.filter((c) => c.status === 'fail').length;
  const scorePct = Math.round(
    ((passCount + warnCount * 0.55) / Math.max(1, checks.length)) * 100
  );

  return { checks, passCount, warnCount, failCount, scorePct };
}

// ── 6. Live 5D Cashflow & S-Curve ────────────────────────────────────────────

export interface CashflowPoint {
  progressPct: number;
  day: number;
  cumulativeCostInr: number;
  cumulativePct: number;
  plannedBurnInr: number;
}

export interface MonthlyPeakBucket {
  monthIndex: number; // 1..N
  label: string;
  startDay: number;
  endDay: number;
  spendInr: number;
}

export interface FiveDCashflowState {
  points: CashflowPoint[];
  monthlyPeaks: MonthlyPeakBucket[];
  peakMonthSpendInr: number;
  dailyLabourBurnInr: number;
  totalCostInr: number;
  currentCumCostInr: number;
  currentPct: number;
  steelMtTotal: number;
  steelMtUsed: number;
  cementBagsTotal: number;
  cementBagsUsed: number;
  labourTotalInr: number;
  labourUsedInr: number;
}

export function computeFiveDCashflow(
  plan: ConstructionPlan,
  boq: BoqItem[],
  bbs: BbsRow[],
  simProgress: number
): FiveDCashflowState {
  const boqTotal = boq.reduce((s, r) => s + r.amountInr, 0);
  const totalCostInr = Math.max(1, boqTotal || plan.totalProjectCostInr);
  const totalDays = Math.max(1, plan.totalDurationDays);
  const labourTotalInr = boq.reduce((s, r) => s + r.labourAmountInr, 0) || plan.totalLabourCostInr;
  const steelMtTotal = Number((bbs.reduce((s, r) => s + r.totalWeightKg, 0) / 1000).toFixed(2));
  const cementMat = plan.materials.find((m) => m.id === 'MAT-CEM');
  const cementBagsTotal = cementMat ? cementMat.quantity : Math.round(totalCostInr / 12000);

  const stageTotalSum = plan.stages.reduce((s, st) => s + st.totalCostInr, 0) || 1;
  const points: CashflowPoint[] = [];

  for (let p = 0; p <= 100; p += 5) {
    const day = Math.max(0, Math.round((p / 100) * totalDays));
    let rawCum = 0;
    for (const st of plan.stages) {
      if (day <= st.startDay - 1) continue;
      if (day >= st.endDay) {
        rawCum += st.totalCostInr;
      } else {
        const span = Math.max(1, st.endDay - st.startDay + 1);
        const frac = (day - st.startDay + 1) / span;
        rawCum += st.totalCostInr * Math.min(1, Math.max(0, frac));
      }
    }
    const normRatio = Math.min(1, rawCum / stageTotalSum);
    const cumCost = Math.round(normRatio * totalCostInr);
    const prevCost = points.length > 0 ? points[points.length - 1].cumulativeCostInr : 0;
    points.push({
      progressPct: p,
      day,
      cumulativeCostInr: Math.max(prevCost, cumCost),
      cumulativePct: Number((normRatio * 100).toFixed(1)),
      plannedBurnInr: Math.max(0, cumCost - prevCost),
    });
  }

  // Monthly billing peaks (30-day windows)
  const monthCount = Math.max(1, Math.ceil(totalDays / 30));
  const monthlyPeaks: MonthlyPeakBucket[] = [];
  for (let m = 1; m <= monthCount; m++) {
    const startDay = (m - 1) * 30 + 1;
    const endDay = Math.min(totalDays, m * 30);
    let rawSpend = 0;
    for (const st of plan.stages) {
      const overlapStart = Math.max(st.startDay, startDay);
      const overlapEnd = Math.min(st.endDay, endDay);
      if (overlapEnd < overlapStart) continue;
      const stSpan = Math.max(1, st.endDay - st.startDay + 1);
      rawSpend += ((overlapEnd - overlapStart + 1) / stSpan) * st.totalCostInr;
    }
    monthlyPeaks.push({
      monthIndex: m,
      label: `M${m}`,
      startDay,
      endDay,
      spendInr: Math.round((rawSpend / stageTotalSum) * totalCostInr),
    });
  }
  const peakMonthSpendInr = Math.max(1, ...monthlyPeaks.map((mp) => mp.spendInr));

  const clampedP = Math.max(0, Math.min(100, simProgress));
  const idx = Math.min(points.length - 1, Math.floor(clampedP / 5));
  const nextIdx = Math.min(points.length - 1, idx + 1);
  const localT = idx === nextIdx ? 0 : (clampedP - idx * 5) / 5;
  const currentCumCostInr = Math.round(
    points[idx].cumulativeCostInr +
      (points[nextIdx].cumulativeCostInr - points[idx].cumulativeCostInr) * localT
  );
  const currentPct = Number(((currentCumCostInr / totalCostInr) * 100).toFixed(1));

  // Steel mostly consumed during stages 2-4 (10%..60%)
  const steelRatio = Math.max(0, Math.min(1, (clampedP - 8) / 52));
  // Cement consumed stages 2-7 (10%..88%)
  const cementRatio = Math.max(0, Math.min(1, (clampedP - 10) / 78));
  const dailyLabourBurnInr = Math.round(labourTotalInr / totalDays);

  return {
    points,
    monthlyPeaks,
    peakMonthSpendInr,
    dailyLabourBurnInr,
    totalCostInr,
    currentCumCostInr,
    currentPct,
    steelMtTotal,
    steelMtUsed: Number((steelMtTotal * steelRatio).toFixed(2)),
    cementBagsTotal,
    cementBagsUsed: Math.round(cementBagsTotal * cementRatio),
    labourTotalInr,
    labourUsedInr: Math.round((labourTotalInr * currentPct) / 100),
  };
}

// ── 7. Critical Path & Delay "What-If" Simulator ─────────────────────────────

export interface WhatIfStageRow {
  stage: number;
  stageName: string;
  baseStartDay: number;
  baseEndDay: number;
  delayDays: number;
  newStartDay: number;
  newEndDay: number;
  isCritical: boolean;
}

export interface ScheduleWhatIfResult {
  stages: WhatIfStageRow[];
  baselineDays: number;
  newDays: number;
  dayDelta: number;
  criticalStageNumbers: number[];
  overtimeCostInr: number;
  idleEquipCostInr: number;
  netCostDeltaInr: number;
}

export function simulateScheduleWhatIf(
  plan: ConstructionPlan,
  stageDelayDays: Record<number, number>,
  crewMultiplier: number
): ScheduleWhatIfResult {
  const crew = Math.max(0.75, Math.min(2.0, crewMultiplier));
  const baselineDays = Math.max(1, plan.totalDurationDays);

  let shiftCarry = 0;
  const stages: WhatIfStageRow[] = plan.stages.map((st) => {
    const delay = Math.max(0, Math.round(stageDelayDays[st.stage] ?? 0));
    // Faster crew shrinks duration slightly (diminishing returns)
    const speedFactor = 1 / (1 + (crew - 1) * 0.58);
    const adjustedDur = Math.max(2, Math.round(st.durationDays * speedFactor) + delay);
    const durDelta = adjustedDur - st.durationDays;
    const newStart = Math.max(1, Math.round(st.startDay * (crew > 1 ? 0.96 : 1)) + shiftCarry);
    const newEnd = newStart + adjustedDur - 1;
    // Stages 1..4 & 5 & 7 drive critical path handovers
    const isCritical = st.stage <= 5 || st.stage === 7 || delay > 0;
    if (isCritical) {
      shiftCarry += durDelta;
    }
    return {
      stage: st.stage,
      stageName: st.stageName,
      baseStartDay: st.startDay,
      baseEndDay: st.endDay,
      delayDays: delay,
      newStartDay: newStart,
      newEndDay: newEnd,
      isCritical,
    };
  });

  const newDays = Math.max(...stages.map((s) => s.newEndDay), 1);
  const dayDelta = newDays - baselineDays;
  const totalDelayAdded = Object.values(stageDelayDays).reduce((s, d) => s + Math.max(0, d), 0);

  // Overtime cost kicks in when crew multiplier > 1
  const overtimeCostInr =
    crew > 1 ? Math.round(plan.totalLabourCostInr * (crew - 1) * 0.28) : 0;
  // Idle crane/equipment/site-overhead cost per delayed day
  const idleEquipCostInr = Math.round(totalDelayAdded * 14500);
  const netCostDeltaInr = overtimeCostInr + idleEquipCostInr;

  return {
    stages,
    baselineDays,
    newDays,
    dayDelta,
    criticalStageNumbers: stages.filter((s) => s.isCritical).map((s) => s.stage),
    overtimeCostInr,
    idleEquipCostInr,
    netCostDeltaInr,
  };
}

// ── 8. Concrete Pour & Truck Dispatch Log ────────────────────────────────────

export interface PourDispatchRow {
  id: string;
  batchLabel: string;
  floorLevel: number;
  grade: string;
  volumeM3: number;
  mixerTrips6m3: number;
  pumpHours: number;
  craneCycles: number;
}

export interface PourDispatchLog {
  rows: PourDispatchRow[];
  totalConcreteM3: number;
  totalMixerTrips: number;
  totalPumpHours: number;
  totalCraneCycles: number;
}

export function computePourDispatchLog(project: BimProject): PourDispatchLog {
  const { elements, spec } = project;
  const rows: PourDispatchRow[] = [];

  const pushBatch = (
    id: string,
    batchLabel: string,
    floorLevel: number,
    grade: string,
    volumeM3: number,
    pumpable: boolean
  ) => {
    if (volumeM3 <= 0.1) return;
    const vol = Number(volumeM3.toFixed(1));
    const mixerTrips6m3 = Math.max(1, Math.ceil(vol / 6));
    const pumpHours = pumpable ? Number(Math.max(0.5, vol / 16).toFixed(1)) : 0;
    const craneCycles = pumpable ? Math.max(2, Math.round(vol * 1.4)) : Math.max(4, Math.round(vol * 2.5));
    rows.push({
      id,
      batchLabel,
      floorLevel,
      grade,
      volumeM3: vol,
      mixerTrips6m3,
      pumpHours,
      craneCycles,
    });
  };

  const pccVol = elements
    .filter((e) => e.category === 'pcc')
    .reduce((s, e) => s + e.dimensions[0] * e.dimensions[1] * e.dimensions[2], 0);
  pushBatch('POUR-PCC', 'PCC M10 Levelling Course', -1, 'M10', pccVol, false);

  const ftgVol = elements
    .filter((e) => e.category === 'footing' || e.category === 'pedestal')
    .reduce((s, e) => s + e.dimensions[0] * e.dimensions[1] * e.dimensions[2], 0);
  pushBatch('POUR-FTG', `Footings & Pedestals`, -1, spec.concreteGrade, ftgVol, true);

  const floorLevels = Array.from(
    new Set(
      elements
        .filter((e) => e.floorLevel >= 0 && ['column', 'beam', 'slab', 'stair'].includes(e.category))
        .map((e) => e.floorLevel)
    )
  ).sort((a, b) => a - b);

  for (const fl of floorLevels) {
    const labelPrefix = fl === 99 ? 'Terrace / Roof' : fl === 0 ? 'Ground Floor' : `Floor ${fl}`;
    const colVol = elements
      .filter((e) => e.floorLevel === fl && e.category === 'column')
      .reduce((s, e) => s + e.dimensions[0] * e.dimensions[1] * e.dimensions[2], 0);
    pushBatch(`POUR-COL-${fl}`, `${labelPrefix} Columns Lift`, fl, spec.concreteGrade, colVol, false);

    const slabBeamVol = elements
      .filter((e) => e.floorLevel === fl && (e.category === 'slab' || e.category === 'beam' || e.category === 'stair'))
      .reduce((s, e) => s + e.dimensions[0] * e.dimensions[1] * e.dimensions[2], 0);
    pushBatch(`POUR-SLB-${fl}`, `${labelPrefix} Slab & Beams`, fl, spec.concreteGrade, slabBeamVol, true);
  }

  const totalConcreteM3 = Number(rows.reduce((s, r) => s + r.volumeM3, 0).toFixed(1));
  const totalMixerTrips = rows.reduce((s, r) => s + r.mixerTrips6m3, 0);
  const totalPumpHours = Number(rows.reduce((s, r) => s + r.pumpHours, 0).toFixed(1));
  const totalCraneCycles = rows.reduce((s, r) => s + r.craneCycles, 0);

  return { rows, totalConcreteM3, totalMixerTrips, totalPumpHours, totalCraneCycles };
}

// ── 9. Multi-Option Design Comparison ────────────────────────────────────────

export type DesignVariantId =
  | 'premium_finish'
  | 'ultra_finish'
  | 'aac_vs_brick'
  | 'plus_one_floor'
  | 'm30_fe550'
  | 'compact_plot';

export interface DesignVariantPreset {
  id: DesignVariantId;
  label: string;
  tagline: string;
  apply: (spec: ProjectSpec) => ProjectSpec;
}

export const DESIGN_VARIANT_PRESETS: DesignVariantPreset[] = [
  {
    id: 'premium_finish',
    label: 'Option B: Premium Finish',
    tagline: 'Upgraded SS-glass railings, designer facade & interior package',
    apply: (s) => ({
      ...s,
      interiorTier: 'Premium',
      exteriorTier: 'Premium',
      facadeStyle: 'Contemporary Curved',
    }),
  },
  {
    id: 'ultra_finish',
    label: 'Option B: Ultra Luxury',
    tagline: 'PVD gold trim, smoked fluted glass, Italian marble finish tier',
    apply: (s) => ({
      ...s,
      interiorTier: 'Ultra',
      exteriorTier: 'Ultra',
      concreteGrade: 'M25',
    }),
  },
  {
    id: 'aac_vs_brick',
    label: 'Option B: AAC Block vs. Brick',
    tagline: 'Swaps masonry between lightweight thermal AAC Block and Clay Brick',
    apply: (s) => ({
      ...s,
      wallMaterial: s.wallMaterial === 'AAC Block' ? 'Clay Brick' : 'AAC Block',
      floorConfigs: s.floorConfigs.map((fc) => ({
        ...fc,
        intWallType: s.wallMaterial === 'AAC Block' ? 'Clay Brick' : 'AAC Block',
        extWallFront: s.wallMaterial === 'AAC Block' ? 'Clay Brick' : 'AAC Block',
        extWallRear: s.wallMaterial === 'AAC Block' ? 'Clay Brick' : 'AAC Block',
      })),
    }),
  },
  {
    id: 'plus_one_floor',
    label: 'Option B: +1 Floor (G+1 vs G+2)',
    tagline: 'Adds one additional habitable floor for higher yield / space',
    apply: (s) => {
      const nextFloors = Math.min(6, s.floorsCount + 1);
      return {
        ...s,
        floorsCount: nextFloors,
        floorConfigs: createDefaultFloorConfigs(nextFloors, s.buildingType),
      };
    },
  },
  {
    id: 'm30_fe550',
    label: 'Option B: M30 + Fe550 Upgrade',
    tagline: 'Coastal durability RCC grade & high-tensile seismic steel',
    apply: (s) => ({
      ...s,
      concreteGrade: 'M30',
      steelGrade: 'Fe550',
    }),
  },
  {
    id: 'compact_plot',
    label: 'Option B: Compact Value Footprint',
    tagline: '12% leaner footprint to cut excavation, concrete & land budget',
    apply: (s) => ({
      ...s,
      plotWidthM: Number(Math.max(7.5, s.plotWidthM * 0.92).toFixed(2)),
      plotLengthM: Number(Math.max(9.5, s.plotLengthM * 0.92).toFixed(2)),
    }),
  },
];

export interface DesignComparisonResult {
  variantId: DesignVariantId;
  variantLabel: string;
  tagline: string;
  variantSpec: ProjectSpec;
  variantProject: BimProject;
  baseStats: {
    costInr: number;
    durationDays: number;
    steelMt: number;
    slabAreaM2: number;
    floorsCount: number;
  };
  variantStats: {
    costInr: number;
    durationDays: number;
    steelMt: number;
    slabAreaM2: number;
    floorsCount: number;
  };
  deltas: {
    costInr: number;
    costPct: number;
    durationDays: number;
    steelMt: number;
    slabAreaM2: number;
    floorsCount: number;
  };
  highlights: string[];
}

export function computeDesignComparison(
  project: BimProject,
  _quantities: QuantityItem[],
  boq: BoqItem[],
  plan: ConstructionPlan,
  variantId: DesignVariantId
): DesignComparisonResult {
  const preset =
    DESIGN_VARIANT_PRESETS.find((v) => v.id === variantId) ?? DESIGN_VARIANT_PRESETS[0];
  const variantSpec = preset.apply(project.spec);
  const variantProject = generateProjectFromSpec(
    variantSpec,
    `${project.id}-OPTB`,
    1,
    [],
    preset.label
  );
  const vQty = extractQuantities(variantProject, 'metric');
  const vBbs = extractBBS(variantProject);
  const vBoq = extractBOQ(variantProject, vQty);
  const vPlan = extractConstructionPlan(variantProject, vQty, vBbs, vBoq);

  const baseCost = boq.reduce((s, r) => s + r.amountInr, 0);
  const varCost = vBoq.reduce((s, r) => s + r.amountInr, 0);
  const baseSteelMt = Number(
    (extractBBS(project).reduce((s, r) => s + r.totalWeightKg, 0) / 1000).toFixed(2)
  );
  const varSteelMt = Number((vBbs.reduce((s, r) => s + r.totalWeightKg, 0) / 1000).toFixed(2));
  const slabArea = (p: BimProject) =>
    Number(
      p.elements
        .filter((e) => e.category === 'slab' && e.floorLevel !== 99)
        .reduce((s, e) => s + e.dimensions[0] * e.dimensions[2], 0)
        .toFixed(1)
    );
  const baseSlab = slabArea(project);
  const varSlab = slabArea(variantProject);

  const costDelta = varCost - baseCost;
  const costPct = baseCost > 0 ? Number(((costDelta / baseCost) * 100).toFixed(1)) : 0;

  const highlights: string[] = [
    `Concrete & Steel: ${variantSpec.concreteGrade} / ${variantSpec.steelGrade}`,
    `Package Tier: ${variantSpec.interiorTier ?? 'Normal'} Int · ${variantSpec.exteriorTier ?? 'Normal'} Ext`,
    `Plot Footprint: ${variantSpec.plotWidthM.toFixed(1)}m × ${variantSpec.plotLengthM.toFixed(1)}m (${variantSpec.floorsCount}F)`,
  ];

  return {
    variantId: preset.id,
    variantLabel: preset.label,
    tagline: preset.tagline,
    variantSpec,
    variantProject,
    baseStats: {
      costInr: baseCost,
      durationDays: plan.totalDurationDays,
      steelMt: baseSteelMt,
      slabAreaM2: baseSlab,
      floorsCount: project.spec.floorsCount,
    },
    variantStats: {
      costInr: varCost,
      durationDays: vPlan.totalDurationDays,
      steelMt: varSteelMt,
      slabAreaM2: varSlab,
      floorsCount: variantSpec.floorsCount,
    },
    deltas: {
      costInr: costDelta,
      costPct,
      durationDays: vPlan.totalDurationDays - plan.totalDurationDays,
      steelMt: Number((varSteelMt - baseSteelMt).toFixed(2)),
      slabAreaM2: Number((varSlab - baseSlab).toFixed(1)),
      floorsCount: variantSpec.floorsCount - project.spec.floorsCount,
    },
    highlights,
  };
}

// ── 10. QR-Tagged Revision Sheets ────────────────────────────────────────────

export interface RevisionStamp {
  revCode: string;
  hash: string;
  issuedAt: string;
  qrMatrix: boolean[][]; // 21x21 deterministic QR-style pattern
}

function simpleHash32(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function buildRevisionStamp(
  project: BimProject,
  totalCostInr: number,
  revisionNo?: number
): RevisionStamp {
  const rev = Math.max(1, revisionNo ?? project.version);
  const revCode = `REV-${String(rev).padStart(2, '0')}`;
  const seedStr = `${project.id}|${project.spec.projectName}|${project.elements.length}|${totalCostInr}|${revCode}`;
  const hNum = simpleHash32(seedStr);
  const hash = hNum.toString(16).toUpperCase().padStart(8, '0');

  const size = 21;
  const matrix: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  // Place authentic 7x7 QR finder patterns in 3 corners
  const drawFinder = (ox: number, oy: number) => {
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 7; x++) {
        const border = x === 0 || x === 6 || y === 0 || y === 6;
        const center = x >= 2 && x <= 4 && y >= 2 && y <= 4;
        matrix[oy + y][ox + x] = border || center;
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(size - 7, 0);
  drawFinder(0, size - 7);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    matrix[6][i] = i % 2 === 0;
    matrix[i][6] = i % 2 === 0;
  }

  // Deterministic data modules
  let lfsr = hNum || 0xace1;
  const inFinder = (x: number, y: number) =>
    (x <= 7 && y <= 7) || (x >= size - 8 && y <= 7) || (x <= 7 && y >= size - 8);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (inFinder(x, y) || x === 6 || y === 6) continue;
      lfsr ^= lfsr << 13;
      lfsr ^= lfsr >>> 17;
      lfsr ^= lfsr << 5;
      matrix[y][x] = (lfsr & 1) === 1;
    }
  }

  return {
    revCode,
    hash,
    issuedAt: project.updatedAt || new Date().toISOString(),
    qrMatrix: matrix,
  };
}

// ── 11. Interactive Snag List & 3D Issue Pins ────────────────────────────────

export type SnagStatus = 'open' | 'in_progress' | 'fixed';

export interface SnagPin {
  id: string;
  number: number;
  title: string;
  discipline: string;
  floorLevel: number;
  position: [number, number, number];
  status: SnagStatus;
  assignee: string;
  createdAt: string;
  photoDataUrl?: string;
}

const SNAG_KEY_PREFIX = 'buildbim_snags_v1_';

export function loadSnagPins(projectId: string): SnagPin[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(`${SNAG_KEY_PREFIX}${projectId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSnagPins(projectId: string, pins: SnagPin[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(`${SNAG_KEY_PREFIX}${projectId}`, JSON.stringify(pins));
  } catch {
    // ignore storage quota errors
  }
}

export function formatSnagCsv(pins: SnagPin[]): string {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const header = ['#', 'Title', 'Status', 'Discipline', 'Floor', 'Assignee', 'Photo Attached', 'X(m)', 'Y(m)', 'Z(m)', 'Created At'];
  const rows = pins.map((p) => [
    p.number,
    p.title,
    p.status,
    p.discipline,
    p.floorLevel,
    p.assignee,
    p.photoDataUrl ? 'Yes' : 'No',
    p.position[0].toFixed(2),
    p.position[1].toFixed(2),
    p.position[2].toFixed(2),
    p.createdAt,
  ]);
  return [header.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
}
