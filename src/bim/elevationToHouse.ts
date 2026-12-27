import type {
  BuildingType,
  CeilingVersionStyle,
  DesignPackageTier,
  ElevationVersionStyle,
  FacadeStyle,
  FloorPlanConfig,
  FootprintStyle,
  ProjectSpec,
  RoofStyle,
  WallMaterialType,
} from './types';
import { createDefaultFloorConfigs, getDefaultProjectSpec } from './generator';
import { feetToMeters } from './units';

export interface ElevationAnalysisResult {
  architecturalTitle: string;
  buildingType: 'Residential House' | 'Modern Villa' | 'Apartment Block' | 'Commercial Complex';
  floorsCount: number;
  estimatedPlotWidthFt: number;
  estimatedPlotLengthFt: number;
  roofStyle: RoofStyle;
  facadeStyle: FacadeStyle;
  footprintStyle: FootprintStyle;
  ceilingStyle: CeilingVersionStyle;
  elevationStyle: ElevationVersionStyle;
  wallMaterial: WallMaterialType;
  bedrooms: number;
  bathrooms: number;
  hasParkingPorch: boolean;
  hasFrontBalcony: boolean;
  hasCurvedElements: boolean;
  exteriorPaintHex: string;
  accentPaintHex: string;
  roofPaintHex: string;
  trimColorHex: string;
  windowFrameHex: string;
  compoundWallHex: string;
  interiorTier: DesignPackageTier;
  exteriorTier: DesignPackageTier;
  summaryNotes: string;
  detectedFeatures: string[];
}

export const ELEVATION_ANALYSIS_JSON_SCHEMA = {
  type: 'object',
  properties: {
    architecturalTitle: { type: 'string' },
    buildingType: {
      type: 'string',
      enum: ['Residential House', 'Modern Villa', 'Apartment Block', 'Commercial Complex'],
    },
    floorsCount: { type: 'integer' },
    estimatedPlotWidthFt: { type: 'number' },
    estimatedPlotLengthFt: { type: 'number' },
    roofStyle: {
      type: 'string',
      enum: ['Flat Terrace', 'Sloped Tile', 'Pergola Hybrid', 'Industrial Truss'],
    },
    facadeStyle: {
      type: 'string',
      enum: [
        'Contemporary Curved',
        'Traditional Chettinad',
        'Kerala Courtyard',
        'Minimalist Glass',
        'Mediterranean Arch',
        'Industrial Cladding',
      ],
    },
    footprintStyle: {
      type: 'string',
      enum: [
        'rect',
        'l_shape',
        'u_courtyard',
        'stepped_terrace',
        'cantilever_shift',
        'verandah_wrap',
        'atrium_rotunda',
      ],
    },
    ceilingStyle: {
      type: 'string',
      enum: [
        'coffered_grid',
        'slat_baffle',
        'curved_wave',
        'floating_tray',
        'vaulted_rafter',
        'acoustic_baffle',
      ],
    },
    elevationStyle: {
      type: 'string',
      enum: [
        'fluted_brise_soleil',
        'floating_frame_portal',
        'heritage_jaali_arch',
        'diagonal_kinetic_fins',
        'curtain_diagrid_glass',
        'tropical_breezeblock',
      ],
    },
    wallMaterial: {
      type: 'string',
      enum: ['Clay Brick', 'AAC Block', 'Solid Concrete Block', 'Aerocon Panel'],
    },
    bedrooms: { type: 'integer' },
    bathrooms: { type: 'integer' },
    hasParkingPorch: { type: 'boolean' },
    hasFrontBalcony: { type: 'boolean' },
    hasCurvedElements: { type: 'boolean' },
    exteriorPaintHex: { type: 'string' },
    accentPaintHex: { type: 'string' },
    roofPaintHex: { type: 'string' },
    trimColorHex: { type: 'string' },
    windowFrameHex: { type: 'string' },
    compoundWallHex: { type: 'string' },
    interiorTier: { type: 'string', enum: ['Normal', 'Premium', 'Ultra'] },
    exteriorTier: { type: 'string', enum: ['Normal', 'Premium', 'Ultra'] },
    summaryNotes: { type: 'string' },
    detectedFeatures: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: [
    'architecturalTitle',
    'buildingType',
    'floorsCount',
    'estimatedPlotWidthFt',
    'estimatedPlotLengthFt',
    'roofStyle',
    'facadeStyle',
    'footprintStyle',
    'ceilingStyle',
    'elevationStyle',
    'exteriorPaintHex',
    'accentPaintHex',
    'summaryNotes',
  ],
} as const;

const HEX_RE = /^#[0-9A-Fa-f]{6}$/;

function safeHex(val: unknown, fallback: string): string {
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (HEX_RE.test(trimmed)) return trimmed.toUpperCase();
  }
  return fallback;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

const VALID_CEILING_STYLES: CeilingVersionStyle[] = [
  'coffered_grid',
  'slat_baffle',
  'curved_wave',
  'floating_tray',
  'vaulted_rafter',
  'acoustic_baffle',
];

const VALID_ELEVATION_STYLES: ElevationVersionStyle[] = [
  'fluted_brise_soleil',
  'floating_frame_portal',
  'heritage_jaali_arch',
  'diagonal_kinetic_fins',
  'curtain_diagrid_glass',
  'tropical_breezeblock',
];

const VALID_FOOTPRINTS: FootprintStyle[] = [
  'rect',
  'l_shape',
  'u_courtyard',
  'stepped_terrace',
  'cantilever_shift',
  'verandah_wrap',
  'atrium_rotunda',
];

const VALID_FACADES: FacadeStyle[] = [
  'Contemporary Curved',
  'Traditional Chettinad',
  'Kerala Courtyard',
  'Minimalist Glass',
  'Mediterranean Arch',
  'Industrial Cladding',
];

const VALID_ROOFS: RoofStyle[] = ['Flat Terrace', 'Sloped Tile', 'Pergola Hybrid', 'Industrial Truss'];

export function normalizeElevationAnalysis(
  raw: Partial<ElevationAnalysisResult>
): ElevationAnalysisResult {
  const bType: ElevationAnalysisResult['buildingType'] =
    raw.buildingType === 'Modern Villa' ||
    raw.buildingType === 'Apartment Block' ||
    raw.buildingType === 'Commercial Complex'
      ? raw.buildingType
      : 'Residential House';

  const floorsCount = clamp(Math.round(Number(raw.floorsCount) || 2), 1, 4);
  const estimatedPlotWidthFt = clamp(Math.round(Number(raw.estimatedPlotWidthFt) || 35), 24, 75);
  const estimatedPlotLengthFt = clamp(Math.round(Number(raw.estimatedPlotLengthFt) || 50), 34, 100);

  const roofStyle = VALID_ROOFS.includes(raw.roofStyle as RoofStyle)
    ? (raw.roofStyle as RoofStyle)
    : 'Flat Terrace';
  const facadeStyle = VALID_FACADES.includes(raw.facadeStyle as FacadeStyle)
    ? (raw.facadeStyle as FacadeStyle)
    : 'Minimalist Glass';
  const footprintStyle = VALID_FOOTPRINTS.includes(raw.footprintStyle as FootprintStyle)
    ? (raw.footprintStyle as FootprintStyle)
    : floorsCount >= 2
      ? 'cantilever_shift'
      : 'rect';
  const ceilingStyle = VALID_CEILING_STYLES.includes(raw.ceilingStyle as CeilingVersionStyle)
    ? (raw.ceilingStyle as CeilingVersionStyle)
    : roofStyle === 'Sloped Tile'
      ? 'vaulted_rafter'
      : 'coffered_grid';
  const elevationStyle = VALID_ELEVATION_STYLES.includes(raw.elevationStyle as ElevationVersionStyle)
    ? (raw.elevationStyle as ElevationVersionStyle)
    : roofStyle === 'Sloped Tile'
      ? 'heritage_jaali_arch'
      : 'floating_frame_portal';

  const wallMaterial: WallMaterialType =
    raw.wallMaterial === 'Clay Brick' ||
    raw.wallMaterial === 'Solid Concrete Block' ||
    raw.wallMaterial === 'Aerocon Panel'
      ? raw.wallMaterial
      : 'AAC Block';

  const interiorTier: DesignPackageTier =
    raw.interiorTier === 'Ultra' || raw.interiorTier === 'Premium' ? raw.interiorTier : 'Premium';
  const exteriorTier: DesignPackageTier =
    raw.exteriorTier === 'Ultra' || raw.exteriorTier === 'Premium' ? raw.exteriorTier : 'Premium';

  const bedrooms = clamp(Math.round(Number(raw.bedrooms) || (floorsCount >= 2 ? 3 : 2)), 1, 6);
  const bathrooms = clamp(Math.round(Number(raw.bathrooms) || bedrooms), 1, 6);

  return {
    architecturalTitle:
      typeof raw.architecturalTitle === 'string' && raw.architecturalTitle.trim()
        ? raw.architecturalTitle.trim().slice(0, 64)
        : 'Elevation-Matched 3D Residence',
    buildingType: bType,
    floorsCount,
    estimatedPlotWidthFt,
    estimatedPlotLengthFt,
    roofStyle,
    facadeStyle,
    footprintStyle,
    ceilingStyle,
    elevationStyle,
    wallMaterial,
    bedrooms,
    bathrooms,
    hasParkingPorch: raw.hasParkingPorch !== false,
    hasFrontBalcony: raw.hasFrontBalcony !== false,
    hasCurvedElements:
      Boolean(raw.hasCurvedElements) ||
      facadeStyle === 'Contemporary Curved' ||
      elevationStyle === 'diagonal_kinetic_fins' ||
      footprintStyle === 'atrium_rotunda',
    exteriorPaintHex: safeHex(raw.exteriorPaintHex, '#F4EDE4'),
    accentPaintHex: safeHex(raw.accentPaintHex, '#B45339'),
    roofPaintHex: safeHex(raw.roofPaintHex, roofStyle === 'Sloped Tile' ? '#B91C1C' : '#334155'),
    trimColorHex: safeHex(raw.trimColorHex, '#7C2D12'),
    windowFrameHex: safeHex(raw.windowFrameHex, '#1E293B'),
    compoundWallHex: safeHex(raw.compoundWallHex, '#E2E8F0'),
    interiorTier,
    exteriorTier,
    summaryNotes:
      typeof raw.summaryNotes === 'string' && raw.summaryNotes.trim()
        ? raw.summaryNotes.trim()
        : `Reconstructed ${floorsCount}-storey ${facadeStyle} residence with full 3D structure, MEP, EB meter, electric water motor, floor plans & BOQ.`,
    detectedFeatures: Array.isArray(raw.detectedFeatures)
      ? raw.detectedFeatures.filter((s): s is string => typeof s === 'string').slice(0, 10)
      : ['Cantilever Facade', 'Front Porch & Sit-Out', 'Full MEP & BOQ'],
  };
}

export function buildHouseSpecFromElevationAnalysis(
  rawAnalysis: ElevationAnalysisResult,
  baseSpec?: ProjectSpec
): ProjectSpec {
  const analysis = normalizeElevationAnalysis(rawAnalysis);
  const resolvedBase = baseSpec ?? getDefaultProjectSpec(analysis.buildingType);
  const plotWidthM = Number(feetToMeters(analysis.estimatedPlotWidthFt).toFixed(2));
  const plotLengthM = Number(feetToMeters(analysis.estimatedPlotLengthFt).toFixed(2));

  const buildingType: BuildingType = analysis.buildingType;
  const floorConfigs: FloorPlanConfig[] = createDefaultFloorConfigs(
    analysis.floorsCount,
    buildingType
  ).map((fc, idx) => ({
    ...fc,
    slabCoverage: 'Full Slab',
    hasCorridor: idx > 0 || analysis.floorsCount >= 2,
    corridorWidthM: 1.15,
    hasBalcony: idx > 0 && analysis.hasFrontBalcony,
    hasUtility: idx === 0 || idx === analysis.floorsCount - 1,
    slabCutoutLeftPct: 0,
    slabCutoutRightPct: 0,
  }));

  return {
    ...resolvedBase,
    projectName: analysis.architecturalTitle,
    buildingType,
    plotWidthM,
    plotLengthM,
    floorsCount: analysis.floorsCount,
    floorHeightM: buildingType === 'Modern Villa' ? 3.2 : 3.05,
    concreteGrade: analysis.floorsCount >= 3 ? 'M25' : 'M20',
    steelGrade: 'Fe500',
    wallMaterial: analysis.wallMaterial,
    foundationType:
      analysis.floorsCount >= 3 ? 'Pile Foundation' : 'Isolated Footing',
    soilCondition: analysis.floorsCount >= 3 ? 'Soft Soil' : 'Standard Soil',
    roofStyle: analysis.roofStyle,
    facadeStyle: analysis.facadeStyle,
    footprintStyle: analysis.footprintStyle,
    ceilingStyle: analysis.ceilingStyle,
    elevationStyle: analysis.elevationStyle,
    interiorTier: analysis.interiorTier,
    exteriorTier: analysis.exteriorTier,
    archCurveStyle: analysis.hasCurvedElements ? 'Curved Modern' : 'Orthogonal Box',
    exteriorPaintColor: analysis.exteriorPaintHex,
    interiorPaintColor: '#F8FAFC',
    accentPaintColor: analysis.accentPaintHex,
    roofPaintColor: analysis.roofPaintHex,
    trimDoorColor: analysis.trimColorHex,
    compoundWallColor: analysis.compoundWallHex,
    windowFrameColor: analysis.windowFrameHex,
    bedrooms: analysis.bedrooms,
    bathrooms: analysis.bathrooms,
    carParkingSlots: analysis.hasParkingPorch ? (plotWidthM >= 11.5 ? 2 : 1) : 0,
    includeParking: analysis.hasParkingPorch,
    includeBalcony: analysis.hasFrontBalcony,
    includeTerrace: true,
    includeInteriors: true,
    includePlumbing: true,
    includeElectrical: true,
    includeHvac: true,
    includeExterior: true,
    floorConfigs,
    customFloorPlans: undefined,
  };
}
