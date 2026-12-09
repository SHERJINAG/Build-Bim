import type {
  BimElement,
  BimProject,
  ConstructionPlan,
} from './types';
import { SIMULATION_STAGES } from './types';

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
    mixerPad: [halfW + 2.6, 0.02, halfL + 1.8],
    craneBase: [halfW + 2.4, 0.02, -halfL * 0.25],
    suvParking: [-halfW - 2.8, 0.02, halfL + 4.0],
  };
}

export function buildActiveSiteCrew(
  project: BimProject,
  plan: ConstructionPlan,
  activeStage: number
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

      const fl = targetEl ? Math.max(0, targetEl.floorLevel === 99 ? project.spec.floorsCount : targetEl.floorLevel) : 0;
      const wy = activeStage <= 2 ? 0.02 : slabHeightForFloor(Math.min(fl, project.spec.floorsCount - 1));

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
        taskDescription: targetEl
          ? `${visual.taskDescription} (${targetEl.name})`
          : visual.taskDescription,
        toolName: visual.toolName,
        action: visual.action,
        workPos: [Number(wx.toFixed(2)), Number(wy.toFixed(2)), Number(wz.toFixed(2))],
        patrolPos: [
          Number(patrol[0].toFixed(2)),
          Number(patrol[1].toFixed(2)),
          Number(patrol[2].toFixed(2)),
        ],
        targetElementId: targetEl?.bimId,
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
          ? 'Checking column stirrups, slab rebar & cube testing before concrete pour'
          : 'Regular site inspection — checking level benchmarks, progress & crew safety',
      toolName: 'BIM Inspection Tablet & Blueprint Roll',
      action: 'engineer_inspecting',
      workPos: [0.8, ey, project.spec.plotLengthM * 0.28],
      patrolPos: [-project.spec.plotWidthM * 0.25, ey, -project.spec.plotLengthM * 0.2],
    });
  }

  return workers;
}
