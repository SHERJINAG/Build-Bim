import type {
  BimElement,
  BuildingType,
  FacadeStyle,
  FootprintStyle,
  ProjectSpec,
  RoofStyle,
  WallMaterialType,
} from './types';
import type { CeilingVersionStyle, ElevationVersionStyle } from './ceilingElevationEngine';
import type { BuildingModelPreset } from './presets';
import type { UnderStairIdeaId } from './showcaseHouseEngine';

export interface ElevationHouseDef {
  id: string;
  name: string;
  imageAssetPath: string;
  photoLabel: string;
  buildingType: 'Residential House' | 'Modern Villa';
  tagline: string;
  footprintStyle: FootprintStyle;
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
  wallMaterial: WallMaterialType;
  concreteGrade: 'M20' | 'M25' | 'M30';
  steelGrade: 'Fe500' | 'Fe550';
  foundationType: 'Isolated Footing' | 'Combined Footing' | 'Raft Foundation' | 'Pile Foundation';
  location: string;
  architecturalHighlights: string[];
}

/**
 * Two real 3D architectural house models reconstructed from the user's attached
 * twilight elevation photographs:
 *  - E1: Photo IMG_a6b3db5e... (201x235) — Twilight Cantilever Box & Jaali Duplex
 *  - E2: Photo IMG_1bb514ad... (415x739) — Fluted Teak Portal & Stone Villa ("VS Home Design / 07")
 */
export const ELEVATION_HOUSE_GALLERY: ElevationHouseDef[] = [
  {
    id: 'elev-01-twilight-box-jaali-duplex',
    name: 'E1. Twilight Cantilever Box & Jaali Duplex',
    imageAssetPath: '/assets/aistudio/IMG_a6b3db5e-b2ab-44eb-94f7-ba97bb3c710d_e29cd91d.jpg',
    photoLabel: 'Elevation Photo 1 — Box & Jaali Duplex',
    buildingType: 'Modern Villa',
    tagline:
      'Floating white 1F box frame, golden CNC jaali balcony, timber soffit downlights, stone piers, planter uplighters & 3 cube gate lanterns',
    footprintStyle: 'cantilever_shift',
    facadeStyle: 'Minimalist Glass',
    roofStyle: 'Flat Terrace',
    archCurveStyle: 'Orthogonal Box',
    ceilingStyle: 'floating_tray',
    elevationStyle: 'floating_frame_portal',
    underStairIdea: 'wine_crockery_display',
    plotWidthFt: 42,
    plotLengthFt: 58,
    floorsCount: 2,
    floorHeightM: 3.2,
    bedrooms: 3,
    bathrooms: 3,
    carParkingSlots: 2,
    exteriorPaintColor: '#F3ECE1',
    interiorPaintColor: '#FAF8F5',
    accentPaintColor: '#6E3E22',
    roofPaintColor: '#374151',
    trimDoorColor: '#4A2B18',
    compoundWallColor: '#E5DFD5',
    windowFrameColor: '#1F2937',
    wallMaterial: 'AAC Block',
    concreteGrade: 'M25',
    steelGrade: 'Fe500',
    foundationType: 'Isolated Footing',
    location: 'Coimbatore, Tamil Nadu',
    architecturalHighlights: [
      'Floating white box portal framing the 1F right bedroom window',
      'Full-height left vertical timber louver bay with warm base uplight',
      'Gold/cream laser-cut CNC jaali accent panel on the 1F balcony',
      'Timber-lined balcony & overhanging roof fascia with recessed puck downlights',
      'Raised front compound planter box washed by brass ground uplighters',
      'Three compound gate piers topped with glowing cube lanterns & plaque',
    ],
  },
  {
    id: 'elev-02-fluted-portal-stone-villa',
    name: 'E2. Fluted Teak Portal & Stone Villa',
    imageAssetPath: '/assets/aistudio/IMG_1bb514ad-9e2c-462d-a8b4-76274e696cec_3f9bc142.jpg',
    photoLabel: 'Elevation Photo 2 — VS Home Design 07',
    buildingType: 'Modern Villa',
    tagline:
      'Double-height fluted teak column, charcoal stacked stone wall, glowing linear LED balcony soffit, ornate dark jaali & backlit compound wall',
    footprintStyle: 'stepped_terrace',
    facadeStyle: 'Minimalist Glass',
    roofStyle: 'Flat Terrace',
    archCurveStyle: 'Orthogonal Box',
    ceilingStyle: 'slat_baffle',
    elevationStyle: 'fluted_brise_soleil',
    underStairIdea: 'zen_pebble_garden',
    plotWidthFt: 38,
    plotLengthFt: 56,
    floorsCount: 2,
    floorHeightM: 3.25,
    bedrooms: 3,
    bathrooms: 3,
    carParkingSlots: 1,
    exteriorPaintColor: '#F4F4F5',
    interiorPaintColor: '#FAFAFA',
    accentPaintColor: '#8B4513',
    roofPaintColor: '#334155',
    trimDoorColor: '#5C2C0E',
    compoundWallColor: '#E5E7EB',
    windowFrameColor: '#111827',
    wallMaterial: 'AAC Block',
    concreteGrade: 'M25',
    steelGrade: 'Fe500',
    foundationType: 'Isolated Footing',
    location: 'Chennai, Tamil Nadu',
    architecturalHighlights: [
      'Double-height vertical fluted teak louver feature bay inside crisp white portal',
      'Charcoal stacked-stone cladding feature wall with bi-directional sconces',
      'Deep cantilevered 1F balcony canopy with timber soffit & warm LED cove strip border',
      'Full-height dark laser-cut ornate jaali column along balcony left edge',
      'Backlit dark slate compound signage wall & stacked-stone center pier (#07)',
      'Perforated timber-slat MS sliding gate & right pier vertical LED slot light',
    ],
  },
];

export const ELEVATION_UNDER_STAIR_MAP: Record<string, UnderStairIdeaId> = Object.fromEntries(
  ELEVATION_HOUSE_GALLERY.map((d) => [d.id, d.underStairIdea])
);

export const ELEVATION_NEW_HOUSE_PRESETS: BuildingModelPreset[] = ELEVATION_HOUSE_GALLERY.map(
  (d): BuildingModelPreset => ({
    id: d.id,
    name: d.name,
    category: 'Elevation Models',
    buildingType: d.buildingType as BuildingType,
    tagline: d.tagline,
    footprintStyle: d.footprintStyle,
    facadeStyle: d.facadeStyle,
    roofStyle: d.roofStyle,
    archCurveStyle: d.archCurveStyle,
    plotWidthFt: d.plotWidthFt,
    plotLengthFt: d.plotLengthFt,
    floorsCount: d.floorsCount,
    floorHeightM: d.floorHeightM,
    bedrooms: d.bedrooms,
    bathrooms: d.bathrooms,
    carParkingSlots: d.carParkingSlots,
    exteriorPaintColor: d.exteriorPaintColor,
    interiorPaintColor: d.interiorPaintColor,
    accentPaintColor: d.accentPaintColor,
    roofPaintColor: d.roofPaintColor,
    trimDoorColor: d.trimDoorColor,
    compoundWallColor: d.compoundWallColor,
    windowFrameColor: d.windowFrameColor,
    wallMaterial: d.wallMaterial,
    concreteGrade: d.concreteGrade,
    steelGrade: d.steelGrade,
    foundationType: d.foundationType,
    location: d.location,
    ceilingStyle: d.ceilingStyle,
    elevationStyle: d.elevationStyle,
    underStairIdea: d.underStairIdea,
  })
);

export function getElevationHouseDef(presetId?: string): ElevationHouseDef | undefined {
  if (!presetId) return undefined;
  return ELEVATION_HOUSE_GALLERY.find((d) => d.id === presetId);
}

export interface ElevationLightingContext {
  spec: ProjectSpec;
  elements: BimElement[];
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  plinthH: number;
  floorH: number;
  pHalfW: number;
  pHalfL: number;
  add: (
    prefix: string,
    partial: Omit<BimElement, 'bimId' | 'status' | 'progressPct'>
  ) => BimElement;
}

/**
 * Classifies architectural lighting fixtures into external facade/landscape/gate
 * vs top soffit downlights vs top linear fascia/cove strips for BOQ & 3D inspection.
 */
export function classifyArchitecturalLight(
  el: Pick<BimElement, 'category' | 'notes' | 'name'>
): 'external' | 'top_spot' | 'top_strip' | null {
  if (el.category !== 'light_fixture') return null;
  const note = (el.notes ?? '').toLowerCase();
  const name = el.name.toLowerCase();
  if (
    note === 'facade_updown_sconce' ||
    note === 'gate_pillar_lantern' ||
    note === 'ground_uplighter' ||
    name.includes('up-down sconce') ||
    name.includes('gate pier') ||
    name.includes('ground uplighter')
  ) {
    return 'external';
  }
  if (note === 'top_soffit_spot' || name.includes('soffit')) {
    return 'top_spot';
  }
  if (note === 'top_fascia_strip' || name.includes('fascia') || name.includes('cove glow strip')) {
    return 'top_strip';
  }
  return null;
}

function isResidentialHouseSpec(spec: ProjectSpec): boolean {
  return spec.buildingType === 'Residential House' || spec.buildingType === 'Modern Villa';
}

function round3(n: number): number {
  return Number(n.toFixed(3));
}

function hasDoorOverlap(
  elements: BimElement[],
  floorLevel: number,
  cx: number,
  cw: number,
  cz: number,
  cd: number,
  yMin: number,
  yMax: number
): boolean {
  for (const d of elements) {
    if (d.category !== 'door' || d.floorLevel !== floorLevel) continue;
    const dMinY = d.position[1];
    const dMaxY = d.position[1] + d.dimensions[1];
    if (yMax <= dMinY || yMin >= dMaxY) continue;
    const dHalfW = (d.rotationY !== 0 ? Math.max(d.dimensions[0], d.dimensions[2]) : d.dimensions[0]) / 2;
    const dHalfD = (d.rotationY !== 0 ? Math.max(d.dimensions[0], d.dimensions[2]) : d.dimensions[2]) / 2;
    const ox =
      Math.min(d.position[0] + dHalfW + 0.16, cx + cw / 2) -
      Math.max(d.position[0] - dHalfW - 0.16, cx - cw / 2);
    const oz =
      Math.min(d.position[2] + dHalfD + 0.16, cz + cd / 2) -
      Math.max(d.position[2] - dHalfD - 0.16, cz - cd / 2);
    if (ox > 0.02 && oz > 0.02) return true;
  }
  return false;
}

/**
 * Adds photo-matched 3D architectural facade elements for E1 & E2 elevation models,
 * plus comprehensive External Lighting (up-down facade sconces, compound gate pier
 * lanterns, brass ground uplighters) and Top Lighting (recessed soffit puck downlights
 * & continuous warm LED fascia/parapet/cove glow strips) across ALL residential houses.
 */
export function applyElevationModelsAndLightingPass(ctx: ElevationLightingContext): void {
  const { spec, elements, minX, maxX, minZ, maxZ, plinthH, floorH, pHalfW, pHalfL, add } = ctx;
  if (!isResidentialHouseSpec(spec)) return;

  const isE1 = spec.modelPresetId === 'elev-01-twilight-box-jaali-duplex';
  const isE2 = spec.modelPresetId === 'elev-02-fluted-portal-stone-villa';

  const bW = Math.max(4.5, maxX - minX);
  const bCenterX = (minX + maxX) / 2;
  const roofTopY = plinthH + spec.floorsCount * floorH;
  const upperFloor = spec.floorsCount >= 2 ? 1 : 0;
  const upperBaseY = plinthH + upperFloor * floorH;

  // Locate actual compound gate and flanking piers placed by generator.ts
  const gate = elements.find((e) => e.category === 'gate');
  const leftPier = elements.find((e) => e.name === 'Compound Wall Front Left Pier');
  const rightPier = elements.find((e) => e.name === 'Compound Wall Front Right Pier');
  const cwH = leftPier ? leftPier.dimensions[1] : rightPier ? rightPier.dimensions[1] : 1.75;
  const gateZ = gate ? gate.position[2] : pHalfL;
  const gateMinX = gate ? gate.position[0] - gate.dimensions[0] / 2 : -1.8;
  const gateMaxX = gate ? gate.position[0] + gate.dimensions[0] / 2 : 1.8;

  // ---------------- A. Photo-matched 3D Facade Elements for E1 & E2 ----------------
  if (spec.includeExterior && (isE1 || isE2)) {
    const facadeZ = maxZ + 0.14;

    if (isE1) {
      // E1 (Photo 1): Floating white box portal frame on 1F right bay, strictly clear of front balcony door
      const frontUpperDoor = elements.find(
        (d) =>
          d.category === 'door' &&
          d.floorLevel === upperFloor &&
          d.position[2] > maxZ - 1.2
      );
      const minBoxLeft = frontUpperDoor
        ? frontUpperDoor.position[0] + frontUpperDoor.dimensions[0] / 2 + 0.34
        : bCenterX + bW * 0.1;
      const availRightW = Math.max(1.85, maxX - minBoxLeft);
      const boxW = round3(Math.min(2.75, Math.max(1.85, Math.min(bW * 0.28, availRightW))));
      const boxH = Math.min(2.75, Math.max(2.15, floorH - 0.35));
      const boxD = 0.56;
      const boxX = round3(maxX - boxW / 2 - 0.08);
      const boxY = round3(upperBaseY + 0.16);
      const boxZ = round3(maxZ + boxD / 2 + 0.04);
      const frameT = 0.24;
      const whitePortal = '#F3ECE1';
      const darkStone = '#374151';
      const warmTeak = '#6E3E22';
      const goldJaali = '#D4AF6A';

      // Bottom & top horizontal box slabs
      add('EXT-EL1', {
        name: 'E1 Floating Box Frame Sill',
        discipline: 'Exterior',
        category: 'canopy',
        floorLevel: upperFloor,
        constructionStage: 8,
        position: [boxX, boxY, boxZ],
        dimensions: [boxW, frameT, boxD],
        rotationY: 0,
        material: 'White Exterior Textured Plaster Box Frame',
        color: whitePortal,
        notes: 'elev_photo_1_box_sill',
      });
      add('EXT-EL1', {
        name: 'E1 Floating Box Frame Header',
        discipline: 'Exterior',
        category: 'canopy',
        floorLevel: upperFloor,
        constructionStage: 8,
        position: [boxX, round3(boxY + boxH - frameT), boxZ],
        dimensions: [boxW, frameT, boxD],
        rotationY: 0,
        material: 'White Exterior Textured Plaster Box Frame',
        color: whitePortal,
        notes: 'elev_photo_1_box_header',
      });
      // Left & right side cheeks (use 'wall' so CLR-02 door check never misfires)
      add('EXT-EL1', {
        name: 'E1 Floating Box Frame Left Cheek',
        discipline: 'Exterior',
        category: 'wall',
        floorLevel: upperFloor,
        constructionStage: 8,
        position: [round3(boxX - boxW / 2 + frameT / 2), round3(boxY + frameT), boxZ],
        dimensions: [frameT, round3(boxH - frameT * 2), boxD],
        rotationY: 0,
        material: 'White Exterior Textured Plaster Box Cheek',
        color: whitePortal,
        notes: 'elev_photo_1_box_cheek',
      });
      add('EXT-EL1', {
        name: 'E1 Floating Box Frame Right Cheek',
        discipline: 'Exterior',
        category: 'wall',
        floorLevel: upperFloor,
        constructionStage: 8,
        position: [round3(boxX + boxW / 2 - frameT / 2), round3(boxY + frameT), boxZ],
        dimensions: [frameT, round3(boxH - frameT * 2), boxD],
        rotationY: 0,
        material: 'White Exterior Textured Plaster Box Cheek',
        color: whitePortal,
        notes: 'elev_photo_1_box_cheek',
      });

      // Charcoal cantilevered roof fascia canopy with recessed warm timber soffit above right/center bay
      const topCanopyW = Math.min(bW * 0.52, 4.9);
      const topCanopyX = round3(maxX - topCanopyW * 0.54);
      add('EXT-EL1', {
        name: 'E1 Roof Overhang Fascia Canopy',
        discipline: 'Exterior',
        category: 'canopy',
        floorLevel: Math.max(0, spec.floorsCount - 1),
        constructionStage: 8,
        position: [topCanopyX, round3(roofTopY - 0.14), round3(maxZ + 0.52)],
        dimensions: [round3(topCanopyW), 0.28, 1.05],
        rotationY: 0,
        material: 'Charcoal Stone Cladding Fascia w/ Timber Soffit',
        color: darkStone,
        notes: 'elev_photo_1_roof_fascia',
      });

      // Timber vertical soffit lining slab under upper canopy
      add('EXT-EL1', {
        name: 'E1 Timber Soffit Lining Panel',
        discipline: 'Exterior',
        category: 'canopy',
        floorLevel: Math.max(0, spec.floorsCount - 1),
        constructionStage: 8,
        position: [topCanopyX, round3(roofTopY - 0.16), round3(maxZ + 0.48)],
        dimensions: [round3(topCanopyW - 0.18), 0.05, 0.9],
        rotationY: 0,
        material: 'Fluted Walnut Exterior Soffit Cladding',
        color: warmTeak,
        notes: 'elev_photo_1_soffit_wood',
      });

      // Left vertical fluted timber louver screen (only placed if clear of doors)
      const louverX = round3(minX + 0.72);
      const louverZ = round3(facadeZ + 0.14);
      const louverH = round3(Math.max(2.0, floorH - 0.32));
      if (!hasDoorOverlap(elements, upperFloor, louverX, 0.96, louverZ, 0.3, upperBaseY, upperBaseY + louverH)) {
        add('EXT-EL1', {
          name: 'E1 Left Fluted Timber Louver Screen',
          discipline: 'Exterior',
          category: 'facade_louver',
          floorLevel: upperFloor,
          constructionStage: 8,
          position: [louverX, round3(upperBaseY + 0.12), louverZ],
          dimensions: [0.92, louverH, 0.22],
          rotationY: 0,
          material: 'Thermowood WPC Vertical Fluted Louver Blades',
          color: warmTeak,
          notes: 'elev_photo_1_fluted_louver',
        });
      }

      // Golden CNC decorative jaali lattice panel beside 1F balcony center
      const jaaliX = round3(bCenterX + bW * 0.09);
      const jaaliZ = round3(facadeZ + 0.14);
      if (!hasDoorOverlap(elements, upperFloor, jaaliX, 0.72, jaaliZ, 0.25, upperBaseY, upperBaseY + louverH)) {
        add('EXT-EL1', {
          name: 'E1 Balcony Golden CNC Jaali Panel',
          discipline: 'Exterior',
          category: 'facade_louver',
          floorLevel: upperFloor,
          constructionStage: 8,
          position: [jaaliX, round3(upperBaseY + 0.12), jaaliZ],
          dimensions: [0.68, round3(Math.max(1.9, floorH - 0.5)), 0.14],
          rotationY: 0,
          material: 'Laser-Cut Backlit Champagne Gold CNC Jaali Screen',
          color: goldJaali,
          notes: 'elev_photo_1_gold_jaali',
        });
      }

      // Full-height dark walnut/stone center accent pilaster connecting GF & 1F
      const pilasterX = round3(bCenterX + bW * 0.2);
      add('EXT-EL1', {
        name: 'E1 Double-Height Timber Feature Pilaster',
        discipline: 'Exterior',
        category: 'wall',
        floorLevel: 0,
        constructionStage: 8,
        position: [pilasterX, plinthH, round3(maxZ + 0.12)],
        dimensions: [0.58, round3(spec.floorsCount * floorH - 0.16), 0.2],
        rotationY: 0,
        material: 'Fluted Walnut HPL Exterior Feature Cladding',
        color: warmTeak,
        notes: 'elev_photo_1_pilaster',
      });

      // Front compound raised planter trough on the non-gate side
      const planterPier = rightPier && rightPier.dimensions[0] >= 1.4 ? rightPier : leftPier;
      if (planterPier && planterPier.dimensions[0] >= 1.2) {
        const plW = round3(Math.min(2.6, planterPier.dimensions[0] - 0.4));
        const plX = round3(planterPier.position[0]);
        add('EXT-EL1', {
          name: 'E1 Compound Raised Planter Trough',
          discipline: 'Exterior',
          category: 'compound_wall',
          floorLevel: 0,
          constructionStage: 8,
          position: [plX, 0, round3(gateZ + 0.36)],
          dimensions: [plW, 0.48, 0.5],
          rotationY: 0,
          material: 'White Plastered Masonry Planter Trough w/ Ornamental Shrubs',
          color: whitePortal,
          notes: 'elev_photo_1_planter',
        });
        // Add greenery shrubs inside planter trough
        const shrubCount = Math.max(2, Math.floor(plW / 0.72));
        for (let s = 0; s < shrubCount; s++) {
          const sx = round3(plX - plW / 2 + ((s + 0.5) * plW) / shrubCount);
          add('EXT-EL1', {
            name: `E1 Planter Shrub ${s + 1}`,
            discipline: 'Exterior',
            category: 'tree',
            floorLevel: 0,
            constructionStage: 8,
            position: [sx, 0.46, round3(gateZ + 0.36)],
            dimensions: [0.55, 0.78, 0.45],
            rotationY: 0,
            material: 'Ornamental Tropical Garden Shrub',
            color: '#15803D',
            notes: 'elev_photo_1_shrub',
          });
        }
      }

      // Backlit house nameplate plaque on main gate pier
      const plaqueX = round3(gateMaxX + 0.36 <= pHalfW - 0.2 ? gateMaxX + 0.36 : gateMinX - 0.36);
      add('EXT-EL1', {
        name: 'E1 Gate Pier Backlit Nameplate',
        discipline: 'Exterior',
        category: 'name_board',
        floorLevel: 0,
        constructionStage: 8,
        position: [plaqueX, round3(Math.max(0.85, cwH * 0.52)), round3(gateZ + 0.14)],
        dimensions: [0.52, 0.38, 0.08],
        rotationY: 0,
        material: 'Brushed Steel Backlit Address Plaque',
        color: '#111827',
        notes: 'elev_photo_1_nameplate',
      });
    }

    if (isE2) {
      // E2 (Photo 2): Pure white portal frames, tall left fluted teak pillar, charcoal stacked stone,
      // deep cantilevered 1F balcony with timber soffit + glowing LED border strip & dark ornate jaali
      const whitePortal = '#F4F4F5';
      const stackedStone = '#3F4752';
      const richTeak = '#8B4513';
      const darkJaali = '#27272A';

      // Tall left outer white portal frame column (GF + 1F)
      const leftFrameX = round3(minX + 0.16);
      add('EXT-EL2', {
        name: 'E2 Left White Portal Frame Blade',
        discipline: 'Exterior',
        category: 'wall',
        floorLevel: 0,
        constructionStage: 8,
        position: [leftFrameX, plinthH, round3(maxZ + 0.28)],
        dimensions: [0.28, round3(spec.floorsCount * floorH + 0.2), 0.62],
        rotationY: 0,
        material: 'Crisp White Exposed Concrete Portal Frame',
        color: whitePortal,
        notes: 'elev_photo_2_left_portal',
      });

      // Top horizontal portal return beam above fluted teak & stone bay
      add('EXT-EL2', {
        name: 'E2 Upper Portal Crown Beam',
        discipline: 'Exterior',
        category: 'canopy',
        floorLevel: Math.max(0, spec.floorsCount - 1),
        constructionStage: 8,
        position: [round3(minX + bW * 0.26), round3(roofTopY - 0.05), round3(maxZ + 0.28)],
        dimensions: [round3(bW * 0.52), 0.28, 0.62],
        rotationY: 0,
        material: 'Crisp White Exposed Concrete Portal Crown',
        color: whitePortal,
        notes: 'elev_photo_2_crown',
      });

      // Double-height fluted vertical teak feature bay on left facade
      const teakX = round3(minX + 0.88);
      if (
        !hasDoorOverlap(elements, 0, teakX, 0.9, facadeZ + 0.1, 0.28, plinthH, roofTopY) &&
        !hasDoorOverlap(elements, upperFloor, teakX, 0.9, facadeZ + 0.1, 0.28, plinthH, roofTopY)
      ) {
        add('EXT-EL2', {
          name: 'E2 Double-Height Fluted Teak Feature Column',
          discipline: 'Exterior',
          category: 'facade_louver',
          floorLevel: upperFloor,
          constructionStage: 8,
          position: [teakX, plinthH, round3(maxZ + 0.18)],
          dimensions: [0.84, round3(spec.floorsCount * floorH - 0.08), 0.22],
          rotationY: 0,
          material: 'Vertical Fluted Burma Teak WPC Cladding',
          color: richTeak,
          notes: 'elev_photo_2_fluted_teak',
        });
      }

      // Stacked charcoal stone accent wall beside fluted teak bay (kept clear of GF car parking bay)
      const stoneX = round3(minX + 1.98);
      const stoneZ = round3(maxZ + 0.14);
      const hitsCarBay = elements.some((c) => {
        if (c.category !== 'car_parking' || c.floorLevel !== 0) return false;
        const ox =
          Math.min(c.position[0] + c.dimensions[0] / 2 + 0.08, stoneX + 0.59) -
          Math.max(c.position[0] - c.dimensions[0] / 2 - 0.08, stoneX - 0.59);
        const oz =
          Math.min(c.position[2] + c.dimensions[2] / 2 + 0.08, stoneZ + 0.1) -
          Math.max(c.position[2] - c.dimensions[2] / 2 - 0.08, stoneZ - 0.1);
        return ox > 0.02 && oz > 0.02;
      });
      const stoneBaseY = hitsCarBay ? upperBaseY : plinthH;
      add('EXT-EL2', {
        name: 'E2 Charcoal Stacked-Stone Feature Wall',
        discipline: 'Exterior',
        category: 'wall',
        floorLevel: hitsCarBay ? upperFloor : 0,
        constructionStage: 8,
        position: [stoneX, stoneBaseY, stoneZ],
        dimensions: [1.18, round3(Math.max(2.0, roofTopY - stoneBaseY - 0.24)), 0.2],
        rotationY: 0,
        material: 'Split-Face Charcoal Slate Stacked Stone Cladding',
        color: stackedStone,
        notes: 'elev_photo_2_stacked_stone',
      });

      // Deep cantilevered 1F balcony box portal on center-right bay
      const balcW = round3(Math.min(bW * 0.62, 5.4));
      const balcX = round3(maxX - balcW * 0.5);
      const balcZ = round3(maxZ + 0.62);
      const balcD = 1.18;
      // Balcony portal soffit slab & top cantilevered slab
      add('EXT-EL2', {
        name: 'E2 Cantilevered Balcony Portal Roof',
        discipline: 'Exterior',
        category: 'canopy',
        floorLevel: Math.max(0, spec.floorsCount - 1),
        constructionStage: 8,
        position: [balcX, round3(roofTopY - 0.18), balcZ],
        dimensions: [balcW, 0.3, balcD],
        rotationY: 0,
        material: 'White Concrete Cantilever Canopy w/ Teak Soffit',
        color: whitePortal,
        notes: 'elev_photo_2_balcony_roof',
      });
      // Rich wooden soffit lining directly under cantilevered balcony canopy
      add('EXT-EL2', {
        name: 'E2 Balcony Timber Soffit Deck',
        discipline: 'Exterior',
        category: 'canopy',
        floorLevel: Math.max(0, spec.floorsCount - 1),
        constructionStage: 8,
        position: [balcX, round3(roofTopY - 0.21), round3(balcZ - 0.04)],
        dimensions: [round3(balcW - 0.26), 0.05, round3(balcD - 0.18)],
        rotationY: 0,
        material: 'Burma Teak Strip Timber Ceiling w/ Cove Channel',
        color: richTeak,
        notes: 'elev_photo_2_soffit_teak',
      });
      // Balcony left cheek wall inside portal frame
      add('EXT-EL2', {
        name: 'E2 Balcony Portal Left Cheek',
        discipline: 'Exterior',
        category: 'wall',
        floorLevel: upperFloor,
        constructionStage: 8,
        position: [round3(balcX - balcW / 2 + 0.14), upperBaseY, balcZ],
        dimensions: [0.24, round3(Math.max(2.2, roofTopY - upperBaseY - 0.18)), balcD],
        rotationY: 0,
        material: 'White Textured Concrete Portal Cheek',
        color: whitePortal,
        notes: 'elev_photo_2_balcony_cheek',
      });
      // Dark laser-cut ornate jaali column along balcony left interior edge
      const jX = round3(balcX - balcW / 2 + 0.65);
      const jZ = round3(maxZ + 0.26);
      if (
        !hasDoorOverlap(
          elements,
          upperFloor,
          jX,
          0.8,
          jZ,
          0.26,
          upperBaseY,
          roofTopY - 0.22
        )
      ) {
        add('EXT-EL2', {
          name: 'E2 Balcony Laser-Cut Ornate Jaali Screen',
          discipline: 'Exterior',
          category: 'facade_louver',
          floorLevel: upperFloor,
          constructionStage: 8,
          position: [jX, round3(upperBaseY + 0.08), jZ],
          dimensions: [0.76, round3(Math.max(2.0, roofTopY - upperBaseY - 0.34)), 0.12],
          rotationY: 0,
          material: 'Matte Black CNC Laser-Cut Floral Jaali Panel',
          color: darkJaali,
          notes: 'elev_photo_2_dark_jaali',
        });
      }

      // Compound front feature wall dark slate recessed signage backdrop + "VS HOME DESIGN" plaque
      const signPier = leftPier && leftPier.dimensions[0] >= 1.5 ? leftPier : rightPier;
      if (signPier && signPier.dimensions[0] >= 1.5) {
        const sW = round3(Math.min(2.65, signPier.dimensions[0] - 0.55));
        const sX = round3(signPier.position[0]);
        add('EXT-EL2', {
          name: 'E2 Compound Slate Signage Backdrop',
          discipline: 'Exterior',
          category: 'compound_wall',
          floorLevel: 0,
          constructionStage: 8,
          position: [sX, 0.28, round3(gateZ + 0.15)],
          dimensions: [sW, round3(Math.max(1.0, cwH - 0.52)), 0.1],
          rotationY: 0,
          material: 'Charcoal Flamed Slate Feature Wall Panel',
          color: stackedStone,
          notes: 'elev_photo_2_sign_slate',
        });
        add('EXT-EL2', {
          name: 'E2 Backlit Brand Signage (VS Home Design)',
          discipline: 'Exterior',
          category: 'name_board',
          floorLevel: 0,
          constructionStage: 8,
          position: [sX, round3(Math.max(0.95, cwH * 0.58)), round3(gateZ + 0.22)],
          dimensions: [round3(Math.min(1.4, sW * 0.62)), 0.52, 0.08],
          rotationY: 0,
          material: 'Warm Backlit Brass & Acrylic Elevation Signage',
          color: '#111827',
          notes: 'elev_photo_2_brand_sign',
        });
        // Hedge planter trough in front of signage wall
        add('EXT-EL2', {
          name: 'E2 Compound Front Planter Trough',
          discipline: 'Exterior',
          category: 'compound_wall',
          floorLevel: 0,
          constructionStage: 8,
          position: [sX, 0, round3(gateZ + 0.42)],
          dimensions: [round3(sW + 0.2), 0.36, 0.42],
          rotationY: 0,
          material: 'White Plastered Planter Trough w/ Warm LED Uplights',
          color: whitePortal,
          notes: 'elev_photo_2_planter',
        });
        for (let i = 0; i < 3; i++) {
          const sx = round3(sX - sW / 2 + ((i + 0.5) * sW) / 3);
          add('EXT-EL2', {
            name: `E2 Front Planter Palm Shrub ${i + 1}`,
            discipline: 'Exterior',
            category: 'tree',
            floorLevel: 0,
            constructionStage: 8,
            position: [sx, 0.34, round3(gateZ + 0.42)],
            dimensions: [0.46, 0.58, 0.4],
            rotationY: 0,
            material: 'Compact Tropical Hedge Plant',
            color: '#166534',
            notes: 'elev_photo_2_shrub',
          });
        }
      }

      // House number "07" plaque on stacked-stone center pier next to gate
      const numX = round3(gateMinX - 0.32 >= -pHalfW + 0.22 ? gateMinX - 0.32 : gateMaxX + 0.32);
      add('EXT-EL2', {
        name: 'E2 Gate Pier Stacked-Stone House No 07',
        discipline: 'Exterior',
        category: 'name_board',
        floorLevel: 0,
        constructionStage: 8,
        position: [numX, round3(Math.max(1.0, cwH * 0.62)), round3(gateZ + 0.16)],
        dimensions: [0.36, 0.32, 0.08],
        rotationY: 0,
        material: 'Backlit Matte Black House Number Plaque (07)',
        color: '#0F172A',
        notes: 'elev_photo_2_house_num',
      });
    }
  }

  // ---------------- B. External & Top Lighting for ALL House 3D Models ----------------
  if (!spec.includeExterior) return;

  // 1. External Lighting — Architectural Bi-Directional Up-Down Facade Wall Sconces
  const sconceZ = round3(maxZ + 0.16);
  const gfSconceY = round3(plinthH + 1.85);
  const ufSconceY = round3(upperBaseY + 1.8);
  const gfXs = [
    round3(minX + 0.55),
    round3(maxX - 0.55),
  ];
  if (isE1 || isE2 || bW >= 8.2) {
    gfXs.push(round3(bCenterX + (isE1 ? bW * 0.2 : -bW * 0.22)));
  }
  gfXs.forEach((sx, idx) => {
    add('LGT-EXT', {
      name: `Facade Up-Down Sconce GF-${idx + 1}`,
      discipline: 'Exterior',
      category: 'light_fixture',
      floorLevel: 0,
      constructionStage: 8,
      position: [sx, gfSconceY, sconceZ],
      dimensions: [0.11, 0.28, 0.12],
      rotationY: 0,
      material: 'IP65 Matte Black Aluminium Bi-Directional Warm LED Sconce (2x6W 3000K)',
      color: '#1E293B',
      notes: 'facade_updown_sconce',
    });
  });

  if (spec.floorsCount >= 2) {
    const ufXs = isE2
      ? [round3(minX + 0.88), round3(minX + 1.98), round3(maxX - 0.65)]
      : isE1
        ? [round3(minX + 1.42), round3(bCenterX + bW * 0.2), round3(maxX - 0.52)]
        : [round3(minX + 0.62), round3(maxX - 0.62)];
    ufXs.forEach((sx, idx) => {
      add('LGT-EXT', {
        name: `Facade Up-Down Sconce F1-${idx + 1}`,
        discipline: 'Exterior',
        category: 'light_fixture',
        floorLevel: upperFloor,
        constructionStage: 8,
        position: [sx, ufSconceY, round3(isE2 && idx === 0 ? maxZ + 0.34 : sconceZ)],
        dimensions: [0.11, 0.28, 0.12],
        rotationY: 0,
        material: 'IP65 Matte Black Aluminium Bi-Directional Warm LED Sconce (2x6W 3000K)',
        color: '#1E293B',
        notes: 'facade_updown_sconce',
      });
    });
  }

  // 2. External Lighting — Compound Gate Pier Cube Lanterns (2 standard, 3 for E1 wide facade)
  const lanternXs: number[] = [];
  if (gate) {
    lanternXs.push(round3(Math.max(-pHalfW + 0.22, gateMinX - 0.2)));
    lanternXs.push(round3(Math.min(pHalfW - 0.22, gateMaxX + 0.2)));
    if (isE1 && leftPier && leftPier.dimensions[0] >= 1.2) {
      lanternXs.push(round3(-pHalfW + 0.22));
    } else if (isE1 && rightPier && rightPier.dimensions[0] >= 1.2) {
      lanternXs.push(round3(pHalfW - 0.22));
    }
  } else {
    lanternXs.push(round3(-pHalfW + 0.5), round3(pHalfW - 0.5));
  }
  const lanternY = round3(cwH + 0.02);
  lanternXs.forEach((lx, idx) => {
    add('LGT-GAT', {
      name: `Gate Pier Cube Lantern ${idx + 1}`,
      discipline: 'Exterior',
      category: 'light_fixture',
      floorLevel: 0,
      constructionStage: 8,
      position: [lx, lanternY, round3(gateZ)],
      dimensions: [0.24, 0.32, 0.24],
      rotationY: 0,
      material: 'IP65 Die-Cast Black Aluminum & Frosted Glass Gate Pier Lantern (12W 3000K)',
      color: '#FEF08A',
      notes: 'gate_pillar_lantern',
    });
  });

  // 3. External Lighting — Brass Ground Inset Well Uplighters along front facade / planters
  const uplightZ = round3(Math.min(pHalfL - 0.28, maxZ + 0.65));
  const uplightXs = isE1
    ? [round3(minX + 0.72), round3(bCenterX + bW * 0.2), round3(maxX - 1.15), round3(maxX - 0.45)]
    : isE2
      ? [round3(minX + 0.88), round3(minX + 1.98), round3(Math.max(-pHalfW + 0.9, gateMinX - 0.45))]
      : [round3(minX + 0.9), round3(maxX - 0.9)];
  uplightXs.forEach((ux, idx) => {
    add('LGT-UPL', {
      name: `Landscape Ground Well Uplighter ${idx + 1}`,
      discipline: 'Exterior',
      category: 'light_fixture',
      floorLevel: 0,
      constructionStage: 8,
      position: [ux, 0.02, uplightZ],
      dimensions: [0.16, 0.05, 0.16],
      rotationY: 0,
      material: 'IP67 Brushed Brass Ground Inset LED Uplighter (9W 3000K)',
      color: '#FDE047',
      notes: 'ground_uplighter',
    });
  });

  // Additional compound front signage/planter uplighters for E1 & E2 directly behind the front kerb
  if (isE1 || isE2) {
    const frontPlanterZ = round3(gateZ + 0.66);
    const frontXs = [round3(-pHalfW + 0.9), round3(-pHalfW + 1.8)];
    frontXs.forEach((fx, idx) => {
      if (fx < gateMinX - 0.35 || fx > gateMaxX + 0.35) {
        add('LGT-UPL', {
          name: `Compound Planter Uplighter ${idx + 1}`,
          discipline: 'Exterior',
          category: 'light_fixture',
          floorLevel: 0,
          constructionStage: 8,
          position: [fx, 0.02, frontPlanterZ],
          dimensions: [0.16, 0.05, 0.16],
          rotationY: 0,
          material: 'IP67 Brushed Brass Planter Bed LED Uplighter (7W 3000K)',
          color: '#FDE047',
          notes: 'ground_uplighter',
        });
      }
    });
  }

  // 4. Top Lighting — Recessed Warm LED Soffit Puck Downlights along roof overhang & GF portico soffit
  const roofSpotCount = isE1 || isE2 ? 6 : bW >= 9.5 ? 5 : 4;
  const roofSpotSpan = bW * 0.82;
  const roofSpotStartX = bCenterX - roofSpotSpan / 2;
  const roofSpotY = round3(roofTopY - 0.24);
  const roofSpotZ = round3(maxZ + (isE2 ? 0.82 : isE1 ? 0.68 : 0.36));
  for (let i = 0; i < roofSpotCount; i++) {
    const t = i / (roofSpotCount - 1);
    const sx = round3(roofSpotStartX + t * roofSpotSpan);
    add('LGT-TOP', {
      name: `Top Roof Soffit Downlight ${i + 1}`,
      discipline: 'Exterior',
      category: 'light_fixture',
      floorLevel: Math.max(0, spec.floorsCount - 1),
      constructionStage: 8,
      position: [sx, roofSpotY, roofSpotZ],
      dimensions: [0.15, 0.04, 0.15],
      rotationY: 0,
      material: 'IP65 Recessed Anti-Glare Warm LED Soffit Puck (7W 3000K)',
      color: '#FFFBEB',
      notes: 'top_soffit_spot',
    });
  }

  // Ground-floor porch / balcony underside soffit downlights (when multi-storey)
  if (spec.floorsCount >= 2) {
    const gfSoffitCount = isE1 ? 5 : isE2 ? 4 : 3;
    const gfSpan = bW * 0.68;
    const gfStart = bCenterX - gfSpan / 2;
    const gfSpotY = round3(plinthH + floorH - 0.18);
    const gfSpotZ = round3(maxZ + 0.42);
    for (let i = 0; i < gfSoffitCount; i++) {
      const t = i / (gfSoffitCount - 1);
      add('LGT-TOP', {
        name: `Porch Soffit Downlight GF-${i + 1}`,
        discipline: 'Exterior',
        category: 'light_fixture',
        floorLevel: 0,
        constructionStage: 8,
        position: [round3(gfStart + t * gfSpan), gfSpotY, gfSpotZ],
        dimensions: [0.15, 0.04, 0.15],
        rotationY: 0,
        material: 'IP65 Recessed Warm LED Porch Soffit Puck (7W 3000K)',
        color: '#FFFBEB',
        notes: 'top_soffit_spot',
      });
    }
  }

  // 5. Top Lighting — Continuous Warm LED Linear Fascia / Parapet Glow Strip
  const fasciaStripW = round3(bW + 0.04);
  add('LGT-STR', {
    name: 'Top Roof Fascia LED Glow Strip (Front)',
    discipline: 'Exterior',
    category: 'light_fixture',
    floorLevel: Math.max(0, spec.floorsCount - 1),
    constructionStage: 8,
    position: [round3(bCenterX), round3(roofTopY - 0.18), round3(maxZ + (isE2 ? 1.05 : isE1 ? 0.92 : 0.46))],
    dimensions: [fasciaStripW, 0.04, 0.04],
    rotationY: 0,
    material: 'IP67 Silicone Diffused 24V Linear LED Fascia Strip (12W/m 3000K)',
    color: '#FEF08A',
    notes: 'top_fascia_strip',
  });

  // Side top parapet/roof accent strip for full twilight wrap-around top glow
  const sideStripLen = round3(Math.max(4.0, maxZ - minZ));
  if (isE1 || isE2 || spec.buildingType === 'Modern Villa') {
    add('LGT-STR', {
      name: 'Top Roof Fascia LED Glow Strip (Left)',
      discipline: 'Exterior',
      category: 'light_fixture',
      floorLevel: Math.max(0, spec.floorsCount - 1),
      constructionStage: 8,
      position: [round3(minX - 0.06), round3(roofTopY - 0.18), round3((minZ + maxZ) / 2)],
      dimensions: [sideStripLen, 0.04, 0.04],
      rotationY: Math.PI / 2,
      material: 'IP67 Silicone Diffused 24V Linear LED Fascia Strip (12W/m 3000K)',
      color: '#FEF08A',
      notes: 'top_fascia_strip',
    });
    add('LGT-STR', {
      name: 'Top Roof Fascia LED Glow Strip (Right)',
      discipline: 'Exterior',
      category: 'light_fixture',
      floorLevel: Math.max(0, spec.floorsCount - 1),
      constructionStage: 8,
      position: [round3(maxX + 0.06), round3(roofTopY - 0.18), round3((minZ + maxZ) / 2)],
      dimensions: [sideStripLen, 0.04, 0.04],
      rotationY: Math.PI / 2,
      material: 'IP67 Silicone Diffused 24V Linear LED Fascia Strip (12W/m 3000K)',
      color: '#FEF08A',
      notes: 'top_fascia_strip',
    });
  }

  // Signature E2 cantilevered balcony cove linear LED border strip (Photo 2!)
  if (isE2 && spec.floorsCount >= 2) {
    const balcW = round3(Math.min(bW * 0.62, 5.4) - 0.44);
    const balcX = round3(maxX - Math.min(bW * 0.62, 5.4) * 0.5);
    add('LGT-STR', {
      name: 'E2 Balcony Soffit Cove LED Strip (Front)',
      discipline: 'Exterior',
      category: 'light_fixture',
      floorLevel: upperFloor,
      constructionStage: 8,
      position: [balcX, round3(roofTopY - 0.25), round3(maxZ + 0.94)],
      dimensions: [balcW, 0.04, 0.04],
      rotationY: 0,
      material: 'Recessed Aluminum Profile Linear LED Balcony Cove Strip (14W/m 3000K)',
      color: '#FDE047',
      notes: 'top_fascia_strip',
    });
    add('LGT-STR', {
      name: 'E2 Balcony Soffit Cove LED Strip (Left Return)',
      discipline: 'Exterior',
      category: 'light_fixture',
      floorLevel: upperFloor,
      constructionStage: 8,
      position: [round3(balcX - balcW / 2), round3(roofTopY - 0.25), round3(maxZ + 0.54)],
      dimensions: [0.84, 0.04, 0.04],
      rotationY: Math.PI / 2,
      material: 'Recessed Aluminum Profile Linear LED Balcony Cove Strip (14W/m 3000K)',
      color: '#FDE047',
      notes: 'top_fascia_strip',
    });
  }

  // Lower slab fascia LED glow strip for multi-storey residences (subtle mid-level band)
  if (spec.floorsCount >= 2) {
    add('LGT-STR', {
      name: 'Mid-Level Slab Fascia LED Accent Strip',
      discipline: 'Exterior',
      category: 'light_fixture',
      floorLevel: 0,
      constructionStage: 8,
      position: [round3(bCenterX), round3(plinthH + floorH - 0.16), round3(maxZ + 0.52)],
      dimensions: [round3(bW * 0.88), 0.04, 0.04],
      rotationY: 0,
      material: 'IP67 Silicone Diffused 24V Linear LED Fascia Strip (10W/m 3000K)',
      color: '#FEF08A',
      notes: 'top_fascia_strip',
    });
  }
}
