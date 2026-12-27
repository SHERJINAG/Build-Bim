import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_BUILDING_PRESETS,
  SHOWCASE_NEW_HOUSE_PRESETS,
  buildSpecFromPreset,
} from './presets';
import { createDefaultFloorConfigs, generateProjectFromSpec } from './generator';
import {
  buildIfcCompliancePdfDoc,
  runIfcComplianceCheck,
} from './ifcComplianceChecker';
import { parseShowcaseFeature } from './showcaseHouseEngine';

test('all 46 presets have zero door, elevation, sit-out, gate, and car parking clearance violations', () => {
  for (const preset of ALL_BUILDING_PRESETS) {
    const spec = buildSpecFromPreset(preset, createDefaultFloorConfigs);
    const project = generateProjectFromSpec(spec);
    const report = runIfcComplianceCheck(project, []);

    for (const checkId of ['CLR-01', 'CLR-02', 'CLR-03', 'CLR-04']) {
      const result = report.checks.find((c) => c.id === checkId);
      assert.ok(result, `${preset.id} missing compliance check ${checkId}`);
      assert.equal(
        result!.severity,
        'PASS',
        `${preset.id} failed ${checkId}: ${result!.measured} (${result!.elementNames.join(', ')})`
      );
    }
  }
});

test('showcase houses recess main entry door inside the front facade wall away from sit-out', () => {
  for (const preset of SHOWCASE_NEW_HOUSE_PRESETS) {
    const spec = buildSpecFromPreset(preset, createDefaultFloorConfigs);
    const project = generateProjectFromSpec(spec);
    const frontWalls = project.elements.filter(
      (e) =>
        e.floorLevel === 0 &&
        e.category === 'wall' &&
        e.name.startsWith('Front ') &&
        e.name.includes('F0')
    );
    const mainDoor = project.elements.find(
      (e) => e.floorLevel === 0 && e.category === 'door' && e.name.includes('Main Teakwood Door')
    );
    assert.ok(mainDoor, `${preset.id} must have Main Teakwood Door`);
    if (frontWalls.length > 0) {
      const facadeZ = Math.max(...frontWalls.map((w) => w.position[2]));
      const recess = facadeZ - mainDoor!.position[2];
      assert.ok(
        recess >= 0.5,
        `${preset.id} main door should be recessed ≥ 0.50m inside front facade (got ${recess.toFixed(2)}m)`
      );
    }
    const sitSlab = project.elements.find((e) => parseShowcaseFeature(e) === 'sit_out_slab');
    if (sitSlab) {
      assert.ok(
        sitSlab.position[2] - sitSlab.dimensions[2] / 2 >= mainDoor!.position[2] + 0.5,
        `${preset.id} sit-out slab must sit clearly in front of recessed main door`
      );
    }
  }
});

test('IFC compliance checker catches injected structural and clearance violations and exports valid PDF', () => {
  const preset = SHOWCASE_NEW_HOUSE_PRESETS[0];
  const project = generateProjectFromSpec(buildSpecFromPreset(preset, createDefaultFloorConfigs));

  // Inject deliberate violations
  const mutElements = project.elements.map((e) => ({ ...e }));
  const col = mutElements.find((e) => e.category === 'column' && !e.name.toLowerCase().includes('portico'));
  assert.ok(col);
  col!.dimensions = [0.15, 3.2, 0.15]; // violates IS 456 min column width

  const slab = mutElements.find((e) => e.category === 'slab');
  assert.ok(slab);
  slab!.dimensions = [slab!.dimensions[0], 0.08, slab!.dimensions[2]]; // violates IS 456 min slab thickness

  const mainDoor = mutElements.find((e) => e.floorLevel === 0 && e.category === 'door');
  assert.ok(mainDoor);
  mutElements.push({
    bimId: 'EXT-LVR-BAD',
    name: 'Test Blocking Louver',
    discipline: 'Exterior',
    category: 'facade_louver',
    floorLevel: 0,
    constructionStage: 8,
    position: [mainDoor!.position[0], mainDoor!.position[1], mainDoor!.position[2]],
    dimensions: [1.0, 2.1, 0.2],
    rotationY: 0,
    material: 'Test Louver',
    color: '#92400E',
  });

  const badReport = runIfcComplianceCheck({ ...project, elements: mutElements }, []);
  assert.equal(badReport.summary.status, 'NON-COMPLIANT');
  assert.ok(badReport.summary.violationCount >= 3, 'Expected at least 3 flagged violations');
  assert.equal(badReport.checks.find((c) => c.id === 'STR-01')?.severity, 'VIOLATION');
  assert.equal(badReport.checks.find((c) => c.id === 'STR-05')?.severity, 'VIOLATION');
  assert.equal(badReport.checks.find((c) => c.id === 'CLR-02')?.severity, 'VIOLATION');

  // Verify PDF output binary header and page count
  const doc = buildIfcCompliancePdfDoc(badReport, 'metric');
  assert.ok(doc.getNumberOfPages() >= 1);
  const pdfOut = doc.output('arraybuffer');
  const header = new TextDecoder().decode(new Uint8Array(pdfOut).slice(0, 5));
  assert.equal(header, '%PDF-');
});
