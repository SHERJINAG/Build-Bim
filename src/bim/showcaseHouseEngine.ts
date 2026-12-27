import type {
  BimElement,
  BimProject,
  DesignPackageTier,
  FacadeStyle,
  ProjectSpec,
  RoofStyle,
  RoomZone,
} from './types';
import type { CeilingVersionStyle, ElevationVersionStyle } from './ceilingElevationEngine';
import { TRENDING_UNDER_STAIR_MAP } from './trendingHousesEngine';
import { SOUTH_INDIA_UNDER_STAIR_MAP } from './southIndiaHousesEngine';
import { ELEVATION_UNDER_STAIR_MAP } from './elevationHousesEngine';

/**
 * 10 Innovative Under-Staircase Architectural Ideas
 * Assigned uniquely across the 10 new Showcase Houses and cycled across all 36 existing presets.
 */
export type UnderStairIdeaId =
  | 'reading_nook'
  | 'home_bar_pantry'
  | 'pullout_storage'
  | 'zen_pebble_garden'
  | 'study_wfh_desk'
  | 'puja_alcove'
  | 'wine_crockery_display'
  | 'kids_cubby_bench'
  | 'mudroom_bike_rack'
  | 'powder_vanity_niche';

export interface UnderStairIdeaMeta {
  id: UnderStairIdeaId;
  label: string;
  shortLabel: string;
  description: string;
  color: string;
  material: string;
  unitCostInr: number;
}

export const UNDER_STAIR_IDEAS: UnderStairIdeaMeta[] = [
  {
    id: 'reading_nook',
    label: 'Cozy Built-In Reading Nook & Bookshelf',
    shortLabel: 'Reading Nook',
    description: 'Cushioned bench bay, warm oak bookcase cubes, brass reading sconce & pillow backrest.',
    color: '#92400E',
    material: 'Under-Stair Built-In Oak Reading Nook & Cushioned Bench',
    unitCostInr: 48000,
  },
  {
    id: 'home_bar_pantry',
    label: 'Compact Espresso & Dry Bar Counter',
    shortLabel: 'Espresso Bar',
    description: 'Quartz serving counter, fluted wood base cabinets, floating glass rack & espresso niche.',
    color: '#451A03',
    material: 'Under-Stair Fluted Walnut Espresso Bar & Quartz Counter',
    unitCostInr: 68000,
  },
  {
    id: 'pullout_storage',
    label: 'Stepped Pull-Out Wardrobe & Drawer System',
    shortLabel: 'Pull-Out Storage',
    description: 'Precision tapered soft-close laminate drawers & tall luggage bay maximizing 100% void.',
    color: '#64748B',
    material: 'Under-Stair Tapered Soft-Close Modular Pull-Out Storage',
    unitCostInr: 54000,
  },
  {
    id: 'zen_pebble_garden',
    label: 'Indoor Zen Pebble Courtyard & Planter',
    shortLabel: 'Zen Garden',
    description: 'White river pebble bed, stepping stone slabs, sculptural indoor planter & warm uplight.',
    color: '#15803D',
    material: 'Under-Stair Indoor Zen Pebble Court & Biophilic Planters',
    unitCostInr: 36000,
  },
  {
    id: 'study_wfh_desk',
    label: 'Compact WFH Study Desk & Pegboard',
    shortLabel: 'WFH Study Nook',
    description: 'Floating teak worktop, ergonomic stool, overhead book ledges & concealed cable tray.',
    color: '#7C2D12',
    material: 'Under-Stair Floating Teak WFH Study Desk & Task Light',
    unitCostInr: 42000,
  },
  {
    id: 'puja_alcove',
    label: 'Serene Puja & Prayer Alcove with Jaali',
    shortLabel: 'Puja Alcove',
    description: 'Carved brass-inlaid jaali backdrop, marble pedestal altar, diya ledge & drawer base.',
    color: '#B45309',
    material: 'Under-Stair Marble Altar & Backlit Jaali Puja Alcove',
    unitCostInr: 58000,
  },
  {
    id: 'wine_crockery_display',
    label: 'Illuminated Crockery & Bottle Display',
    shortLabel: 'Display Gallery',
    description: 'Backlit diamond bottle rack, smoked-glass crockery doors & solid timber counter.',
    color: '#3F3F46',
    material: 'Under-Stair Backlit Crockery & Wine Display Showcase',
    unitCostInr: 64000,
  },
  {
    id: 'kids_cubby_bench',
    label: 'Kids Toy Cubbies & Story Bench',
    shortLabel: 'Kids Cubby',
    description: 'Rounded-edge birch cubby bins, chalk/magnet strip & low cushioned seating bench.',
    color: '#0284C7',
    material: 'Under-Stair Birch Kids Toy Cubbies & Cushioned Bench',
    unitCostInr: 39000,
  },
  {
    id: 'mudroom_bike_rack',
    label: 'Foyer Mudroom Bench & Utility Locker',
    shortLabel: 'Mudroom Locker',
    description: 'Shoe drawer bench, coat-hook wall slat panel, umbrella stand & compact gear bay.',
    color: '#334155',
    material: 'Under-Stair Foyer Mudroom Bench, Coat Slats & Shoe Bay',
    unitCostInr: 41000,
  },
  {
    id: 'powder_vanity_niche',
    label: 'Compact Handwash Powder Vanity Niche',
    shortLabel: 'Vanity Niche',
    description: 'Floating stone vanity basin, backlit round mirror & vertical slat privacy screen.',
    color: '#475569',
    material: 'Under-Stair Floating Stone Powder Vanity & Backlit Mirror',
    unitCostInr: 52000,
  },
];

export type ShowcaseFeatureTag =
  | 'under_stair'
  | 'sit_out_slab'
  | 'sit_out_grill'
  | 'sit_out_bench'
  | 'roof_waterproofing'
  | 'toilet_waterproofing'
  | 'toilet_wall_tile'
  | 'wall_photo'
  | 'ext_rear_bath'
  | 'ext_utility_bay'
  | 'wall_unit';

const UNDER_STAIR_RE = /\[under_stair:([a-z_]+)\]/;
const SHOWCASE_FEAT_RE = /\[showcase_feat:([a-z_]+)\]/;
const PHOTO_THEME_RE = /\[photo_theme:([a-z_]+)\]/;

export type WallPhotoTheme =
  | 'coastal'
  | 'botanical'
  | 'architectural'
  | 'mountain'
  | 'abstract'
  | 'courtyard';

export const WALL_PHOTO_THEMES: WallPhotoTheme[] = [
  'coastal',
  'botanical',
  'architectural',
  'mountain',
  'abstract',
  'courtyard',
];

export function getUnderStairMeta(id: UnderStairIdeaId): UnderStairIdeaMeta {
  return UNDER_STAIR_IDEAS.find((i) => i.id === id) ?? UNDER_STAIR_IDEAS[0];
}

export function tagUnderStairNotes(existing: string | undefined, idea: UnderStairIdeaId): string {
  const cleaned = (existing ?? '').replace(UNDER_STAIR_RE, '').trim();
  const base = tagShowcaseFeatureNotes(cleaned, 'under_stair');
  return `${base} [under_stair:${idea}]`;
}

export function parseUnderStairIdea(el: Pick<BimElement, 'notes'>): UnderStairIdeaId | null {
  const m = el.notes?.match(UNDER_STAIR_RE);
  if (m && UNDER_STAIR_IDEAS.some((i) => i.id === m[1])) {
    return m[1] as UnderStairIdeaId;
  }
  return null;
}

export function tagShowcaseFeatureNotes(
  existing: string | undefined,
  feat: ShowcaseFeatureTag
): string {
  const cleaned = (existing ?? '').replace(SHOWCASE_FEAT_RE, '').trim();
  return cleaned ? `${cleaned} [showcase_feat:${feat}]` : `[showcase_feat:${feat}]`;
}

export function parseShowcaseFeature(el: Pick<BimElement, 'notes'>): ShowcaseFeatureTag | null {
  const m = el.notes?.match(SHOWCASE_FEAT_RE);
  if (!m) return null;
  return m[1] as ShowcaseFeatureTag;
}

export function tagPhotoThemeNotes(existing: string | undefined, theme: WallPhotoTheme): string {
  const cleaned = (existing ?? '').replace(PHOTO_THEME_RE, '').trim();
  return cleaned ? `${cleaned} [photo_theme:${theme}]` : `[photo_theme:${theme}]`;
}

export function parsePhotoTheme(el: Pick<BimElement, 'notes'>): WallPhotoTheme {
  const m = el.notes?.match(PHOTO_THEME_RE);
  if (m && WALL_PHOTO_THEMES.includes(m[1] as WallPhotoTheme)) {
    return m[1] as WallPhotoTheme;
  }
  return 'architectural';
}

export interface ShowcaseNewHouseDef {
  id: string;
  name: string;
  buildingType: 'Residential House' | 'Modern Villa';
  tagline: string;
  footprintStyle: ProjectSpec['footprintStyle'];
  facadeStyle: FacadeStyle;
  roofStyle: RoofStyle;
  archCurveStyle: 'Curved Modern' | 'Orthogonal Box';
  ceilingStyle: CeilingVersionStyle;
  elevationStyle: ElevationVersionStyle;
  underStairIdea: UnderStairIdeaId;
  plotWidthFt: number;
  plotLengthFt: number;
  floorsCount: number;
  floorHeightM: number;
  bedrooms: number;
  bathrooms: number;
  carParkingSlots: number;
  exteriorPaintColor: string;
  interiorPaintColor: string;
  accentPaintColor: string;
  roofPaintColor: string;
  trimDoorColor: string;
  compoundWallColor: string;
  windowFrameColor: string;
  wallMaterial: ProjectSpec['wallMaterial'];
  concreteGrade: 'M20' | 'M25' | 'M30';
  steelGrade: 'Fe500' | 'Fe550';
  foundationType: ProjectSpec['foundationType'];
  location: string;
}

/**
 * 10 Brand-New Real Architectural Showcase Houses (v3 Collection)
 * Every house ships with a living showcase unit, sit-out with grill, bedroom wardrobes,
 * realistic floor & toilet wall tiles, switchboards + wall photo points, roof/toilet
 * waterproofing, a dedicated kids play area inside the compound wall, and a unique
 * innovative under-staircase design.
 */
export const TEN_NEW_SHOWCASE_HOUSES: ShowcaseNewHouseDef[] = [
  {
    id: 'showcase-01-saffron-verandah',
    name: 'S1. Saffron Verandah Family Home',
    buildingType: 'Residential House',
    tagline: 'Deep grilled sit-out porch, warm oak reading nook under stair, play lawn & terracotta screen',
    footprintStyle: 'verandah_wrap',
    facadeStyle: 'Traditional Chettinad',
    roofStyle: 'Sloped Tile',
    archCurveStyle: 'Curved Modern',
    ceilingStyle: 'coffered_grid',
    elevationStyle: 'heritage_jaali_arch',
    underStairIdea: 'reading_nook',
    plotWidthFt: 48,
    plotLengthFt: 68,
    floorsCount: 2,
    floorHeightM: 3.25,
    bedrooms: 4,
    bathrooms: 3,
    carParkingSlots: 2,
    exteriorPaintColor: '#F3E7D3',
    interiorPaintColor: '#FAF7F0',
    accentPaintColor: '#C2410C',
    roofPaintColor: '#9A3412',
    trimDoorColor: '#5C280C',
    compoundWallColor: '#9A3412',
    windowFrameColor: '#451A03',
    wallMaterial: 'Clay Brick',
    concreteGrade: 'M25',
    steelGrade: 'Fe500',
    foundationType: 'Isolated Footing',
    location: 'Madurai, Tamil Nadu',
  },
  {
    id: 'showcase-02-espresso-loft-duplex',
    name: 'S2. Espresso Loft Modern Duplex',
    buildingType: 'Modern Villa',
    tagline: 'Under-stair espresso bar, floating C-frame portal, glossy marble floors & kids swing corner',
    footprintStyle: 'stepped_terrace',
    facadeStyle: 'Minimalist Glass',
    roofStyle: 'Pergola Hybrid',
    archCurveStyle: 'Orthogonal Box',
    ceilingStyle: 'slat_baffle',
    elevationStyle: 'floating_frame_portal',
    underStairIdea: 'home_bar_pantry',
    plotWidthFt: 46,
    plotLengthFt: 66,
    floorsCount: 2,
    floorHeightM: 3.3,
    bedrooms: 3,
    bathrooms: 3,
    carParkingSlots: 2,
    exteriorPaintColor: '#ECE7DF',
    interiorPaintColor: '#F8FAFC',
    accentPaintColor: '#3E2723',
    roofPaintColor: '#1E293B',
    trimDoorColor: '#3E2723',
    compoundWallColor: '#475569',
    windowFrameColor: '#0F172A',
    wallMaterial: 'AAC Block',
    concreteGrade: 'M25',
    steelGrade: 'Fe550',
    foundationType: 'Isolated Footing',
    location: 'Whitefield, Bengaluru',
  },
  {
    id: 'showcase-03-smart-compact-30x50',
    name: 'S3. Smart Storage 30×50 Urban Home',
    buildingType: 'Residential House',
    tagline: 'Space-saving pull-out stair drawers, grilled front sit-out, waterproof cool-roof & turf play bay',
    footprintStyle: 'rect',
    facadeStyle: 'Contemporary Curved',
    roofStyle: 'Flat Terrace',
    archCurveStyle: 'Curved Modern',
    ceilingStyle: 'floating_tray',
    elevationStyle: 'fluted_brise_soleil',
    underStairIdea: 'pullout_storage',
    plotWidthFt: 38,
    plotLengthFt: 60,
    floorsCount: 2,
    floorHeightM: 3.15,
    bedrooms: 3,
    bathrooms: 3,
    carParkingSlots: 1,
    exteriorPaintColor: '#F1F5F9',
    interiorPaintColor: '#FFFFFF',
    accentPaintColor: '#0F766E',
    roofPaintColor: '#334155',
    trimDoorColor: '#134E4A',
    compoundWallColor: '#0F766E',
    windowFrameColor: '#1E293B',
    wallMaterial: 'AAC Block',
    concreteGrade: 'M25',
    steelGrade: 'Fe500',
    foundationType: 'Isolated Footing',
    location: 'Velachery, Chennai',
  },
  {
    id: 'showcase-04-zen-atrium-bungalow',
    name: 'S4. Zen Pebble Atrium Bungalow',
    buildingType: 'Modern Villa',
    tagline: 'Indoor zen pebble court under stairs, terracotta breeze-blocks, shaded sit-out & play garden',
    footprintStyle: 'u_courtyard',
    facadeStyle: 'Kerala Courtyard',
    roofStyle: 'Pergola Hybrid',
    archCurveStyle: 'Curved Modern',
    ceilingStyle: 'vaulted_rafter',
    elevationStyle: 'tropical_breezeblock',
    underStairIdea: 'zen_pebble_garden',
    plotWidthFt: 52,
    plotLengthFt: 68,
    floorsCount: 2,
    floorHeightM: 3.3,
    bedrooms: 4,
    bathrooms: 4,
    carParkingSlots: 2,
    exteriorPaintColor: '#F5EFE6',
    interiorPaintColor: '#FCFBF8',
    accentPaintColor: '#4D7C0F',
    roofPaintColor: '#3F6212',
    trimDoorColor: '#365314',
    compoundWallColor: '#57534E',
    windowFrameColor: '#292524',
    wallMaterial: 'Clay Brick',
    concreteGrade: 'M25',
    steelGrade: 'Fe500',
    foundationType: 'Isolated Footing',
    location: 'Palakkad, Kerala',
  },
  {
    id: 'showcase-05-architect-studio-triplex',
    name: 'S5. Architect Studio WFH Triplex',
    buildingType: 'Modern Villa',
    tagline: 'Dedicated under-stair WFH desk, diagonal kinetic fins, rooftop waterproof deck & full wardrobes',
    footprintStyle: 'cantilever_shift',
    facadeStyle: 'Minimalist Glass',
    roofStyle: 'Flat Terrace',
    archCurveStyle: 'Orthogonal Box',
    ceilingStyle: 'acoustic_baffle',
    elevationStyle: 'diagonal_kinetic_fins',
    underStairIdea: 'study_wfh_desk',
    plotWidthFt: 44,
    plotLengthFt: 64,
    floorsCount: 3,
    floorHeightM: 3.2,
    bedrooms: 4,
    bathrooms: 4,
    carParkingSlots: 2,
    exteriorPaintColor: '#E2E8F0',
    interiorPaintColor: '#F8FAFC',
    accentPaintColor: '#1D4ED8',
    roofPaintColor: '#1E293B',
    trimDoorColor: '#0F172A',
    compoundWallColor: '#334155',
    windowFrameColor: '#0F172A',
    wallMaterial: 'AAC Block',
    concreteGrade: 'M30',
    steelGrade: 'Fe550',
    foundationType: 'Combined Footing',
    location: 'Hitech City, Hyderabad',
  },
  {
    id: 'showcase-06-mangala-puja-residence',
    name: 'S6. Mangala Puja Courtyard House',
    buildingType: 'Residential House',
    tagline: 'Backlit jaali puja alcove below staircase, grand grilled thinnai sit-out & rear utility courtyard',
    footprintStyle: 'l_shape',
    facadeStyle: 'Traditional Chettinad',
    roofStyle: 'Sloped Tile',
    archCurveStyle: 'Curved Modern',
    ceilingStyle: 'coffered_grid',
    elevationStyle: 'heritage_jaali_arch',
    underStairIdea: 'puja_alcove',
    plotWidthFt: 46,
    plotLengthFt: 64,
    floorsCount: 2,
    floorHeightM: 3.25,
    bedrooms: 3,
    bathrooms: 3,
    carParkingSlots: 2,
    exteriorPaintColor: '#FCEFD8',
    interiorPaintColor: '#FFFDF5',
    accentPaintColor: '#B45309',
    roofPaintColor: '#991B1B',
    trimDoorColor: '#78350F',
    compoundWallColor: '#92400E',
    windowFrameColor: '#451A03',
    wallMaterial: 'Clay Brick',
    concreteGrade: 'M25',
    steelGrade: 'Fe500',
    foundationType: 'Isolated Footing',
    location: 'Thanjavur, Tamil Nadu',
  },
  {
    id: 'showcase-07-cellar-sky-villa',
    name: 'S7. Sommelier Glass Sky Villa',
    buildingType: 'Modern Villa',
    tagline: 'Illuminated crockery & wine showcase under stair, double-wave ceiling & curtain-wall mullions',
    footprintStyle: 'stepped_terrace',
    facadeStyle: 'Minimalist Glass',
    roofStyle: 'Flat Terrace',
    archCurveStyle: 'Orthogonal Box',
    ceilingStyle: 'curved_wave',
    elevationStyle: 'curtain_diagrid_glass',
    underStairIdea: 'wine_crockery_display',
    plotWidthFt: 50,
    plotLengthFt: 70,
    floorsCount: 2,
    floorHeightM: 3.4,
    bedrooms: 4,
    bathrooms: 4,
    carParkingSlots: 2,
    exteriorPaintColor: '#F1F5F9',
    interiorPaintColor: '#FFFFFF',
    accentPaintColor: '#0369A1',
    roofPaintColor: '#0F172A',
    trimDoorColor: '#1E293B',
    compoundWallColor: '#1E3A8A',
    windowFrameColor: '#0F172A',
    wallMaterial: 'AAC Block',
    concreteGrade: 'M25',
    steelGrade: 'Fe550',
    foundationType: 'Isolated Footing',
    location: 'Banjara Hills, Hyderabad',
  },
  {
    id: 'showcase-08-meadow-family-playhouse',
    name: 'S8. Meadow Courtyard & Rear Utility Home',
    buildingType: 'Residential House',
    tagline: 'Under-stair toy cubby bench, rear attached garden bath + wash bay & grilled verandah',
    footprintStyle: 'l_shape',
    facadeStyle: 'Contemporary Curved',
    roofStyle: 'Pergola Hybrid',
    archCurveStyle: 'Curved Modern',
    ceilingStyle: 'curved_wave',
    elevationStyle: 'tropical_breezeblock',
    underStairIdea: 'kids_cubby_bench',
    plotWidthFt: 50,
    plotLengthFt: 68,
    floorsCount: 2,
    floorHeightM: 3.2,
    bedrooms: 4,
    bathrooms: 3,
    carParkingSlots: 2,
    exteriorPaintColor: '#F4F7F2',
    interiorPaintColor: '#FFFFFF',
    accentPaintColor: '#15803D',
    roofPaintColor: '#166534',
    trimDoorColor: '#14532D',
    compoundWallColor: '#166534',
    windowFrameColor: '#1E293B',
    wallMaterial: 'AAC Block',
    concreteGrade: 'M25',
    steelGrade: 'Fe500',
    foundationType: 'Isolated Footing',
    location: 'Saravanampatti, Coimbatore',
  },
  {
    id: 'showcase-09-nordic-mudroom-gable',
    name: 'S9. Nordic Mudroom Gable House',
    buildingType: 'Residential House',
    tagline: 'Foyer mudroom locker below stair, fluted teak brise-soleil & wood-plank bedroom tiles',
    footprintStyle: 'rect',
    facadeStyle: 'Kerala Courtyard',
    roofStyle: 'Sloped Tile',
    archCurveStyle: 'Orthogonal Box',
    ceilingStyle: 'slat_baffle',
    elevationStyle: 'fluted_brise_soleil',
    underStairIdea: 'mudroom_bike_rack',
    plotWidthFt: 44,
    plotLengthFt: 64,
    floorsCount: 2,
    floorHeightM: 3.25,
    bedrooms: 3,
    bathrooms: 3,
    carParkingSlots: 2,
    exteriorPaintColor: '#F7F4EF',
    interiorPaintColor: '#FCFBF8',
    accentPaintColor: '#6D4C41',
    roofPaintColor: '#374151',
    trimDoorColor: '#4E342E',
    compoundWallColor: '#5D4037',
    windowFrameColor: '#1F2937',
    wallMaterial: 'AAC Block',
    concreteGrade: 'M25',
    steelGrade: 'Fe500',
    foundationType: 'Isolated Footing',
    location: 'Mysuru, Karnataka',
  },
  {
    id: 'showcase-10-oasis-vanity-rotunda',
    name: 'S10. Oasis Rotunda Powder-Suite Villa',
    buildingType: 'Modern Villa',
    tagline: 'Curved rotunda bay, powder vanity niche beneath stair, glass-grill sit-out & full waterproof suite',
    footprintStyle: 'atrium_rotunda',
    facadeStyle: 'Mediterranean Arch',
    roofStyle: 'Pergola Hybrid',
    archCurveStyle: 'Curved Modern',
    ceilingStyle: 'floating_tray',
    elevationStyle: 'floating_frame_portal',
    underStairIdea: 'powder_vanity_niche',
    plotWidthFt: 54,
    plotLengthFt: 72,
    floorsCount: 2,
    floorHeightM: 3.35,
    bedrooms: 4,
    bathrooms: 4,
    carParkingSlots: 2,
    exteriorPaintColor: '#F8EFE2',
    interiorPaintColor: '#FAF9F6',
    accentPaintColor: '#9A3412',
    roofPaintColor: '#7C2D12',
    trimDoorColor: '#451A03',
    compoundWallColor: '#78350F',
    windowFrameColor: '#292524',
    wallMaterial: 'Clay Brick',
    concreteGrade: 'M25',
    steelGrade: 'Fe550',
    foundationType: 'Isolated Footing',
    location: 'ECR Beach Road, Chennai',
  },
];

export const SHOWCASE_UNDER_STAIR_MAP: Record<string, UnderStairIdeaId> = Object.fromEntries(
  TEN_NEW_SHOWCASE_HOUSES.map((h) => [h.id, h.underStairIdea])
);

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function resolveUnderStairIdea(spec: ProjectSpec): UnderStairIdeaId {
  if (spec.modelPresetId && ELEVATION_UNDER_STAIR_MAP[spec.modelPresetId]) {
    return ELEVATION_UNDER_STAIR_MAP[spec.modelPresetId];
  }
  if (spec.modelPresetId && SOUTH_INDIA_UNDER_STAIR_MAP[spec.modelPresetId]) {
    return SOUTH_INDIA_UNDER_STAIR_MAP[spec.modelPresetId];
  }
  if (spec.modelPresetId && TRENDING_UNDER_STAIR_MAP[spec.modelPresetId]) {
    return TRENDING_UNDER_STAIR_MAP[spec.modelPresetId];
  }
  if (spec.modelPresetId && SHOWCASE_UNDER_STAIR_MAP[spec.modelPresetId]) {
    return SHOWCASE_UNDER_STAIR_MAP[spec.modelPresetId];
  }
  const seed = hashString(spec.modelPresetId ?? spec.projectName ?? 'house');
  return UNDER_STAIR_IDEAS[seed % UNDER_STAIR_IDEAS.length].id;
}

export function isResidentialBuilding(spec: ProjectSpec): boolean {
  return spec.buildingType === 'Residential House' || spec.buildingType === 'Modern Villa';
}

export type FloorTileKind =
  | 'marble_living'
  | 'wood_bedroom'
  | 'kitchen_stone'
  | 'toilet_mosaic'
  | 'sit_out_paver'
  | 'corridor_vitrified'
  | 'play_epdm';

export function classifyRoomTileKind(room: RoomZone): FloorTileKind {
  const n = room.name.toLowerCase();
  if (n.includes('toilet') || n.includes('bath') || n.includes('wash') || n.includes('wc')) {
    return 'toilet_mosaic';
  }
  if (n.includes('kitchen') || n.includes('utility') || n.includes('pantry')) {
    return 'kitchen_stone';
  }
  if (n.includes('bed') || n.includes('master') || n.includes('guest') || n.includes('study')) {
    return 'wood_bedroom';
  }
  if (
    n.includes('sit') ||
    n.includes('porch') ||
    n.includes('verandah') ||
    n.includes('balcony') ||
    n.includes('park') ||
    n.includes('terrace')
  ) {
    return 'sit_out_paver';
  }
  if (n.includes('play') || n.includes('garden') || n.includes('lawn')) {
    return 'play_epdm';
  }
  if (n.includes('corridor') || n.includes('lobby') || n.includes('passage') || n.includes('stair')) {
    return 'corridor_vitrified';
  }
  return 'marble_living';
}

export function getRoomTileFinishLabel(kind: FloorTileKind): string {
  switch (kind) {
    case 'marble_living':
      return 'Calacatta Vitrified Marble Tile (1200×600mm)';
    case 'wood_bedroom':
      return 'Warm Oak Wood-Plank Porcelain Tile (1200×200mm)';
    case 'kitchen_stone':
      return 'Anti-Skid Matte Slate Stone Tile (600×600mm)';
    case 'toilet_mosaic':
      return 'Anti-Skid Ceramic Mosaic Floor Tile (300×300mm)';
    case 'sit_out_paver':
      return 'Flamed Granite / Terracotta Outdoor Deck Tile';
    case 'play_epdm':
      return 'Cushioned EPDM Rubber Safety Tile & Turf';
    default:
      return 'Double-Charged Ivory Vitrified Tile (800×800mm)';
  }
}

export interface ShowcasePassContext {
  spec: ProjectSpec;
  elements: BimElement[];
  rooms: RoomZone[];
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  plinthH: number;
  floorH: number;
  add: (prefix: string, partial: Omit<BimElement, 'bimId'>) => BimElement;
}

/**
 * Pure, deterministic upgrade pass that adds real architectural completeness to every house:
 * 1) Living Room Showcase Unit
 * 2) Innovative Under-Staircase Fit-Out
 * 3) Sit-Out Slab + Surrounding Designer Grill + Seating Bench
 * 4) Roof Waterproofing Membrane & Drain Cove + Toilet Wet-Area Waterproofing Membrane
 * 5) Floor-to-Ceiling Wardrobe in every Bedroom
 * 6) Modular Switchboards + Framed Placeholder Wall Photo Points
 * 7) Toilet Dado Ceramic Wall Tile Panels (up to 2.1m height)
 * 8) Dedicated Kids / Family Playing Area inside Compound Wall
 */
export function applyResidentialShowcasePass(ctx: ShowcasePassContext): void {
  const { spec, elements, rooms, minX, maxX, minZ, maxZ, plinthH, floorH, add } = ctx;
  const isRes = isResidentialBuilding(spec);
  const underStairIdea = resolveUnderStairIdea(spec);
  const underStairMeta = getUnderStairMeta(underStairIdea);
  const tier: DesignPackageTier = spec.interiorTier ?? 'Normal';

  // Helper: check horizontal overlap on a floor
  const overlapsOnFloor = (
    floorLvl: number,
    cx: number,
    cw: number,
    cz: number,
    cd: number,
    cats: Set<BimElement['category']>,
    pad = 0.08
  ) => {
    for (const e of elements) {
      if (e.floorLevel !== floorLvl || !cats.has(e.category)) continue;
      const ox =
        Math.min(cx + cw / 2 + pad, e.position[0] + e.dimensions[0] / 2) -
        Math.max(cx - cw / 2 - pad, e.position[0] - e.dimensions[0] / 2);
      const oz =
        Math.min(cz + cd / 2 + pad, e.position[2] + e.dimensions[2] / 2) -
        Math.max(cz - cd / 2 - pad, e.position[2] - e.dimensions[2] / 2);
      if (ox > 0.02 && oz > 0.02) return true;
    }
    return false;
  };

  // -------------------------------------------------------
  // 1. Update room tile finish metadata & add Roof/Toilet Waterproofing
  // -------------------------------------------------------
  for (const rm of rooms) {
    if (rm.isVoid) continue;
    const tKind = classifyRoomTileKind(rm);
    rm.floorFinish = getRoomTileFinishLabel(tKind);
  }

  // 1a. Terrace / Roof Waterproofing Membrane + Cove Fillet
  if (spec.includeTerrace) {
    const roofY = Number((plinthH + spec.floorsCount * floorH + 0.165).toFixed(3));
    const wpW = Number(Math.max(3.2, maxX - minX - 0.18).toFixed(2));
    const wpD = Number(Math.max(3.2, maxZ - minZ - 0.18).toFixed(2));
    const cx = Number(((minX + maxX) / 2).toFixed(3));
    const cz = Number(((minZ + maxZ) / 2).toFixed(3));
    add('WP-RF', {
      name: 'Roof Waterproofing Membrane & Cool-Roof Coat',
      discipline: 'Architectural',
      category: 'slab',
      floorLevel: 99,
      constructionStage: 5,
      position: [cx, roofY, cz],
      dimensions: [wpW, 0.045, wpD],
      rotationY: 0,
      material: 'Brick-Bat Coba + Elastomeric Acrylic Waterproofing Coat & Cove Fillet',
      color: '#E0F2FE',
      notes: tagShowcaseFeatureNotes(
        'waterproofing:roof_membrane | 2-coat elastomeric PU + reflective SRI top coat + 150mm perimeter vatta',
        'roof_waterproofing'
      ),
    });
  }

  // 1b. Toilet Wet-Area Waterproofing Membrane & Glazed Wall Dado Tiles
  const toiletRooms = rooms.filter((r) => !r.isVoid && classifyRoomTileKind(r) === 'toilet_mosaic');
  for (const tr of toiletRooms) {
    const baseY = Number((plinthH + Math.max(0, tr.floorLevel) * floorH).toFixed(3));
    add('WP-TL', {
      name: `Toilet Waterproofing — ${tr.name}`,
      discipline: 'Plumbing',
      category: 'slab',
      floorLevel: tr.floorLevel,
      constructionStage: 6,
      position: [Number(tr.x.toFixed(3)), Number((baseY + 0.012).toFixed(3)), Number(tr.z.toFixed(3))],
      dimensions: [Number(Math.max(0.9, tr.width - 0.16).toFixed(2)), 0.025, Number(Math.max(0.9, tr.depth - 0.16).toFixed(2))],
      rotationY: 0,
      material: '2-Coat Polymeric Cementitious Toilet Waterproofing (Floor + 1.8m Upturn)',
      color: '#0EA5E9',
      concealed: true,
      roomLabel: tr.name,
      notes: tagShowcaseFeatureNotes(
        `waterproofing:toilet_wet_area | room=${tr.name} | upturn_h=1.8m`,
        'toilet_waterproofing'
      ),
    });

    // Dado wall ceramic tile bands on the interior side of rear & side toilet walls (2.1m height)
    const dadoH = Number(Math.min(2.1, floorH - 0.55).toFixed(2));
    const dadoW = Number(Math.max(0.8, tr.width - 0.24).toFixed(2));
    const dadoD = Number(Math.max(0.8, tr.depth - 0.24).toFixed(2));
    add('TIL-TL', {
      name: `Toilet Wall Dado Tiles — ${tr.name}`,
      discipline: 'Interior',
      category: 'wall_shelf',
      floorLevel: tr.floorLevel,
      constructionStage: 7,
      position: [Number(tr.x.toFixed(3)), baseY, Number((tr.z - tr.depth / 2 + 0.13).toFixed(3))],
      dimensions: [dadoW, dadoH, 0.035],
      rotationY: 0,
      material: 'Digital Glazed Subway & Travertine Ceramic Wall Dado Tiles (2.1m Ht)',
      color: '#E0F2FE',
      roomLabel: tr.name,
      notes: tagShowcaseFeatureNotes(`toilet_dado_back | ${tr.name}`, 'toilet_wall_tile'),
    });
    add('TIL-TL', {
      name: `Toilet Side Dado Tiles — ${tr.name}`,
      discipline: 'Interior',
      category: 'wall_shelf',
      floorLevel: tr.floorLevel,
      constructionStage: 7,
      position: [Number((tr.x - tr.width / 2 + 0.13).toFixed(3)), baseY, Number(tr.z.toFixed(3))],
      dimensions: [dadoD, dadoH, 0.035],
      rotationY: Math.PI / 2,
      material: 'Digital Glazed Subway & Travertine Ceramic Wall Dado Tiles (2.1m Ht)',
      color: '#E0F2FE',
      roomLabel: tr.name,
      notes: tagShowcaseFeatureNotes(`toilet_dado_side | ${tr.name}`, 'toilet_wall_tile'),
    });
  }

  // Only add house-specific interior/site showcase assemblies for residential homes & villas
  if (!isRes) return;

  // -------------------------------------------------------
  // 2. Ensure EVERY Bedroom has a Floor-to-Ceiling Wardrobe
  // -------------------------------------------------------
  const bedRooms = rooms.filter((r) => !r.isVoid && classifyRoomTileKind(r) === 'wood_bedroom');
  const openCats = new Set<BimElement['category']>(['door', 'window', 'rolling_shutter']);
  for (const br of bedRooms) {
    const hasWardrobe = elements.some(
      (e) =>
        e.category === 'wardrobe' &&
        e.floorLevel === br.floorLevel &&
        Math.abs(e.position[0] - br.x) <= br.width * 0.56 &&
        Math.abs(e.position[2] - br.z) <= br.depth * 0.56
    );
    if (hasWardrobe) continue;

    const baseY = Number((plinthH + Math.max(0, br.floorLevel) * floorH).toFixed(3));
    const wWidth = Number(Math.min(1.85, Math.max(1.2, br.width * 0.42)).toFixed(2));
    const wDepth = 0.58;
    const wHeight = Number(Math.min(2.45, floorH - 0.52).toFixed(2));
    // Try right wall, left wall, then rear wall
    const candidates: Array<{ x: number; z: number; rot: number; dim: [number, number, number] }> = [
      { x: br.x + br.width / 2 - wDepth / 2 - 0.14, z: br.z, rot: 0, dim: [wDepth, wHeight, wWidth] },
      { x: br.x - br.width / 2 + wDepth / 2 + 0.14, z: br.z, rot: Math.PI, dim: [wDepth, wHeight, wWidth] },
      { x: br.x, z: br.z - br.depth / 2 + wDepth / 2 + 0.14, rot: Math.PI / 2, dim: [wDepth, wHeight, wWidth] },
    ];
    for (const c of candidates) {
      if (overlapsOnFloor(br.floorLevel, c.x, c.dim[0], c.z, c.dim[2], openCats, 0.25)) continue;
      if (overlapsOnFloor(br.floorLevel, c.x, c.dim[0], c.z, c.dim[2], new Set(['bed', 'toilet']), 0.05)) continue;
      add('INT-WRD', {
        name: `Modular Wardrobe — ${br.name}`,
        discipline: 'Interior',
        category: 'wardrobe',
        floorLevel: br.floorLevel,
        constructionStage: 7,
        position: [Number(c.x.toFixed(3)), baseY, Number(c.z.toFixed(3))],
        dimensions: c.dim,
        rotationY: c.rot,
        material:
          tier === 'Ultra'
            ? 'Fluted Veneer & Smoked Mirror Floor-to-Ceiling Wardrobe w/ Loft'
            : 'HDHMR Dual-Tone Sliding/Hinged Wardrobe w/ Mirror & Overhead Loft',
        color: tier === 'Ultra' ? '#5C4033' : '#CBD5E1',
        roomLabel: br.name,
        notes: 'bedroom_wardrobe_guaranteed',
      });
      break;
    }
  }

  // -------------------------------------------------------
  // 3. Ensure EVERY House has a Living Room Showcase Unit
  // -------------------------------------------------------
  const existingShowcases = elements.filter((e) => e.category === 'tv_showcase');
  if (existingShowcases.length > 0) {
    for (const sc of existingShowcases) {
      sc.notes = tagShowcaseFeatureNotes(sc.notes, 'wall_unit');
    }
  } else {
    const living = rooms.find((r) => !r.isVoid && classifyRoomTileKind(r) === 'marble_living' && r.floorLevel === 0)
      ?? rooms.find((r) => !r.isVoid && r.floorLevel === 0);
    if (living) {
      const scW = Number(Math.min(2.4, Math.max(1.6, living.width * 0.52)).toFixed(2));
      add('INT-TV', {
        name: `Living Showcase & Display Unit — ${living.name}`,
        discipline: 'Interior',
        category: 'tv_showcase',
        floorLevel: 0,
        constructionStage: 7,
        position: [Number(living.x.toFixed(3)), plinthH, Number((living.z - living.depth / 2 + 0.34).toFixed(3))],
        dimensions: [scW, 2.2, 0.44],
        rotationY: 0,
        material: 'Fluted Walnut Veneer Showcase Unit w/ Backlit Glass Display & 65" TV',
        color: '#78350F',
        roomLabel: living.name,
        notes: tagShowcaseFeatureNotes('house_showcase_guaranteed', 'wall_unit'),
      });
    }
  }

  // -------------------------------------------------------
  // 4. Innovative Under-Staircase Fit-Out on Ground Floor
  // -------------------------------------------------------
  const groundStair = elements.find((e) => e.category === 'stair' && e.floorLevel === 0);
  if (groundStair) {
    const [sx, sy, sz] = groundStair.position;
    const [sw, , sd] = groundStair.dimensions;
    const fitW = Number(Math.max(1.15, sw * 0.86).toFixed(2));
    const fitD = Number(Math.max(0.85, sd * 0.46).toFixed(2));
    const fitH = 1.48;
    // Tuck cleanly beneath the lower/front side of the staircase landing
    add('INT-UST', {
      name: `Under-Stair Innovation — ${underStairMeta.shortLabel}`,
      discipline: 'Interior',
      category: 'wall_shelf',
      floorLevel: 0,
      constructionStage: 7,
      position: [Number(sx.toFixed(3)), Number(sy.toFixed(3)), Number((sz + sd * 0.18).toFixed(3))],
      dimensions: [fitW, fitH, fitD],
      rotationY: groundStair.rotationY || 0,
      material: underStairMeta.material,
      color: underStairMeta.color,
      roomLabel: 'Under Staircase Zone',
      notes: tagUnderStairNotes(underStairMeta.description, underStairIdea),
    });
  }

  // -------------------------------------------------------
  // 5. Switchboards & Placeholder Wall Photo Frames
  // -------------------------------------------------------
  const photoRooms = rooms.filter(
    (r) =>
      !r.isVoid &&
      ['marble_living', 'wood_bedroom', 'corridor_vitrified'].includes(classifyRoomTileKind(r)) &&
      r.width >= 2.2 &&
      r.depth >= 2.2
  );
  let photoIdx = 0;
  for (const pr of photoRooms.slice(0, 7)) {
    const baseY = plinthH + Math.max(0, pr.floorLevel) * floorH;
    const theme = WALL_PHOTO_THEMES[photoIdx % WALL_PHOTO_THEMES.length];
    photoIdx += 1;

    // Wall-mounted framed placeholder photo at eye height (~1.52m)
    const wallX = Number((pr.x - pr.width / 2 + 0.14).toFixed(3));
    const wallZ = Number((pr.z + 0.25).toFixed(3));
    if (!overlapsOnFloor(pr.floorLevel, wallX, 0.28, wallZ, 1.05, openCats, 0.25)) {
      add('INT-PHO', {
        name: `Wall Photo Point (${theme.charAt(0).toUpperCase() + theme.slice(1)}) — ${pr.name}`,
        discipline: 'Interior',
        category: 'wall_shelf',
        floorLevel: pr.floorLevel,
        constructionStage: 7,
        position: [wallX, Number((baseY + 1.48).toFixed(3)), wallZ],
        dimensions: [0.95, 0.68, 0.05],
        rotationY: Math.PI / 2,
        material: `Placeholder Gallery Photo Frame (${theme}) w/ Matte Mount`,
        color: '#1E293B',
        roomLabel: pr.name,
        notes: tagPhotoThemeNotes(
          tagShowcaseFeatureNotes(`placeholder_photo:${theme}`, 'wall_photo'),
          theme
        ),
      });
    }

    // Ensure a crisp modular switchboard sits near the room entrance wall
    const hasSwitch = elements.some(
      (e) =>
        e.category === 'switch_socket' &&
        e.floorLevel === pr.floorLevel &&
        Math.abs(e.position[0] - pr.x) <= pr.width * 0.55 &&
        Math.abs(e.position[2] - pr.z) <= pr.depth * 0.55
    );
    if (!hasSwitch) {
      const swX = Number((pr.x - pr.width / 2 + 0.15).toFixed(3));
      const swZ = Number((pr.z + pr.depth * 0.3).toFixed(3));
      if (!overlapsOnFloor(pr.floorLevel, swX, 0.22, swZ, 0.36, openCats, 0.18)) {
        add('ELC-SW', {
          name: `Modular 8M Switchboard — ${pr.name}`,
          discipline: 'Electrical',
          category: 'switch_socket',
          floorLevel: pr.floorLevel,
          constructionStage: 6,
          position: [swX, Number((baseY + 1.22).toFixed(3)), swZ],
          dimensions: [0.28, 0.12, 0.04],
          rotationY: Math.PI / 2,
          material: 'Modular 8-Module Glass Switchboard (Switches, Socket, USB & Fan Regulator)',
          color: '#F8FAFC',
          roomLabel: pr.name,
          notes: 'switchboard_point_photo_ready',
        });
      }
    }
  }

  // -------------------------------------------------------
  // 6. Sit-Out Porch Slab, Surrounding Designer Grill & Bench
  // -------------------------------------------------------
  if (spec.includeExterior) {
    const plotHalfW = spec.plotWidthM / 2;
    const plotHalfL = spec.plotLengthM / 2;
    const mainDoor =
      elements.find(
        (e) => e.floorLevel === 0 && e.category === 'door' && e.name.toLowerCase().includes('main')
      ) ?? elements.find((e) => e.floorLevel === 0 && e.category === 'door');

    const parkLeft = spec.residentialZones.parkingSide === 'Front-Left';
    const livingSideSign = parkLeft ? 1 : -1;
    const maxAllowedDepth = plotHalfL - maxZ - 0.85; // reserve space for granite steps + gate clearance
    const sitD = Number(Math.max(1.25, Math.min(2.05, maxAllowedDepth)).toFixed(2));
    const sitW = Number(Math.min(3.8, Math.max(2.6, (maxX - minX) * 0.36)).toFixed(2));

    if (maxAllowedDepth >= 1.2) {
      const doorX = mainDoor ? mainDoor.position[0] : (minX + maxX) / 2;
      const sitCz = Number((maxZ + sitD / 2 + 0.04).toFixed(3));
      const sitBaseY = 0.0;
      const sitH = plinthH;

      // Keep strictly clear of parked cars, sliding gate, and compound walls
      const isSitSpotClear = (cx: number, wTry: number) => {
        if (cx - wTry / 2 < -plotHalfW + 0.35 || cx + wTry / 2 > plotHalfW - 0.35) return false;
        const hitCar = elements.some(
          (e) =>
            e.category === 'car_parking' &&
            Math.abs(e.position[0] - cx) < (e.dimensions[0] + wTry) / 2 + 0.28 &&
            Math.abs(e.position[2] - sitCz) < (e.dimensions[2] + sitD) / 2 + 0.28
        );
        if (hitCar) return false;
        const hitGate = elements.some(
          (e) =>
            e.category === 'gate' &&
            Math.abs(e.position[0] - cx) < (e.dimensions[0] + wTry) / 2 + 0.15 &&
            Math.abs(e.position[2] - sitCz) < (e.dimensions[2] + sitD) / 2 + 0.68
        );
        return !hitGate;
      };

      const sitCandidates: number[] = [
        doorX,
        doorX + livingSideSign * 0.8,
        doorX + livingSideSign * 1.45,
        Math.max(minX + sitW / 2 + 0.15, maxX - sitW / 2 - 0.15),
        Math.min(maxX - sitW / 2 - 0.15, minX + sitW / 2 + 0.15),
      ].map((v) =>
        Number(
          Math.max(minX + sitW / 2 + 0.05, Math.min(maxX - sitW / 2 - 0.05, v)).toFixed(3)
        )
      );

      let finalSitX: number | null = null;
      let finalSitW = sitW;
      for (const candX of sitCandidates) {
        if (isSitSpotClear(candX, sitW)) {
          finalSitX = candX;
          break;
        }
      }
      if (finalSitX === null) {
        const compactW = Number(Math.max(2.1, sitW - 0.7).toFixed(2));
        for (const candX of sitCandidates) {
          if (isSitSpotClear(candX, compactW)) {
            finalSitX = candX;
            finalSitW = compactW;
            break;
          }
        }
      }

      if (finalSitX !== null) {
        add('EXT-SIT', {
          name: 'Front Sit-Out RCC Slab & Flamed Granite Steps',
          discipline: 'Exterior',
          category: 'canopy',
          floorLevel: 0,
          constructionStage: 8,
          position: [finalSitX, sitBaseY, sitCz],
          dimensions: [finalSitW, sitH, sitD],
          rotationY: 0,
          material: 'Extended Sit-Out RCC Slab, Granite Anti-Skid Deck Tile & Twin Steps',
          color: '#D6D3D1',
          notes: tagShowcaseFeatureNotes('sit_out_slab_with_steps', 'sit_out_slab'),
        });

        // Surrounding designer MS / Timber / Glass safety grill railing around sit-out
        add('EXT-GRL', {
          name: 'Sit-Out Designer Safety Grill & Corner Columns',
          discipline: 'Exterior',
          category: 'canopy',
          floorLevel: 0,
          constructionStage: 8,
          position: [finalSitX, Number((sitH + 0.01).toFixed(3)), sitCz],
          dimensions: [finalSitW, 0.96, sitD],
          rotationY: 0,
          material: 'Powder-Coated MS Vertical Grill Railing, Teak Top Cap & Entry Opening',
          color: spec.trimDoorColor || '#1E293B',
          notes: tagShowcaseFeatureNotes('sit_out_surrounding_grill', 'sit_out_grill'),
        });

        // Place Sit-Out Bench on the outer side wing farthest from the Main Door walkway
        const benchLen = Number(Math.min(1.22, Math.max(0.9, sitD - 0.48)).toFixed(2));
        const benchDepth = 0.54;
        const leftWingX = Number((finalSitX - finalSitW / 2 + benchDepth / 2 + 0.14).toFixed(3));
        const rightWingX = Number((finalSitX + finalSitW / 2 - benchDepth / 2 - 0.14).toFixed(3));
        const benchX =
          Math.abs(rightWingX - doorX) >= Math.abs(leftWingX - doorX) ? rightWingX : leftWingX;
        const benchZ = Number((sitCz + 0.06).toFixed(3));
        const benchClearsDoor =
          !mainDoor ||
          Math.abs(benchX - mainDoor.position[0]) > (benchDepth + mainDoor.dimensions[0]) / 2 + 0.35 ||
          Math.abs(benchZ - mainDoor.position[2]) > (benchLen + mainDoor.dimensions[2]) / 2 + 0.55;

        if (benchClearsDoor) {
          add('EXT-BNC', {
            name: 'Sit-Out Teak & MS Outdoor Lounge Bench',
            discipline: 'Exterior',
            category: 'sofa',
            floorLevel: 0,
            constructionStage: 8,
            position: [benchX, Number((sitH + 0.02).toFixed(3)), benchZ],
            dimensions: [benchLen, 0.78, benchDepth],
            rotationY: Math.PI / 2,
            material: 'Weatherproof Burma Teak Slatted Sit-Out Bench w/ Cushion & Planter',
            color: '#92400E',
            notes: tagShowcaseFeatureNotes('sit_out_seating', 'sit_out_bench'),
          });
        }
      }
    }

    // -------------------------------------------------------
    // 7. External Attached Bathroom & Toilet at the Back + Simple Outdoor Utility Bay + Full MEP
    //    (Zero collisions with Septic Tank, Rear Doors, Rear Windows, Pedestals & Compound Wall)
    // -------------------------------------------------------
    const wallPad = 0.36;
    const rearInnerZ = -plotHalfL + wallPad;
    const rearClearDepth = minZ - rearInnerZ;
    if (rearClearDepth >= 1.15) {
      const unitD = Number(Math.min(1.42, Math.max(0.96, rearClearDepth - 0.16)).toFixed(2));
      // Place strictly behind main rear building wall minZ, leaving at least 0.04m seam so doors/walls stay distinct
      const unitZ = Number((minZ - unitD / 2 - 0.04).toFixed(3));
      const unitMinZ = unitZ - unitD / 2;
      const unitMaxZ = unitZ + unitD / 2;
      const bathW = Number(Math.min(2.0, Math.max(1.55, (maxX - minX) * 0.24)).toFixed(2));
      const bayW = Number(Math.min(1.85, Math.max(1.35, (maxX - minX) * 0.22)).toFixed(2));

      const rearDoors = elements.filter(
        (e) => e.floorLevel === 0 && e.category === 'door' && e.position[2] <= minZ + 0.45
      );
      const rearWindows = elements.filter(
        (e) => e.floorLevel === 0 && e.category === 'window' && e.position[2] <= minZ + 0.45
      );
      const rearObstacles = elements.filter(
        (e) =>
          e.floorLevel === 0 &&
          ['septic_tank', 'borewell', 'tree', 'car_parking'].includes(e.category)
      );

      const isRearZoneClear = (cx: number, cw: number, checkDoorsAndWindows: boolean): boolean => {
        if (cx - cw / 2 < -plotHalfW + wallPad + 0.06 || cx + cw / 2 > plotHalfW - wallPad - 0.06) {
          return false;
        }
        // Check septic tank, borewell, parked cars & trees
        for (const ob of rearObstacles) {
          const ox =
            Math.min(cx + cw / 2 + 0.22, ob.position[0] + ob.dimensions[0] / 2) -
            Math.max(cx - cw / 2 - 0.22, ob.position[0] - ob.dimensions[0] / 2);
          const oz =
            Math.min(unitMaxZ + 0.2, ob.position[2] + ob.dimensions[2] / 2) -
            Math.max(unitMinZ - 0.2, ob.position[2] - ob.dimensions[2] / 2);
          if (ox > 0.01 && oz > 0.01) return false;
        }
        if (checkDoorsAndWindows) {
          for (const dr of rearDoors) {
            const ox =
              Math.min(cx + cw / 2 + 0.28, dr.position[0] + dr.dimensions[0] / 2) -
              Math.max(cx - cw / 2 - 0.28, dr.position[0] - dr.dimensions[0] / 2);
            if (ox > 0.01) return false;
          }
          for (const wn of rearWindows) {
            const ox =
              Math.min(cx + cw / 2 + 0.14, wn.position[0] + wn.dimensions[0] / 2) -
              Math.max(cx - cw / 2 - 0.14, wn.position[0] - wn.dimensions[0] / 2);
            if (ox > 0.01) return false;
          }
        }
        return true;
      };

      // Candidate X positions for the enclosed External Bathroom + Attached Toilet (avoiding septic tank, rear door, rear windows)
      const stepXs: number[] = [];
      for (
        let sx = plotHalfW - wallPad - bathW / 2 - 0.12;
        sx >= -plotHalfW + wallPad + bathW / 2 + 0.12;
        sx -= 0.35
      ) {
        stepXs.push(Number(sx.toFixed(3)));
      }
      const sepEl = elements.find((e) => e.category === 'septic_tank');
      // Sort candidates to favor opposite half from septic tank and flush within rear house wall span
      stepXs.sort((a, b) => {
        const aInHouse = a >= minX && a <= maxX ? 0 : 1;
        const bInHouse = b >= minX && b <= maxX ? 0 : 1;
        if (aInHouse !== bInHouse) return aInHouse - bInHouse;
        const sepX = sepEl ? sepEl.position[0] : -plotHalfW * 0.3;
        return Math.abs(b - sepX) - Math.abs(a - sepX);
      });

      let chosenBathX: number | null = null;
      for (const candX of stepXs) {
        if (isRearZoneClear(candX, bathW, true)) {
          chosenBathX = candX;
          break;
        }
      }
      if (chosenBathX === null) {
        for (const candX of stepXs) {
          if (isRearZoneClear(candX, bathW, false)) {
            chosenBathX = candX;
            break;
          }
        }
      }

      if (chosenBathX !== null) {
        const bx = chosenBathX;
        const bHalfW = bathW / 2;
        const bHalfD = unitD / 2;
        const wallT = 0.12;
        const floorSlabH = 0.1;
        const roomWallH = 2.18;
        const roofBaseY = Number((floorSlabH + roomWallH).toFixed(3));
        const roofT = 0.12;
        const extLabel = 'External Attached Bathroom & Toilet';

        // Pick Outdoor Wash Bay side adjacent to External Bathroom (+X or -X whichever fits clear of obstacles)
        const bayCandidatesX = [
          Number((bx - bHalfW - bayW / 2).toFixed(3)),
          Number((bx + bHalfW + bayW / 2).toFixed(3)),
        ];
        let bayX =
          bayCandidatesX.find((cx) => isRearZoneClear(cx, bayW, true)) ??
          bayCandidatesX.find((cx) => isRearZoneClear(cx, bayW, false)) ??
          null;
        if (bayX === null) {
          const compactBayW = 1.15;
          const compactCands = bayCandidatesX.map((cx) =>
            cx < bx
              ? Number((bx - bHalfW - compactBayW / 2).toFixed(3))
              : Number((bx + bHalfW + compactBayW / 2).toFixed(3))
          );
          bayX =
            compactCands.find((cx) => isRearZoneClear(cx, compactBayW, true)) ??
            compactCands.find((cx) => isRearZoneClear(cx, compactBayW, false)) ??
            null;
        }
        const finalBayW = bayX !== null && Math.abs(Math.abs(bayX - bx) - (bHalfW + bayW / 2)) > 0.1 ? 1.15 : bayW;
        // Door faces the Outdoor Bay (or outward toward center if bay was placed on that side)
        const bayOnLeft = bayX !== null ? bayX < bx : bx > 0;
        const doorWallX = Number((bx + (bayOnLeft ? -bHalfW + wallT / 2 : bHalfW - wallT / 2)).toFixed(3));
        const farSideWallX = Number((bx + (bayOnLeft ? bHalfW - wallT / 2 : -bHalfW + wallT / 2)).toFixed(3));
        const inSign = bayOnLeft ? 1 : -1; // points inward from doorWallX into bath center

        // 1. Register RoomZone so realistic bathroom mosaic tiles automatically render inside
        rooms.push({
          id: 'RM-EXT-BATH',
          name: extLabel,
          floorLevel: 0,
          x: bx,
          z: unitZ,
          width: Math.max(1.2, bathW - wallT * 2),
          depth: Math.max(0.76, unitD - wallT * 2),
          floorFinish: 'Anti-skid Mosaic Toilet Tile',
          fillHex: '#CCFBF1',
        });

        // 2. Plinth Floor Slab + Roof Slab + Waterproofing (Roof + Wet-Area)
        add('EXT-BTH', {
          name: 'External Bathroom & Toilet RCC Floor Plinth',
          discipline: 'Exterior',
          category: 'canopy',
          floorLevel: 0,
          constructionStage: 5,
          position: [bx, 0, unitZ],
          dimensions: [bathW, floorSlabH, unitD],
          rotationY: 0,
          material: 'RCC Anti-Skid Sunken Bath Slab + 2-Coat Waterproofing Screed',
          color: '#CBD5E1',
          notes: tagShowcaseFeatureNotes('ext_rear_bath_plinth', 'ext_rear_bath'),
        });
        add('EXT-BTH', {
          name: 'External Bathroom & Toilet RCC Roof Slab',
          discipline: 'Structural',
          category: 'slab',
          floorLevel: 0,
          constructionStage: 5,
          position: [bx, roofBaseY, unitZ],
          dimensions: [bathW + 0.14, roofT, unitD + 0.14],
          rotationY: 0,
          material: `RCC ${spec.concreteGrade} Waterproofed Weather-Shade Roof Slab`,
          color: '#94A3B8',
          concreteGrade: spec.concreteGrade,
        });
        add('EXT-BTH', {
          name: 'External Bathroom Roof Waterproofing Coat',
          discipline: 'Exterior',
          category: 'canopy',
          floorLevel: 0,
          constructionStage: 8,
          position: [bx, Number((roofBaseY + roofT).toFixed(3)), unitZ],
          dimensions: [bathW + 0.08, 0.04, unitD + 0.08],
          rotationY: 0,
          material: '2-Coat Elastomeric Acrylic Roof Waterproofing Membrane',
          color: '#38BDF8',
          notes: tagShowcaseFeatureNotes('ext_bath_roof_wp', 'roof_waterproofing'),
        });
        add('EXT-BTH', {
          name: 'External Toilet Wet-Area Waterproofing & Dado Seal',
          discipline: 'Plumbing',
          category: 'canopy',
          floorLevel: 0,
          constructionStage: 6,
          position: [bx, floorSlabH + 0.005, unitZ],
          dimensions: [bathW - wallT * 2, 0.02, unitD - wallT * 2],
          rotationY: 0,
          material: 'Polymer Cementitious Waterproof Membrane + 2.1m Glazed Dado Tile',
          color: '#2DD4BF',
          notes: tagShowcaseFeatureNotes('ext_bath_wet_wp', 'toilet_waterproofing'),
        });

        // 3. Masonry Enclosure Walls (Rear, House-Facing Buffer, Outer Side, Bay-Side Wall + Door + Ventilator)
        const wallColor = spec.exteriorPaintColor || '#F4EDE4';
        add('EXT-BTH', {
          name: 'External Bathroom Rear Wall',
          discipline: 'Architectural',
          category: 'wall',
          floorLevel: 0,
          constructionStage: 5,
          position: [bx, floorSlabH, Number((unitMinZ + wallT / 2).toFixed(3))],
          dimensions: [bathW, roomWallH, wallT],
          rotationY: 0,
          material: `${spec.wallMaterial} External Bath Masonry + 2.1m Ceramic Dado`,
          color: wallColor,
        });
        add('EXT-BTH', {
          name: 'External Bathroom House-Facing Wall',
          discipline: 'Architectural',
          category: 'wall',
          floorLevel: 0,
          constructionStage: 5,
          position: [bx, floorSlabH, Number((unitMaxZ - wallT / 2).toFixed(3))],
          dimensions: [bathW, roomWallH, wallT],
          rotationY: 0,
          material: `${spec.wallMaterial} External Bath Masonry + 2.1m Ceramic Dado`,
          color: wallColor,
        });
        add('EXT-BTH', {
          name: 'External Bathroom Outer Wall',
          discipline: 'Architectural',
          category: 'wall',
          floorLevel: 0,
          constructionStage: 5,
          position: [farSideWallX, floorSlabH, unitZ],
          dimensions: [wallT, roomWallH, Math.max(0.4, unitD - wallT * 2)],
          rotationY: 0,
          material: `${spec.wallMaterial} External Bath Masonry + 2.1m Ceramic Dado`,
          color: wallColor,
        });
        add('EXT-BTH', {
          name: 'External Bathroom Entry Wall',
          discipline: 'Architectural',
          category: 'wall',
          floorLevel: 0,
          constructionStage: 5,
          position: [doorWallX, floorSlabH, unitZ],
          dimensions: [wallT, roomWallH, Math.max(0.4, unitD - wallT * 2)],
          rotationY: 0,
          material: `${spec.wallMaterial} External Bath Entry Wall`,
          color: wallColor,
        });
        add('EXT-BTH', {
          name: 'External Bathroom Waterproof WPC Door D-EXT',
          discipline: 'Architectural',
          category: 'door',
          floorLevel: 0,
          constructionStage: 5,
          position: [doorWallX, floorSlabH, unitZ],
          dimensions: [0.16, 1.98, Number(Math.min(0.76, Math.max(0.62, unitD - wallT * 3)).toFixed(2))],
          rotationY: 0,
          material: 'Waterproof Solid WPC Door & Frame',
          color: spec.trimDoorColor || '#7C2D12',
          notes: 'ext_rear_bath',
        });
        add('EXT-BTH', {
          name: 'External Bathroom Louvered Ventilator V-EXT',
          discipline: 'Architectural',
          category: 'window',
          floorLevel: 0,
          constructionStage: 5,
          position: [bx, floorSlabH + 1.56, Number((unitMinZ + wallT / 2).toFixed(3))],
          dimensions: [0.54, 0.4, 0.16],
          rotationY: 0,
          material: 'UPVC Louvered Exhaust Ventilator Window',
          color: '#38BDF8',
          secondaryColor: spec.windowFrameColor || '#E2E8F0',
        });

        // 4. Complete External Bathroom & Toilet MEP (WC, Shower, Washbasin, Tap, CPVC Supply, UPVC SWR Drain, Conduit, Switch, LED, Exhaust)
        const wcX = Number(bx.toFixed(3));
        const shwX = Number((farSideWallX - inSign * 0.28).toFixed(3));
        const snkX = Number((doorWallX + inSign * 0.32).toFixed(3));
        const backFixZ = Number((unitMinZ + wallT + 0.34).toFixed(3));
        const shwZ = Number((unitMinZ + wallT + 0.28).toFixed(3));
        const frontFixZ = Number((unitMaxZ - wallT - 0.24).toFixed(3));

        add('MEP-WC', {
          name: 'External Bathroom Western WC',
          discipline: 'Plumbing',
          category: 'toilet',
          floorLevel: 0,
          constructionStage: 6,
          position: [wcX, floorSlabH, backFixZ],
          dimensions: [0.4, 0.76, 0.56],
          rotationY: 0,
          material: 'Vitreous Ceramic EWC w/ Concealed cistern & Jet Spray',
          color: '#FFFFFF',
          roomLabel: extLabel,
          notes: 'ext_rear_bath',
        });
        add('MEP-SHW', {
          name: 'External Bathroom Overhead Rain Shower',
          discipline: 'Plumbing',
          category: 'shower',
          floorLevel: 0,
          constructionStage: 6,
          position: [shwX, floorSlabH, shwZ],
          dimensions: [0.4, 1.98, 0.4],
          rotationY: 0,
          material: 'CP Brass Diverter + 8" Overhead Rain Shower & Health Faucet',
          color: '#BAE6FD',
          roomLabel: extLabel,
          notes: 'ext_rear_bath',
        });
        add('MEP-SNK', {
          name: 'External Bathroom Ceramic Washbasin',
          discipline: 'Plumbing',
          category: 'sink',
          floorLevel: 0,
          constructionStage: 6,
          position: [snkX, floorSlabH, frontFixZ],
          dimensions: [0.44, 0.84, 0.34],
          rotationY: Math.PI,
          material: 'Wall-Hung Ceramic Basin w/ Bottle Trap & Mirror',
          color: '#FFFFFF',
          roomLabel: extLabel,
          notes: 'ext_rear_bath',
        });
        add('MEP-TAP', {
          name: 'External Bathroom CP Brass Bib & Basin Taps',
          discipline: 'Plumbing',
          category: 'tap',
          floorLevel: 0,
          constructionStage: 6,
          position: [snkX, floorSlabH + 0.86, frontFixZ],
          dimensions: [0.14, 0.2, 0.16],
          rotationY: Math.PI,
          material: 'Heavy CP Brass Pillar Cock + Bucket Bib Tap',
          color: '#E2E8F0',
          roomLabel: extLabel,
          notes: 'ext_rear_bath',
        });

        // External Bathroom CPVC Supply Branch (routed clear below bath roof slab y < 2.15 & above pedestals y >= 0.24)
        const supplyOriginEl = elements.find((e) => e.category === 'pipe_supply');
        const supSrcX = supplyOriginEl ? supplyOriginEl.position[0] : bx;
        const supPathZ = Number(Math.max(unitMinZ + wallT + 0.06, Math.min(unitMaxZ - 0.06, minZ - 0.38)).toFixed(3));
        add('MEP-PLM', {
          name: 'External Bathroom CPVC Water Supply Line',
          discipline: 'Plumbing',
          category: 'pipe_supply',
          floorLevel: 0,
          constructionStage: 6,
          position: [bx, 0.32, supPathZ],
          dimensions: [0.03, 1.75, 0.03],
          rotationY: 0,
          material: 'Concealed In-Wall CPVC 25mm Hot & Cold Supply Loop',
          color: '#0284C7',
          diameterMm: 25,
          concealed: true,
          roomLabel: extLabel,
          notes: 'ext_rear_bath',
          routePoints: [
            [supSrcX, 0.32, supPathZ],
            [bx, 0.32, supPathZ],
            [bx, 1.92, supPathZ],
            [Number(shwX.toFixed(3)), 1.92, supPathZ],
          ],
        });

        // External Bathroom UPVC 110mm SWR Drain Line -> Septic Tank (strictly z <= minZ - 0.45 so clear of all building pedestals)
        const drainZ = Number(Math.min(unitZ, minZ - 0.48).toFixed(3));
        const tgtSepX = sepEl ? sepEl.position[0] : bx;
        const tgtSepZ = sepEl ? sepEl.position[2] : drainZ;
        add('MEP-DRN', {
          name: 'External Bathroom 110mm SWR Soil & Waste Drain',
          discipline: 'Plumbing',
          category: 'pipe_drain',
          floorLevel: 0,
          constructionStage: 6,
          position: [wcX, -0.14, drainZ],
          dimensions: [0.11, 0.25, 0.11],
          rotationY: 0,
          material: 'UPVC SWR 110mm Soil & Nahani Trap Drain to Septic Tank',
          color: '#EA580C',
          diameterMm: 110,
          concealed: true,
          roomLabel: extLabel,
          notes: 'ext_rear_bath',
          routePoints: [
            [wcX, 0.08, backFixZ],
            [wcX, -0.14, drainZ],
            [tgtSepX, -0.14, drainZ],
            [tgtSepX, -0.14, tgtSepZ],
          ],
        });

        // External Bathroom FRLS Electrical Conduit, Waterproof Switchboard, Mirror LED Tube & Exhaust Fan
        const swBoardX = Number((doorWallX + (bayOnLeft ? -0.05 : 0.05)).toFixed(3));
        const swBoardZ = Number((unitMaxZ - wallT - 0.14).toFixed(3));
        add('MEP-CND', {
          name: 'External Bathroom FRLS Electrical Conduit',
          discipline: 'Electrical',
          category: 'conduit',
          floorLevel: 0,
          constructionStage: 6,
          position: [bx, 1.25, unitMaxZ - wallT - 0.06],
          dimensions: [0.025, 0.9, 0.025],
          rotationY: 0,
          material: 'Concealed 25mm FRLS PVC Lighting & Exhaust Conduit',
          color: '#F59E0B',
          diameterMm: 25,
          concealed: true,
          roomLabel: extLabel,
          notes: 'ext_rear_bath',
          routePoints: [
            [swBoardX, 1.25, swBoardZ],
            [swBoardX, 2.02, swBoardZ],
            [bx, 2.02, Number((unitMinZ + wallT + 0.06).toFixed(3))],
          ],
        });
        add('MEP-SWB', {
          name: 'External Bathroom IP66 Switchboard & Geyser Socket',
          discipline: 'Electrical',
          category: 'switch_socket',
          floorLevel: 0,
          constructionStage: 6,
          position: [swBoardX, floorSlabH + 1.15, swBoardZ],
          dimensions: [0.16, 0.22, 0.06],
          rotationY: 0,
          material: 'Weatherproof IP66 6-Mod Switchboard (Light, Exhaust & Water Heater)',
          color: '#1E293B',
          roomLabel: extLabel,
          notes: 'ext_rear_bath',
        });
        add('MEP-TUB', {
          name: 'External Bathroom Mirror 12W LED Batten',
          discipline: 'Electrical',
          category: 'tube_light',
          floorLevel: 0,
          constructionStage: 6,
          position: [snkX, floorSlabH + 1.65, Number((frontFixZ - 0.05).toFixed(3))],
          dimensions: [0.62, 0.06, 0.08],
          rotationY: 0,
          material: 'IP44 Moisture-Proof 12W Mirror LED Tube Batten',
          color: '#FFFFFF',
          roomLabel: extLabel,
          notes: 'ext_rear_bath',
        });
        add('MEP-EXH', {
          name: 'External Bathroom Exhaust Fan',
          discipline: 'HVAC',
          category: 'exhaust',
          floorLevel: 0,
          constructionStage: 6,
          position: [bx, floorSlabH + 1.56, Number((unitMinZ + wallT + 0.04).toFixed(3))],
          dimensions: [0.24, 0.24, 0.14],
          rotationY: 0,
          material: '150mm High-Speed Louvered Bathroom Exhaust Fan',
          color: '#64748B',
          roomLabel: extLabel,
          notes: 'ext_rear_bath',
        });

        // 5. Simple Outdoor Utility / Wash Bay Area adjoining the External Bathroom
        if (bayX !== null) {
          add('EXT-BAY', {
            name: 'Rear Outdoor Utility & Wash Bay Apron Slab',
            discipline: 'Exterior',
            category: 'canopy',
            floorLevel: 0,
            constructionStage: 8,
            position: [bayX, 0, unitZ],
            dimensions: [finalBayW, floorSlabH, unitD],
            rotationY: 0,
            material: 'Flamed Anti-Skid Granite Outdoor Wash Bay Deck & Drainage Slope',
            color: '#D6D3D1',
            notes: tagShowcaseFeatureNotes('ext_rear_utility_bay', 'ext_utility_bay'),
          });
          add('EXT-BAY', {
            name: 'Rear Outdoor Utility Bay Shade Pergola Canopy',
            discipline: 'Exterior',
            category: 'canopy',
            floorLevel: 0,
            constructionStage: 8,
            position: [bayX, Number(Math.max(roofBaseY - 0.04, plinthH + 2.16).toFixed(3)), unitZ],
            dimensions: [finalBayW + 0.1, 0.1, unitD + 0.1],
            rotationY: 0,
            material: 'Galvanized MS Lean-To Utility Canopy & UV Polycarbonate Sheet',
            color: spec.trimDoorColor || '#334155',
            notes: tagShowcaseFeatureNotes('ext_rear_utility_pergola', 'ext_utility_bay'),
          });
          add('EXT-BAY', {
            name: 'Outdoor Bay Granite Wash Counter & Basin',
            discipline: 'Plumbing',
            category: 'sink',
            floorLevel: 0,
            constructionStage: 6,
            position: [bayX, floorSlabH, Number((unitMinZ + 0.34).toFixed(3))],
            dimensions: [Number(Math.min(0.95, finalBayW * 0.62).toFixed(2)), 0.82, 0.46],
            rotationY: 0,
            material: 'Jet-Black Granite Cloth-Wash Counter & SS Bowl',
            color: '#334155',
          });
          add('EXT-BAY', {
            name: 'Outdoor Utility Bay CP Brass Hose Bib Tap',
            discipline: 'Plumbing',
            category: 'tap',
            floorLevel: 0,
            constructionStage: 6,
            position: [bayX, floorSlabH + 0.85, Number((unitMinZ + 0.3).toFixed(3))],
            dimensions: [0.16, 0.22, 0.18],
            rotationY: 0,
            material: 'Heavy CP Brass Garden & Utility Wash Bib Tap',
            color: '#CBD5E1',
          });
        }
      }
    }
  }
}
