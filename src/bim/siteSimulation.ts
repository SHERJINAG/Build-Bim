import type {
  BimElement,
  BimProject,
  ConstructionPlan,
} from './types';
import { SIMULATION_STAGES } from './types';
import {
  campusBuildingBounds,
  createDefaultIndustrialCampus,
} from './industrialCampus';

export type SimSpeed = 1 | 2 | 5;

export type WeatherCondition =
  | 'Sunny Clear'
  | 'Partly Cloudy'
  | 'Monsoon Rain'
  | 'Golden Evening';

export type ShiftPhase =
  | 'Morning Shift'
  | 'Water Break'
  | 'Forenoon Shift'
  | 'Lunch Break'
  | 'Afternoon Shift'
  | 'Afternoon Hydration'
  | 'Evening Wrap-up';

export type WorkerActionType =
  | 'digging'
  | 'rebar_tying'
  | 'carpentry_formwork'
  | 'concrete_pouring'
  | 'brick_laying'
  | 'mep_fitting'
  | 'painting_tiling'
  | 'carrying_load'
  | 'engineer_inspecting';

export interface SimulatedWorker {
  id: string;
  name: string;
  role: string;
  trade: string;
  helmetColor: string;
  vestColor: string;
  shirtColor: string;
  isEngineer: boolean;
  dailyWageInr: number;
  floorLevel: number;
  taskDescription: string;
  toolName: string;
  action: WorkerActionType;
  workPos: [number, number, number];
  patrolPos: [number, number, number];
  targetElementId?: string;
}

export interface WeatherLightingConfig {
  condition: WeatherCondition;
  skyHex: number;
  fogHex: number;
  sunHex: number;
  sunIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  rainOpacity: number;
  windFactor: number;
}

export interface ShiftStatusInfo {
  phase: ShiftPhase;
  isWaterBreak: boolean;
  isLunchBreak: boolean;
  isBreak: boolean;
  formattedTime: string;
  solarAngleRad: number; // 0 (sunrise) .. PI (sunset)
}

const WORKER_NAMES = [
  'Murugan K.',
  'Selvam R.',
  'Karthik S.',
  'Anandhan V.',
  'Senthil P.',
  'Prakash M.',
  'Dinesh B.',
  'Ramesh T.',
  'Saravanan N.',
  'Muthu L.',
  'Vikram A.',
  'Palani G.',
  'Balamurugan C.',
  'Manikandan J.',
  'Kalyani S.',
  'Lakshmi P.',
  'Velu D.',
  'Arumugam E.',
  'Ganesan H.',
  'Natarajan K.',
  'Thangaraj M.',
  'Shanmugam V.',
  'Pandi R.',
  'Kannan B.',
  'Vignesh T.',
  'Harish N.',
];

const ENGINEER_NAMES = [
  'Er. Rajeshwari D. (Site Engr)',
  'Er. Aravind S. (Structural Engr)',
  'Er. Mohanraj K. (MEP & QA Engr)',
  'Er. Kavitha V. (Safety Officer)',
];

export function formatSimClock(hours: number): string {
  const clamped = ((hours % 24) + 24) % 24;
  const h24 = Math.floor(clamped);
  const mins = Math.floor((clamped - h24) * 60);
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(mins).padStart(2, '0')} ${period}`;
}

export function getShiftPhase(timeHours: number): ShiftStatusInfo {
  const h = Math.max(6, Math.min(20, timeHours));
  let phase: ShiftPhase = 'Morning Shift';
  let isWaterBreak = false;
  let isLunchBreak = false;

  if (h < 10.25) {
    phase = 'Morning Shift';
  } else if (h < 10.75) {
    phase = 'Water Break';
    isWaterBreak = true;
  } else if (h < 13.0) {
    phase = 'Forenoon Shift';
  } else if (h < 14.0) {
    phase = 'Lunch Break';
    isLunchBreak = true;
  } else if (h < 15.75) {
    phase = 'Afternoon Shift';
  } else if (h < 16.15) {
    phase = 'Afternoon Hydration';
    isWaterBreak = true;
  } else {
    phase = 'Evening Wrap-up';
  }

  // Sun rises ~06:00 (0 rad) and sets ~18:30 (PI rad)
  const solarFrac = Math.max(0.05, Math.min(0.95, (h - 6.0) / 12.5));
  const solarAngleRad = solarFrac * Math.PI;

  return {
    phase,
    isWaterBreak,
    isLunchBreak,
    isBreak: isWaterBreak || isLunchBreak,
    formattedTime: formatSimClock(h),
    solarAngleRad,
  };
}

export function getWeatherForDay(
  dayNumber: number,
  timeHours: number,
  nightOverride: boolean
): WeatherLightingConfig {
  if (nightOverride) {
    return {
      condition: 'Golden Evening',
      skyHex: 0x0b1324,
      fogHex: 0x0b1324,
      sunHex: 0x93c5fd,
      sunIntensity: 0.52,
      hemiSkyHex: 0x1e3a5f,
      hemiGroundHex: 0x0f172a,
      hemiIntensity: 0.45,
      rainOpacity: 0,
      windFactor: 0.35,
    };
  }

  // Realistic South Indian construction season pattern per day
  const cycle = Math.abs(Math.floor(dayNumber)) % 9;
  let condition: WeatherCondition = 'Sunny Clear';
  if (timeHours >= 16.8) {
    condition = 'Golden Evening';
  } else if (cycle === 3 || cycle === 7) {
    condition = 'Monsoon Rain';
  } else if (cycle === 2 || cycle === 5) {
    condition = 'Partly Cloudy';
  }

  if (condition === 'Monsoon Rain') {
    return {
      condition,
      skyHex: 0x7c8ea1,
      fogHex: 0x7c8ea1,
      sunHex: 0xcbd5e1,
      sunIntensity: 0.72,
      hemiSkyHex: 0x94a3b8,
      hemiGroundHex: 0x475569,
      hemiIntensity: 0.85,
      rainOpacity: 0.72,
      windFactor: 1.5,
    };
  }
  if (condition === 'Partly Cloudy') {
    return {
      condition,
      skyHex: 0xc4d4e4,
      fogHex: 0xc4d4e4,
      sunHex: 0xfef9c3,
      sunIntensity: 1.25,
      hemiSkyHex: 0xbfdbfe,
      hemiGroundHex: 0x78716c,
      hemiIntensity: 0.8,
      rainOpacity: 0,
      windFactor: 0.9,
    };
  }
  if (condition === 'Golden Evening') {
    return {
      condition,
      skyHex: 0xf4cfb0,
      fogHex: 0xf4cfb0,
      sunHex: 0xfb923c,
      sunIntensity: 1.15,
      hemiSkyHex: 0xfed7aa,
      hemiGroundHex: 0x57534e,
      hemiIntensity: 0.65,
      rainOpacity: 0,
      windFactor: 0.5,
    };
  }
  return {
    condition: 'Sunny Clear',
    skyHex: 0xdce7f3,
    fogHex: 0xdce7f3,
    sunHex: 0xfff6e5,
    sunIntensity: 1.65,
    hemiSkyHex: 0xcbe4ff,
    hemiGroundHex: 0x8f7e6c,
    hemiIntensity: 0.78,
    rainOpacity: 0,
    windFactor: 0.45,
  };
}

export function getActiveSimulationStage(simProgress: number): number {
  const st = SIMULATION_STAGES.find(
    (s) => simProgress >= s.progressStart && simProgress <= s.progressEnd
  );
  return st?.stage ?? (simProgress >= 100 ? 8 : 1);
}

export type SlabSubPhase = 'shuttering' | 'pouring' | 'curing' | 'stripping';

export interface SlabSubPhaseStatus {
  activeStage: number;
  stageFrac: number;
  subPhase: SlabSubPhase | null;
  subPhaseLabel: string;
  subPhaseNorm: number;
  curingDay?: number;
  strengthPct?: number;
}

export interface ConcreteCuringVisualState {
  colorHex: string;
  roughness: number;
  metalness: number;
  waterOpacity: number;
  gunnyColorHex: string;
  dampRingOpacity: number;
  equivDay: number;
  strengthPct: number;
}

export interface FormworkStrippingState {
  sideBoardTiltRad: number;
  sideBoardOffsetM: number;
  sideBoardDropM: number;
  sideBoardOpacity: number;
  plyDropM: number;
  plyOpacity: number;
  propDropM: number;
  propScaleY: number;
  propOpacity: number;
  colClampDropM: number;
  colPanelOpenOffsetM: number;
  colPanelTiltRad: number;
  colPanelOpacity: number;
  curingWrapOpacity: number;
  showFormwork: boolean;
}

export interface SimulationMilestoneMarker {
  id: string;
  stage: number;
  subPhase?: SlabSubPhase;
  shortLabel: string;
  label: string;
  progress: number;
}

export const SLAB_SHUTTERING_END_FRAC = 0.34;
export const SLAB_POURING_END_FRAC = 0.62;
export const SLAB_CURING_END_FRAC = 0.86;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function lerpHexColor(hexA: string, hexB: string, t: number): string {
  const k = clamp01(t);
  const a = parseInt(hexA.replace('#', ''), 16);
  const b = parseInt(hexB.replace('#', ''), 16);
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  const rr = Math.round(ar + (br - ar) * k);
  const rg = Math.round(ag + (bg - ag) * k);
  const rb = Math.round(ab + (bb - ab) * k);
  return `#${((1 << 24) | (rr << 16) | (rg << 8) | rb).toString(16).slice(1)}`;
}

/**
 * IS 456 inspired hydration curing visual state:
 * 0.0 (Day 1 fresh wet slurry) -> 0.5 (Day 14 damp slate) -> 1.0 (Day 28 cured matte RCC).
 */
export function getConcreteCuringVisualState(curingNorm: number): ConcreteCuringVisualState {
  const t = clamp01(curingNorm);
  // Two-stage color & roughness progression for realistic glossy-to-matte transition
  const colorHex =
    t < 0.5
      ? lerpHexColor('#3b4654', '#7e8d9e', t / 0.5)
      : lerpHexColor('#7e8d9e', '#cbd5e1', (t - 0.5) / 0.5);
  const gunnyColorHex =
    t < 0.5
      ? lerpHexColor('#5c3807', '#8b5a14', t / 0.5)
      : lerpHexColor('#8b5a14', '#c2a878', (t - 0.5) / 0.5);
  const roughness = lerpNum(0.15, 0.88, Math.pow(t, 0.85));
  const metalness = lerpNum(0.12, 0.02, t);
  const waterOpacity = lerpNum(0.72, 0.16, Math.pow(t, 0.85));
  const dampRingOpacity = lerpNum(0.76, 0.18, Math.pow(t, 0.9));
  const equivDay = Math.max(1, Math.min(28, Math.round(1 + t * 27)));
  // Logarithmic IS 456 M25 strength gain approximation (Day 1 ~18%, Day 7 ~65%, Day 14 ~88%, Day 28 ~100%)
  const strengthPct = Math.round(
    Math.min(100, 18 + 82 * (1 - Math.exp(-3.1 * t)) / (1 - Math.exp(-3.1)))
  );
  return {
    colorHex,
    roughness: Number(roughness.toFixed(3)),
    metalness: Number(metalness.toFixed(3)),
    waterOpacity: Number(waterOpacity.toFixed(3)),
    gunnyColorHex,
    dampRingOpacity: Number(dampRingOpacity.toFixed(3)),
    equivDay,
    strengthPct,
  };
}

/**
 * Staggered formwork de-shuttering sequence per IS 456 stripping order:
 * 1. Vertical edge side boards & column clamps loosen (0.00 - 0.42)
 * 2. Column side panels slide open & slab centering plywood/runners drop (0.18 - 0.76)
 * 3. MS Acro-Prop jacks retract/drop out in final wave (0.45 - 1.00)
 */
export function getFormworkStrippingState(stripNorm: number): FormworkStrippingState {
  const s = clamp01(stripNorm);
  const sideT = clamp01(s / 0.42);
  const sideEase = sideT * sideT * (3 - 2 * sideT);

  const plyT = clamp01((s - 0.22) / 0.52);
  const plyEase = plyT * plyT * (3 - 2 * plyT);

  const propT = clamp01((s - 0.45) / 0.55);
  const propEase = propT * propT * (3 - 2 * propT);

  const clampT = clamp01(s / 0.34);
  const panelT = clamp01((s - 0.16) / 0.56);
  const panelEase = panelT * panelT * (3 - 2 * panelT);

  return {
    sideBoardTiltRad: Number((sideEase * 0.78).toFixed(4)),
    sideBoardOffsetM: Number((sideEase * 0.58).toFixed(4)),
    sideBoardDropM: Number((sideEase * 0.32).toFixed(4)),
    sideBoardOpacity: Number(lerpNum(1, 0, clamp01((s - 0.58) / 0.36)).toFixed(3)),
    plyDropM: Number((plyEase * 0.95).toFixed(4)),
    plyOpacity: Number(lerpNum(1, 0, clamp01((s - 0.62) / 0.34)).toFixed(3)),
    propDropM: Number((propEase * 0.9).toFixed(4)),
    propScaleY: Number(lerpNum(1, 0.28, propEase).toFixed(3)),
    propOpacity: Number(lerpNum(1, 0, clamp01((s - 0.68) / 0.3)).toFixed(3)),
    colClampDropM: Number((clampT * 0.65).toFixed(4)),
    colPanelOpenOffsetM: Number((panelEase * 0.72).toFixed(4)),
    colPanelTiltRad: Number((panelEase * 0.32).toFixed(4)),
    colPanelOpacity: Number(lerpNum(1, 0, clamp01((s - 0.6) / 0.34)).toFixed(3)),
    curingWrapOpacity: Number(lerpNum(1, 0, clamp01(s / 0.35)).toFixed(3)),
    showFormwork: s < 0.97,
  };
}

export const SIMULATION_MILESTONES: SimulationMilestoneMarker[] = [
  { id: 'ms-excavation', stage: 1, shortLabel: 'S1 Excav.', label: 'Stage 1: Site Clearing & Excavation', progress: 8 },
  { id: 'ms-footing', stage: 2, shortLabel: 'S2 Footings', label: 'Stage 2: PCC & RCC Footings', progress: 20 },
  { id: 'ms-s3-shut', stage: 3, subPhase: 'shuttering', shortLabel: '1F Shuttering', label: 'Stage 3a: Ground Columns & 1F Rebar / Shuttering', progress: 28 },
  { id: 'ms-s3-pour', stage: 3, subPhase: 'pouring', shortLabel: '1F Pouring', label: 'Stage 3b: Column & 1F Slab Concrete Pour', progress: 34 },
  { id: 'ms-s3-cure', stage: 3, subPhase: 'curing', shortLabel: '1F Curing', label: 'Stage 3c: Hydration Color Curing & Ponding (Day 1–28)', progress: 39 },
  { id: 'ms-s3-strip', stage: 3, subPhase: 'stripping', shortLabel: '1F Stripping', label: 'Stage 3d: Formwork De-Shuttering & Prop Removal', progress: 41 },
  { id: 'ms-s4-shut', stage: 4, subPhase: 'shuttering', shortLabel: 'Roof Shuttering', label: 'Stage 4a: Upper Columns & Slab Shuttering / Rebar', progress: 43 },
  { id: 'ms-s4-pour', stage: 4, subPhase: 'pouring', shortLabel: 'Roof Pouring', label: 'Stage 4b: Upper Columns & Slab Concrete Pour', progress: 49 },
  { id: 'ms-s4-cure', stage: 4, subPhase: 'curing', shortLabel: 'Roof Curing', label: 'Stage 4c: Upper Slab Hydration Curing & Ponding', progress: 54 },
  { id: 'ms-s4-strip', stage: 4, subPhase: 'stripping', shortLabel: 'Roof Stripping', label: 'Stage 4d: Roof Formwork Stripping & Acro-Prop Removal', progress: 59 },
  { id: 'ms-masonry', stage: 5, shortLabel: 'S5 Masonry', label: 'Stage 5: Masonry, Cuplock Scaffold & Openings', progress: 65 },
  { id: 'ms-mep', stage: 6, shortLabel: 'S6 MEP', label: 'Stage 6: Plumbing, Conduits & HVAC Rough-In', progress: 78 },
  { id: 'ms-interior', stage: 7, shortLabel: 'S7 Interiors', label: 'Stage 7: Plaster, Paint, Fixtures & Interiors', progress: 88 },
  { id: 'ms-handover', stage: 8, shortLabel: 'S8 Handover', label: 'Stage 8: Facade, Landscaping & Handover', progress: 100 },
];

export function getStageProgressFraction(simProgress: number, activeStage: number): number {
  const stMeta = SIMULATION_STAGES.find((s) => s.stage === activeStage);
  if (!stMeta) return 1;
  return Math.max(
    0.04,
    Math.min(
      1,
      (simProgress - stMeta.progressStart) /
        Math.max(1, stMeta.progressEnd - stMeta.progressStart)
    )
  );
}

export function getSlabSubPhaseStatus(simProgress: number): SlabSubPhaseStatus {
  const activeStage = getActiveSimulationStage(simProgress);
  const stageFrac = getStageProgressFraction(simProgress, activeStage);
  if (activeStage !== 3 && activeStage !== 4) {
    const stMeta = SIMULATION_STAGES.find((s) => s.stage === activeStage);
    return {
      activeStage,
      stageFrac,
      subPhase: null,
      subPhaseLabel: stMeta?.name ?? `Stage ${activeStage}`,
      subPhaseNorm: stageFrac,
    };
  }
  if (stageFrac < SLAB_SHUTTERING_END_FRAC) {
    return {
      activeStage,
      stageFrac,
      subPhase: 'shuttering',
      subPhaseLabel: 'Shuttering & Rebar',
      subPhaseNorm: clamp01(stageFrac / SLAB_SHUTTERING_END_FRAC),
    };
  }
  if (stageFrac < SLAB_POURING_END_FRAC) {
    return {
      activeStage,
      stageFrac,
      subPhase: 'pouring',
      subPhaseLabel: 'Concrete Pouring',
      subPhaseNorm: clamp01(
        (stageFrac - SLAB_SHUTTERING_END_FRAC) /
          (SLAB_POURING_END_FRAC - SLAB_SHUTTERING_END_FRAC)
      ),
    };
  }
  if (stageFrac < SLAB_CURING_END_FRAC) {
    const cureNorm = clamp01(
      (stageFrac - SLAB_POURING_END_FRAC) /
        (SLAB_CURING_END_FRAC - SLAB_POURING_END_FRAC)
    );
    const visual = getConcreteCuringVisualState(cureNorm);
    return {
      activeStage,
      stageFrac,
      subPhase: 'curing',
      subPhaseLabel: `Curing · Day ${visual.equivDay} (${visual.strengthPct}%)`,
      subPhaseNorm: cureNorm,
      curingDay: visual.equivDay,
      strengthPct: visual.strengthPct,
    };
  }
  const stripNorm = clamp01(
    (stageFrac - SLAB_CURING_END_FRAC) / (1 - SLAB_CURING_END_FRAC)
  );
  return {
    activeStage,
    stageFrac,
    subPhase: 'stripping',
    subPhaseLabel: `Formwork Stripping (${Math.round(stripNorm * 100)}%)`,
    subPhaseNorm: stripNorm,
    curingDay: 28,
    strengthPct: 100,
  };
}

export function getActiveMilestoneIndex(simProgress: number): number {
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < SIMULATION_MILESTONES.length; i++) {
    const d = Math.abs(SIMULATION_MILESTONES[i].progress - simProgress);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function getSteppedMilestoneProgress(
  simProgress: number,
  direction: 'prev' | 'next',
  loop = true
): number {
  const idx = getActiveMilestoneIndex(simProgress);
  if (direction === 'next') {
    // If slightly before the closest milestone, snap forward to the next strictly higher one
    const higherIdx = SIMULATION_MILESTONES.findIndex((m) => m.progress > simProgress + 0.5);
    if (higherIdx >= 0) return SIMULATION_MILESTONES[higherIdx].progress;
    return loop ? SIMULATION_MILESTONES[0].progress : 100;
  }
  const lowerCandidates = SIMULATION_MILESTONES.filter((m) => m.progress < simProgress - 0.5);
  if (lowerCandidates.length > 0) {
    return lowerCandidates[lowerCandidates.length - 1].progress;
  }
  if (idx > 0) return SIMULATION_MILESTONES[idx - 1].progress;
  return loop
    ? SIMULATION_MILESTONES[SIMULATION_MILESTONES.length - 1].progress
    : SIMULATION_MILESTONES[0].progress;
}

export function advanceSimulationProgress(
  prevProgress: number,
  deltaSec: number,
  speed: SimSpeed,
  loop: boolean
): { progress: number; shouldContinue: boolean; wrapped: boolean } {
  const ratePerSec = 2.8 * speed;
  const rawNext = prevProgress + ratePerSec * Math.max(0, deltaSec);
  if (rawNext >= 100) {
    if (loop) {
      const overflow = rawNext - 100;
      const wrappedVal = Number((1 + (overflow % 99)).toFixed(2));
      return { progress: wrappedVal, shouldContinue: true, wrapped: true };
    }
    return { progress: 100, shouldContinue: false, wrapped: false };
  }
  return {
    progress: Number(Math.max(1, rawNext).toFixed(2)),
    shouldContinue: true,
    wrapped: false,
  };
}


export function getStageElementsChronological(
  elements: BimElement[],
  stage: number
): BimElement[] {
  const categoryRank = (cat: BimElement['category']): number => {
    switch (cat) {
      case 'excavation':
        return 1;
      case 'pcc':
        return 2;
      case 'footing':
        return 3;
      case 'pedestal':
        return 4;
      case 'backfill':
        return 5;
      case 'column':
        return 6;
      case 'beam':
        return 7;
      case 'slab':
        return 8;
      case 'stair':
        return 9;
      case 'wall':
      case 'aerocon_panel':
      case 'parapet':
        return 10;
      case 'door':
      case 'window':
      case 'rolling_shutter':
        return 11;
      case 'pipe_supply':
      case 'pipe_drain':
      case 'pipe_rain':
      case 'conduit':
      case 'duct':
        return 12;
      default:
        return 13;
    }
  };

  return elements
    .filter((e) => e.constructionStage === stage)
    .sort((a, b) => {
      if (a.floorLevel !== b.floorLevel) return a.floorLevel - b.floorLevel;
      const ra = categoryRank(a.category);
      const rb = categoryRank(b.category);
      if (ra !== rb) return ra - rb;
      return a.bimId.localeCompare(b.bimId);
    });
}

interface ParsedCrewToken {
  count: number;
  label: string;
}

function parseCrewSummaryTokens(summary: string, targetHeadcount: number): ParsedCrewToken[] {
  const parts = summary.split(',').map((s) => s.trim()).filter(Boolean);
  const parsed: ParsedCrewToken[] = [];
  for (const part of parts) {
    const m = part.match(/^(\d+)\s+(.+)$/);
    if (m) {
      parsed.push({ count: Math.max(1, Number(m[1])), label: m[2].trim() });
    }
  }
  const sum = parsed.reduce((s, p) => s + p.count, 0);
  if (parsed.length === 0) {
    return [{ count: Math.max(1, targetHeadcount), label: 'Site Worker' }];
  }
  if (sum < targetHeadcount) {
    parsed.push({ count: targetHeadcount - sum, label: 'Site Helper' });
  } else if (sum > targetHeadcount) {
    let excess = sum - targetHeadcount;
    for (let i = parsed.length - 1; i >= 0 && excess > 0; i--) {
      const drop = Math.min(excess, parsed[i].count - 1);
      parsed[i].count -= drop;
      excess -= drop;
    }
  }
  return parsed;
}

function roleVisualSpec(roleLabel: string, stage: number): {
  role: string;
  trade: string;
  helmetColor: string;
  vestColor: string;
  shirtColor: string;
  isEngineer: boolean;
  action: WorkerActionType;
  toolName: string;
  taskDescription: string;
  dailyWageInr: number;
} {
  const low = roleLabel.toLowerCase();
  if (low.includes('engr') || low.includes('engineer') || low.includes('qa')) {
    const isStruct = low.includes('struct');
    const isQa = low.includes('qa');
    return {
      role: isQa ? 'QA / Handover Engineer' : isStruct ? 'Structural Engineer' : 'Site Civil Engineer',
      trade: 'Engineering Supervision',
      helmetColor: '#F8FAFC',
      vestColor: '#16A34A',
      shirtColor: '#E0F2FE',
      isEngineer: true,
      action: 'engineer_inspecting',
      toolName: 'BIM Drawing Tablet & Laser Level',
      taskDescription:
        stage <= 2
          ? 'Checking pit SBC, footing centerlines & cover blocks'
          : stage <= 4
            ? 'Inspecting rebar laps, stirrup spacing & concrete slump'
            : stage <= 6
              ? 'Verifying wall plumb, Aerocon joints & MEP pressure test'
              : 'Auditing finishing quality & pre-handover snag list',
      dailyWageInr: 2200,
    };
  }
  if (low.includes('jcb') || low.includes('excavator') || low.includes('op')) {
    return {
      role: 'Heavy Equipment Operator',
      trade: 'Earthwork & Hoist',
      helmetColor: '#FACC15',
      vestColor: '#EA580C',
      shirtColor: '#334155',
      isEngineer: false,
      action: 'digging',
      toolName: 'JCB Control Levers & Grade Rod',
      taskDescription: 'Guiding foundation pit excavation depth & trench slope',
      dailyWageInr: 1350,
    };
  }
  if (low.includes('bar') || low.includes('bender')) {
    return {
      role: 'Bar Bender & Steel Fixer',
      trade: 'Reinforcement Steel (BBS)',
      helmetColor: '#F97316',
      vestColor: '#FACC15',
      shirtColor: '#1D4ED8',
      isEngineer: false,
      action: 'rebar_tying',
      toolName: 'Binding Hook & Fe500 TMT Rods',
      taskDescription:
        stage === 2
          ? 'Tying isolated footing bottom steel mat & starter bars'
          : 'Tying column longitudinal bars, stirrups & slab cranks',
      dailyWageInr: 1050,
    };
  }
  if (low.includes('carpenter') || low.includes('centering') || low.includes('installer')) {
    return {
      role: stage <= 4 ? 'Centering & Shuttering Carpenter' : 'Woodwork & Joinery Carpenter',
      trade: stage <= 4 ? 'Formwork & Props' : 'Doors & Modular Cabinetry',
      helmetColor: '#FACC15',
      vestColor: '#F97316',
      shirtColor: '#0F766E',
      isEngineer: false,
      action: 'carpentry_formwork',
      toolName: stage <= 4 ? 'Claw Hammer & Steel Shuttering Props' : 'Wood Planer & Cordless Drill',
      taskDescription:
        stage <= 4
          ? 'Fixing slab shuttering plates, beam soffits & MS jacks'
          : 'Installing teakwood door frames, shutters & kitchen wardrobes',
      dailyWageInr: 1100,
    };
  }
  if (low.includes('mason') || low.includes('brick')) {
    return {
      role: 'Skilled Civil Mason',
      trade: 'Concrete & Masonry',
      helmetColor: '#FACC15',
      vestColor: '#EA580C',
      shirtColor: '#B45309',
      isEngineer: false,
      action: stage <= 4 ? 'concrete_pouring' : 'brick_laying',
      toolName: stage <= 4 ? 'Needle Vibrator & Screed Trowel' : 'Masonry Trowel & Plumb Bob',
      taskDescription:
        stage === 2
          ? 'Laying M10 PCC bed & finishing footing top levels'
          : stage <= 4
            ? 'Pouring & vibrating M25 concrete across columns & slabs'
            : stage === 5
              ? 'Laying AAC/brick courses in CM 1:6 with joint alignment'
              : 'Plastering walls & constructing external compound wall',
      dailyWageInr: 1050,
    };
  }
  if (low.includes('aerocon') || low.includes('fabricator')) {
    return {
      role: low.includes('fabricator') ? 'Steel & Gate Fabricator' : 'Aerocon Panel Fitter',
      trade: 'Partition & Metalwork',
      helmetColor: '#38BDF8',
      vestColor: '#FACC15',
      shirtColor: '#1E293B',
      isEngineer: false,
      action: 'carpentry_formwork',
      toolName: 'Laser Alignment & Anchor Gun',
      taskDescription:
        low.includes('fabricator')
          ? 'Welding main sliding gate, louvers & handrail frames'
          : 'Erecting tongue-and-groove Aerocon panels & window lintels',
      dailyWageInr: 1100,
    };
  }
  if (low.includes('plumber')) {
    return {
      role: 'Licensed MEP Plumber',
      trade: 'Water Supply & SWR Drainage',
      helmetColor: '#2563EB',
      vestColor: '#FACC15',
      shirtColor: '#0284C7',
      isEngineer: false,
      action: 'mep_fitting',
      toolName: 'CPVC Solvent & Pipe Wrench',
      taskDescription: 'Solvent-welding CPVC supply risers, SWR stacks & bathroom fixtures',
      dailyWageInr: 1100,
    };
  }
  if (low.includes('electrician')) {
    return {
      role: 'Licensed Electrician',
      trade: 'Conduits, DB & Wiring',
      helmetColor: '#2563EB',
      vestColor: '#EF4444',
      shirtColor: '#334155',
      isEngineer: false,
      action: 'mep_fitting',
      toolName: 'Wire Puller & Multimeter',
      taskDescription: 'Pulling FRLS copper wires, concealed conduits & fixing DB boards',
      dailyWageInr: 1100,
    };
  }
  if (low.includes('hvac')) {
    return {
      role: 'HVAC Duct Technician',
      trade: 'Ventilation & AC',
      helmetColor: '#0EA5E9',
      vestColor: '#FACC15',
      shirtColor: '#0F172A',
      isEngineer: false,
      action: 'mep_fitting',
      toolName: 'Duct Seam Crimper & Threaded Rods',
      taskDescription: 'Suspending 24G GI ducts, exhaust fans & split AC copper lines',
      dailyWageInr: 1150,
    };
  }
  if (low.includes('tile')) {
    return {
      role: 'Tile & Marble Layer',
      trade: 'Floor & Dado Tiling',
      helmetColor: '#FACC15',
      vestColor: '#F97316',
      shirtColor: '#4338CA',
      isEngineer: false,
      action: 'painting_tiling',
      toolName: 'Notched Trowel & Rubber Mallet',
      taskDescription: 'Fixing vitrified floor tiles & anti-skid bathroom dado tiles',
      dailyWageInr: 1100,
    };
  }
  if (low.includes('painter')) {
    return {
      role: 'Building Painter',
      trade: 'Putty, Primer & Emulsion',
      helmetColor: '#F8FAFC',
      vestColor: '#FACC15',
      shirtColor: '#64748B',
      isEngineer: false,
      action: 'painting_tiling',
      toolName: 'Putty Blade & 9" Exterior Roller',
      taskDescription: 'Applying Birla wall putty & weatherproof emulsion coats',
      dailyWageInr: 980,
    };
  }

  return {
    role: 'Construction Helper (Mazdoor)',
    trade: 'Material Handling & Curing',
    helmetColor: '#EAB308',
    vestColor: '#F97316',
    shirtColor: '#475569',
    isEngineer: false,
    action: stage === 1 ? 'digging' : 'carrying_load',
    toolName: stage === 1 ? 'Spade & Iron Chisel' : 'Mortar Pan (Ghamela) & Curing Hose',
    taskDescription:
      stage === 1
        ? 'Clearing topsoil & dressing foundation pit sides'
        : 'Shifting cement bags, mortar mix & water curing active slabs',
    dailyWageInr: 720,
  };
}

export function getSiteStations(project: BimProject): {
  waterStation: [number, number, number];
  canteenZone: [number, number, number];
  stockpileZone: [number, number, number];
  mixerPad: [number, number, number];
  craneBase: [number, number, number];
  suvParking: [number, number, number];
} {
  const halfW = project.spec.plotWidthM / 2;
  const halfL = project.spec.plotLengthM / 2;
  return {
    waterStation: [-halfW + 1.4, 0.02, halfL - 1.5],
    canteenZone: [-halfW - 2.6, 0.02, halfL - 4.2],
    stockpileZone: [halfW - 1.6, 0.02, halfL - 1.8],
    mixerPad: [halfW + 3.8, 0.02, halfL - 3.6],
    craneBase: [halfW + 2.4, 0.02, -halfL * 0.25],
    suvParking: [-halfW - 3.2, 0.02, halfL + 4.0],
  };
}

export function getActivePouringSlabElements(
  project: BimProject,
  activeStage: number
): BimElement[] {
  if (activeStage !== 3 && activeStage !== 4) return [];
  const validSlabs = project.elements.filter(
    (e) =>
      e.category === 'slab' &&
      e.shapeProfile !== 'curved_arc' &&
      Math.min(e.dimensions[0], e.dimensions[2]) >= 1.2
  );
  if (validSlabs.length === 0) return [];

  if (activeStage === 3) {
    // Stage 3: Ground RCC + First Suspended Slab centering/pour (or Roof slab on 1-floor buildings)
    const f1Slabs = validSlabs.filter((e) => e.floorLevel === 1);
    if (f1Slabs.length > 0) return f1Slabs;
    return validSlabs.filter((e) => e.floorLevel === 99);
  }

  // Stage 4: Upper floor slabs (F2+) and Terrace/Roof RCC slab
  const upperAndRoof = validSlabs.filter((e) => e.floorLevel >= 2 || e.floorLevel === 99);
  if (upperAndRoof.length > 0) return upperAndRoof;
  return validSlabs.filter((e) => e.floorLevel >= 1);
}

export function getActivePouringColumnElements(
  project: BimProject,
  activeStage: number
): BimElement[] {
  if (activeStage !== 3 && activeStage !== 4) return [];
  const allCols = project.elements.filter(
    (e) => e.category === 'column' && e.dimensions[1] >= 0.8
  );
  if (allCols.length === 0) return [];
  if (activeStage === 3) {
    return allCols.filter((c) => c.floorLevel === 0);
  }
  return allCols.filter((c) => c.floorLevel >= 1 && c.floorLevel < 99);
}

export interface BuildingSimState {
  id: string;
  name: string;
  kind: string;
  cx: number;
  cz: number;
  width: number;
  depth: number;
  floors: number;
  floorH: number;
  wallColor: string;
  roofColor: string;
  pebEnabled: boolean;
  startPct: number;
  endPct: number;
  localProgress: number;
  activeStage: number;
  stageFrac: number;
  subPhase: SlabSubPhase | null;
}

export function getSimultaneousBuildingStates(
  project: BimProject,
  simProgress: number
): BuildingSimState[] {
  const spec = project.spec;
  const isInd = spec.buildingType === 'Industrial Facility';
  const campusCount = isInd
    ? Math.max(0, Math.min(20, Math.round(spec.industrialClusterCount ?? 12)))
    : 0;
  const campusList =
    isInd && campusCount > 0
      ? (spec.industrialCampusBuildings && spec.industrialCampusBuildings.length >= campusCount
          ? spec.industrialCampusBuildings.slice(0, campusCount)
          : createDefaultIndustrialCampus(campusCount, spec.plotWidthM, spec.plotLengthM, spec.floorHeightM))
      : [];

  const mainEnd = campusList.length > 0 ? 86 : 100;
  const mainLocal =
    simProgress >= 100
      ? 100
      : Math.max(0, Math.min(100, (simProgress / Math.max(1, mainEnd)) * 100));
  const mainStage = getActiveSimulationStage(mainLocal);
  const mainStageFrac = getStageProgressFraction(mainLocal, mainStage);
  const mainSubPhase = getSlabSubPhaseStatus(mainLocal).subPhase;

  const states: BuildingSimState[] = [
    {
      id: 'MAIN-BLD',
      name: spec.projectName,
      kind: spec.buildingType,
      cx: 0,
      cz: 0,
      width: Number((spec.plotWidthM * 0.72).toFixed(2)),
      depth: Number((spec.plotLengthM * 0.72).toFixed(2)),
      floors: spec.floorsCount,
      floorH: spec.floorHeightM,
      wallColor: spec.exteriorPaintColor,
      roofColor: spec.roofPaintColor ?? '#94A3B8',
      pebEnabled: Boolean(spec.pebStructure),
      startPct: 0,
      endPct: mainEnd,
      localProgress: Number(mainLocal.toFixed(1)),
      activeStage: mainStage,
      stageFrac: mainStageFrac,
      subPhase: mainSubPhase,
    },
  ];

  campusList.forEach((cb, i) => {
    const bnd = campusBuildingBounds(cb);
    // Staggered overlapping non-linear waves: several blocks mobilize early, others overlap concurrently
    const startPct = Number((3 + (i % 5) * 3.5 + Math.floor(i / 5) * 4).toFixed(1));
    const endPct = Math.min(100, startPct + 72);
    const localProgress =
      simProgress >= 100 || simProgress >= endPct
        ? 100
        : simProgress <= startPct
          ? 0
          : Number((((simProgress - startPct) / Math.max(1, endPct - startPct)) * 100).toFixed(1));
    const activeStage = localProgress <= 0 ? 0 : getActiveSimulationStage(localProgress);
    const stageFrac =
      localProgress <= 0 ? 0 : getStageProgressFraction(localProgress, activeStage);
    const subPhase =
      localProgress <= 0 ? null : getSlabSubPhaseStatus(localProgress).subPhase;

    states.push({
      id: cb.id,
      name: cb.name,
      kind: cb.kind,
      cx: bnd.cx,
      cz: bnd.cz,
      width: bnd.width,
      depth: bnd.depth,
      floors: bnd.floors,
      floorH: bnd.flH,
      wallColor: cb.wallColor,
      roofColor: cb.roofColor,
      pebEnabled: cb.pebEnabled,
      startPct,
      endPct,
      localProgress,
      activeStage,
      stageFrac,
      subPhase,
    });
  });

  return states;
}

export function buildActiveSiteCrew(
  project: BimProject,
  plan: ConstructionPlan,
  activeStage: number,
  simProgress?: number
): SimulatedWorker[] {
  const stageTask =
    plan.stages.find((s) => s.stage === activeStage) ?? plan.stages[0];
  if (!stageTask) return [];

  const tokens = parseCrewSummaryTokens(stageTask.crewSummary, stageTask.crewHeadcount);
  const stageElements = project.elements.filter((e) => e.constructionStage === activeStage);
  const fallbackElements =
    stageElements.length > 0
      ? stageElements
      : project.elements.filter((e) => e.floorLevel >= 0);

  const pouringSlabs = getActivePouringSlabElements(project, activeStage);
  const primaryPourSlab =
    pouringSlabs.length > 0
      ? pouringSlabs[pouringSlabs.length - 1]
      : undefined;

  const stations = getSiteStations(project);
  const slabHeightForFloor = (fl: number) => {
    if (fl < 0) return 0.02;
    if (fl === 0) return 0.45;
    if (fl === 99) return 0.45 + project.spec.floorsCount * project.spec.floorHeightM;
    return 0.45 + fl * project.spec.floorHeightM;
  };

  const workers: SimulatedWorker[] = [];
  let seqIdx = 0;
  let hasEngineer = false;

  for (const token of tokens) {
    const visual = roleVisualSpec(token.label, activeStage);
    if (visual.isEngineer) hasEngineer = true;
    for (let i = 0; i < token.count; i++) {
      const targetEl =
        fallbackElements.length > 0
          ? fallbackElements[(seqIdx * 3 + i) % fallbackElements.length]
          : undefined;

      const angle = ((seqIdx * 137.5) % 360) * (Math.PI / 180);
      const jitterR = 0.65 + (seqIdx % 3) * 0.4;
      let wx = targetEl ? targetEl.position[0] + Math.cos(angle) * jitterR : (seqIdx - 4) * 1.1;
      let wz = targetEl ? targetEl.position[2] + Math.sin(angle) * jitterR : 2.5;
      const clampedX = Math.max(-project.spec.plotWidthM * 0.46, Math.min(project.spec.plotWidthM * 0.46, wx));
      const clampedZ = Math.max(-project.spec.plotLengthM * 0.46, Math.min(project.spec.plotLengthM * 0.46, wz));
      wx = clampedX;
      wz = clampedZ;

      let fl = targetEl ? Math.max(0, targetEl.floorLevel === 99 ? project.spec.floorsCount : targetEl.floorLevel) : 0;
      let wy = activeStage <= 2 ? 0.02 : slabHeightForFloor(Math.min(fl, project.spec.floorsCount - 1));
      let taskDesc = targetEl
        ? `${visual.taskDescription} (${targetEl.name})`
        : visual.taskDescription;
      let targetElementId = targetEl?.bimId;

      // Place Stage 3-4 slab shuttering carpenters, rebar fixers, and concrete pouring masons right on the pouring slab deck / Acro-Prop floor
      if (
        (activeStage === 3 || activeStage === 4) &&
        primaryPourSlab &&
        (visual.action === 'concrete_pouring' ||
          visual.action === 'rebar_tying' ||
          visual.action === 'carpentry_formwork')
      ) {
        const deckSlab = pouringSlabs[seqIdx % pouringSlabs.length] ?? primaryPourSlab;
        const deckW = Math.max(2.0, deckSlab.dimensions[0] * 0.68);
        const deckD = Math.max(2.0, deckSlab.dimensions[2] * 0.68);
        wx = deckSlab.position[0] + Math.cos(angle) * (deckW * 0.36);
        wz = deckSlab.position[2] + Math.sin(angle) * (deckD * 0.36);
        const deckTopY = deckSlab.position[1] + deckSlab.dimensions[1] + 0.02;
        if (visual.action === 'carpentry_formwork' && i % 2 === 1) {
          // Supporting prop carpenter tightening Acro-Prop jacks beneath the active shuttering deck
          const supportFloor =
            deckSlab.floorLevel === 99
              ? Math.max(0, project.spec.floorsCount - 1)
              : Math.max(0, deckSlab.floorLevel - 1);
          fl = supportFloor;
          wy = slabHeightForFloor(supportFloor);
          taskDesc = `Tightening MS Acro-Prop jacks & beam soffit runners (${deckSlab.name})`;
        } else {
          fl = deckSlab.floorLevel;
          wy = deckTopY;
          taskDesc =
            visual.action === 'concrete_pouring'
              ? `Pouring, vibrating & screeding wet M25 concrete on ${deckSlab.name}`
              : visual.action === 'rebar_tying'
                ? `Tying Fe500 TMT top/bottom slab reinforcement mesh (${deckSlab.name})`
                : `Fixing 18mm centering plywood & side edge shuttering (${deckSlab.name})`;
        }
        targetElementId = deckSlab.bimId;
      }

      const patrol: [number, number, number] =
        visual.action === 'carrying_load'
          ? [stations.stockpileZone[0] + (seqIdx % 2 === 0 ? -0.6 : 0.6), 0.02, stations.stockpileZone[2]]
          : visual.isEngineer
            ? [-wx * 0.65, wy, -wz * 0.55]
            : [
                wx + Math.cos(angle + 1.2) * 1.4,
                wy,
                wz + Math.sin(angle + 1.2) * 1.4,
              ];

      const workerName = visual.isEngineer
        ? ENGINEER_NAMES[seqIdx % ENGINEER_NAMES.length]
        : WORKER_NAMES[seqIdx % WORKER_NAMES.length];

      workers.push({
        id: `WRK-S${activeStage}-${String(seqIdx + 1).padStart(2, '0')}`,
        name: workerName,
        role: visual.role,
        trade: visual.trade,
        helmetColor: visual.helmetColor,
        vestColor: visual.vestColor,
        shirtColor: visual.shirtColor,
        isEngineer: visual.isEngineer,
        dailyWageInr: visual.dailyWageInr,
        floorLevel: fl,
        taskDescription: taskDesc,
        toolName: visual.toolName,
        action: visual.action,
        workPos: [Number(wx.toFixed(2)), Number(wy.toFixed(2)), Number(wz.toFixed(2))],
        patrolPos: [
          Number(patrol[0].toFixed(2)),
          Number(patrol[1].toFixed(2)),
          Number(patrol[2].toFixed(2)),
        ],
        targetElementId,
      });
      seqIdx += 1;
    }
  }

  // Ensure a regular Visiting Engineer is always on-site supervising every stage (Stages 3..7 don't always list one in summary)
  if (!hasEngineer) {
    const inspectFloor = activeStage >= 4 ? Math.min(1, project.spec.floorsCount - 1) : 0;
    const ey = activeStage <= 2 ? 0.02 : slabHeightForFloor(inspectFloor);
    workers.push({
      id: `ENG-S${activeStage}-01`,
      name: ENGINEER_NAMES[activeStage % ENGINEER_NAMES.length],
      role: activeStage === 3 || activeStage === 4 ? 'Visiting Structural Engineer' : 'Visiting Site Engineer',
      trade: 'Engineering Audit & QA',
      helmetColor: '#F8FAFC',
      vestColor: '#16A34A',
      shirtColor: '#EFF6FF',
      isEngineer: true,
      dailyWageInr: 2500,
      floorLevel: inspectFloor,
      taskDescription:
        activeStage === 3 || activeStage === 4
          ? 'Checking column stirrups, slab shuttering props, rebar & slump test before pour'
          : 'Regular site inspection — checking scaffold bracing, levels & crew safety',
      toolName: 'BIM Inspection Tablet & Blueprint Roll',
      action: 'engineer_inspecting',
      workPos: [0.8, ey, project.spec.plotLengthM * 0.28],
      patrolPos: [-project.spec.plotWidthM * 0.25, ey, -project.spec.plotLengthM * 0.2],
    });
  }

  // Scaled parallel labour across all simultaneously active campus buildings
  const effectiveSimPct = simProgress ?? Math.min(99, activeStage * 12.5);
  const buildingWaves = getSimultaneousBuildingStates(project, effectiveSimPct);
  const activeCampusWaves = buildingWaves.filter(
    (b) => b.id !== 'MAIN-BLD' && b.localProgress > 0 && b.localProgress < 100 && b.activeStage >= 1
  );
  if (activeCampusWaves.length > 0) {
    const roleHintsByStage: Record<number, string[]> = {
      1: ['Excavation', 'Helpers', 'Engineer'],
      2: ['Masons', 'Bar Benders', 'Helpers'],
      3: ['Carpenters', 'Bar Benders', 'Masons'],
      4: ['Carpenters', 'Bar Benders', 'Masons'],
      5: ['Masons', 'Fitter', 'Helpers'],
      6: ['Plumbers', 'Electricians', 'HVAC'],
      7: ['Painters', 'Tile', 'Carpenters'],
      8: ['Gardeners', 'Helpers', 'Engineer'],
    };
    const perBldgCrew = activeCampusWaves.length <= 6 ? 4 : 3;
    activeCampusWaves.forEach((wave, bIdx) => {
      const hints = roleHintsByStage[wave.activeStage] ?? ['Masons', 'Helpers', 'Carpenters'];
      const workY =
        wave.activeStage <= 2
          ? 0.02
          : wave.activeStage === 3
            ? 0.34
            : 0.34 + Math.min(wave.floors - 1, Math.max(0, wave.activeStage - 3)) * wave.floorH;
      const workFloor =
        wave.activeStage <= 3
          ? 0
          : Math.min(wave.floors - 1, Math.max(1, wave.activeStage - 3));

      for (let k = 0; k < perBldgCrew; k++) {
        const hint = hints[k % hints.length];
        const vis = roleVisualSpec(hint, wave.activeStage);
        const angle = (((bIdx * 5 + k) * 137.5) % 360) * (Math.PI / 180);
        const rx = Math.cos(angle) * Math.min(wave.width * 0.34, 4.2);
        const rz = Math.sin(angle) * Math.min(wave.depth * 0.34, 4.2);
        const wx = Number((wave.cx + rx).toFixed(2));
        const wz = Number((wave.cz + rz).toFixed(2));
        const px = Number((wave.cx + Math.cos(angle + 0.9) * Math.min(wave.width * 0.38, 4.6)).toFixed(2));
        const pz = Number((wave.cz + Math.sin(angle + 0.9) * Math.min(wave.depth * 0.38, 4.6)).toFixed(2));
        const wName = vis.isEngineer
          ? ENGINEER_NAMES[(bIdx + k) % ENGINEER_NAMES.length]
          : WORKER_NAMES[(seqIdx + bIdx * 3 + k) % WORKER_NAMES.length];

        workers.push({
          id: `CMP-${wave.id}-W${k + 1}`,
          name: wName,
          role: `${vis.role} (${wave.name.split(' ')[0]})`,
          trade: vis.trade,
          helmetColor: vis.helmetColor,
          vestColor: vis.vestColor,
          shirtColor: vis.shirtColor,
          isEngineer: vis.isEngineer,
          dailyWageInr: vis.dailyWageInr,
          floorLevel: workFloor,
          taskDescription: `[Parallel Wave · ${wave.name} · S${wave.activeStage} ${Math.round(wave.localProgress)}%] ${vis.taskDescription}`,
          toolName: vis.toolName,
          action: vis.action,
          workPos: [wx, Number(workY.toFixed(2)), wz],
          patrolPos: [px, Number(workY.toFixed(2)), pz],
        });
      }

      if (bIdx % 4 === 0) {
        workers.push({
          id: `CMP-ENG-${wave.id}`,
          name: ENGINEER_NAMES[(bIdx / 4) % ENGINEER_NAMES.length],
          role: 'Parallel Zone Site Engineer',
          trade: 'Multi-Building QA Supervision',
          helmetColor: '#F8FAFC',
          vestColor: '#16A34A',
          shirtColor: '#EFF6FF',
          isEngineer: true,
          dailyWageInr: 2600,
          floorLevel: workFloor,
          taskDescription: `Supervising concurrent multi-building operations across ${wave.name} & neighboring blocks`,
          toolName: 'Laser Total Station & BIM Tablet',
          action: 'engineer_inspecting',
          workPos: [Number((wave.cx + wave.width * 0.42).toFixed(2)), 0.04, Number((wave.cz + wave.depth * 0.45).toFixed(2))],
          patrolPos: [Number((wave.cx - wave.width * 0.42).toFixed(2)), 0.04, Number((wave.cz + wave.depth * 0.48).toFixed(2))],
        });
      }
    });
  }

  return workers;
}
