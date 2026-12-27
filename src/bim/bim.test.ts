import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultFloorConfigs, getDefaultProjectSpec, generateProjectFromSpec } from './generator';
import { BUILDING_MODEL_PRESETS, buildSpecFromPreset } from './presets';
import { extractBBS, extractBOQ, extractQuantities } from './quantities';
import { computeSandAndMaterialEstimate, extractConstructionPlan } from './constructionPlan';
import { detectClashes } from './clashDetection';
import { buildExcelWorkbook, buildPdfReportDoc, generateDxfString, generateIfcString } from './exporters';
import { extractDetailedBreakdown, extractStructuralGrid } from './drawingAndTakeoff';
import { buildFloorColliders, buildRoomWaypoints, resolveWalkCollision } from './walkthrough';
import { createDefaultIndustrialCampus } from './industrialCampus';
import {
  buildSpecFromCustomProgram,
  createCustomProgramPreset,
  solveCustomBuildingProgram,
} from './customBuildingBuilder';
import {
  extractConcealedAndMepRows,
  filterConcealedMepRows,
  getUniqueMaterialGroups,
} from './concealedInspector';
import { supportsPackageTiers, type BuildingType, type ProjectSpec } from './types';

test('parametric generator creates multi-discipline BIM elements from empty plot spec', () => {
  const spec = getDefaultProjectSpec();
  const project = generateProjectFromSpec(spec);

  assert.ok(project.elements.length > 80, 'Expected > 80 coordinated BIM elements');
  assert.ok(project.rooms.length >= 6, 'Expected room zones across floors');

  const disciplines = new Set(project.elements.map((e) => e.discipline));
  for (const d of [
    'Foundation',
    'Structural',
    'Reinforcement',
    'Architectural',
    'Plumbing',
    'Electrical',
    'HVAC',
    'Interior',
    'Exterior',
  ] as const) {
    assert.ok(disciplines.has(d), `Missing discipline: ${d}`);
  }

  // Every BIM ID must be unique
  const ids = new Set(project.elements.map((e) => e.bimId));
  assert.equal(ids.size, project.elements.length);
});

test('quantities, BBS, and BOQ are strictly model-derived and synchronize on edits', () => {
  const spec = getDefaultProjectSpec();
  const project = generateProjectFromSpec(spec);

  const qMetric = extractQuantities(project, 'metric');
  const qImperial = extractQuantities(project, 'imperial');
  assert.ok(qMetric.length >= 15);
  assert.equal(qMetric.length, qImperial.length);

  const colQtyMetric = qMetric.find((q) => q.id === 'Q-COL');
  const colQtyImperial = qImperial.find((q) => q.id === 'Q-COL');
  assert.ok(colQtyMetric && colQtyMetric.quantity > 0);
  assert.ok(colQtyImperial && colQtyImperial.quantity > colQtyMetric.quantity);

  const bbs = extractBBS(project);
  assert.ok(bbs.length >= 4);
  for (const row of bbs) {
    const expectedUnitWt = Number(((row.barDiaMm * row.barDiaMm) / 162).toFixed(3));
    assert.equal(row.unitWeightKgPerM, expectedUnitWt);
    assert.ok(row.totalWeightKg > 0);
  }

  const boq = extractBOQ(project, qMetric);
  assert.ok(boq.length >= 15);
  for (const item of boq) {
    assert.equal(item.amountInr, Math.round(item.quantity * item.rateInr));
  }

  // Mutate model: double floorsCount -> concrete & cost must increase substantially
  const tallerProject = generateProjectFromSpec({ ...spec, floorsCount: 4 });
  const tallerQty = extractQuantities(tallerProject, 'metric');
  const tallerCol = tallerQty.find((q) => q.id === 'Q-COL');
  assert.ok(tallerCol && tallerCol.metricQty > colQtyMetric.metricQty * 1.8);
});

test('3D clash detection identifies intersections between structural and MEP elements', () => {
  const spec = getDefaultProjectSpec();
  const project = generateProjectFromSpec(spec);
  const aCol = project.elements.find((e) => e.category === 'column')!;

  // Inject an intentional conflicting GI duct passing directly through a column
  project.elements.push({
    bimId: 'MEP-DCT-CLASH-TEST',
    name: 'Test Conflicting Duct',
    discipline: 'HVAC',
    category: 'duct',
    floorLevel: aCol.floorLevel,
    constructionStage: 6,
    position: [aCol.position[0], aCol.position[1] + 1.0, aCol.position[2]],
    dimensions: [0.4, 0.3, 2.0],
    rotationY: 0,
    material: 'GI Duct',
    color: '#38BDF8',
    routePoints: [
      [aCol.position[0] - 1.5, aCol.position[1] + 1.0, aCol.position[2]],
      [aCol.position[0] + 1.5, aCol.position[1] + 1.0, aCol.position[2]],
    ],
  });

  const clashes = detectClashes(project.elements);
  const hit = clashes.find(
    (c) =>
      (c.elementAId === 'MEP-DCT-CLASH-TEST' && c.elementBId === aCol.bimId) ||
      (c.elementBId === 'MEP-DCT-CLASH-TEST' && c.elementAId === aCol.bimId)
  );
  assert.ok(hit, 'Expected clash detector to catch duct intersecting RCC column');
  assert.equal(hit.severity, 'Hard Clash');
  assert.ok(hit.overlapCm > 0);
});

test('IFC4 and DXF exporters produce valid industry-standard outputs', () => {
  const project = generateProjectFromSpec(getDefaultProjectSpec());
  const ifc = generateIfcString(project);
  assert.ok(ifc.startsWith('ISO-10303-21;'));
  assert.ok(ifc.includes('FILE_SCHEMA((\'IFC4\'));'));
  assert.ok(ifc.includes('IFCWALL('));
  assert.ok(ifc.includes('IFCCOLUMN('));

  const dxf = generateDxfString(project, 0);
  assert.ok(dxf.includes('ENTITIES'));
  assert.ok(dxf.includes('A-PLOT'));
  assert.ok(dxf.includes('EOF'));
});

test('paint color customization and residential room/toilet/parking counts update BIM geometry and quantities', () => {
  const base = getDefaultProjectSpec('Residential House');
  const customSpec = {
    ...base,
    exteriorPaintColor: '#E6C29F',
    interiorPaintColor: '#ECFDF5',
    accentPaintColor: '#0F766E',
    bedrooms: 4,
    bathrooms: 3,
    carParkingSlots: 2,
    residentialZones: {
      ...base.residentialZones,
      parkingSide: 'Front-Right' as const,
      livingZone: 'Front-Left' as const,
      kitchenZone: 'Rear-Left' as const,
      masterBedZone: 'Rear-Right' as const,
    },
  };
  const proj = generateProjectFromSpec(customSpec);

  const extWalls = proj.elements.filter((e) => e.category === 'wall' && e.color === '#E6C29F');
  const accWalls = proj.elements.filter((e) => e.category === 'wall' && e.color === '#0F766E');
  assert.ok(extWalls.length > 0, 'Exterior walls should apply custom exterior paint color');
  assert.ok(accWalls.length > 0, 'Accent walls/parapet should apply custom accent paint color');

  const cars = proj.elements.filter((e) => e.category === 'car_parking');
  assert.equal(cars.length, 2, 'Expected 2 parked cars matching carParkingSlots');

  const toilets = proj.elements.filter((e) => e.category === 'toilet');
  const showers = proj.elements.filter((e) => e.category === 'shower');
  assert.ok(toilets.length >= 3, 'Expected at least 3 WCs for 3 bathrooms');
  assert.ok(showers.length >= 3, 'Expected at least 3 showers for 3 bathrooms');

  const qty = extractQuantities(proj, 'metric');
  const dado = qty.find((q) => q.id === 'Q-DADO');
  assert.ok(dado && dado.metricQty > 10, 'Expected real bathroom wall dado tiling m2');
});

test('industrial building supports Aerocon vs blockwork, Men/Women toilets, pantry, tall machines, and middle slab voids', () => {
  const fullSpec = getDefaultProjectSpec('Industrial Facility');
  fullSpec.floorConfigs[1] = {
    ...fullSpec.floorConfigs[1],
    slabCoverage: 'Full Slab',
    extWallRear: 'Aerocon Panel',
    intWallType: 'Aerocon Panel',
    hasMensToilet: true,
    hasWomensToilet: true,
    hasPantry: true,
  };
  const fullProj = generateProjectFromSpec(fullSpec);
  const fullQty = extractQuantities(fullProj, 'metric');

  const voidSpec = {
    ...fullSpec,
    floorConfigs: fullSpec.floorConfigs.map((fc, idx) =>
      idx === 1 ? { ...fc, slabCoverage: 'No Intermediate Slab' as const } : fc
    ),
  };
  const voidProj = generateProjectFromSpec(voidSpec);
  const voidQty = extractQuantities(voidProj, 'metric');

  const aerFull = fullQty.find((q) => q.id === 'Q-AER');
  const msnFull = fullQty.find((q) => q.id === 'Q-MSN');
  assert.ok(aerFull && aerFull.metricQty > 10, 'Expected real Aerocon Panel m2 quantity');
  assert.ok(msnFull && msnFull.metricQty > 5, 'Expected real Blockwork Masonry m3 quantity');

  const fullSlab = fullQty.find((q) => q.id === 'Q-SLB');
  const voidSlab = voidQty.find((q) => q.id === 'Q-SLB');
  assert.ok(fullSlab && voidSlab);
  assert.ok(
    voidSlab.metricQty < fullSlab.metricQty,
    'Omitting intermediate middle slab must reduce extracted slab concrete volume'
  );

  assert.ok(fullProj.elements.some((e) => e.category === 'urinal'), 'Expected Men toilet urinals');
  assert.ok(fullProj.elements.some((e) => e.category === 'pantry_counter'), 'Expected Pantry counter');
  assert.ok(fullProj.elements.some((e) => e.category === 'rolling_shutter'), 'Expected Rolling shutters');
  assert.ok(fullProj.elements.some((e) => e.category === 'industrial_machine'), 'Expected Heavy CNC machine');
  assert.ok(voidProj.rooms.some((r) => r.isVoid === true), 'Expected void RoomZone marker for omitted middle slab');

  const resClashes = detectClashes(generateProjectFromSpec(getDefaultProjectSpec('Residential House')).elements);
  const indClashes = detectClashes(generateProjectFromSpec(getDefaultProjectSpec('Industrial Facility')).elements);
  assert.equal(resClashes.length, 0, `Expected 0 default residential clashes, got: ${resClashes.map((c) => `${c.elementAName} x ${c.elementBName}`).join('; ')}`);
  assert.equal(indClashes.length, 0, `Expected 0 default industrial clashes, got: ${indClashes.map((c) => `${c.elementAName} x ${c.elementBName}`).join('; ')}`);
});

test('construction sequence, labour crew, material cost split, upgrades, and Excel workbook export', () => {
  const resProj = generateProjectFromSpec(getDefaultProjectSpec('Residential House'));
  const q = extractQuantities(resProj, 'metric');
  const bbs = extractBBS(resProj);
  const boq = extractBOQ(resProj, q);

  for (const row of boq) {
    assert.equal(
      row.materialAmountInr + row.labourAmountInr,
      row.amountInr,
      `Expected material + labour cost parity for ${row.itemNo}`
    );
  }

  const plan = extractConstructionPlan(resProj, q, bbs, boq);
  assert.equal(plan.stages.length, 8);
  assert.ok(plan.totalDurationDays >= 60, 'Expected realistic multi-week schedule');
  assert.ok(plan.totalManDays >= 150, 'Expected derived total man-days');
  assert.ok(plan.labourCrew.length >= 8, 'Expected multiple construction trade roles');
  assert.ok(plan.materials.some((m) => m.id === 'MAT-CEM' && m.quantity > 100));
  assert.ok(plan.materials.some((m) => m.id === 'MAT-STL' && m.quantity > 1));
  assert.ok(plan.upgrades.length >= 4, 'Expected actionable upgrade suggestions');

  const crewCostSum = plan.labourCrew.reduce((s, r) => s + r.totalCostInr, 0);
  assert.equal(crewCostSum, plan.totalLabourCostInr, 'Labour crew cost sum must match BOQ labour total');

  const wb = buildExcelWorkbook(resProj, q, bbs, boq, [], plan);
  for (const sheet of [
    'BOQ & Cost',
    'Construction Sequence',
    'Labour & Crew',
    'Material Schedule',
    'Upgrade Suggestions',
    'Quantities',
    'BBS Steel',
  ]) {
    assert.ok(wb.SheetNames.includes(sheet), `Missing Excel worksheet: ${sheet}`);
  }

  // Industrial plan should include industrial crane/APFC upgrade suggestions
  const indProj = generateProjectFromSpec(getDefaultProjectSpec('Industrial Facility'));
  const iq = extractQuantities(indProj, 'metric');
  const ibbs = extractBBS(indProj);
  const iboq = extractBOQ(indProj, iq);
  const indPlan = extractConstructionPlan(indProj, iq, ibbs, iboq);
  assert.ok(
    indPlan.upgrades.some((u) => u.id === 'UPG-CRN'),
    'Industrial project should suggest EOT crane girder upgrade'
  );
});

test('VR walkthrough carves open doorways in wall colliders and builds valid room waypoints', () => {
  const proj = generateProjectFromSpec(getDefaultProjectSpec('Residential House'));
  const colliders = buildFloorColliders(proj, 0);
  assert.ok(colliders.length > 5, 'Expected wall & furniture colliders on ground floor');

  const mainDoor = proj.elements.find(
    (e) => e.floorLevel === 0 && e.name.includes('Main Teakwood Door')
  )!;
  assert.ok(mainDoor, 'Expected Main Teakwood Door on Ground Floor');

  // Walking straight through the Main Door X-Z coordinate should NOT be blocked by the wall collider
  const doorPass = resolveWalkCollision(
    mainDoor.position[0],
    mainDoor.position[2],
    mainDoor.position[0],
    mainDoor.position[2] + 0.8,
    0.25,
    colliders,
    { minX: -12, maxX: 12, minZ: -12, maxZ: 12 }
  );
  assert.ok(
    Math.abs(doorPass.z - mainDoor.position[2]) < 0.05,
    'Open doorway should allow unobstructed VR walkthrough passage'
  );

  const waypoints = buildRoomWaypoints(proj);
  assert.ok(waypoints.length >= 6, 'Expected exterior porch + room-by-room + roof VR waypoints');
  assert.equal(waypoints[0].floorLevel, 0);
});

test('curved architectural profiles generate arches, bays, cylindrical columns, and barrel vaults', () => {
  const resCurved = generateProjectFromSpec(getDefaultProjectSpec('Residential House'));
  assert.ok(
    resCurved.elements.some((e) => e.shapeProfile === 'curved_arc' && e.category === 'balcony'),
    'Expected curved_arc balcony on Residential House'
  );
  assert.ok(
    resCurved.elements.some((e) => e.shapeProfile === 'barrel_vault' && e.category === 'canopy'),
    'Expected barrel_vault portico canopy on Residential House'
  );
  assert.ok(
    resCurved.elements.some((e) => e.shapeProfile === 'cylindrical' && e.category === 'column'),
    'Expected cylindrical portico columns'
  );
  assert.ok(
    resCurved.elements.some((e) => e.shapeProfile === 'curved_crest' && e.category === 'parapet'),
    'Expected curved_crest terrace parapet'
  );
  assert.ok(
    resCurved.elements.some((e) => e.shapeProfile === 'curved_arc' && e.category === 'wall'),
    'Expected curved side rotunda bay wall'
  );

  const indCurved = generateProjectFromSpec(getDefaultProjectSpec('Industrial Facility'));
  assert.ok(
    indCurved.elements.some((e) => e.shapeProfile === 'barrel_vault' && e.category === 'roof'),
    'Expected curved barrel_vault steel truss roof on Industrial Facility'
  );

  const orthoProj = generateProjectFromSpec({
    ...getDefaultProjectSpec('Residential House'),
    archCurveStyle: 'Orthogonal Box',
  });
  assert.ok(
    !orthoProj.elements.some((e) => e.shapeProfile === 'curved_arc'),
    'Orthogonal Box style should omit curved_arc elements'
  );
});

test('lighting fixtures, flush gate alignment, street lights, trees, rich interiors, site utilities, and industrial cluster sync with BOQ', () => {
  const resSpec = getDefaultProjectSpec('Residential House');
  const resProj = generateProjectFromSpec(resSpec);

  // Flush front gate + compound wall piers
  const gate = resProj.elements.find((e) => e.category === 'gate');
  const frontLeftPier = resProj.elements.find((e) => e.name === 'Compound Wall Front Left Pier');
  const frontRightPier = resProj.elements.find((e) => e.name === 'Compound Wall Front Right Pier');
  assert.ok(gate && frontLeftPier && frontRightPier, 'Expected front sliding gate and flanking piers');
  const totalFrontSpan = frontLeftPier.dimensions[0] + gate.dimensions[0] + frontRightPier.dimensions[0];
  assert.ok(
    Math.abs(totalFrontSpan - resSpec.plotWidthM) < 0.05,
    `Front compound + gate span (${totalFrontSpan}) must match plot width (${resSpec.plotWidthM})`
  );

  // Gate X aligns directly with car parking driveway or main approach
  const car = resProj.elements.find((e) => e.category === 'car_parking');
  assert.ok(car && Math.abs(gate.position[0] - car.position[0]) < 0.35, 'Gate must align with car parking driveway');

  // Rich interiors, lighting, trees & utilities
  for (const cat of [
    'tv_showcase',
    'chair',
    'ceiling_pop',
    'tube_light',
    'street_light',
    'tree',
    'septic_tank',
    'borewell',
    'sink',
    'tap',
  ] as const) {
    assert.ok(
      resProj.elements.some((e) => e.category === cat),
      `Expected ${cat} elements in Residential House`
    );
  }
  assert.ok(
    resProj.elements.some((e) => e.category === 'tank' && e.floorLevel === 0),
    'Expected underground RCC sump tank at floorLevel 0'
  );
  assert.ok(
    resProj.elements.some((e) => e.category === 'tank' && e.floorLevel === 99),
    'Expected overhead syntax water tank at floorLevel 99'
  );

  // Industrial defaults include 12-building master-plan campus & zero clashes
  const indSpec = getDefaultProjectSpec('Industrial Facility');
  assert.equal(indSpec.industrialClusterCount, 12);
  const indProj = generateProjectFromSpec(indSpec);
  assert.ok(indProj.elements.some((e) => e.category === 'tube_light'));
  assert.ok(indProj.elements.some((e) => e.category === 'street_light'));
  assert.ok(indProj.elements.some((e) => e.category === 'borewell'));
  assert.ok(indProj.elements.some((e) => e.category === 'septic_tank'));
  assert.ok(indProj.elements.some((e) => e.category === 'tap'));
  assert.equal(detectClashes(resProj.elements).length, 0);
  assert.equal(detectClashes(indProj.elements).length, 0);

  // Quantities & BOQ cover all new items with exact material+labour split
  const qty = extractQuantities(resProj, 'metric');
  const boq = extractBOQ(resProj, qty);
  for (const qId of ['Q-TV', 'Q-POP', 'Q-TAP', 'Q-SEP', 'Q-BOR', 'Q-TUB', 'Q-STLGT']) {
    const qRow = qty.find((r) => r.id === qId);
    assert.ok(qRow && qRow.metricQty > 0, `Expected non-zero quantity for ${qId}`);
  }
  for (const bRow of boq) {
    assert.equal(bRow.materialAmountInr + bRow.labourAmountInr, bRow.amountInr);
  }
});

test('first-floor balcony aligns directly with balcony French door on both Front-Left and Front-Right parking layouts', () => {
  for (const parkingSide of ['Front-Left', 'Front-Right'] as const) {
    const base = getDefaultProjectSpec('Residential House');
    const proj = generateProjectFromSpec({
      ...base,
      floorsCount: 2,
      residentialZones: {
        ...base.residentialZones,
        parkingSide,
        livingZone: parkingSide === 'Front-Left' ? 'Front-Right' : 'Front-Left',
      },
    });
    const balconyDoor = proj.elements.find(
      (e) => e.floorLevel === 1 && e.category === 'door' && e.name.includes('Balcony French Door')
    );
    const balconySlab = proj.elements.find(
      (e) => e.floorLevel === 1 && e.category === 'balcony' && e.name.includes('Front Curved Balcony')
    );
    assert.ok(balconyDoor && balconySlab, `Missing F1 balcony or door for ${parkingSide}`);
    assert.ok(
      Math.abs(balconyDoor.position[0] - balconySlab.position[0]) < 0.05,
      `Expected Balcony French Door X (${balconyDoor.position[0]}) to match Front Curved Balcony X (${balconySlab.position[0]}) on ${parkingSide}`
    );
  }
});

test('all 9 standalone household appliances & furniture appear in 3D geometry, colliders, quantities, and BOQ', () => {
  const proj = generateProjectFromSpec(getDefaultProjectSpec('Residential House'));
  const householdCats = [
    'fridge',
    'washing_machine',
    'microwave',
    'geyser',
    'water_purifier',
    'study_desk',
    'coffee_table',
    'dressing_table',
    'shoe_rack',
  ] as const;

  for (const cat of householdCats) {
    assert.ok(
      proj.elements.some((e) => e.category === cat),
      `Missing household element category in generated house: ${cat}`
    );
  }

  const fridgeEl = proj.elements.find((e) => e.category === 'fridge')!;
  const colliders = buildFloorColliders(proj, 0);
  assert.ok(
    colliders.some(
      (c) =>
        c.kind === 'furniture' &&
        fridgeEl.position[0] >= c.minX &&
        fridgeEl.position[0] <= c.maxX &&
        fridgeEl.position[2] >= c.minZ &&
        fridgeEl.position[2] <= c.maxZ
    ),
    'Expected fridge walk collider box'
  );

  const qty = extractQuantities(proj, 'metric');
  const qApp = qty.find((q) => q.id === 'Q-APP');
  assert.ok(qApp && qApp.metricQty >= 7, 'Expected Q-APP household appliance count >= 7');

  const boq = extractBOQ(proj, qty);
  const bApp = boq.find((b) => b.description.includes('Fridge'));
  assert.ok(bApp && bApp.amountInr > 0, 'Expected BOQ appliance line item');
});

test('interactive 2D floor plan sketcher converts GF and 1F rectangles + openings into clash-free 3D BIM model', () => {
  const base = getDefaultProjectSpec('Residential House');
  const customProj = generateProjectFromSpec({
    ...base,
    floorsCount: 2,
    roofStyle: 'Sloped Tile',
    customFloorPlans: [
      {
        floorLevel: 0,
        rooms: [
          { id: 'R1', label: 'Car Parking', kind: 'parking', x: -2.25, z: 2.0, width: 4.5, depth: 4.0 },
          { id: 'R2', label: 'Living Hall', kind: 'living', x: 2.25, z: 2.0, width: 4.5, depth: 4.0 },
          { id: 'R3', label: 'Modular Kitchen', kind: 'kitchen', x: -2.25, z: -2.0, width: 4.5, depth: 4.0 },
          { id: 'R4', label: 'Master Bedroom', kind: 'bedroom', x: 2.25, z: -2.0, width: 4.5, depth: 4.0 },
          { id: 'R5', label: 'Common Bath', kind: 'bathroom', x: -3.5, z: -5.0, width: 2.0, depth: 2.0 },
          { id: 'R6', label: 'Front Garden', kind: 'garden', x: 2.25, z: 5.2, width: 4.0, depth: 2.0 },
        ],
        openings: [
          { id: 'O1', kind: 'door', x: 2.25, z: 4.0, width: 1.2, orientation: 'horizontal' },
          { id: 'O2', kind: 'window', x: 4.5, z: 2.0, width: 1.4, orientation: 'vertical' },
        ],
      },
      {
        floorLevel: 1,
        rooms: [
          { id: 'U1', label: 'Family Lounge', kind: 'living', x: 2.25, z: 2.0, width: 4.5, depth: 4.0 },
          { id: 'U2', label: 'Upper Bedroom', kind: 'bedroom', x: -2.25, z: 0.0, width: 4.5, depth: 8.0 },
          { id: 'U3', label: 'Front Balcony', kind: 'balcony', x: 2.25, z: 4.8, width: 4.0, depth: 1.6 },
        ],
        openings: [
          { id: 'UO1', kind: 'balcony_door', x: 2.25, z: 4.0, width: 1.3, orientation: 'horizontal' },
        ],
      },
    ],
  });

  assert.ok(customProj.elements.some((e) => e.bimId.startsWith('EXT-GRD')), 'Expected 3D Garden lawn element');
  assert.ok(customProj.elements.some((e) => e.category === 'balcony' && e.floorLevel === 1), 'Expected F1 Balcony');
  assert.ok(customProj.elements.some((e) => e.category === 'fridge'), 'Expected Kitchen Fridge appliance');
  assert.ok(customProj.elements.some((e) => e.category === 'toilet'), 'Expected Bathroom WC');
  assert.ok(customProj.elements.some((e) => e.shapeProfile === 'gable_roof'), 'Expected Sloped Tile gable roof');
  assert.ok(customProj.elements.some((e) => e.category === 'door' && e.name.includes('Internal Door')), 'Expected auto-carved internal connecting doors');
  assert.equal(detectClashes(customProj.elements).length, 0, 'Custom 2D -> 3D building should be clash-free');
});

test('all 30 building model presets generate distinct, valid 3D BIM models with non-empty BOQs', () => {
  assert.equal(BUILDING_MODEL_PRESETS.length, 30, 'Expected exactly 30 distinct building presets');
  const ids = new Set(BUILDING_MODEL_PRESETS.map((p) => p.id));
  assert.equal(ids.size, 30, 'Preset IDs must be unique');

  const footprints = new Set<string>();
  for (const preset of BUILDING_MODEL_PRESETS) {
    footprints.add(preset.footprintStyle);
    const spec = buildSpecFromPreset(preset, createDefaultFloorConfigs);
    const proj = generateProjectFromSpec(spec);
    assert.ok(proj.elements.length >= 45, `Preset ${preset.id} produced too few elements`);
    const qty = extractQuantities(proj, 'metric');
    const boq = extractBOQ(proj, qty);
    const totalInr = boq.reduce((s, r) => s + r.amountInr, 0);
    assert.ok(totalInr > 500000, `Preset ${preset.id} BOQ total should exceed 5L`);
  }
  assert.ok(footprints.size >= 6, 'Presets should span at least 6 distinct structural footprint shapes');
});

test('multi-bathroom houses and walkthrough waypoints always have strictly unique IDs', () => {
  const base = getDefaultProjectSpec('Residential House');
  const multiBathProj = generateProjectFromSpec({
    ...base,
    floorsCount: 2,
    bedrooms: 4,
    bathrooms: 4,
  });

  const roomIds = multiBathProj.rooms.map((r) => r.id);
  assert.equal(new Set(roomIds).size, roomIds.length, 'Every generated room.id must be unique');

  const waypoints = buildRoomWaypoints(multiBathProj);
  const wpIds = waypoints.map((w) => w.id);
  assert.equal(new Set(wpIds).size, wpIds.length, 'Every room tour waypoint.id must be unique');

  // Legacy saved project guard: duplicate rm.id values must still produce unique waypoint IDs
  const legacyProj = {
    ...multiBathProj,
    rooms: multiBathProj.rooms.map((r) =>
      r.name.includes('Bathroom') ? { ...r, id: `RM-F${r.floorLevel}-BATHRO` } : r
    ),
  };
  const legacyWps = buildRoomWaypoints(legacyProj);
  assert.equal(
    new Set(legacyWps.map((w) => w.id)).size,
    legacyWps.length,
    'buildRoomWaypoints must deduplicate legacy colliding room IDs'
  );
});

import {
  SIMULATION_MILESTONES,
  advanceSimulationProgress,
  buildActiveSiteCrew,
  getActiveMilestoneIndex,
  getActivePouringColumnElements,
  getActivePouringSlabElements,
  getActiveSimulationStage,
  getShiftPhase,
  getSimultaneousBuildingStates,
  getSiteStations,
  getSlabSubPhaseStatus,
  getStageElementsChronological,
  getSteppedMilestoneProgress,
  getWeatherForDay,
} from './siteSimulation';

test('4D site simulation spawns exact stage crew + visiting engineers, ordered construction sequence, shift breaks, and day weather', () => {
  const proj = generateProjectFromSpec(getDefaultProjectSpec('Residential House'));
  const q = extractQuantities(proj, 'metric');
  const bbs = extractBBS(proj);
  const boq = extractBOQ(proj, q);
  const plan = extractConstructionPlan(proj, q, bbs, boq);

  assert.equal(getActiveSimulationStage(0), 1);
  assert.equal(getActiveSimulationStage(45), 4);
  assert.equal(getActiveSimulationStage(100), 8);

  const stations = getSiteStations(proj);
  assert.ok(stations.waterStation[0] !== stations.canteenZone[0], 'Water station and canteen tent occupy distinct zones');

  for (let stage = 1; stage <= 8; stage++) {
    const stagePlan = plan.stages.find((s) => s.stage === stage)!;
    const crew = buildActiveSiteCrew(proj, plan, stage);
    assert.ok(
      crew.length >= stagePlan.crewHeadcount,
      `Stage ${stage} spawned ${crew.length} crew, expected >= ${stagePlan.crewHeadcount}`
    );
    assert.ok(
      crew.some((w) => w.isEngineer),
      `Stage ${stage} must include at least one regular Visiting Engineer`
    );
    for (const w of crew) {
      assert.ok(w.id && w.name && w.role && w.taskDescription && w.toolName);
      assert.ok(w.dailyWageInr >= 700);
      assert.ok(Number.isFinite(w.workPos[0]) && Number.isFinite(w.workPos[1]) && Number.isFinite(w.workPos[2]));
    }
  }

  // Chronological order check within Stage 2 (Excavation -> PCC -> Footing -> Pedestal)
  const stage2Ordered = getStageElementsChronological(proj.elements, 2);
  const pccIdx = stage2Ordered.findIndex((e) => e.category === 'pcc');
  const footingIdx = stage2Ordered.findIndex((e) => e.category === 'footing');
  assert.ok(pccIdx >= 0 && footingIdx > pccIdx, 'PCC blinding must precede RCC footings chronologically');

  // Shift phase transitions (Morning Work -> Water Break -> Lunch Break -> Afternoon Hydration)
  const morning = getShiftPhase(8.5);
  assert.equal(morning.phase, 'Morning Shift');
  assert.equal(morning.isBreak, false);

  const waterBreak = getShiftPhase(10.45);
  assert.equal(waterBreak.phase, 'Water Break');
  assert.equal(waterBreak.isWaterBreak, true);

  const lunchBreak = getShiftPhase(13.35);
  assert.equal(lunchBreak.phase, 'Lunch Break');
  assert.equal(lunchBreak.isLunchBreak, true);

  const afternoonWater = getShiftPhase(15.9);
  assert.equal(afternoonWater.phase, 'Afternoon Hydration');
  assert.equal(afternoonWater.isWaterBreak, true);

  // Weather transitions across days & golden hour
  const sunny = getWeatherForDay(1, 10.0, false);
  assert.equal(sunny.condition, 'Sunny Clear');
  assert.equal(sunny.rainOpacity, 0);

  const monsoon = getWeatherForDay(3, 11.0, false);
  assert.equal(monsoon.condition, 'Monsoon Rain');
  assert.ok(monsoon.rainOpacity > 0.5);

  const golden = getWeatherForDay(1, 17.1, false);
  assert.equal(golden.condition, 'Golden Evening');
});

test('dog-legged staircases carve aligned stairwell cutouts in upper and roof slabs with synced quantities', () => {
  const spec = getDefaultProjectSpec('Residential House');
  const proj = generateProjectFromSpec({ ...spec, floorsCount: 2 });

  const stairF0 = proj.elements.find((e) => e.category === 'stair' && e.floorLevel === 0);
  const stairF1 = proj.elements.find((e) => e.category === 'stair' && e.floorLevel === 1);
  assert.ok(stairF0 && stairF1, '2-floor house must generate staircases on F0 and F1');

  const slabF1 = proj.elements.find((e) => e.category === 'slab' && e.floorLevel === 1);
  const roofSlab = proj.elements.find((e) => e.category === 'slab' && e.floorLevel === 99);
  assert.ok(slabF1?.cutouts && slabF1.cutouts.length > 0, 'Floor 1 slab must have a stairwell cutout above F0 stair');
  assert.ok(roofSlab?.cutouts && roofSlab.cutouts.length > 0, 'Terrace roof slab must have a stairwell cutout above F1 stair');

  const cutF1 = slabF1.cutouts[0];
  assert.ok(Math.abs(cutF1.x - stairF0.position[0]) < 0.25, 'Floor 1 stairwell cutout X must align with F0 staircase X');
  assert.ok(Math.abs(cutF1.z - stairF0.position[2]) < 0.25, 'Floor 1 stairwell cutout Z must align with F0 staircase Z');
  assert.ok(cutF1.width >= stairF0.dimensions[0] * 0.9, 'Stairwell cutout width must accommodate both flights');
  assert.ok(cutF1.depth >= stairF0.dimensions[2] * 0.85, 'Stairwell cutout depth must clear stair run');

  const clashes = detectClashes(proj.elements);
  assert.equal(clashes.length, 0, 'Stairwell slab cutouts must introduce zero MEP/structural clashes');

  const q = extractQuantities(proj, 'metric');
  const boq = extractBOQ(proj, q);
  const qSlab = q.find((item) => item.id === 'Q-SLB');
  const qStair = q.find((item) => item.id === 'Q-STR');
  assert.ok(qSlab && qSlab.quantity > 0 && qStair && qStair.quantity > 0);
  const grossSlabVol = proj.elements
    .filter((e) => e.category === 'slab' || e.category === 'balcony')
    .reduce((sum, e) => sum + e.dimensions[0] * e.dimensions[1] * e.dimensions[2], 0);
  assert.ok(qSlab.quantity < grossSlabVol, 'Q-SLB must deduct stairwell cutout concrete volume');
  for (const row of boq) {
    assert.equal(row.materialAmountInr + row.labourAmountInr, row.amountInr);
  }

  // Also check customFloorPlans 2-floor staircase cutout alignment
  const customProj = generateProjectFromSpec({
    ...spec,
    floorsCount: 2,
    customFloorPlans: [
      {
        floorLevel: 0,
        rooms: [
          { id: 'c0-liv', label: 'Living Hall', kind: 'living', x: 0, z: 1.5, width: 4.4, depth: 3.6 },
          { id: 'c0-str', label: 'Stair Lobby', kind: 'staircase', x: 3.4, z: -1.5, width: 2.6, depth: 3.2 },
        ],
        openings: [],
      },
      {
        floorLevel: 1,
        rooms: [
          { id: 'c1-bed', label: 'Upper Bedroom', kind: 'bedroom', x: 0, z: 1.5, width: 4.4, depth: 3.6 },
          { id: 'c1-str', label: 'Stair Lobby', kind: 'staircase', x: 3.4, z: -1.5, width: 2.6, depth: 3.2 },
        ],
        openings: [],
      },
    ],
  });
  const customStairF0 = customProj.elements.find((e) => e.category === 'stair' && e.floorLevel === 0);
  const customSlabF1 = customProj.elements.find(
    (e) => e.category === 'slab' && e.floorLevel === 1 && e.name.includes('Stair Lobby')
  );
  assert.ok(customStairF0 && customSlabF1?.cutouts && customSlabF1.cutouts.length > 0, 'Custom 2F stairwell slab must have cutout');
});

test('Normal/Premium/Ultra interior & exterior packages scale handrail & finish BOQ for houses, apartments, and reception buildings only', () => {
  const eligibleTypes: BuildingType[] = [
    'Residential House',
    'Modern Villa',
    'Apartment Block',
    'Commercial Complex',
    'Office Building',
    'Hospital',
  ];
  for (const bt of eligibleTypes) {
    assert.equal(supportsPackageTiers(bt), true, `${bt} should support Normal/Premium/Ultra packages`);
    const defSpec = getDefaultProjectSpec(bt);
    assert.equal(defSpec.interiorTier, 'Normal');
    assert.equal(defSpec.exteriorTier, 'Normal');
  }

  assert.equal(supportsPackageTiers('Industrial Facility'), false, 'Industrial Facility must exclude package tiers');
  const indSpec = getDefaultProjectSpec('Industrial Facility');
  assert.equal(indSpec.interiorTier, undefined);
  assert.equal(indSpec.exteriorTier, undefined);

  // Verify Q-HND handrail quantity and BOQ escalation across Normal -> Premium -> Ultra
  const baseSpec = getDefaultProjectSpec('Residential House');
  const normalProj = generateProjectFromSpec({ ...baseSpec, interiorTier: 'Normal', exteriorTier: 'Normal' });
  const premProj = generateProjectFromSpec({ ...baseSpec, interiorTier: 'Premium', exteriorTier: 'Premium' });
  const ultraProj = generateProjectFromSpec({ ...baseSpec, interiorTier: 'Ultra', exteriorTier: 'Ultra' });

  const qNorm = extractQuantities(normalProj, 'metric');
  const qPrem = extractQuantities(premProj, 'metric');
  const qUltra = extractQuantities(ultraProj, 'metric');

  const hndQNorm = qNorm.find((q) => q.id === 'Q-HND');
  const hndQPrem = qPrem.find((q) => q.id === 'Q-HND');
  const hndQUltra = qUltra.find((q) => q.id === 'Q-HND');
  assert.ok(hndQNorm && hndQNorm.metricQty > 5, 'Expected positive handrail linear meters Q-HND');
  assert.ok(hndQPrem && hndQUltra);
  assert.ok(hndQPrem.description.includes('SS-304'));
  assert.ok(hndQUltra.description.includes('PVD Gold'));

  const boqNorm = extractBOQ(normalProj, qNorm);
  const boqPrem = extractBOQ(premProj, qPrem);
  const boqUltra = extractBOQ(ultraProj, qUltra);

  const hndBoqNorm = boqNorm.find((b) => b.unit === 'm' && b.description.includes('Handrail'))!;
  const hndBoqPrem = boqPrem.find((b) => b.unit === 'm' && b.description.includes('Handrail'))!;
  const hndBoqUltra = boqUltra.find((b) => b.unit === 'm' && b.description.includes('Handrail'))!;
  assert.ok(hndBoqNorm && hndBoqPrem && hndBoqUltra);
  assert.ok(hndBoqPrem.rateInr > hndBoqNorm.rateInr, 'Premium handrail quote must exceed Normal');
  assert.ok(hndBoqUltra.rateInr > hndBoqPrem.rateInr, 'Ultra handrail quote must exceed Premium');

  const totalNorm = boqNorm.reduce((s, r) => s + r.amountInr, 0);
  const totalPrem = boqPrem.reduce((s, r) => s + r.amountInr, 0);
  const totalUltra = boqUltra.reduce((s, r) => s + r.amountInr, 0);
  assert.ok(totalPrem > totalNorm && totalUltra > totalPrem, 'Package upgrades must escalate total BOQ cost');

  for (const [proj, q, boq] of [
    [normalProj, qNorm, boqNorm],
    [premProj, qPrem, boqPrem],
    [ultraProj, qUltra, boqUltra],
  ] as const) {
    for (const row of boq) {
      assert.equal(row.amountInr, Math.round(row.quantity * row.rateInr));
      assert.equal(row.materialAmountInr + row.labourAmountInr, row.amountInr);
    }
    const plan = extractConstructionPlan(proj, q, extractBBS(proj), boq);
    const crewSum = plan.labourCrew.reduce((s, r) => s + r.totalCostInr, 0);
    assert.equal(crewSum, plan.totalLabourCostInr);
  }

  // Reception lobbies in Hospital, Commercial Complex, Office Building & Apartment Block with zero clashes
  for (const recType of ['Hospital', 'Commercial Complex', 'Office Building', 'Apartment Block'] as const) {
    const recProj = generateProjectFromSpec(getDefaultProjectSpec(recType));
    assert.ok(
      recProj.elements.some((e) => e.category === 'reception_desk' && e.floorLevel === 0),
      `${recType} must include Ground Floor reception_desk`
    );
    assert.equal(
      detectClashes(recProj.elements).length,
      0,
      `${recType} reception layout must have 0 structural/MEP clashes`
    );
  }
});

test('residential houses keep structural columns & in-wall MEP concealed until MEP & Structure view, avoid furniture collisions, and match exact floor/slab elevations', () => {
  for (const parkingSide of ['Front-Left', 'Front-Right'] as const) {
    const base = getDefaultProjectSpec('Residential House');
    const proj = generateProjectFromSpec({
      ...base,
      floorsCount: 3,
      floorHeightM: 3.4,
      footprintStyle: 'verandah_wrap',
      residentialZones: {
        ...base.residentialZones,
        parkingSide,
        livingZone: parkingSide === 'Front-Left' ? 'Front-Right' : 'Front-Left',
      },
    });

    // At most 2 non-concealed columns visible in normal 3D view
    const visibleCols = proj.elements.filter((e) => e.category === 'column' && !e.concealed);
    const concealedCols = proj.elements.filter((e) => e.category === 'column' && e.concealed);
    assert.ok(visibleCols.length <= 2, `Expected <= 2 visible columns on ${parkingSide}, got ${visibleCols.length}`);
    assert.ok(concealedCols.length >= 6, `Expected concealed structural columns in walls on ${parkingSide}`);

    // Concealed in-wall pipes & conduits exist
    const concealedPipes = proj.elements.filter((e) => (e.category === 'pipe_supply' || e.category === 'pipe_drain') && e.concealed);
    const concealedConduits = proj.elements.filter((e) => e.category === 'conduit' && e.concealed);
    assert.ok(concealedPipes.length >= 2, `Expected concealed plumbing pipes inside walls on ${parkingSide}`);
    assert.ok(concealedConduits.length >= 2, `Expected concealed electrical conduits inside walls on ${parkingSide}`);

    // No 3D AABB overlaps between floor-standing furniture/appliances on the same floor
    const floorCats = new Set(['sofa', 'dining', 'bed', 'wardrobe', 'kitchen', 'fridge', 'washing_machine', 'toilet', 'sink', 'shower', 'study_desk', 'coffee_table', 'dressing_table', 'shoe_rack', 'chair', 'tv_showcase']);
    for (let f = 0; f < 3; f++) {
      const items = proj.elements.filter((e) => e.floorLevel === f && floorCats.has(e.category));
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i];
          const b = items[j];
          const ox = Math.min(a.position[0] + a.dimensions[0] / 2, b.position[0] + b.dimensions[0] / 2) - Math.max(a.position[0] - a.dimensions[0] / 2, b.position[0] - b.dimensions[0] / 2);
          const oz = Math.min(a.position[2] + a.dimensions[2] / 2, b.position[2] + b.dimensions[2] / 2) - Math.max(a.position[2] - a.dimensions[2] / 2, b.position[2] - b.dimensions[2] / 2);
          const oy = Math.min(a.position[1] + a.dimensions[1], b.position[1] + b.dimensions[1]) - Math.max(a.position[1], b.position[1]);
          assert.ok(
            !(ox > 0.04 && oz > 0.04 && oy > 0.04),
            `Furniture collision on F${f} (${parkingSide}): ${a.name} overlaps ${b.name}`
          );
        }
      }
    }

    // Main front door and F1 balcony door unobstructed by facade louvers
    const louvers = proj.elements.filter((e) => e.category === 'facade_louver');
    const doors = proj.elements.filter((e) => e.category === 'door' && (e.name.includes('Main Teakwood Door') || e.name.includes('Balcony French Door')));
    for (const d of doors) {
      for (const l of louvers) {
        if (l.floorLevel !== d.floorLevel) continue;
        const ox = Math.min(d.position[0] + d.dimensions[0] / 2 + 0.15, l.position[0] + l.dimensions[0] / 2) - Math.max(d.position[0] - d.dimensions[0] / 2 - 0.15, l.position[0] - l.dimensions[0] / 2);
        const oz = Math.min(d.position[2] + d.dimensions[2] / 2 + 0.45, l.position[2] + l.dimensions[2] / 2) - Math.max(d.position[2] - d.dimensions[2] / 2 - 0.45, l.position[2] - l.dimensions[2] / 2);
        assert.ok(!(ox > 0.02 && oz > 0.02), `Facade louver ${l.name} obstructs ${d.name} on ${parkingSide}`);
      }
    }
  }

  // Verify exact floor & slab elevations for any floor count 1..8 and floorHeightM
  for (const fc of [1, 2, 3, 4, 5, 7, 8]) {
    const fh = fc === 3 ? 3.5 : 3.1;
    const p = generateProjectFromSpec({ ...getDefaultProjectSpec('Residential House'), floorsCount: fc, floorHeightM: fh });
    assert.equal(p.spec.floorsCount, fc);
    for (let f = 0; f < fc; f++) {
      const slab = p.elements.find((e) => e.category === 'slab' && e.floorLevel === f);
      assert.ok(slab, `Missing slab for floor ${f} in ${fc}F house`);
      const topY = slab.position[1] + slab.dimensions[1];
      const expectedTopY = 0.45 + f * fh;
      assert.ok(Math.abs(topY - expectedTopY) < 0.02, `Floor ${f} slab top (${topY}) != ${expectedTopY}`);
    }
    const roofSlab = p.elements.find((e) => e.category === 'slab' && e.floorLevel === 99);
    assert.ok(roofSlab, `Missing terrace roof slab for ${fc}F house`);
    const roofTopY = roofSlab.position[1] + roofSlab.dimensions[1];
    assert.ok(Math.abs(roofTopY - (0.45 + fc * fh)) < 0.02, `Roof slab top mismatch for ${fc}F house`);
  }
});

test('upper-floor (1F/2F+) doors avoid balcony/cantilever interiors and staircase steps while keeping GF doors and Rolling Shutters untouched', () => {
  const base = getDefaultProjectSpec('Residential House');

  // 1. Custom 2D -> 3D on 2F (floorLevel = 2):
  // - door dropped inside the balcony rectangle or outer edge must snap back to the room-to-balcony wall (z = 4.0)
  // - door dropped inside or on the -Z/±X walls of the 2F staircase must relocate clear of the staircase flights
  // - exterior door dropped on 2F where no balcony exists must auto-provision Cantilevered Balcony Landing F2
  // - Rolling Shutter (op.kind === 'shutter') stays exact and untouched
  const customProj = generateProjectFromSpec({
    ...base,
    floorsCount: 3,
    customFloorPlans: [
      {
        floorLevel: 0,
        rooms: [
          { id: 'GF-LIV', label: 'Living Hall', kind: 'living', x: 0, z: 2.0, width: 6.0, depth: 4.0 },
          { id: 'GF-STR', label: 'Staircase', kind: 'staircase', x: 4.5, z: 0.0, width: 3.0, depth: 4.0 },
          { id: 'GF-KIT', label: 'Kitchen', kind: 'kitchen', x: 0, z: -2.0, width: 6.0, depth: 4.0 },
        ],
        openings: [
          { id: 'GF-DOOR', kind: 'door', x: 0, z: 4.0, width: 1.2, orientation: 'horizontal' },
          { id: 'GF-SHT', kind: 'shutter', x: -3.0, z: 2.0, width: 2.6, orientation: 'vertical' },
        ],
      },
      {
        floorLevel: 1,
        rooms: [
          { id: 'F1-LIV', label: 'Lounge 1F', kind: 'living', x: 0, z: 2.0, width: 6.0, depth: 4.0 },
          { id: 'F1-STR', label: 'Staircase', kind: 'staircase', x: 4.5, z: 0.0, width: 3.0, depth: 4.0 },
          { id: 'F1-BED', label: 'Bedroom 1F', kind: 'bedroom', x: 0, z: -2.0, width: 6.0, depth: 4.0 },
        ],
        openings: [],
      },
      {
        floorLevel: 2,
        rooms: [
          { id: 'F2-LIV', label: 'Lounge 2F', kind: 'living', x: 0, z: 2.0, width: 6.0, depth: 4.0 },
          { id: 'F2-STR', label: 'Staircase', kind: 'staircase', x: 4.5, z: 0.0, width: 3.0, depth: 4.0 },
          { id: 'F2-BED', label: 'Bedroom 2F', kind: 'bedroom', x: 0, z: -2.0, width: 6.0, depth: 4.0 },
          { id: 'F2-BAL', label: 'Front Balcony 2F', kind: 'balcony', x: 0, z: 4.8, width: 5.0, depth: 1.6 },
        ],
        openings: [
          // Intentionally placed inside balcony / outer railing edge
          { id: 'F2-BAD-BAL', kind: 'balcony_door', x: 0.2, z: 5.0, width: 1.3, orientation: 'horizontal' },
          // Intentionally placed inside staircase / -Z stair mid-landing wall
          { id: 'F2-BAD-STR', kind: 'door', x: 4.5, z: -2.0, width: 1.0, orientation: 'horizontal' },
          // Exterior door on rear wall (-Z = -4.0) with no balcony -> should auto-provision landing
          { id: 'F2-REAR-EXT', kind: 'door', x: -1.5, z: -4.0, width: 1.0, orientation: 'horizontal' },
          // Rolling shutter on 2F/GF must remain exact
          { id: 'F2-SHT', kind: 'shutter', x: -3.0, z: 2.0, width: 2.4, orientation: 'vertical' },
        ],
      },
    ],
  });

  // GF door & shutters untouched
  assert.ok(
    customProj.elements.some((e) => e.category === 'rolling_shutter' && e.floorLevel === 0),
    'Ground floor Rolling Shutter must stay intact'
  );
  assert.ok(
    customProj.elements.some((e) => e.category === 'rolling_shutter' && e.floorLevel === 2),
    'Upper floor Rolling Shutter must stay intact'
  );
  assert.ok(
    customProj.elements.some((e) => e.category === 'door' && e.floorLevel === 0 && Math.abs(e.position[2] - 4.0) < 0.05),
    'Ground floor Door must stay exact at z=4.0'
  );

  // 2F Balcony French Door must snap from z=5.0 back onto the enclosed room-to-balcony wall at z=4.0
  const f2BalDoor = customProj.elements.find(
    (e) => e.floorLevel === 2 && e.category === 'door' && e.name.includes('Balcony French Door')
  );
  assert.ok(f2BalDoor, 'Expected F2 Balcony French Door');
  assert.ok(
    Math.abs(f2BalDoor.position[2] - 4.0) < 0.08,
    `Expected F2 Balcony Door Z (${f2BalDoor.position[2]}) to snap back to room wall z=4.0, not inside balcony deck`
  );

  // No 2F door may sit strictly inside the staircase footprint or on blocked staircase -Z / ±X edges
  const f2Doors = customProj.elements.filter((e) => e.floorLevel === 2 && e.category === 'door');
  for (const d of f2Doors) {
    const insideStair =
      d.position[0] > 3.15 && d.position[0] < 5.85 && d.position[2] > -1.85 && d.position[2] < 1.85;
    const onStairRearMidLanding =
      Math.abs(d.position[2] - -2.0) < 0.25 && d.position[0] >= 2.8 && d.position[0] <= 6.2;
    const onStairSideStepWall =
      (Math.abs(d.position[0] - 3.0) < 0.25 || Math.abs(d.position[0] - 6.0) < 0.25) &&
      d.position[2] >= -1.85 &&
      d.position[2] <= 1.85;
    assert.equal(insideStair, false, `Door ${d.name} must not be inside 2F staircase`);
    assert.equal(onStairRearMidLanding, false, `Door ${d.name} must not sit on 2F staircase rear mid-landing wall`);
    assert.equal(onStairSideStepWall, false, `Door ${d.name} must not sit on 2F staircase side step wall`);
  }

  // Exterior 2F door at z=-4.0 must receive auto-provisioned Cantilevered Balcony Landing F2
  assert.ok(
    customProj.elements.some(
      (e) => e.floorLevel === 2 && e.category === 'balcony' && e.name.includes('Cantilevered Balcony Landing')
    ),
    'Exterior 2F door opening outside building envelope must auto-provision Cantilevered Balcony Landing F2'
  );
  assert.equal(detectClashes(customProj.elements).length, 0, 'Guarded 2F custom model must have 0 clashes');

  // 2. Cantilevered Sky-Deck Glass Villa: no overlapping Front Curved Balcony F1 + Cantilevered Upper Sky-Box Projection
  const cantiPreset = BUILDING_MODEL_PRESETS.find((p) => p.id === 'house-cantilever-glass-villa')!;
  const cantiSpec = buildSpecFromPreset(cantiPreset, createDefaultFloorConfigs);
  const cantiProj = generateProjectFromSpec({ ...cantiSpec, floorsCount: 3 });
  const f1Balconies = cantiProj.elements.filter((e) => e.floorLevel === 1 && e.category === 'balcony');
  const f1BalDoor = cantiProj.elements.find(
    (e) => e.floorLevel === 1 && e.category === 'door' && e.name.includes('Balcony French Door')
  );
  assert.equal(f1Balconies.length, 1, 'Cantilevered F1 must not spawn duplicate overlapping Front Curved Balcony F1');
  assert.ok(f1BalDoor && Math.abs(f1BalDoor.position[0] - f1Balconies[0].position[0]) < 0.15, 'F1 Balcony Door must align with Cantilever projection X');

  // When includeBalcony is false on Residential House (standard rect), upper floors replace balcony door with window
  const noBalProj = generateProjectFromSpec({ ...base, floorsCount: 3, includeBalcony: false });
  assert.equal(
    noBalProj.elements.some((e) => e.floorLevel > 0 && e.category === 'door' && e.name.includes('Balcony French Door')),
    false,
    'Upper floor with includeBalcony=false must not emit mid-air Balcony French Door'
  );

  // 3. Large-scale Industrial/Commercial upper floors: default has no mid-air street/fire doors, keeps GF Rolling Shutter intact
  const indProj = generateProjectFromSpec(getDefaultProjectSpec('Industrial Facility'));
  assert.ok(
    indProj.elements.some((e) => e.floorLevel === 0 && e.category === 'rolling_shutter'),
    'Industrial Facility GF Rolling Shutter must stay intact'
  );
  assert.equal(
    indProj.elements.some(
      (e) => e.floorLevel > 0 && e.category === 'door' && (e.name.includes('Main Double Entry') || e.name.includes('Rear Service Fire Door'))
    ),
    false,
    'Industrial Facility upper floors must not default to mid-air Front/Rear exterior doors'
  );
});

test('hospital includes wards, ICU, X-Ray/CT scan, doctor rooms, reception, and BOQ Q-MED with zero clashes; industrial keeps rooms on both side wings and machines strictly centered', () => {
  // 1. Hospital Default & All Hospital Presets (single-story clinic through multi-specialty)
  const hospSpecs = [
    getDefaultProjectSpec('Hospital'),
    ...BUILDING_MODEL_PRESETS.filter((p) => p.buildingType === 'Hospital').map((p) =>
      buildSpecFromPreset(p, createDefaultFloorConfigs)
    ),
  ];

  for (const hSpec of hospSpecs) {
    const hProj = generateProjectFromSpec(hSpec);
    assert.ok(
      hProj.rooms.some((r) => /ward/i.test(r.name)),
      `${hSpec.projectName} must contain Hospital Ward room(s)`
    );
    assert.ok(
      hProj.rooms.some((r) => /icu/i.test(r.name)),
      `${hSpec.projectName} must contain ICU room(s)`
    );
    assert.ok(
      hProj.rooms.some((r) => /x-ray|scan/i.test(r.name)),
      `${hSpec.projectName} must contain X-Ray & CT Scan room`
    );
    assert.ok(
      hProj.rooms.some((r) => /doctor/i.test(r.name)),
      `${hSpec.projectName} must contain Doctor consultation room(s)`
    );
    assert.ok(
      hProj.elements.some((e) => e.category === 'xray_scanner'),
      `${hSpec.projectName} must contain 3D xray_scanner equipment`
    );
    assert.ok(
      hProj.elements.some((e) => e.category === 'icu_equipment'),
      `${hSpec.projectName} must contain 3D icu_equipment ventilator/monitor station`
    );
    assert.ok(
      hProj.elements.filter((e) => e.category === 'bed').length >= 3,
      `${hSpec.projectName} must contain ward & ICU hospital beds`
    );
    assert.ok(
      hProj.elements.some((e) => e.category === 'reception_desk' && e.floorLevel === 0),
      `${hSpec.projectName} must contain GF Reception & OPD desk`
    );

    const hQty = extractQuantities(hProj, 'metric');
    const qMed = hQty.find((q) => q.id === 'Q-MED');
    assert.ok(qMed && qMed.metricQty >= 2, `${hSpec.projectName} should extract Q-MED medical equipment quantity`);
    const hBoq = extractBOQ(hProj, hQty);
    assert.ok(
      hBoq.some((b) => b.description.includes('X-Ray / CT Scanner')),
      `${hSpec.projectName} BOQ must include medical equipment item`
    );

    const hClashes = detectClashes(hProj.elements);
    assert.equal(
      hClashes.length,
      0,
      `${hSpec.projectName} had clashes: ${hClashes.map((c) => `${c.elementAName} x ${c.elementBName}`).join('; ')}`
    );
  }

  // 2. Industrial Facility Default & All Industrial Presets
  const indSpecs = [
    getDefaultProjectSpec('Industrial Facility'),
    ...BUILDING_MODEL_PRESETS.filter((p) => p.buildingType === 'Industrial Facility').map((p) =>
      buildSpecFromPreset(p, createDefaultFloorConfigs)
    ),
  ];

  for (const iSpec of indSpecs) {
    const iProj = generateProjectFromSpec(iSpec);
    const machines = iProj.elements.filter((e) => e.category === 'industrial_machine');
    assert.ok(machines.length >= 1, `${iSpec.projectName} must contain industrial machinery in center bay`);
    for (const m of machines) {
      assert.ok(
        Math.abs(m.position[0]) < 0.35,
        `${iSpec.projectName} machine "${m.name}" must sit strictly in center bay (x=${m.position[0]})`
      );
    }

    // Active utility/office rooms on both left and right wings, never overlapping the center machine bay
    const wingRooms = iProj.rooms.filter(
      (r) =>
        !r.isVoid &&
        /toilet|qc lab|supervisor|pantry|engineering/i.test(r.name)
    );
    const leftWingRooms = wingRooms.filter((r) => r.x < -1.0);
    const rightWingRooms = wingRooms.filter((r) => r.x > 1.0);
    assert.ok(leftWingRooms.length >= 1, `${iSpec.projectName} must place rooms on Left Wing`);
    assert.ok(rightWingRooms.length >= 1, `${iSpec.projectName} must place rooms on Right Wing`);
    for (const r of wingRooms) {
      assert.ok(
        Math.abs(r.x) > 1.0,
        `${iSpec.projectName} side-wing room "${r.name}" must not encroach on central machine aisle (x=${r.x})`
      );
    }

    const shutter = iProj.elements.find((e) => e.category === 'rolling_shutter' && e.floorLevel === 0);
    assert.ok(shutter && Math.abs(shutter.position[0]) < 0.25, `${iSpec.projectName} main rolling shutter must center on machine bay`);

    if (iSpec.floorsCount > 1 && iSpec.floorConfigs[1]?.slabCoverage === 'Side Mezzanines') {
      assert.ok(
        iProj.rooms.some((r) => r.isVoid && r.name.includes('Central High-Bay Machine Void')),
        `${iSpec.projectName} Side Mezzanines floor must keep center machine bay open-to-below`
      );
    }

    const iClashes = detectClashes(iProj.elements);
    assert.equal(
      iClashes.length,
      0,
      `${iSpec.projectName} had clashes: ${iClashes.map((c) => `${c.elementAName} x ${c.elementBName}`).join('; ')}`
    );
  }
});

test('PEB framing & BOQ across all industries, GF back doors, Hospital Canteen & corridors, and 10-20 campus buildings with hostels & canteen', () => {
  // 1. PEB structures + BOQ across default Industrial Facility and all Industrial presets
  const indSpecs = [
    getDefaultProjectSpec('Industrial Facility'),
    ...BUILDING_MODEL_PRESETS.filter((p) => p.buildingType === 'Industrial Facility').map((p) =>
      buildSpecFromPreset(p, createDefaultFloorConfigs)
    ),
  ];

  for (const iSpec of indSpecs) {
    assert.equal(iSpec.pebStructure, true, `${iSpec.projectName} must enable PEB framing by default`);
    assert.ok(
      (iSpec.industrialClusterCount ?? 0) >= 10 && (iSpec.industrialClusterCount ?? 0) <= 20,
      `${iSpec.projectName} campus count must default in 10..20 range (got ${iSpec.industrialClusterCount})`
    );
    const iProj = generateProjectFromSpec(iSpec);
    assert.ok(
      iProj.elements.some((e) => e.category === 'peb_portal'),
      `${iSpec.projectName} must generate PEB steel portal frames`
    );
    assert.ok(
      iProj.elements.some((e) => e.category === 'peb_purlin'),
      `${iSpec.projectName} must generate PEB GI Z-purlins`
    );
    assert.ok(
      iProj.elements.some((e) => e.category === 'roof' && /PEB/i.test(e.name)),
      `${iSpec.projectName} must generate PEB insulated galvalume roof`
    );
    assert.ok(
      iProj.elements.some((e) => e.category === 'exhaust' && e.floorLevel === 99),
      `${iSpec.projectName} must include PEB ridge rotary turbo ventilators`
    );

    const qty = extractQuantities(iProj, 'metric');
    const bbs = extractBBS(iProj);
    const boq = extractBOQ(iProj, qty);
    for (const qId of ['Q-PEB-P', 'Q-PEB-S', 'Q-PEB-C', 'Q-CMP-IND', 'Q-CMP-CAN', 'Q-CMP-HST']) {
      const qRow = qty.find((r) => r.id === qId);
      assert.ok(qRow && qRow.metricQty > 0, `${iSpec.projectName} expected non-zero quantity ${qId}`);
    }
    for (const bRow of boq) {
      assert.equal(
        bRow.materialAmountInr + bRow.labourAmountInr,
        bRow.amountInr,
        `${iSpec.projectName} BOQ row ${bRow.itemNo} material+labour parity mismatch`
      );
    }

    const plan = extractConstructionPlan(iProj, qty, bbs, boq);
    assert.ok(plan.totalProjectCostInr >= boq.reduce((s, r) => s + r.amountInr, 0));
    assert.equal(
      plan.stages.reduce((s, st) => s + st.totalCostInr, 0),
      plan.totalProjectCostInr
    );
    const crewLabourSum = plan.labourCrew.reduce((s, c) => s + c.totalCostInr, 0);
    assert.equal(crewLabourSum, plan.totalLabourCostInr);
    assert.equal(detectClashes(iProj.elements).length, 0);
  }

  // 2. Ground Floor Back Doors across Residential, Villa, Apartment, Custom 2D Plan, Hospital, and Industrial
  for (const bt of [
    'Residential House',
    'Modern Villa',
    'Apartment Block',
    'Hospital',
    'Industrial Facility',
    'Commercial Complex',
  ] as const) {
    const p = generateProjectFromSpec(getDefaultProjectSpec(bt));
    const gfDoors = p.elements.filter((e) => e.category === 'door' && e.floorLevel === 0);
    assert.ok(
      gfDoors.some((d) => /Rear|Back/i.test(d.name)),
      `${bt} must include an explicit GF rear/back exit door`
    );
    assert.equal(detectClashes(p.elements).length, 0);
  }

  // Custom drawn 2D plan GF Rear Back Door fallback when user draws rooms without rear door
  const baseCustom = getDefaultProjectSpec('Residential House');
  const customProj = generateProjectFromSpec({
    ...baseCustom,
    customFloorPlans: [
      {
        floorLevel: 0,
        rooms: [
          { id: 'c1', label: 'Drawing Hall', kind: 'living', x: 0, z: 2.0, width: 8.0, depth: 3.6 },
          { id: 'c2', label: 'Kitchen Store', kind: 'kitchen', x: 0, z: -1.8, width: 8.0, depth: 3.6 },
        ],
        openings: [
          { id: 'cd1', kind: 'door', x: 0, z: 3.8, width: 1.2, orientation: 'horizontal' },
        ],
      },
    ],
  });
  assert.ok(
    customProj.elements.some((e) => e.category === 'door' && e.floorLevel === 0 && /Rear|Back/i.test(e.name)),
    'Custom drawn 2D plan must auto-place a GF Rear Back Exit Door when none was drawn'
  );

  // 3. Hospital Canteen & Corridors across default Hospital + all Hospital presets
  const hospitalSpecs = [
    getDefaultProjectSpec('Hospital'),
    ...BUILDING_MODEL_PRESETS.filter((p) => p.buildingType === 'Hospital').map((p) =>
      buildSpecFromPreset(p, createDefaultFloorConfigs)
    ),
  ];
  for (const hSpec of hospitalSpecs) {
    const hProj = generateProjectFromSpec(hSpec);
    assert.ok(
      hProj.rooms.some((r) => r.floorLevel === 0 && /Hospital Canteen Access Corridor/i.test(r.name)),
      `${hSpec.projectName} must include Hospital Canteen Access Corridor F0`
    );
    assert.ok(
      hProj.rooms.some((r) => r.floorLevel === 0 && /Hospital Canteen & Dietary Cafeteria/i.test(r.name)),
      `${hSpec.projectName} must include Hospital Canteen & Dietary Cafeteria room`
    );
    assert.ok(
      hProj.elements.some((e) => e.category === 'door' && /Hospital Canteen Double Door F0/i.test(e.name)),
      `${hSpec.projectName} must include doorway connecting corridor into Hospital Canteen`
    );
    assert.equal(detectClashes(hProj.elements).length, 0);
  }

  // 4. Custom 16-building Industrial Campus placement (where-to-where, floors, floor heights, Canteen + College Hostels)
  const customInd = getDefaultProjectSpec('Industrial Facility');
  const campus16 = createDefaultIndustrialCampus(
    16,
    customInd.plotWidthM,
    customInd.plotLengthM,
    customInd.floorHeightM
  );
  assert.equal(campus16.length, 16);
  campus16[0] = {
    ...campus16[0],
    name: 'Custom PEB Stamping Plant',
    fromX: -52,
    toX: -26,
    fromZ: -12,
    toZ: 12,
    floorsCount: 2,
    floorHeightM: 6.5,
    pebEnabled: true,
  };
  const customCampusProj = generateProjectFromSpec({
    ...customInd,
    industrialClusterCount: 16,
    industrialCampusBuildings: campus16,
  });
  const syncedList = customCampusProj.spec.industrialCampusBuildings ?? [];
  assert.equal(syncedList.length, 16);
  assert.equal(syncedList[0].fromX, -52);
  assert.equal(syncedList[0].toX, -26);
  assert.equal(syncedList[0].floorHeightM, 6.5);
  assert.ok(syncedList.some((b) => b.kind === 'canteen'));
  assert.ok(syncedList.some((b) => b.kind === 'hostel_boys'));
  assert.ok(syncedList.some((b) => b.kind === 'hostel_girls'));
  const qCustom = extractQuantities(customCampusProj, 'metric');
  const qHostel = qCustom.find((q) => q.id === 'Q-CMP-HST');
  assert.ok(qHostel && qHostel.metricQty > 1000, 'College hostels BOQ area should reflect multi-floor hostel buildings');

  // Verify all 20 default campus buildings have zero X/Z footprint overlaps with each other or the main building
  const campus20 = createDefaultIndustrialCampus(20, customInd.plotWidthM, customInd.plotLengthM, customInd.floorHeightM);
  assert.equal(campus20.length, 20);
  const mainHalfW = customInd.plotWidthM * 0.45;
  const mainHalfD = customInd.plotLengthM * 0.45;
  for (let i = 0; i < campus20.length; i++) {
    const a = campus20[i];
    const overlapsMain =
      a.fromX < mainHalfW && a.toX > -mainHalfW && a.fromZ < mainHalfD && a.toZ > -mainHalfD;
    assert.equal(overlapsMain, false, `Campus building #${i + 1} (${a.name}) overlaps main plot`);
    for (let j = i + 1; j < campus20.length; j++) {
      const b = campus20[j];
      const overlapsPair =
        a.fromX < b.toX && a.toX > b.fromX && a.fromZ < b.toZ && a.toZ > b.fromZ;
      assert.equal(overlapsPair, false, `Campus #${i + 1} (${a.name}) overlaps #${j + 1} (${b.name})`);
    }
  }
});

test('corridors are explicitly generated on 1F and 2F across residential, villa, apartment, commercial, office, hospital and industrial buildings with zero clashes', () => {
  const allTypes: BuildingType[] = [
    'Residential House',
    'Modern Villa',
    'Apartment Block',
    'Commercial Complex',
    'Office Building',
    'Hospital',
    'Industrial Facility',
  ];

  for (const bt of allTypes) {
    const base = getDefaultProjectSpec(bt);
    const spec3F = {
      ...base,
      floorsCount: 3,
      floorConfigs: createDefaultFloorConfigs(3, bt),
    };
    const proj = generateProjectFromSpec(spec3F);
    const f1Corr = proj.rooms.find(
      (r) => r.floorLevel === 1 && r.name.toLowerCase().includes('corridor')
    );
    const f2Corr = proj.rooms.find(
      (r) => r.floorLevel === 2 && r.name.toLowerCase().includes('corridor')
    );
    assert.ok(f1Corr, `${bt}: Expected explicit 1F corridor room`);
    assert.ok(f2Corr, `${bt}: Expected explicit 2F corridor room`);

    const clashes = detectClashes(proj.elements);
    assert.equal(
      clashes.length,
      0,
      `${bt} (3F with 1F/2F corridors) expected 0 clashes, got: ${clashes.map((c) => `${c.elementAName} x ${c.elementBName}`).join('; ')}`
    );
  }

  // Residential F1/F2 study desk must sit strictly outside corridor volume and toggling off corridor works
  const houseSpec = {
    ...getDefaultProjectSpec('Residential House'),
    floorsCount: 3,
    floorConfigs: createDefaultFloorConfigs(3, 'Residential House'),
  };
  const houseProj = generateProjectFromSpec(houseSpec);
  const f1Corr = houseProj.rooms.find((r) => r.floorLevel === 1 && r.id === 'RM-F1-CORR')!;
  const f1Desk = houseProj.elements.find((e) => e.floorLevel === 1 && e.category === 'study_desk')!;
  assert.ok(f1Corr && f1Desk);
  const deskInsideCorr =
    Math.abs(f1Desk.position[0] - f1Corr.x) < f1Corr.width / 2 &&
    Math.abs(f1Desk.position[2] - f1Corr.z) < f1Corr.depth / 2;
  assert.equal(deskInsideCorr, false, 'F1 study desk must not collide inside 1F Corridor Passage');

  const noCorrSpec = {
    ...houseSpec,
    floorConfigs: houseSpec.floorConfigs.map((fc) => ({ ...fc, hasCorridor: false })),
  };
  const noCorrProj = generateProjectFromSpec(noCorrSpec);
  assert.equal(
    noCorrProj.rooms.some((r) => r.floorLevel === 1 && r.id === 'RM-F1-CORR'),
    false,
    'Disabling hasCorridor removes 1F corridor passage cleanly'
  );
});

test('custom modular building builder ("Create My Own Building") solves non-overlapping GF/1F/2F corridors, aligned stairs, and builds 0-clash BIM + BOQ', () => {
  const baseSpec = getDefaultProjectSpec('Modern Villa');
  const archetypes = ['house_corridors', 'mixed_use', 'clinic_ward', 'blank_shell'] as const;

  for (const arch of archetypes) {
    const program = createCustomProgramPreset(arch, baseSpec.plotWidthM, baseSpec.plotLengthM);
    const plans = solveCustomBuildingProgram(program);
    assert.ok(plans.length >= 3, `${arch}: expected at least 3 floors (GF, 1F, 2F)`);

    // 1F & 2F corridors must exist
    for (const fIdx of [1, 2]) {
      const hasCorr = plans[fIdx].rooms.some((r) => r.kind === 'corridor');
      assert.ok(hasCorr, `${arch}: expected corridor on floor ${fIdx}`);
    }

    // No two interior rooms on the same floor overlap
    for (const pl of plans) {
      const interior = pl.rooms.filter((r) => r.kind !== 'balcony' && r.kind !== 'garden');
      for (let i = 0; i < interior.length; i++) {
        for (let j = i + 1; j < interior.length; j++) {
          const a = interior[i];
          const b = interior[j];
          const overlapX = Math.abs(a.x - b.x) < (a.width + b.width) / 2 - 0.05;
          const overlapZ = Math.abs(a.z - b.z) < (a.depth + b.depth) / 2 - 0.05;
          assert.equal(
            overlapX && overlapZ,
            false,
            `${arch} F${pl.floorLevel}: "${a.label}" overlaps "${b.label}"`
          );
        }
      }
    }

    // Staircases vertically aligned across GF, 1F, 2F
    const stairGf = plans[0].rooms.find((r) => r.kind === 'staircase')!;
    const stair1f = plans[1].rooms.find((r) => r.kind === 'staircase')!;
    const stair2f = plans[2].rooms.find((r) => r.kind === 'staircase')!;
    assert.ok(stairGf && stair1f && stair2f);
    assert.equal(stairGf.x, stair1f.x);
    assert.equal(stairGf.z, stair1f.z);
    assert.equal(stairGf.x, stair2f.x);
    assert.equal(stairGf.z, stair2f.z);

    // Full 3D BIM generation + clash check + BOQ extraction
    const builtSpec = buildSpecFromCustomProgram(baseSpec, program);
    const proj = generateProjectFromSpec(builtSpec);
    assert.ok(proj.elements.length > 70, `${arch}: expected rich 3D BIM element count`);
    assert.ok(
      proj.elements.some((e) => e.floorLevel === 1 && e.category === 'tube_light' && e.roomLabel?.toLowerCase().includes('corridor')),
      `${arch}: expected LED tube lighting inside 1F corridor`
    );
    const clashes = detectClashes(proj.elements);
    assert.equal(
      clashes.length,
      0,
      `${arch}: expected 0 clashes, got: ${clashes.map((c) => `${c.elementAName} x ${c.elementBName}`).join('; ')}`
    );
    const qty = extractQuantities(proj, 'metric');
    const boq = extractBOQ(proj, qty);
    assert.ok(boq.length >= 15, `${arch}: expected complete BOQ extraction`);
  }
});

test('shuttering, slab concrete pouring, and scaffolding works appear in quantities, BOQ, plan buckets, and 4D slab pouring simulation', () => {
  const spec2F = getDefaultProjectSpec('Residential House');
  const proj2F = generateProjectFromSpec({ ...spec2F, floorsCount: 2 });
  const q2F = extractQuantities(proj2F, 'metric');
  const boq2F = extractBOQ(proj2F, q2F);
  const bbs2F = extractBBS(proj2F);
  const plan2F = extractConstructionPlan(proj2F, q2F, bbs2F, boq2F);

  for (const id of ['Q-FRM', 'Q-SLB-PR', 'Q-SCF']) {
    const qtyRow = q2F.find((q) => q.id === id);
    assert.ok(qtyRow && qtyRow.metricQty > 10, `Expected non-zero metric quantity for ${id}`);
  }

  const boqFrm = boq2F.find((b) => b.description.includes('Shuttering & Formwork'));
  const boqPour = boq2F.find((b) => b.description.includes('Slab Concrete Pouring'));
  const boqScaf = boq2F.find((b) => b.description.includes('MS Cuplock Scaffolding'));
  assert.ok(boqFrm && boqFrm.amountInr > 0, 'Expected Centering & Shuttering BOQ line item');
  assert.ok(boqPour && boqPour.amountInr > 0, 'Expected Slab Concrete Pouring BOQ line item');
  assert.ok(boqScaf && boqScaf.amountInr > 0, 'Expected External MS Cuplock Scaffolding BOQ line item');

  for (const row of [boqFrm, boqPour, boqScaf]) {
    assert.equal(row.materialAmountInr + row.labourAmountInr, row.amountInr);
  }

  // Increasing floorsCount to 4 must significantly increase shuttering, slab pouring & scaffolding quantities
  const proj4F = generateProjectFromSpec({ ...spec2F, floorsCount: 4 });
  const q4F = extractQuantities(proj4F, 'metric');
  assert.ok(
    q4F.find((q) => q.id === 'Q-FRM')!.metricQty > q2F.find((q) => q.id === 'Q-FRM')!.metricQty * 1.5,
    'Formwork/shuttering area must scale with additional floors'
  );
  assert.ok(
    q4F.find((q) => q.id === 'Q-SLB-PR')!.metricQty > q2F.find((q) => q.id === 'Q-SLB-PR')!.metricQty * 1.3,
    'Slab concrete pouring area must scale with additional floors'
  );
  assert.ok(
    q4F.find((q) => q.id === 'Q-SCF')!.metricQty > q2F.find((q) => q.id === 'Q-SCF')!.metricQty * 1.5,
    'Scaffolding staging area must scale with building height'
  );

  // Plan stage cost parity with BOQ sum
  const stageTotal = plan2F.stages.reduce((s, st) => s + st.totalCostInr, 0);
  const boqSum = boq2F.reduce((s, row) => s + row.amountInr, 0);
  assert.equal(stageTotal, plan2F.totalProjectCostInr, 'Construction plan stages sum must match totalProjectCostInr');
  assert.ok(plan2F.totalProjectCostInr >= boqSum, 'Construction plan totalProjectCostInr must include BOQ shuttering, pouring & scaffolding costs');

  // 4D Simulation Stage 3 & Stage 4 active pouring slabs and slab-top crew positioning
  const stage3Slabs = getActivePouringSlabElements(proj2F, 3);
  const stage4Slabs = getActivePouringSlabElements(proj2F, 4);
  assert.ok(stage3Slabs.some((s) => s.floorLevel === 1), 'Stage 3 should target Floor 1 slab centering & pouring');
  assert.ok(stage4Slabs.some((s) => s.floorLevel === 99), 'Stage 4 should target upper/terrace roof slab pouring');

  const crew4 = buildActiveSiteCrew(proj2F, plan2F, 4);
  const pourWorkers = crew4.filter((w) => w.action === 'concrete_pouring');
  const formWorkers = crew4.filter((w) => w.action === 'carpentry_formwork');
  assert.ok(pourWorkers.length >= 1, 'Stage 4 must include concrete pouring masons');
  assert.ok(formWorkers.length >= 1, 'Stage 4 must include shuttering & prop carpenters');
  const roofSlab = stage4Slabs.find((s) => s.floorLevel === 99)!;
  assert.ok(
    pourWorkers.some((w) => w.workPos[1] >= roofSlab.position[1]),
    'Stage 4 slab concrete pouring workers must stand on top of the active pouring slab'
  );
});

test('exterior trees maintain full canopy clearance from bathrooms, rooms, and enclosed slabs across plot sizes', () => {
  const specs: ProjectSpec[] = [
    getDefaultProjectSpec('Residential House'),
    { ...getDefaultProjectSpec('Residential House'), plotWidthM: 9.0, plotLengthM: 12.0 },
    getDefaultProjectSpec('Apartment Block'),
    getDefaultProjectSpec('Commercial Complex'),
    getDefaultProjectSpec('Hospital'),
    getDefaultProjectSpec('Industrial Facility'),
  ];

  for (const spec of specs) {
    const proj = generateProjectFromSpec(spec);
    const trees = proj.elements.filter(
      (e) => e.category === 'tree' && !e.name.includes('Ornamental Palm')
    );
    assert.ok(trees.length >= 4, `${spec.buildingType}: expected exterior trees`);

    const blockZones = [
      ...proj.rooms.map((rm) => ({
        label: rm.name,
        minX: rm.x - rm.width / 2,
        maxX: rm.x + rm.width / 2,
        minZ: rm.z - rm.depth / 2,
        maxZ: rm.z + rm.depth / 2,
      })),
      ...proj.elements
        .filter((e) => e.category === 'slab' || e.category === 'wall')
        .map((e) => ({
          label: e.name,
          minX: e.position[0] - e.dimensions[0] / 2,
          maxX: e.position[0] + e.dimensions[0] / 2,
          minZ: e.position[2] - e.dimensions[2] / 2,
          maxZ: e.position[2] + e.dimensions[2] / 2,
        })),
    ];

    for (const tr of trees) {
      const canopyR = tr.dimensions[0] * 0.54;
      for (const bz of blockZones) {
        const overlaps =
          tr.position[0] + canopyR > bz.minX &&
          tr.position[0] - canopyR < bz.maxX &&
          tr.position[2] + canopyR > bz.minZ &&
          tr.position[2] - canopyR < bz.maxZ;
        assert.equal(
          overlaps,
          false,
          `${spec.buildingType} (${spec.plotWidthM}x${spec.plotLengthM}): Tree "${tr.name}" canopy overlaps "${bz.label}"`
        );
      }
    }
  }
});

test('4D simulation milestone markers cover shuttering, pouring, and curing phases with smooth looping and stepping', () => {
  const s3Shut = getSlabSubPhaseStatus(28);
  assert.equal(s3Shut.activeStage, 3);
  assert.equal(s3Shut.subPhase, 'shuttering');

  const s3Pour = getSlabSubPhaseStatus(34);
  assert.equal(s3Pour.activeStage, 3);
  assert.equal(s3Pour.subPhase, 'pouring');

  const s3Cure = getSlabSubPhaseStatus(39);
  assert.equal(s3Cure.activeStage, 3);
  assert.equal(s3Cure.subPhase, 'curing');

  const s4Shut = getSlabSubPhaseStatus(43);
  assert.equal(s4Shut.activeStage, 4);
  assert.equal(s4Shut.subPhase, 'shuttering');

  const s4Pour = getSlabSubPhaseStatus(49);
  assert.equal(s4Pour.activeStage, 4);
  assert.equal(s4Pour.subPhase, 'pouring');

  const s4Cure = getSlabSubPhaseStatus(54);
  assert.equal(s4Cure.activeStage, 4);
  assert.equal(s4Cure.subPhase, 'curing');

  // Verify milestones strictly increase and include all 3 sub-phases for 1F and Roof
  for (let i = 1; i < SIMULATION_MILESTONES.length; i++) {
    assert.ok(SIMULATION_MILESTONES[i].progress > SIMULATION_MILESTONES[i - 1].progress);
  }
  assert.ok(SIMULATION_MILESTONES.some((m) => m.subPhase === 'shuttering'));
  assert.ok(SIMULATION_MILESTONES.some((m) => m.subPhase === 'pouring'));
  assert.ok(SIMULATION_MILESTONES.some((m) => m.subPhase === 'curing'));

  // Stepping forward/backward and wrapping when loop=true
  assert.equal(getActiveMilestoneIndex(34), 3);
  assert.equal(getSteppedMilestoneProgress(34, 'next', true), 39);
  assert.equal(getSteppedMilestoneProgress(34, 'prev', true), 28);
  assert.equal(getSteppedMilestoneProgress(100, 'next', true), SIMULATION_MILESTONES[0].progress);
  assert.equal(getSteppedMilestoneProgress(100, 'next', false), 100);

  // Smooth loop advancement
  const loopWrap = advanceSimulationProgress(99.5, 0.5, 5, true);
  assert.equal(loopWrap.shouldContinue, true);
  assert.equal(loopWrap.wrapped, true);
  assert.ok(loopWrap.progress >= 1 && loopWrap.progress < 15);

  const stopAtEnd = advanceSimulationProgress(99.5, 0.5, 5, false);
  assert.equal(stopAtEnd.shouldContinue, false);
  assert.equal(stopAtEnd.progress, 100);
});

test('column shuttering, rebar, and concreting appear as dedicated BOQ & plan items and target Stage 3/4 columns', () => {
  const baseSpec = getDefaultProjectSpec('Residential House');
  const program = createCustomProgramPreset('house_corridors', baseSpec.plotWidthM, baseSpec.plotLengthM);
  program.projectName = 'Bespoke G+2 Column & MEP Residence';
  const customSpec = buildSpecFromCustomProgram(baseSpec, program);
  const customProj = generateProjectFromSpec(customSpec);

  // Concealed structural columns and MEP conduits must exist for MEP & Structure toggle inspection
  assert.ok(
    customProj.elements.some((e) => e.concealed && e.category === 'column'),
    'Custom project must contain concealed structural columns for MEP & Structure view'
  );
  assert.ok(
    customProj.elements.some((e) => e.concealed && (e.discipline === 'Plumbing' || e.discipline === 'Electrical')),
    'Custom project must contain concealed in-wall MEP pipes/conduits for MEP & Structure view'
  );

  const q2F = extractQuantities(customProj, 'metric');
  const boq2F = extractBOQ(customProj, q2F);
  const bbs2F = extractBBS(customProj);
  const plan2F = extractConstructionPlan(customProj, q2F, bbs2F, boq2F);

  for (const id of ['Q-COL', 'Q-COL-FRM', 'Q-COL-PR', 'Q-COL-STL']) {
    const qtyRow = q2F.find((q) => q.id === id);
    assert.ok(qtyRow && qtyRow.metricQty > 0, `Expected non-zero metric quantity for ${id}`);
  }

  const colShutterBoq = boq2F.find((b) => b.description.includes('Column Shuttering'));
  const colRebarBoq = boq2F.find((b) => b.description.includes('Column') && b.description.includes('TMT Reinforcement'));
  const colPourBoq = boq2F.find((b) => b.description.includes('Column Concreting'));
  assert.ok(colShutterBoq && colShutterBoq.amountInr > 0, 'Expected Column Shuttering BOQ line item');
  assert.ok(colRebarBoq && colRebarBoq.amountInr > 0, 'Expected Column TMT Reinforcement BOQ line item');
  assert.ok(colPourBoq && colPourBoq.amountInr > 0, 'Expected Column Concreting BOQ line item');

  // Verify material+labour parity and zero double-counting vs plan total
  for (const row of [colShutterBoq, colRebarBoq, colPourBoq]) {
    assert.equal(row.materialAmountInr + row.labourAmountInr, row.amountInr);
  }
  assert.equal(
    plan2F.stages.reduce((s, st) => s + st.totalCostInr, 0),
    plan2F.totalProjectCostInr
  );

  // Verify 4D column targets for Stage 3 (GF columns) and Stage 4 (upper floor columns)
  const stage3Cols = getActivePouringColumnElements(customProj, 3);
  const stage4Cols = getActivePouringColumnElements(customProj, 4);
  assert.ok(stage3Cols.length >= 4 && stage3Cols.every((c) => c.floorLevel === 0), 'Stage 3 must target GF columns');
  assert.ok(stage4Cols.length >= 4 && stage4Cols.every((c) => c.floorLevel >= 1), 'Stage 4 must target upper floor columns');

  // Scaling check: 4 floors must have higher column shuttering, rebar & pouring quantities than 2 floors
  const proj4F = generateProjectFromSpec({ ...baseSpec, floorsCount: 4 });
  const proj2F = generateProjectFromSpec({ ...baseSpec, floorsCount: 2 });
  const q4F = extractQuantities(proj4F, 'metric');
  const qBase2F = extractQuantities(proj2F, 'metric');
  for (const id of ['Q-COL-FRM', 'Q-COL-PR', 'Q-COL-STL']) {
    assert.ok(
      q4F.find((q) => q.id === id)!.metricQty > qBase2F.find((q) => q.id === id)!.metricQty * 1.6,
      `${id} must scale with additional floors`
    );
  }
});

test('concealed MEP, structural & pipe junction inspector extracts rows and filters by material specification', () => {
  const proj = generateProjectFromSpec(getDefaultProjectSpec('Residential House'));
  const rows = extractConcealedAndMepRows(proj);
  assert.ok(rows.length > 20, 'Expected rich concealed structural, MEP, and pipe junction rows');

  const structRows = rows.filter((r) => r.kind === 'structural_concealed');
  const conduitRows = rows.filter((r) => r.kind === 'mep_conduit');
  const pipeRows = rows.filter((r) => r.kind === 'pipe_run');
  const junctionRows = rows.filter((r) => r.kind === 'pipe_junction');

  assert.ok(structRows.some((r) => r.concealedInWall), 'Expected concealed in-wall structural columns');
  assert.ok(conduitRows.length >= 2, 'Expected FRLS PVC conduit loops & DB panel rows');
  assert.ok(pipeRows.length >= 2, 'Expected CPVC/SWR pipe run rows');
  assert.ok(junctionRows.length >= 4, 'Expected extracted 3D pipe/conduit elbow & tee junctions');

  for (const j of junctionRows) {
    assert.ok(j.junctionType && j.junctionType.length > 0, 'Junction must specify fitting type');
    assert.ok(j.specification.length > 5, 'Junction must include material specification');
    assert.ok(Number.isFinite(j.elevationM));
    assert.equal(j.position.length, 3);
  }

  const matGroups = getUniqueMaterialGroups(rows);
  assert.ok(matGroups.some((m) => m.includes('CPVC')), 'Expected CPVC material specification group');
  assert.ok(matGroups.some((m) => m.includes('FRLS')), 'Expected FRLS PVC material specification group');
  assert.ok(matGroups.some((m) => m.includes('RCC')), 'Expected RCC Concrete material specification group');

  const cpvcJunctions = filterConcealedMepRows(rows, {
    kind: 'pipe_junction',
    floorLevel: 'all',
    materialGroup: 'CPVC SDR-11 Brass/Solvent Fittings',
    concealedOnly: true,
    search: '',
  });
  assert.ok(cpvcJunctions.length >= 1, 'Expected filtered concealed CPVC pipe junctions');
  assert.ok(
    cpvcJunctions.every((r) => r.kind === 'pipe_junction' && r.concealedInWall && r.materialGroup.includes('CPVC')),
    'All filtered rows must strictly satisfy kind, concealedOnly & materialGroup criteria'
  );

  const searchRes = filterConcealedMepRows(rows, {
    kind: 'all',
    floorLevel: 'all',
    materialGroup: 'all',
    concealedOnly: false,
    search: 'frls',
  });
  assert.ok(searchRes.length >= 2 && searchRes.every((r) => `${r.name} ${r.material} ${r.materialGroup} ${r.specification}`.toLowerCase().includes('frls')));
});

test('wall shelves (wall_shelf) generate across Home, Hospital, Industrial, Office & Custom buildings with Q-SHF BOQ & zero clashes', () => {
  const buildingTypes: BuildingType[] = [
    'Residential House',
    'Hospital',
    'Industrial Facility',
    'Office Building',
  ];

  for (const bt of buildingTypes) {
    const proj = generateProjectFromSpec(getDefaultProjectSpec(bt));
    const shelves = proj.elements.filter((e) => e.category === 'wall_shelf');
    assert.ok(shelves.length >= 2, `${bt} must contain >= 2 wall_shelf elements (found ${shelves.length})`);

    const qty = extractQuantities(proj, 'metric');
    const qShf = qty.find((q) => q.id === 'Q-SHF');
    assert.ok(qShf && qShf.metricQty === shelves.length, `${bt} Q-SHF metricQty must match wall_shelf count`);

    const boq = extractBOQ(proj, qty);
    const boqShf = boq.find((b) => b.description.includes('Wall-Mounted'));
    assert.ok(boqShf && boqShf.amountInr > 0, `${bt} BOQ must include priced Q-SHF Wall-Mounted Shelves line item`);

    const plan = extractConstructionPlan(proj, qty, extractBBS(proj), boq);
    assert.equal(
      plan.stages.reduce((s, st) => s + st.totalCostInr, 0),
      plan.totalProjectCostInr,
      `${bt} stage costs must sum exactly to totalProjectCostInr`
    );

    const clashes = detectClashes(proj.elements);
    assert.equal(clashes.length, 0, `${bt} with wall shelves must maintain 0 structural/MEP clashes`);
  }

  // Also verify custom floor plan with bedroom, kitchen & ward spawns wall_shelf elements
  const baseSpec = getDefaultProjectSpec('Hospital');
  const customProg = createCustomProgramPreset('clinic_ward', baseSpec.plotWidthM, baseSpec.plotLengthM);
  const customSpec = buildSpecFromCustomProgram(baseSpec, customProg);
  const customProj = generateProjectFromSpec(customSpec);
  assert.ok(
    customProj.elements.filter((e) => e.category === 'wall_shelf').length >= 2,
    'Custom Hospital program must include wall-mounted medical & doctor shelves'
  );
  assert.equal(detectClashes(customProj.elements).length, 0);
});

test('2D CAD grid/opening size engine & 100% floor/grid/ext-int/room Excel, PDF, DXF exports cover Residential, Hospital & Industrial buildings', () => {
  const buildingTypes: BuildingType[] = ['Residential House', 'Hospital', 'Industrial Facility'];

  for (const bt of buildingTypes) {
    const project = generateProjectFromSpec(getDefaultProjectSpec(bt));
    const quantities = extractQuantities(project, 'metric');
    const bbs = extractBBS(project);
    const boq = extractBOQ(project, quantities);
    const clashes = detectClashes(project.elements);
    const plan = extractConstructionPlan(project, quantities, bbs, boq);

    // 1. Structural grid axes & bays
    const grid = extractStructuralGrid(project);
    assert.ok(grid.xLines.length >= 2, `${bt}: expected >= 2 X structural grid axes`);
    assert.ok(grid.zLines.length >= 2, `${bt}: expected >= 2 Z structural grid axes`);
    assert.ok(grid.xLines.every((ax) => /^[A-Z]+$/.test(ax.label)), `${bt}: X axes must use letter labels`);
    assert.ok(grid.zLines.every((az) => /^\d+$/.test(az.label)), `${bt}: Z axes must use numeric labels`);

    // 2. Full floor-wise, grid-wise, external/internal, room-wise, ceiling/MEP & opening sizes breakdown
    const breakdown = extractDetailedBreakdown(project, 'metric', bbs);
    assert.ok(
      breakdown.floorWise.length >= project.spec.floorsCount + 1,
      `${bt}: floor-wise breakdown must include Foundation plus all building floors`
    );
    assert.equal(
      breakdown.gridWise.length,
      grid.xLines.length * grid.zLines.length,
      `${bt}: grid-wise breakdown must cover every A1..Xn structural grid node`
    );
    assert.ok(
      breakdown.externalInternal.some((r) => r.zone === 'External') &&
        breakdown.externalInternal.some((r) => r.zone === 'Internal'),
      `${bt}: external vs internal breakdown must distinguish External and Internal scope`
    );
    assert.equal(
      breakdown.roomWise.length,
      project.rooms.length,
      `${bt}: room-wise schedule must cover 100% of model rooms`
    );
    assert.ok(
      breakdown.openings.length >= 4 &&
        breakdown.openings.every((o) => o.widthM > 0 && o.heightM > 0 && o.mark.length > 0 && o.sizeTag.includes('×')),
      `${bt}: every door/window opening must include mark and real physical WxH size`
    );
    assert.ok(breakdown.ceilingMep.length >= project.spec.floorsCount, `${bt}: ceiling & MEP schedule must cover all floors`);

    // 3. 100% Excel workbook worksheets & 100% Element Ledger row parity
    const wb = buildExcelWorkbook(project, quantities, bbs, boq, clashes, plan, 'metric');
    const requiredSheets = [
      'Project & Summary',
      'BOQ & Cost',
      'Qty - Floor Wise',
      'Qty - Grid Wise',
      'Qty - Ext vs Internal',
      'Room Wise Schedule',
      'Door_Window_Sched',
      'Ceiling & MEP Sched',
      'Concealed & Junctions',
      'Construction Sequence',
      'Labour & Crew',
      'Material Schedule',
      'Upgrade Suggestions',
      'Quantities',
      'BBS Steel',
      'Clash Report',
      '100% Element Ledger',
    ];
    for (const sheet of requiredSheets) {
      assert.ok(wb.SheetNames.includes(sheet), `${bt}: Excel workbook missing sheet "${sheet}"`);
    }

    const ledgerSheet = wb.Sheets['100% Element Ledger'];
    assert.ok(ledgerSheet && ledgerSheet['!ref'], `${bt}: 100% Element Ledger sheet must not be empty`);
    // Sheet rows include header row + 1 row per BIM element
    const refMatch = /A1:[A-Z]+(\d+)/.exec(ledgerSheet['!ref']!);
    assert.ok(refMatch, 'Expected valid !ref range in 100% Element Ledger');
    assert.equal(
      Number(refMatch![1]) - 1,
      project.elements.length,
      `${bt}: 100% Element Ledger must export every single BIM element (${project.elements.length})`
    );

    // 4. Multi-page PDF dossier includes Floor Plans, Structure, Ceiling, 4-Side Elevations, Stair & full schedules
    const pdfDoc = buildPdfReportDoc(project, quantities, boq, bbs, clashes, plan, 'metric');
    assert.ok(
      pdfDoc.getNumberOfPages() >= 5 + project.spec.floorsCount,
      `${bt}: expected full multi-page PDF engineering dossier (got ${pdfDoc.getNumberOfPages()} pages)`
    );

    // 5. DXF export contains structural grid layer & door/window size text
    const dxf = generateDxfString(project, 0);
    assert.ok(dxf.includes('S-GRID'), `${bt}: DXF must export structural grid axes on S-GRID layer`);
    assert.ok(dxf.includes('A-ANNO') && (dxf.includes('D1 (') || dxf.includes('W1 (') || dxf.includes('RS1 (')), `${bt}: DXF must export door & window size annotations`);
  }
});

test('corridors are clash-free with real mezzanine gallery slabs in Industrial and clean clearances across all building presets', () => {
  const allTypes: BuildingType[] = [
    'Residential House',
    'Modern Villa',
    'Commercial Complex',
    'Apartment Block',
    'Hospital',
    'Industrial Facility',
    'Office Building',
  ];

  for (const bt of allTypes) {
    const spec = getDefaultProjectSpec(bt);
    const project = generateProjectFromSpec(spec);
    const clashes = detectClashes(project.elements);
    assert.equal(clashes.length, 0, `${bt}: expected 0 clashes after corridor corrections (got ${clashes.length})`);
  }

  // Industrial 1F/2F corridors must include mezzanine gallery walkway slabs & guardrails
  const indProj = generateProjectFromSpec(getDefaultProjectSpec('Industrial Facility'));
  const gallerySlabs = indProj.elements.filter(
    (e) => e.category === 'slab' && e.name.includes('Mezzanine Gallery Walkway Slab')
  );
  const galleryRails = indProj.elements.filter(
    (e) => e.category === 'balcony' && e.name.includes('Gallery Safety Guardrail')
  );
  assert.ok(gallerySlabs.length >= 1, 'Industrial Facility must generate 1F/2F Mezzanine Gallery Walkway Slabs');
  assert.ok(galleryRails.length >= 1, 'Industrial Facility must generate Gallery Safety Guardrails along open corridor bays');

  // Narrow Residential / Apartment Block must keep safe upper-floor corridor width (>= 0.95m)
  const narrowAptSpec: ProjectSpec = {
    ...getDefaultProjectSpec('Apartment Block'),
    plotWidthM: 10.5,
    plotLengthM: 12.0,
    floorsCount: 3,
  };
  const narrowApt = generateProjectFromSpec(narrowAptSpec);
  const corrZones = narrowApt.rooms.filter((r) => r.name.includes('Corridor'));
  assert.ok(corrZones.length >= 2, 'Expected 1F/2F corridor RoomZones on 3-floor Apartment Block');
  for (const cz of corrZones) {
    assert.ok(cz.width >= 0.9, `Upper-floor corridor width must stay >= 0.9m (got ${cz.width})`);
  }
  assert.equal(detectClashes(narrowApt.elements).length, 0);
});

test('illuminated building nameplates (name_board) appear in Industrial, Apartment & Hospital models, BOQ (Q-SIGN), DXF & PDF', () => {
  const plateTypes: BuildingType[] = ['Industrial Facility', 'Apartment Block', 'Hospital'];

  for (const bt of plateTypes) {
    const proj = generateProjectFromSpec(getDefaultProjectSpec(bt));
    const boards = proj.elements.filter((e) => e.category === 'name_board');
    assert.ok(boards.length >= 1, `${bt} must generate at least 1 name_board BIM element`);

    const qty = extractQuantities(proj, 'metric');
    const qSign = qty.find((q) => q.id === 'Q-SIGN');
    assert.ok(qSign && qSign.metricQty >= boards.length, `${bt} must include Q-SIGN quantity row >= BIM name_board count`);

    const boq = extractBOQ(proj, qty);
    const boqSign = boq.find((b) => b.itemNo === 'Q-SIGN' || b.description.toLowerCase().includes('nameplate'));
    assert.ok(boqSign && boqSign.amountInr > 0, `${bt} BOQ must price the building nameplate line item`);

    const plan = extractConstructionPlan(proj, qty, extractBBS(proj), boq);
    assert.equal(
      plan.stages.reduce((s, st) => s + st.totalCostInr, 0),
      plan.totalProjectCostInr,
      `${bt}: construction stage totals must match totalProjectCostInr`
    );

    const dxf = generateDxfString(proj, 0);
    assert.ok(dxf.includes('A-SIGN'), `${bt}: DXF must export building nameplate on A-SIGN layer`);

    const clashes = detectClashes(proj.elements);
    assert.equal(clashes.length, 0, `${bt} with nameplates must remain clash-free`);
  }

  // Hospital includes both main Hospital fascia nameplate & Dietary Canteen nameplate
  const hospProj = generateProjectFromSpec(getDefaultProjectSpec('Hospital'));
  const hospBoards = hospProj.elements.filter((e) => e.category === 'name_board');
  assert.ok(hospBoards.length >= 2, `Hospital should include main fascia & canteen nameplates (found ${hospBoards.length})`);
});

test('Industrial multi-building 4D simulation runs non-linear concurrent waves and scales parallel labour across active blocks', () => {
  const indProj = generateProjectFromSpec(getDefaultProjectSpec('Industrial Facility'));
  const qty = extractQuantities(indProj, 'metric');
  const boq = extractBOQ(indProj, qty);
  const plan = extractConstructionPlan(indProj, qty, extractBBS(indProj), boq);

  const states35 = getSimultaneousBuildingStates(indProj, 35);
  assert.ok(states35.length >= 8, `Expected main + campus building states (got ${states35.length})`);

  const activeAt35 = states35.filter((b) => b.localProgress > 0 && b.localProgress < 100);
  assert.ok(activeAt35.length >= 6, `Expected >= 6 buildings concurrently under construction at 35% progress (got ${activeAt35.length})`);

  const distinctStages = new Set(activeAt35.map((b) => b.activeStage));
  assert.ok(distinctStages.size >= 2, 'Concurrent campus buildings should progress non-linearly at staggered active stages');

  // Verify scaled parallel crew vs single-building project
  const resProj = generateProjectFromSpec(getDefaultProjectSpec('Residential House'));
  const resQty = extractQuantities(resProj, 'metric');
  const resPlan = extractConstructionPlan(resProj, resQty, extractBBS(resProj), extractBOQ(resProj, resQty));

  const crewInd = buildActiveSiteCrew(indProj, plan, 3, 35);
  const crewRes = buildActiveSiteCrew(resProj, resPlan, 3, 35);
  assert.ok(crewInd.length > crewRes.length + 15, `Industrial parallel crew (${crewInd.length}) must substantially exceed single-building crew (${crewRes.length})`);
  assert.ok(crewInd.some((w) => w.id.startsWith('CMP-')), 'Industrial crew must deploy workers onto concurrent CMP-* campus footprints');
});

import {
  buildHouseSpecFromElevationAnalysis,
  normalizeElevationAnalysis,
} from './elevationToHouse';

test('EB Service Meter Board and Electric Water Motor are modeled clash-free in 3D, counted in Quantities, priced in BOQ 6. MEP Services, and synced with Stage 6', () => {
  const presets = BUILDING_MODEL_PRESETS.slice(0, 8);
  for (const preset of presets) {
    const spec = buildSpecFromPreset(preset, createDefaultFloorConfigs);
    const proj = generateProjectFromSpec(spec);

    const ebMeters = proj.elements.filter((e) => e.category === 'eb_meter');
    const motors = proj.elements.filter((e) => e.category === 'electric_motor');
    assert.ok(ebMeters.length >= 1, `${preset.name} must generate >= 1 eb_meter element`);
    assert.ok(motors.length >= 1, `${preset.name} must generate >= 1 electric_motor element`);

    const clashes = detectClashes(proj.elements);
    assert.equal(clashes.length, 0, `${preset.name} must have 0 structural/MEP clashes with EB meter & motor`);

    const qty = extractQuantities(proj, 'metric');
    const qEb = qty.find((q) => q.id === 'Q-EB-MTR');
    const qMot = qty.find((q) => q.id === 'Q-MOT-PMP');
    assert.ok(qEb && qEb.metricQty >= ebMeters.length, `${preset.name} missing Q-EB-MTR quantity`);
    assert.ok(qMot && qMot.metricQty >= motors.length, `${preset.name} missing Q-MOT-PMP quantity`);

    const boq = extractBOQ(proj, qty);
    const boqEb = boq.find((b) => b.itemNo === 'Q-EB-MTR');
    const boqMot = boq.find((b) => b.itemNo === 'Q-MOT-PMP');
    assert.ok(boqEb && boqEb.section === '6. MEP Services' && boqEb.amountInr > 0, `${preset.name} missing priced EB meter BOQ row`);
    assert.ok(boqMot && boqMot.section === '6. MEP Services' && boqMot.amountInr > 0, `${preset.name} missing priced electric motor BOQ row`);

    const bbs = extractBBS(proj);
    const plan = extractConstructionPlan(proj, qty, bbs, boq);
    assert.equal(
      plan.stages.reduce((s, st) => s + st.totalCostInr, 0),
      plan.totalProjectCostInr,
      `${preset.name} stage cost total must equal BOQ totalCostInr`
    );
  }

  // Also verify customFloorPlans path (solveCustomBuildingProgram) includes EB meter & motor with 0 clashes
  const baseSpec = getDefaultProjectSpec('Residential House');
  const customProg = createCustomProgramPreset('house_corridors', baseSpec.plotWidthM, baseSpec.plotLengthM);
  const customSpec = buildSpecFromCustomProgram(baseSpec, customProg);
  const customProj = generateProjectFromSpec(customSpec);
  assert.ok(customProj.elements.some((e) => e.category === 'eb_meter'), 'Custom floor plan must include EB Meter Board');
  assert.ok(customProj.elements.some((e) => e.category === 'electric_motor'), 'Custom floor plan must include Electric Motor');
  assert.equal(detectClashes(customProj.elements).length, 0, 'Custom floor plan with EB meter & motor must have 0 clashes');
});

test('separate walkthrough builders generate dedicated curated tours for rooms, plumbing, electrical, and mechanical', () => {
  const proj = generateProjectFromSpec(getDefaultProjectSpec('Residential House'));

  const roomsWps = buildRoomWaypoints(proj, 'rooms');
  const plumbWps = buildRoomWaypoints(proj, 'plumbing');
  const elecWps = buildRoomWaypoints(proj, 'electrical');
  const mechWps = buildRoomWaypoints(proj, 'mechanical');

  assert.ok(roomsWps.length >= 4, 'Rooms walkthrough should have >= 4 waypoints');
  assert.ok(plumbWps.length >= 3, 'Plumbing walkthrough should have >= 3 waypoints');
  assert.ok(elecWps.length >= 3, 'Electrical walkthrough should have >= 3 waypoints');
  assert.ok(mechWps.length >= 3, 'Mechanical walkthrough should have >= 3 waypoints');

  assert.ok(
    plumbWps.some((w) => /plumbing|motor|pipe|pump|water|sump|tank|bath/i.test(w.label)),
    'Plumbing walkthrough should target plumbing pipes, tanks, bath, or water motor'
  );
  assert.ok(
    elecWps.some((w) => /eb|meter|distribution|conduit|switch|solar|electrical/i.test(w.label)),
    'Electrical walkthrough should target EB meter, DB board, conduits, or solar'
  );
  assert.ok(
    mechWps.some((w) => /hvac|ac|ventilation|exhaust|duct|stair|mechanical/i.test(w.label)),
    'Mechanical walkthrough should target HVAC, exhaust, ducting, or circulation mechanics'
  );

  for (const wp of [...plumbWps, ...elecWps, ...mechWps]) {
    assert.ok(Number.isFinite(wp.x) && Number.isFinite(wp.z), `Waypoint ${wp.label} must have finite coordinates`);
  }
});

test('elevation-to-house normalizer and builder construct a complete clash-free 3D house with rooms, sand, EB meter, motor, and BOQ', () => {
  const raw = normalizeElevationAnalysis({
    architecturalTitle: 'Calicut Courtyard Elevation Home',
    buildingType: 'Residential House',
    floorsCount: 2,
    estimatedPlotWidthFt: 34,
    estimatedPlotLengthFt: 48,
    bedrooms: 3,
    bathrooms: 3,
    roofStyle: 'Sloped Tile',
    interiorTier: 'Premium',
    exteriorTier: 'Premium',
    exteriorPaintHex: '#f6efe4',
    accentPaintHex: '#6b4226',
    roofPaintHex: '#9c3d28',
    summaryNotes: 'Sloped terracotta tile pitch with pillared verandah and balcony parapet.',
    detectedFeatures: ['Clay Pitched Roof', 'Pillared Sit-out', 'Upper Balcony', 'External Utility'],
  });

  assert.equal(raw.floorsCount, 2);
  assert.equal(raw.roofStyle, 'Sloped Tile');
  assert.equal(raw.detectedFeatures.length, 4);

  const spec = buildHouseSpecFromElevationAnalysis(raw);
  const project = generateProjectFromSpec(spec);

  assert.ok(project.elements.length > 100, 'Reconstructed elevation house should contain full structural, arch & MEP elements');
  assert.ok(project.rooms.length >= 6, 'Reconstructed elevation house must include multi-floor 2D/3D room layout');
  assert.ok(project.elements.some((e) => e.category === 'eb_meter'), 'Reconstructed house must include EB Service Meter Board');
  assert.ok(project.elements.some((e) => e.category === 'electric_motor'), 'Reconstructed house must include Electric Water Motor');
  assert.ok(project.elements.some((e) => e.category === 'roof'), 'Reconstructed house must include roof assembly');
  assert.ok(project.elements.some((e) => e.category === 'ceiling_pop'), 'Reconstructed house must include false ceiling assembly');
  assert.equal(detectClashes(project.elements).length, 0, 'Reconstructed elevation house must be 100% clash-free');

  const qty = extractQuantities(project, 'metric');
  const boq = extractBOQ(project, qty);
  const sandRow = qty.find((q) => q.id === 'Q-SAND');
  assert.ok(sandRow && sandRow.metricQty > 0, 'Reconstructed house must quantify river/M-sand tonnage');
  assert.ok(boq.some((b) => b.itemNo === 'Q-EB-MTR') && boq.some((b) => b.itemNo === 'Q-MOT-PMP'));
});
