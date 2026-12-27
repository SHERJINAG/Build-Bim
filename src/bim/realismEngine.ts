export type LightingPresetId = 'morning' | 'noon' | 'golden' | 'overcast' | 'night';

export type RenderStyleMode = 'pbr' | 'clay' | 'sketchup' | 'sketchup_mono';

export type LensPresetMm = 28 | 35 | 50 | 85;

export interface RealismSettings {
  preset: LightingPresetId;
  sunHour: number; // 5.5 .. 22.0 (values < 6 or > 19.2 treated as twilight/night)
  sunAzimuthDeg: number; // 0 .. 360
  renderStyle: RenderStyleMode;
  lensMm: LensPresetMm;
  exposure: number; // 0.65 .. 1.55
  showContext: boolean;
  showContactAo: boolean;
  showSkyDome: boolean;
}

export interface SunAtmosphereState {
  sunX: number;
  sunY: number;
  sunZ: number;
  skyDirX: number;
  skyDirY: number;
  skyDirZ: number;
  elevationDeg: number;
  isNight: boolean;
  isGolden: boolean;
  isOvercast: boolean;
  skyTurbidity: number;
  skyRayleigh: number;
  mieCoefficient: number;
  mieDirectionalG: number;
  sunHex: number;
  sunIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  rimHex: number;
  rimIntensity: number;
  fogHex: number;
  fogNear: number;
  fogFar: number;
  bgHex: number;
  defaultExposure: number;
  environmentIntensity: number;
  windowEmissiveIntensity: number;
  streetlampIntensity: number;
}

export const LIGHTING_PRESETS: ReadonlyArray<{
  id: LightingPresetId;
  label: string;
  sunHour: number;
  sunAzimuthDeg: number;
  exposure: number;
}> = [
  { id: 'morning', label: 'Morning', sunHour: 7.25, sunAzimuthDeg: 108, exposure: 0.96 },
  { id: 'noon', label: 'Noon', sunHour: 12.6, sunAzimuthDeg: 215, exposure: 0.92 },
  { id: 'golden', label: 'Golden', sunHour: 18.2, sunAzimuthDeg: 256, exposure: 0.98 },
  { id: 'overcast', label: 'Cloudy', sunHour: 13.5, sunAzimuthDeg: 185, exposure: 0.98 },
  { id: 'night', label: 'Night', sunHour: 21.5, sunAzimuthDeg: 225, exposure: 1.05 },
];

export const LENS_PRESETS: ReadonlyArray<{ mm: LensPresetMm; label: string }> = [
  { mm: 28, label: '28mm' },
  { mm: 35, label: '35mm' },
  { mm: 50, label: '50mm' },
  { mm: 85, label: '85mm' },
];

export const DEFAULT_REALISM_SETTINGS: RealismSettings = {
  preset: 'noon',
  sunHour: 12.6,
  sunAzimuthDeg: 215,
  renderStyle: 'pbr',
  lensMm: 35,
  exposure: 0.92,
  showContext: true,
  showContactAo: true,
  showSkyDome: true,
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

function lerpHex(hexA: number, hexB: number, t: number): number {
  const k = clamp(t, 0, 1);
  const ar = (hexA >> 16) & 255;
  const ag = (hexA >> 8) & 255;
  const ab = hexA & 255;
  const br = (hexB >> 16) & 255;
  const bg = (hexB >> 8) & 255;
  const bb = hexB & 255;
  const r = Math.round(ar + (br - ar) * k);
  const g = Math.round(ag + (bg - ag) * k);
  const b = Math.round(ab + (bb - ab) * k);
  return (r << 16) | (g << 8) | b;
}

/**
 * Converts a 35mm full-frame equivalent focal length (mm) into a vertical
 * perspective camera FOV in degrees (sensor height = 24mm).
 */
export function focalLengthMmToFovDeg(mm: LensPresetMm | number): number {
  const safeMm = clamp(mm, 16, 150);
  const rad = 2 * Math.atan(24 / (2 * safeMm));
  return Number(((rad * 180) / Math.PI).toFixed(2));
}

export function formatHour12(hour: number): string {
  const wrapped = ((hour % 24) + 24) % 24;
  const hh = Math.floor(wrapped);
  const mm = Math.round((wrapped - hh) * 60);
  const adjH = mm === 60 ? (hh + 1) % 24 : hh;
  const adjM = mm === 60 ? 0 : mm;
  const suffix = adjH >= 12 ? 'PM' : 'AM';
  const h12 = adjH % 12 === 0 ? 12 : adjH % 12;
  return `${h12}:${String(adjM).padStart(2, '0')} ${suffix}`;
}

export function getPresetDefaults(preset: LightingPresetId): Pick<
  RealismSettings,
  'preset' | 'sunHour' | 'sunAzimuthDeg' | 'exposure'
> {
  const match = LIGHTING_PRESETS.find((p) => p.id === preset) ?? LIGHTING_PRESETS[1];
  return {
    preset: match.id,
    sunHour: match.sunHour,
    sunAzimuthDeg: match.sunAzimuthDeg,
    exposure: match.exposure,
  };
}

/**
 * Computes physically grounded sun vector, sky scattering parameters,
 * light colors/intensities, and horizon fog from time of day, azimuth, and mood preset.
 */
export function computeSunAtmosphere(
  sunHour: number,
  sunAzimuthDeg: number,
  preset: LightingPresetId,
  orbitDist = 42
): SunAtmosphereState {
  const isOvercast = preset === 'overcast';
  const isNight = preset === 'night' || sunHour < 5.8 || sunHour > 19.35;

  const azRad = ((sunAzimuthDeg % 360) * Math.PI) / 180;

  if (isNight) {
    const moonElevRad = (34 * Math.PI) / 180;
    const skyDirX = Math.cos(moonElevRad) * Math.sin(azRad);
    const skyDirY = Math.sin(moonElevRad);
    const skyDirZ = Math.cos(moonElevRad) * Math.cos(azRad);
    return {
      sunX: skyDirX * orbitDist,
      sunY: skyDirY * orbitDist,
      sunZ: skyDirZ * orbitDist,
      skyDirX,
      skyDirY,
      skyDirZ,
      elevationDeg: 34,
      isNight: true,
      isGolden: false,
      isOvercast: false,
      skyTurbidity: 1.5,
      skyRayleigh: 0.25,
      mieCoefficient: 0.002,
      mieDirectionalG: 0.72,
      sunHex: 0x8bb8ff,
      sunIntensity: 0.42,
      hemiSkyHex: 0x1e3a6b,
      hemiGroundHex: 0x0b1220,
      hemiIntensity: 0.24,
      rimHex: 0x38bdf8,
      rimIntensity: 0.18,
      fogHex: 0x09101f,
      fogNear: 75,
      fogFar: 260,
      bgHex: 0x09101f,
      defaultExposure: 1.05,
      environmentIntensity: 0.08,
      windowEmissiveIntensity: 1.35,
      streetlampIntensity: 2.6,
    };
  }

  // Solar arc: sunrise ~6:00, solar noon ~12.5, sunset ~19:00
  const dayT = clamp((sunHour - 6.0) / 13.0, 0, 1);
  const sinElev = Math.sin(dayT * Math.PI);
  const elevationDeg = clamp(4 + sinElev * 64, 4, 68);
  const elevRad = (elevationDeg * Math.PI) / 180;

  const skyDirX = Math.cos(elevRad) * Math.sin(azRad);
  const skyDirY = Math.sin(elevRad);
  const skyDirZ = Math.cos(elevRad) * Math.cos(azRad);

  if (isOvercast) {
    return {
      sunX: skyDirX * orbitDist,
      sunY: Math.max(22, skyDirY * orbitDist),
      sunZ: skyDirZ * orbitDist,
      skyDirX,
      skyDirY,
      skyDirZ,
      elevationDeg,
      isNight: false,
      isGolden: false,
      isOvercast: true,
      skyTurbidity: 14.0,
      skyRayleigh: 0.55,
      mieCoefficient: 0.02,
      mieDirectionalG: 0.62,
      sunHex: 0xe6edf5,
      sunIntensity: 0.78,
      hemiSkyHex: 0xcbd5e1,
      hemiGroundHex: 0x6b6f6a,
      hemiIntensity: 0.88,
      rimHex: 0xb8c6d8,
      rimIntensity: 0.36,
      fogHex: 0xc6d0dc,
      fogNear: 85,
      fogFar: 280,
      bgHex: 0xc6d0dc,
      defaultExposure: 0.98,
      environmentIntensity: 0.44,
      windowEmissiveIntensity: 0.12,
      streetlampIntensity: 0.45,
    };
  }

  // Warmth rises smoothly below 32 deg elevation (morning / golden hour)
  const goldenT = clamp((32 - elevationDeg) / 22, 0, 1);
  const isGolden = goldenT > 0.42 || preset === 'golden';
  const gBoost = preset === 'golden' ? Math.max(0.82, goldenT) : goldenT;

  const sunHex = lerpHex(0xfff7eb, 0xff923d, gBoost);
  const sunIntensity = lerp(1.78, 1.95, gBoost);
  const hemiSkyHex = lerpHex(0xa8cef5, 0x7aa0d6, gBoost * 0.85);
  const hemiGroundHex = lerpHex(0x7d6b56, 0x4f3d33, gBoost * 0.85);
  const hemiIntensity = lerp(0.52, 0.36, gBoost);
  const rimHex = lerpHex(0xbad6f5, 0x7aa6e0, gBoost * 0.7);
  const rimIntensity = lerp(0.28, 0.34, gBoost);
  const fogHex = lerpHex(0xd2e1f0, 0xe8bc96, gBoost * 0.88);
  const bgHex = fogHex;

  return {
    sunX: skyDirX * orbitDist,
    sunY: skyDirY * orbitDist,
    sunZ: skyDirZ * orbitDist,
    skyDirX,
    skyDirY,
    skyDirZ,
    elevationDeg,
    isNight: false,
    isGolden,
    isOvercast: false,
    skyTurbidity: lerp(3.0, 10.5, gBoost),
    skyRayleigh: lerp(1.5, 3.6, gBoost),
    mieCoefficient: lerp(0.004, 0.014, gBoost),
    mieDirectionalG: lerp(0.78, 0.88, gBoost),
    sunHex,
    sunIntensity,
    hemiSkyHex,
    hemiGroundHex,
    hemiIntensity,
    rimHex,
    rimIntensity,
    fogHex,
    fogNear: lerp(105, 78, gBoost),
    fogFar: lerp(340, 270, gBoost),
    bgHex,
    defaultExposure: lerp(0.92, 0.98, gBoost),
    environmentIntensity: lerp(0.32, 0.18, gBoost),
    windowEmissiveIntensity: lerp(0, 0.65, gBoost),
    streetlampIntensity: lerp(0.15, 1.55, gBoost),
  };
}
