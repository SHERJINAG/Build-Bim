import {
  supportsPackageTiers,
  type BbsRow,
  type BimElement,
  type BimProject,
  type BoqItem,
  type DesignPackageTier,
  type QuantityItem,
  type UnitSystem,
} from './types';
import { campusBuildingBounds } from './industrialCampus';
import {
  CUM_TO_CUFT,
  floorLabel,
  KG_TO_LBS,
  M_TO_FT,
  SQM_TO_SQFT,
} from './units';
import {
  getUnderStairMeta,
  parseShowcaseFeature,
  parseUnderStairIdea,
  resolveUnderStairIdea,
} from './showcaseHouseEngine';
import { classifyArchitecturalLight } from './elevationHousesEngine';

export function computeRouteLengthM(el: BimElement): number {
  if (el.routePoints && el.routePoints.length >= 2) {
    let total = 0;
    for (let i = 1; i < el.routePoints.length; i++) {
      const [x1, y1, z1] = el.routePoints[i - 1];
      const [x2, y2, z2] = el.routePoints[i];
      total += Math.hypot(x2 - x1, y2 - y1, z2 - z1);
    }
    return total;
  }
  return Math.max(el.dimensions[0], el.dimensions[1], el.dimensions[2]);
}

function convertValue(
  metricQty: number,
  metricUnit: string,
  unitSystem: UnitSystem
): { quantity: number; unit: string } {
  if (unitSystem === 'metric') {
    return { quantity: Number(metricQty.toFixed(2)), unit: metricUnit };
  }
  if (metricUnit === 'm³') {
    return { quantity: Number((metricQty * CUM_TO_CUFT).toFixed(1)), unit: 'cu.ft' };
  }
  if (metricUnit === 'm²') {
    return { quantity: Number((metricQty * SQM_TO_SQFT).toFixed(1)), unit: 'sq.ft' };
  }
  if (metricUnit === 'm') {
    return { quantity: Number((metricQty * M_TO_FT).toFixed(1)), unit: 'ft' };
  }
  if (metricUnit === 'kg') {
    return { quantity: Number((metricQty * KG_TO_LBS).toFixed(1)), unit: 'lb' };
  }
  return { quantity: Number(metricQty.toFixed(2)), unit: metricUnit };
}

export function extractBBS(project: BimProject): BbsRow[] {
  const rows: BbsRow[] = [];
  const footings = project.elements.filter((e) => e.category === 'footing');
  const columns = project.elements.filter((e) => e.category === 'column');
  const beams = project.elements.filter((e) => e.category === 'beam');
  const slabs = project.elements.filter((e) => e.category === 'slab');

  const shallowFootings = footings.filter((e) => e.shapeProfile !== 'cylindrical');
  const boredPiles = footings.filter((e) => e.shapeProfile === 'cylindrical');

  if (shallowFootings.length > 0) {
    const f0 = shallowFootings[0];
    const spec = f0.rebarSpec;
    const dia = spec?.mainBarDiaMm ?? 12;
    const cover = (spec?.coverMm ?? 50) / 1000;
    const avgW = shallowFootings.reduce((s, f) => s + f.dimensions[0], 0) / shallowFootings.length;
    const avgD = shallowFootings.reduce((s, f) => s + f.dimensions[2], 0) / shallowFootings.length;
    const barsPerDir = Math.max(6, Math.ceil((avgW - 2 * cover) / 0.15) + 1);
    const numBars = shallowFootings.length * barsPerDir * 2;
    const cutLen = Number((avgW - 2 * cover + 0.3).toFixed(2));
    const totalLen = Number((numBars * cutLen).toFixed(2));
    const unitWt = Number(((dia * dia) / 162).toFixed(3));
    rows.push({
      barMark: 'F-01',
      memberGroup: `Footings & Pile Caps (${shallowFootings.length} Nos)`,
      shape: `U-Hook Mesh (${avgW.toFixed(2)}×${avgD.toFixed(2)}m)`,
      barDiaMm: dia,
      steelGrade: project.spec.steelGrade,
      numBars,
      cutLengthM: cutLen,
      totalLengthM: totalLen,
      unitWeightKgPerM: unitWt,
      totalWeightKg: Number((totalLen * unitWt).toFixed(1)),
    });
  }

  if (boredPiles.length > 0) {
    const p0 = boredPiles[0];
    const pSpec = p0.rebarSpec;
    const mainDia = pSpec?.mainBarDiaMm ?? 16;
    const barsPerPile = pSpec?.mainBarCount ?? 6;
    const avgDepth = boredPiles.reduce((s, p) => s + p.dimensions[1], 0) / boredPiles.length;
    const avgDiaM = boredPiles.reduce((s, p) => s + p.dimensions[0], 0) / boredPiles.length;
    const cutLenMain = Number((avgDepth + 0.65).toFixed(2));
    const numMain = boredPiles.length * barsPerPile;
    const totalLenMain = Number((numMain * cutLenMain).toFixed(2));
    const unitWtMain = Number(((mainDia * mainDia) / 162).toFixed(3));
    rows.push({
      barMark: 'P-01',
      memberGroup: `Deep Bored RCC Piles (${boredPiles.length} Piles)`,
      shape: `Circular Cage Vertical + 650mm Pile Cap Anchorage`,
      barDiaMm: mainDia,
      steelGrade: project.spec.steelGrade,
      numBars: numMain,
      cutLengthM: cutLenMain,
      totalLengthM: totalLenMain,
      unitWeightKgPerM: unitWtMain,
      totalWeightKg: Number((totalLenMain * unitWtMain).toFixed(1)),
    });

    const spiralDia = pSpec?.stirrupDiaMm ?? 8;
    const pitchM = (pSpec?.stirrupSpacingMm ?? 150) / 1000;
    const ringDiaM = Math.max(0.22, avgDiaM - 0.1);
    const ringPerim = Math.PI * ringDiaM + 0.12;
    const turnsPerPile = Math.ceil(avgDepth / pitchM);
    const numTurns = boredPiles.length * turnsPerPile;
    const totalLenSpiral = Number((numTurns * ringPerim).toFixed(2));
    const unitWtSpiral = Number(((spiralDia * spiralDia) / 162).toFixed(3));
    rows.push({
      barMark: 'P-02',
      memberGroup: `Bored Pile Helical Spiral Links (${Math.round(avgDiaM * 1000)}mm Dia)`,
      shape: `Continuous Helical Spiral @${pSpec?.stirrupSpacingMm ?? 150}c/c`,
      barDiaMm: spiralDia,
      steelGrade: project.spec.steelGrade,
      numBars: numTurns,
      cutLengthM: Number(ringPerim.toFixed(2)),
      totalLengthM: totalLenSpiral,
      unitWeightKgPerM: unitWtSpiral,
      totalWeightKg: Number((totalLenSpiral * unitWtSpiral).toFixed(1)),
    });
  }

  if (columns.length > 0) {
    const c0 = columns[0];
    const spec = c0.rebarSpec;
    const mainDia = spec?.mainBarDiaMm ?? 16;
    const barsPerCol = spec?.mainBarCount ?? 6;
    const avgH = columns.reduce((s, c) => s + c.dimensions[1], 0) / columns.length;
    const lapLen = (50 * mainDia) / 1000;
    const cutLenMain = Number((avgH + lapLen).toFixed(2));
    const numMain = columns.length * barsPerCol;
    const totalLenMain = Number((numMain * cutLenMain).toFixed(2));
    const unitWtMain = Number(((mainDia * mainDia) / 162).toFixed(3));
    rows.push({
      barMark: 'C-01',
      memberGroup: `RCC Columns (${columns.length} Nos)`,
      shape: 'Vertical Main + 50d Lap',
      barDiaMm: mainDia,
      steelGrade: project.spec.steelGrade,
      numBars: numMain,
      cutLengthM: cutLenMain,
      totalLengthM: totalLenMain,
      unitWeightKgPerM: unitWtMain,
      totalWeightKg: Number((totalLenMain * unitWtMain).toFixed(1)),
    });

    const tieDia = spec?.stirrupDiaMm ?? 8;
    const spacingM = (spec?.stirrupSpacingMm ?? 150) / 1000;
    const tiesPerCol = Math.ceil(avgH / spacingM) + 1;
    const numTies = columns.length * tiesPerCol;
    const perim = 2 * ((c0.dimensions[0] - 0.08) + (c0.dimensions[2] - 0.08)) + 0.16;
    const cutLenTie = Number(perim.toFixed(2));
    const totalLenTie = Number((numTies * cutLenTie).toFixed(2));
    const unitWtTie = Number(((tieDia * tieDia) / 162).toFixed(3));
    rows.push({
      barMark: 'C-02',
      memberGroup: `Column Lateral Ties`,
      shape: 'Closed Rectangular Stirrup + 135° Hook',
      barDiaMm: tieDia,
      steelGrade: project.spec.steelGrade,
      numBars: numTies,
      cutLengthM: cutLenTie,
      totalLengthM: totalLenTie,
      unitWeightKgPerM: unitWtTie,
      totalWeightKg: Number((totalLenTie * unitWtTie).toFixed(1)),
    });
  }

  if (beams.length > 0) {
    const b0 = beams[0];
    const spec = b0.rebarSpec;
    const mainDia = spec?.mainBarDiaMm ?? 16;
    const barsPerBeam = spec?.mainBarCount ?? 4;
    const totalSpan = beams.reduce(
      (s, b) => s + Math.max(b.dimensions[0], b.dimensions[2]),
      0
    );
    const avgSpan = totalSpan / beams.length;
    const cutLenMain = Number((avgSpan + 0.6).toFixed(2));
    const numMain = beams.length * barsPerBeam;
    const totalLenMain = Number((numMain * cutLenMain).toFixed(2));
    const unitWtMain = Number(((mainDia * mainDia) / 162).toFixed(3));
    rows.push({
      barMark: 'B-01',
      memberGroup: `Plinth & Floor Beams (${beams.length} Nos)`,
      shape: 'Straight Top/Bottom + Ld Anchorage',
      barDiaMm: mainDia,
      steelGrade: project.spec.steelGrade,
      numBars: numMain,
      cutLengthM: cutLenMain,
      totalLengthM: totalLenMain,
      unitWeightKgPerM: unitWtMain,
      totalWeightKg: Number((totalLenMain * unitWtMain).toFixed(1)),
    });

    const stDia = spec?.stirrupDiaMm ?? 8;
    const stSpacing = (spec?.stirrupSpacingMm ?? 150) / 1000;
    const totalStirrups = Math.ceil(totalSpan / stSpacing);
    const cutLenSt = Number((2 * (0.18 + 0.3) + 0.16).toFixed(2));
    const totalLenSt = Number((totalStirrups * cutLenSt).toFixed(2));
    const unitWtSt = Number(((stDia * stDia) / 162).toFixed(3));
    rows.push({
      barMark: 'B-02',
      memberGroup: 'Beam Shear Stirrups',
      shape: '2-Legged Closed Stirrup',
      barDiaMm: stDia,
      steelGrade: project.spec.steelGrade,
      numBars: totalStirrups,
      cutLengthM: cutLenSt,
      totalLengthM: totalLenSt,
      unitWeightKgPerM: unitWtSt,
      totalWeightKg: Number((totalLenSt * unitWtSt).toFixed(1)),
    });
  }

  if (slabs.length > 0) {
    const slabArea = slabs.reduce(
      (s, sl) => s + sl.dimensions[0] * sl.dimensions[2],
      0
    );
    const dia = 10;
    const spacing = 0.15;
    let totalLen = 0;
    let totalBars = 0;
    for (const sl of slabs) {
      const sw = sl.dimensions[0];
      const sd = sl.dimensions[2];
      const bx = Math.ceil(sd / spacing) + 1;
      const bz = Math.ceil(sw / spacing) + 1;
      totalBars += bx + bz;
      totalLen += bx * Math.max(0.5, sw - 0.04) + bz * Math.max(0.5, sd - 0.04);
    }
    const unitWt = Number(((dia * dia) / 162).toFixed(3));
    rows.push({
      barMark: 'S-01',
      memberGroup: `RCC Slabs (${slabArea.toFixed(1)} m²)`,
      shape: 'Cranked Main + Distribution Grid @150c/c',
      barDiaMm: dia,
      steelGrade: project.spec.steelGrade,
      numBars: totalBars,
      cutLengthM: Number((totalLen / Math.max(1, totalBars)).toFixed(2)),
      totalLengthM: Number(totalLen.toFixed(2)),
      unitWeightKgPerM: unitWt,
      totalWeightKg: Number((totalLen * unitWt).toFixed(1)),
    });
  }

  return rows;
}

export function extractQuantities(
  project: BimProject,
  unitSystem: UnitSystem
): QuantityItem[] {
  const items: QuantityItem[] = [];
  const pushItem = (
    id: string,
    category: string,
    discipline: QuantityItem['discipline'],
    floor: string,
    description: string,
    formula: string,
    metricQty: number,
    metricUnit: string
  ) => {
    if (metricQty <= 0) return;
    const conv = convertValue(metricQty, metricUnit, unitSystem);
    items.push({
      id,
      category,
      discipline,
      floor,
      description,
      formula,
      quantity: conv.quantity,
      unit: conv.unit,
      metricQty: Number(metricQty.toFixed(2)),
      metricUnit,
    });
  };

  const byCat = (cat: BimElement['category']) =>
    project.elements.filter((e) => e.category === cat);

  // 1. Earthwork Excavation
  const exc = byCat('excavation');
  const excVol = exc.reduce((s, e) => s + e.dimensions[0] * e.dimensions[1] * e.dimensions[2], 0);
  pushItem(
    'Q-EXC',
    'Earthwork',
    'Foundation',
    'Foundation',
    'Foundation Pit Earthwork Excavation',
    `${exc.length} pits × Σ(L × W × D)`,
    excVol,
    'm³'
  );

  // 2. PCC M10
  const pcc = byCat('pcc');
  const pccVol = pcc.reduce((s, e) => s + e.dimensions[0] * e.dimensions[1] * e.dimensions[2], 0);
  pushItem(
    'Q-PCC',
    'Foundation Concrete',
    'Foundation',
    'Foundation',
    'Plain Cement Concrete (M10) Levelling Bed',
    `${pcc.length} beds × Σ(L × W × t)`,
    pccVol,
    'm³'
  );

  // 3. Footings, Pile Caps, Pedestals & Deep Bored Cast-in-Situ RCC Piles Concrete
  const boredPiles = byCat('footing').filter((e) => e.shapeProfile === 'cylindrical');
  const pilVol = boredPiles.reduce((s, p) => {
    const r = (p.dimensions[0] + p.dimensions[2]) / 4;
    return s + Math.PI * r * r * p.dimensions[1];
  }, 0);
  const pileCapsAndFootings = byCat('footing').filter((e) => e.shapeProfile !== 'cylindrical');
  const ftg = [...pileCapsAndFootings, ...byCat('pedestal')];
  const ftgVol = ftg.reduce((s, e) => s + e.dimensions[0] * e.dimensions[1] * e.dimensions[2], 0);
  const hasPileCaps = pileCapsAndFootings.some((e) => e.name.toLowerCase().includes('pile cap'));
  pushItem(
    'Q-FTG',
    'Foundation Concrete',
    'Foundation',
    'Foundation',
    hasPileCaps
      ? `RCC ${project.spec.concreteGrade} Footings, Cast-in-Situ Pile Caps & Pedestals`
      : `RCC ${project.spec.concreteGrade} Footings & Pedestals`,
    `${ftg.length} elements × Σ(L × W × H)`,
    ftgVol,
    'm³'
  );

  if (boredPiles.length > 0) {
    const totalPileRunM = boredPiles.reduce((s, p) => s + p.dimensions[1], 0);
    pushItem(
      'Q-PIL',
      'Deep Bored Pile Foundation',
      'Foundation',
      'Foundation',
      `Deep Bored Cast-in-Situ RCC ${project.spec.concreteGrade} Perimeter & Column Piles`,
      `${boredPiles.length} bored piles (${totalPileRunM.toFixed(1)} r.m total) × π × r² × L`,
      pilVol,
      'm³'
    );
  }

  // 4. Columns, Beams, Slabs, Lintels, Stairs RCC
  const cols = byCat('column');
  const colVol = cols.reduce((s, e) => s + e.dimensions[0] * e.dimensions[1] * e.dimensions[2], 0);
  pushItem(
    'Q-COL',
    'Structural Concrete',
    'Structural',
    'All Floors',
    `RCC ${project.spec.concreteGrade} Columns Concrete Supply`,
    `${cols.length} cols × Σ(b × d × H)`,
    colVol,
    'm³'
  );

  const colShutterArea = Number(
    cols
      .reduce(
        (s, c) =>
          s +
          (c.shapeProfile === 'cylindrical'
            ? Math.PI * ((c.dimensions[0] + c.dimensions[2]) / 2) * c.dimensions[1]
            : 2 * (c.dimensions[0] + c.dimensions[2]) * c.dimensions[1]),
        0
      )
      .toFixed(2)
  );
  if (colShutterArea > 0) {
    pushItem(
      'Q-COL-FRM',
      'Column Formwork & Shuttering',
      'Structural',
      'All Floors',
      'Column Shuttering, MS Yokes, Tie-Rods & Plumb Push-Pull Props',
      `${cols.length} cols × Σ(Perimeter × H)`,
      colShutterArea,
      'm²'
    );
  }
  if (colVol > 0) {
    pushItem(
      'Q-COL-PR',
      'Column Concreting & Curing',
      'Structural',
      'All Floors',
      'Column Concreting, Tremie Hopper Pouring, Needle Vibration & Hessian Curing',
      `${cols.length} cols × Pouring, 40mm Needle Vibration & 14d Gunny-Bag Curing`,
      colVol,
      'm³'
    );
  }

  const beams = [...byCat('beam'), ...byCat('lintel')];
  const beamVol = beams.reduce((s, e) => s + e.dimensions[0] * e.dimensions[1] * e.dimensions[2], 0);
  pushItem(
    'Q-BM',
    'Structural Concrete',
    'Structural',
    'All Floors',
    `RCC ${project.spec.concreteGrade} Plinth, Floor Beams & Lintels`,
    `${beams.length} beams × Σ(b × d × L)`,
    beamVol,
    'm³'
  );

  const slabs = [...byCat('slab'), ...byCat('balcony')];
  const slabArea = slabs.reduce((s, e) => {
    const gross = e.dimensions[0] * e.dimensions[2];
    const hole = (e.cutouts ?? []).reduce((hs, c) => hs + c.width * c.depth, 0);
    return s + Math.max(gross * 0.25, gross - hole);
  }, 0);
  const slabVol = slabs.reduce((s, e) => {
    const gross = e.dimensions[0] * e.dimensions[2];
    const hole = (e.cutouts ?? []).reduce((hs, c) => hs + c.width * c.depth, 0);
    return s + Math.max(gross * 0.25, gross - hole) * e.dimensions[1];
  }, 0);
  pushItem(
    'Q-SLB',
    'Structural Concrete',
    'Structural',
    'All Floors',
    `RCC ${project.spec.concreteGrade} Floor, Mezzanine & Roof Slabs`,
    `${slabs.length} slabs × Σ(L × W − stair cutouts) × t`,
    slabVol,
    'm³'
  );

  const stairs = byCat('stair');
  const stairVol = stairs.reduce((s, e) => {
    const [w, h, d] = e.dimensions;
    const flightW = Math.max(0.55, (w - Math.min(0.16, Math.max(0.1, w * 0.065))) / 2);
    const landingD = Math.min(1.05, Math.max(0.72, d * 0.34));
    const runD = Math.max(0.6, d - landingD);
    const slopeLen = Math.hypot(runD, h * 0.5);
    const waistVol = 2 * flightW * slopeLen * 0.16;
    const stepsVol = 2 * flightW * ((0.5 * runD * (h * 0.5)) / 8);
    const landingVol = w * landingD * 0.18;
    return s + waistVol + stepsVol + landingVol;
  }, 0);
  pushItem(
    'Q-STR',
    'Structural Concrete',
    'Structural',
    'All Floors',
    `RCC ${project.spec.concreteGrade} Waist Slab, Mid-Landing & Steps`,
    `${stairs.length} dog-legged stairs × (2 waist slabs + folded steps + landing)`,
    stairVol,
    'm³'
  );

  // 4a. Centering, Shuttering & Telescopic Prop Formwork (Footings, Beams, Slabs & Stairs; Columns itemized in Q-COL-FRM)
  const ftgShutterArea = ftg.reduce(
    (s, f) => s + 2 * (f.dimensions[0] + f.dimensions[2]) * f.dimensions[1],
    0
  );
  const beamShutterArea = beams.reduce((s, b) => {
    const span = Math.max(b.dimensions[0], b.dimensions[2]);
    const bw = Math.min(b.dimensions[0], b.dimensions[2]);
    return s + (bw + 2 * b.dimensions[1]) * span;
  }, 0);
  const slabEdgeArea = slabs.reduce(
    (s, sl) => s + 2 * (sl.dimensions[0] + sl.dimensions[2]) * sl.dimensions[1],
    0
  );
  const stairShutterArea = stairs.reduce(
    (s, st) => s + st.dimensions[0] * Math.hypot(st.dimensions[2] * 0.66, st.dimensions[1] * 0.5) * 2 + st.dimensions[0] * st.dimensions[1],
    0
  );
  const shutteringArea = Number(
    (ftgShutterArea + beamShutterArea + slabArea + slabEdgeArea + stairShutterArea).toFixed(2)
  );
  pushItem(
    'Q-FRM',
    'Formwork & Centering',
    'Structural',
    'All Floors',
    'Centering, Shuttering & Formwork for Slabs, Beams, Stairs & Footings',
    `18mm plywood soffits, side boards & MS Acro-Prop jacks (${slabs.length} slabs, ${beams.length} beams, ${stairs.length} stairs)`,
    shutteringArea,
    'm²'
  );
  const totalConcreteM3 = pccVol + ftgVol + pilVol + colVol + beamVol + slabVol + stairVol;
  const sandTonnes = Number((totalConcreteM3 * 0.45 * 1.6).toFixed(2));
  pushItem(
    'Q-SAND',
    'Sand & Aggregates',
    'Structural',
    'All Floors',
    'Washed Zone-II Manufactured Sand (M-Sand) / River Sand for Concrete & Mortar',
    `Calculated sand tonnage (${sandTonnes} Tonnes)`,
    Math.max(4.5, sandTonnes),
    'Tonnes'
  );

  // 4a-ii. Slab Concrete Pouring, Line Pumping, Needle Vibration & Ponding Curing
  if (slabArea > 0) {
    pushItem(
      'Q-SLB-PR',
      'Slab Concrete Pouring',
      'Structural',
      'All Floors',
      'Slab Concrete Pouring, Boom/Line Pumping, Needle Vibration & Ponding Curing',
      `${slabs.length} slabs × Net Poured Slab Area (power trowel screed + 14d curing)`,
      slabArea,
      'm²'
    );
  }

  // 4b. Architectural Staircase & Balcony Handrails (Linear Meters)
  const balconies = byCat('balcony');
  const stairHandrailM = stairs.reduce((s, e) => {
    const w = e.dimensions[0];
    const d = e.dimensions[2];
    return s + 2 * d + w;
  }, 0);
  const balconyHandrailM = balconies.reduce((s, e) => {
    const bw = e.dimensions[0];
    const bd = e.dimensions[2];
    return s + bw + 2 * bd;
  }, 0);
  const totalHandrailM = Number((stairHandrailM + balconyHandrailM).toFixed(2));
  const tiersEligible = supportsPackageTiers(project.spec.buildingType);
  const intTierForQty: DesignPackageTier = tiersEligible
    ? (project.spec.interiorTier ?? 'Normal')
    : 'Normal';
  if (totalHandrailM > 0) {
    const hndDesc =
      intTierForQty === 'Ultra'
        ? 'Elite Handrail System (PVD Gold Stanchions, Smoked Fluted Glass, Rosewood Rail & LED)'
        : intTierForQty === 'Premium'
          ? 'Elite Handrail System (SS-304 Stanchions, Toughened Glass & Burma Teak Top Rail)'
          : 'Standard MS Tubular Staircase & Balcony Safety Handrail';
    pushItem(
      'Q-HND',
      'Architectural Handrails',
      'Interior',
      'All Floors',
      hndDesc,
      `${stairs.length} stairs + ${balconies.length} balconies × Σ(Inclined Runs + Landings + Perimeters)`,
      totalHandrailM,
      'm'
    );
  }

  // 5. Steel Reinforcement (from BBS — Column Bars & Ties + Footing/Beam/Slab TMT)
  const bbs = extractBBS(project);
  const totalSteelKg = bbs.reduce((s, r) => s + r.totalWeightKg, 0);
  const colMainKg = bbs.find((r) => r.barMark === 'C-01')?.totalWeightKg ?? 0;
  const colTieKg = bbs.find((r) => r.barMark === 'C-02')?.totalWeightKg ?? 0;
  const colSteelKg = Number((colMainKg + colTieKg).toFixed(1));
  if (colSteelKg > 0) {
    pushItem(
      'Q-COL-STL',
      'Column Reinforcement Steel',
      'Reinforcement',
      'All Floors',
      `Column ${project.spec.steelGrade} TMT Reinforcement (Main Longitudinal Bars & Lateral Stirrups)`,
      `BBS Marks C-01 (${colMainKg.toFixed(1)} kg) + C-02 (${colTieKg.toFixed(1)} kg)`,
      colSteelKg,
      'kg'
    );
  }
  const otherSteelKg = Number(Math.max(0, totalSteelKg - colSteelKg).toFixed(1));
  if (otherSteelKg > 0) {
    pushItem(
      'Q-STL',
      'Reinforcement Steel',
      'Reinforcement',
      'All Floors',
      `Footings, Beams & Slabs ${project.spec.steelGrade} TMT Reinforcement (BBS Derived)`,
      `Σ(Bar Length × d²/162) across F-01, B-01, B-02 & S-01`,
      otherSteelKg,
      'kg'
    );
  }

  // 5b. Pre-Engineered Building (PEB) Framing, Z-Purlins & PUF Galvalume Roof Across All Industrial Buildings
  const pebPortals = byCat('peb_portal');
  const pebPurlins = byCat('peb_purlin');
  const pebRoofs = byCat('roof').filter((e) => e.name.toLowerCase().includes('peb'));
  const campusBuildings =
    project.spec.buildingType === 'Industrial Facility'
      ? (project.spec.industrialCampusBuildings ?? [])
      : [];
  const pebCampusCount = campusBuildings.filter((b) => b.pebEnabled).length;

  const mainPortalKg = pebPortals.reduce((s, p) => s + (p.dimensions[0] + 4.8) * 38.5, 0);
  const campusPortalKg = campusBuildings
    .filter((b) => b.pebEnabled)
    .reduce((s, b) => {
      const { width, depth, totalHeight } = campusBuildingBounds(b);
      const frames = Math.max(3, Math.ceil(depth / 5.5) + 1);
      return s + frames * (width + 2 * Math.min(totalHeight, 5.5)) * 34;
    }, 0);
  const totalPebPortalKg = mainPortalKg + campusPortalKg;
  if (totalPebPortalKg > 0) {
    pushItem(
      'Q-PEB-P',
      'PEB Structural Steel',
      'Structural',
      'Roof / Industrial Campus',
      'PEB Built-Up Tapered Steel Portal Frames (Columns & Rafters)',
      `${pebPortals.length} main + ${pebCampusCount} campus PEB portal buildings × Span × 36kg/m`,
      totalPebPortalKg,
      'kg'
    );
  }

  const mainPurlinKg = pebPurlins.reduce((s, p) => s + p.dimensions[2] * 5.2, 0);
  const campusPurlinKg = campusBuildings
    .filter((b) => b.pebEnabled)
    .reduce((s, b) => s + 6 * campusBuildingBounds(b).depth * 5.2, 0);
  const totalPebPurlinKg = mainPurlinKg + campusPurlinKg;
  if (totalPebPurlinKg > 0) {
    pushItem(
      'Q-PEB-S',
      'PEB Structural Steel',
      'Structural',
      'Roof / Industrial Campus',
      'PEB Cold-Formed GI Z-Purlins, Sag Rods & Wall Girts',
      `${pebPurlins.length} main + ${pebCampusCount * 6} campus Z-purlin runs × 5.2kg/m`,
      totalPebPurlinKg,
      'kg'
    );
  }

  const mainPebRoofArea = pebRoofs.reduce((s, r) => s + r.dimensions[0] * r.dimensions[2] * 1.12, 0);
  const campusPebRoofArea = campusBuildings
    .filter((b) => b.pebEnabled)
    .reduce((s, b) => {
      const { width, depth } = campusBuildingBounds(b);
      return s + width * depth * 1.12;
    }, 0);
  const totalPebCladArea = mainPebRoofArea + campusPebRoofArea;
  if (totalPebCladArea > 0) {
    pushItem(
      'Q-PEB-C',
      'PEB Roofing & Cladding',
      'Architectural',
      'Roof / Industrial Campus',
      'PEB Pre-Painted Galvalume PUF Insulated Roofing, Cladding & Turbo Vents',
      `Sloped PEB roof area across main plant + ${pebCampusCount} PEB estate buildings`,
      totalPebCladArea,
      'm²'
    );
  }

  // 6. Blockwork / Brick Masonry vs Aerocon Prefab Panels (Separately Extracted!)
  const walls = [...byCat('wall'), ...byCat('parapet')];
  const aerocons = byCat('aerocon_panel');
  const doors = byCat('door');
  const shutters = byCat('rolling_shutter');
  const windows = byCat('window');
  const openingArea = [...doors, ...shutters, ...windows].reduce(
    (s, o) => s + Math.max(o.dimensions[0], o.dimensions[2]) * o.dimensions[1],
    0
  );

  const grossWallVol = walls.reduce(
    (s, w) => s + w.dimensions[0] * w.dimensions[1] * w.dimensions[2],
    0
  );
  const aeroconArea = aerocons.reduce(
    (s, a) => s + Math.max(a.dimensions[0], a.dimensions[2]) * a.dimensions[1],
    0
  );
  const wallFaceArea = walls.reduce(
    (s, w) => s + Math.max(w.dimensions[0], w.dimensions[2]) * w.dimensions[1],
    0
  );
  const totalWallArea = wallFaceArea + aeroconArea;
  const masonryShare = totalWallArea > 0 ? wallFaceArea / totalWallArea : 1;
  const aeroconShare = totalWallArea > 0 ? aeroconArea / totalWallArea : 0;

  const avgWallT = 0.17;
  const netWallVol = Math.max(0, grossWallVol - openingArea * masonryShare * avgWallT);
  if (walls.length > 0 && netWallVol > 0.1) {
    pushItem(
      'Q-MSN',
      'Masonry',
      'Architectural',
      'All Floors',
      `Blockwork / Brick Masonry (Net of Openings)`,
      `ΣWall Vol (${grossWallVol.toFixed(1)}m³) - Openings (${(openingArea * masonryShare * avgWallT).toFixed(1)}m³)`,
      netWallVol,
      'm³'
    );
  }

  const netAeroconArea = Math.max(0, aeroconArea - openingArea * aeroconShare);
  if (aerocons.length > 0 && netAeroconArea > 0.5) {
    pushItem(
      'Q-AER',
      'Prefab Partitions',
      'Architectural',
      'All Floors',
      'Aerocon Fiber-Cement Sandwich Wall Panels (100mm)',
      `ΣPanel Area (${aeroconArea.toFixed(1)}m²) - Openings (${(openingArea * aeroconShare).toFixed(1)}m²)`,
      netAeroconArea,
      'm²'
    );
  }

  // 6b. External MS Cuplock Scaffolding, Catwalk Planks & Green Safety Net Staging
  const structPerimeterEls = project.elements.filter(
    (e) => e.floorLevel >= 0 && e.floorLevel < 99 && (e.category === 'wall' || e.category === 'column')
  );
  let scMinX = -project.spec.plotWidthM * 0.36;
  let scMaxX = project.spec.plotWidthM * 0.36;
  let scMinZ = -project.spec.plotLengthM * 0.36;
  let scMaxZ = project.spec.plotLengthM * 0.36;
  if (structPerimeterEls.length > 0) {
    scMinX = Infinity;
    scMaxX = -Infinity;
    scMinZ = Infinity;
    scMaxZ = -Infinity;
    for (const el of structPerimeterEls) {
      scMinX = Math.min(scMinX, el.position[0] - el.dimensions[0] / 2);
      scMaxX = Math.max(scMaxX, el.position[0] + el.dimensions[0] / 2);
      scMinZ = Math.min(scMinZ, el.position[2] - el.dimensions[2] / 2);
      scMaxZ = Math.max(scMaxZ, el.position[2] + el.dimensions[2] / 2);
    }
  }
  const scaffoldPerimeter = 2 * (Math.max(3, scMaxX - scMinX + 1.5) + Math.max(3, scMaxZ - scMinZ + 1.5));
  const scaffoldHeight = 0.45 + project.spec.floorsCount * project.spec.floorHeightM + 0.4;
  const scaffoldArea = Number((scaffoldPerimeter * scaffoldHeight).toFixed(2));
  pushItem(
    'Q-SCF',
    'Scaffolding & Staging',
    'Architectural',
    'All Floors',
    'External MS Cuplock Scaffolding, Catwalk Planks & Emerald HDPE Green Safety Net',
    `Perimeter (${scaffoldPerimeter.toFixed(1)}m) × Elevation Staging Ht (${scaffoldHeight.toFixed(1)}m)`,
    scaffoldArea,
    'm²'
  );

  // 7. Toilet & Pantry Dado Wall Tiling (up to 2.1m height around wet rooms)
  const wetRooms = project.rooms.filter(
    (r) =>
      !r.isVoid &&
      (r.name.toLowerCase().includes('toilet') ||
        r.name.toLowerCase().includes('bathroom') ||
        r.name.toLowerCase().includes('pantry'))
  );
  const dadoArea = wetRooms.reduce(
    (s, r) => s + 2 * (r.width + r.depth) * 2.1,
    0
  );
  if (dadoArea > 0) {
    pushItem(
      'Q-DADO',
      'Flooring & Tiling',
      'Interior',
      'All Floors',
      'Bathroom & Pantry Wall Dado Glazed Tiles (2.1m Ht)',
      `${wetRooms.length} wet rooms × Perimeter × 2.1m`,
      dadoArea,
      'm²'
    );
  }

  // 8. Plastering & Painting (Both faces of masonry walls + Aerocon faces + ceiling minus dado)
  const netPlasterArea = Math.max(
    10,
    2 * wallFaceArea - 2 * openingArea * masonryShare - dadoArea * 0.5
  );
  pushItem(
    'Q-PLS',
    'Plastering',
    'Architectural',
    'All Floors',
    'Internal & External Cement Wall Plastering (12mm Int + 15mm Ext CM 1:4)',
    `2×Blockwork Face - Openings - Dado`,
    netPlasterArea,
    'm²'
  );
  const ceilPlasterArea = Math.max(6, slabArea * 0.65);
  pushItem(
    'Q-PLS-CEIL',
    'Plastering',
    'Architectural',
    'All Floors',
    'RCC Ceiling Neat Cement Plastering & Punning (6mm CM 1:3)',
    `65% × Gross Slab Soffit Area`,
    ceilPlasterArea,
    'm²'
  );
  const paintArea = Math.max(10, netPlasterArea + ceilPlasterArea + 2 * netAeroconArea);
  pushItem(
    'Q-PNT',
    'Finishes',
    'Architectural',
    'All Floors',
    `Painting (${project.spec.exteriorPaintColor} Ext / ${project.spec.interiorPaintColor} Int)`,
    `Plastered Masonry + Ceiling + Aerocon Panel Faces`,
    paintArea,
    'm²'
  );

  // 9. Flooring Tiles / Epoxy + Skirting & Grouting (Exclude Open-to-Below High-Bay Voids!)
  const activeRooms = project.rooms.filter((r) => !r.isVoid);
  const roomFloorArea = activeRooms.reduce((s, r) => s + r.width * r.depth, 0);
  const tileArea = roomFloorArea > 0 ? roomFloorArea : slabArea * 0.85;
  pushItem(
    'Q-FLR',
    'Flooring & Tiling',
    'Interior',
    'All Floors',
    project.spec.buildingType === 'Industrial Facility'
      ? 'Industrial Epoxy Flooring & Toilet Anti-Skid Tiles'
      : 'Vitrified & Anti-Skid Ceramic Flooring Tiles',
    `${activeRooms.length} active rooms × Σ(L × W) (excl. voids)`,
    tileArea,
    'm²'
  );
  const tileSkirtingM = activeRooms.reduce((s, r) => s + 2 * (r.width + r.depth) * 0.72, 0);
  if (tileSkirtingM > 2) {
    pushItem(
      'Q-TIL-SKR',
      'Flooring & Tiling',
      'Interior',
      'All Floors',
      '100mm Vitrified Tile Skirting, Polymer Adhesive & Epoxy Grouting',
      `${activeRooms.length} rooms × Net Perimeter × 0.1m`,
      tileSkirtingM,
      'm'
    );
  }

  // 10. Doors, Rolling Shutters & Windows
  pushItem(
    'Q-DOR',
    'Doors & Windows',
    'Architectural',
    'All Floors',
    'Teakwood, Steel, Fire-Rated & WPC Doors',
    `Count of door elements`,
    doors.length,
    'Nos'
  );
  if (shutters.length > 0) {
    const shutterArea = shutters.reduce(
      (s, sh) => s + Math.max(sh.dimensions[0], sh.dimensions[2]) * sh.dimensions[1],
      0
    );
    pushItem(
      'Q-SHT',
      'Doors & Windows',
      'Architectural',
      'All Floors',
      'Motorized Galvanized Industrial Rolling Shutters',
      `${shutters.length} shutters × Σ(W × H)`,
      shutterArea,
      'm²'
    );
  }
  pushItem(
    'Q-WIN',
    'Doors & Windows',
    'Architectural',
    'All Floors',
    'UPVC / Aluminium Glazed Windows & Ventilators',
    `Count of window/ventilator elements`,
    windows.length,
    'Nos'
  );

  // 11. Interior Furniture, Home Appliances, TV Showcase, POP Ceilings & Industrial Machinery
  const applianceCats = new Set([
    'fridge',
    'washing_machine',
    'microwave',
    'geyser',
    'water_purifier',
    'study_desk',
    'coffee_table',
    'dressing_table',
    'shoe_rack',
  ]);
  const machines = byCat('industrial_machine');
  const medicalEquipment = project.elements.filter((e) =>
    ['xray_scanner', 'icu_equipment'].includes(e.category)
  );
  const tvUnits = byCat('tv_showcase');
  const wallShelves = byCat('wall_shelf');
  const popCeilings = byCat('ceiling_pop');
  const appliances = project.elements.filter((e) => applianceCats.has(e.category));
  const furniture = project.elements.filter(
    (e) =>
      e.discipline === 'Interior' &&
      ![
        'industrial_machine',
        'tv_showcase',
        'wall_shelf',
        'ceiling_pop',
        'xray_scanner',
        'icu_equipment',
      ].includes(e.category) &&
      !applianceCats.has(e.category)
  );
  pushItem(
    'Q-INT',
    'Interior Fitout',
    'Interior',
    'All Floors',
    'Chairs, Sofa, Full Modular Kitchen, Pantry, Dining, Beds & Wardrobes',
    `Count of movable & modular interior BIM objects`,
    furniture.length,
    'Nos'
  );
  if (wallShelves.length > 0) {
    pushItem(
      'Q-SHF',
      'Wall-Mounted Shelves',
      'Interior',
      'All Floors',
      'Wall-Mounted Storage, Book, Medical & Tool Shelves',
      `Count of wall-mounted multi-tier shelf assemblies`,
      wallShelves.length,
      'Nos'
    );
  }
  if (appliances.length > 0) {
    pushItem(
      'Q-APP',
      'Household Appliances & Fitout',
      'Interior',
      'All Floors',
      'Fridge, Washing Machine, Microwave, Geyser, RO Purifier, Study Desk & Vanity Tables',
      `Count of household appliance & specialty furniture assemblies`,
      appliances.length,
      'Nos'
    );
  }
  if (tvUnits.length > 0) {
    pushItem(
      'Q-TV',
      'Interior Fitout',
      'Interior',
      'All Floors',
      'Wall TV & Wood Showcase Console Units',
      `Count of TV showcase assemblies`,
      tvUnits.length,
      'Nos'
    );
  }
  if (popCeilings.length > 0) {
    const popArea = popCeilings.reduce((s, p) => s + p.dimensions[0] * p.dimensions[2], 0);
    pushItem(
      'Q-POP',
      'Interior Fitout',
      'Interior',
      'All Floors',
      'Gypsum Cove POP False Ceiling w/ LED Spots',
      `${popCeilings.length} ceiling trays × Σ(L × W)`,
      popArea,
      'm²'
    );
  }
  if (machines.length > 0) {
    pushItem(
      'Q-MCH',
      'Industrial Equipment',
      'Interior',
      'Ground Floor',
      'Heavy Industrial CNC / Production Machinery',
      `Count of high-bay machinery assemblies`,
      machines.length,
      'Nos'
    );
  }
  if (medicalEquipment.length > 0) {
    pushItem(
      'Q-MED',
      'Hospital Medical Equipment',
      'Interior',
      'All Floors',
      'Hospital Diagnostic X-Ray / CT Scanner & ICU Ventilator Stations',
      `Count of medical diagnostic & critical care installations`,
      medicalEquipment.length,
      'Nos'
    );
  }

  // 12. Plumbing Pipes & Sanitary Fixtures (WCs, Urinals, Showers, Basins, Tank, Pump)
  const supplyPipes = byCat('pipe_supply');
  const drainPipes = [...byCat('pipe_drain'), ...byCat('pipe_rain')];
  const supplyLen = supplyPipes.reduce((s, p) => s + computeRouteLengthM(p), 0);
  const drainLen = drainPipes.reduce((s, p) => s + computeRouteLengthM(p), 0);
  pushItem(
    'Q-PLM-S',
    'Plumbing',
    'Plumbing',
    'All Floors',
    'CPVC Water Supply Pipes (25mm–32mm)',
    `Σ 3D Route Polylines (${supplyPipes.length} runs)`,
    supplyLen,
    'm'
  );
  pushItem(
    'Q-PLM-D',
    'Plumbing',
    'Plumbing',
    'All Floors',
    'UPVC SWR Soil, Waste & Rainwater Pipes (75–110mm)',
    `Σ 3D Route Polylines (${drainPipes.length} runs)`,
    drainLen,
    'm'
  );

  const sanitary = project.elements.filter((e) =>
    ['toilet', 'urinal', 'shower', 'sink', 'tank', 'pump'].includes(e.category)
  );
  pushItem(
    'Q-PLM-F',
    'Plumbing',
    'Plumbing',
    'All Floors',
    'WCs, Urinals, Showers, Washbasins, OHT/Sump Tanks & Pump',
    `Count of sanitary & water storage fixtures`,
    sanitary.length,
    'Nos'
  );

  const taps = byCat('tap');
  if (taps.length > 0) {
    pushItem(
      'Q-TAP',
      'Plumbing',
      'Plumbing',
      'All Floors',
      'CP Brass Bib-Cocks, Pillar Mixers & Kitchen/Pantry Taps',
      `Count of tap & faucet fittings`,
      taps.length,
      'Nos'
    );
  }

  const septics = byCat('septic_tank');
  if (septics.length > 0) {
    pushItem(
      'Q-SEP',
      'Plumbing',
      'Plumbing',
      'Ground Floor',
      'RCC 3-Chamber Septic Tank & Soak Pit Assembly',
      `Count of underground septic treatment units`,
      septics.length,
      'Nos'
    );
  }

  const borewells = byCat('borewell');
  if (borewells.length > 0) {
    pushItem(
      'Q-BOR',
      'Plumbing',
      'Plumbing',
      'Ground Floor',
      '6" Deep Borewell Drilling, Casing & Submersible Pump',
      `Count of borewell & submersible installations`,
      borewells.length,
      'Nos'
    );
  }

  // 13. Electrical Conduits, Wires, Tube Lights, Street Lights & Fixtures
  const conduits = byCat('conduit');
  const conduitLen = conduits.reduce((s, c) => s + computeRouteLengthM(c), 0);
  pushItem(
    'Q-ELC-C',
    'Electrical',
    'Electrical',
    'All Floors',
    'FRLS PVC Concealed Conduits (25mm)',
    `Σ 3D Conduit Routes (${conduits.length} loops)`,
    conduitLen,
    'm'
  );
  pushItem(
    'Q-ELC-W',
    'Electrical',
    'Electrical',
    'All Floors',
    'FRLS Copper Wiring (1.5 / 2.5 / 4.0 sqmm)',
    `3.2 × Conduit Run Length (Phase + Neutral + Earth)`,
    conduitLen * 3.2,
    'm'
  );
  const elecDevices = project.elements.filter((e) =>
    ['db_panel', 'light_fixture', 'fan', 'switch_socket'].includes(e.category)
  );
  pushItem(
    'Q-ELC-D',
    'Electrical',
    'Electrical',
    'All Floors',
    'Distribution Boards, LED Panels, Fans & Switchboards',
    `Count of electrical devices`,
    elecDevices.length,
    'Nos'
  );
  const tubeLights = byCat('tube_light');
  if (tubeLights.length > 0) {
    pushItem(
      'Q-TUB',
      'Electrical',
      'Electrical',
      'All Floors',
      '2ft/4ft Linear LED Tube Lights & Industrial Battens',
      `Count of linear LED tube light fixtures`,
      tubeLights.length,
      'Nos'
    );
  }
  const streetLights = byCat('street_light');
  if (streetLights.length > 0) {
    pushItem(
      'Q-STLGT',
      'Exterior Lighting',
      'Exterior',
      'Ground Floor',
      'Outdoor Octagonal GI LED Street Light Poles',
      `Count of street luminaire poles`,
      streetLights.length,
      'Nos'
    );
  }
  const ebMeters = byCat('eb_meter');
  if (ebMeters.length > 0) {
    pushItem(
      'Q-EB-MTR',
      'Electrical',
      'Electrical',
      'Ground Floor',
      'Electricity Board (EB) 3-Phase Digital Service Meter Board & Pillar',
      `Count of utility EB service meter panels & UG service cable`,
      ebMeters.length,
      'Nos'
    );
  }
  const electricMotors = byCat('electric_motor');
  if (electricMotors.length > 0) {
    pushItem(
      'Q-MOT-PMP',
      'Mechanical & Pumping',
      'Electrical',
      'Ground Floor',
      'Electric Water Lifting Motor (1.5HP/3HP TEFC) w/ DOL Starter & NRV',
      `Count of electric water motor & starter assemblies`,
      electricMotors.length,
      'Nos'
    );
  }

  // 14. HVAC Ducts, Exhausts & AC Units
  const ducts = byCat('duct');
  const ductLen = ducts.reduce((s, d) => s + computeRouteLengthM(d), 0);
  const ductSheetArea = ductLen * 2 * (0.35 + 0.22);
  pushItem(
    'Q-HVC-D',
    'HVAC',
    'HVAC',
    'All Floors',
    '24G GI Rectangular Supply/Return Ducting',
    `Duct Length (${ductLen.toFixed(1)}m) × Perimeter (1.14m)`,
    ductSheetArea,
    'm²'
  );
  const acUnits = [...byCat('ac_unit'), ...byCat('diffuser'), ...byCat('exhaust')];
  pushItem(
    'Q-HVC-U',
    'HVAC',
    'HVAC',
    'All Floors',
    'AC Units, Toilet Exhaust Fans & Diffusers',
    `Count of HVAC equipment & terminals`,
    acUnits.length,
    'Nos'
  );

  // 15. Floor-wise built-up slab area (shows exact partial/mezzanine area per floor)
  for (let f = 0; f < project.spec.floorsCount; f++) {
    const fSlabs = slabs.filter((s) => s.floorLevel === f);
    const fArea = fSlabs.reduce((acc, s) => acc + s.dimensions[0] * s.dimensions[2], 0);
    if (fArea > 0) {
      pushItem(
        `Q-FLR-${f}`,
        'Floor Built-Up Area',
        'Architectural',
        floorLabel(f),
        `${floorLabel(f)} Structural Slab Area`,
        `Σ(Slab L × W)`,
        fArea,
        'm²'
      );
    }
  }

  // 16. Industrial Campus Estate Master Plan Buildings (10-20 Sheds, Canteen & College-Style Hostels)
  if (campusBuildings.length > 0) {
    const sheds = campusBuildings.filter(
      (b) => b.kind === 'peb_factory' || b.kind === 'peb_warehouse' || b.kind === 'admin_rd'
    );
    const canteens = campusBuildings.filter((b) => b.kind === 'canteen');
    const hostels = campusBuildings.filter(
      (b) => b.kind === 'hostel_boys' || b.kind === 'hostel_girls'
    );
    const sumBuiltArea = (list: typeof campusBuildings) =>
      list.reduce((s, b) => {
        const bnd = campusBuildingBounds(b);
        return s + bnd.width * bnd.depth * bnd.floors;
      }, 0);

    const shedArea = sumBuiltArea(sheds);
    if (shedArea > 0) {
      pushItem(
        'Q-CMP-IND',
        'Industrial Estate Campus',
        'Architectural',
        'Estate Campus',
        `Industrial Campus PEB Sheds, Warehouses & Admin (${sheds.length} Bldgs)`,
        `Σ(Campus Shed Footprint × Floors)`,
        shedArea,
        'm²'
      );
    }
    const canteenArea = sumBuiltArea(canteens);
    if (canteenArea > 0) {
      pushItem(
        'Q-CMP-CAN',
        'Industrial Estate Campus',
        'Architectural',
        'Estate Campus',
        `Industrial Estate Canteen & Mess Hall (${canteens.length} Bldg${canteens.length > 1 ? 's' : ''})`,
        `Σ(Canteen L × W × Floors)`,
        canteenArea,
        'm²'
      );
    }
    const hostelArea = sumBuiltArea(hostels);
    if (hostelArea > 0) {
      pushItem(
        'Q-CMP-HST',
        'Industrial Estate Campus',
        'Architectural',
        'Estate Campus',
        `College-Style Boys & Girls Multi-Floor Hostels (${hostels.length} Bldgs)`,
        `Σ(Hostel Footprint × Floors incl. dorm balconies)`,
        hostelArea,
        'm²'
      );
    }
  }

  // 17. Illuminated Building Nameplate & Campus Signage Boards (Hospital, Industrial, Apartment)
  const nameBoards = byCat('name_board');
  const campusSignCount =
    project.spec.buildingType === 'Industrial Facility' ? campusBuildings.length : 0;
  const totalSigns = nameBoards.length + campusSignCount;
  if (totalSigns > 0) {
    pushItem(
      'Q-SIGN',
      'Architectural Signage',
      'Exterior',
      'Front Facade & Campus',
      'Illuminated ACP Facade Nameplate & Campus Building Signboards',
      `${nameBoards.length} Main Building + ${campusSignCount} Campus Block Signboards`,
      totalSigns,
      'Nos'
    );
  }

  // 18. Showcase Houses v3 Additions: Under-Stair, Sit-Out Slab & Grill, Waterproofing,
  //     Wardrobes, Photo Points, Designer Tiles & Compound Play Area
  const underStairEls = project.elements.filter((e) => parseShowcaseFeature(e) === 'under_stair');
  if (underStairEls.length > 0) {
    const idea = parseUnderStairIdea(underStairEls[0]) ?? resolveUnderStairIdea(project.spec);
    const meta = getUnderStairMeta(idea);
    pushItem(
      'Q-UST',
      'Under-Staircase Innovation',
      'Interior',
      'Ground Floor',
      `Under-Stair Fit-Out: ${meta.label}`,
      `${underStairEls.length} custom built-in under-staircase assembly`,
      underStairEls.length,
      'Nos'
    );
  }

  const sitOutSlabs = project.elements.filter((e) => parseShowcaseFeature(e) === 'sit_out_slab');
  if (sitOutSlabs.length > 0) {
    const sitArea = sitOutSlabs.reduce((s, e) => s + e.dimensions[0] * e.dimensions[2], 0);
    pushItem(
      'Q-SIT-SLB',
      'Exterior Sit-Out & Porch',
      'Exterior',
      'Ground Floor',
      'Sit-Out RCC Slab, Granite Anti-Skid Deck Tile & Steps',
      `${sitOutSlabs.length} sit-out deck × Σ(L × W)`,
      sitArea,
      'm²'
    );
  }

  const sitOutGrills = project.elements.filter((e) => parseShowcaseFeature(e) === 'sit_out_grill');
  if (sitOutGrills.length > 0) {
    const grillLen = sitOutGrills.reduce((s, e) => s + e.dimensions[0] + 2 * e.dimensions[2] - 1.1, 0);
    const benchCount = project.elements.filter((e) => parseShowcaseFeature(e) === 'sit_out_bench').length;
    pushItem(
      'Q-SIT-GRL',
      'Exterior Sit-Out & Porch',
      'Exterior',
      'Ground Floor',
      `Sit-Out Perimeter Safety Grill, Posts & Lounge Seating (${benchCount} Bench)`,
      `Perimeter railing excl. entry opening`,
      Math.max(2, grillLen),
      'm'
    );
  }

  const roofWpEls = project.elements.filter((e) => parseShowcaseFeature(e) === 'roof_waterproofing');
  if (roofWpEls.length > 0) {
    const rfArea = roofWpEls.reduce((s, e) => s + e.dimensions[0] * e.dimensions[2], 0);
    pushItem(
      'Q-WP-RF',
      'Waterproofing',
      'Architectural',
      'Terrace Roof',
      'Roof Waterproofing (Brick-Bat Coba + Elastomeric Cool-Roof Membrane & Cove)',
      `${roofWpEls.length} roof zone × Σ(L × W)`,
      rfArea,
      'm²'
    );
  }

  const toiletWpEls = project.elements.filter((e) => parseShowcaseFeature(e) === 'toilet_waterproofing');
  if (toiletWpEls.length > 0) {
    const tlArea = toiletWpEls.reduce(
      (s, e) => s + e.dimensions[0] * e.dimensions[2] + 2 * (e.dimensions[0] + e.dimensions[2]) * 1.8,
      0
    );
    pushItem(
      'Q-WP-TL',
      'Waterproofing',
      'Plumbing',
      'All Floors',
      'Toilet Wet-Area Waterproofing (Floor + 1.8m Wall Upturn Membrane)',
      `${toiletWpEls.length} bathrooms × (Floor + 1.8m Wall Upturn)`,
      tlArea,
      'm²'
    );
  }

  const wardrobeEls = byCat('wardrobe');
  if (wardrobeEls.length > 0) {
    const wrdArea = wardrobeEls.reduce(
      (s, e) => s + Math.max(e.dimensions[0], e.dimensions[2]) * e.dimensions[1],
      0
    );
    pushItem(
      'Q-WRD',
      'Bedroom Wardrobes',
      'Interior',
      'All Floors',
      'Floor-to-Ceiling Modular Bedroom Wardrobes w/ Mirror & Loft',
      `${wardrobeEls.length} wardrobes × Σ(W × H)`,
      wrdArea,
      'm²'
    );
  }

  const photoEls = project.elements.filter((e) => parseShowcaseFeature(e) === 'wall_photo');
  if (photoEls.length > 0) {
    pushItem(
      'Q-PHO',
      'Wall Art & Photo Points',
      'Interior',
      'All Floors',
      'Framed Placeholder Wall Photo Gallery Points & Concealed Hooks',
      `${photoEls.length} curated wall photo frames`,
      photoEls.length,
      'Nos'
    );
  }

  const extBayEls = project.elements.filter((e) =>
    e.notes?.includes('ext_rear_utility_bay')
  );
  if (extBayEls.length > 0) {
    const bayArea = extBayEls.reduce((s, e) => s + e.dimensions[0] * e.dimensions[2], 0);
    pushItem(
      'Q-EXT-BAY',
      'External Rear Wash Bay & Bath',
      'Exterior',
      'Ground Floor',
      'External Rear Utility Wash Bay Apron, Shade Pergola & Granite Counter',
      `${extBayEls.length} outdoor rear bay deck × Σ(L × W)`,
      bayArea,
      'm²'
    );
  }

  // 19. External Architectural Lighting & Top Roof/Soffit Lighting (all houses)
  const extArchLights = project.elements.filter(
    (e) => classifyArchitecturalLight(e) === 'external'
  );
  if (extArchLights.length > 0) {
    const sconces = extArchLights.filter((e) => e.notes === 'facade_updown_sconce').length;
    const lanterns = extArchLights.filter((e) => e.notes === 'gate_pillar_lantern').length;
    const uplighters = extArchLights.filter((e) => e.notes === 'ground_uplighter').length;
    pushItem(
      'Q-EXT-LGT',
      'Exterior Architectural Lighting',
      'Exterior',
      'Facade & Compound',
      'External Facade Up-Down Sconces, Gate Pier Lanterns & Brass Ground Uplighters',
      `${sconces} sconces + ${lanterns} gate lanterns + ${uplighters} ground uplighters`,
      extArchLights.length,
      'Nos'
    );
  }

  const topSoffitSpots = project.elements.filter(
    (e) => classifyArchitecturalLight(e) === 'top_spot'
  );
  if (topSoffitSpots.length > 0) {
    pushItem(
      'Q-TOP-SPT',
      'Top Roof & Soffit Lighting',
      'Exterior',
      'Terrace & Porch Soffits',
      'Top Overhang & Porch Recessed Warm LED Soffit Downlights (7W IP65)',
      `${topSoffitSpots.length} recessed IP65 soffit puck downlights`,
      topSoffitSpots.length,
      'Nos'
    );
  }

  const topFasciaStrips = project.elements.filter(
    (e) => classifyArchitecturalLight(e) === 'top_strip'
  );
  if (topFasciaStrips.length > 0) {
    const stripLenM = topFasciaStrips.reduce(
      (s, e) => s + Math.max(e.dimensions[0], e.dimensions[2]),
      0
    );
    pushItem(
      'Q-TOP-LED',
      'Top Roof & Soffit Lighting',
      'Exterior',
      'Roof Fascia & Balcony Coves',
      'Top Roof Fascia & Balcony Cove Continuous Warm LED Glow Strip (24V IP67)',
      `${topFasciaStrips.length} continuous linear LED runs × Σ Length`,
      stripLenM,
      'm'
    );
  }

  return items;
}

export function extractBOQ(
  project: BimProject,
  quantities: QuantityItem[]
): BoqItem[] {
  const tiersEligible = supportsPackageTiers(project.spec.buildingType);
  const intTier: DesignPackageTier = tiersEligible
    ? (project.spec.interiorTier ?? 'Normal')
    : 'Normal';
  const extTier: DesignPackageTier = tiersEligible
    ? (project.spec.exteriorTier ?? 'Normal')
    : 'Normal';

  const intMultMap: Record<DesignPackageTier, number> = {
    Normal: 1.0,
    Premium: 1.45,
    Ultra: 1.95,
  };
  const hndMultMap: Record<DesignPackageTier, number> = {
    Normal: 1.0,
    Premium: 1.75,
    Ultra: 2.45,
  };
  const extMultMap: Record<DesignPackageTier, number> = {
    Normal: 1.0,
    Premium: 1.28,
    Ultra: 1.68,
  };
  const intMult = intMultMap[intTier];
  const hndMult = hndMultMap[intTier];
  const extMult = extMultMap[extTier];

  const hndSpec =
    intTier === 'Ultra'
      ? 'Ultra Elite: PVD champagne gold balusters, 12mm smoked fluted toughened glass, solid Rosewood cap & warm LED rail strip'
      : intTier === 'Premium'
        ? 'Premium Elite: Brushed SS-304 square stanchions, 12mm clear toughened glass panels & Burma Teak top handrail'
        : 'Normal: Painted MS square hollow balusters & tubular top rail in satin enamel finish';

  const rateTable: Record<
    string,
    { section: string; spec: string; rateInr: number; materialShare: number; tierScope?: 'int' | 'hnd' | 'ext' }
  > = {
    'Q-SAND': { section: '1. Earthwork & Foundation', spec: 'Washed Zone-II Manufactured Sand (M-Sand) / River Sand for concrete, brickwork & plastering', rateInr: 1650, materialShare: 0.85 },
    'Q-EXC': { section: '1. Earthwork & Foundation', spec: 'Excavation in ordinary/hard soil up to 1.8m depth incl. shoring & dewatering', rateInr: 420, materialShare: 0.12 },
    'Q-PCC': { section: '1. Earthwork & Foundation', spec: '1:3:6 M10 Plain Cement Concrete bed with 40mm coarse aggregate', rateInr: 5600, materialShare: 0.76 },
    'Q-FTG': { section: '1. Earthwork & Foundation', spec: `Ready-mix ${project.spec.concreteGrade} concrete for footings, cast-in-situ pile caps & pedestals incl. shuttering`, rateInr: 7200, materialShare: 0.74 },
    'Q-PIL': { section: '1. Earthwork & Foundation', spec: `Deep bored cast-in-situ RCC ${project.spec.concreteGrade} piles (rotary tripod boring, bentonite stabilization & tremie concrete pour)`, rateInr: 11800, materialShare: 0.64 },
    'Q-COL': { section: '2. RCC Superstructure', spec: `IS 456 ${project.spec.concreteGrade} Ready-Mix Concrete (RMC) Supply for RCC Columns`, rateInr: 7400, materialShare: 0.78 },
    'Q-COL-FRM': { section: '2. RCC Superstructure', spec: '18mm phenolic plywood column boxes, MS channel clamp yokes, tie-rods, deshuttering release oil & plumb push-pull props', rateInr: 680, materialShare: 0.52 },
    'Q-COL-PR': { section: '2. RCC Superstructure', spec: 'Tower crane kibble / chute-hopper pouring in lifts, 40mm needle vibrator compaction & 14-day damp hessian gunny-bag curing', rateInr: 1480, materialShare: 0.28 },
    'Q-BM': { section: '2. RCC Superstructure', spec: `IS 456 ${project.spec.concreteGrade} RMC for beams & lintels incl. staging & curing`, rateInr: 8100, materialShare: 0.72 },
    'Q-SLB': { section: '2. RCC Superstructure', spec: `IS 456 ${project.spec.concreteGrade} RMC for slabs/mezzanines incl. waterproofing admixture`, rateInr: 7800, materialShare: 0.73 },
    'Q-STR': { section: '2. RCC Superstructure', spec: `IS 456 ${project.spec.concreteGrade} RCC staircase waist slab & folded steps`, rateInr: 8900, materialShare: 0.68 },
    'Q-FRM': { section: '2. RCC Superstructure', spec: '18mm phenolic plywood centering, steel channel soldiers, telescopic MS Acro-Prop jacks & deshuttering oil for slabs, beams, stairs & footings', rateInr: 620, materialShare: 0.54 },
    'Q-SLB-PR': { section: '2. RCC Superstructure', spec: 'Boom/line concrete pump placement, 40mm needle vibrator compaction, power trowel screed levelling & 14-day ponding curing on RCC slabs', rateInr: 245, materialShare: 0.36 },
    'Q-HND': { section: '5. Joinery & Interiors', spec: hndSpec, rateInr: 4200, materialShare: 0.78, tierScope: 'hnd' },
    'Q-COL-STL': { section: '3. Reinforcement Steel', spec: `${project.spec.steelGrade} TMT vertical main column bars (50d lap) & closed lateral stirrups cutting, bending & cage tying`, rateInr: 86, materialShare: 0.81 },
    'Q-STL': { section: '3. Reinforcement Steel', spec: `${project.spec.steelGrade} TMT bars for footings, beams & slabs cutting, bending, binding & placing per BBS`, rateInr: 82, materialShare: 0.83 },
    'Q-PEB-P': { section: '3B. Pre-Engineered Building (PEB)', spec: `Shot-blasted ${project.spec.steelGrade} built-up tapered H-section portal columns & rafters w/ anchor bolts & erection`, rateInr: 142, materialShare: 0.78 },
    'Q-PEB-S': { section: '3B. Pre-Engineered Building (PEB)', spec: 'High-tensile galvanized cold-formed Z-purlins (200x60x2.5mm), eave struts & sag rods', rateInr: 124, materialShare: 0.80 },
    'Q-PEB-C': { section: '3B. Pre-Engineered Building (PEB)', spec: '50mm PUF insulated pre-painted galvalume profile sheeting, ridge capping & SS rotary turbo ventilators', rateInr: 1850, materialShare: 0.78 },
    'Q-MSN': { section: '4. Masonry & Wall Systems', spec: `Blockwork / Clay Brick masonry in CM 1:5 with internal trestle staging & curing`, rateInr: 6800, materialShare: 0.72 },
    'Q-AER': { section: '4. Masonry & Wall Systems', spec: 'HIL Aerocon 100mm tongue-and-groove prefab panels w/ GI channels & sealant', rateInr: 2150, materialShare: 0.78 },
    'Q-SCF': { section: '4. Masonry & Wall Systems', spec: 'Double-row tubular MS cuplock scaffolding, diagonal cross-bracing, timber/steel catwalk planks, toe-boards, guardrails & emerald HDPE safety net', rateInr: 285, materialShare: 0.48 },
    'Q-DADO': { section: '4B. Plastering & Tiling', spec: 'Digital glazed ceramic wall dado tiles up to 2.1m height in toilets & pantry w/ tile spacer grout', rateInr: 1280, materialShare: 0.70, tierScope: 'int' },
    'Q-PLS': { section: '4B. Plastering & Tiling', spec: '12mm internal / 15mm external waterproof CM 1:4 cement plastering with chicken mesh at RCC-masonry joints', rateInr: 360, materialShare: 0.56, tierScope: 'ext' },
    'Q-PLS-CEIL': { section: '4B. Plastering & Tiling', spec: '6mm CM 1:3 neat ceiling plastering, hacking, bonding slurry & sponge trowel finishing', rateInr: 310, materialShare: 0.50, tierScope: 'int' },
    'Q-PNT': { section: '4. Masonry & Wall Systems', spec: `2 coats putty, 1 primer, 2 coats emulsion (${project.spec.exteriorPaintColor} / ${project.spec.interiorPaintColor})`, rateInr: 245, materialShare: 0.62, tierScope: 'ext' },
    'Q-FLR': { section: '4B. Plastering & Tiling', spec: 'Double-charged vitrified / epoxy industrial screed & anti-skid toilet flooring laid over 25mm CM bedding', rateInr: 1450, materialShare: 0.71, tierScope: 'int' },
    'Q-TIL-SKR': { section: '4B. Plastering & Tiling', spec: '100mm flush vitrified tile skirting with polymer-modified adhesive & stain-proof epoxy grouting', rateInr: 285, materialShare: 0.68, tierScope: 'int' },
    'Q-DOR': { section: '5. Joinery & Interiors', spec: 'Teakwood, fire-rated steel, aluminum & WPC doors w/ SS hardware', rateInr: 28500, materialShare: 0.80, tierScope: 'int' },
    'Q-SHT': { section: '5. Joinery & Interiors', spec: 'Heavy-duty galvanized motorized industrial rolling shutter w/ guide channels', rateInr: 6400, materialShare: 0.82 },
    'Q-WIN': { section: '5. Joinery & Interiors', spec: 'UPVC / Aluminium glazed sliding windows & toilet ventilators w/ mesh', rateInr: 14200, materialShare: 0.80, tierScope: 'ext' },
    'Q-INT': { section: '5. Joinery & Interiors', spec: 'Full modular kitchen w/ chimney, reception desk, sofas, lounge chairs, dining, beds & wardrobes', rateInr: 42000, materialShare: 0.78, tierScope: 'int' },
    'Q-APP': { section: '5. Joinery & Interiors', spec: 'Double-door inverter fridge, front-load washer, microwave, 25L geyser, RO purifier, study desk, coffee & dressing tables', rateInr: 34000, materialShare: 0.84, tierScope: 'int' },
    'Q-TV': { section: '5. Joinery & Interiors', spec: 'Walnut/Onyx veneer TV showcase unit w/ 55" 4K LED TV, soundbar & lit shelves', rateInr: 72000, materialShare: 0.82, tierScope: 'int' },
    'Q-SHF': { section: '5. Joinery & Interiors', spec: 'Teak laminate, SS 304 medical & slotted MS wall-mounted shelves w/ heavy brackets', rateInr: 6800, materialShare: 0.78, tierScope: 'int' },
    'Q-POP': { section: '5. Joinery & Interiors', spec: 'Gypsum recessed cove false ceiling w/ warm LED strip, chandelier & spot downlights', rateInr: 1380, materialShare: 0.62, tierScope: 'int' },
    'Q-MCH': { section: '5. Joinery & Interiors', spec: 'Heavy industrial CNC / high-bay production equipment foundation & rigging', rateInr: 1450000, materialShare: 0.88 },
    'Q-MED': { section: '5. Joinery & Interiors', spec: 'Medical-grade X-Ray / CT gantry imaging & ICU ventilator/monitor tower installation', rateInr: 680000, materialShare: 0.88, tierScope: 'int' },
    'Q-PLM-S': { section: '6. MEP Services', spec: 'Ashirvad/Astral CPVC SDR-11 concealed water supply piping w/ fittings', rateInr: 420, materialShare: 0.72 },
    'Q-PLM-D': { section: '6. MEP Services', spec: 'UPVC SWR Type-B 110mm/75mm drainage & rainwater pipes w/ clamps', rateInr: 640, materialShare: 0.72 },
    'Q-PLM-F': { section: '6. MEP Services', spec: 'Jaquar/Kohler WCs, urinals, showers, vanity washbasins+mirror, OHT/sump tanks & pump', rateInr: 19500, materialShare: 0.78, tierScope: 'int' },
    'Q-TAP': { section: '6. MEP Services', spec: 'Jaquar CP brass bib taps, swan-neck sink mixers & pantry water faucets', rateInr: 2450, materialShare: 0.80, tierScope: 'int' },
    'Q-SEP': { section: '6. MEP Services', spec: 'M25 RCC 3-chamber baffled septic tank w/ waterproof plaster, CI manholes & vent', rateInr: 85000, materialShare: 0.68 },
    'Q-BOR': { section: '6. MEP Services', spec: '450ft 6" deep borewell drilling, 150mm PVC casing, 1.5HP submersible pump & starter', rateInr: 135000, materialShare: 0.64 },
    'Q-ELC-C': { section: '6. MEP Services', spec: '25mm heavy-duty FRLS PVC conduit laying in slab & wall chases', rateInr: 165, materialShare: 0.65 },
    'Q-ELC-W': { section: '6. MEP Services', spec: 'Polycab/Finolex FRLS copper wiring pulled through conduits', rateInr: 92, materialShare: 0.78 },
    'Q-ELC-D': { section: '6. MEP Services', spec: 'Schneider/Havells 3-phase DB, MCBs, modular switchboards, LED panels & BLDC fans', rateInr: 6800, materialShare: 0.76, tierScope: 'int' },
    'Q-EB-MTR': { section: '6. MEP Services', spec: 'EB/TANGEDCO approved IP65 CRCA service meter board pillar, 3-phase bi-directional digital kWh meter, 63A HRC cutout & armoured UG service feeder', rateInr: 24500, materialShare: 0.74 },
    'Q-MOT-PMP': { section: '6. MEP Services', spec: 'Crompton/Kirloskar 1.5–3HP TEFC single/three-phase electric monoblock water lifting motor on RCC plinth w/ DOL starter, dry-run relay & brass NRV', rateInr: 22800, materialShare: 0.78 },
    'Q-TUB': { section: '6. MEP Services', spec: 'Philips/Crompton 20W 4ft polycarbonate LED tube lights & industrial twin battens', rateInr: 950, materialShare: 0.78, tierScope: 'int' },
    'Q-STLGT': { section: '7. External Site & Utilities', spec: '5.2m octagonal GI pole w/ 60W IP66 COB LED street luminaire & concrete plinth', rateInr: 18500, materialShare: 0.76, tierScope: 'ext' },
    'Q-SIGN': { section: '7. External Site & Utilities', spec: 'Powder-coated ACP fascia signboard frame w/ backlit 3D CNC acrylic lettering & LED driver', rateInr: 48000, materialShare: 0.78, tierScope: 'ext' },
    'Q-HVC-D': { section: '6. MEP Services', spec: '24G GI duct fabrication & nitrile rubber thermal insulation', rateInr: 1350, materialShare: 0.70 },
    'Q-HVC-U': { section: '6. MEP Services', spec: 'Inverter Split/Cassette AC units, toilet exhaust fans & diffusers', rateInr: 36000, materialShare: 0.82, tierScope: 'int' },
    'Q-CMP-IND': { section: '8. Industrial Estate Campus', spec: 'Campus PEB production sheds, logistics warehouses & admin civil/plinth/flooring/MEP shell', rateInr: 14200, materialShare: 0.72 },
    'Q-CMP-CAN': { section: '8. Industrial Estate Campus', spec: 'Industrial workers canteen & mess dining block w/ SS kitchen, exhaust & tiled hall', rateInr: 16800, materialShare: 0.72 },
    'Q-CMP-HST': { section: '8. Industrial Estate Campus', spec: 'College-style multi-floor boys & girls hostel blocks w/ dormitories, corridor balconies, stairs & OHT', rateInr: 19500, materialShare: 0.70 },
    'Q-UST': { section: '5B. Showcase & Lifestyle Upgrades', spec: 'Custom-built innovative under-staircase interior fit-out incl. joinery, hardware, finishes & warm LED lighting', rateInr: 49500, materialShare: 0.72, tierScope: 'int' },
    'Q-SIT-SLB': { section: '7. External Site & Utilities', spec: 'Extended M25 RCC sit-out slab with flamed granite anti-skid outdoor deck tiles, nosing & twin entry steps', rateInr: 4450, materialShare: 0.68, tierScope: 'ext' },
    'Q-SIT-GRL': { section: '7. External Site & Utilities', spec: 'Powder-coated MS vertical safety grill railing around sit-out, Burma teak top cap, corner posts & lounge bench', rateInr: 3150, materialShare: 0.74, tierScope: 'ext' },
    'Q-WP-RF': { section: '4C. Waterproofing Systems', spec: 'Brick-bat coba sloped bed, 150mm corner vatta fillet, 2-coat elastomeric PU waterproofing & cool-roof reflective SRI coat', rateInr: 920, materialShare: 0.64 },
    'Q-WP-TL': { section: '4C. Waterproofing Systems', spec: '2-coat polymeric flexible cementitious waterproofing membrane across toilet sunken floor & 1.8m vertical wall upturn w/ pond test', rateInr: 740, materialShare: 0.62 },
    'Q-WRD': { section: '5B. Showcase & Lifestyle Upgrades', spec: 'HDHMR dual-tone floor-to-ceiling hinged/sliding bedroom wardrobe w/ tinted mirror panel, soft-close channels & overhead loft', rateInr: 14800, materialShare: 0.76, tierScope: 'int' },
    'Q-PHO': { section: '5B. Showcase & Lifestyle Upgrades', spec: 'Curated wall-mounted framed placeholder art/photo gallery points incl. matte mount, acrylic glass & concealed wall cleats', rateInr: 3600, materialShare: 0.78, tierScope: 'int' },
    'Q-EXT-BAY': { section: '7B. External Rear Bathroom & Wash Bay', spec: 'Anti-skid flamed granite outdoor rear utility wash bay floor apron, lean-to weatherproof pergola & granite scrubbing counter', rateInr: 3450, materialShare: 0.70, tierScope: 'ext' },
    'Q-EXT-LGT': { section: '7. External Site & Utilities', spec: 'IP65 architectural bi-directional up-down facade wall sconces (2×6W 3000K), die-cast gate pier cube lanterns (12W) & IP67 brass ground well uplighters w/ weatherproof conduits & drivers', rateInr: 4250, materialShare: 0.76, tierScope: 'ext' },
    'Q-TOP-SPT': { section: '7. External Site & Utilities', spec: 'IP65 anti-glare recessed warm LED soffit puck downlights (7W 3000K) across roof overhangs, cantilevered balcony canopies & porch soffits incl. concealed wiring', rateInr: 1450, materialShare: 0.74, tierScope: 'ext' },
    'Q-TOP-LED': { section: '7. External Site & Utilities', spec: 'IP67 silicone-diffused 24V linear LED fascia & balcony cove glow strip (12W/m 3000K) inside anodized aluminum profile w/ waterproof SMPS driver', rateInr: 980, materialShare: 0.78, tierScope: 'ext' },
  };

  const boq: BoqItem[] = [];
  let idx = 1;
  for (const q of quantities) {
    const meta = rateTable[q.id];
    if (!meta) continue;
    const qty = q.metricQty;
    const tierMult = !tiersEligible
      ? 1.0
      : meta.tierScope === 'hnd'
        ? hndMult
        : meta.tierScope === 'int'
          ? intMult
          : meta.tierScope === 'ext'
            ? extMult
            : 1.0;
    const effectiveRateInr = Math.round(meta.rateInr * tierMult);
    const tierLabel =
      tiersEligible && meta.tierScope && tierMult > 1
        ? ` [${meta.tierScope === 'ext' ? `${extTier} Exterior Pkg` : `${intTier} Interior Pkg`}]`
        : '';
    const amountInr = Math.round(qty * effectiveRateInr);
    const materialRateInr = Number((effectiveRateInr * meta.materialShare).toFixed(2));
    const labourRateInr = Number((effectiveRateInr - materialRateInr).toFixed(2));
    const labourAmountInr = Math.round(amountInr * (1 - meta.materialShare));
    const materialAmountInr = amountInr - labourAmountInr;

    boq.push({
      itemNo: q.id,
      section: meta.section,
      description: q.description,
      specification: `${meta.spec}${tierLabel}`,
      unit: q.metricUnit,
      quantity: qty,
      materialRateInr,
      labourRateInr,
      rateInr: effectiveRateInr,
      materialAmountInr,
      labourAmountInr,
      amountInr,
    });
  }

  return boq;
}
