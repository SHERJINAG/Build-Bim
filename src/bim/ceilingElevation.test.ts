import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CEILING_VERSION_STYLES,
  ELEVATION_VERSION_STYLES,
  parseCeilingStyleFromElement,
  parseElevationStyleFromElement,
  tagCeilingNotes,
  tagElevationNotes,
} from './ceilingElevationEngine';
import {
  ALL_BUILDING_PRESETS,
  BUILDING_MODEL_PRESETS,
  REAL_NEW_HOUSE_PRESETS,
  buildSpecFromPreset,
} from './presets';
import {
  createDefaultFloorConfigs,
  generateProjectFromSpec,
  getDefaultProjectSpec,
} from './generator';
import type { BimElement } from './types';

function makeDummyEl(overrides: Partial<BimElement>): BimElement {
  return {
    bimId: 'TEST-1',
    name: 'Test',
    discipline: 'Interior',
    category: 'ceiling_pop',
    floorLevel: 0,
    constructionStage: 7,
    position: [0, 2.8, 0],
    dimensions: [3, 0.14, 3],
    rotationY: 0,
    material: 'Test Material',
    color: '#F8FAFC',
    ...overrides,
  };
}

test('round-trips all 6 v2 ceiling and elevation style note tags', () => {
  for (const c of CEILING_VERSION_STYLES) {
    const notes = tagCeilingNotes('base_note', c.id);
    const parsed = parseCeilingStyleFromElement(makeDummyEl({ notes }));
    assert.equal(parsed, c.id, `Expected ceiling style ${c.id} to round-trip`);
  }
  for (const e of ELEVATION_VERSION_STYLES) {
    const notes = tagElevationNotes('base_note', e.id);
    const parsed = parseElevationStyleFromElement(
      makeDummyEl({ category: 'facade_louver', notes })
    );
    assert.equal(parsed, e.id, `Expected elevation style ${e.id} to round-trip`);
  }
});

test('keeps BUILDING_MODEL_PRESETS at 30 and adds 6 Real New Houses (plus v3 showcase houses)', () => {
  assert.equal(BUILDING_MODEL_PRESETS.length, 30);
  assert.equal(REAL_NEW_HOUSE_PRESETS.length, 6);
  assert.ok(ALL_BUILDING_PRESETS.length >= 36);
  const ids = new Set(ALL_BUILDING_PRESETS.map((p) => p.id));
  assert.equal(ids.size, ALL_BUILDING_PRESETS.length, 'All preset IDs must be unique');
});

test('all 30 existing presets receive v2 ceiling & elevation tags with zero door obstructions', () => {
  const usedCeilings = new Set<string>();
  const usedElevations = new Set<string>();

  for (const preset of BUILDING_MODEL_PRESETS) {
    const spec = buildSpecFromPreset(preset, createDefaultFloorConfigs);
    const proj = generateProjectFromSpec(spec);

    const ceilings = proj.elements.filter((e) => e.category === 'ceiling_pop');
    for (const c of ceilings) {
      assert.ok(c.notes?.includes('ceiling_v2:'), `${preset.id} ceiling missing v2 tag`);
      usedCeilings.add(parseCeilingStyleFromElement(c));
    }

    const louvers = proj.elements.filter((e) => e.category === 'facade_louver');
    const cornices = proj.elements.filter(
      (e) => e.category === 'canopy' && e.notes?.includes('elev_v2:')
    );
    if (spec.includeExterior) {
      assert.ok(
        louvers.length + cornices.length >= 1,
        `${preset.id} should include v2 elevation elements`
      );
      for (const l of louvers) {
        assert.ok(l.notes?.includes('elev_v2:'), `${preset.id} louver missing v2 tag`);
        usedElevations.add(parseElevationStyleFromElement(l));
      }
      for (const cn of cornices) {
        usedElevations.add(parseElevationStyleFromElement(cn));
      }
    }

    // Strict door-clearance guarantee across every preset
    const doors = proj.elements.filter(
      (e) =>
        e.category === 'door' &&
        (e.name.includes('Main Teakwood Door') || e.name.includes('Balcony French Door'))
    );
    for (const d of doors) {
      for (const l of louvers) {
        if (l.floorLevel !== d.floorLevel) continue;
        const ox =
          Math.min(d.position[0] + d.dimensions[0] / 2 + 0.15, l.position[0] + l.dimensions[0] / 2) -
          Math.max(d.position[0] - d.dimensions[0] / 2 - 0.15, l.position[0] - l.dimensions[0] / 2);
        const oz =
          Math.min(d.position[2] + d.dimensions[2] / 2 + 0.45, l.position[2] + l.dimensions[2] / 2) -
          Math.max(d.position[2] - d.dimensions[2] / 2 - 0.45, l.position[2] - l.dimensions[2] / 2);
        assert.ok(!(ox > 0.02 && oz > 0.02), `${preset.id}: ${l.name} obstructs ${d.name}`);
      }
    }
  }

  assert.equal(usedCeilings.size, 6, 'All 6 v2 ceiling styles should appear across the 30 presets');
  assert.equal(usedElevations.size, 6, 'All 6 v2 elevation styles should appear across the 30 presets');
});

test('all 6 Real New Houses generate distinct valid 3D BIM models with v2 ceilings & elevations', () => {
  const cSet = new Set<string>();
  const eSet = new Set<string>();

  for (const preset of REAL_NEW_HOUSE_PRESETS) {
    const spec = buildSpecFromPreset(preset, createDefaultFloorConfigs);
    const proj = generateProjectFromSpec(spec);
    assert.ok(proj.elements.length > 100, `${preset.id} should generate rich BIM geometry`);

    const ceilings = proj.elements.filter((e) => e.category === 'ceiling_pop');
    const louvers = proj.elements.filter((e) => e.category === 'facade_louver');
    const cornices = proj.elements.filter(
      (e) => e.category === 'canopy' && e.notes?.includes('elev_v2:')
    );

    assert.ok(ceilings.length >= 2, `${preset.id} should have v2 false ceilings`);
    assert.ok(louvers.length >= 1, `${preset.id} should have v2 facade elevation screen`);
    assert.ok(cornices.length >= 1, `${preset.id} should have v2 elevation cornice band`);

    cSet.add(parseCeilingStyleFromElement(ceilings[0]));
    eSet.add(parseElevationStyleFromElement(louvers[0]));
  }

  assert.equal(cSet.size, 6, 'Each Real New House showcases a distinct v2 ceiling style');
  assert.equal(eSet.size, 6, 'Each Real New House showcases a distinct v2 elevation style');
});

test('manual ceilingStyle and elevationStyle overrides propagate properly', () => {
  const base = getDefaultProjectSpec('Modern Villa');
  const proj = generateProjectFromSpec({
    ...base,
    ceilingStyle: 'curved_wave',
    elevationStyle: 'tropical_breezeblock',
  });
  const ceil = proj.elements.find((e) => e.category === 'ceiling_pop');
  const lvr = proj.elements.find((e) => e.category === 'facade_louver');
  assert.ok(ceil, 'Expected ceiling_pop element');
  assert.ok(lvr, 'Expected facade_louver element');
  assert.equal(parseCeilingStyleFromElement(ceil), 'curved_wave');
  assert.equal(parseElevationStyleFromElement(lvr), 'tropical_breezeblock');
});
