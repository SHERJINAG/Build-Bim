import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SIMULATION_MILESTONES,
  getConcreteCuringVisualState,
  getFormworkStrippingState,
  getSlabSubPhaseStatus,
} from './siteSimulation';

function luminance(hex: string): number {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

test('concrete curing visual state lightens, turns matte, evaporates water, and gains strength from Day 1 to Day 28', () => {
  const wet = getConcreteCuringVisualState(0);
  const mid = getConcreteCuringVisualState(0.5);
  const cured = getConcreteCuringVisualState(1);

  assert.equal(wet.equivDay, 1);
  assert.equal(cured.equivDay, 28);
  assert.ok(wet.strengthPct < mid.strengthPct && mid.strengthPct < cured.strengthPct);
  assert.equal(cured.strengthPct, 100);

  // Dark glossy wet concrete -> pale matte cured RCC
  assert.ok(luminance(wet.colorHex) < luminance(mid.colorHex));
  assert.ok(luminance(mid.colorHex) < luminance(cured.colorHex));
  assert.ok(wet.roughness < mid.roughness && mid.roughness < cured.roughness);
  assert.ok(wet.waterOpacity > mid.waterOpacity && mid.waterOpacity > cured.waterOpacity);
  assert.ok(wet.dampRingOpacity > cured.dampRingOpacity);
  assert.ok(luminance(wet.gunnyColorHex) < luminance(cured.gunnyColorHex));
});

test('formwork stripping sequence follows staggered order: side boards -> centering ply & column panels -> Acro-Props', () => {
  const start = getFormworkStrippingState(0);
  const early = getFormworkStrippingState(0.28);
  const mid = getFormworkStrippingState(0.58);
  const done = getFormworkStrippingState(1);

  assert.equal(start.sideBoardTiltRad, 0);
  assert.equal(start.plyDropM, 0);
  assert.equal(start.propDropM, 0);
  assert.equal(start.showFormwork, true);

  // Early: side boards tilting out before props move
  assert.ok(early.sideBoardTiltRad > 0.35);
  assert.equal(early.propDropM, 0);

  // Mid: ply lowering and column panels opening while props begin dropping
  assert.ok(mid.plyDropM > 0.45);
  assert.ok(mid.colPanelOpenOffsetM > 0.45);
  assert.ok(mid.propDropM > 0);
  assert.ok(mid.propOpacity > 0.5);

  // Done: all formwork removed & invisible
  assert.equal(done.showFormwork, false);
  assert.equal(done.sideBoardOpacity, 0);
  assert.equal(done.plyOpacity, 0);
  assert.equal(done.propOpacity, 0);
  assert.equal(done.colPanelOpacity, 0);
});

test('4D milestones include stripping sub-phase for both 1F and Roof slabs', () => {
  const strip1F = getSlabSubPhaseStatus(41);
  assert.equal(strip1F.activeStage, 3);
  assert.equal(strip1F.subPhase, 'stripping');
  assert.ok(strip1F.subPhaseLabel.includes('Stripping'));

  const stripRoof = getSlabSubPhaseStatus(59);
  assert.equal(stripRoof.activeStage, 4);
  assert.equal(stripRoof.subPhase, 'stripping');

  const cure1F = getSlabSubPhaseStatus(39);
  assert.equal(cure1F.subPhase, 'curing');
  assert.ok(typeof cure1F.curingDay === 'number' && cure1F.curingDay >= 1 && cure1F.curingDay <= 28);
  assert.ok(typeof cure1F.strengthPct === 'number' && cure1F.strengthPct >= 18);

  const strippingMarkers = SIMULATION_MILESTONES.filter((m) => m.subPhase === 'stripping');
  assert.equal(strippingMarkers.length, 2);
});
