export type UnitSystem = 'metric' | 'imperial';

import type { CeilingVersionStyle, ElevationVersionStyle } from './ceilingElevationEngine';
export type { CeilingVersionStyle, ElevationVersionStyle };

export type BuildingType =
  | 'Residential House'
  | 'Modern Villa'
  | 'Apartment Block'
  | 'Commercial Complex'
  | 'Office Building'
  | 'Hospital'
  | 'Industrial Facility';

export type DesignPackageTier = 'Normal' | 'Premium' | 'Ultra';

export function supportsPackageTiers(type: BuildingType): boolean {
  return type !== 'Industrial Facility';
}

export interface InteractiveDeviceState {
  lightsOn: boolean;
  fansOn: boolean;
  tvOn: boolean;
  fridgeOpen: boolean;
  kitchenActive: boolean;
  acOn: boolean;
  washingActive: boolean;
}

export const DEFAULT_DEVICE_STATE: InteractiveDeviceState = {
  lightsOn: true,
  fansOn: false,
  tvOn: false,
  fridgeOpen: false,
  kitchenActive: false,
  acOn: false,
  washingActive: false,
};

export type RoofStyle = 'Flat Terrace' | 'Sloped Tile' | 'Pergola Hybrid' | 'Industrial Truss';

export type FootprintStyle =
  | 'rect'
  | 'l_shape'
  | 'u_courtyard'
  | 'stepped_terrace'
  | 'cantilever_shift'
  | 'verandah_wrap'
  | 'atrium_rotunda';

export type FacadeStyle =
  | 'Contemporary Curved'
  | 'Traditional Chettinad'
  | 'Kerala Courtyard'
  | 'Minimalist Glass'
  | 'Mediterranean Arch'
  | 'Industrial Cladding';

export type ZoneCorner =
  | 'Front-Left'
  | 'Front-Right'
  | 'Rear-Left'
  | 'Rear-Right'
  | 'Center-Left'
  | 'Center-Right';

export type WallMaterialType =
  | 'Clay Brick'
  | 'AAC Block'
  | 'Solid Concrete Block'
  | 'Aerocon Panel';

export type SlabCoverage =
  | 'Full Slab'
  | 'Side Mezzanines'
  | 'Mezzanine Left'
  | 'Mezzanine Right'
  | 'Mezzanine Rear'
  | 'No Intermediate Slab';

export type Discipline =
  | 'Architectural'
  | 'Foundation'
  | 'Structural'
  | 'Reinforcement'
  | 'Interior'
  | 'Exterior'
  | 'Plumbing'
  | 'Electrical'
  | 'HVAC';

export type ElementCategory =
  | 'excavation'
  | 'pcc'
  | 'footing'
  | 'pedestal'
  | 'backfill'
  | 'column'
  | 'beam'
  | 'slab'
  | 'lintel'
  | 'stair'
  | 'rebar_cage'
  | 'peb_portal'
  | 'peb_purlin'
  | 'wall'
  | 'aerocon_panel'
  | 'parapet'
  | 'door'
  | 'rolling_shutter'
  | 'window'
  | 'balcony'
  | 'roof'
  | 'sofa'
  | 'bed'
  | 'wardrobe'
  | 'kitchen'
  | 'pantry_counter'
  | 'dining'
  | 'tv_showcase'
  | 'chair'
  | 'fridge'
  | 'washing_machine'
  | 'microwave'
  | 'geyser'
  | 'water_purifier'
  | 'study_desk'
  | 'coffee_table'
  | 'dressing_table'
  | 'shoe_rack'
  | 'wall_shelf'
  | 'reception_desk'
  | 'xray_scanner'
  | 'icu_equipment'
  | 'industrial_machine'
  | 'ceiling_pop'
  | 'curtain'
  | 'facade_louver'
  | 'canopy'
  | 'name_board'
  | 'compound_wall'
  | 'gate'
  | 'car_parking'
  | 'tree'
  | 'street_light'
  | 'tank'
  | 'septic_tank'
  | 'borewell'
  | 'pump'
  | 'toilet'
  | 'urinal'
  | 'shower'
  | 'sink'
  | 'tap'
  | 'pipe_supply'
  | 'pipe_drain'
  | 'pipe_rain'
  | 'db_panel'
  | 'conduit'
  | 'switch_socket'
  | 'light_fixture'
  | 'tube_light'
  | 'fan'
  | 'earthing'
  | 'ac_unit'
  | 'duct'
  | 'diffuser'
  | 'exhaust'
  | 'eb_meter'
  | 'electric_motor';

export type DisciplineViewMode = 'all' | 'plumbing' | 'electrical' | 'mechanical';
export type WalkTourFocus = 'rooms' | 'plumbing' | 'electrical' | 'mechanical';

export interface RebarSpec {
  mainBarDiaMm: number;
  mainBarCount: number;
  stirrupDiaMm: number;
  stirrupSpacingMm: number;
  coverMm: number;
  steelGrade: 'Fe500' | 'Fe550';
}

export type ElementShapeProfile =
  | 'box'
  | 'curved_arc'
  | 'barrel_vault'
  | 'gable_roof'
  | 'cylindrical'
  | 'curved_crest'
  | 'rounded';

export interface BimElement {
  bimId: string;
  name: string;
  discipline: Discipline;
  category: ElementCategory;
  floorLevel: number; // -1 = Foundation, 0 = Ground, 1 = First, 2 = Second, 99 = Terrace
  constructionStage: number; // 1..8
  position: [number, number, number]; // meters, center X/Z, bottom Y (world Y-up)
  dimensions: [number, number, number]; // [width X, height Y, depth Z] in meters
  rotationY: number; // radians
  shapeProfile?: ElementShapeProfile;
  material: string;
  color: string;
  secondaryColor?: string;
  concreteGrade?: 'M10' | 'M20' | 'M25' | 'M30';
  steelGrade?: 'Fe500' | 'Fe550';
  diameterMm?: number;
  routePoints?: [number, number, number][]; // world coords for 3D MEP pipe/duct/conduit routes
  rebarSpec?: RebarSpec;
  cutouts?: Array<{ x: number; z: number; width: number; depth: number }>;
  concealed?: boolean;
  roomLabel?: string;
  notes?: string;
}

export interface RoomZone {
  id: string;
  name: string;
  floorLevel: number;
  x: number; // center X in meters
  z: number; // center Z in meters
  width: number; // meters
  depth: number; // meters
  floorFinish: string;
  fillHex: string;
  isVoid?: boolean;
}

export type CustomRoomKind =
  | 'living'
  | 'kitchen'
  | 'dining'
  | 'bedroom'
  | 'bathroom'
  | 'corridor'
  | 'parking'
  | 'garden'
  | 'balcony'
  | 'staircase'
  | 'study'
  | 'utility'
  | 'office'
  | 'ward';

export interface CustomRoomRect {
  id: string;
  label: string;
  kind: CustomRoomKind;
  x: number; // center X in plot coordinates (meters, 0 = plot center)
  z: number; // center Z in plot coordinates (meters, +Z = front street)
  width: number;
  depth: number;
}

export interface CustomOpeningItem {
  id: string;
  kind: 'door' | 'window' | 'balcony_door' | 'shutter';
  x: number;
  z: number;
  width: number;
  orientation: 'horizontal' | 'vertical';
}

export interface CustomFloorPlan {
  floorLevel: number;
  rooms: CustomRoomRect[];
  openings: CustomOpeningItem[];
}

export interface FloorPlanConfig {
  floorLevel: number; // 0 = Ground, 1 = First, ...
  slabCoverage: SlabCoverage; // Applies to the floor slab at base of this level (for floorLevel >= 1)
  stairZone: ZoneCorner;
  // Upper-floor corridor circulation (enabled by default on 1F & 2F)
  hasCorridor?: boolean;
  corridorWidthM?: number;
  // Residential options
  bedroomsOnFloor: number;
  toiletsOnFloor: number;
  // Industrial / Commercial options
  hasMensToilet: boolean;
  mensToiletZone: ZoneCorner;
  hasWomensToilet: boolean;
  womensToiletZone: ZoneCorner;
  hasPantry: boolean;
  pantryZone: ZoneCorner;
  hasOffice: boolean;
  officeZone: ZoneCorner;
  // Wall material assignment per facade & interior
  extWallFront: WallMaterialType;
  extWallRear: WallMaterialType;
  extWallLeft: WallMaterialType;
  extWallRight: WallMaterialType;
  intWallType: WallMaterialType;
  // Doors & Windows placement
  doorWalls: Array<'Front' | 'Rear' | 'Left' | 'Right'>;
  windowWalls: Array<'Front' | 'Rear' | 'Left' | 'Right'>;
}

export interface ResidentialPlacementConfig {
  parkingSide: 'Front-Left' | 'Front-Right';
  livingZone: 'Front-Right' | 'Front-Left';
  kitchenZone: 'Rear-Left' | 'Rear-Right' | 'Center-Left' | 'Center-Right';
  masterBedZone: 'Rear-Left' | 'Rear-Right';
  stairZone: 'Rear-Right' | 'Rear-Left' | 'Center-Right' | 'Center-Left';
}

export interface MachineBayConfig {
  enabled: boolean;
  machineName: string;
  zone: 'Center-Left' | 'Center-Right' | 'Rear-Left' | 'Rear-Right';
  widthM: number;
  depthM: number;
  heightM: number; // Can span multiple floors if middle slab is omitted!
}

export type IndustrialCampusBuildingKind =
  | 'peb_factory'
  | 'peb_warehouse'
  | 'canteen'
  | 'hostel_boys'
  | 'hostel_girls'
  | 'admin_rd';

export interface IndustrialCampusBuildingConfig {
  id: string;
  name: string;
  kind: IndustrialCampusBuildingKind;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  floorsCount: number;
  floorHeightM: number;
  pebEnabled: boolean;
  wallColor: string;
  roofColor: string;
}

export interface ProjectSpec {
  projectName: string;
  location: string;
  buildingType: BuildingType;
  modelPresetId?: string;
  footprintStyle?: FootprintStyle;
  facadeStyle?: FacadeStyle;
  plotWidthM: number;
  plotLengthM: number;
  floorsCount: number; // number of habitable floors (e.g. 2 for G+1)
  floorHeightM: number;
  budgetInr: number;
  concreteGrade: 'M20' | 'M25' | 'M30';
  steelGrade: 'Fe500' | 'Fe550';
  wallMaterial: WallMaterialType;
  foundationType: 'Isolated Footing' | 'Combined Footing' | 'Raft Foundation' | 'Pile Foundation';
  soilCondition?: 'Standard Soil' | 'Soft Soil';
  roofStyle: RoofStyle;
  archCurveStyle?: 'Curved Modern' | 'Orthogonal Box';
  ceilingStyle?: CeilingVersionStyle;
  elevationStyle?: ElevationVersionStyle;
  interiorTier?: DesignPackageTier;
  exteriorTier?: DesignPackageTier;
  // Painting & Appearance Palette
  exteriorPaintColor: string;
  interiorPaintColor: string;
  accentPaintColor: string;
  roofPaintColor?: string;
  trimDoorColor?: string;
  compoundWallColor?: string;
  windowFrameColor?: string;
  // Residential parameters
  bedrooms: number;
  bathrooms: number;
  carParkingSlots: number;
  residentialZones: ResidentialPlacementConfig;
  // Industrial / Large-Scale parameters
  floorConfigs: FloorPlanConfig[];
  machineBay: MachineBayConfig;
  pebStructure?: boolean; // Enable Pre-Engineered Building steel portal framing + purlins + BOQ
  industrialClusterCount?: number; // 0..20 industrial estate buildings (default 12 incl. PEB sheds, canteen & college-style hostels)
  industrialCampusBuildings?: IndustrialCampusBuildingConfig[];
  // Custom Drawn 2D Floor Plan -> 3D Override
  customFloorPlans?: CustomFloorPlan[];
  // Discipline toggles
  includeParking: boolean;
  includeBalcony: boolean;
  includeTerrace: boolean;
  includeInteriors: boolean;
  includePlumbing: boolean;
  includeElectrical: boolean;
  includeHvac: boolean;
  includeExterior: boolean;
}

export interface ProjectVersion {
  version: number;
  savedAt: string;
  note: string;
  spec: ProjectSpec;
  elementCount: number;
}

export interface BimProject {
  id: string;
  version: number;
  updatedAt: string;
  spec: ProjectSpec;
  elements: BimElement[];
  rooms: RoomZone[];
  history: ProjectVersion[];
}

export interface QuantityItem {
  id: string;
  category: string;
  discipline: Discipline;
  floor: string;
  description: string;
  formula: string;
  quantity: number;
  unit: string;
  metricQty: number;
  metricUnit: string;
}

export interface BbsRow {
  barMark: string;
  memberGroup: string;
  shape: string;
  barDiaMm: number;
  steelGrade: string;
  numBars: number;
  cutLengthM: number;
  totalLengthM: number;
  unitWeightKgPerM: number;
  totalWeightKg: number;
}

export interface BoqItem {
  itemNo: string;
  section: string;
  description: string;
  specification: string;
  unit: string;
  quantity: number;
  materialRateInr: number;
  labourRateInr: number;
  rateInr: number;
  materialAmountInr: number;
  labourAmountInr: number;
  amountInr: number;
}

export interface LabourRoleRequirement {
  id: string;
  role: string;
  skillLevel: 'Unskilled' | 'Semi-Skilled' | 'Skilled' | 'Supervisor';
  headcount: number;
  manDays: number;
  dailyWageInr: number;
  totalCostInr: number;
  stageNumbers: number[];
}

export interface ConstructionStageTask {
  stage: number;
  stageName: string;
  activity: string;
  predecessor: string;
  durationDays: number;
  startDay: number;
  endDay: number;
  crewSummary: string;
  crewHeadcount: number;
  materialCostInr: number;
  labourCostInr: number;
  totalCostInr: number;
  deliverables: string;
}

export interface MaterialScheduleItem {
  id: string;
  material: string;
  specification: string;
  quantity: number;
  unit: string;
  estimatedCostInr: number;
  stageUsed: string;
}

export interface UpgradeSuggestion {
  id: string;
  category: string;
  title: string;
  currentSpec: string;
  recommendedUpgrade: string;
  impactSummary: string;
  estimatedCostDeltaInr: number;
  paybackOrBenefit: string;
  priority: 'High' | 'Medium' | 'Recommended';
}

export interface ConstructionPlan {
  totalDurationDays: number;
  peakWorkforce: number;
  totalManDays: number;
  totalMaterialCostInr: number;
  totalLabourCostInr: number;
  totalProjectCostInr: number;
  stages: ConstructionStageTask[];
  labourCrew: LabourRoleRequirement[];
  materials: MaterialScheduleItem[];
  upgrades: UpgradeSuggestion[];
}

export interface RoomWaypoint {
  id: string;
  label: string;
  floorLevel: number;
  x: number;
  y: number;
  z: number;
  lookAt: [number, number, number];
}

export interface ClashIssue {
  clashId: string;
  severity: 'Hard Clash' | 'Clearance Warning';
  elementAId: string;
  elementAName: string;
  disciplineA: Discipline;
  elementBId: string;
  elementBName: string;
  disciplineB: Discipline;
  intersectionPoint: [number, number, number];
  overlapCm: number;
  resolutionHint: string;
}

export interface SimulationStage {
  stage: number;
  name: string;
  description: string;
  progressStart: number;
  progressEnd: number;
}

export type ModuleId =
  | 1
  | 2
  | 3
  | 4
  | 5
  | 6
  | 7
  | 8
  | 9
  | 10
  | 11
  | 12
  | 13
  | 14
  | 15
  | 16;

export interface BimModuleMeta {
  id: ModuleId;
  shortName: string;
  title: string;
  discipline?: Discipline;
}

export const BIM_MODULES: BimModuleMeta[] = [
  { id: 1, shortName: 'Project Setup', title: '1. Project Creation' },
  { id: 2, shortName: '3D Modelling', title: '2. 3D Building Modelling', discipline: 'Architectural' },
  { id: 3, shortName: 'Architecture', title: '3. Architectural Design', discipline: 'Architectural' },
  { id: 4, shortName: 'Foundation', title: '4. Foundation & Earthwork', discipline: 'Foundation' },
  { id: 5, shortName: 'Structural', title: '5. Structural BIM', discipline: 'Structural' },
  { id: 6, shortName: 'Rebar & BBS', title: '6. Reinforcement & BBS', discipline: 'Reinforcement' },
  { id: 7, shortName: 'Interiors', title: '7. Interior Design', discipline: 'Interior' },
  { id: 8, shortName: 'Exterior', title: '8. Exterior Design', discipline: 'Exterior' },
  { id: 9, shortName: 'Plumbing', title: '9. Plumbing BIM', discipline: 'Plumbing' },
  { id: 10, shortName: 'Electrical', title: '10. Electrical BIM', discipline: 'Electrical' },
  { id: 11, shortName: 'HVAC', title: '11. HVAC BIM', discipline: 'HVAC' },
  { id: 12, shortName: 'Clash Check', title: '12. MEP Coordination & Clash' },
  { id: 13, shortName: 'Quantities', title: '13. Quantity Extraction' },
  { id: 14, shortName: 'BOQ & Cost', title: '14. BOQ & Cost Estimation' },
  { id: 15, shortName: 'Simulation', title: '15. Construction Simulation' },
  { id: 16, shortName: 'Docs & AI', title: '16. Drawings, Export & AI' },
];

export const SIMULATION_STAGES: SimulationStage[] = [
  { stage: 1, name: 'Site Prep & Excavation', description: 'Plot clearing, setting out, and foundation pit excavation', progressStart: 0, progressEnd: 10 },
  { stage: 2, name: 'PCC & Footings', description: 'M10 levelling course, footing reinforcement, and RCC footings', progressStart: 10, progressEnd: 24 },
  { stage: 3, name: 'Plinth & Ground RCC', description: 'Ground columns & 1F slab shuttering, pour, hydration curing & formwork stripping', progressStart: 24, progressEnd: 42 },
  { stage: 4, name: 'Upper RCC Superstructure', description: 'Upper floor columns, beams, slabs shuttering, pour, curing & de-shuttering', progressStart: 42, progressEnd: 60 },
  { stage: 5, name: 'Masonry, Aerocon & Openings', description: 'Blockwork/Aerocon panels, lintels, parapet, doors & windows', progressStart: 60, progressEnd: 72 },
  { stage: 6, name: 'MEP Services Rough-In', description: 'Plumbing risers, toilets, electrical conduits, DBs & HVAC ducts', progressStart: 72, progressEnd: 83 },
  { stage: 7, name: 'Interiors, Paint & Machinery', description: 'Painting, tiles, modular kitchen, furniture, pantry & machinery', progressStart: 83, progressEnd: 92 },
  { stage: 8, name: 'Exterior, Facade & Handover', description: 'Elevation louvers, compound wall, gate, landscaping & parking', progressStart: 92, progressEnd: 100 },
];

export const PAINT_SWATCHES = {
  exterior: [
    { name: 'Ivory Cream', hex: '#F4EDE4' },
    { name: 'Coastal Sand', hex: '#E8DFCA' },
    { name: 'Warm Mist Gray', hex: '#E2E8F0' },
    { name: 'Chettinad Ochre', hex: '#E6C29F' },
    { name: 'Industrial Slate', hex: '#CBD5E1' },
    { name: 'Pure Lime White', hex: '#F8FAFC' },
  ],
  interior: [
    { name: 'Alabaster White', hex: '#F8FAFC' },
    { name: 'Soft Pearl', hex: '#F1F5F9' },
    { name: 'Warm Linen', hex: '#F5EFE6' },
    { name: 'Mint Whisper', hex: '#ECFDF5' },
    { name: 'Sky Tint', hex: '#EFF6FF' },
    { name: 'Butter Cream', hex: '#FEF9E7' },
  ],
  accent: [
    { name: 'Terracotta Brick', hex: '#B45339' },
    { name: 'Madurai Teal', hex: '#0F766E' },
    { name: 'Charcoal Slate', hex: '#334155' },
    { name: 'Steel Blue', hex: '#1D4ED8' },
    { name: 'Saffron Gold', hex: '#D97706' },
    { name: 'Forest Olive', hex: '#3F6212' },
  ],
  roof: [
    { name: 'Mangalore Terracotta', hex: '#B91C1C' },
    { name: 'Cool Solar White', hex: '#F1F5F9' },
    { name: 'Charcoal Shingle', hex: '#334155' },
    { name: 'Galvalume Blue', hex: '#1E3A8A' },
    { name: 'Heritage Moss', hex: '#166534' },
    { name: 'Warm Clay', hex: '#9A3412' },
  ],
  trim: [
    { name: 'Burma Teak', hex: '#7C2D12' },
    { name: 'Dark Walnut', hex: '#451A03' },
    { name: 'Anodized Charcoal', hex: '#1E293B' },
    { name: 'Crisp Ivory', hex: '#F8FAFC' },
    { name: 'Champagne Bronze', hex: '#92400E' },
    { name: 'Hospital Teal', hex: '#0F766E' },
  ],
};
