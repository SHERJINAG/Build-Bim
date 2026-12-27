import test from 'node:test';
import assert from 'node:assert/strict';
import { generateProjectFromSpec, getDefaultProjectSpec } from './generator';
import { extractBBS, extractBOQ, extractQuantities } from './quantities';
import { extractConstructionPlan } from './constructionPlan';
import {
  buildWorkWiseDprSchedule,
  computeRoomBudgets,
  formatDprCsv,
  getDprForSimProgress,
  WORK_CATEGORIES,
} from './workDprEngine';
import { MODEL_CATALOG_30, MODEL_CATALOG_CATEGORIES } from './modelCatalog30';

test('work-wise daily DPR breaks every day into separate categories including plastering & tiling with labour and qty', () => {
  const proj = generateProjectFromSpec(getDefaultProjectSpec('Residential House'));
  const qty = extractQuantities(proj, 'metric');
  const bbs = extractBBS(proj);
  const boq = extractBOQ(proj, qty);
  const plan = extractConstructionPlan(proj, qty, bbs, boq);

  const schedule = buildWorkWiseDprSchedule(qty, bbs, boq, plan);

  assert.equal(schedule.categories.length, 10, 'Expected all 10 distinct work categories');
  assert.ok(schedule.categories.some((c) => c.categoryId === 'plastering'), 'Must include Plastering category');
  assert.ok(schedule.categories.some((c) => c.categoryId === 'tiling'), 'Must include Tiling category');
  assert.equal(schedule.days.length, schedule.totalDays);
  assert.ok(schedule.peakDailyLabour > 0);
  assert.ok(schedule.totalManDays > 0);

  // Check plastering and tiling daily qty sum reconciles with category targetQty
  for (const catId of ['plastering', 'tiling', 'masonry', 'rcc_structure'] as const) {
    const meta = schedule.categories.find((c) => c.categoryId === catId)!;
    const sumDaily = schedule.days.reduce((acc, d) => {
      const hit = d.workLines.find((w) => w.categoryId === catId);
      return acc + (hit ? hit.qtyCompletedToday : 0);
    }, 0);
    assert.ok(
      Math.abs(sumDaily - meta.totalQty) < 0.25,
      `${catId} daily qty sum (${sumDaily.toFixed(2)}) must match target (${meta.totalQty.toFixed(2)})`
    );
  }

  // Every day with plastering/tiling active reports skilled + helpers separately
  const plasterDay = schedule.days.find((d) => d.workLines.some((w) => w.categoryId === 'plastering'));
  assert.ok(plasterDay, 'Expected at least one DPR day with active Plastering');
  const pLine = plasterDay.workLines.find((w) => w.categoryId === 'plastering')!;
  assert.ok(pLine.skilledCount >= 1 && pLine.helperCount >= 1);
  assert.equal(pLine.totalLabour, pLine.skilledCount + pLine.helperCount);

  const dprMid = getDprForSimProgress(schedule, 85);
  assert.ok(dprMid.workLines.length >= 1);

  const csv = formatDprCsv(schedule);
  assert.ok(csv.includes('Internal & External Plastering'));
  assert.ok(csv.includes('Floor Vitrified & Wall Dado Tiling'));
});

test('room-by-room budgets allocate total BOQ across non-void rooms accurately', () => {
  const proj = generateProjectFromSpec(getDefaultProjectSpec('Residential House'));
  const qty = extractQuantities(proj, 'metric');
  const boq = extractBOQ(proj, qty);
  const totalBoq = boq.reduce((s, b) => s + b.amountInr, 0);

  const rows = computeRoomBudgets(proj, boq);
  assert.ok(rows.length >= 4);
  const sum = rows.reduce((s, r) => s + r.allocatedBudgetInr, 0);
  assert.equal(sum, totalBoq, 'Room budgets must sum identically to total BOQ');
  for (const r of rows) {
    assert.ok(r.allocatedBudgetInr > 0);
    assert.ok(r.ratePerSqftInr > 0);
  }
});

test('30 new unique 3D model catalog has 30 distinct models across 5 balanced categories', () => {
  assert.equal(MODEL_CATALOG_30.length, 30, 'Expected exactly 30 new unique 3D models');
  const ids = new Set(MODEL_CATALOG_30.map((m) => m.id));
  assert.equal(ids.size, 30, 'All 30 catalog model IDs must be strictly unique');
  for (const cat of MODEL_CATALOG_CATEGORIES) {
    const count = MODEL_CATALOG_30.filter((m) => m.category === cat).length;
    assert.equal(count, 6, `Category "${cat}" should contain exactly 6 unique models`);
  }
  assert.equal(WORK_CATEGORIES.length, 10);
});
