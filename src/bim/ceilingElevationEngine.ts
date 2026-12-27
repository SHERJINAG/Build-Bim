import type { BimElement, FacadeStyle, ProjectSpec, RoofStyle } from './types';

/**
 * Version 2 False Ceiling & Ceiling Design Styles
 * Applied across all 30 existing house/building presets and the 6 Real New Houses.
 */
export type CeilingVersionStyle =
  | 'coffered_grid'
  | 'slat_baffle'
  | 'curved_wave'
  | 'floating_tray'
  | 'vaulted_rafter'
  | 'acoustic_baffle';

/**
 * Version 2 Architectural Elevation Design Styles
 * Applied across all 30 existing house/building presets and the 6 Real New Houses.
 */
export type ElevationVersionStyle =
  | 'fluted_brise_soleil'
  | 'floating_frame_portal'
  | 'heritage_jaali_arch'
  | 'diagonal_kinetic_fins'
  | 'curtain_diagrid_glass'
  | 'tropical_breezeblock';

export interface DesignStyleMeta<T extends string> {
  id: T;
  label: string;
  shortLabel: string;
  description: string;
  swatchHex: string;
}

export const CEILING_VERSION_STYLES: DesignStyleMeta<CeilingVersionStyle>[] = [
  {
    id: 'coffered_grid',
    label: 'V2 Coffered Grid & Chandelier',
    shortLabel: 'Coffered Grid',
    description: 'Deep multi-bay recessed coffers with brass/walnut ribs, linear LED cove channels & central halo ring.',
    swatchHex: '#D97706',
  },
  {
    id: 'slat_baffle',
    label: 'V2 Teak Acoustic Slat & Track',
    shortLabel: 'Timber Slats',
    description: 'Burma teak linear acoustic slats over matte charcoal felt with recessed magnetic LED track bars.',
    swatchHex: '#92400E',
  },
  {
    id: 'curved_wave',
    label: 'V2 Sculpted Double-Wave Ribbon',
    shortLabel: 'Wave Ribbon',
    description: 'Parametric layered curved gypsum ribbon tray with dual backlit contour glow channels.',
    swatchHex: '#0EA5E9',
  },
  {
    id: 'floating_tray',
    label: 'V2 Shadow-Gap Floating Island',
    shortLabel: 'Floating Tray',
    description: 'Minimalist perimeter shadow-gap gypsum island with warm indirect halo wash & starlight spots.',
    swatchHex: '#64748B',
  },
  {
    id: 'vaulted_rafter',
    label: 'V2 Vaulted Timber Rafter Ceiling',
    shortLabel: 'Timber Rafters',
    description: 'Exposed pitched timber rafters, whitewashed T&G boarding & warm brass pendant fixtures.',
    swatchHex: '#78350F',
  },
  {
    id: 'acoustic_baffle',
    label: 'V2 Modular Acoustic Baffle Grid',
    shortLabel: 'Acoustic Grid',
    description: 'Crisp suspended baffle fins, recessed 600×600 LED panel diffusers & linear HVAC slot vents.',
    swatchHex: '#334155',
  },
];

export const ELEVATION_VERSION_STYLES: DesignStyleMeta<ElevationVersionStyle>[] = [
  {
    id: 'fluted_brise_soleil',
    label: 'V2 Fluted Brise-Soleil & Cantilever',
    shortLabel: 'Fluted Fins',
    description: 'Double-height fluted WPC/teak sun-breaker blades, cantilevered fascia eyebrow & warm LED soffit wash.',
    swatchHex: '#B45309',
  },
  {
    id: 'floating_frame_portal',
    label: 'V2 Architectural C-Frame Portal',
    shortLabel: 'C-Frame Portal',
    description: 'Bold monolithic concrete C-frame portal wrapping a recessed louver privacy screen & planter ledge.',
    swatchHex: '#475569',
  },
  {
    id: 'heritage_jaali_arch',
    label: 'V2 Carved Jaali & Classical Arch',
    shortLabel: 'Jaali & Arch',
    description: 'Geometric CNC terracotta/sandstone jaali screen, molded horizontal cornice & flanking pilasters.',
    swatchHex: '#9A3412',
  },
  {
    id: 'diagonal_kinetic_fins',
    label: 'V2 Diagonal Kinetic Louver Screen',
    shortLabel: 'Diagonal Fins',
    description: 'Angled anodized aluminum blades with crisp shadow reveal bands & architectural LED edge ribbon.',
    swatchHex: '#1D4ED8',
  },
  {
    id: 'curtain_diagrid_glass',
    label: 'V2 Curtain-Wall Mullion & Glass Fin',
    shortLabel: 'Glass Mullion',
    description: 'Structural anodized mullion-transom grid, tinted glass fin accent & sleek floating eyebrow canopy.',
    swatchHex: '#0284C7',
  },
  {
    id: 'tropical_breezeblock',
    label: 'V2 Terracotta Breeze-Block & Planter',
    shortLabel: 'Breeze-Block',
    description: 'Perforated terracotta breeze-block screen wall, timber-soffit hood & lush green facade planter trough.',
    swatchHex: '#15803D',
  },
];

export function getCeilingStyleMeta(style: CeilingVersionStyle): DesignStyleMeta<CeilingVersionStyle> {
  return CEILING_VERSION_STYLES.find((c) => c.id === style) ?? CEILING_VERSION_STYLES[0];
}

export function getElevationStyleMeta(style: ElevationVersionStyle): DesignStyleMeta<ElevationVersionStyle> {
  return ELEVATION_VERSION_STYLES.find((e) => e.id === style) ?? ELEVATION_VERSION_STYLES[0];
}

export interface PresetDesignPair {
  ceilingStyle: CeilingVersionStyle;
  elevationStyle: ElevationVersionStyle;
}

/**
 * Bespoke New-Version Ceiling & Elevation pairing for every single one of the 30 existing presets
 * plus the 6 Real New Houses (total 36 mapped designs).
 */
export const PRESET_DESIGN_V2_MAP: Record<string, PresetDesignPair> = {
  // 1..10: Houses & Villas
  'house-kaveri-curved-duplex': { ceilingStyle: 'curved_wave', elevationStyle: 'fluted_brise_soleil' },
  'house-chettinad-courtyard': { ceilingStyle: 'vaulted_rafter', elevationStyle: 'heritage_jaali_arch' },
  'house-kerala-nalukettu-villa': { ceilingStyle: 'vaulted_rafter', elevationStyle: 'tropical_breezeblock' },
  'house-cantilever-glass-villa': { ceilingStyle: 'floating_tray', elevationStyle: 'curtain_diagrid_glass' },
  'house-mediterranean-arch-bungalow': { ceilingStyle: 'coffered_grid', elevationStyle: 'heritage_jaali_arch' },
  'house-l-shape-garden-villa': { ceilingStyle: 'slat_baffle', elevationStyle: 'tropical_breezeblock' },
  'house-minimalist-triplex-cube': { ceilingStyle: 'floating_tray', elevationStyle: 'floating_frame_portal' },
  'house-eco-verandah-farmhouse': { ceilingStyle: 'vaulted_rafter', elevationStyle: 'tropical_breezeblock' },
  'house-compact-20x40-smart': { ceilingStyle: 'curved_wave', elevationStyle: 'diagonal_kinetic_fins' },
  'house-twin-gable-heritage': { ceilingStyle: 'coffered_grid', elevationStyle: 'heritage_jaali_arch' },

  // 11..14: Apartments
  'apt-boutique-stilt-4floor': { ceilingStyle: 'floating_tray', elevationStyle: 'floating_frame_portal' },
  'apt-stepped-sky-condo': { ceilingStyle: 'curved_wave', elevationStyle: 'curtain_diagrid_glass' },
  'apt-twin-wing-residency': { ceilingStyle: 'coffered_grid', elevationStyle: 'fluted_brise_soleil' },
  'apt-coliving-studio-block': { ceilingStyle: 'slat_baffle', elevationStyle: 'diagonal_kinetic_fins' },

  // 15..19: Hospitals & Clinics
  'hosp-multispecialty-medical': { ceilingStyle: 'acoustic_baffle', elevationStyle: 'curtain_diagrid_glass' },
  'hosp-maternity-child-care': { ceilingStyle: 'curved_wave', elevationStyle: 'fluted_brise_soleil' },
  'hosp-diagnostic-imaging': { ceilingStyle: 'acoustic_baffle', elevationStyle: 'diagonal_kinetic_fins' },
  'hosp-rural-phc-clinic': { ceilingStyle: 'vaulted_rafter', elevationStyle: 'heritage_jaali_arch' },
  'hosp-dental-eye-specialty': { ceilingStyle: 'floating_tray', elevationStyle: 'curtain_diagrid_glass' },

  // 20..24: Commercial & Hotels
  'comm-it-glass-techpark': { ceilingStyle: 'acoustic_baffle', elevationStyle: 'curtain_diagrid_glass' },
  'comm-shopping-mall-arcade': { ceilingStyle: 'curved_wave', elevationStyle: 'diagonal_kinetic_fins' },
  'comm-heritage-resort-hotel': { ceilingStyle: 'coffered_grid', elevationStyle: 'heritage_jaali_arch' },
  'comm-coworking-startup-hub': { ceilingStyle: 'slat_baffle', elevationStyle: 'floating_frame_portal' },
  'comm-highway-restaurant-plaza': { ceilingStyle: 'vaulted_rafter', elevationStyle: 'tropical_breezeblock' },

  // 25..30: Civic & Industrial
  'civic-smart-school-campus': { ceilingStyle: 'acoustic_baffle', elevationStyle: 'tropical_breezeblock' },
  'civic-convention-auditorium': { ceilingStyle: 'curved_wave', elevationStyle: 'diagonal_kinetic_fins' },
  'ind-precision-cnc-plant': { ceilingStyle: 'acoustic_baffle', elevationStyle: 'diagonal_kinetic_fins' },
  'ind-logistics-fulfillment': { ceilingStyle: 'acoustic_baffle', elevationStyle: 'floating_frame_portal' },
  'ind-pharma-cleanroom-lab': { ceilingStyle: 'acoustic_baffle', elevationStyle: 'curtain_diagrid_glass' },
  'ind-ev-service-solar-hub': { ceilingStyle: 'slat_baffle', elevationStyle: 'fluted_brise_soleil' },

  // 6 Brand-New Real Signature Houses (v2 Series)
  'real-travertine-courtyard-2026': { ceilingStyle: 'coffered_grid', elevationStyle: 'floating_frame_portal' },
  'real-scandi-timber-louver-villa': { ceilingStyle: 'slat_baffle', elevationStyle: 'fluted_brise_soleil' },
  'real-monolith-concrete-teak': { ceilingStyle: 'floating_tray', elevationStyle: 'diagonal_kinetic_fins' },
  'real-biophilic-terracotta-duplex': { ceilingStyle: 'vaulted_rafter', elevationStyle: 'tropical_breezeblock' },
  'real-floating-roof-glass-bungalow': { ceilingStyle: 'curved_wave', elevationStyle: 'curtain_diagrid_glass' },
  'real-engawa-zen-courtyard-home': { ceilingStyle: 'acoustic_baffle', elevationStyle: 'heritage_jaali_arch' },
};

export function resolveCeilingStyle(spec: ProjectSpec): CeilingVersionStyle {
  if (spec.ceilingStyle) return spec.ceilingStyle;
  if (spec.modelPresetId && PRESET_DESIGN_V2_MAP[spec.modelPresetId]) {
    return PRESET_DESIGN_V2_MAP[spec.modelPresetId].ceilingStyle;
  }
  if (spec.buildingType === 'Hospital' || spec.buildingType === 'Industrial Facility') {
    return 'acoustic_baffle';
  }
  if (spec.roofStyle === 'Sloped Tile') return 'vaulted_rafter';
  if (spec.facadeStyle === 'Minimalist Glass') return 'floating_tray';
  if (spec.facadeStyle === 'Traditional Chettinad' || spec.facadeStyle === 'Mediterranean Arch') {
    return 'coffered_grid';
  }
  return 'curved_wave';
}

export function resolveElevationStyle(spec: ProjectSpec): ElevationVersionStyle {
  if (spec.elevationStyle) return spec.elevationStyle;
  if (spec.modelPresetId && PRESET_DESIGN_V2_MAP[spec.modelPresetId]) {
    return PRESET_DESIGN_V2_MAP[spec.modelPresetId].elevationStyle;
  }
  if (spec.facadeStyle === 'Minimalist Glass') return 'curtain_diagrid_glass';
  if (spec.facadeStyle === 'Traditional Chettinad' || spec.facadeStyle === 'Mediterranean Arch') {
    return 'heritage_jaali_arch';
  }
  if (spec.facadeStyle === 'Kerala Courtyard') return 'tropical_breezeblock';
  if (spec.facadeStyle === 'Industrial Cladding') return 'diagonal_kinetic_fins';
  return 'fluted_brise_soleil';
}

const CEIL_TAG_RE = /\[ceiling_v2:([a-z_]+)\]/;
const ELEV_TAG_RE = /\[elev_v2:([a-z_]+)\]/;

export function tagCeilingNotes(existing: string | undefined, style: CeilingVersionStyle): string {
  const cleaned = (existing ?? '').replace(CEIL_TAG_RE, '').trim();
  return cleaned ? `${cleaned} [ceiling_v2:${style}]` : `[ceiling_v2:${style}]`;
}

export function tagElevationNotes(existing: string | undefined, style: ElevationVersionStyle): string {
  const cleaned = (existing ?? '').replace(ELEV_TAG_RE, '').trim();
  return cleaned ? `${cleaned} [elev_v2:${style}]` : `[elev_v2:${style}]`;
}

export function parseCeilingStyleFromElement(el: Pick<BimElement, 'notes' | 'material'>): CeilingVersionStyle {
  const m = el.notes?.match(CEIL_TAG_RE);
  if (m && CEILING_VERSION_STYLES.some((s) => s.id === m[1])) {
    return m[1] as CeilingVersionStyle;
  }
  const mat = el.material.toLowerCase();
  if (mat.includes('coffer')) return 'coffered_grid';
  if (mat.includes('slat') || mat.includes('track')) return 'slat_baffle';
  if (mat.includes('wave') || mat.includes('ribbon')) return 'curved_wave';
  if (mat.includes('rafter') || mat.includes('vault')) return 'vaulted_rafter';
  if (mat.includes('acoustic') || mat.includes('baffle')) return 'acoustic_baffle';
  return 'floating_tray';
}

export function parseElevationStyleFromElement(el: Pick<BimElement, 'notes' | 'material'>): ElevationVersionStyle {
  const m = el.notes?.match(ELEV_TAG_RE);
  if (m && ELEVATION_VERSION_STYLES.some((s) => s.id === m[1])) {
    return m[1] as ElevationVersionStyle;
  }
  const mat = el.material.toLowerCase();
  if (mat.includes('c-frame') || mat.includes('portal')) return 'floating_frame_portal';
  if (mat.includes('jaali') || mat.includes('arch')) return 'heritage_jaali_arch';
  if (mat.includes('diagonal') || mat.includes('kinetic')) return 'diagonal_kinetic_fins';
  if (mat.includes('curtain') || mat.includes('mullion')) return 'curtain_diagrid_glass';
  if (mat.includes('breeze') || mat.includes('planter')) return 'tropical_breezeblock';
  return 'fluted_brise_soleil';
}

export interface RealNewHouseDef {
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
 * 6 Brand-New Real Architectural Houses (2026 Signature Collection)
 * Featured alongside the 30 upgraded house/building presets in the Models Gallery.
 */
export const REAL_NEW_HOUSE_DEFS: RealNewHouseDef[] = [
  {
    id: 'real-travertine-courtyard-2026',
    name: 'New 1. Travertine Sky-Court Residence',
    buildingType: 'Modern Villa',
    tagline: 'Real-world stepped travertine C-frame portal, deep cantilevered balcony & coffered chandelier ceilings',
    footprintStyle: 'stepped_terrace',
    facadeStyle: 'Minimalist Glass',
    roofStyle: 'Pergola Hybrid',
    archCurveStyle: 'Orthogonal Box',
    ceilingStyle: 'coffered_grid',
    elevationStyle: 'floating_frame_portal',
    plotWidthFt: 46,
    plotLengthFt: 64,
    floorsCount: 2,
    floorHeightM: 3.35,
    bedrooms: 4,
    bathrooms: 4,
    carParkingSlots: 2,
    exteriorPaintColor: '#EDE6DB',
    interiorPaintColor: '#FAF7F2',
    accentPaintColor: '#3B342E',
    roofPaintColor: '#292524',
    trimDoorColor: '#57534E',
    compoundWallColor: '#44403C',
    windowFrameColor: '#1C1917',
    wallMaterial: 'AAC Block',
    concreteGrade: 'M25',
    steelGrade: 'Fe550',
    foundationType: 'Isolated Footing',
    location: 'Jubilee Hills / ECR Style',
  },
  {
    id: 'real-scandi-timber-louver-villa',
    name: 'New 2. Nordic-Tropical Timber Louver Villa',
    buildingType: 'Modern Villa',
    tagline: 'Warm limewash walls, tall vertical Burma teak brise-soleil fins & linear acoustic wood slat ceilings',
    footprintStyle: 'l_shape',
    facadeStyle: 'Contemporary Curved',
    roofStyle: 'Pergola Hybrid',
    archCurveStyle: 'Curved Modern',
    ceilingStyle: 'slat_baffle',
    elevationStyle: 'fluted_brise_soleil',
    plotWidthFt: 44,
    plotLengthFt: 60,
    floorsCount: 2,
    floorHeightM: 3.25,
    bedrooms: 3,
    bathrooms: 3,
    carParkingSlots: 2,
    exteriorPaintColor: '#F6F2EB',
    interiorPaintColor: '#FCFBF8',
    accentPaintColor: '#8C522E',
    roofPaintColor: '#27272A',
    trimDoorColor: '#713F12',
    compoundWallColor: '#78350F',
    windowFrameColor: '#27272A',
    wallMaterial: 'AAC Block',
    concreteGrade: 'M25',
    steelGrade: 'Fe500',
    foundationType: 'Isolated Footing',
    location: 'Indiranagar / Coimbatore Style',
  },
  {
    id: 'real-monolith-concrete-teak',
    name: 'New 3. Monolith Concrete & Teak Triplex',
    buildingType: 'Residential House',
    tagline: 'G+2 urban plot home with exposed concrete tones, diagonal kinetic louvers & shadow-gap floating ceilings',
    footprintStyle: 'cantilever_shift',
    facadeStyle: 'Minimalist Glass',
    roofStyle: 'Flat Terrace',
    archCurveStyle: 'Orthogonal Box',
    ceilingStyle: 'floating_tray',
    elevationStyle: 'diagonal_kinetic_fins',
    plotWidthFt: 40,
    plotLengthFt: 58,
    floorsCount: 3,
    floorHeightM: 3.15,
    bedrooms: 4,
    bathrooms: 4,
    carParkingSlots: 2,
    exteriorPaintColor: '#D6D9DD',
    interiorPaintColor: '#F8FAFC',
    accentPaintColor: '#1E293B',
    roofPaintColor: '#0F172A',
    trimDoorColor: '#7C2D12',
    compoundWallColor: '#334155',
    windowFrameColor: '#0F172A',
    wallMaterial: 'AAC Block',
    concreteGrade: 'M30',
    steelGrade: 'Fe550',
    foundationType: 'Combined Footing',
    location: 'Besant Nagar, Chennai',
  },
  {
    id: 'real-biophilic-terracotta-duplex',
    name: 'New 4. Biophilic Terracotta Screen Duplex',
    buildingType: 'Residential House',
    tagline: 'Perforated terracotta breeze-block facade, cascading planter ledges & vaulted exposed rafter ceilings',
    footprintStyle: 'u_courtyard',
    facadeStyle: 'Kerala Courtyard',
    roofStyle: 'Sloped Tile',
    archCurveStyle: 'Curved Modern',
    ceilingStyle: 'vaulted_rafter',
    elevationStyle: 'tropical_breezeblock',
    plotWidthFt: 38,
    plotLengthFt: 56,
    floorsCount: 2,
    floorHeightM: 3.25,
    bedrooms: 3,
    bathrooms: 3,
    carParkingSlots: 1,
    exteriorPaintColor: '#F3ECE1',
    interiorPaintColor: '#FEFDF9',
    accentPaintColor: '#B45339',
    roofPaintColor: '#9A3412',
    trimDoorColor: '#451A03',
    compoundWallColor: '#9A3412',
    windowFrameColor: '#451A03',
    wallMaterial: 'Clay Brick',
    concreteGrade: 'M25',
    steelGrade: 'Fe500',
    foundationType: 'Isolated Footing',
    location: 'Auroville / Kochi Style',
  },
  {
    id: 'real-floating-roof-glass-bungalow',
    name: 'New 5. Floating-Roof Glass Pavilion Home',
    buildingType: 'Modern Villa',
    tagline: 'Single-level luxury glass pavilion with wide steel overhang, mullion fins & double-wave ribbon ceilings',
    footprintStyle: 'verandah_wrap',
    facadeStyle: 'Minimalist Glass',
    roofStyle: 'Flat Terrace',
    archCurveStyle: 'Curved Modern',
    ceilingStyle: 'curved_wave',
    elevationStyle: 'curtain_diagrid_glass',
    plotWidthFt: 54,
    plotLengthFt: 70,
    floorsCount: 1,
    floorHeightM: 3.65,
    bedrooms: 3,
    bathrooms: 3,
    carParkingSlots: 2,
    exteriorPaintColor: '#F1F5F9',
    interiorPaintColor: '#FFFFFF',
    accentPaintColor: '#0F4C81',
    roofPaintColor: '#1E293B',
    trimDoorColor: '#0F172A',
    compoundWallColor: '#334155',
    windowFrameColor: '#0F172A',
    wallMaterial: 'AAC Block',
    concreteGrade: 'M25',
    steelGrade: 'Fe550',
    foundationType: 'Isolated Footing',
    location: 'Alibaug / ECR Beachfront Style',
  },
  {
    id: 'real-engawa-zen-courtyard-home',
    name: 'New 6. Indo-Japanese Engawa Zen House',
    buildingType: 'Modern Villa',
    tagline: 'Quiet central court, carved stone jaali arches, deep timber verandah & modular acoustic baffle ceilings',
    footprintStyle: 'atrium_rotunda',
    facadeStyle: 'Mediterranean Arch',
    roofStyle: 'Pergola Hybrid',
    archCurveStyle: 'Curved Modern',
    ceilingStyle: 'acoustic_baffle',
    elevationStyle: 'heritage_jaali_arch',
    plotWidthFt: 50,
    plotLengthFt: 66,
    floorsCount: 2,
    floorHeightM: 3.3,
    bedrooms: 4,
    bathrooms: 3,
    carParkingSlots: 2,
    exteriorPaintColor: '#EFECE6',
    interiorPaintColor: '#FAF9F6',
    accentPaintColor: '#5C4033',
    roofPaintColor: '#2E2A27',
    trimDoorColor: '#3E2723',
    compoundWallColor: '#5C4033',
    windowFrameColor: '#2E2A27',
    wallMaterial: 'Clay Brick',
    concreteGrade: 'M25',
    steelGrade: 'Fe500',
    foundationType: 'Isolated Footing',
    location: 'Mysuru / Kyoto-Inspired',
  },
];
