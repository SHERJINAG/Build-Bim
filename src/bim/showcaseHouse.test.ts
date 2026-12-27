import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  ALL_BUILDING_PRESETS,
  BUILDING_MODEL_PRESETS,
  ELEVATION_NEW_HOUSE_PRESETS,
  REAL_NEW_HOUSE_PRESETS,
  SHOWCASE_NEW_HOUSE_PRESETS,
  SOUTH_INDIA_INNOVATION_PRESETS,
  TRENDING_NEW_HOUSE_PRESETS,
  buildSpecFromPreset,
} from './presets';
import { createDefaultFloorConfigs, generateProjectFromSpec } from './generator';
import {
  parseShowcaseFeature,
  parseUnderStairIdea,
  UNDER_STAIR_IDEAS,
} from './showcaseHouseEngine';
import { extractBOQ, extractQuantities } from './quantities';
import { buildRoomWaypoints } from './walkthrough';
import { generateColladaDae, generateObjAndMtl } from './sketchupExporter';
import { detectClashes } from './clashDetection';

test('preset library preserves 30 base + 6 v2 + 10 showcase v3 + 10 trending v4 + 5 south india v5 + 2 elevation v6 = 63 unique presets', () => {
  assert.equal(BUILDING_MODEL_PRESETS.length, 30);
  assert.equal(REAL_NEW_HOUSE_PRESETS.length, 6);
  assert.equal(SHOWCASE_NEW_HOUSE_PRESETS.length, 10);
  assert.equal(TRENDING_NEW_HOUSE_PRESETS.length, 10);
  assert.equal(SOUTH_INDIA_INNOVATION_PRESETS.length, 5);
  assert.equal(ELEVATION_NEW_HOUSE_PRESETS.length, 2);
  assert.equal(ALL_BUILDING_PRESETS.length, 63);

  const ids = new Set(ALL_BUILDING_PRESETS.map((p) => p.id));
  assert.equal(ids.size, 63, 'All preset IDs must be unique');
});

test('all 10 new Showcase Houses use 10 distinct under-staircase ideas and include every requested residential feature', () => {
  const seenIdeas = new Set<string>();
  const validIdeas = new Set(UNDER_STAIR_IDEAS.map((i) => i.id));

  for (const preset of SHOWCASE_NEW_HOUSE_PRESETS) {
    assert.equal(preset.category, 'Showcase Houses (v3)');
    assert.ok(preset.underStairIdea && validIdeas.has(preset.underStairIdea));
    seenIdeas.add(preset.underStairIdea!);

    const spec = buildSpecFromPreset(preset, createDefaultFloorConfigs);
    const project = generateProjectFromSpec(spec);
    const els = project.elements;

    // 1. Living showcase unit
    assert.ok(
      els.some((e) => e.category === 'tv_showcase'),
      `${preset.id} must include living room tv_showcase unit`
    );

    // 2. Innovative under-staircase fit-out
    const underStairEl = els.find((e) => parseShowcaseFeature(e) === 'under_stair');
    assert.ok(underStairEl, `${preset.id} must include under_stair feature`);
    assert.equal(
      parseUnderStairIdea(underStairEl),
      preset.underStairIdea,
      `${preset.id} under-stair idea must match preset definition`
    );

    // 3. Sit-out RCC slab + surrounding grill + lounge bench
    assert.ok(
      els.some((e) => parseShowcaseFeature(e) === 'sit_out_slab'),
      `${preset.id} must include sit_out_slab`
    );
    assert.ok(
      els.some((e) => parseShowcaseFeature(e) === 'sit_out_grill'),
      `${preset.id} must include sit_out_grill`
    );
    assert.ok(
      els.some((e) => parseShowcaseFeature(e) === 'sit_out_bench'),
      `${preset.id} must include sit_out_bench`
    );

    // 4. Roof & toilet waterproofing + toilet dado wall tiles
    assert.ok(
      els.some((e) => parseShowcaseFeature(e) === 'roof_waterproofing'),
      `${preset.id} must include roof_waterproofing`
    );
    assert.ok(
      els.some((e) => parseShowcaseFeature(e) === 'toilet_waterproofing'),
      `${preset.id} must include toilet_waterproofing`
    );
    assert.ok(
      els.some((e) => parseShowcaseFeature(e) === 'toilet_wall_tile'),
      `${preset.id} must include toilet_wall_tile`
    );

    // 5. Wardrobe in every bedroom
    const bedroomCount = project.rooms.filter((r) => /bed/i.test(r.name)).length;
    const wardrobeCount = els.filter((e) => e.category === 'wardrobe').length;
    assert.ok(
      wardrobeCount >= Math.max(1, bedroomCount),
      `${preset.id} must have wardrobes (${wardrobeCount}) >= bedrooms (${bedroomCount})`
    );

    // 6. Switchboards & wall photo placeholder points
    assert.ok(
      els.some((e) => e.category === 'switch_socket'),
      `${preset.id} must include switchboards`
    );
    assert.ok(
      els.some((e) => parseShowcaseFeature(e) === 'wall_photo'),
      `${preset.id} must include wall_photo placeholder frames`
    );

    // 7. Zero kids play area + External Rear Attached Bathroom & Outdoor Utility Bay with Full MEP
    assert.ok(
      !els.some((e) => e.notes?.includes('play_area_pad') || e.notes?.includes('play_swing_slide')),
      `${preset.id} must NOT include any kids play area`
    );
    const extBathPlinth = els.find((e) => e.notes?.includes('ext_rear_bath_plinth'));
    const extUtilityBay = els.find((e) => parseShowcaseFeature(e) === 'ext_utility_bay');
    assert.ok(extBathPlinth, `${preset.id} must include external rear bathroom plinth`);
    assert.ok(extUtilityBay, `${preset.id} must include adjoining outdoor utility bay`);
    assert.ok(
      project.rooms.some((r) => r.id === 'RM-EXT-BATH'),
      `${preset.id} must register RM-EXT-BATH RoomZone for floor tiling`
    );
    const halfW = spec.plotWidthM / 2;
    const halfL = spec.plotLengthM / 2;
    assert.ok(
      extBathPlinth.position[0] - extBathPlinth.dimensions[0] / 2 >= -halfW + 0.05 &&
        extBathPlinth.position[0] + extBathPlinth.dimensions[0] / 2 <= halfW - 0.05 &&
        extBathPlinth.position[2] - extBathPlinth.dimensions[2] / 2 >= -halfL + 0.05 &&
        extBathPlinth.position[2] + extBathPlinth.dimensions[2] / 2 <= halfL - 0.05,
      `${preset.id} external rear bath must sit inside rear compound wall`
    );
    const extBathEls = els.filter((e) => e.notes?.includes('ext_rear_bath'));
    for (const reqCat of [
      'toilet',
      'shower',
      'sink',
      'tap',
      'pipe_supply',
      'pipe_drain',
      'conduit',
      'switch_socket',
      'tube_light',
      'exhaust',
    ] as const) {
      assert.ok(
        extBathEls.some((e) => e.category === reqCat),
        `${preset.id} external rear bath missing MEP category: ${reqCat}`
      );
    }

    // 8. BOQ contains all showcase & external bay item codes (and no kids play codes)
    const qty = extractQuantities(project, 'metric');
    const boq = extractBOQ(project, qty);
    assert.ok(!qty.some((q) => q.id === 'Q-PLY-PAD' || q.id === 'Q-PLY-EQP'));
    const requiredCodes = [
      'Q-UST',
      'Q-SIT-SLB',
      'Q-SIT-GRL',
      'Q-WP-RF',
      'Q-WP-TL',
      'Q-WRD',
      'Q-PHO',
      'Q-EXT-BAY',
    ];
    for (const code of requiredCodes) {
      const qItem = qty.find((q) => q.id === code);
      assert.ok(qItem, `${preset.id} quantities must include ${code}`);
      assert.ok(qItem.metricQty > 0, `${preset.id} ${code} metricQty must be > 0`);
      const boqLine = boq.find((b) => b.description === qItem.description);
      assert.ok(boqLine, `${preset.id} BOQ must include line for ${code} (${qItem.description})`);
      assert.ok(boqLine.amountInr > 0, `${preset.id} BOQ ${code} amountInr must be > 0`);
    }

    // 9. Walkthrough includes new showcase & external bath viewpoints (and zero WP-PLAYAREA)
    const wps = buildRoomWaypoints(project);
    const wpIds = new Set(wps.map((w) => w.id));
    assert.ok(wpIds.has('WP-SITOUT'), `${preset.id} walkthrough must include WP-SITOUT`);
    assert.ok(wpIds.has('WP-UNDERSTAIR'), `${preset.id} walkthrough must include WP-UNDERSTAIR`);
    assert.ok(wpIds.has('WP-EXT-BATH'), `${preset.id} walkthrough must include WP-EXT-BATH`);
    assert.ok(!wpIds.has('WP-PLAYAREA'), `${preset.id} walkthrough must not include WP-PLAYAREA`);
    assert.ok(wpIds.has('WP-ROOF'), `${preset.id} walkthrough must include WP-ROOF`);
  }

  assert.equal(seenIdeas.size, 10, 'All 10 Showcase Houses must showcase 10 distinct under-stair ideas');
});

test('SketchUp COLLADA (.dae) and Wavefront (.obj + .mtl) exporters produce valid output and skip excludeFromExport objects', () => {
  const root = new THREE.Group();
  root.name = 'TestHouse';

  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(4, 3, 0.23),
    new THREE.MeshStandardMaterial({ color: '#F5EFE6' })
  );
  wall.name = 'FrontWall';
  root.add(wall);

  const excludedOverlay = new THREE.Mesh(
    new THREE.BoxGeometry(4.02, 3.02, 0.25),
    new THREE.MeshBasicMaterial({ color: '#000000' })
  );
  excludedOverlay.name = 'EdgeHelperOverlay';
  excludedOverlay.userData = { excludeFromExport: true };
  root.add(excludedOverlay);

  const edgeLines = new THREE.LineSegments(
    new THREE.EdgesGeometry(wall.geometry),
    new THREE.LineBasicMaterial({ color: '#1e293b' })
  );
  edgeLines.name = 'SketchUpEdges';
  edgeLines.userData = { excludeFromExport: true };
  root.add(edgeLines);

  root.updateMatrixWorld(true);

  const dae = generateColladaDae(root, 'Saffron Showcase House');
  assert.ok(dae.startsWith('<?xml version="1.0"'));
  assert.ok(dae.includes('<COLLADA'));
  assert.ok(dae.includes('name="meter"'));
  assert.ok(dae.includes('<library_materials>'));
  assert.ok(dae.includes('<library_geometries>'));
  assert.ok(dae.includes('FrontWall'));
  assert.ok(!dae.includes('EdgeHelperOverlay'), 'Must skip excludeFromExport meshes');
  assert.ok(!dae.includes('SketchUpEdges'), 'Must skip LineSegments overlays');

  const { obj, mtl } = generateObjAndMtl(root, 'Saffron Showcase House');
  assert.ok(obj.includes('mtllib'));
  assert.ok(obj.includes('usemtl'));
  assert.ok(obj.includes('FrontWall'));
  assert.ok(!obj.includes('EdgeHelperOverlay'));
  assert.ok(mtl.includes('newmtl'));
  assert.ok(mtl.includes('Kd '));
});

test('both new Elevation Model Houses generate 100% clash-free BIM with rich external lighting, top lighting, under-stair ideas, and complete BOQs', () => {
  assert.equal(ELEVATION_NEW_HOUSE_PRESETS.length, 2);
  for (const preset of ELEVATION_NEW_HOUSE_PRESETS) {
    const spec = buildSpecFromPreset(preset, createDefaultFloorConfigs);
    const project = generateProjectFromSpec(spec);

    assert.equal(detectClashes(project.elements).length, 0, `${preset.name} must be 100% clash-free`);

    // External lighting
    const sconces = project.elements.filter((e) => e.notes === 'facade_updown_sconce');
    const lanterns = project.elements.filter((e) => e.notes === 'gate_pillar_lantern');
    const uplighters = project.elements.filter((e) => e.notes === 'ground_uplighter');
    assert.ok(sconces.length >= 2, `${preset.name} must have >= 2 facade sconces`);
    assert.ok(lanterns.length >= 2, `${preset.name} must have 2 gate lanterns`);
    assert.ok(uplighters.length >= 1, `${preset.name} must have ground uplighter`);

    // Top lighting
    const soffitSpots = project.elements.filter((e) => e.notes === 'top_soffit_spot');
    const fasciaStrips = project.elements.filter((e) => e.notes === 'top_fascia_strip');
    assert.ok(soffitSpots.length >= 4, `${preset.name} must have >= 4 soffit downlight spots`);
    assert.ok(fasciaStrips.length >= 1, `${preset.name} must have top fascia glow strip`);

    // Structural, EB meter, Motor, Waterproofing
    assert.ok(project.elements.some((e) => e.category === 'eb_meter'), `${preset.name} must include EB meter`);
    assert.ok(project.elements.some((e) => e.category === 'electric_motor'), `${preset.name} must include electric water motor`);
    assert.ok(project.elements.some((e) => e.notes?.includes('ext_rear_bath')), `${preset.name} must include rear attached bath`);
    assert.ok(project.elements.some((e) => e.notes?.includes('ext_rear_utility_bay')), `${preset.name} must include rear utility bay`);

    const qty = extractQuantities(project, 'metric');
    const boq = extractBOQ(project, qty);
    assert.ok(boq.length > 25, `${preset.name} must generate a complete BOQ`);
    assert.ok(boq.some((b) => b.itemNo === 'Q-EB-MTR'));
    assert.ok(boq.some((b) => b.itemNo === 'Q-MOT-PMP'));
    assert.ok(boq.some((b) => b.itemNo === 'Q-EXT-LGT' && b.amountInr > 0), `${preset.name} BOQ must include Q-EXT-LGT`);
    assert.ok(boq.some((b) => b.itemNo === 'Q-TOP-SPT' && b.amountInr > 0), `${preset.name} BOQ must include Q-TOP-SPT`);
    assert.ok(boq.some((b) => b.itemNo === 'Q-TOP-LED' && b.amountInr > 0), `${preset.name} BOQ must include Q-TOP-LED`);
  }
});

test('ALL residential house 3D models include external lighting, top lighting, and matching BOQ lines', () => {
  const housePresets = ALL_BUILDING_PRESETS.filter(
    (p) => p.buildingType === 'Residential House' || p.buildingType === 'Modern Villa'
  );
  assert.ok(housePresets.length >= 30, 'Expected >= 30 residential house presets');

  for (const preset of housePresets) {
    const spec = buildSpecFromPreset(preset, createDefaultFloorConfigs);
    const project = generateProjectFromSpec(spec);

    const sconces = project.elements.filter((e) => e.notes === 'facade_updown_sconce');
    const lanterns = project.elements.filter((e) => e.notes === 'gate_pillar_lantern');
    const uplighters = project.elements.filter((e) => e.notes === 'ground_uplighter');
    const soffitSpots = project.elements.filter((e) => e.notes === 'top_soffit_spot');
    const fasciaStrips = project.elements.filter((e) => e.notes === 'top_fascia_strip');

    assert.ok(sconces.length >= 2, `${preset.id} missing facade sconces`);
    assert.ok(lanterns.length >= 2, `${preset.id} missing gate lanterns`);
    assert.ok(uplighters.length >= 2, `${preset.id} missing ground uplighters`);
    assert.ok(soffitSpots.length >= 4, `${preset.id} missing top soffit downlights`);
    assert.ok(fasciaStrips.length >= 1, `${preset.id} missing top fascia glow strip`);

    const qty = extractQuantities(project, 'metric');
    const boq = extractBOQ(project, qty);
    for (const code of ['Q-EXT-LGT', 'Q-TOP-SPT', 'Q-TOP-LED']) {
      const line = boq.find((b) => b.itemNo === code);
      assert.ok(line && line.quantity > 0 && line.amountInr > 0, `${preset.id} missing valid BOQ line ${code}`);
    }
  }
});
