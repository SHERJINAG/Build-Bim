import type { BuildingType } from '../bim/types';

export type CompanyId = 'PLAYER' | 'AI-CHOLA' | 'AI-PALLAVA' | 'AI-KONGU';

export type PlotStatus = 'open_tender' | 'constructing' | 'completed';

export type NegotiationConcessionId =
  | 'bim_value_eng'
  | 'penalty_accel'
  | 'extended_dlp'
  | 'retention_relief';

export interface NegotiationConcessionDef {
  id: NegotiationConcessionId;
  label: string;
  shortDesc: string;
  scoreBonus: number;
  costReductionPct: number;
  marginReservePct: number;
  dayOffset: number;
}

export const NEGOTIATION_CONCESSIONS: NegotiationConcessionDef[] = [
  {
    id: 'bim_value_eng',
    label: 'BIM Value-Engineering (-2.5% Cost)',
    shortDesc: 'Clash-free precast rebar & MEP routing lowers cost baseline while boosting technical score.',
    scoreBonus: 2.0,
    costReductionPct: 2.5,
    marginReservePct: 0,
    dayOffset: 0,
  },
  {
    id: 'penalty_accel',
    label: 'Liquidated Damages Guarantee (-6d)',
    shortDesc: 'Contractual penalty clause backing a 6-day faster milestone handover.',
    scoreBonus: 3.5,
    costReductionPct: 0,
    marginReservePct: 0.3,
    dayOffset: -6,
  },
  {
    id: 'extended_dlp',
    label: '24-Month Defect Liability Warranty',
    shortDesc: 'Double standard 12-month structural & waterproofing warranty; sets aside 0.8% reserve.',
    scoreBonus: 5.0,
    costReductionPct: 0,
    marginReservePct: 0.8,
    dayOffset: 0,
  },
  {
    id: 'retention_relief',
    label: 'Deferred 5% Milestone Retention',
    shortDesc: 'Accept 5% security retention holdback until completion in exchange for client trust points.',
    scoreBonus: 3.0,
    costReductionPct: 0,
    marginReservePct: 0.4,
    dayOffset: 0,
  },
];

export interface RivalPastProject {
  id: string;
  projectName: string;
  district: string;
  clientName: string;
  buildingType: BuildingType;
  contractValueInr: number;
  realizedMarginPct: number;
  completionDays: number;
  qualityRating: number;
  completedLabel: string;
}

export interface CompanyBidRecord {
  id: string;
  day: number;
  plotId: string;
  plotName: string;
  bidAmountInr: number;
  marginPct: number;
  proposedDays: number;
  discountVsBudgetPct: number;
  outcome: 'leading' | 'outbid' | 'won' | 'lost' | 'withdrawn' | 'negotiating';
  note: string;
}

export interface CityCompanyProfile {
  id: CompanyId;
  name: string;
  shortName: string;
  tagline: string;
  accentColor: string;
  startingCashInr: number;
  cashInr: number;
  netProfitInr: number;
  debtReserveInr: number;
  reputation: number; // 0..100
  completedCount: number;
  activeCount: number;
  floorMarginPct: number;
  speedFactor: number;
  aggressivenessIndex: number; // 0..100 real-time competitive aggression
  stanceLabel: string;
  avgBidDiscountPct: number;
  bidsSubmitted: number;
  bidsWon: number;
  specialtyTypes: BuildingType[];
  pastProjects: RivalPastProject[];
  bidHistory: CompanyBidRecord[];
}

export interface CompanyFinancialHealth {
  liquidityRatio: number;
  activeBacklogInr: number;
  burnRatePerDayInr: number;
  roiPct: number;
  winRatePct: number;
  solvencyStatus: 'Strong' | 'Balanced' | 'Stretched' | 'Under-Bidding Risk';
}

export interface TenderWeights {
  price: number; // e.g. 0.55
  rep: number; // e.g. 0.25
  speed: number; // e.g. 0.20
}

export interface CityPlot {
  id: string;
  name: string;
  district: string;
  clientName: string;
  buildingType: BuildingType;
  presetId: string;
  center: [number, number]; // [x, z] in city coords
  size: [number, number]; // [widthM, depthM]
  floors: number;
  baseCostInr: number;
  budgetCapInr: number;
  baseDays: number;
  minReputation: number;
  weights: TenderWeights;
  status: PlotStatus;
  ownerId: CompanyId | null;
  awardedBidInr: number | null;
  awardedDays: number | null;
  constructionPct: number; // 0..100
  tenderTimerSec: number; // counts down while open_tender
  maxTenderTimerSec: number;
  settled: boolean;
  proactiveBidStage?: number; // 0..3 live AI bidding progress
  liveAiBids?: TenderBidEntry[];
}

export interface CityLandmark {
  id: string;
  name: string;
  kind: 'railway_station' | 'market_shop' | 'tea_stall' | 'hardware_depot' | 'village_hut' | 'bus_stop';
  x: number;
  z: number;
  width: number;
  depth: number;
  rotationY: number;
  signText: string;
  signSubtext: string;
  color: string;
}

export interface CityCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  kind: 'landmark' | 'plot_fence' | 'tree';
}

export interface TenderBidEntry {
  companyId: CompanyId;
  companyName: string;
  accentColor: string;
  bidAmountInr: number;
  marginPct: number;
  proposedDays: number;
  reputation: number;
  priceScore: number;
  repScore: number;
  speedScore: number;
  totalScore: number;
  statusNote: string;
  withdrawn: boolean;
}

export interface ActiveAuctionState {
  plotId: string;
  round: number; // 1..3
  maxRounds: number;
  phase: 'bidding' | 'negotiation' | 'awarded';
  negotiationRound: number;
  selectedConcessions: NegotiationConcessionId[];
  negotiationBonusScore: number;
  rivalNegotiationNote: string | null;
  playerMarginPct: number;
  playerDays: number;
  bids: TenderBidEntry[];
  feedLog: string[];
  resolvedWinnerId: CompanyId | null;
}

export interface CityGameState {
  day: number;
  timeSec: number;
  simSpeed: 1 | 2 | 5;
  gameOutcome: 'ongoing' | 'victory' | 'defeat';
  outcomeReason: string | null;
  companies: Record<CompanyId, CityCompanyProfile>;
  plots: CityPlot[];
  eventLog: string[];
}

export const CITY_GAME_STORAGE_KEY = 'namma_infra_empire_save_v2';

export const CITY_ROAD_COORDS = {
  ewRoadsZ: [-62, 0, 62] as const,
  nsRoadsX: [-62, 62] as const,
  roadWidthM: 11,
  sidewalkWidthM: 1.8,
  worldBoundM: 132,
};

export const CITY_LANDMARKS: CityLandmark[] = [
  {
    id: 'LM-TAMBARAM-STN',
    name: 'Tambaram Suburban Railway Station',
    kind: 'railway_station',
    x: -94,
    z: 36,
    width: 26,
    depth: 13,
    rotationY: Math.PI / 2,
    signText: 'TAMBARAM JN RAILWAY',
    signSubtext: 'SOUTHERN RAILWAY · PF 1-4',
    color: '#D97706',
  },
  {
    id: 'LM-SARAVANA-TEA',
    name: 'Saravana Filter Coffee & Tea Stall',
    kind: 'tea_stall',
    x: -14,
    z: -15,
    width: 7.5,
    depth: 5.5,
    rotationY: 0,
    signText: 'SARAVANA TEA & TIFFIN',
    signSubtext: 'FRESH FILTER COFFEE · 24 HRS',
    color: '#0D9488',
  },
  {
    id: 'LM-MURUGAN-HW',
    name: 'Murugan TMT Steel & Cement Depot',
    kind: 'hardware_depot',
    x: 16,
    z: -16,
    width: 11,
    depth: 7,
    rotationY: 0,
    signText: 'MURUGAN HARDWARE & TMT',
    signSubtext: 'FE550 STEEL · ULTRA TECH · SAND',
    color: '#DC2626',
  },
  {
    id: 'LM-TNAGAR-MARKET',
    name: 'Pondy Bazaar Textile & Veg Market',
    kind: 'market_shop',
    x: 0,
    z: -86,
    width: 18,
    depth: 9,
    rotationY: 0,
    signText: 'PONDY BAZAAR MARKET',
    signSubtext: 'GROCERIES · SILKS · PROVISION',
    color: '#7C3AED',
  },
  {
    id: 'LM-KANCHI-VILLAGE-1',
    name: 'Kovalam Village Panchayat & Homes',
    kind: 'village_hut',
    x: -96,
    z: -32,
    width: 10,
    depth: 8,
    rotationY: Math.PI / 2,
    signText: 'KOVALAM GRAMA SABHA',
    signSubtext: 'HERITAGE VILLAGE CLUSTER',
    color: '#B45309',
  },
  {
    id: 'LM-MTC-STOP',
    name: 'Guindy Arterial Bus Shelter',
    kind: 'bus_stop',
    x: 12,
    z: 14,
    width: 7,
    depth: 3.2,
    rotationY: Math.PI,
    signText: 'MTC GUINDY BUS BAY',
    signSubtext: 'ROUTE 21G · 570 · S12',
    color: '#0284C7',
  },
];

export function createInitialCompanies(playerName = 'Kaveri Builders & Infra'): Record<CompanyId, CityCompanyProfile> {
  return {
    PLAYER: {
      id: 'PLAYER',
      name: playerName,
      shortName: playerName.split(' ')[0] || 'Kaveri',
      tagline: 'Your Enterprise · Precision BIM Execution',
      accentColor: '#2563EB',
      startingCashInr: 85_00_000,
      cashInr: 85_00_000,
      netProfitInr: 0,
      debtReserveInr: 12_00_000,
      reputation: 26,
      completedCount: 0,
      activeCount: 0,
      floorMarginPct: 2,
      speedFactor: 1.0,
      aggressivenessIndex: 54,
      stanceLabel: 'Precision BIM Challenger',
      avgBidDiscountPct: 8.5,
      bidsSubmitted: 0,
      bidsWon: 0,
      specialtyTypes: ['Residential House', 'Apartment Block', 'Commercial Complex', 'Hospital', 'Industrial Facility'],
      pastProjects: [
        {
          id: 'HIST-PL-1',
          projectName: 'Adyar Boutique Villa',
          district: 'Adyar Shastri Nagar',
          clientName: 'N. Subramanian Trust',
          buildingType: 'Residential House',
          contractValueInr: 44_50_000,
          realizedMarginPct: 9.8,
          completionDays: 88,
          qualityRating: 4.6,
          completedLabel: 'Pre-Campaign',
        },
        {
          id: 'HIST-PL-2',
          projectName: 'Mylapore Clinic Fit-Out',
          district: 'Mylapore East',
          clientName: 'Sankara Diagnostics',
          buildingType: 'Commercial Complex',
          contractValueInr: 62_00_000,
          realizedMarginPct: 8.4,
          completionDays: 105,
          qualityRating: 4.5,
          completedLabel: 'Pre-Campaign',
        },
      ],
      bidHistory: [],
    },
    'AI-CHOLA': {
      id: 'AI-CHOLA',
      name: 'Chola Infra Corp',
      shortName: 'Chola Infra',
      tagline: 'Aggressive Low-Cost Civil Contractor',
      accentColor: '#EA580C',
      startingCashInr: 1_20_00_000,
      cashInr: 1_20_00_000,
      netProfitInr: 0,
      debtReserveInr: 22_00_000,
      reputation: 28,
      completedCount: 0,
      activeCount: 0,
      floorMarginPct: 3.8,
      speedFactor: 0.96,
      aggressivenessIndex: 84,
      stanceLabel: 'Price Hawk',
      avgBidDiscountPct: 12.4,
      bidsSubmitted: 9,
      bidsWon: 4,
      specialtyTypes: ['Residential House', 'Commercial Complex', 'Apartment Block'],
      pastProjects: [
        {
          id: 'HIST-CH-1',
          projectName: 'Velachery High-Street Arcade',
          district: 'Velachery Bypass',
          clientName: 'Saravana Retail Holdings',
          buildingType: 'Commercial Complex',
          contractValueInr: 1_12_00_000,
          realizedMarginPct: 4.9,
          completionDays: 138,
          qualityRating: 4.1,
          completedLabel: 'Pre-Campaign',
        },
        {
          id: 'HIST-CH-2',
          projectName: 'Porur G+3 Stilt Residences',
          district: 'Porur Trunk Road',
          clientName: 'Porur Metro Enclave',
          buildingType: 'Apartment Block',
          contractValueInr: 1_48_00_000,
          realizedMarginPct: 5.4,
          completionDays: 194,
          qualityRating: 4.0,
          completedLabel: 'Pre-Campaign',
        },
        {
          id: 'HIST-CH-3',
          projectName: 'Chromepet Compact Duplexes',
          district: 'Chromepet GST',
          clientName: 'Raghavan Estates',
          buildingType: 'Residential House',
          contractValueInr: 51_00_000,
          realizedMarginPct: 4.2,
          completionDays: 91,
          qualityRating: 4.2,
          completedLabel: 'Pre-Campaign',
        },
      ],
      bidHistory: [],
    },
    'AI-PALLAVA': {
      id: 'AI-PALLAVA',
      name: 'Pallava Engineering Ltd.',
      shortName: 'Pallava Engg',
      tagline: 'High-Rep Institutional & Healthcare Giant',
      accentColor: '#0284C7',
      startingCashInr: 2_10_00_000,
      cashInr: 2_10_00_000,
      netProfitInr: 0,
      debtReserveInr: 45_00_000,
      reputation: 52,
      completedCount: 0,
      activeCount: 0,
      floorMarginPct: 7.2,
      speedFactor: 0.94,
      aggressivenessIndex: 48,
      stanceLabel: 'Institutional Premium',
      avgBidDiscountPct: 6.2,
      bidsSubmitted: 8,
      bidsWon: 5,
      specialtyTypes: ['Hospital', 'Office Building', 'Apartment Block'],
      pastProjects: [
        {
          id: 'HIST-PA-1',
          projectName: 'Adyar Heart & Trauma Pavilion',
          district: 'Adyar Canal Bank',
          clientName: 'Apollo-Metro Care',
          buildingType: 'Hospital',
          contractValueInr: 2_65_00_000,
          realizedMarginPct: 11.4,
          completionDays: 240,
          qualityRating: 4.9,
          completedLabel: 'Pre-Campaign',
        },
        {
          id: 'HIST-PA-2',
          projectName: 'Tidel Park North Annex',
          district: 'Taramani OMR',
          clientName: 'Ascendas TN IT Parks',
          buildingType: 'Office Building',
          contractValueInr: 3_18_00_000,
          realizedMarginPct: 10.6,
          completionDays: 266,
          qualityRating: 4.8,
          completedLabel: 'Pre-Campaign',
        },
        {
          id: 'HIST-PA-3',
          projectName: 'Nungambakkam Diplomat Towers',
          district: 'Nungambakkam High Rd',
          clientName: 'Sterling Realty',
          buildingType: 'Apartment Block',
          contractValueInr: 1_92_00_000,
          realizedMarginPct: 9.9,
          completionDays: 198,
          qualityRating: 4.7,
          completedLabel: 'Pre-Campaign',
        },
      ],
      bidHistory: [],
    },
    'AI-KONGU': {
      id: 'AI-KONGU',
      name: 'Kongu Industrial Works',
      shortName: 'Kongu Works',
      tagline: 'Fast-Track PEB & Factory Specialists',
      accentColor: '#16A34A',
      startingCashInr: 1_75_00_000,
      cashInr: 1_75_00_000,
      netProfitInr: 0,
      debtReserveInr: 32_00_000,
      reputation: 40,
      completedCount: 0,
      activeCount: 0,
      floorMarginPct: 5.0,
      speedFactor: 0.85,
      aggressivenessIndex: 72,
      stanceLabel: 'Fast-Track Blitz',
      avgBidDiscountPct: 9.8,
      bidsSubmitted: 11,
      bidsWon: 6,
      specialtyTypes: ['Industrial Facility', 'Commercial Complex', 'Office Building'],
      pastProjects: [
        {
          id: 'HIST-KO-1',
          projectName: 'Hosur EV Battery Assembly Bay',
          district: 'Hosur SIPCOT Phase II',
          clientName: 'E-Drive Mobility India',
          buildingType: 'Industrial Facility',
          contractValueInr: 4_85_00_000,
          realizedMarginPct: 8.8,
          completionDays: 268,
          qualityRating: 4.7,
          completedLabel: 'Pre-Campaign',
        },
        {
          id: 'HIST-KO-2',
          projectName: 'Oragadam Logistics Cold Hub',
          district: 'Oragadam Industrial Belt',
          clientName: 'Coromandel Freight',
          buildingType: 'Industrial Facility',
          contractValueInr: 3_40_00_000,
          realizedMarginPct: 7.5,
          completionDays: 224,
          qualityRating: 4.5,
          completedLabel: 'Pre-Campaign',
        },
        {
          id: 'HIST-KO-3',
          projectName: 'Ambattur IT Hardware Mart',
          district: 'Ambattur Industrial Estate',
          clientName: 'Sidco Tech Consortium',
          buildingType: 'Commercial Complex',
          contractValueInr: 1_24_00_000,
          realizedMarginPct: 7.9,
          completionDays: 122,
          qualityRating: 4.4,
          completedLabel: 'Pre-Campaign',
        },
      ],
      bidHistory: [],
    },
  };
}

export function createInitialCityPlots(): CityPlot[] {
  return [
    {
      id: 'PLOT-ANNA',
      name: 'Anna Nagar G+1 Residence',
      district: 'Anna Nagar West',
      clientName: 'Dr.Sundaramoorthy Family Trust',
      buildingType: 'Residential House',
      presetId: 'house-chettinad-courtyard',
      center: [-31, -33],
      size: [14, 18],
      floors: 2,
      baseCostInr: 48_00_000,
      budgetCapInr: 58_00_000,
      baseDays: 95,
      minReputation: 0,
      weights: { price: 0.72, rep: 0.12, speed: 0.16 },
      status: 'open_tender',
      ownerId: null,
      awardedBidInr: null,
      awardedDays: null,
      constructionPct: 0,
      tenderTimerSec: 120,
      maxTenderTimerSec: 120,
      settled: false,
      proactiveBidStage: 0,
      liveAiBids: [],
    },
    {
      id: 'PLOT-TNAGAR',
      name: 'T. Nagar Retail & Commercial Plaza',
      district: 'T. Nagar Bazaar Road',
      clientName: 'Madurai Silks Retail Ventures',
      buildingType: 'Commercial Complex',
      presetId: 'comm-shopping-mall-arcade',
      center: [31, -33],
      size: [16, 20],
      floors: 3,
      baseCostInr: 96_00_000,
      budgetCapInr: 1_18_00_000,
      baseDays: 145,
      minReputation: 15,
      weights: { price: 0.56, rep: 0.24, speed: 0.20 },
      status: 'open_tender',
      ownerId: null,
      awardedBidInr: null,
      awardedDays: null,
      constructionPct: 0,
      tenderTimerSec: 185,
      maxTenderTimerSec: 185,
      settled: false,
      proactiveBidStage: 0,
      liveAiBids: [],
    },
    {
      id: 'PLOT-TAMBARAM',
      name: 'Tambaram Station Heights',
      district: 'Tambaram East',
      clientName: 'Metro Rail Transit Housing Co.',
      buildingType: 'Apartment Block',
      presetId: 'apt-boutique-stilt-4floor',
      center: [-31, 31],
      size: [18, 22],
      floors: 4,
      baseCostInr: 1_55_00_000,
      budgetCapInr: 1_88_00_000,
      baseDays: 205,
      minReputation: 20,
      weights: { price: 0.54, rep: 0.26, speed: 0.20 },
      status: 'open_tender',
      ownerId: null,
      awardedBidInr: null,
      awardedDays: null,
      constructionPct: 0,
      tenderTimerSec: 235,
      maxTenderTimerSec: 235,
      settled: false,
      proactiveBidStage: 0,
      liveAiBids: [],
    },
    {
      id: 'PLOT-GUINDY',
      name: 'Guindy Multi-Specialty Hospital',
      district: 'Guindy Medical Corridor',
      clientName: 'Cauvery HealthCare Directorate',
      buildingType: 'Hospital',
      presetId: 'hosp-multispecialty-medical',
      center: [31, 31],
      size: [20, 24],
      floors: 3,
      baseCostInr: 2_28_00_000,
      budgetCapInr: 2_82_00_000,
      baseDays: 255,
      minReputation: 28,
      weights: { price: 0.44, rep: 0.36, speed: 0.20 },
      status: 'open_tender',
      ownerId: null,
      awardedBidInr: null,
      awardedDays: null,
      constructionPct: 0,
      tenderTimerSec: 285,
      maxTenderTimerSec: 285,
      settled: false,
      proactiveBidStage: 0,
      liveAiBids: [],
    },
    {
      id: 'PLOT-OMR',
      name: 'OMR IT Corridor Corporate Tower',
      district: 'Sholinganallur OMR',
      clientName: 'Tidel Infotech Parks Ltd.',
      buildingType: 'Office Building',
      presetId: 'comm-it-glass-techpark',
      center: [94, -33],
      size: [20, 24],
      floors: 4,
      baseCostInr: 2_85_00_000,
      budgetCapInr: 3_48_00_000,
      baseDays: 280,
      minReputation: 34,
      weights: { price: 0.48, rep: 0.32, speed: 0.20 },
      status: 'open_tender',
      ownerId: null,
      awardedBidInr: null,
      awardedDays: null,
      constructionPct: 0,
      tenderTimerSec: 340,
      maxTenderTimerSec: 340,
      settled: false,
      proactiveBidStage: 0,
      liveAiBids: [],
    },
    {
      id: 'PLOT-SRIPER',
      name: 'Sriperumbudur Auto & PEB Hub',
      district: 'SIPCOT Industrial Estate',
      clientName: 'TN Industrial Investment Corp.',
      buildingType: 'Industrial Facility',
      presetId: 'ind-precision-cnc-plant',
      center: [94, 31],
      size: [26, 28],
      floors: 2,
      baseCostInr: 4_65_00_000,
      budgetCapInr: 5_75_00_000,
      baseDays: 315,
      minReputation: 42,
      weights: { price: 0.50, rep: 0.25, speed: 0.25 },
      status: 'open_tender',
      ownerId: null,
      awardedBidInr: null,
      awardedDays: null,
      constructionPct: 0,
      tenderTimerSec: 400,
      maxTenderTimerSec: 400,
      settled: false,
      proactiveBidStage: 0,
      liveAiBids: [],
    },
  ];
}

export function createInitialCityGameState(playerName = 'Kaveri Builders & Infra'): CityGameState {
  const companies = createInitialCompanies(playerName);
  const plots = createInitialCityPlots();
  const baseState: CityGameState = {
    day: 1,
    timeSec: 0,
    simSpeed: 1,
    gameOutcome: 'ongoing',
    outcomeReason: null,
    companies,
    plots,
    eventLog: [
      '6 TN tenders open — AI rivals Chola, Pallava & Kongu are preparing opening bids.',
      'Drive SUV [F] or click AI Rivals to inspect competitor health & portfolios.',
    ],
  };

  // Seed Stage 1 live AI bids immediately on Anna Nagar & T. Nagar so rivals are visibly active Day 1
  return seedOpeningProactiveBids(baseState);
}

function generateAiBidForStage(
  ai: CityCompanyProfile,
  plot: CityPlot,
  stage: number
): Omit<TenderBidEntry, 'priceScore' | 'repScore' | 'speedScore' | 'totalScore'> {
  const hasSpecialty = ai.specialtyTypes.includes(plot.buildingType);
  const stageTrim = stage === 1 ? 0 : stage === 2 ? 1.8 : 3.2;
  const activePenalty = ai.activeCount * 0.9;
  const rawMargin = ai.floorMarginPct + (hasSpecialty ? 4.2 : 6.8) - stageTrim + activePenalty;
  const marginPct = Math.max(ai.floorMarginPct, Number(rawMargin.toFixed(1)));
  const bidAmt = Math.round(plot.baseCostInr * (1 + marginPct / 100));
  const speedFloor = Math.round(plot.baseDays * (hasSpecialty ? Math.max(0.75, ai.speedFactor - 0.04) : 0.92));
  const stageDaysTrim = stage >= 2 && hasSpecialty ? 0.96 : 1.0;
  const days = Math.max(
    speedFloor,
    Math.round(plot.baseDays * (hasSpecialty ? ai.speedFactor : 1.0) * stageDaysTrim)
  );
  const note =
    stage === 1
      ? hasSpecialty
        ? 'Domain specialist · Opening live bid'
        : 'Opening competitive tender bid'
      : stage === 2
        ? `Mid-tender revision (${marginPct}% / ${days}d)`
        : `Final closing push (${marginPct}% margin)`;

  return {
    companyId: ai.id,
    companyName: ai.name,
    accentColor: ai.accentColor,
    bidAmountInr: bidAmt,
    marginPct,
    proposedDays: days,
    reputation: ai.reputation,
    statusNote: note,
    withdrawn: false,
  };
}

function seedOpeningProactiveBids(state: CityGameState): CityGameState {
  const aiIds: CompanyId[] = ['AI-CHOLA', 'AI-PALLAVA', 'AI-KONGU'];
  const nextCompanies = { ...state.companies };
  const nextPlots = state.plots.map((plot, idx) => {
    if (idx > 1) return plot; // Seed first 2 plots at Day 1
    const raw = aiIds.map((aiId) => generateAiBidForStage(nextCompanies[aiId], plot, 1));
    const scored = scoreBidsQCBS(raw, plot);
    const leaderId = scored[0]?.companyId;

    for (const entry of scored) {
      const comp = nextCompanies[entry.companyId];
      const discountVsBudget = Number(
        (((plot.budgetCapInr - entry.bidAmountInr) / Math.max(1, plot.budgetCapInr)) * 100).toFixed(1)
      );
      nextCompanies[entry.companyId] = {
        ...comp,
        bidsSubmitted: comp.bidsSubmitted + 1,
        avgBidDiscountPct: Number(((comp.avgBidDiscountPct * 2 + discountVsBudget) / 3).toFixed(1)),
        bidHistory: [
          {
            id: `BID-${plot.id}-${entry.companyId}-S1`,
            day: state.day,
            plotId: plot.id,
            plotName: plot.name,
            bidAmountInr: entry.bidAmountInr,
            marginPct: entry.marginPct,
            proposedDays: entry.proposedDays,
            discountVsBudgetPct: discountVsBudget,
            outcome: entry.companyId === leaderId ? ('leading' as const) : ('outbid' as const),
            note: entry.statusNote,
          },
          ...comp.bidHistory,
        ].slice(0, 14),
      };
    }

    return {
      ...plot,
      proactiveBidStage: 1,
      liveAiBids: scored,
    };
  });

  return {
    ...state,
    companies: nextCompanies,
    plots: nextPlots,
  };
}

export function computeCompanyFinancialHealth(
  company: CityCompanyProfile,
  plots: CityPlot[]
): CompanyFinancialHealth {
  const activePlots = plots.filter((p) => p.ownerId === company.id && p.status === 'constructing');
  const activeBacklogInr = activePlots.reduce(
    (sum, p) => sum + Math.round((p.awardedBidInr ?? p.baseCostInr) * (1 - p.constructionPct / 100)),
    0
  );
  const remainingCostObligation = activePlots.reduce(
    (sum, p) => sum + Math.round(p.baseCostInr * (1 - p.constructionPct / 100)),
    0
  );
  const burnRatePerDayInr = activePlots.reduce((sum, p) => {
    const pctPerDay = (100 / Math.max(28, p.baseDays * 0.24)) * (1 / company.speedFactor) * 24;
    return sum + Math.round((p.baseCostInr * Math.min(100, pctPerDay)) / 100);
  }, 0);

  const denominator = Math.max(25_00_000, remainingCostObligation);
  const liquidityRatio = Number((Math.max(0, company.cashInr + company.debtReserveInr) / denominator).toFixed(2));
  const roiPct = Number(((company.netProfitInr / Math.max(1, company.startingCashInr)) * 100).toFixed(1));
  const winRatePct =
    company.bidsSubmitted > 0 ? Math.round((company.bidsWon / company.bidsSubmitted) * 100) : 0;

  let solvencyStatus: CompanyFinancialHealth['solvencyStatus'] = 'Balanced';
  if (company.cashInr < 12_00_000 || liquidityRatio < 0.75) {
    solvencyStatus = 'Under-Bidding Risk';
  } else if (liquidityRatio < 1.25 || company.activeCount >= 2) {
    solvencyStatus = 'Stretched';
  } else if (liquidityRatio >= 2.1 && company.cashInr >= company.startingCashInr * 0.85) {
    solvencyStatus = 'Strong';
  }

  return {
    liquidityRatio,
    activeBacklogInr,
    burnRatePerDayInr,
    roiPct,
    winRatePct,
    solvencyStatus,
  };
}

export function buildCityColliders(plots: CityPlot[]): CityCollider[] {
  const boxes: CityCollider[] = [];
  for (const lm of CITY_LANDMARKS) {
    const hw = (lm.rotationY ? lm.depth : lm.width) * 0.5;
    const hd = (lm.rotationY ? lm.width : lm.depth) * 0.5;
    boxes.push({
      id: lm.id,
      minX: lm.x - hw - 0.5,
      maxX: lm.x + hw + 0.5,
      minZ: lm.z - hd - 0.5,
      maxZ: lm.z + hd + 0.5,
      kind: 'landmark',
    });
  }
  for (const pl of plots) {
    // Only solid collision inside the inner building core when constructed/constructing so player can walk around perimeter apron
    if (pl.status !== 'open_tender' && pl.constructionPct >= 15) {
      const hw = pl.size[0] * 0.36;
      const hd = pl.size[1] * 0.36;
      boxes.push({
        id: `COL-${pl.id}`,
        minX: pl.center[0] - hw,
        maxX: pl.center[0] + hw,
        minZ: pl.center[1] - hd,
        maxZ: pl.center[1] + hd,
        kind: 'plot_fence',
      });
    }
  }
  return boxes;
}

export function formatInrCompact(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_00_00_000) {
    return `${sign}₹${(abs / 1_00_00_000).toFixed(2)} Cr`;
  }
  if (abs >= 1_00_000) {
    return `${sign}₹${(abs / 1_00_000).toFixed(1)} L`;
  }
  return `${sign}₹${Math.round(abs).toLocaleString('en-IN')}`;
}

export function scoreBidsQCBS(
  rawBids: Omit<TenderBidEntry, 'priceScore' | 'repScore' | 'speedScore' | 'totalScore'>[],
  plot: CityPlot,
  playerBonusScore = 0
): TenderBidEntry[] {
  const active = rawBids.filter((b) => !b.withdrawn);
  const lowestPrice = active.length > 0
    ? Math.min(...active.map((b) => b.bidAmountInr))
    : plot.baseCostInr;
  const fastestDays = active.length > 0
    ? Math.min(...active.map((b) => b.proposedDays))
    : plot.baseDays;
  const topRep = Math.max(40, ...active.map((b) => b.reputation));

  const scored = rawBids.map((b) => {
    if (b.withdrawn) {
      return {
        ...b,
        priceScore: 0,
        repScore: 0,
        speedScore: 0,
        totalScore: 0,
      };
    }
    const overBudgetPenalty =
      b.bidAmountInr > plot.budgetCapInr
        ? Math.max(0.25, 1 - (b.bidAmountInr - plot.budgetCapInr) / plot.budgetCapInr)
        : 1;
    const priceScore = Number(
      (Math.min(100, (lowestPrice / Math.max(1, b.bidAmountInr)) * 100) * overBudgetPenalty).toFixed(1)
    );
    const repScore = Number(
      Math.min(100, (b.reputation / Math.max(1, topRep)) * 100).toFixed(1)
    );
    const speedScore = Number(
      Math.min(100, (fastestDays / Math.max(1, b.proposedDays)) * 100).toFixed(1)
    );
    const bonus = b.companyId === 'PLAYER' ? playerBonusScore : 0;
    const totalScore = Number(
      (
        priceScore * plot.weights.price +
        repScore * plot.weights.rep +
        speedScore * plot.weights.speed +
        bonus
      ).toFixed(1)
    );
    return { ...b, priceScore, repScore, speedScore, totalScore };
  });

  scored.sort((a, b) => b.totalScore - a.totalScore);
  return scored;
}

export function createAuctionForPlot(
  state: CityGameState,
  plotId: string
): ActiveAuctionState {
  const plot = state.plots.find((p) => p.id === plotId) ?? state.plots[0];
  const player = state.companies.PLAYER;
  const aiIds: CompanyId[] = ['AI-CHOLA', 'AI-PALLAVA', 'AI-KONGU'];

  const initialPlayerMargin = 11.5;
  const initialPlayerDays = plot.baseDays;
  const playerBidAmt = Math.round(plot.baseCostInr * (1 + initialPlayerMargin / 100));

  const entries: Omit<TenderBidEntry, 'priceScore' | 'repScore' | 'speedScore' | 'totalScore'>[] = [
    {
      companyId: 'PLAYER',
      companyName: player.name,
      accentColor: player.accentColor,
      bidAmountInr: playerBidAmt,
      marginPct: initialPlayerMargin,
      proposedDays: initialPlayerDays,
      reputation: player.reputation,
      statusNote: 'Opening tender offer (editable)',
      withdrawn: false,
    },
  ];

  const liveMap = new Map((plot.liveAiBids ?? []).map((b) => [b.companyId, b]));

  for (const aiId of aiIds) {
    const existingLive = liveMap.get(aiId);
    if (existingLive) {
      entries.push({
        companyId: existingLive.companyId,
        companyName: existingLive.companyName,
        accentColor: existingLive.accentColor,
        bidAmountInr: existingLive.bidAmountInr,
        marginPct: existingLive.marginPct,
        proposedDays: existingLive.proposedDays,
        reputation: state.companies[aiId].reputation,
        statusNote: existingLive.statusNote,
        withdrawn: existingLive.withdrawn,
      });
    } else {
      entries.push(generateAiBidForStage(state.companies[aiId], plot, 1));
    }
  }

  return {
    plotId: plot.id,
    round: 1,
    maxRounds: 3,
    phase: 'bidding',
    negotiationRound: 0,
    selectedConcessions: [],
    negotiationBonusScore: 0,
    rivalNegotiationNote: null,
    playerMarginPct: initialPlayerMargin,
    playerDays: initialPlayerDays,
    bids: scoreBidsQCBS(entries, plot),
    feedLog: [
      `Round 1/3 Open for ${plot.name} (Est. Cost ${formatInrCompact(plot.baseCostInr)}, Cap ${formatInrCompact(plot.budgetCapInr)}).`,
      'Submit your bid or enter Negotiation Stage to propose counter-offers and concessions.',
    ],
    resolvedWinnerId: null,
  };
}

export function stepAuctionWithPlayerBid(
  state: CityGameState,
  auction: ActiveAuctionState,
  playerMarginPct: number,
  playerDays: number,
  finalizeNow = false
): ActiveAuctionState {
  const plot = state.plots.find((p) => p.id === auction.plotId);
  if (!plot || auction.resolvedWinnerId) return auction;

  const clampedMargin = Math.max(-5, Math.min(35, Number(playerMarginPct.toFixed(1))));
  const minAllowedDays = Math.round(plot.baseDays * 0.72);
  const maxAllowedDays = Math.round(plot.baseDays * 1.35);
  const clampedDays = Math.max(minAllowedDays, Math.min(maxAllowedDays, Math.round(playerDays)));
  const playerBidAmt = Math.round(plot.baseCostInr * (1 + clampedMargin / 100));

  const nextFeed = [...auction.feedLog];
  const player = state.companies.PLAYER;

  const updatedRaw = auction.bids.map((entry) => {
    if (entry.companyId !== 'PLAYER') {
      return { ...entry };
    }
    return {
      ...entry,
      bidAmountInr: playerBidAmt,
      marginPct: clampedMargin,
      proposedDays: clampedDays,
      reputation: player.reputation,
      statusNote:
        clampedMargin < 0
          ? `Loss-leader bid (${clampedMargin}%)`
          : `Bid submitted at ${clampedMargin}% margin`,
      withdrawn: false,
    };
  });

  const provisional = scoreBidsQCBS(updatedRaw, plot, auction.negotiationBonusScore);
  const leaderId = provisional[0]?.companyId;
  const leaderScore = provisional[0]?.totalScore ?? 0;

  const reactedRaw = provisional.map((entry) => {
    if (entry.companyId === 'PLAYER' || entry.withdrawn) return entry;
    const ai = state.companies[entry.companyId];
    const hasSpec = ai.specialtyTypes.includes(plot.buildingType);

    if (entry.companyId === leaderId) {
      return {
        ...entry,
        statusNote: 'Currently #1 · Holding price firm',
      };
    }

    const gap = leaderScore - entry.totalScore;
    if (gap > 18 && entry.marginPct <= ai.floorMarginPct + 0.4) {
      nextFeed.unshift(`${ai.shortName} declined further cuts (margin floor reached) & withdrew.`);
      return {
        ...entry,
        withdrawn: true,
        statusNote: 'Withdrawn (below cost floor)',
      };
    }

    const cutPct = hasSpec ? 2.8 : 1.9;
    const targetMargin = Math.max(ai.floorMarginPct, Number((entry.marginPct - cutPct).toFixed(1)));
    const newAmt = Math.round(plot.baseCostInr * (1 + targetMargin / 100));
    const speedFloor = Math.round(plot.baseDays * (hasSpec ? Math.max(0.75, ai.speedFactor - 0.06) : 0.9));
    const newDays =
      entry.proposedDays > speedFloor && gap > 2.5
        ? Math.max(speedFloor, Math.round(entry.proposedDays * 0.95))
        : entry.proposedDays;

    const changed = targetMargin < entry.marginPct || newDays < entry.proposedDays;
    if (changed) {
      nextFeed.unshift(
        `${ai.shortName} counter-bid: ${formatInrCompact(newAmt)} (${targetMargin}% margin, ${newDays}d).`
      );
    }

    return {
      ...entry,
      bidAmountInr: newAmt,
      marginPct: targetMargin,
      proposedDays: newDays,
      statusNote: changed
        ? `Counter-bid ${targetMargin}% / ${newDays}d`
        : `Holding firm at floor (${targetMargin}%)`,
    };
  });

  const finalScored = scoreBidsQCBS(reactedRaw, plot, auction.negotiationBonusScore);
  const nextRound = Math.min(auction.maxRounds, auction.round + 1);
  const shouldResolve = finalizeNow || auction.round >= auction.maxRounds;
  const winnerId = shouldResolve ? (finalScored.find((b) => !b.withdrawn)?.companyId ?? 'PLAYER') : null;

  if (winnerId) {
    const winEntry = finalScored.find((b) => b.companyId === winnerId);
    nextFeed.unshift(
      `AWARDED: ${winEntry?.companyName} won ${plot.name} at ${formatInrCompact(winEntry?.bidAmountInr ?? plot.baseCostInr)}!`
    );
  }

  return {
    ...auction,
    plotId: plot.id,
    round: shouldResolve ? auction.round : nextRound,
    phase: winnerId ? 'awarded' : auction.phase,
    playerMarginPct: clampedMargin,
    playerDays: clampedDays,
    bids: finalScored,
    feedLog: nextFeed.slice(0, 12),
    resolvedWinnerId: winnerId,
  };
}

export function enterAuctionNegotiation(
  state: CityGameState,
  auction: ActiveAuctionState
): ActiveAuctionState {
  if (auction.resolvedWinnerId) return auction;
  const plot = state.plots.find((p) => p.id === auction.plotId);
  const topAi = auction.bids.find((b) => b.companyId !== 'PLAYER' && !b.withdrawn);
  const introLine = topAi
    ? `Negotiation Table opened vs ${topAi.companyName} (${formatInrCompact(topAi.bidAmountInr)}, ${topAi.proposedDays}d) for ${plot?.name ?? 'plot'}.`
    : `Final Client Evaluation Board Negotiation opened for ${plot?.name ?? 'plot'}.`;

  return {
    ...auction,
    phase: 'negotiation',
    negotiationRound: Math.max(1, auction.negotiationRound),
    feedLog: [introLine, ...auction.feedLog].slice(0, 12),
  };
}

export interface NegotiationOfferInput {
  marginPct: number;
  proposedDays: number;
  concessions: NegotiationConcessionId[];
  finalizeNow?: boolean;
}

export function computeEffectiveConcessionMetrics(
  baseCostInr: number,
  marginPct: number,
  proposedDays: number,
  concessions: NegotiationConcessionId[],
  minDays: number
): {
  effectiveBaseCostInr: number;
  effectiveBidInr: number;
  effectiveDays: number;
  scoreBonus: number;
  reserveDeductionPct: number;
} {
  let costCutPct = 0;
  let scoreBonus = 0;
  let reservePct = 0;
  let dayOffset = 0;

  for (const id of concessions) {
    const def = NEGOTIATION_CONCESSIONS.find((c) => c.id === id);
    if (!def) continue;
    costCutPct += def.costReductionPct;
    scoreBonus += def.scoreBonus;
    reservePct += def.marginReservePct;
    dayOffset += def.dayOffset;
  }

  const effectiveBaseCostInr = Math.round(baseCostInr * (1 - costCutPct / 100));
  const effectiveBidInr = Math.round(effectiveBaseCostInr * (1 + marginPct / 100));
  const effectiveDays = Math.max(minDays, Math.round(proposedDays + dayOffset));

  return {
    effectiveBaseCostInr,
    effectiveBidInr,
    effectiveDays,
    scoreBonus: Number(scoreBonus.toFixed(1)),
    reserveDeductionPct: Number(reservePct.toFixed(1)),
  };
}

export function submitNegotiationCounterOffer(
  state: CityGameState,
  auction: ActiveAuctionState,
  offer: NegotiationOfferInput
): ActiveAuctionState {
  const plot = state.plots.find((p) => p.id === auction.plotId);
  if (!plot || auction.resolvedWinnerId) return auction;

  const minAllowedDays = Math.round(plot.baseDays * 0.68);
  const maxAllowedDays = Math.round(plot.baseDays * 1.30);
  const clampedMargin = Math.max(-5, Math.min(35, Number(offer.marginPct.toFixed(1))));
  const clampedDays = Math.max(minAllowedDays, Math.min(maxAllowedDays, Math.round(offer.proposedDays)));

  const metrics = computeEffectiveConcessionMetrics(
    plot.baseCostInr,
    clampedMargin,
    clampedDays,
    offer.concessions,
    minAllowedDays
  );

  const player = state.companies.PLAYER;
  const concessionLabel =
    offer.concessions.length > 0
      ? `${offer.concessions.length} concession${offer.concessions.length > 1 ? 's' : ''} (+${metrics.scoreBonus} QCBS)`
      : 'Price/time counter-offer';

  const updatedRaw = auction.bids.map((entry) => {
    if (entry.companyId !== 'PLAYER') return { ...entry };
    return {
      ...entry,
      bidAmountInr: metrics.effectiveBidInr,
      marginPct: clampedMargin,
      proposedDays: metrics.effectiveDays,
      reputation: player.reputation,
      statusNote: `Counter-offer: ${concessionLabel}`,
      withdrawn: false,
    };
  });

  const provisional = scoreBidsQCBS(updatedRaw, plot, metrics.scoreBonus);
  const playerScored = provisional.find((b) => b.companyId === 'PLAYER');
  const nextFeed = [...auction.feedLog];
  nextFeed.unshift(
    `Your Counter-Offer: ${formatInrCompact(metrics.effectiveBidInr)} · ${metrics.effectiveDays}d · ${concessionLabel}.`
  );

  let rivalNote = 'AI competitors conceded the technical & commercial lead.';

  // Top AI competitor attempts final negotiation counter-response within floor margin
  const reactedRaw = provisional.map((entry) => {
    if (entry.companyId === 'PLAYER' || entry.withdrawn) return entry;
    const ai = state.companies[entry.companyId];
    const playerScore = playerScored?.totalScore ?? 0;

    if (entry.totalScore > playerScore + 1.2) {
      rivalNote = `${ai.shortName} holds a ${Number((entry.totalScore - playerScore).toFixed(1))} pt lead and refuses extra concessions.`;
      return {
        ...entry,
        statusNote: 'Holding #1 at negotiation table',
      };
    }

    const gap = playerScore - entry.totalScore;
    const roomLeft = Number((entry.marginPct - ai.floorMarginPct).toFixed(1));

    if (roomLeft >= 0.8 && gap <= 9.5) {
      const trim = Math.min(roomLeft, 1.6);
      const newMargin = Number((entry.marginPct - trim).toFixed(1));
      const newAmt = Math.round(plot.baseCostInr * (1 + newMargin / 100));
      const newDays = Math.max(Math.round(plot.baseDays * 0.78), entry.proposedDays - 2);
      rivalNote = `${ai.shortName} countered with -${trim.toFixed(1)}% price cut (${formatInrCompact(newAmt)}) & ${newDays}d.`;
      nextFeed.unshift(`Negotiation Reply: ${rivalNote}`);
      return {
        ...entry,
        bidAmountInr: newAmt,
        marginPct: newMargin,
        proposedDays: newDays,
        statusNote: `Final counter: ${newMargin}% / ${newDays}d`,
      };
    }

    if (gap > 11 && roomLeft < 0.6) {
      const msg = `${ai.shortName} declined your concession terms (floor ${ai.floorMarginPct}% reached) & exited.`;
      nextFeed.unshift(msg);
      return {
        ...entry,
        withdrawn: true,
        statusNote: 'Exited negotiation table',
      };
    }

    return {
      ...entry,
      statusNote: `At floor (${entry.marginPct}%), cannot match concessions`,
    };
  });

  const finalScored = scoreBidsQCBS(reactedRaw, plot, metrics.scoreBonus);
  const finalizeNow = Boolean(offer.finalizeNow);
  const winnerId = finalizeNow ? (finalScored.find((b) => !b.withdrawn)?.companyId ?? 'PLAYER') : null;

  if (winnerId) {
    const winEntry = finalScored.find((b) => b.companyId === winnerId);
    nextFeed.unshift(
      `NEGOTIATED AWARD: ${winEntry?.companyName} signed contract at ${formatInrCompact(winEntry?.bidAmountInr ?? plot.baseCostInr)}!`
    );
  }

  return {
    ...auction,
    phase: winnerId ? 'awarded' : 'negotiation',
    negotiationRound: auction.negotiationRound + 1,
    selectedConcessions: offer.concessions,
    negotiationBonusScore: metrics.scoreBonus,
    rivalNegotiationNote: rivalNote,
    playerMarginPct: clampedMargin,
    playerDays: clampedDays,
    bids: finalScored,
    feedLog: nextFeed.slice(0, 12),
    resolvedWinnerId: winnerId,
  };
}

export function applyAwardToCityState(
  state: CityGameState,
  plotId: string,
  winnerId: CompanyId,
  awardedBidInr: number,
  awardedDays: number,
  allBids?: TenderBidEntry[]
): CityGameState {
  const plot = state.plots.find((p) => p.id === plotId);
  if (!plot || plot.status !== 'open_tender') return state;

  const mobilizationAdvance = Math.round(awardedBidInr * 0.2);
  const nextCompanies = { ...state.companies };
  const winner = nextCompanies[winnerId];
  const discountPct = Number(
    (((plot.budgetCapInr - awardedBidInr) / Math.max(1, plot.budgetCapInr)) * 100).toFixed(1)
  );
  const winMarginPct = Number((((awardedBidInr - plot.baseCostInr) / Math.max(1, plot.baseCostInr)) * 100).toFixed(1));

  nextCompanies[winnerId] = {
    ...winner,
    cashInr: winner.cashInr + mobilizationAdvance,
    activeCount: winner.activeCount + 1,
    bidsSubmitted: winner.bidsSubmitted + 1,
    bidsWon: winner.bidsWon + 1,
    avgBidDiscountPct: Number(((winner.avgBidDiscountPct * 2 + discountPct) / 3).toFixed(1)),
    bidHistory: [
      {
        id: `AWD-${plot.id}-${winnerId}-${state.day}`,
        day: state.day,
        plotId: plot.id,
        plotName: plot.name,
        bidAmountInr: awardedBidInr,
        marginPct: winMarginPct,
        proposedDays: awardedDays,
        discountVsBudgetPct: discountPct,
        outcome: 'won' as const,
        note: 'Contract awarded & mobilized',
      },
      ...winner.bidHistory,
    ].slice(0, 14),
  };

  if (allBids && allBids.length > 0) {
    for (const entry of allBids) {
      if (entry.companyId === winnerId) continue;
      const comp = nextCompanies[entry.companyId];
      const dPct = Number(
        (((plot.budgetCapInr - entry.bidAmountInr) / Math.max(1, plot.budgetCapInr)) * 100).toFixed(1)
      );
      nextCompanies[entry.companyId] = {
        ...comp,
        bidsSubmitted: comp.bidsSubmitted + 1,
        bidHistory: [
          {
            id: `LOS-${plot.id}-${entry.companyId}-${state.day}`,
            day: state.day,
            plotId: plot.id,
            plotName: plot.name,
            bidAmountInr: entry.bidAmountInr,
            marginPct: entry.marginPct,
            proposedDays: entry.proposedDays,
            discountVsBudgetPct: dPct,
            outcome: entry.withdrawn ? ('withdrawn' as const) : ('lost' as const),
            note: entry.statusNote,
          },
          ...comp.bidHistory,
        ].slice(0, 14),
      };
    }
  }

  const nextPlots = state.plots.map((p) =>
    p.id === plotId
      ? {
          ...p,
          status: 'constructing' as PlotStatus,
          ownerId: winnerId,
          awardedBidInr,
          awardedDays,
          constructionPct: 4,
        }
      : p
  );

  const note =
    winnerId === 'PLAYER'
      ? `WON TENDER: ${plot.name}! +${formatInrCompact(mobilizationAdvance)} mobilization advance credited.`
      : `${winner.shortName} won ${plot.name} (${formatInrCompact(awardedBidInr)}) & began site work.`;

  return {
    ...state,
    companies: nextCompanies,
    plots: nextPlots,
    eventLog: [note, ...state.eventLog].slice(0, 14),
  };
}

export function advanceCityWorldSimulation(
  state: CityGameState,
  dtSec: number
): CityGameState {
  if (state.gameOutcome !== 'ongoing') return state;
  const scaledDt = Math.max(0, Math.min(0.25, dtSec)) * state.simSpeed;
  if (scaledDt <= 0) return state;

  let nextCompanies = { ...state.companies };
  const nextLogs = [...state.eventLog];
  const nextTime = state.timeSec + scaledDt;
  const nextDay = 1 + Math.floor(nextTime / 24);
  const aiIds: CompanyId[] = ['AI-CHOLA', 'AI-PALLAVA', 'AI-KONGU'];

  const updatedPlots: CityPlot[] = state.plots.map((p) => ({
    ...p,
    liveAiBids: p.liveAiBids ? [...p.liveAiBids] : [],
  }));

  for (let i = 0; i < updatedPlots.length; i++) {
    const plot = updatedPlots[i];

    // 1. Open Tender Countdown -> Proactive AI competitive bidding stages + AI auto-award on expiration
    if (plot.status === 'open_tender') {
      plot.tenderTimerSec = Math.max(0, plot.tenderTimerSec - scaledDt);
      const remFrac = plot.tenderTimerSec / Math.max(1, plot.maxTenderTimerSec);
      const curStage = plot.proactiveBidStage ?? 0;

      const targetStage = remFrac <= 0.28 ? 3 : remFrac <= 0.62 ? 2 : remFrac <= 0.92 ? 1 : 0;
      if (targetStage > curStage && plot.tenderTimerSec > 0) {
        plot.proactiveBidStage = targetStage;
        const rawAi = aiIds.map((aiId) => generateAiBidForStage(nextCompanies[aiId], plot, targetStage));
        const scoredAi = scoreBidsQCBS(rawAi, plot);
        plot.liveAiBids = scoredAi;

        const leader = scoredAi[0];
        if (leader) {
          for (const entry of scoredAi) {
            const comp = nextCompanies[entry.companyId];
            const discountVsBudget = Number(
              (((plot.budgetCapInr - entry.bidAmountInr) / Math.max(1, plot.budgetCapInr)) * 100).toFixed(1)
            );
            const aggrDelta = targetStage === 2 ? 2 : targetStage === 3 ? 3 : 1;
            const nextAggr = Math.min(98, Math.max(25, comp.aggressivenessIndex + (entry.companyId === leader.companyId ? 1 : aggrDelta)));

            nextCompanies[entry.companyId] = {
              ...comp,
              aggressivenessIndex: nextAggr,
              bidsSubmitted: comp.bidsSubmitted + 1,
              avgBidDiscountPct: Number(((comp.avgBidDiscountPct * 3 + discountVsBudget) / 4).toFixed(1)),
              bidHistory: [
                {
                  id: `LIVE-${plot.id}-${entry.companyId}-S${targetStage}-${nextDay}`,
                  day: nextDay,
                  plotId: plot.id,
                  plotName: plot.name,
                  bidAmountInr: entry.bidAmountInr,
                  marginPct: entry.marginPct,
                  proposedDays: entry.proposedDays,
                  discountVsBudgetPct: discountVsBudget,
                  outcome: entry.companyId === leader.companyId ? ('leading' as const) : ('outbid' as const),
                  note: entry.statusNote,
                },
                ...comp.bidHistory,
              ].slice(0, 14),
            };
          }

          nextLogs.unshift(
            `AI Bid Update: ${nextCompanies[leader.companyId].shortName} leads ${plot.name} at ${formatInrCompact(leader.bidAmountInr)} (${leader.proposedDays}d).`
          );
        }
      }

      if (plot.tenderTimerSec <= 0) {
        let winnerEntry = (plot.liveAiBids ?? []).find((b) => !b.withdrawn);
        let bestAiId: CompanyId = winnerEntry?.companyId ?? 'AI-CHOLA';

        if (!winnerEntry) {
          bestAiId = aiIds.reduce((best, id) => {
            const comp = nextCompanies[id];
            const specMatch = comp.specialtyTypes.includes(plot.buildingType) ? 18 : 0;
            const score = comp.reputation + specMatch - comp.activeCount * 12;
            const bestComp = nextCompanies[best];
            const bestScore =
              bestComp.reputation +
              (bestComp.specialtyTypes.includes(plot.buildingType) ? 18 : 0) -
              bestComp.activeCount * 12;
            return score > bestScore ? id : best;
          }, 'AI-CHOLA' as CompanyId);
        }

        const aiComp = nextCompanies[bestAiId];
        const aiMargin = winnerEntry?.marginPct ?? aiComp.floorMarginPct + 3.5;
        const aiBid = winnerEntry?.bidAmountInr ?? Math.round(plot.baseCostInr * (1 + aiMargin / 100));
        const aiDays = winnerEntry?.proposedDays ?? Math.round(plot.baseDays * aiComp.speedFactor);

        plot.status = 'constructing';
        plot.ownerId = bestAiId;
        plot.awardedBidInr = aiBid;
        plot.awardedDays = aiDays;
        plot.constructionPct = 5;

        const dPct = Number((((plot.budgetCapInr - aiBid) / Math.max(1, plot.budgetCapInr)) * 100).toFixed(1));
        nextCompanies[bestAiId] = {
          ...aiComp,
          cashInr: aiComp.cashInr + Math.round(aiBid * 0.2),
          activeCount: aiComp.activeCount + 1,
          bidsWon: aiComp.bidsWon + 1,
          bidHistory: [
            {
              id: `EXP-${plot.id}-${bestAiId}-${nextDay}`,
              day: nextDay,
              plotId: plot.id,
              plotName: plot.name,
              bidAmountInr: aiBid,
              marginPct: aiMargin,
              proposedDays: aiDays,
              discountVsBudgetPct: dPct,
              outcome: 'won' as const,
              note: 'Won uncontested / timer expiry',
            },
            ...aiComp.bidHistory,
          ].slice(0, 14),
        };
        nextLogs.unshift(`Tender expired: ${aiComp.shortName} won ${plot.name} & started construction!`);
      }
      continue;
    }

    // 2. Constructing plots advance smoothly based on contractor speed
    if (plot.status === 'constructing' && plot.ownerId) {
      const owner = nextCompanies[plot.ownerId];
      const pctPerSec = (100 / Math.max(28, plot.baseDays * 0.24)) * (1 / owner.speedFactor);
      const prevPct = plot.constructionPct;
      plot.constructionPct = Math.min(100, Number((plot.constructionPct + pctPerSec * scaledDt).toFixed(2)));
      const deltaFrac = (plot.constructionPct - prevPct) / 100;

      if (deltaFrac > 0) {
        nextCompanies[plot.ownerId] = {
          ...owner,
          cashInr: Math.round(owner.cashInr - plot.baseCostInr * deltaFrac),
        };
      }

      if (plot.constructionPct >= 100 && !plot.settled) {
        plot.status = 'completed';
        plot.settled = true;
        const bidTotal = plot.awardedBidInr ?? plot.baseCostInr;
        const finalBalancePayout = Math.round(bidTotal * 0.8);
        const netProfit = Math.round(bidTotal - plot.baseCostInr);
        const realizedMarginPct = Number(((netProfit / Math.max(1, plot.baseCostInr)) * 100).toFixed(1));
        const repGain = plot.buildingType === 'Industrial Facility' ? 20 : plot.buildingType === 'Hospital' ? 16 : 11;
        const freshOwner = nextCompanies[plot.ownerId];

        const completedProject: RivalPastProject = {
          id: `DONE-${plot.id}-${nextDay}`,
          projectName: plot.name,
          district: plot.district,
          clientName: plot.clientName,
          buildingType: plot.buildingType,
          contractValueInr: bidTotal,
          realizedMarginPct,
          completionDays: plot.awardedDays ?? plot.baseDays,
          qualityRating: Number(Math.min(5, 4.2 + freshOwner.reputation / 140).toFixed(1)),
          completedLabel: `Day ${nextDay}`,
        };

        nextCompanies[plot.ownerId] = {
          ...freshOwner,
          cashInr: freshOwner.cashInr + finalBalancePayout,
          netProfitInr: freshOwner.netProfitInr + netProfit,
          reputation: Math.min(100, freshOwner.reputation + repGain),
          completedCount: freshOwner.completedCount + 1,
          activeCount: Math.max(0, freshOwner.activeCount - 1),
          pastProjects: [completedProject, ...freshOwner.pastProjects],
        };

        nextLogs.unshift(
          `COMPLETED: ${freshOwner.shortName} handed over ${plot.name} (Net ${formatInrCompact(netProfit)}, +${repGain} Rep).`
        );
      }
    }
  }

  // 3. Evaluate Victory or Defeat
  let gameOutcome: CityGameState['gameOutcome'] = 'ongoing';
  let outcomeReason: string | null = null;
  const player = nextCompanies.PLAYER;

  if (player.cashInr < -5_00_000) {
    gameOutcome = 'defeat';
    outcomeReason = 'Working capital depleted below -₹5.0 L insolvency limit from aggressive under-bidding.';
  } else if (updatedPlots.every((p) => p.status === 'completed')) {
    const ranked = getLeaderboard(nextCompanies, updatedPlots);
    if (ranked[0]?.company.id === 'PLAYER') {
      gameOutcome = 'victory';
      outcomeReason = `You topped the Chennai–Sriperumbudur Construction League with ${player.completedCount} completed projects and ${formatInrCompact(player.netProfitInr)} net profit!`;
    } else {
      gameOutcome = 'defeat';
      outcomeReason = `${ranked[0]?.company.name} captured city market dominance ahead of your firm. Beat their score on your next campaign!`;
    }
  }

  return {
    day: nextDay,
    timeSec: nextTime,
    simSpeed: state.simSpeed,
    gameOutcome,
    outcomeReason,
    companies: nextCompanies,
    plots: updatedPlots,
    eventLog: nextLogs.slice(0, 14),
  };
}

export interface LeaderboardEntry {
  rank: number;
  company: CityCompanyProfile;
  portfolioValueInr: number;
  compositePowerScore: number;
}

export function getLeaderboard(
  companies: Record<CompanyId, CityCompanyProfile>,
  plots: CityPlot[]
): LeaderboardEntry[] {
  const list = Object.values(companies).map((comp) => {
    const ownedValue = plots
      .filter((p) => p.ownerId === comp.id)
      .reduce((s, p) => s + (p.awardedBidInr ?? p.baseCostInr) * (p.constructionPct / 100), 0);
    const portfolioValueInr = Math.round(comp.cashInr + ownedValue);
    const compositePowerScore = Math.round(
      comp.completedCount * 1000 + comp.reputation * 25 + ownedValue / 100_000
    );
    return {
      rank: 1,
      company: comp,
      portfolioValueInr,
      compositePowerScore,
    };
  });

  list.sort((a, b) => b.compositePowerScore - a.compositePowerScore);
  return list.map((item, idx) => ({ ...item, rank: idx + 1 }));
}
