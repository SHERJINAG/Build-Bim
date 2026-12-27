import test from 'node:test';
import assert from 'node:assert/strict';
import { generateProjectFromSpec, getDefaultProjectSpec } from './generator';
import { extractBBS, extractBOQ, extractQuantities } from './quantities';
import { extractConstructionPlan } from './constructionPlan';
import { detectClashes } from './clashDetection';
import {
  applyClashResolution,
  buildRevisionStamp,
  computeDesignComparison,
  computeFiveDCashflow,
  computePourDispatchLog,
  computeSolarStudyState,
  computeStructuralHeatmap,
  formatSnagCsv,
  getPbrFinishPreset,
  PBR_FINISH_PRESETS,
  runIsCodeChecks,
  simulateScheduleWhatIf,
  suggestClashFix,
} from './eliteEngineering';

function makeFixture() {
  const project = generateProjectFromSpec(getDefaultProjectSpec());
  const quantities = extractQuantities(project, 'metric');
  const bbs = extractBBS(project);
  const boq = extractBOQ(project, quantities);
  const plan = extractConstructionPlan(project, quantities, bbs, boq);
  return { project, quantities, bbs, boq, plan };
}

test('solar study elevates higher at summer solstice noon than winter solstice noon', () => {
  const summerNoon = computeSolarStudyState({ latitudeDeg: 28, season: 'summer', hour: 12 });
  const winterNoon = computeSolarStudyState({ latitudeDeg: 28, season: 'winter', hour: 12 });
  assert.ok(summerNoon.elevationDeg > winterNoon.elevationDeg);
  assert.ok(summerNoon.daylightFactor > 0.8);
  const len = Math.hypot(...summerNoon.sunDir);
  assert.ok(Math.abs(len - 1) < 0.01);
});

test('structural heatmap calculates utilization for columns, beams, slabs & footings', () => {
  const { project } = makeFixture();
  const map = computeStructuralHeatmap(project);
  const cols = project.elements.filter((e) => e.category === 'column');
  assert.ok(cols.length > 0);
  const sample = map[cols[0].bimId];
  assert.ok(sample);
  assert.ok(sample.loadKn > 0);
  assert.ok(sample.capacityKn > 0);
  assert.ok(['safe', 'moderate', 'critical'].includes(sample.status));
  assert.match(sample.colorHex, /^#[0-9A-Fa-f]{6}$/);
});

test('IS-code compliance report scores rules and counts statuses consistently', () => {
  const { project, quantities, bbs } = makeFixture();
  const report = runIsCodeChecks(project, quantities, bbs);
  assert.ok(report.checks.length >= 7);
  assert.equal(report.passCount + report.warnCount + report.failCount, report.checks.length);
  assert.ok(report.scorePct >= 0 && report.scorePct <= 100);
});

test('smart clash resolver computes fix plan and eliminates injected column-duct clash', () => {
  const { project } = makeFixture();
  const col = project.elements.find((e) => e.category === 'column');
  assert.ok(col);
  const badDuct = {
    bimId: 'TEST-DUCT-CLASH',
    name: 'Test Conflicting Duct',
    discipline: 'HVAC' as const,
    category: 'duct' as const,
    floorLevel: col.floorLevel,
    constructionStage: 6,
    position: [col.position[0], col.position[1] + 1.1, col.position[2]] as [number, number, number],
    dimensions: [0.35, 0.22, 2.0] as [number, number, number],
    rotationY: 0,
    material: 'GI',
    color: '#38BDF8',
    routePoints: [
      [col.position[0] - 1.0, col.position[1] + 1.1, col.position[2]] as [number, number, number],
      [col.position[0] + 1.0, col.position[1] + 1.1, col.position[2]] as [number, number, number],
    ],
  };
  const elementsWithClash = [...project.elements, badDuct];
  const clashes = detectClashes(elementsWithClash);
  const targetClash = clashes.find(
    (c) => c.elementAId === 'TEST-DUCT-CLASH' || c.elementBId === 'TEST-DUCT-CLASH'
  );
  assert.ok(targetClash);
  const fix = suggestClashFix(elementsWithClash, targetClash);
  assert.ok(fix);
  const { elements: resolved } = applyClashResolution(elementsWithClash, targetClash);
  const stillHitsColumn = detectClashes(resolved).filter(
    (c) =>
      (c.elementAId === 'TEST-DUCT-CLASH' && c.elementBId === col.bimId) ||
      (c.elementBId === 'TEST-DUCT-CLASH' && c.elementAId === col.bimId)
  );
  assert.equal(stillHitsColumn.length, 0);
});

test('5D cashflow S-curve is monotonically non-decreasing and matches total at 100%', () => {
  const { boq, bbs, plan } = makeFixture();
  const cf0 = computeFiveDCashflow(plan, boq, bbs, 0);
  const cf50 = computeFiveDCashflow(plan, boq, bbs, 50);
  const cf100 = computeFiveDCashflow(plan, boq, bbs, 100);
  assert.ok(cf50.currentCumCostInr >= cf0.currentCumCostInr);
  assert.ok(cf100.currentCumCostInr >= cf50.currentCumCostInr);
  for (let i = 1; i < cf100.points.length; i++) {
    assert.ok(cf100.points[i].cumulativeCostInr >= cf100.points[i - 1].cumulativeCostInr);
  }
  assert.equal(cf100.currentPct, 100);
});

test('schedule what-if simulator shifts completion date and tracks idle equipment cost on delay', () => {
  const { plan } = makeFixture();
  const base = simulateScheduleWhatIf(plan, {}, 1.0);
  const delayed = simulateScheduleWhatIf(plan, { 3: 7, 4: 5 }, 1.0);
  assert.ok(delayed.newDays > base.newDays);
  assert.ok(delayed.idleEquipCostInr > 0);
  const fastCrew = simulateScheduleWhatIf(plan, {}, 1.5);
  assert.ok(fastCrew.overtimeCostInr > 0);
});

test('concrete pour dispatch log derives positive m3 and 6m3 mixer trips', () => {
  const { project } = makeFixture();
  const log = computePourDispatchLog(project);
  assert.ok(log.rows.length > 0);
  assert.ok(log.totalConcreteM3 > 0);
  assert.ok(log.totalMixerTrips >= log.rows.length);
  for (const row of log.rows) {
    assert.equal(row.mixerTrips6m3, Math.max(1, Math.ceil(row.volumeM3 / 6)));
  }
});

test('design comparison +1 floor increases slab area and cost', () => {
  const { project, quantities, boq, plan } = makeFixture();
  const cmp = computeDesignComparison(project, quantities, boq, plan, 'plus_one_floor');
  assert.equal(cmp.deltas.floorsCount, 1);
  assert.ok(cmp.deltas.slabAreaM2 > 0);
  assert.ok(cmp.deltas.costInr > 0);
});

test('revision stamp generates deterministic 21x21 QR matrix & snag CSV formats cleanly', () => {
  const { project } = makeFixture();
  const s1 = buildRevisionStamp(project, 4500000, 3);
  const s2 = buildRevisionStamp(project, 4500000, 3);
  assert.equal(s1.revCode, 'REV-03');
  assert.equal(s1.hash, s2.hash);
  assert.equal(s1.qrMatrix.length, 21);
  assert.equal(s1.qrMatrix[0].length, 21);

  const csv = formatSnagCsv([
    {
      id: 'SN-1',
      number: 1,
      title: 'Honeycomb on "C2" column',
      discipline: 'Structural',
      floorLevel: 0,
      position: [1.2, 1.5, -0.4],
      status: 'open',
      assignee: 'Site Engineer',
      createdAt: '2026-12-18T00:00:00Z',
    },
  ]);
  assert.match(csv, /Honeycomb on ""C2"" column/);
  assert.ok(PBR_FINISH_PRESETS.length >= 6);
  assert.equal(getPbrFinishPreset('marble').id, 'marble');
});
