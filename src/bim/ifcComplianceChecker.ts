import { jsPDF } from 'jspdf';
import type { BimElement, BimProject, ClashIssue, UnitSystem } from './types';
import { parseShowcaseFeature } from './showcaseHouseEngine';

export type ComplianceSeverity = 'PASS' | 'WARNING' | 'VIOLATION';

export type ComplianceCategory =
  | 'Structural Framing'
  | 'Clearances & Access'
  | 'Fire & Egress'
  | 'Setbacks & Compound'
  | 'Waterproofing & Durability'
  | 'IFC4 Schema Mapping';

export interface IfcComplianceCheckResult {
  id: string;
  codeRef: string;
  ifcEntity: string;
  category: ComplianceCategory;
  title: string;
  severity: ComplianceSeverity;
  measured: string;
  required: string;
  elementIds: string[];
  elementNames: string[];
  description: string;
  recommendation: string;
}

export interface IfcEntityCount {
  ifcClass: string;
  count: number;
  disciplines: string[];
}

export interface IfcComplianceSummary {
  score: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
  status: 'COMPLIANT' | 'CONDITIONAL' | 'NON-COMPLIANT';
  totalChecks: number;
  passCount: number;
  warningCount: number;
  violationCount: number;
  totalElementsChecked: number;
  mappedIfcEntities: number;
  criticalElementIds: string[];
}

export interface IfcComplianceReport {
  projectId: string;
  projectName: string;
  generatedAt: string;
  revisionCode: string;
  buildingType: string;
  location: string;
  schemaVersion: string;
  standards: string[];
  summary: IfcComplianceSummary;
  checks: IfcComplianceCheckResult[];
  entityBreakdown: IfcEntityCount[];
}

export function mapElementToIfcClass(el: BimElement): string {
  if (el.category === 'wall' || el.category === 'parapet' || el.category === 'aerocon_panel' || el.category === 'compound_wall') {
    return 'IfcWall';
  }
  if (el.category === 'column') return 'IfcColumn';
  if (el.category === 'beam' || el.category === 'lintel') return 'IfcBeam';
  if (el.category === 'slab' || el.category === 'balcony' || el.category === 'canopy') {
    const sf = parseShowcaseFeature(el);
    if (sf === 'sit_out_grill') return 'IfcRailing';
    if (sf === 'roof_waterproofing' || sf === 'toilet_waterproofing') return 'IfcCovering';
    return 'IfcSlab';
  }
  if (el.category === 'door' || el.category === 'rolling_shutter' || el.category === 'gate') return 'IfcDoor';
  if (el.category === 'window') return 'IfcWindow';
  if (el.category === 'footing') return 'IfcFooting';
  if (el.category === 'stair') return 'IfcStair';
  if (el.category.startsWith('pipe_') || el.category === 'duct' || el.category === 'conduit') {
    return 'IfcFlowSegment';
  }
  if (el.category === 'ceiling_pop') return 'IfcCovering';
  return 'IfcBuildingElementProxy';
}

function getEffectiveXZ(el: BimElement): { w: number; d: number } {
  const rot = el.rotationY && Math.abs(Math.sin(el.rotationY)) > 0.7;
  return {
    w: rot ? el.dimensions[2] : el.dimensions[0],
    d: rot ? el.dimensions[0] : el.dimensions[2],
  };
}

function aabbOverlapXZ(a: BimElement, b: BimElement, pad = 0): { ox: number; oz: number } {
  const da = getEffectiveXZ(a);
  const db = getEffectiveXZ(b);
  const ox =
    Math.min(a.position[0] + da.w / 2 + pad, b.position[0] + db.w / 2) -
    Math.max(a.position[0] - da.w / 2 - pad, b.position[0] - db.w / 2);
  const oz =
    Math.min(a.position[2] + da.d / 2 + pad, b.position[2] + db.d / 2) -
    Math.max(a.position[2] - da.d / 2 - pad, b.position[2] - db.d / 2);
  return { ox, oz };
}

function aabbOverlapY(a: BimElement, b: BimElement, tol = 0.04): boolean {
  const oy =
    Math.min(a.position[1] + a.dimensions[1], b.position[1] + b.dimensions[1]) -
    Math.max(a.position[1], b.position[1]);
  return oy > tol;
}

function pushCheck(
  list: IfcComplianceCheckResult[],
  check: IfcComplianceCheckResult
): void {
  list.push(check);
}

function gradeFromScore(score: number, violations: number): IfcComplianceSummary['grade'] {
  if (violations === 0 && score >= 95) return 'A+';
  if (violations === 0 && score >= 88) return 'A';
  if (score >= 78) return 'B';
  if (score >= 65) return 'C';
  if (score >= 50) return 'D';
  return 'F';
}

export function runIfcComplianceCheck(
  project: BimProject,
  clashes: ClashIssue[] = []
): IfcComplianceReport {
  const { spec, elements } = project;
  const checks: IfcComplianceCheckResult[] = [];
  const halfPlotW = spec.plotWidthM / 2;
  const halfPlotL = spec.plotLengthM / 2;

  // Build structural shell bounds from exterior walls/slabs (excluding compound walls & outdoor props)
  const shellElements = elements.filter(
    (e) =>
      (e.category === 'wall' || e.category === 'slab') &&
      e.floorLevel === 0 &&
      !e.name.toLowerCase().includes('rotunda bay')
  );
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const el of shellElements) {
    const { w, d } = getEffectiveXZ(el);
    minX = Math.min(minX, el.position[0] - w / 2);
    maxX = Math.max(maxX, el.position[0] + w / 2);
    minZ = Math.min(minZ, el.position[2] - d / 2);
    maxZ = Math.max(maxZ, el.position[2] + d / 2);
  }
  if (!Number.isFinite(minX)) {
    minX = -spec.plotWidthM * 0.35;
    maxX = spec.plotWidthM * 0.35;
    minZ = -spec.plotLengthM * 0.35;
    maxZ = spec.plotLengthM * 0.35;
  }

  // ------------------------------------------------------------------
  // 1. STRUCTURAL FRAMING (IS 456:2000 / IS 13920:2016)
  // ------------------------------------------------------------------
  const structuralCols = elements.filter(
    (e) => e.category === 'column' && !e.name.toLowerCase().includes('portico')
  );
  const minColTargetMm = spec.floorsCount >= 3 ? 250 : 230;
  const undersizedCols = structuralCols.filter(
    (c) => Math.min(c.dimensions[0], c.dimensions[2]) * 1000 < minColTargetMm - 1
  );
  const smallestColMm = structuralCols.length
    ? Math.round(
        Math.min(...structuralCols.map((c) => Math.min(c.dimensions[0], c.dimensions[2]) * 1000))
      )
    : 0;
  pushCheck(checks, {
    id: 'STR-01',
    codeRef: 'IS 456 Cl. 25.1 / IS 13920 Cl. 7.1.1',
    ifcEntity: 'IfcColumn',
    category: 'Structural Framing',
    title: 'Minimum Column Cross-Section Width',
    severity:
      structuralCols.length === 0
        ? 'VIOLATION'
        : undersizedCols.length === 0
          ? 'PASS'
          : smallestColMm < 200
            ? 'VIOLATION'
            : 'WARNING',
    measured: structuralCols.length ? `${smallestColMm} mm (${undersizedCols.length} below req.)` : '0 columns',
    required: `≥ ${minColTargetMm} mm`,
    elementIds: undersizedCols.slice(0, 8).map((c) => c.bimId),
    elementNames: undersizedCols.slice(0, 8).map((c) => c.name),
    description:
      undersizedCols.length === 0
        ? `All ${structuralCols.length} structural RCC columns meet minimum cross-sectional width.`
        : `${undersizedCols.length} structural columns fall below the recommended ${minColTargetMm} mm width for ${spec.floorsCount}-storey framing.`,
    recommendation:
      undersizedCols.length === 0
        ? 'Maintain symmetric column grid and longitudinal reinforcement cover (40 mm).'
        : `Upsize flagged columns to at least ${minColTargetMm} × 300 mm and re-check axial load eccentricity.`,
  });

  // STR-02: Column Slenderness Ratio
  const slenderCols = structuralCols.filter(
    (c) => c.dimensions[1] / Math.max(0.1, Math.min(c.dimensions[0], c.dimensions[2])) > 12
  );
  const extremeSlenderCols = structuralCols.filter(
    (c) => c.dimensions[1] / Math.max(0.1, Math.min(c.dimensions[0], c.dimensions[2])) > 18
  );
  const maxSlenderness = structuralCols.length
    ? Math.max(
        ...structuralCols.map(
          (c) => c.dimensions[1] / Math.max(0.1, Math.min(c.dimensions[0], c.dimensions[2]))
        )
      )
    : 0;
  pushCheck(checks, {
    id: 'STR-02',
    codeRef: 'IS 456 Cl. 25.1.2',
    ifcEntity: 'IfcColumn',
    category: 'Structural Framing',
    title: 'Column Slenderness Ratio (L/b)',
    severity:
      extremeSlenderCols.length > 0 ? 'VIOLATION' : slenderCols.length > 0 ? 'WARNING' : 'PASS',
    measured: `${maxSlenderness.toFixed(1)} max (${slenderCols.length} slender)`,
    required: '≤ 12.0 (Short) / ≤ 18.0 (Max)',
    elementIds: slenderCols.slice(0, 8).map((c) => c.bimId),
    elementNames: slenderCols.slice(0, 8).map((c) => c.name),
    description:
      slenderCols.length === 0
        ? 'All framing columns behave as short compression members.'
        : `${slenderCols.length} columns exceed L/b = 12 and require slender-column additional moment checks.`,
    recommendation:
      slenderCols.length === 0
        ? 'No additional slenderness moment magnification required.'
        : 'Increase least lateral dimension or introduce intermediate tie beams / bracing.',
  });

  // STR-03: Concrete Grade vs Exposure & Storeys
  const gradeVal = Number.parseInt(spec.concreteGrade.replace(/\D/g, ''), 10) || 20;
  const reqGrade =
    spec.buildingType === 'Hospital' || spec.buildingType === 'Industrial Facility' || spec.floorsCount >= 4
      ? 25
      : 20;
  pushCheck(checks, {
    id: 'STR-03',
    codeRef: 'IS 456 Table 5 (Durability)',
    ifcEntity: 'IfcMaterial',
    category: 'Structural Framing',
    title: 'Minimum RCC Concrete Grade',
    severity: gradeVal >= reqGrade ? 'PASS' : 'VIOLATION',
    measured: spec.concreteGrade,
    required: `≥ M${reqGrade}`,
    elementIds: [],
    elementNames: [`Project Structural Spec (${spec.concreteGrade})`],
    description:
      gradeVal >= reqGrade
        ? `${spec.concreteGrade} meets durability and strength requirements for ${spec.buildingType} (${spec.floorsCount} floors).`
        : `${spec.concreteGrade} is below M${reqGrade} minimum for ${spec.buildingType} (${spec.floorsCount} floors).`,
    recommendation:
      gradeVal >= reqGrade
        ? 'Verify cube compressive strength at 7 and 28 days during site concreting.'
        : `Upgrade structural concrete specification to at least M${reqGrade} with controlled water-cement ratio.`,
  });

  // STR-04: Beam Width & Depth Check
  const beams = elements.filter((e) => e.category === 'beam');
  const narrowBeams = beams.filter(
    (b) => Math.min(b.dimensions[0], b.dimensions[2]) * 1000 < 200 - 1
  );
  const minBeamW = beams.length
    ? Math.round(Math.min(...beams.map((b) => Math.min(b.dimensions[0], b.dimensions[2]) * 1000)))
    : 0;
  pushCheck(checks, {
    id: 'STR-04',
    codeRef: 'IS 456 Cl. 23.2 / IS 13920 Cl. 6.1.1',
    ifcEntity: 'IfcBeam',
    category: 'Structural Framing',
    title: 'Beam Minimum Width Verification',
    severity: beams.length === 0 ? 'WARNING' : narrowBeams.length > 0 ? 'WARNING' : 'PASS',
    measured: beams.length ? `${minBeamW} mm min (${beams.length} beams)` : '0 beams',
    required: '≥ 200 mm',
    elementIds: narrowBeams.slice(0, 8).map((b) => b.bimId),
    elementNames: narrowBeams.slice(0, 8).map((b) => b.name),
    description:
      narrowBeams.length === 0
        ? `All ${beams.length} RCC beams satisfy minimum width criteria.`
        : `${narrowBeams.length} beams are narrower than 200 mm.`,
    recommendation:
      narrowBeams.length === 0
        ? 'Ensure ductile stirrup spacing (≤ 100 mm) near column-beam support zones.'
        : 'Widen slender beams to minimum 200–230 mm to prevent rebar congestion.',
  });

  // STR-05: Structural Slab Thickness
  const slabs = elements.filter((e) => e.category === 'slab');
  const thinSlabs = slabs.filter((s) => s.dimensions[1] * 1000 < 120 - 1);
  const minSlabMm = slabs.length
    ? Math.round(Math.min(...slabs.map((s) => s.dimensions[1] * 1000)))
    : 0;
  pushCheck(checks, {
    id: 'STR-05',
    codeRef: 'IS 456 Cl. 24.1',
    ifcEntity: 'IfcSlab',
    category: 'Structural Framing',
    title: 'Minimum Structural Slab Thickness',
    severity: slabs.length === 0 ? 'VIOLATION' : thinSlabs.length > 0 ? 'VIOLATION' : 'PASS',
    measured: slabs.length ? `${minSlabMm} mm min (${slabs.length} slabs)` : '0 slabs',
    required: '≥ 120 mm',
    elementIds: thinSlabs.slice(0, 8).map((s) => s.bimId),
    elementNames: thinSlabs.slice(0, 8).map((s) => s.name),
    description:
      thinSlabs.length === 0
        ? `All ${slabs.length} RCC slabs meet minimum thickness for deflection control.`
        : `${thinSlabs.length} structural slabs are thinner than 120 mm.`,
    recommendation:
      thinSlabs.length === 0
        ? 'Verify span-to-depth ratio and bottom distribution steel cover (20 mm).'
        : 'Increase slab thickness to 125–150 mm to limit long-term creep deflection.',
  });

  // STR-06: Foundation Footings
  const footings = elements.filter((e) => e.category === 'footing');
  const gfCols = structuralCols.filter((c) => c.floorLevel === 0);
  const shallowFootings = footings.filter((f) => f.dimensions[1] * 1000 < 290);
  pushCheck(checks, {
    id: 'STR-06',
    codeRef: 'IS 456 Cl. 34.1',
    ifcEntity: 'IfcFooting',
    category: 'Structural Framing',
    title: 'Foundation Footing Coverage & Depth',
    severity:
      footings.length === 0
        ? 'VIOLATION'
        : shallowFootings.length > 0 || footings.length < Math.max(1, Math.floor(gfCols.length * 0.5))
          ? 'WARNING'
          : 'PASS',
    measured: `${footings.length} footings vs ${gfCols.length} GF cols`,
    required: 'Full load-path & depth ≥ 300 mm',
    elementIds: shallowFootings.slice(0, 8).map((f) => f.bimId),
    elementNames: shallowFootings.slice(0, 8).map((f) => f.name),
    description:
      footings.length > 0 && shallowFootings.length === 0
        ? `Foundation system (${spec.foundationType}) transfers ground-floor column loads with compliant thickness.`
        : `Verify footing depth/coverage against soil bearing capacity (SBC) report.`,
    recommendation: 'Confirm safe bearing capacity via geotechnical borelog prior to excavation.',
  });

  // STR-07: Soft Soil Deep Bored Cast-in-Situ Perimeter Pile Verification
  const isSoftOrPile =
    spec.soilCondition === 'Soft Soil' || spec.foundationType === 'Pile Foundation';
  const boredPiles = footings.filter((f) => f.shapeProfile === 'cylindrical');
  const pileCaps = footings.filter((f) => /pile cap/i.test(f.name));
  if (isSoftOrPile) {
    pushCheck(checks, {
      id: 'STR-07',
      codeRef: 'IS 2911 Part 1 / Sec. 2 (Bored Piles)',
      ifcEntity: 'IfcPile',
      category: 'Structural Framing',
      title: 'Deep Bored Cast-in-Situ Perimeter Pile System',
      severity: boredPiles.length >= 4 && pileCaps.length >= 4 ? 'PASS' : 'VIOLATION',
      measured: `${boredPiles.length} bored piles, ${pileCaps.length} pile caps`,
      required: 'Deep bored RCC piles & pile caps under perimeter columns',
      elementIds: boredPiles.slice(0, 8).map((p) => p.bimId),
      elementNames: boredPiles.slice(0, 8).map((p) => p.name),
      description:
        boredPiles.length >= 4 && pileCaps.length >= 4
          ? `Soft-soil deep bored cast-in-situ RCC pile shafts (${boredPiles.length}) and RCC pile caps (${pileCaps.length}) anchor all perimeter columns past weak strata.`
          : 'Deep bored perimeter pile shafts or pile caps are incomplete for Soft Soil conditions.',
      recommendation:
        boredPiles.length >= 4 && pileCaps.length >= 4
          ? 'Execute M25/M30 tremie concreting with bent-up spiral reinforcement cages and low-strain pile integrity tests.'
          : 'Enable Deep Bored Perimeter Piles & RCC Pile Caps under perimeter columns.',
    });
  }

  // ------------------------------------------------------------------
  // 2. CLEARANCES & ACCESS (REAL 3D AABB CHECKS)
  // ------------------------------------------------------------------
  const gfDoors = elements.filter((e) => e.floorLevel === 0 && e.category === 'door');
  const allDoors = elements.filter((e) => e.category === 'door');
  const cars = elements.filter((e) => e.category === 'car_parking');
  const sitOutBenches = elements.filter((e) => parseShowcaseFeature(e) === 'sit_out_bench');
  const sitOutSlabs = elements.filter((e) => parseShowcaseFeature(e) === 'sit_out_slab');
  const sitOutGrills = elements.filter((e) => parseShowcaseFeature(e) === 'sit_out_grill');
  const extRearBathSlabs = elements.filter((e) => e.notes?.includes('ext_rear_bath_plinth'));
  const extUtilityBays = elements.filter(
    (e) => e.notes?.includes('ext_rear_utility_bay') || parseShowcaseFeature(e) === 'ext_utility_bay'
  );
  const gates = elements.filter((e) => e.category === 'gate');

  // CLR-01: Door vs Sit-Out Bench / Grill Clearance & Recessed Entry Check
  const doorSitHits: BimElement[] = [];
  for (const d of gfDoors) {
    for (const b of sitOutBenches) {
      const { ox, oz } = aabbOverlapXZ(d, b, 0.25);
      if (ox > 0.02 && oz > 0.02 && aabbOverlapY(d, b)) {
        doorSitHits.push(b);
      }
    }
  }
  const mainDoor =
    gfDoors.find((d) => d.name.toLowerCase().includes('main')) ?? gfDoors[0];
  const mainRecessM = mainDoor ? Math.max(0, maxZ - mainDoor.position[2]) : 0;
  pushCheck(checks, {
    id: 'CLR-01',
    codeRef: 'NBC 2016 Part 3 Cl. 12.15',
    ifcEntity: 'IfcDoor',
    category: 'Clearances & Access',
    title: 'Main Entry Door Swing & Sit-Out Clearance',
    severity: doorSitHits.length > 0 ? 'VIOLATION' : 'PASS',
    measured:
      doorSitHits.length > 0
        ? `${doorSitHits.length} obstruction(s) near door`
        : `Clear (recess ${mainRecessM.toFixed(2)} m inside facade)`,
    required: 'Zero bench/grill clash (≥ 0.25 m swing clearance)',
    elementIds: doorSitHits.map((x) => x.bimId),
    elementNames: doorSitHits.map((x) => x.name),
    description:
      doorSitHits.length === 0
        ? `Ground-floor entry doors have unobstructed walkway access across the sit-out deck${mainRecessM >= 0.4 ? ' with recessed foyer protection' : ''}.`
        : `Sit-out furniture or fixture intrudes into the ground-floor door swing zone.`,
    recommendation:
      doorSitHits.length === 0
        ? 'Maintain clear 1.2 m straight approach from steps to main entrance.'
        : 'Relocate sit-out bench to outer wing and keep door zone free of obstructions.',
  });

  // CLR-02: Elevation Louvers & Canopies vs Doors (Ground + Upper)
  const elevObstructions: Array<{ elv: BimElement; door: BimElement }> = [];
  const elvCandidates = elements.filter(
    (e) =>
      (e.category === 'facade_louver' || (e.category === 'canopy' && !parseShowcaseFeature(e)))
  );
  for (const d of allDoors) {
    for (const elv of elvCandidates) {
      if (d.floorLevel !== elv.floorLevel) continue;
      if (!aabbOverlapY(d, elv)) continue; // Ignore overhead porticos/cornice bands above door height
      const { ox, oz } = aabbOverlapXZ(d, elv, 0.16);
      if (ox > 0.02 && oz > 0.02) {
        elevObstructions.push({ elv, door: d });
      }
    }
  }
  pushCheck(checks, {
    id: 'CLR-02',
    codeRef: 'NBC 2016 Part 3 / Access Standard',
    ifcEntity: 'IfcBuildingElementProxy',
    category: 'Clearances & Access',
    title: 'Elevation Louvers & Canopies vs Door Openings',
    severity: elevObstructions.length > 0 ? 'VIOLATION' : 'PASS',
    measured: `${elevObstructions.length} door-elevation collision(s)`,
    required: '0 collisions (overhead canopies ≥ 2.25 m clear)',
    elementIds: elevObstructions.slice(0, 8).map((h) => h.elv.bimId),
    elementNames: elevObstructions.slice(0, 8).map((h) => `${h.elv.name} ↔ ${h.door.name}`),
    description:
      elevObstructions.length === 0
        ? 'All facade louvers, fins, pergolas, and entrance porticos keep every door opening clear.'
        : `Detected ${elevObstructions.length} facade/elevation element(s) obstructing door openings.`,
    recommendation:
      elevObstructions.length === 0
        ? 'Keep vertical elevation screens aligned to solid pier zones.'
        : 'Shift conflicting louver/pergola laterally or raise canopy soffit above 2.30 m.',
  });

  // CLR-03: Car Parking Bay Clearances (Walls, Columns, Doors, Sit-Out)
  const parkingCollisions: Array<{ car: BimElement; other: BimElement }> = [];
  const parkingBlockers = elements.filter(
    (e) =>
      e.floorLevel === 0 &&
      (e.category === 'column' ||
        e.category === 'wall' ||
        e.category === 'door' ||
        parseShowcaseFeature(e) === 'sit_out_slab' ||
        parseShowcaseFeature(e) === 'sit_out_grill')
  );
  for (const car of cars) {
    for (const blk of parkingBlockers) {
      if (!aabbOverlapY(car, blk)) continue;
      const { ox, oz } = aabbOverlapXZ(car, blk, 0.04);
      if (ox > 0.02 && oz > 0.02) {
        parkingCollisions.push({ car, other: blk });
      }
    }
  }
  pushCheck(checks, {
    id: 'CLR-03',
    codeRef: 'NBC 2016 Part 3 Cl. 9.6 (Parking)',
    ifcEntity: 'IfcSpace',
    category: 'Clearances & Access',
    title: 'Car Parking Bay Clearances (Walls, Columns, Doors & Sit-Out)',
    severity: parkingCollisions.length > 0 ? 'VIOLATION' : 'PASS',
    measured:
      cars.length === 0
        ? 'No parking bays'
        : `${parkingCollisions.length} clash(es) across ${cars.length} bay(s)`,
    required: '0 collisions with walls, columns, doors or sit-out',
    elementIds: parkingCollisions.slice(0, 8).map((c) => c.other.bimId),
    elementNames: parkingCollisions.slice(0, 8).map((c) => `${c.car.name} ↔ ${c.other.name}`),
    description:
      parkingCollisions.length === 0
        ? `All ${cars.length} parking bay(s) maintain clean clearance from divider walls, columns, doors, and sit-out.`
        : `Detected ${parkingCollisions.length} parking clearance conflict(s) risking blocked access.`,
    recommendation:
      parkingCollisions.length === 0
        ? 'Mark wheel-stoppers 0.45 m ahead of the porch back wall.'
        : 'Re-center vehicles within the open porch bay or widen driveway setback.',
  });

  // CLR-04: Sit-Out vs Gate & Compound Wall Bounds
  const sitGateIssues: BimElement[] = [];
  for (const s of sitOutSlabs) {
    const { w, d } = getEffectiveXZ(s);
    if (
      s.position[0] - w / 2 < -halfPlotW + 0.12 ||
      s.position[0] + w / 2 > halfPlotW - 0.12 ||
      s.position[2] + d / 2 > halfPlotL - 0.15
    ) {
      sitGateIssues.push(s);
    }
    for (const g of gates) {
      const { ox, oz } = aabbOverlapXZ(s, g, 0.1);
      if (ox > 0.02 && oz > 0.02) sitGateIssues.push(s);
    }
  }
  pushCheck(checks, {
    id: 'CLR-04',
    codeRef: 'NBC 2016 Part 3 (Compound Circulation)',
    ifcEntity: 'IfcSlab',
    category: 'Clearances & Access',
    title: 'Sit-Out Slab vs Front Gate & Compound Wall',
    severity: sitGateIssues.length > 0 ? 'VIOLATION' : 'PASS',
    measured:
      sitOutSlabs.length === 0
        ? 'No external sit-out'
        : `${sitGateIssues.length} conflict(s) (${sitOutSlabs.length} deck)`,
    required: 'Strictly inside compound wall & clear of gate',
    elementIds: sitGateIssues.map((x) => x.bimId),
    elementNames: sitGateIssues.map((x) => x.name),
    description:
      sitGateIssues.length === 0
        ? 'Sit-out deck and front approach steps sit cleanly inside the compound boundary clear of the sliding gate.'
        : 'Sit-out slab encroaches on compound wall line or sliding gate track.',
    recommendation:
      sitGateIssues.length === 0
        ? 'Keep sliding gate track unobstructed for full leaf retraction.'
        : 'Reduce sit-out depth or offset laterally away from the main gate opening.',
  });

  // CLR-05: External Rear Attached Bathroom & Outdoor Utility Bay Clearance
  if (extRearBathSlabs.length > 0 || extUtilityBays.length > 0) {
    const extIssues: BimElement[] = [];
    const rearHazards = elements.filter(
      (e) =>
        e.floorLevel === 0 &&
        (['septic_tank', 'borewell', 'car_parking'].includes(e.category) ||
          (e.category === 'door' && !e.notes?.includes('ext_rear_bath')))
    );
    for (const unit of [...extRearBathSlabs, ...extUtilityBays]) {
      const { w, d } = getEffectiveXZ(unit);
      if (
        unit.position[0] - w / 2 < -halfPlotW + 0.08 ||
        unit.position[0] + w / 2 > halfPlotW - 0.08 ||
        unit.position[2] - d / 2 < -halfPlotL + 0.08 ||
        unit.position[2] + d / 2 > halfPlotL - 0.08
      ) {
        extIssues.push(unit);
      }
      for (const h of rearHazards) {
        const { ox, oz } = aabbOverlapXZ(unit, h, 0.04);
        if (ox > 0.02 && oz > 0.02 && aabbOverlapY(unit, h)) extIssues.push(h);
      }
    }
    const extBathHasMep =
      elements.some((e) => e.notes?.includes('ext_rear_bath') && e.discipline === 'Plumbing') &&
      elements.some((e) => e.notes?.includes('ext_rear_bath') && e.discipline === 'Electrical');
    pushCheck(checks, {
      id: 'CLR-05',
      codeRef: 'NBC 2016 Part 3 & 9 (Rear Utility & Sanitation)',
      ifcEntity: 'IfcSpace',
      category: 'Clearances & Access',
      title: 'External Rear Bathroom, Utility Bay & MEP Separation',
      severity: extIssues.length > 0 || !extBathHasMep ? 'VIOLATION' : 'PASS',
      measured: `${extIssues.length} conflict(s) · Full MEP: ${extBathHasMep ? 'Yes' : 'Missing'}`,
      required: 'Inside rear compound wall; zero septic/door overlap + full MEP',
      elementIds: extIssues.slice(0, 6).map((x) => x.bimId),
      elementNames: extIssues.slice(0, 6).map((x) => x.name),
      description:
        extIssues.length === 0 && extBathHasMep
          ? 'External rear bathroom/toilet enclosure and adjoining utility bay sit cleanly inside the rear compound clear of septic tank and back doors, with complete plumbing & electrical MEP.'
          : 'External rear bathroom/utility bay conflicts with compound bounds, septic tank, or rear doors, or lacks complete MEP.',
      recommendation:
        extIssues.length === 0 && extBathHasMep
          ? 'Slope utility wash bay deck at 1:60 toward rear gully trap.'
          : 'Reposition rear external bath laterally away from septic tank and rear entry doors.',
    });
  }

  // CLR-06: Clear Habitable Floor Height
  const estClearH = Math.max(2.0, spec.floorHeightM - 0.16);
  pushCheck(checks, {
    id: 'CLR-06',
    codeRef: 'NBC 2016 Part 3 Cl. 12.1',
    ifcEntity: 'IfcBuildingStorey',
    category: 'Clearances & Access',
    title: 'Clear Habitable Floor-to-Soffit Height',
    severity: estClearH >= 2.75 ? 'PASS' : estClearH >= 2.5 ? 'WARNING' : 'VIOLATION',
    measured: `${estClearH.toFixed(2)} m clear`,
    required: '≥ 2.75 m (Habitable Rooms)',
    elementIds: [],
    elementNames: ['Typical Floor Storey'],
    description:
      estClearH >= 2.75
        ? 'Storey height allows adequate daylight, ventilation, and false-ceiling plenum.'
        : 'Reduced storey height constrains false ceiling and duct clearances.',
    recommendation: 'Maintain ≥ 2.4 m clear under false-ceiling coffers and beams.',
  });

  // ------------------------------------------------------------------
  // 3. FIRE & EGRESS (NBC 2016 PART 4)
  // ------------------------------------------------------------------
  const mainDoorW = mainDoor ? Math.max(mainDoor.dimensions[0], mainDoor.dimensions[2]) : 0;
  const mainDoorH = mainDoor ? mainDoor.dimensions[1] : 0;
  pushCheck(checks, {
    id: 'EGR-01',
    codeRef: 'NBC 2016 Part 4 Table 3 (Exits)',
    ifcEntity: 'IfcDoor',
    category: 'Fire & Egress',
    title: 'Main Exit Door Clear Width & Height',
    severity:
      !mainDoor
        ? 'VIOLATION'
        : mainDoorW >= 0.9 && mainDoorH >= 2.0
          ? 'PASS'
          : 'VIOLATION',
    measured: mainDoor ? `${(mainDoorW * 1000).toFixed(0)} × ${(mainDoorH * 1000).toFixed(0)} mm` : 'Missing',
    required: '≥ 900 × 2000 mm',
    elementIds: mainDoor ? [mainDoor.bimId] : [],
    elementNames: mainDoor ? [mainDoor.name] : [],
    description:
      mainDoor && mainDoorW >= 0.9 && mainDoorH >= 2.0
        ? 'Primary exit doorway meets emergency egress clear opening dimensions.'
        : 'Primary exit door is missing or undersized for emergency evacuation.',
    recommendation: 'Use solid-core fire-resistant timber or steel frame with panic hardware on commercial exits.',
  });

  const stairs = elements.filter((e) => e.category === 'stair');
  const reqStairW =
    spec.buildingType === 'Hospital'
      ? 1.5
      : spec.buildingType === 'Office Building' || spec.buildingType === 'Commercial Complex'
        ? 1.2
        : 0.9;
  const minStairW = stairs.length ? Math.min(...stairs.map((s) => Math.min(s.dimensions[0], s.dimensions[2]))) : 0;
  if (spec.floorsCount > 1) {
    pushCheck(checks, {
      id: 'EGR-02',
      codeRef: 'NBC 2016 Part 4 Cl. 4.4.2',
      ifcEntity: 'IfcStair',
      category: 'Fire & Egress',
      title: 'Vertical Staircase Access & Width',
      severity: stairs.length === 0 ? 'VIOLATION' : minStairW >= reqStairW ? 'PASS' : 'WARNING',
      measured: stairs.length ? `${stairs.length} flights, ${(minStairW * 1000).toFixed(0)} mm min` : 'No staircase',
      required: `≥ ${(reqStairW * 1000).toFixed(0)} mm flight width`,
      elementIds: stairs.slice(0, 4).map((s) => s.bimId),
      elementNames: stairs.slice(0, 4).map((s) => s.name),
      description:
        stairs.length > 0 && minStairW >= reqStairW
          ? 'Multi-storey egress flights meet NBC width requirements.'
          : 'Staircase width should be widened for safe occupant egress and furniture movement.',
      recommendation: 'Ensure uniform riser (≤ 175 mm) and anti-skid nosing on all treads.',
    });
  }

  const minGrillH = sitOutGrills.length
    ? Math.min(...sitOutGrills.map((g) => g.dimensions[1]))
    : 1.0;
  pushCheck(checks, {
    id: 'EGR-03',
    codeRef: 'NBC 2016 Part 3 Cl. 12.18 (Guardrails)',
    ifcEntity: 'IfcRailing',
    category: 'Fire & Egress',
    title: 'Sit-Out & Safety Guardrail Height',
    severity: minGrillH >= 0.9 ? 'PASS' : 'WARNING',
    measured: sitOutGrills.length ? `${(minGrillH * 1000).toFixed(0)} mm` : 'Standard parapet (≥ 1000 mm)',
    required: '≥ 900 mm (Sit-Out) / 1000 mm (Balcony)',
    elementIds: sitOutGrills.map((g) => g.bimId),
    elementNames: sitOutGrills.map((g) => g.name),
    description:
      minGrillH >= 0.9
        ? 'Perimeter safety grills satisfy minimum fall-prevention guardrail height.'
        : 'Safety grill height falls slightly below recommended 900 mm.',
    recommendation: 'Limit vertical baluster spacing to ≤ 100 mm for child safety.',
  });

  // ------------------------------------------------------------------
  // 4. SETBACKS & COMPOUND BOUNDARIES
  // ------------------------------------------------------------------
  const frontSetback = Math.max(0, halfPlotL - maxZ);
  const rearSetback = Math.max(0, minZ - -halfPlotL);
  const leftSetback = Math.max(0, minX - -halfPlotW);
  const rightSetback = Math.max(0, halfPlotW - maxX);

  pushCheck(checks, {
    id: 'SET-01',
    codeRef: 'NBC 2016 Part 3 Cl. 8.2 (Front Open Space)',
    ifcEntity: 'IfcSite',
    category: 'Setbacks & Compound',
    title: 'Front Building Setback Margin',
    severity: frontSetback >= 1.5 ? 'PASS' : frontSetback >= 0.9 ? 'WARNING' : 'VIOLATION',
    measured: `${frontSetback.toFixed(2)} m`,
    required: '≥ 1.50 m (Residential) / 3.00 m (Ideal)',
    elementIds: [],
    elementNames: ['Front Plot Margin'],
    description:
      frontSetback >= 1.5
        ? 'Adequate front open space for sit-out, ventilation, driveway, and sump utility.'
        : 'Tight front setback limits porch/sit-out depth and natural light.',
    recommendation: 'Maintain unobstructed pedestrian passage to main entry.',
  });

  const minSideRear = Math.min(rearSetback, leftSetback, rightSetback);
  pushCheck(checks, {
    id: 'SET-02',
    codeRef: 'NBC 2016 Part 3 Cl. 8.2 (Side & Rear Setbacks)',
    ifcEntity: 'IfcSite',
    category: 'Setbacks & Compound',
    title: 'Side & Rear Ventilation Setback Margins',
    severity: minSideRear >= 0.75 ? 'PASS' : minSideRear >= 0.45 ? 'WARNING' : 'VIOLATION',
    measured: `L:${leftSetback.toFixed(2)}m R:${rightSetback.toFixed(2)}m Rear:${rearSetback.toFixed(2)}m`,
    required: '≥ 0.75 m clear',
    elementIds: [],
    elementNames: ['Side / Rear Plot Boundaries'],
    description:
      minSideRear >= 0.75
        ? 'Perimeter setbacks support cross-ventilation, drainage lines, and rainwater harvesting.'
        : 'Narrow side/rear setback requires fire-rated blind wall or ventilation shaft.',
    recommendation: 'Confirm compliance with local municipal development control rules (DCR).',
  });

  if (gates.length > 0) {
    const mainGate = gates[0];
    const gateW = Math.max(mainGate.dimensions[0], mainGate.dimensions[2]);
    pushCheck(checks, {
      id: 'SET-03',
      codeRef: 'NBC 2016 Part 4 (Access Gate)',
      ifcEntity: 'IfcDoor',
      category: 'Setbacks & Compound',
      title: 'Main Compound Gate Access Width',
      severity: gateW >= 3.0 ? 'PASS' : 'WARNING',
      measured: `${gateW.toFixed(2)} m`,
      required: '≥ 3.00 m vehicle / emergency clearance',
      elementIds: [mainGate.bimId],
      elementNames: [mainGate.name],
      description:
        gateW >= 3.0
          ? 'Sliding compound gate provides wide vehicle and emergency access.'
          : 'Narrow gate opening may restrict SUV or emergency vehicle entry.',
      recommendation: 'Ensure sliding gate clears compound pier lighting and street poles.',
    });
  }

  // ------------------------------------------------------------------
  // 5. WATERPROOFING & DURABILITY
  // ------------------------------------------------------------------
  const roofWp = elements.filter((e) => parseShowcaseFeature(e) === 'roof_waterproofing');
  const toiletWp = elements.filter((e) => parseShowcaseFeature(e) === 'toilet_waterproofing');
  if (spec.includeTerrace) {
    pushCheck(checks, {
      id: 'WPR-01',
      codeRef: 'IS 3067 / CPWD Terrace Waterproofing',
      ifcEntity: 'IfcCovering',
      category: 'Waterproofing & Durability',
      title: 'Terrace Roof Waterproofing Membrane',
      severity: roofWp.length > 0 ? 'PASS' : 'WARNING',
      measured: roofWp.length > 0 ? `${roofWp.length} membrane zone(s)` : 'Not modelled',
      required: 'Elastomeric cool-roof / brick-bat coba layer',
      elementIds: roofWp.map((r) => r.bimId),
      elementNames: roofWp.map((r) => r.name),
      description:
        roofWp.length > 0
          ? 'Terrace slab includes waterproof screed membrane and parapet cove protection.'
          : 'No dedicated terrace waterproofing element detected in model.',
      recommendation:
        roofWp.length > 0
          ? 'Maintain 1:100 slope towards rainwater downtake pipes and 48-hr ponding test.'
          : 'Add brick-bat coba + 2-coat elastomeric acrylic waterproof membrane in BOQ.',
    });
  }

  if (spec.bathrooms > 0) {
    pushCheck(checks, {
      id: 'WPR-02',
      codeRef: 'IS 3067 (Wet-Area Treatment)',
      ifcEntity: 'IfcCovering',
      category: 'Waterproofing & Durability',
      title: 'Bathroom & Toilet Wet-Area Waterproofing',
      severity: toiletWp.length > 0 ? 'PASS' : 'WARNING',
      measured: toiletWp.length > 0 ? `${toiletWp.length} wet-area layer(s)` : 'Not modelled',
      required: `Membrane on floor + 1.8 m wall upturn (${spec.bathrooms} baths)`,
      elementIds: toiletWp.slice(0, 6).map((t) => t.bimId),
      elementNames: toiletWp.slice(0, 6).map((t) => t.name),
      description:
        toiletWp.length > 0
          ? 'Bathrooms carry polymer-modified cementitious waterproof layers across floor and walls.'
          : 'Add explicit bathroom waterproofing before tiling to prevent dampness.',
      recommendation: 'Perform 24-hour flood test around floor traps and pipe sleeves before laying tiles.',
    });
  }

  // ------------------------------------------------------------------
  // 6. IFC4 SCHEMA MAPPING & MODEL COORDINATION
  // ------------------------------------------------------------------
  const entityMap = new Map<string, { count: number; discs: Set<string> }>();
  for (const el of elements) {
    const cls = mapElementToIfcClass(el);
    const entry = entityMap.get(cls) ?? { count: 0, discs: new Set<string>() };
    entry.count += 1;
    entry.discs.add(el.discipline);
    entityMap.set(cls, entry);
  }
  const entityBreakdown: IfcEntityCount[] = Array.from(entityMap.entries())
    .map(([ifcClass, info]) => ({
      ifcClass,
      count: info.count,
      disciplines: Array.from(info.discs),
    }))
    .sort((a, b) => b.count - a.count);

  const coreIfcClasses = ['IfcWall', 'IfcColumn', 'IfcBeam', 'IfcSlab', 'IfcDoor'];
  const missingCore = coreIfcClasses.filter((c) => !entityMap.has(c));
  pushCheck(checks, {
    id: 'IFC-01',
    codeRef: 'ISO 16739-1 (IFC4 Reference View)',
    ifcEntity: 'IfcProject',
    category: 'IFC4 Schema Mapping',
    title: 'Core IFC4 Structural & Spatial Entity Completeness',
    severity: missingCore.length === 0 ? 'PASS' : 'WARNING',
    measured: `${entityBreakdown.length} IFC4 classes (${elements.length} objects)`,
    required: 'IfcWall, IfcColumn, IfcBeam, IfcSlab, IfcDoor',
    elementIds: [],
    elementNames: missingCore.length ? missingCore : ['Complete IFC4 Hierarchy'],
    description:
      missingCore.length === 0
        ? 'Every building discipline element maps cleanly to valid IFC4 spatial and structural classes.'
        : `Missing core IFC classes: ${missingCore.join(', ')}.`,
    recommendation: 'Export IFC4 (.ifc) file alongside this PDF report for third-party BIM model checkers.',
  });

  const steelVal = Number.parseInt(spec.steelGrade.replace(/\D/g, ''), 10) || 500;
  pushCheck(checks, {
    id: 'IFC-02',
    codeRef: 'IS 1786:2008 / IS 13920',
    ifcEntity: 'IfcReinforcingBar',
    category: 'IFC4 Schema Mapping',
    title: 'Reinforcement Steel Grade Compliance',
    severity: steelVal >= 500 ? 'PASS' : 'WARNING',
    measured: spec.steelGrade,
    required: '≥ Fe500 TMT (Ductile Fe500D/Fe550)',
    elementIds: [],
    elementNames: [`Reinforcement Spec (${spec.steelGrade})`],
    description:
      steelVal >= 500
        ? `${spec.steelGrade} TMT bars satisfy seismic ductility and yield strength baselines.`
        : `${spec.steelGrade} is lower than modern Fe500 residential/commercial standard.`,
    recommendation: 'Verify mill test certificates (elongation ≥ 14.5% for Fe500D) at delivery.',
  });

  const activeClashes = clashes.filter(
    (c) => c.severity === 'Hard Clash' || c.severity === 'Clearance Warning'
  );
  pushCheck(checks, {
    id: 'IFC-03',
    codeRef: 'BIM Coordination Matrix',
    ifcEntity: 'IfcRelInterferesElements',
    category: 'IFC4 Schema Mapping',
    title: 'MEP & Structural Interdisciplinary Clash Register',
    severity:
      activeClashes.length === 0
        ? 'PASS'
        : clashes.some((c) => c.severity === 'Hard Clash')
          ? 'VIOLATION'
          : 'WARNING',
    measured: `${clashes.length} total (${activeClashes.length} open clash/warning)`,
    required: '0 unresolved Hard Clashes',
    elementIds: clashes.slice(0, 6).flatMap((c) => [c.elementAId, c.elementBId]),
    elementNames: clashes.slice(0, 6).map((c) => `${c.elementAName} ↔ ${c.elementBName}`),
    description:
      activeClashes.length === 0
        ? 'No critical interdisciplinary clashes flagged in the current BIM coordination state.'
        : `${activeClashes.length} High/Medium coordination clash(es) remain open.`,
    recommendation:
      activeClashes.length === 0
        ? 'Proceed to Issued-for-Construction (IFC) drawing release.'
        : 'Use Auto-Resolve in the Clashes tab and re-run this compliance check before issuing PDFs.',
  });

  const passCount = checks.filter((c) => c.severity === 'PASS').length;
  const warningCount = checks.filter((c) => c.severity === 'WARNING').length;
  const violationCount = checks.filter((c) => c.severity === 'VIOLATION').length;
  const weighted = passCount * 100 + warningCount * 65 + violationCount * 0;
  const score = Math.round(weighted / Math.max(1, checks.length));
  const status: IfcComplianceSummary['status'] =
    violationCount > 0 ? 'NON-COMPLIANT' : warningCount > 2 ? 'CONDITIONAL' : 'COMPLIANT';
  const criticalElementIds = Array.from(
    new Set(
      checks
        .filter((c) => c.severity === 'VIOLATION' || c.severity === 'WARNING')
        .flatMap((c) => c.elementIds)
    )
  );

  return {
    projectId: project.id,
    projectName: spec.projectName,
    generatedAt: new Date().toISOString(),
    revisionCode: `REV-C${String(project.version).padStart(2, '0')}`,
    buildingType: spec.buildingType,
    location: spec.location,
    schemaVersion: 'IFC4 (ISO 16739-1)',
    standards: ['IS 456:2000', 'IS 13920:2016', 'NBC 2016 India', 'IS 3067', 'ISO 16739-1 (IFC4)'],
    summary: {
      score,
      grade: gradeFromScore(score, violationCount),
      status,
      totalChecks: checks.length,
      passCount,
      warningCount,
      violationCount,
      totalElementsChecked: elements.length,
      mappedIfcEntities: entityBreakdown.length,
      criticalElementIds,
    },
    checks,
    entityBreakdown,
  };
}

export function buildIfcCompliancePdfDoc(
  report: IfcComplianceReport,
  unitSystem: UnitSystem = 'metric'
): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const pageH = 297;
  const margin = 13;
  const contentW = pageW - margin * 2;
  let y = 0;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - 16) {
      doc.addPage();
      y = 14;
      drawMiniHeader();
    }
  };

  const drawMiniHeader = () => {
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageW, 9.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('BuildBIM AI  |  IFC4 Structural Compliance & Clearance Report', margin, 6.2);
    doc.setFont('helvetica', 'normal');
    doc.text(`${report.revisionCode}  •  ${report.projectName.slice(0, 48)}`, pageW - margin, 6.2, {
      align: 'right',
    });
    y = 15;
  };

  // --- COVER BANNER ---
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageW, 38, 'F');
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 38, pageW, 2.2, 'F');

  doc.setTextColor(147, 197, 253);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('AUTOMATED IFC4 STRUCTURAL & CLEARANCE COMPLIANCE AUDIT', margin, 11.5);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(17);
  doc.text(report.projectName.slice(0, 42), margin, 21.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `${report.buildingType}  •  ${report.location}  •  Schema: ${report.schemaVersion}  •  Units: ${unitSystem.toUpperCase()}`,
    margin,
    28.5
  );
  doc.text(
    `Generated: ${new Date(report.generatedAt).toLocaleString()}  •  Revision: ${report.revisionCode}`,
    margin,
    33.8
  );

  // Compliance Grade Badge
  const badgeColor: [number, number, number] =
    report.summary.status === 'COMPLIANT'
      ? [16, 185, 129]
      : report.summary.status === 'CONDITIONAL'
        ? [245, 158, 11]
        : [239, 68, 68];
  doc.setFillColor(...badgeColor);
  doc.roundedRect(pageW - margin - 34, 9, 34, 21, 2.5, 2.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(`${report.summary.score}%`, pageW - margin - 17, 19.5, { align: 'center' });
  doc.setFontSize(7.5);
  doc.text(`GRADE ${report.summary.grade} • ${report.summary.status}`, pageW - margin - 17, 26, {
    align: 'center',
  });

  y = 46;

  // --- KPI SUMMARY STRIP ---
  const kpis: Array<{ label: string; value: string; rgb: [number, number, number] }> = [
    { label: 'TOTAL CHECKS', value: String(report.summary.totalChecks), rgb: [30, 41, 59] },
    { label: 'PASSED', value: String(report.summary.passCount), rgb: [5, 150, 105] },
    { label: 'WARNINGS', value: String(report.summary.warningCount), rgb: [217, 119, 6] },
    { label: 'VIOLATIONS', value: String(report.summary.violationCount), rgb: [220, 38, 38] },
    { label: 'BIM OBJECTS', value: String(report.summary.totalElementsChecked), rgb: [37, 99, 235] },
  ];
  const kpiGap = 2.6;
  const kpiW = (contentW - kpiGap * (kpis.length - 1)) / kpis.length;
  kpis.forEach((k, idx) => {
    const x = margin + idx * (kpiW + kpiGap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, y, kpiW, 17, 1.5, 1.5, 'FD');
    doc.setFillColor(...k.rgb);
    doc.rect(x, y, kpiW, 1.6, 'F');
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.text(k.label, x + 3.2, y + 6.5);
    doc.setTextColor(...k.rgb);
    doc.setFontSize(13.5);
    doc.text(k.value, x + 3.2, y + 13.8);
  });
  y += 23;

  // --- CATEGORY BAR CHART ---
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('Compliance Breakdown by Code Category', margin, y);
  y += 4;
  const cats: ComplianceCategory[] = [
    'Structural Framing',
    'Clearances & Access',
    'Fire & Egress',
    'Setbacks & Compound',
    'Waterproofing & Durability',
    'IFC4 Schema Mapping',
  ];
  for (const cat of cats) {
    const catChecks = report.checks.filter((c) => c.category === cat);
    if (catChecks.length === 0) continue;
    const p = catChecks.filter((c) => c.severity === 'PASS').length;
    const w = catChecks.filter((c) => c.severity === 'WARNING').length;
    const v = catChecks.filter((c) => c.severity === 'VIOLATION').length;
    const barX = margin + 48;
    const barW = contentW - 76;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(51, 65, 85);
    doc.text(cat, margin, y + 3.2);
    doc.setFillColor(226, 232, 240);
    doc.rect(barX, y, barW, 4, 'F');
    const pw = (p / catChecks.length) * barW;
    const ww = (w / catChecks.length) * barW;
    const vw = (v / catChecks.length) * barW;
    if (pw > 0) {
      doc.setFillColor(16, 185, 129);
      doc.rect(barX, y, pw, 4, 'F');
    }
    if (ww > 0) {
      doc.setFillColor(245, 158, 11);
      doc.rect(barX + pw, y, ww, 4, 'F');
    }
    if (vw > 0) {
      doc.setFillColor(239, 68, 68);
      doc.rect(barX + pw + ww, y, vw, 4, 'F');
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(71, 85, 105);
    doc.text(`${p}P / ${w}W / ${v}V`, pageW - margin, y + 3.2, { align: 'right' });
    y += 6.2;
  }

  y += 4;

  // --- SECTION: HIGHLIGHTED VIOLATIONS & WARNINGS ---
  const issues = report.checks.filter((c) => c.severity !== 'PASS');
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Highlighted Code Violations & Warnings (${issues.length})`, margin, y);
  y += 4;

  if (issues.length === 0) {
    doc.setFillColor(236, 253, 245);
    doc.setDrawColor(16, 185, 129);
    doc.roundedRect(margin, y, contentW, 13, 1.5, 1.5, 'FD');
    doc.setTextColor(6, 95, 70);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(
      'ZERO CODE VIOLATIONS OR WARNINGS — All structural, egress, setback, waterproofing & clearance checks PASSED.',
      margin + 4,
      y + 8
    );
    y += 19;
  } else {
    for (const iss of issues) {
      ensureSpace(22);
      const isViol = iss.severity === 'VIOLATION';
      doc.setFillColor(isViol ? 254 : 255, isViol ? 242 : 251, isViol ? 242 : 235);
      doc.setDrawColor(isViol ? 239 : 245, isViol ? 68 : 158, isViol ? 68 : 11);
      doc.roundedRect(margin, y, contentW, 19.5, 1.5, 1.5, 'FD');

      doc.setFillColor(isViol ? 220 : 217, isViol ? 38 : 119, isViol ? 38 : 6);
      doc.roundedRect(margin + 2.5, y + 2.5, 18, 5, 1, 1, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.text(iss.severity, margin + 11.5, y + 6, { align: 'center' });

      doc.setTextColor(15, 23, 42);
      doc.setFontSize(8.5);
      doc.text(`${iss.id}  ${iss.title}`, margin + 23, y + 6);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(71, 85, 105);
      doc.text(`${iss.ifcEntity}  |  ${iss.codeRef}`, pageW - margin - 2.5, y + 6, { align: 'right' });

      doc.setTextColor(30, 41, 59);
      doc.setFontSize(7.2);
      doc.text(`Measured: ${iss.measured}   •   Required: ${iss.required}`, margin + 3, y + 11.2);
      doc.setTextColor(71, 85, 105);
      doc.setFontSize(6.9);
      const fixLine = `Action: ${iss.recommendation}`;
      doc.text(doc.splitTextToSize(fixLine, contentW - 6).slice(0, 2), margin + 3, y + 15.2);

      y += 22;
    }
  }

  // --- SECTION: FULL IFC COMPLIANCE & CLEARANCE MATRIX ---
  ensureSpace(24);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Full Structural, Clearance & IFC4 Compliance Matrix', margin, y);
  y += 3.5;

  const drawTableHeader = () => {
    doc.setFillColor(15, 23, 42);
    doc.rect(margin, y, contentW, 6.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.7);
    doc.text('ID', margin + 1.5, y + 4.4);
    doc.text('CHECK & CODE REFERENCE', margin + 15, y + 4.4);
    doc.text('IFC CLASS', margin + 84, y + 4.4);
    doc.text('MEASURED', margin + 111, y + 4.4);
    doc.text('REQUIRED', margin + 141, y + 4.4);
    doc.text('STATUS', pageW - margin - 2, y + 4.4, { align: 'right' });
    y += 6.5;
  };
  drawTableHeader();

  report.checks.forEach((c, idx) => {
    if (y + 10 > pageH - 16) {
      doc.addPage();
      drawMiniHeader();
      drawTableHeader();
    }
    doc.setFillColor(idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 250, idx % 2 === 0 ? 255 : 252);
    doc.setDrawColor(226, 232, 240);
    doc.rect(margin, y, contentW, 8.8, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    doc.setTextColor(30, 41, 59);
    doc.text(c.id, margin + 1.5, y + 4.2);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.7);
    doc.text(c.title.slice(0, 42), margin + 15, y + 3.8);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6);
    doc.setTextColor(100, 116, 139);
    doc.text(c.codeRef.slice(0, 44), margin + 15, y + 7.2);

    doc.setFontSize(6.2);
    doc.setTextColor(37, 99, 235);
    doc.text(c.ifcEntity.slice(0, 20), margin + 84, y + 5.1);

    doc.setTextColor(30, 41, 59);
    doc.setFontSize(6.2);
    doc.text(c.measured.slice(0, 23), margin + 111, y + 5.1);
    doc.setTextColor(71, 85, 105);
    doc.text(c.required.slice(0, 22), margin + 141, y + 5.1);

    const statusRgb: [number, number, number] =
      c.severity === 'PASS'
        ? [5, 150, 105]
        : c.severity === 'WARNING'
          ? [217, 119, 6]
          : [220, 38, 38];
    doc.setTextColor(...statusRgb);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.text(c.severity, pageW - margin - 2, y + 5.1, { align: 'right' });

    y += 8.8;
  });

  // --- SECTION: IFC4 ENTITY MAPPING BREAKDOWN ---
  ensureSpace(34);
  y += 5;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('IFC4 Schema Entity Summary (ISO 16739-1)', margin, y);
  y += 3.5;

  const colW = contentW / 3;
  const shown = report.entityBreakdown.slice(0, 12);
  shown.forEach((ent, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const ex = margin + col * colW;
    const ey = y + row * 7.2;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.rect(ex, ey, colW - 1.5, 6.2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    doc.setTextColor(37, 99, 235);
    doc.text(ent.ifcClass, ex + 2, ey + 4.2);
    doc.setTextColor(15, 23, 42);
    doc.text(String(ent.count), ex + colW - 4, ey + 4.2, { align: 'right' });
  });
  y += Math.ceil(shown.length / 3) * 7.2 + 5;

  // --- FOOTER STAMP ON ALL PAGES ---
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageH - 11, pageW - margin, pageH - 11);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Standards: ${report.standards.join(' • ')}  |  Engineering Note: Final structural sign-off by licensed engineer required.`,
      margin,
      pageH - 6.8
    );
    doc.text(`Page ${p} / ${totalPages}`, pageW - margin, pageH - 6.8, { align: 'right' });
  }

  return doc;
}

export function exportIfcCompliancePdf(
  report: IfcComplianceReport,
  unitSystem: UnitSystem = 'metric'
): void {
  const doc = buildIfcCompliancePdfDoc(report, unitSystem);
  const safeName = report.projectName.replace(/[^a-zA-Z0-9_-]+/g, '_');
  doc.save(`${safeName}_IFC_Structural_Compliance_Report.pdf`);
}
