import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  LIGHTING_PRESETS,
  computeSunAtmosphere,
  focalLengthMmToFovDeg,
  formatHour12,
  getPresetDefaults,
} from './realismEngine';

describe('realismEngine', () => {
  it('converts 35mm focal lengths to accurate vertical FOV degrees', () => {
    const fov28 = focalLengthMmToFovDeg(28);
    const fov35 = focalLengthMmToFovDeg(35);
    const fov50 = focalLengthMmToFovDeg(50);
    const fov85 = focalLengthMmToFovDeg(85);
    assert.ok(fov28 > fov35 && fov35 > fov50 && fov50 > fov85);
    assert.ok(fov28 > 45 && fov28 < 48);
    assert.ok(fov50 > 26 && fov50 < 28);
    assert.ok(fov85 > 15 && fov85 < 17);
  });

  it('produces high neutral sun at noon and warm low sun at golden hour', () => {
    const noon = computeSunAtmosphere(12.6, 146, 'noon');
    const golden = computeSunAtmosphere(18.15, 244, 'golden');

    assert.equal(noon.isNight, false);
    assert.equal(noon.isGolden, false);
    assert.ok(noon.elevationDeg > 55);
    assert.ok(noon.environmentIntensity > golden.environmentIntensity);

    assert.equal(golden.isNight, false);
    assert.equal(golden.isGolden, true);
    assert.ok(golden.elevationDeg < 26);
    assert.ok(golden.skyTurbidity > noon.skyTurbidity);
    assert.ok(golden.windowEmissiveIntensity > noon.windowEmissiveIntensity);
    assert.ok(golden.streetlampIntensity > noon.streetlampIntensity);
  });

  it('switches cleanly to night lighting and interior emissive glow', () => {
    const night = computeSunAtmosphere(21.5, 210, 'night');
    assert.equal(night.isNight, true);
    assert.ok(night.windowEmissiveIntensity > 0.8);
    assert.ok(night.streetlampIntensity > 2.0);
    assert.ok(night.hemiIntensity < 0.6);

    const late = computeSunAtmosphere(22.0, 180, 'noon');
    assert.equal(late.isNight, true);
  });

  it('produces soft diffused lighting in overcast mode', () => {
    const overcast = computeSunAtmosphere(13.5, 170, 'overcast');
    assert.equal(overcast.isOvercast, true);
    assert.equal(overcast.isNight, false);
    assert.ok(overcast.hemiIntensity > overcast.sunIntensity);
    assert.ok(overcast.skyTurbidity >= 10);
  });

  it('keeps sun vector normalized to requested orbit distance', () => {
    const dist = 50;
    const state = computeSunAtmosphere(9.5, 120, 'morning', dist);
    const len = Math.hypot(state.sunX, state.sunY, state.sunZ);
    assert.ok(Math.abs(len - dist) < 0.05);
  });

  it('formats 12-hour solar times and resolves all presets', () => {
    assert.equal(formatHour12(7.75), '7:45 AM');
    assert.equal(formatHour12(12.5), '12:30 PM');
    assert.equal(formatHour12(17.55), '5:33 PM');
    assert.equal(formatHour12(0), '12:00 AM');
    for (const p of LIGHTING_PRESETS) {
      const def = getPresetDefaults(p.id);
      assert.equal(def.preset, p.id);
      assert.ok(def.exposure >= 0.7 && def.exposure <= 1.5);
    }
  });
});
