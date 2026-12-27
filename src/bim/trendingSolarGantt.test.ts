import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_BUILDING_PRESETS,
  TRENDING_NEW_HOUSE_PRESETS,
  buildSpecFromPreset,
} from './presets';
import { createDefaultFloorConfigs, generateProjectFromSpec } from './generator';
import { parseShowcaseFeature, parseUnderStairIdea, UNDER_STAIR_IDEAS } from './showcaseHouseEngine';
import { computeSolarOverlayLayout, buildSolarOverlay3DGroup } from './solarOverlayEngine';
import {
  buildGanttSchedule,
  ganttDayToProgress,
  progressToGanttDay,
} from './ganttEngine';
import { extractBBS, extractBOQ, extractQuantities } from './quantities';
import { extractConstructionPlan } from './constructionPlan';
import { buildWorkWiseDprSchedule } from './workDprEngine';
import { detectClashes } from './clashDetection';
import { runIfcComplianceCheck } from './ifcComplianceChecker';

test('all 10 Trending Houses (v4) generate cleanly with distinct under-stair ideas and zero clearance collisions', () => {
  assert.equal(TRENDING_NEW_HOUSE_PRESETS.length, 10);
  assert.equal(ALL_BUILDING_PRESETS.length, 63);

  const seenIdeas = new Set<string>();
  const validIdeas = new Set(UNDER_STAIR_IDEAS.map((i) => i.id));

  for (const preset of TRENDING_NEW_HOUSE_PRESETS) {
    assert.equal(preset.category, 'Trending Houses (v4)');
    assert.ok(preset.underStairIdea && validIdeas.has(preset.underStairIdea));
    seenIdeas.add(preset.underStairIdea!);

    const spec = buildSpecFromPreset(preset, createDefaultFloorConfigs);
    const project = generateProjectFromSpec(spec);

    // Must include full showcase features & external rear bath/bay (zero kids play area)
    assert.ok(project.elements.some((e) => e.category === 'tv_showcase'), `${preset.id}: tv_showcase`);
    const ust = project.elements.find((e) => parseShowcaseFeature(e) === 'under_stair');
    assert.ok(ust, `${preset.id}: under_stair`);
    assert.equal(parseUnderStairIdea(ust), preset.underStairIdea);
    assert.ok(project.elements.some((e) => parseShowcaseFeature(e) === 'sit_out_slab'));
    assert.ok(project.elements.some((e) => parseShowcaseFeature(e) === 'roof_waterproofing'));
    assert.ok(!project.elements.some((e) => e.notes?.includes('play_area_pad')));
    assert.ok(project.elements.some((e) => parseShowcaseFeature(e) === 'ext_utility_bay'));

    // Automated IFC clearance compliance checks must PASS (no door/sit-out/elevation/car/rear bath collisions)
    const clashes = detectClashes(project.elements);
    const report = runIfcComplianceCheck(project, clashes);
    for (const ruleId of ['CLR-01', 'CLR-02', 'CLR-03', 'CLR-04', 'CLR-05']) {
      const check = report.checks.find((c) => c.id === ruleId);
      assert.ok(check, `${preset.id}: missing ${ruleId}`);
      assert.equal(
        check.severity,
        'PASS',
        `${preset.id} failed ${ruleId}: ${check.description} (${check.measured})`
      );
    }
  }

  assert.equal(seenIdeas.size, 10, 'All 10 trending houses should showcase 10 distinct under-stair ideas');
});

test('solar overlay engine computes valid PV array layout, KPIs, and 3D group inside roof bounds', () => {
  const ecoPreset = TRENDING_NEW_HOUSE_PRESETS.find((p) => p.id === 'trend-04-netzero-solar-pavilion')!;
  const project = generateProjectFromSpec(buildSpecFromPreset(ecoPreset, createDefaultFloorConfigs));

  const layout = computeSolarOverlayLayout(project, 13.08);
  assert.ok(layout.panelCount >= 4, `Expected >= 4 solar panels, got ${layout.panelCount}`);
  assert.ok(layout.capacityKw > 2, 'Capacity kWp must be positive');
  assert.ok(layout.dailyGenKwh > 5, 'Daily generation kWh must be positive');
  assert.ok(layout.annualGenKwh > 1000, 'Annual generation kWh must be realistic');
  assert.ok(layout.annualSavingsInr > 5000, 'Annual savings INR must be positive');
  assert.ok(layout.co2OffsetTonsPerYear > 0, 'CO2 offset must be positive');
  assert.ok(layout.paybackYears > 0 && layout.paybackYears < 15, 'Payback years must be realistic');
  assert.ok(layout.bounds, 'Roof bounds must be present');

  for (const p of layout.panels) {
    assert.ok(p.position[1] > layout.roofTopY, 'Panel must sit above roof top slab');
    assert.ok(p.position[0] >= layout.bounds!.minX - 0.1 && p.position[0] <= layout.bounds!.maxX + 0.1);
    assert.ok(p.position[2] >= layout.bounds!.minZ - 0.1 && p.position[2] <= layout.bounds!.maxZ + 0.1);
  }

  const group = buildSolarOverlay3DGroup(layout);
  assert.equal(group.name, 'solarPanelOverlayGroup');
  assert.ok(group.children.length >= layout.panelCount, '3D group must contain panel meshes plus inverter');
});

test('Gantt schedule engine synchronizes stages, 10 work trades, critical path, and day/progress conversions', () => {
  const preset = TRENDING_NEW_HOUSE_PRESETS[0];
  const project = generateProjectFromSpec(buildSpecFromPreset(preset, createDefaultFloorConfigs));
  const qty = extractQuantities(project, 'metric');
  const bbs = extractBBS(project);
  const boq = extractBOQ(project, qty);
  const plan = extractConstructionPlan(project, qty, bbs, boq);
  const dpr = buildWorkWiseDprSchedule(qty, bbs, boq, plan);

  // Day <-> progress round trip
  const midDay = Math.round(plan.totalDurationDays / 2);
  const midProg = ganttDayToProgress(midDay, plan.totalDurationDays);
  assert.equal(progressToGanttDay(midProg, plan.totalDurationDays), midDay);

  const stageGantt = buildGanttSchedule(plan, dpr, 50, 'stages');
  assert.equal(stageGantt.bars.length, 8);
  assert.equal(stageGantt.links.length, 7);
  assert.ok(stageGantt.bars.some((b) => b.isCriticalPath), 'Must highlight critical path');
  assert.ok(stageGantt.bars.some((b) => b.pctComplete === 100), 'Earlier stages should be 100% at midpoint');
  assert.ok(stageGantt.bars.some((b) => b.pctComplete === 0), 'Final stages should be 0% at midpoint');

  const tradeGantt = buildGanttSchedule(plan, dpr, 100, 'trades');
  assert.equal(tradeGantt.bars.length, 10);
  assert.ok(tradeGantt.bars.every((b) => b.pctComplete === 100), 'At 100%, all trades must be completed');
  assert.ok(tradeGantt.bars.some((b) => /plaster/i.test(b.name)), 'Must include Plastering separately');
  assert.ok(tradeGantt.bars.some((b) => /til/i.test(b.name)), 'Must include Tiling separately');
});
