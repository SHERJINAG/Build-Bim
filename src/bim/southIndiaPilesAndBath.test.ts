import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_BUILDING_PRESETS,
  SOUTH_INDIA_INNOVATION_PRESETS,
  buildSpecFromPreset,
} from './presets';
import { createDefaultFloorConfigs, generateProjectFromSpec, getDefaultProjectSpec } from './generator';
import { extractBBS, extractBOQ, extractQuantities } from './quantities';
import { computeSandAndMaterialEstimate } from './constructionPlan';
import { detectClashes } from './clashDetection';
import { runIfcComplianceCheck } from './ifcComplianceChecker';
import { isResidentialBuilding, parseShowcaseFeature } from './showcaseHouseEngine';

test('Soft Soil deep bored cast-in-situ RCC pile caps & piles generate beneath all perimeter columns', () => {
  const spec = getDefaultProjectSpec('Residential House');
  spec.soilCondition = 'Soft Soil';
  spec.foundationType = 'Isolated Footing';

  const project = generateProjectFromSpec(spec);
  const footings = project.elements.filter((e) => e.category === 'footing');
  const pileCaps = footings.filter((e) => e.bimId.startsWith('FND-PCAP'));
  const boredPiles = footings.filter(
    (e) => e.bimId.startsWith('FND-PIL') && e.shapeProfile === 'cylindrical'
  );
  const spiralRebar = project.elements.filter(
    (e) => e.category === 'rebar_cage' && e.bimId.startsWith('RBR-PIL') && e.shapeProfile === 'cylindrical'
  );

  assert.ok(pileCaps.length >= 8, `Expected >= 8 pile caps under perimeter/grid columns, got ${pileCaps.length}`);
  assert.ok(boredPiles.length >= pileCaps.length * 2, 'Each perimeter pile cap must sit on >= 2 deep bored piles');
  assert.equal(spiralRebar.length, boredPiles.length, 'Each bored pile must have a helical circular rebar cage');
  for (const pile of boredPiles) {
    assert.ok(pile.dimensions[1] >= 4.5, `Deep bored pile depth should be >= 4.5m, got ${pile.dimensions[1]}`);
    assert.ok(pile.position[1] < -4.0, 'Pile toe must extend deep underground');
  }

  const qty = extractQuantities(project, 'metric');
  const pilQty = qty.find((q) => q.id === 'Q-PIL');
  assert.ok(pilQty && pilQty.metricQty > 1, 'Q-PIL cylindrical bored pile volume must be extracted');

  const bbs = extractBBS(project);
  assert.ok(bbs.some((r) => r.barMark === 'P-01'), 'BBS must include P-01 pile vertical bars');
  assert.ok(bbs.some((r) => r.barMark === 'P-02'), 'BBS must include P-02 pile spiral links');

  const boq = extractBOQ(project, qty);
  assert.ok(boq.some((b) => /deep bored/i.test(b.description)), 'BOQ must price deep bored RCC piles');

  const clashes = detectClashes(project.elements);
  assert.equal(clashes.length, 0, `Soft Soil pile house had clashes: ${clashes.map((c) => `${c.elementAName} <-> ${c.elementBName}`).join('; ')}`);

  const report = runIfcComplianceCheck(project, clashes);
  const str07 = report.checks.find((c) => c.id === 'STR-07');
  assert.ok(str07 && str07.severity === 'PASS', `STR-07 must PASS on Soft Soil`);
});

test('all 5 South India Low-Cost (v5) houses generate rounded/regional forms, zero clashes, and soft-soil pile support', () => {
  assert.equal(SOUTH_INDIA_INNOVATION_PRESETS.length, 5);
  let roundedModelCount = 0;

  for (const preset of SOUTH_INDIA_INNOVATION_PRESETS) {
    assert.equal(preset.category, 'South India Low-Cost (v5)');
    const spec = buildSpecFromPreset(preset, createDefaultFloorConfigs);
    const project = generateProjectFromSpec(spec);

    if (preset.footprintStyle === 'atrium_rotunda') {
      assert.ok(
        project.elements.some((e) => e.shapeProfile === 'curved_arc'),
        `${preset.id} rounded rotunda house must generate curved_arc 3D geometry`
      );
      roundedModelCount++;
    }

    if (preset.soilCondition === 'Soft Soil' || preset.foundationType === 'Pile Foundation') {
      assert.ok(
        project.elements.some((e) => e.bimId.startsWith('FND-PIL') && e.shapeProfile === 'cylindrical'),
        `${preset.id} soft-soil house must generate deep bored perimeter piles`
      );
    }

    const clashes = detectClashes(project.elements);
    assert.equal(clashes.length, 0, `${preset.id} clashes: ${clashes.map((c) => `${c.elementAName} <-> ${c.elementBName}`).join('; ')}`);

    const report = runIfcComplianceCheck(project, clashes);
    for (const code of ['CLR-01', 'CLR-02', 'CLR-03', 'CLR-04', 'CLR-05']) {
      const check = report.checks.find((c) => c.id === code);
      assert.ok(check && check.severity === 'PASS', `${preset.id} failed ${code}: ${check?.description}`);
    }
  }

  assert.ok(roundedModelCount >= 3, 'At least 3 of the 5 South India models must feature rounded rotunda geometry');
});

test('ALL 61 presets have zero kids play area, and all residential houses have rear attached bath + outdoor bay + full MEP with 0 clashes', () => {
  for (const preset of ALL_BUILDING_PRESETS) {
    const spec = buildSpecFromPreset(preset, createDefaultFloorConfigs);
    const project = generateProjectFromSpec(spec);

    // Zero kids play area anywhere
    const playEls = project.elements.filter((e) => {
      const n = e.notes ?? '';
      return n.includes('play_area_pad') || n.includes('play_swing_slide') || n.includes('play_bench');
    });
    assert.equal(playEls.length, 0, `${preset.id} must have ZERO kids play area elements`);

    if (isResidentialBuilding(spec)) {
      assert.ok(
        project.elements.some((e) => e.notes?.includes('ext_rear_bath_plinth')),
        `${preset.id} residential house must include rear external attached bathroom plinth`
      );
      assert.ok(
        project.elements.some((e) => parseShowcaseFeature(e) === 'ext_utility_bay'),
        `${preset.id} residential house must include rear simple outdoor utility bay`
      );
      const bathMep = project.elements.filter((e) => e.notes?.includes('ext_rear_bath'));
      for (const req of ['toilet', 'shower', 'sink', 'pipe_supply', 'pipe_drain', 'conduit', 'switch_socket', 'tube_light', 'exhaust']) {
        assert.ok(bathMep.some((e) => e.category === req), `${preset.id} rear bath missing MEP ${req}`);
      }

      const clashes = detectClashes(project.elements);
      assert.equal(clashes.length, 0, `${preset.id} hard clashes: ${clashes.map((c) => `${c.elementAName} <-> ${c.elementBName}`).join('; ')}`);
    }
  }
});

test('computeSandAndMaterialEstimate calculates M-Sand, P-Sand, cu.ft/units, cement, jelly, and Plot Area in Cents', () => {
  const preset = SOUTH_INDIA_INNOVATION_PRESETS[0]; // 42 x 62 ft = 2604 sq.ft -> ~5.98 Cents
  const spec = buildSpecFromPreset(preset, createDefaultFloorConfigs);
  const project = generateProjectFromSpec(spec);
  const qty = extractQuantities(project, 'metric');
  const bbs = extractBBS(project);

  const est = computeSandAndMaterialEstimate(project, qty, bbs);
  assert.ok(est.plotAreaSqft >= 2595 && est.plotAreaSqft <= 2610, `Expected ~2604 sqft, got ${est.plotAreaSqft}`);
  assert.ok(est.plotAreaCents >= 5.95 && est.plotAreaCents <= 6.02, `Expected ~5.98 Cents, got ${est.plotAreaCents}`);
  assert.ok(est.mSandCuft > 400, 'M-Sand cu.ft should be realistic');
  assert.ok(est.pSandCuft > 80, 'P-Sand cu.ft should be realistic');
  assert.equal(est.totalSandCuft, est.mSandCuft + est.pSandCuft);
  assert.ok(est.totalSandUnits > 4, 'Total Sand Units (100 cu.ft) should be > 4');
  assert.ok(est.cementBags > 200, 'Cement bags should be > 200');
  assert.ok(est.coarseAggCuft > 400, 'Coarse aggregate cu.ft should be realistic');
});
