import type {
  BimElement,
  BimProject,
  BuildingType,
  CustomRoomKind,
  FloorPlanConfig,
  ProjectSpec,
  RebarSpec,
  RoomZone,
  SlabCoverage,
  WallMaterialType,
  ZoneCorner,
} from './types';
import { supportsPackageTiers } from './types';
import {
  createDefaultIndustrialCampus,
  syncIndustrialCampusBuildings,
} from './industrialCampus';
import { feetToMeters } from './units';
import {
  getCeilingStyleMeta,
  getElevationStyleMeta,
  resolveCeilingStyle,
  resolveElevationStyle,
  tagCeilingNotes,
  tagElevationNotes,
} from './ceilingElevationEngine';
import { applyResidentialShowcasePass } from './showcaseHouseEngine';
import { applyElevationModelsAndLightingPass } from './elevationHousesEngine';

export function isLargeScaleBuilding(type: BuildingType): boolean {
  return (
    type === 'Industrial Facility' ||
    type === 'Commercial Complex' ||
    type === 'Office Building' ||
    type === 'Hospital'
  );
}

export function createDefaultFloorConfigs(
  floorsCount: number,
  buildingType: BuildingType
): FloorPlanConfig[] {
  const industrial = buildingType === 'Industrial Facility';
  const large = isLargeScaleBuilding(buildingType);
  const configs: FloorPlanConfig[] = [];
  for (let f = 0; f < floorsCount; f++) {
    configs.push({
      floorLevel: f,
      slabCoverage: f === 0 ? 'Full Slab' : industrial ? 'Side Mezzanines' : 'Full Slab',
      stairZone: 'Rear-Right',
      hasCorridor: f >= 1,
      corridorWidthM: large ? 2.1 : 1.3,
      bedroomsOnFloor: f === 0 ? 1 : 2,
      toiletsOnFloor: 1,
      hasMensToilet: large,
      mensToiletZone: 'Rear-Left',
      hasWomensToilet: large,
      womensToiletZone: 'Center-Left',
      hasPantry: large && f === 0,
      pantryZone: 'Front-Left',
      hasOffice: large,
      officeZone: 'Front-Right',
      extWallFront: industrial ? 'Solid Concrete Block' : 'Clay Brick',
      extWallRear: industrial ? 'Aerocon Panel' : 'Clay Brick',
      extWallLeft: industrial ? 'Solid Concrete Block' : 'Clay Brick',
      extWallRight: industrial ? 'Solid Concrete Block' : 'Clay Brick',
      intWallType: industrial ? 'Aerocon Panel' : 'Clay Brick',
      doorWalls: f === 0 ? ['Front', 'Rear'] : [],
      windowWalls: ['Front', 'Left', 'Right'],
    });
  }
  return configs;
}

export function getDefaultProjectSpec(type: BuildingType = 'Residential House'): ProjectSpec {
  const industrial = type === 'Industrial Facility';
  const hospital = type === 'Hospital';
  const large = isLargeScaleBuilding(type);
  const floorsCount = hospital ? 3 : 2;
  return {
    projectName: industrial
      ? 'Sriperumbudur Precision Manufacturing Plant'
      : hospital
        ? 'Cauvery Multi-Specialty Medical Hospital'
        : large
          ? `Chennai ${type}`
          : 'Kaveri Residence — Tamil Nadu G+1 Villa',
    location: industrial
      ? 'Sriperumbudur, Tamil Nadu'
      : hospital
        ? 'Greams Road, Chennai, Tamil Nadu'
        : 'Chennai, Tamil Nadu',
    buildingType: type,
    plotWidthM: industrial ? feetToMeters(80) : hospital ? feetToMeters(64) : large ? feetToMeters(62) : feetToMeters(40),
    plotLengthM: industrial ? feetToMeters(110) : hospital ? feetToMeters(84) : large ? feetToMeters(82) : feetToMeters(60),
    floorsCount,
    floorHeightM: industrial ? 4.2 : hospital ? 3.6 : large ? 3.5 : 3.1,
    budgetInr: industrial ? 24500000 : hospital ? 38500000 : large ? 28000000 : 6800000,
    concreteGrade: industrial || hospital ? 'M30' : 'M25',
    steelGrade: industrial || hospital ? 'Fe550' : 'Fe500',
    wallMaterial: industrial ? 'Solid Concrete Block' : hospital ? 'AAC Block' : 'Clay Brick',
    foundationType: industrial ? 'Combined Footing' : hospital ? 'Raft Foundation' : 'Isolated Footing',
    roofStyle: industrial ? 'Industrial Truss' : hospital ? 'Flat Terrace' : 'Pergola Hybrid',
    archCurveStyle: 'Curved Modern',
    modelPresetId: industrial
      ? 'ind-precision-cnc-plant'
      : hospital
        ? 'hosp-multispecialty-medical'
        : 'house-kaveri-curved-duplex',
    footprintStyle: hospital ? 'atrium_rotunda' : 'rect',
    facadeStyle: industrial
      ? 'Industrial Cladding'
      : hospital
        ? 'Minimalist Glass'
        : 'Contemporary Curved',
    exteriorPaintColor: industrial ? '#CBD5E1' : hospital ? '#F8FAFC' : '#F4EDE4',
    interiorPaintColor: hospital ? '#EFF6FF' : '#F8FAFC',
    accentPaintColor: industrial ? '#1D4ED8' : hospital ? '#0284C7' : '#B45339',
    roofPaintColor: industrial ? '#475569' : hospital ? '#0F172A' : '#451A03',
    trimDoorColor: industrial ? '#334155' : hospital ? '#0284C7' : '#7C2D12',
    compoundWallColor: industrial ? '#334155' : hospital ? '#0284C7' : '#B45339',
    windowFrameColor: industrial ? '#475569' : hospital ? '#CBD5E1' : '#E2E8F0',
    bedrooms: hospital ? 4 : 3,
    bathrooms: hospital ? 4 : 2,
    carParkingSlots: hospital ? 3 : 1,
    residentialZones: {
      parkingSide: 'Front-Left',
      livingZone: 'Front-Right',
      kitchenZone: 'Center-Left',
      masterBedZone: 'Rear-Left',
      stairZone: 'Rear-Right',
    },
    floorConfigs: createDefaultFloorConfigs(floorsCount, type),
    machineBay: {
      enabled: industrial,
      machineName: '5-Axis Heavy CNC Gantry Press',
      zone: 'Center-Right',
      widthM: 4.2,
      depthM: 5.4,
      heightM: 5.8,
    },
    pebStructure: industrial,
    industrialClusterCount: industrial ? 12 : 0,
    industrialCampusBuildings: industrial
      ? createDefaultIndustrialCampus(12, feetToMeters(80), feetToMeters(110), 4.2)
      : undefined,
    includeParking: !industrial,
    includeBalcony: !industrial,
    includeTerrace: true,
    includeInteriors: true,
    includePlumbing: true,
    includeElectrical: true,
    includeHvac: true,
    includeExterior: true,
    interiorTier: supportsPackageTiers(type) ? 'Normal' : undefined,
    exteriorTier: supportsPackageTiers(type) ? 'Normal' : undefined,
  };
}

class IdFactory {
  private counters: Record<string, number> = {};
  next(prefix: string): string {
    this.counters[prefix] = (this.counters[prefix] ?? 0) + 1;
    return `${prefix}-${String(this.counters[prefix]).padStart(3, '0')}`;
  }
}

function zoneToCoords(
  zone: ZoneCorner,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  boxW: number,
  boxD: number,
  margin = 0.35
): { x: number; z: number } {
  const isLeft = zone.endsWith('Left');
  const isFront = zone.startsWith('Front');
  const isRear = zone.startsWith('Rear');

  const x = isLeft ? minX + boxW / 2 + margin : maxX - boxW / 2 - margin;
  const z = isRear
    ? minZ + boxD / 2 + margin
    : isFront
      ? maxZ - boxD / 2 - margin
      : (minZ + maxZ) / 2;

  return { x: Number(x.toFixed(3)), z: Number(z.toFixed(3)) };
}

function fitZoneToSlab(zone: ZoneCorner, cov: SlabCoverage): ZoneCorner | null {
  if (cov === 'No Intermediate Slab') return null;
  if (cov === 'Full Slab' || cov === 'Side Mezzanines') return zone;
  if (cov === 'Mezzanine Left' && zone.endsWith('Right')) {
    return zone.replace('Right', 'Left') as ZoneCorner;
  }
  if (cov === 'Mezzanine Right' && zone.endsWith('Left')) {
    return zone.replace('Left', 'Right') as ZoneCorner;
  }
  if (cov === 'Mezzanine Rear' && zone.startsWith('Front')) {
    return zone.replace('Front', 'Rear') as ZoneCorner;
  }
  return zone;
}

function avoidGridLine(val: number, grid: number[], minClearance = 0.56): number {
  let res = val;
  for (let pass = 0; pass < 2; pass++) {
    for (const g of grid) {
      if (Math.abs(res - g) < minClearance) {
        const mid = (grid[0] + grid[grid.length - 1]) / 2;
        const dir = res === g ? (res <= mid ? 1 : -1) : Math.sign(res - g);
        res = g + dir * minClearance;
      }
    }
  }
  return Number(res.toFixed(3));
}

function carveStairwellSlabCutouts(
  elements: BimElement[],
  totalFloors: number,
  includeTerrace: boolean
): void {
  const stairs = elements.filter((e) => e.category === 'stair');
  if (stairs.length === 0) return;

  for (const st of stairs) {
    const nextFloor = st.floorLevel + 1;
    const targetFloor = nextFloor >= totalFloors ? (includeTerrace ? 99 : -999) : nextFloor;
    if (targetFloor === -999) continue;

    // Leave a crisp header lip where Flight 2 top tread meets the upper floor slab (+d/2)
    const holeW = Number(Math.max(1.2, st.dimensions[0] + 0.08).toFixed(3));
    const holeD = Number(Math.max(1.4, st.dimensions[2] - 0.12).toFixed(3));
    const holeX = st.position[0];
    const holeZ = Number((st.position[2] - 0.06).toFixed(3));
    const hMinX = holeX - holeW / 2;
    const hMaxX = holeX + holeW / 2;
    const hMinZ = holeZ - holeD / 2;
    const hMaxZ = holeZ + holeD / 2;

    for (const el of elements) {
      if (el.category !== 'slab' || el.floorLevel !== targetFloor || el.shapeProfile === 'curved_arc') continue;
      if (el.name.toLowerCase().includes('verandah')) continue;

      const sMinX = el.position[0] - el.dimensions[0] / 2;
      const sMaxX = el.position[0] + el.dimensions[0] / 2;
      const sMinZ = el.position[2] - el.dimensions[2] / 2;
      const sMaxZ = el.position[2] + el.dimensions[2] / 2;

      const cMinX = Math.max(sMinX + 0.09, hMinX);
      const cMaxX = Math.min(sMaxX - 0.09, hMaxX);
      const cMinZ = Math.max(sMinZ + 0.09, hMinZ);
      const cMaxZ = Math.min(sMaxZ - 0.09, hMaxZ);

      if (cMaxX - cMinX >= 0.45 && cMaxZ - cMinZ >= 0.45) {
        if (!el.cutouts) el.cutouts = [];
        el.cutouts.push({
          x: Number(((cMinX + cMaxX) / 2).toFixed(3)),
          z: Number(((cMinZ + cMaxZ) / 2).toFixed(3)),
          width: Number((cMaxX - cMinX).toFixed(3)),
          depth: Number((cMaxZ - cMinZ).toFixed(3)),
        });
      }
    }
  }
}

export function generateProjectFromSpec(
  rawSpec: ProjectSpec,
  existingId?: string,
  prevVersion = 0,
  prevHistory: BimProject['history'] = [],
  note = 'Parametric BIM Model Generated'
): BimProject {
  // Normalize floorConfigs length to match floorsCount
  const floorConfigs: FloorPlanConfig[] = [];
  const baseDefaults = createDefaultFloorConfigs(rawSpec.floorsCount, rawSpec.buildingType);
  for (let f = 0; f < rawSpec.floorsCount; f++) {
    const existing = rawSpec.floorConfigs?.[f];
    const merged = existing ? { ...baseDefaults[f], ...existing, floorLevel: f } : baseDefaults[f];
    // Guarantee Ground Floor (f === 0) retains a rear back exit door unless custom overrides
    if (f === 0 && !merged.doorWalls.includes('Rear')) {
      merged.doorWalls = [...merged.doorWalls, 'Rear'];
    }
    floorConfigs.push(merged);
  }
  const isIndSpec = rawSpec.buildingType === 'Industrial Facility';
  const clampedCampusCount = isIndSpec
    ? Math.max(0, Math.min(20, Math.round(rawSpec.industrialClusterCount ?? 12)))
    : 0;
  const campusBuildings = isIndSpec
    ? syncIndustrialCampusBuildings(
        clampedCampusCount,
        rawSpec.industrialCampusBuildings,
        Math.max(7.5, rawSpec.plotWidthM),
        Math.max(10.0, rawSpec.plotLengthM),
        Math.max(2.8, rawSpec.floorHeightM)
      )
    : undefined;
  const spec: ProjectSpec = {
    ...rawSpec,
    floorConfigs,
    pebStructure: isIndSpec ? (rawSpec.pebStructure ?? true) : rawSpec.pebStructure,
    industrialClusterCount: clampedCampusCount,
    industrialCampusBuildings: campusBuildings,
  };

  const ids = new IdFactory();
  const elements: BimElement[] = [];
  const rooms: RoomZone[] = [];

  const plotW = Math.max(7.5, spec.plotWidthM);
  const plotL = Math.max(10.0, spec.plotLengthM);

  const largeScale = isLargeScaleBuilding(spec.buildingType);
  const industrial = spec.buildingType === 'Industrial Facility';
  const hospital = spec.buildingType === 'Hospital';

  const sideSetback = Math.min(2.2, Math.max(0.9, plotW * 0.09));
  const frontSetback = Math.min(5.0, Math.max(2.4, plotL * 0.16));
  const rearSetback = !largeScale
    ? Math.min(2.85, Math.max(2.15, plotL * 0.118))
    : Math.min(2.4, Math.max(1.0, plotL * 0.08));

  const bW = Number((plotW - 2 * sideSetback).toFixed(3));
  const bL = Number((plotL - frontSetback - rearSetback).toFixed(3));
  const bCenterX = 0;
  const bCenterZ = Number(((rearSetback - frontSetback) / 2).toFixed(3));

  const minX = bCenterX - bW / 2;
  const maxX = bCenterX + bW / 2;
  const minZ = bCenterZ - bL / 2;
  const maxZ = bCenterZ + bL / 2;

  const plinthH = 0.45;
  const slabT = 0.16;
  const floorH = Math.max(2.8, spec.floorHeightM);
  const extWallT = 0.2;
  const intWallT = 0.115;

  const useCurves = (spec.archCurveStyle ?? 'Curved Modern') !== 'Orthogonal Box';
  const footprintStyle = spec.footprintStyle ?? 'rect';
  const facadeStyle = spec.facadeStyle ?? (industrial ? 'Industrial Cladding' : 'Contemporary Curved');

  const extPaint = spec.exteriorPaintColor || '#F4EDE4';
  const intPaint = spec.interiorPaintColor || '#F8FAFC';
  const accPaint = spec.accentPaintColor || '#B45339';
  const roofPaint =
    spec.roofPaintColor ||
    (spec.roofStyle === 'Sloped Tile' ? '#B91C1C' : industrial ? '#475569' : '#451A03');
  const trimPaint = spec.trimDoorColor || (largeScale ? '#334155' : '#7C2D12');
  const cmpPaint = spec.compoundWallColor || accPaint;
  const winFramePaint = spec.windowFrameColor || '#E2E8F0';
  const pkgEligible = supportsPackageTiers(spec.buildingType);
  const interiorTier = pkgEligible ? (spec.interiorTier ?? 'Normal') : 'Normal';
  const exteriorTier = pkgEligible ? (spec.exteriorTier ?? 'Normal') : 'Normal';
  const handrailMat = !pkgEligible
    ? `RCC ${spec.concreteGrade} + MS Painted Tubular Handrail`
    : interiorTier === 'Ultra'
      ? `RCC ${spec.concreteGrade} + Elite PVD Champagne Brass + Smoked Glass + Rosewood LED Handrail`
      : interiorTier === 'Premium'
        ? `RCC ${spec.concreteGrade} + Elite Brushed SS-304 + Toughened Glass + Burma Teak Handrail`
        : `RCC ${spec.concreteGrade} + Anti-Skid Treads & MS Steel Handrail`;
  const balconyHandrailMat = !pkgEligible
    ? `RCC ${spec.concreteGrade} + MS Guardrail`
    : exteriorTier === 'Ultra'
      ? `RCC ${spec.concreteGrade} + Elite PVD Brass & Smoked Fluted Glass LED Railing`
      : exteriorTier === 'Premium'
        ? `RCC ${spec.concreteGrade} + Elite SS-304 & Toughened Glass + Burma Teak Rail`
        : `RCC ${spec.concreteGrade} + Painted MS Balustrade Railing`;

  const add = (prefix: string, el: Omit<BimElement, 'bimId'>): BimElement => {
    const item: BimElement = { bimId: ids.next(prefix), ...el };
    elements.push(item);
    return item;
  };

  const addWallSegment = (
    name: string,
    matType: WallMaterialType,
    floorLevel: number,
    pos: [number, number, number],
    dims: [number, number, number],
    paintColor: string,
    isInterior = false
  ) => {
    const isAerocon = matType === 'Aerocon Panel';
    const thicknessAdjusted: [number, number, number] = isAerocon
      ? [
          dims[0] < dims[2] ? 0.1 : dims[0],
          dims[1],
          dims[2] < dims[0] ? 0.1 : dims[2],
        ]
      : dims;
    add(isAerocon ? 'ARC-AER' : 'ARC-WAL', {
      name,
      discipline: 'Architectural',
      category: isAerocon ? 'aerocon_panel' : 'wall',
      floorLevel,
      constructionStage: 5,
      position: pos,
      dimensions: thicknessAdjusted,
      rotationY: 0,
      material: isAerocon
        ? 'Aerocon Fiber-Cement Sandwich Panel (100mm)'
        : `${matType} Masonry + Paint (${paintColor})`,
      color: isAerocon ? (isInterior ? '#E2E8F0' : paintColor) : paintColor,
    });
  };

  const addBathroomCluster = (
    label: string,
    floorLevel: number,
    baseY: number,
    wallH: number,
    cx: number,
    cz: number,
    bw: number,
    bd: number,
    intMat: WallMaterialType,
    mode: 'residential' | 'mens' | 'womens',
    opts?: { skipSideWall?: boolean; skipCrossWall?: boolean }
  ) => {
    // Bathroom Partition Walls & Fixture Clearances
    const isLeftSide = cx < bCenterX;
    const innerX = isLeftSide ? cx + bw / 2 : cx - bw / 2;
    const outerWallX = isLeftSide ? cx - bw / 2 : cx + bw / 2;
    const inSign = isLeftSide ? 1 : -1;
    const wallTopZ = cz - bd / 2;
    const wallBotZ = cz + bd / 2;
    const rearBathWallZ = cz > bCenterZ ? wallTopZ : wallBotZ;
    if (!opts?.skipSideWall) {
      addWallSegment(
        `${label} Side Partition F${floorLevel}`,
        intMat,
        floorLevel,
        [innerX, baseY, cz],
        [intWallT, wallH, bd],
        intPaint,
        true
      );
    }
    if (!opts?.skipCrossWall) {
      addWallSegment(
        `${label} Front/Rear Partition F${floorLevel}`,
        intMat,
        floorLevel,
        [cx, baseY, rearBathWallZ],
        [bw, wallH, intWallT],
        intPaint,
        true
      );
    }
    add('ARC-DOR', {
      name: `${label} WPC Door`,
      discipline: 'Architectural',
      category: 'door',
      floorLevel,
      constructionStage: 5,
      position: [innerX, baseY, cz + bd * 0.14],
      dimensions: [0.22, 2.05, Math.min(0.8, bd * 0.42)],
      rotationY: 0,
      material: 'Waterproof WPC Door',
      color: '#64748B',
    });

    const roomSlug = label.replace(/[^a-zA-Z0-9]/g, '').toUpperCase() || 'BATH';
    rooms.push({
      id: `RM-F${floorLevel}-${roomSlug}-${rooms.length + 1}`,
      name: label,
      floorLevel,
      x: cx,
      z: cz,
      width: bw,
      depth: bd,
      floorFinish: 'Anti-skid Matte Ceramic + 2.1m Wall Dado Tile',
      fillHex: mode === 'mens' ? '#DBEAFE' : mode === 'womens' ? '#FCE7F3' : '#CCFBF1',
    });

    if (!spec.includePlumbing) return;

    if (mode === 'residential') {
      const wcX = Number((cx - inSign * bw * 0.24).toFixed(3));
      const wcZ = Number((cz - bd * 0.22).toFixed(3));
      const sinkX = Number((cx + inSign * bw * 0.22).toFixed(3));
      const sinkZ = Number((cz - bd * 0.25).toFixed(3));
      const shwX = Number((cx - inSign * bw * 0.22).toFixed(3));
      const shwZ = Number((cz + bd * 0.23).toFixed(3));
      add('MEP-WC', {
        name: `${label} Western WC`,
        discipline: 'Plumbing',
        category: 'toilet',
        floorLevel,
        constructionStage: 6,
        position: [wcX, baseY, wcZ],
        dimensions: [Math.min(0.42, bw * 0.24), 0.78, Math.min(0.62, bd * 0.32)],
        rotationY: 0,
        material: 'Vitreous China EWC',
        color: '#FFFFFF',
        roomLabel: label,
      });
      add('MEP-SNK', {
        name: `${label} Washbasin & Mirror`,
        discipline: 'Plumbing',
        category: 'sink',
        floorLevel,
        constructionStage: 6,
        position: [sinkX, baseY, sinkZ],
        dimensions: [Math.min(0.52, bw * 0.28), 0.86, Math.min(0.4, bd * 0.22)],
        rotationY: 0,
        material: 'Ceramic Vanity Basin + Mirror + CP Mixer',
        color: '#F8FAFC',
        roomLabel: label,
      });
      add('MEP-TAP', {
        name: `${label} Brass Bib Tap & Health Faucet`,
        discipline: 'Plumbing',
        category: 'tap',
        floorLevel,
        constructionStage: 6,
        position: [wcX - inSign * 0.18, baseY + 0.52, wcZ],
        dimensions: [0.14, 0.14, 0.16],
        rotationY: isLeftSide ? Math.PI / 2 : -Math.PI / 2,
        material: 'Jaquar CP Brass Bib-Cock + Angle Valve',
        color: '#E2E8F0',
        roomLabel: label,
      });
      add('MEP-SHW', {
        name: `${label} Shower & Diverter`,
        discipline: 'Plumbing',
        category: 'shower',
        floorLevel,
        constructionStage: 6,
        position: [shwX, baseY, shwZ],
        dimensions: [Math.min(0.7, bw * 0.36), 2.05, Math.min(0.7, bd * 0.34)],
        rotationY: 0,
        material: 'SS Rain Shower + Toughened Glass Screen',
        color: '#38BDF8',
        roomLabel: label,
      });
    } else if (mode === 'mens') {
      const wcCount = 2;
      for (let k = 0; k < wcCount; k++) {
        add('MEP-WC', {
          name: `Men's WC #${k + 1} F${floorLevel}`,
          discipline: 'Plumbing',
          category: 'toilet',
          floorLevel,
          constructionStage: 6,
          position: [cx - bw * 0.28 + k * 0.85, baseY, cz - bd * 0.22],
          dimensions: [0.42, 0.78, 0.68],
          rotationY: 0,
          material: 'Vitreous China EWC + Cubicle',
          color: '#FFFFFF',
          roomLabel: label,
        });
      }
      for (let u = 0; u < 2; u++) {
        add('MEP-URN', {
          name: `Men's Urinal #${u + 1} F${floorLevel}`,
          discipline: 'Plumbing',
          category: 'urinal',
          floorLevel,
          constructionStage: 6,
          position: [cx - bw * 0.28 + u * 0.75, baseY + 0.65, cz + bd * 0.28],
          dimensions: [0.36, 0.62, 0.34],
          rotationY: Math.PI,
          material: 'Auto-Flush Sensor Urinal',
          color: '#F8FAFC',
          roomLabel: label,
        });
      }
      add('MEP-SNK', {
        name: `Men's Counter Washbasin F${floorLevel}`,
        discipline: 'Plumbing',
        category: 'sink',
        floorLevel,
        constructionStage: 6,
        position: [cx + bw * 0.25, baseY, cz + bd * 0.22],
        dimensions: [1.1, 0.86, 0.48],
        rotationY: Math.PI,
        material: 'Granite Counter + Twin Basins + Mirror',
        color: '#F8FAFC',
        roomLabel: label,
      });
      add('MEP-TAP', {
        name: `Men's Washroom CP Pillar Taps F${floorLevel}`,
        discipline: 'Plumbing',
        category: 'tap',
        floorLevel,
        constructionStage: 6,
        position: [cx + bw * 0.25, baseY + 0.88, cz + bd * 0.22],
        dimensions: [0.16, 0.2, 0.18],
        rotationY: Math.PI,
        material: 'Heavy-Duty CP Brass Push Taps (Set)',
        color: '#E2E8F0',
        roomLabel: label,
      });
    } else {
      for (let k = 0; k < 2; k++) {
        add('MEP-WC', {
          name: `Women's WC #${k + 1} F${floorLevel}`,
          discipline: 'Plumbing',
          category: 'toilet',
          floorLevel,
          constructionStage: 6,
          position: [cx - bw * 0.25 + k * 0.85, baseY, cz - bd * 0.2],
          dimensions: [0.42, 0.78, 0.68],
          rotationY: 0,
          material: 'Vitreous China EWC + Privacy Cubicle',
          color: '#FFFFFF',
          roomLabel: label,
        });
      }
      add('MEP-SNK', {
        name: `Women's Vanity Washbasin F${floorLevel}`,
        discipline: 'Plumbing',
        category: 'sink',
        floorLevel,
        constructionStage: 6,
        position: [cx + bw * 0.22, baseY, cz + bd * 0.22],
        dimensions: [1.1, 0.86, 0.48],
        rotationY: Math.PI,
        material: 'Granite Counter + Twin Basins + Mirror',
        color: '#F8FAFC',
        roomLabel: label,
      });
      add('MEP-TAP', {
        name: `Women's Washroom CP Pillar Taps F${floorLevel}`,
        discipline: 'Plumbing',
        category: 'tap',
        floorLevel,
        constructionStage: 6,
        position: [cx + bw * 0.22, baseY + 0.88, cz + bd * 0.22],
        dimensions: [0.16, 0.2, 0.18],
        rotationY: Math.PI,
        material: 'Heavy-Duty CP Brass Push Taps (Set)',
        color: '#E2E8F0',
        roomLabel: label,
      });
    }

    if (spec.includeElectrical) {
      add('MEP-TUB', {
        name: `${label} 2ft Mirror LED Tube Light`,
        discipline: 'Electrical',
        category: 'tube_light',
        floorLevel,
        constructionStage: 6,
        position: [cx + inSign * bw * 0.22, baseY + 2.05, cz - bd * 0.26],
        dimensions: [0.65, 0.06, 0.08],
        rotationY: 0,
        material: '10W Cool White IP44 LED Mirror Batten',
        color: '#FFFBEB',
        roomLabel: label,
      });
    }

    // Concealed In-Wall Plumbing Supply & Drain Branch routed inside masonry wall/cistern chase clear of structural columns
    const backWallZ = Number((cz - bd / 2).toFixed(3));
    const supplyPipeY = Number(Math.min(baseY + floorH - 0.95, baseY + 2.38).toFixed(3));
    const branchWcX = Number((cx - inSign * bw * 0.22).toFixed(3));
    const branchSinkX = Number((cx + inSign * bw * 0.22).toFixed(3));
    const riserDropX = avoidGridLine(outerWallX + inSign * (largeScale ? 0.38 : 0.24), gridX, 0.56);
    const wallLineZ =
      mode === 'residential'
        ? Number((minZ + 0.26).toFixed(3))
        : avoidGridLine(backWallZ + (cz < 0 ? 0.36 : -0.36), gridZ, 0.48);

    add('MEP-PLM', {
      name: `${label} CPVC Supply Branch`,
      discipline: 'Plumbing',
      category: 'pipe_supply',
      floorLevel,
      constructionStage: 6,
      position: [cx, baseY + 1.2, wallLineZ],
      dimensions: [1.4, 0.032, 0.032],
      rotationY: 0,
      material: 'Ashirvad CPVC SDR-11 (Concealed in Wall)',
      color: '#0284C7',
      diameterMm: 25,
      concealed: !largeScale,
      routePoints: [
        [riserDropX, supplyPipeY, wallLineZ],
        [branchWcX, supplyPipeY, wallLineZ],
        [branchWcX, baseY + 0.55, wallLineZ],
        [branchSinkX, baseY + 0.55, wallLineZ],
      ],
    });
    add('MEP-DRN', {
      name: `${label} SWR Drain Branch`,
      discipline: 'Plumbing',
      category: 'pipe_drain',
      floorLevel,
      constructionStage: 6,
      position: [cx, baseY + 0.08, wallLineZ],
      dimensions: [1.4, 0.11, 0.11],
      rotationY: 0,
      material: 'UPVC SWR 110mm Pipe (Concealed in Wall/Slab)',
      color: '#EA580C',
      diameterMm: 110,
      concealed: !largeScale,
      routePoints: [
        [branchSinkX, baseY + 0.2, wallLineZ],
        [branchWcX, baseY + 0.06, wallLineZ],
        [riserDropX, baseY + 0.06, wallLineZ],
      ],
    });

    if (spec.includeHvac) {
      add('MEP-EXH', {
        name: `${label} Exhaust Fan`,
        discipline: 'HVAC',
        category: 'exhaust',
        floorLevel,
        constructionStage: 6,
        position: [isLeftSide ? minX + 0.18 : maxX - 0.18, baseY + 2.25, cz],
        dimensions: [0.16, 0.3, 0.3],
        rotationY: 0,
        material: 'Heavy-Duty Louvered Exhaust Fan',
        color: '#64748B',
      });
    }
  };

  // Structural column grid (align residential wall lines, Hospital central corridor, and Industrial side-wing partition walls!)
  const indSideW = Number(Math.min(4.2, Math.max(2.7, bW * 0.25)).toFixed(2));
  const indLeftInnerX = Number((minX + indSideW).toFixed(3));
  const indRightInnerX = Number((maxX - indSideW).toFixed(3));

  const hospCorrW = Number(Math.min(2.5, Math.max(1.9, bW * 0.16)).toFixed(2));
  const hospLeftWallX = Number((bCenterX - hospCorrW / 2).toFixed(3));
  const hospRightWallX = Number((bCenterX + hospCorrW / 2).toFixed(3));

  const nx = !largeScale ? 3 : bW > 18 ? 5 : bW > 11 ? 4 : 3;
  const nz = !largeScale ? 4 : bL > 22 ? 5 : bL > 13 ? 4 : 3;
  const gridX: number[] = [];
  const gridZ: number[] = [];
  if (industrial) {
    gridX.push(Number(minX.toFixed(3)), indLeftInnerX, indRightInnerX, Number(maxX.toFixed(3)));
  } else if (hospital) {
    gridX.push(Number(minX.toFixed(3)), hospLeftWallX, hospRightWallX, Number(maxX.toFixed(3)));
  } else {
    for (let i = 0; i < nx; i++) {
      gridX.push(Number((minX + (bW * i) / (nx - 1)).toFixed(3)));
    }
  }
  if (!largeScale) {
    gridZ.push(
      Number(minZ.toFixed(3)),
      Number((minZ + bL * 0.42).toFixed(3)),
      Number((minZ + bL * 0.74).toFixed(3)),
      Number(maxZ.toFixed(3))
    );
  } else {
    for (let j = 0; j < nz; j++) {
      gridZ.push(Number((minZ + (bL * j) / (nz - 1)).toFixed(3)));
    }
  }

  // IS 456 / IS 13920 compliant column sizing (perimeter columns receive enhanced section & confinement)
  const colW = largeScale || spec.floorsCount >= 4 ? 0.4 : spec.floorsCount >= 3 ? 0.25 : 0.23;
  const colD = largeScale || spec.floorsCount >= 4 ? 0.48 : spec.floorsCount >= 3 ? 0.25 : 0.23;
  const perimCornerW = largeScale || spec.floorsCount >= 4 ? 0.5 : spec.floorsCount >= 3 ? 0.32 : 0.3;
  const perimEdgeThick = largeScale || spec.floorsCount >= 4 ? 0.45 : spec.floorsCount >= 3 ? 0.28 : 0.25;
  const perimEdgeDepth = largeScale || spec.floorsCount >= 4 ? 0.55 : spec.floorsCount >= 3 ? 0.36 : 0.32;

  const footingRebar: RebarSpec = {
    mainBarDiaMm: industrial ? 16 : 12,
    mainBarCount: industrial ? 12 : 10,
    stirrupDiaMm: 8,
    stirrupSpacingMm: 150,
    coverMm: 50,
    steelGrade: spec.steelGrade,
  };
  const perimFootingRebar: RebarSpec = {
    mainBarDiaMm: largeScale || industrial ? 16 : 12,
    mainBarCount: largeScale || industrial ? 14 : 12,
    stirrupDiaMm: 8,
    stirrupSpacingMm: 125,
    coverMm: 50,
    steelGrade: spec.steelGrade,
  };
  const colRebar: RebarSpec = {
    mainBarDiaMm: largeScale || spec.floorsCount >= 3 ? 20 : 16,
    mainBarCount: largeScale ? 8 : 6,
    stirrupDiaMm: 8,
    stirrupSpacingMm: 150,
    coverMm: 40,
    steelGrade: spec.steelGrade,
  };
  const perimColRebar: RebarSpec = {
    mainBarDiaMm: largeScale || spec.floorsCount >= 3 ? 20 : 16,
    mainBarCount: largeScale || spec.floorsCount >= 4 ? 10 : 8,
    stirrupDiaMm: largeScale || spec.floorsCount >= 4 ? 10 : 8,
    stirrupSpacingMm: largeScale || spec.floorsCount >= 4 ? 110 : 125,
    coverMm: 40,
    steelGrade: spec.steelGrade,
  };

  // Additional reinforced concrete tie-columns along long perimeter grid spans (> 4.6m)
  const perimeterExtraNodes: Array<{
    key: string;
    x: number;
    z: number;
    axis: 'x_edge' | 'z_edge'; // x_edge = left/right perimeter, z_edge = front/rear perimeter
  }> = [];
  const PERIM_MAX_SPAN_M = 4.6;
  const seenExtra = new Set<string>();
  const addExtraNode = (x: number, z: number, axis: 'x_edge' | 'z_edge') => {
    const rx = Number(x.toFixed(3));
    const rz = Number(z.toFixed(3));
    const k = `${rx.toFixed(2)}_${rz.toFixed(2)}`;
    if (seenExtra.has(k)) return;
    const nearExisting =
      gridX.some((gx) => Math.abs(gx - rx) < 1.1) && gridZ.some((gz) => Math.abs(gz - rz) < 1.1);
    if (nearExisting) return;
    seenExtra.add(k);
    perimeterExtraNodes.push({ key: k, x: rx, z: rz, axis });
  };
  // Left & Right perimeter edges (i = 0 and i = gridX.length - 1)
  for (let j = 0; j < gridZ.length - 1; j++) {
    const spanZ = gridZ[j + 1] - gridZ[j];
    if (spanZ > PERIM_MAX_SPAN_M) {
      const steps = Math.ceil(spanZ / PERIM_MAX_SPAN_M);
      for (let s = 1; s < steps; s++) {
        const mz = gridZ[j] + (spanZ * s) / steps;
        addExtraNode(gridX[0], mz, 'x_edge');
        addExtraNode(gridX[gridX.length - 1], mz, 'x_edge');
      }
    }
  }
  // Rear perimeter edge (j = 0) & Front perimeter edge (j = gridZ.length - 1 for largeScale to avoid front entry door)
  for (let i = 0; i < gridX.length - 1; i++) {
    const spanX = gridX[i + 1] - gridX[i];
    if (spanX > PERIM_MAX_SPAN_M) {
      const steps = Math.ceil(spanX / PERIM_MAX_SPAN_M);
      for (let s = 1; s < steps; s++) {
        const mx = gridX[i] + (spanX * s) / steps;
        addExtraNode(mx, gridZ[0], 'z_edge');
        if (largeScale) {
          addExtraNode(mx, gridZ[gridZ.length - 1], 'z_edge');
        }
      }
    }
  }
  const beamRebar: RebarSpec = {
    mainBarDiaMm: largeScale ? 20 : 16,
    mainBarCount: 4,
    stirrupDiaMm: 8,
    stirrupSpacingMm: 150,
    coverMm: 25,
    steelGrade: spec.steelGrade,
  };
  const slabRebar: RebarSpec = {
    mainBarDiaMm: 10,
    mainBarCount: 1,
    stirrupDiaMm: 8,
    stirrupSpacingMm: 150,
    coverMm: 20,
    steelGrade: spec.steelGrade,
  };

  // ==========================================================
  // CUSTOM DRAWN 2D RECTANGLE FLOOR PLAN -> REAL 3D BIM BUILDER
  // ==========================================================
  if (spec.customFloorPlans && spec.customFloorPlans.length > 0) {
    const activePlans = [...spec.customFloorPlans]
      .filter((p) => p.rooms.length > 0)
      .sort((a, b) => a.floorLevel - b.floorLevel);

    if (activePlans.length > 0) {
      const enclosedKinds = new Set<CustomRoomKind>([
        'living',
        'kitchen',
        'dining',
        'bedroom',
        'bathroom',
        'corridor',
        'staircase',
        'study',
        'utility',
        'office',
        'ward',
      ]);
      const gfPlan = activePlans[0];
      const gfStructuralRooms = gfPlan.rooms.filter(
        (r) => enclosedKinds.has(r.kind) || r.kind === 'parking'
      );

      // Deduplicate column nodes from ground & upper structural room corners
      const rawNodes: Array<{ x: number; z: number }> = [];
      for (const plan of activePlans) {
        for (const r of plan.rooms) {
          if (!enclosedKinds.has(r.kind) && r.kind !== 'parking') continue;
          const x1 = Number((r.x - r.width / 2).toFixed(2));
          const x2 = Number((r.x + r.width / 2).toFixed(2));
          const z1 = Number((r.z - r.depth / 2).toFixed(2));
          const z2 = Number((r.z + r.depth / 2).toFixed(2));
          rawNodes.push({ x: x1, z: z1 }, { x: x2, z: z1 }, { x: x1, z: z2 }, { x: x2, z: z2 });
        }
      }
      const colNodes: Array<{ x: number; z: number }> = [];
      for (const nd of rawNodes) {
        if (!colNodes.some((c) => Math.hypot(c.x - nd.x, c.z - nd.z) < 1.15)) {
          colNodes.push(nd);
        }
      }

      // 1. Foundation for every unique structural column node
      const fSize = spec.foundationType === 'Combined Footing' ? 1.85 : 1.45;
      colNodes.forEach((cn, idx) => {
        add('FND-EXC', {
          name: `Custom Plan Excavation F-${idx + 1}`,
          discipline: 'Foundation',
          category: 'excavation',
          floorLevel: -1,
          constructionStage: 1,
          position: [cn.x, -1.55, cn.z],
          dimensions: [fSize + 0.35, 1.55, fSize + 0.35],
          rotationY: 0,
          material: 'Soil Excavation',
          color: '#8D6E63',
        });
        add('FND-PCC', {
          name: `PCC Bed F-${idx + 1}`,
          discipline: 'Foundation',
          category: 'pcc',
          floorLevel: -1,
          constructionStage: 2,
          position: [cn.x, -1.55, cn.z],
          dimensions: [fSize + 0.15, 0.1, fSize + 0.15],
          rotationY: 0,
          material: 'PCC M10',
          color: '#9CA3AF',
          concreteGrade: 'M10',
        });
        add('FND-FTG', {
          name: `${spec.foundationType} F-${idx + 1}`,
          discipline: 'Foundation',
          category: 'footing',
          floorLevel: -1,
          constructionStage: 2,
          position: [cn.x, -1.45, cn.z],
          dimensions: [fSize, 0.45, fSize],
          rotationY: 0,
          material: `RCC ${spec.concreteGrade}`,
          color: '#6B7280',
          concreteGrade: spec.concreteGrade,
          rebarSpec: footingRebar,
        });
        add('FND-PED', {
          name: `Column Pedestal P-${idx + 1}`,
          discipline: 'Foundation',
          category: 'pedestal',
          floorLevel: -1,
          constructionStage: 3,
          position: [cn.x, -1.0, cn.z],
          dimensions: [colW + 0.08, 1.0, colD + 0.08],
          rotationY: 0,
          material: `RCC ${spec.concreteGrade}`,
          color: '#71717A',
          concreteGrade: spec.concreteGrade,
        });
        add('RBR-FTG', {
          name: `Footing Steel Mat R-${idx + 1}`,
          discipline: 'Reinforcement',
          category: 'rebar_cage',
          floorLevel: -1,
          constructionStage: 2,
          position: [cn.x, -1.4, cn.z],
          dimensions: [fSize - 0.1, 0.35, fSize - 0.1],
          rotationY: 0,
          material: `${spec.steelGrade} TMT Steel`,
          color: '#B91C1C',
          steelGrade: spec.steelGrade,
          rebarSpec: footingRebar,
        });
      });

      const gfMinX = gfStructuralRooms.length ? Math.min(...gfStructuralRooms.map((r) => r.x - r.width / 2)) : minX;
      const gfMaxX = gfStructuralRooms.length ? Math.max(...gfStructuralRooms.map((r) => r.x + r.width / 2)) : maxX;
      const gfMinZ = gfStructuralRooms.length ? Math.min(...gfStructuralRooms.map((r) => r.z - r.depth / 2)) : minZ;
      const gfMaxZ = gfStructuralRooms.length ? Math.max(...gfStructuralRooms.map((r) => r.z + r.depth / 2)) : maxZ;

      add('FND-BFL', {
        name: 'Custom Plan Compacted Plinth Earth Fill',
        discipline: 'Foundation',
        category: 'backfill',
        floorLevel: -1,
        constructionStage: 3,
        position: [(gfMinX + gfMaxX) / 2, 0, (gfMinZ + gfMaxZ) / 2],
        dimensions: [Math.max(2, gfMaxX - gfMinX), plinthH - 0.12, Math.max(2, gfMaxZ - gfMinZ)],
        rotationY: 0,
        material: 'Compacted Gravel & Earth',
        color: '#A1887F',
      });

      const finishForKind: Record<CustomRoomKind, { finish: string; fill: string }> = {
        living: { finish: 'Vitrified Tile 800x800', fill: '#FEF3C7' },
        kitchen: { finish: 'Anti-skid Ceramic Tile', fill: '#DCFCE7' },
        dining: { finish: 'Vitrified Tile', fill: '#E0F2FE' },
        bedroom: { finish: 'Wooden Laminate / Vitrified Tile', fill: '#FCE7F3' },
        bathroom: { finish: 'Anti-skid Matte Ceramic + 2.1m Dado', fill: '#CCFBF1' },
        corridor: { finish: 'Anti-skid Corridor Vitrified Tile', fill: '#E2E8F0' },
        parking: { finish: 'Interlock Pavers', fill: '#E2E8F0' },
        garden: { finish: 'Natural Bermuda Lawn Grass', fill: '#BBF7D0' },
        balcony: { finish: 'Anti-skid Exterior Deck Tile', fill: '#BAE6FD' },
        staircase: { finish: 'Granite Treads', fill: '#F1F5F9' },
        study: { finish: 'Wooden Laminate', fill: '#EDE9FE' },
        utility: { finish: 'Anti-skid Ceramic Tile', fill: '#F3F4F6' },
        office: { finish: 'Vitrified Commercial Tile', fill: '#FEF9C3' },
        ward: { finish: 'Antibacterial Epoxy / Vinyl', fill: '#DBEAFE' },
      };

      const maxCustomFloors = Math.max(1, activePlans.length);
      for (const plan of activePlans) {
        const f = plan.floorLevel;
        const baseY = plinthH + f * floorH;
        const stageRcc = f === 0 ? 3 : 4;
        const wallH = floorH - slabT;

        const floorStructural = plan.rooms.filter(
          (r) => enclosedKinds.has(r.kind) || r.kind === 'parking'
        );
        const fMinX = floorStructural.length ? Math.min(...floorStructural.map((r) => r.x - r.width / 2)) : gfMinX;
        const fMaxX = floorStructural.length ? Math.max(...floorStructural.map((r) => r.x + r.width / 2)) : gfMaxX;
        const fMinZ = floorStructural.length ? Math.min(...floorStructural.map((r) => r.z - r.depth / 2)) : gfMinZ;
        const fMaxZ = floorStructural.length ? Math.max(...floorStructural.map((r) => r.z + r.depth / 2)) : gfMaxZ;

        // Place RCC Columns at corners covering this floor's footprint (enhanced section on perimeter nodes)
        colNodes.forEach((cn, idx) => {
          const nearRoom = floorStructural.some(
            (r) =>
              cn.x >= r.x - r.width / 2 - 0.5 &&
              cn.x <= r.x + r.width / 2 + 0.5 &&
              cn.z >= r.z - r.depth / 2 - 0.5 &&
              cn.z <= r.z + r.depth / 2 + 0.5
          );
          if (!nearRoom) return;
          const onEdgeX = Math.abs(cn.x - fMinX) < 0.25 || Math.abs(cn.x - fMaxX) < 0.25;
          const onEdgeZ = Math.abs(cn.z - fMinZ) < 0.25 || Math.abs(cn.z - fMaxZ) < 0.25;
          const isPerimNode = onEdgeX || onEdgeZ;
          const isCornerNode = onEdgeX && onEdgeZ;
          const cw = isCornerNode ? perimCornerW : isPerimNode ? (onEdgeX ? perimEdgeThick : perimEdgeDepth) : colW;
          const cd = isCornerNode ? perimCornerW : isPerimNode ? (onEdgeX ? perimEdgeDepth : perimEdgeThick) : colD;
          const rSpec = isPerimNode ? perimColRebar : colRebar;
          add('STR-COL', {
            name: `${isCornerNode ? 'Corner Perimeter ' : isPerimNode ? 'Perimeter ' : ''}RCC Column C${f}-${idx + 1}`,
            discipline: 'Structural',
            category: 'column',
            floorLevel: f,
            constructionStage: stageRcc,
            position: [cn.x, baseY, cn.z],
            dimensions: [cw, wallH, cd],
            rotationY: 0,
            material: `RCC ${spec.concreteGrade}`,
            color: isPerimNode ? '#334155' : '#475569',
            concreteGrade: spec.concreteGrade,
            rebarSpec: rSpec,
            concealed: !largeScale,
            notes: isPerimNode
              ? 'Perimeter grid intersection load-bearing RC column (IS 456 / IS 13920 enhanced confinement)'
              : undefined,
          });
          add('RBR-COL', {
            name: `${isPerimNode ? 'Perimeter ' : ''}Column Rebar Cage C${f}-${idx + 1}`,
            discipline: 'Reinforcement',
            category: 'rebar_cage',
            floorLevel: f,
            constructionStage: stageRcc,
            position: [cn.x, baseY, cn.z],
            dimensions: [cw - 0.06, floorH - 0.05, cd - 0.06],
            rotationY: 0,
            material: `${spec.steelGrade} TMT Bars`,
            color: '#DC2626',
            steelGrade: spec.steelGrade,
            rebarSpec: rSpec,
          });
        });

        // Deduplicated Wall Segments & Beams across drawn room edges
        const seenWallKeys = new Set<string>();
        const sharedWallEdges: Array<{
          horiz: boolean;
          coord: number;
          minSpan: number;
          maxSpan: number;
          roomA: string;
        }> = [];
        const beamY = baseY + floorH - 0.42;

        for (const r of plan.rooms) {
          const meta = finishForKind[r.kind] ?? finishForKind.living;
          rooms.push({
            id: `RM-F${f}-${r.id}`,
            name: r.label,
            floorLevel: f,
            x: r.x,
            z: r.z,
            width: r.width,
            depth: r.depth,
            floorFinish: meta.finish,
            fillHex: meta.fill,
          });

          if (r.kind === 'garden') {
            // Landscaped Garden Turf Lawn + Shrub
            add('EXT-GRD', {
              name: `${r.label} Lawn Turf`,
              discipline: 'Exterior',
              category: 'backfill',
              floorLevel: f,
              constructionStage: 8,
              position: [r.x, f === 0 ? 0.02 : baseY, r.z],
              dimensions: [r.width, 0.08, r.depth],
              rotationY: 0,
              material: 'Bermuda Turf Grass + Stone Curb',
              color: '#16A34A',
              roomLabel: r.label,
            });
            const palmW = Number(
              Math.min(1.35, Math.max(0.55, Math.min(r.width, r.depth) * 0.36)).toFixed(2)
            );
            add('EXT-TRE', {
              name: `${r.label} Ornamental Palm`,
              discipline: 'Exterior',
              category: 'tree',
              floorLevel: f,
              constructionStage: 8,
              position: [r.x, f === 0 ? 0.08 : baseY + 0.06, r.z],
              dimensions: [palmW, 2.8, palmW],
              rotationY: 0,
              material: 'Landscaping Foliage',
              color: '#15803D',
            });
            continue;
          }

          if (r.kind === 'balcony') {
            add('ARC-BAL', {
              name: `${r.label} F${f}`,
              discipline: 'Architectural',
              category: 'balcony',
              floorLevel: f,
              constructionStage: 4,
              position: [r.x, baseY - slabT, r.z],
              dimensions: [r.width, slabT, r.depth],
              rotationY: 0,
              shapeProfile: useCurves ? 'curved_arc' : 'box',
              material: `RCC ${spec.concreteGrade} + Toughened Glass Railing`,
              color: '#94A3B8',
              concreteGrade: spec.concreteGrade,
              roomLabel: r.label,
            });
            continue;
          }

          // Floor Slab for room
          add('STR-SLB', {
            name: `${r.label} Slab F${f}`,
            discipline: 'Structural',
            category: 'slab',
            floorLevel: f,
            constructionStage: stageRcc,
            position: [r.x, baseY - slabT, r.z],
            dimensions: [r.width + 0.14, slabT, r.depth + 0.14],
            rotationY: 0,
            material: `RCC ${spec.concreteGrade}`,
            color: r.kind === 'parking' ? '#94A3B8' : '#CBD5E1',
            concreteGrade: spec.concreteGrade,
            rebarSpec: slabRebar,
          });

          // Roof Slab above top floor room
          if (f === maxCustomFloors - 1) {
            const topY = plinthH + (f + 1) * floorH;
            add('STR-SLB', {
              name: `${r.label} Roof Slab`,
              discipline: 'Structural',
              category: 'slab',
              floorLevel: 99,
              constructionStage: 5,
              position: [r.x, topY - slabT, r.z],
              dimensions: [r.width + 0.25, slabT, r.depth + 0.25],
              rotationY: 0,
              material: `RCC ${spec.concreteGrade} + Waterproofing`,
              color: '#CBD5E1',
              concreteGrade: spec.concreteGrade,
              rebarSpec: slabRebar,
            });
          }

          // Perimeter Walls + Beams for enclosed rooms (skip front wall on open car parking bay!)
          const x1 = Number((r.x - r.width / 2).toFixed(2));
          const x2 = Number((r.x + r.width / 2).toFixed(2));
          const z1 = Number((r.z - r.depth / 2).toFixed(2));
          const z2 = Number((r.z + r.depth / 2).toFixed(2));

          const edges: Array<{ horiz: boolean; coord: number; a: number; b: number; isFrontParking: boolean }> = [
            { horiz: true, coord: z1, a: x1, b: x2, isFrontParking: false },
            { horiz: true, coord: z2, a: x1, b: x2, isFrontParking: r.kind === 'parking' },
            { horiz: false, coord: x1, a: z1, b: z2, isFrontParking: false },
            { horiz: false, coord: x2, a: z1, b: z2, isFrontParking: false },
          ];

          for (const ed of edges) {
            const key = `${ed.horiz ? 'H' : 'V'}:${Math.round(ed.coord * 4)}:${Math.round(ed.a * 2)}:${Math.round(ed.b * 2)}`;
            if (seenWallKeys.has(key)) continue;
            seenWallKeys.add(key);

            const len = Math.max(0.4, ed.b - ed.a);
            const midSpan = (ed.a + ed.b) / 2;

            // Add RCC Beam on edge
            add('STR-BM', {
              name: `${r.label} Beam F${f}`,
              discipline: 'Structural',
              category: 'beam',
              floorLevel: f,
              constructionStage: stageRcc,
              position: ed.horiz ? [midSpan, beamY, ed.coord] : [ed.coord, beamY, midSpan],
              dimensions: ed.horiz ? [len, 0.32, 0.24] : [0.24, 0.32, len],
              rotationY: 0,
              material: `RCC ${spec.concreteGrade}`,
              color: '#64748B',
              concreteGrade: spec.concreteGrade,
              rebarSpec: beamRebar,
            });

            if (ed.isFrontParking) continue;

            // Check if another enclosed room shares this wall segment -> interior wall
            const isShared = plan.rooms.some((other) => {
              if (other.id === r.id || !enclosedKinds.has(other.kind)) return false;
              const ox1 = other.x - other.width / 2;
              const ox2 = other.x + other.width / 2;
              const oz1 = other.z - other.depth / 2;
              const oz2 = other.z + other.depth / 2;
              if (ed.horiz) {
                const touchesZ = Math.abs(oz1 - ed.coord) < 0.35 || Math.abs(oz2 - ed.coord) < 0.35;
                return touchesZ && Math.min(ed.b, ox2) - Math.max(ed.a, ox1) > 0.6;
              } else {
                const touchesX = Math.abs(ox1 - ed.coord) < 0.35 || Math.abs(ox2 - ed.coord) < 0.35;
                return touchesX && Math.min(ed.b, oz2) - Math.max(ed.a, oz1) > 0.6;
              }
            });

            const wallThick = isShared ? intWallT : extWallT;
            const isFrontExt = !isShared && ed.horiz && Math.abs(ed.coord - fMaxZ) < 0.4;
            const paint = isShared ? intPaint : isFrontExt ? accPaint : extPaint;

            addWallSegment(
              `${r.label} ${isShared ? 'Partition' : 'Exterior'} Wall F${f}`,
              spec.wallMaterial,
              f,
              ed.horiz ? [midSpan, baseY, ed.coord] : [ed.coord, baseY, midSpan],
              ed.horiz ? [len, wallH, wallThick] : [wallThick, wallH, len],
              paint,
              isShared
            );

            if (isShared) {
              sharedWallEdges.push({
                horiz: ed.horiz,
                coord: ed.coord,
                minSpan: ed.a,
                maxSpan: ed.b,
                roomA: r.label,
              });
            }
          }

          // Room-specific 3D Furnishings, Appliances & Sanitary Fixtures
          if (r.kind === 'staircase') {
            add('STR-STR', {
              name: `${r.label} Staircase F${f}`,
              discipline: 'Structural',
              category: 'stair',
              floorLevel: f,
              constructionStage: stageRcc,
              position: [r.x, baseY, r.z],
              dimensions: [Math.min(2.2, r.width - 0.3), floorH, Math.min(2.8, r.depth - 0.3)],
              rotationY: 0,
              shapeProfile: useCurves ? 'rounded' : 'box',
              material: handrailMat,
              color: '#9CA3AF',
              concreteGrade: spec.concreteGrade,
              roomLabel: r.label,
            });
          } else if (r.kind === 'parking' && f === 0 && spec.includeParking) {
            const carsFit = r.width >= 5.0 ? 2 : 1;
            for (let c = 0; c < carsFit; c++) {
              add('EXT-PRK', {
                name: `Parked Car #${c + 1}`,
                discipline: 'Exterior',
                category: 'car_parking',
                floorLevel: 0,
                constructionStage: 8,
                position: [r.x + (carsFit === 2 ? (c === 0 ? -1.15 : 1.15) : 0), 0.04, r.z],
                dimensions: [Math.min(1.85, r.width * 0.72), 1.55, Math.min(4.0, r.depth * 0.8)],
                rotationY: 0,
                material: 'Vehicle Reference Volume',
                color: c === 0 ? '#2563EB' : '#475569',
                roomLabel: r.label,
              });
            }
          } else if (r.kind === 'bathroom' && spec.includePlumbing) {
            const bwIn = Math.max(1.2, r.width - 0.28);
            const bdIn = Math.max(1.2, r.depth - 0.28);
            const wcX = Number((r.x - bwIn * 0.25).toFixed(3));
            const wcZ = Number((r.z - bdIn * 0.24).toFixed(3));
            const snkX = Number((r.x + bwIn * 0.24).toFixed(3));
            const snkZ = Number((r.z - bdIn * 0.25).toFixed(3));
            const shwX = Number((r.x - bwIn * 0.22).toFixed(3));
            const shwZ = Number((r.z + bdIn * 0.24).toFixed(3));
            add('MEP-WC', {
              name: `${r.label} Western WC`,
              discipline: 'Plumbing',
              category: 'toilet',
              floorLevel: f,
              constructionStage: 6,
              position: [wcX, baseY, wcZ],
              dimensions: [Math.min(0.4, bwIn * 0.26), 0.78, Math.min(0.6, bdIn * 0.34)],
              rotationY: 0,
              material: 'Vitreous China EWC',
              color: '#FFFFFF',
              roomLabel: r.label,
            });
            add('MEP-SNK', {
              name: `${r.label} Vanity Washbasin & Mirror`,
              discipline: 'Plumbing',
              category: 'sink',
              floorLevel: f,
              constructionStage: 6,
              position: [snkX, baseY, snkZ],
              dimensions: [Math.min(0.5, bwIn * 0.3), 0.86, Math.min(0.4, bdIn * 0.24)],
              rotationY: 0,
              material: 'Ceramic Vanity Basin + Mirror',
              color: '#F8FAFC',
              roomLabel: r.label,
            });
            add('MEP-SHW', {
              name: `${r.label} Rain Shower`,
              discipline: 'Plumbing',
              category: 'shower',
              floorLevel: f,
              constructionStage: 6,
              position: [shwX, baseY, shwZ],
              dimensions: [Math.min(0.68, bwIn * 0.36), 2.05, Math.min(0.68, bdIn * 0.34)],
              rotationY: 0,
              material: 'SS Rain Shower + Glass Partition',
              color: '#38BDF8',
              roomLabel: r.label,
            });
            add('MEP-TAP', {
              name: `${r.label} Brass Mixer Tap`,
              discipline: 'Plumbing',
              category: 'tap',
              floorLevel: f,
              constructionStage: 6,
              position: [wcX - 0.16, baseY + 0.52, wcZ],
              dimensions: [0.14, 0.14, 0.16],
              rotationY: Math.PI / 2,
              material: 'CP Brass Bib-Cock',
              color: '#E2E8F0',
              roomLabel: r.label,
            });
            add('INT-GYS', {
              name: `${r.label} 25L Storage Geyser`,
              discipline: 'Interior',
              category: 'geyser',
              floorLevel: f,
              constructionStage: 7,
              position: [wcX, baseY + 1.92, r.z - bdIn * 0.35],
              dimensions: [0.36, 0.56, 0.36],
              rotationY: 0,
              material: '25L 5-Star Vertical Storage Water Heater',
              color: '#F8FAFC',
              roomLabel: r.label,
            });
            const bathWallZ = Number((r.z - r.depth / 2 + Math.max(0.32, colD / 2 + 0.14)).toFixed(3));
            const bathWallX = Number((r.x - r.width / 2 + Math.max(0.45, colW / 2 + 0.28)).toFixed(3));
            const pipeSpanX = Number(Math.max(0.65, Math.min(r.width * 0.62, r.width - (colW + 0.55))).toFixed(3));
            add('MEP-PLM', {
              name: `${r.label} In-Wall CPVC Supply`,
              discipline: 'Plumbing',
              category: 'pipe_supply',
              floorLevel: f,
              constructionStage: 6,
              position: [r.x, baseY + 1.1, bathWallZ],
              dimensions: [pipeSpanX, 0.03, 0.03],
              rotationY: 0,
              material: 'Ashirvad CPVC SDR-11 (In-Wall)',
              color: '#0284C7',
              diameterMm: 25,
              concealed: !largeScale,
              routePoints: [
                [bathWallX, baseY + 2.3, bathWallZ],
                [wcX, baseY + 2.3, bathWallZ],
                [wcX, baseY + 0.55, bathWallZ],
                [snkX, baseY + 0.55, bathWallZ],
              ],
            });
            add('MEP-DRN', {
              name: `${r.label} In-Wall SWR Drain`,
              discipline: 'Plumbing',
              category: 'pipe_drain',
              floorLevel: f,
              constructionStage: 6,
              position: [r.x, baseY + 0.06, bathWallZ],
              dimensions: [pipeSpanX, 0.1, 0.1],
              rotationY: 0,
              material: 'UPVC SWR 110mm Pipe (In-Wall)',
              color: '#EA580C',
              diameterMm: 110,
              concealed: !largeScale,
              routePoints: [
                [snkX, baseY + 0.2, bathWallZ],
                [wcX, baseY + 0.06, bathWallZ],
                [bathWallX, baseY + 0.06, bathWallZ],
              ],
            });
          } else if (spec.includeInteriors) {
            if (r.kind === 'living') {
              const clearW = Math.max(1.8, r.width - 0.36);
              const clearD = Math.max(2.0, r.depth - 0.36);
              const sW = Math.min(2.1, Math.max(1.3, clearW * 0.52));
              const sD = Math.min(1.05, clearD * 0.28);
              const tvD = 0.38;
              const ctbD = Math.min(0.54, clearD * 0.16);
              const tvZ = Number((r.z - clearD / 2 + tvD / 2 + 0.06).toFixed(3));
              const sofaZ = Number((r.z + clearD * 0.22).toFixed(3));
              const ctbZ = Number((((tvZ + tvD / 2) + (sofaZ - sD / 2)) / 2).toFixed(3));
              add('INT-FRN', {
                name: `${r.label} L-Shape Sofa`,
                discipline: 'Interior',
                category: 'sofa',
                floorLevel: f,
                constructionStage: 7,
                position: [r.x, baseY, sofaZ],
                dimensions: [sW, 0.85, sD],
                rotationY: Math.PI,
                shapeProfile: useCurves ? 'rounded' : 'box',
                material: 'Teak Frame + Linen Fabric',
                color: '#D97706',
                roomLabel: r.label,
              });
              add('INT-CTB', {
                name: `${r.label} Coffee Table`,
                discipline: 'Interior',
                category: 'coffee_table',
                floorLevel: f,
                constructionStage: 7,
                position: [r.x, baseY, ctbZ],
                dimensions: [Math.min(1.0, clearW * 0.34), 0.44, ctbD],
                rotationY: 0,
                material: 'Tempered Glass + Walnut Frame',
                color: '#78350F',
                roomLabel: r.label,
              });
              add('INT-TV', {
                name: `${r.label} TV & Wood Showcase`,
                discipline: 'Interior',
                category: 'tv_showcase',
                floorLevel: f,
                constructionStage: 7,
                position: [r.x, baseY, tvZ],
                dimensions: [Math.min(1.9, clearW * 0.48), 1.95, tvD],
                rotationY: 0,
                material: 'Walnut Veneer + 55" Smart TV',
                color: '#78350F',
                roomLabel: r.label,
              });
              add('INT-POP', {
                name: `${r.label} Gypsum Cove Ceiling`,
                discipline: 'Interior',
                category: 'ceiling_pop',
                floorLevel: f,
                constructionStage: 7,
                position: [r.x, baseY + floorH - slabT - 0.14, r.z],
                dimensions: [Math.max(1.5, r.width - 0.7), 0.08, Math.max(1.5, r.depth - 0.7)],
                rotationY: 0,
                material: 'Gypsum POP Tray + LED Spots',
                color: '#F8FAFC',
                roomLabel: r.label,
              });
              if (clearW >= 3.2 && clearD >= 3.2) {
                add('INT-SHU', {
                  name: `${r.label} Entry Shoe Rack`,
                  discipline: 'Interior',
                  category: 'shoe_rack',
                  floorLevel: f,
                  constructionStage: 7,
                  position: [r.x - clearW / 2 + 0.24, baseY, r.z + clearD / 2 - 0.52],
                  dimensions: [0.34, 0.9, 0.78],
                  rotationY: Math.PI / 2,
                  material: 'Walnut Louvered Shoe Cabinet',
                  color: '#78350F',
                  roomLabel: r.label,
                });
              }
              add('INT-SHF', {
                name: `${r.label} Living Wall Book & Decor Shelf`,
                discipline: 'Interior',
                category: 'wall_shelf',
                floorLevel: f,
                constructionStage: 7,
                position: [r.x + clearW / 2 - 0.16, baseY + 1.38, r.z],
                dimensions: [Math.min(1.25, clearD * 0.45), 0.78, 0.26],
                rotationY: -Math.PI / 2,
                material: 'Teak Veneer Wall Shelf + Powder-Coated Brackets',
                color: '#78350F',
                roomLabel: r.label,
              });
            } else if (r.kind === 'kitchen') {
              const clearW = Math.max(1.8, r.width - 0.36);
              const frW = 0.7;
              const gap = 0.16;
              const kW = Math.min(2.2, Math.max(1.1, clearW - frW - gap));
              const totalRun = frW + gap + kW;
              const startX = r.x - totalRun / 2;
              const wallBackZ = Number((r.z - r.depth / 2 + 0.46).toFixed(3));
              const fridgeX = Number((startX + frW / 2).toFixed(3));
              const kitX = Number((startX + frW + gap + kW / 2).toFixed(3));
              add('INT-KIT', {
                name: `${r.label} Modular Kitchen Counter`,
                discipline: 'Interior',
                category: 'kitchen',
                floorLevel: f,
                constructionStage: 7,
                position: [kitX, baseY, wallBackZ],
                dimensions: [kW, 2.15, 0.62],
                rotationY: 0,
                material: 'Marine Plywood + Black Granite + Hob & Chimney',
                color: '#1E293B',
                roomLabel: r.label,
              });
              add('INT-FRG', {
                name: `${r.label} Double-Door Refrigerator`,
                discipline: 'Interior',
                category: 'fridge',
                floorLevel: f,
                constructionStage: 7,
                position: [fridgeX, baseY, wallBackZ + 0.04],
                dimensions: [frW, 1.88, 0.68],
                rotationY: 0,
                material: 'Brushed Steel Frost-Free Inverter Fridge',
                color: '#CBD5E1',
                roomLabel: r.label,
              });
              add('INT-MWV', {
                name: `${r.label} Convection Microwave Oven`,
                discipline: 'Interior',
                category: 'microwave',
                floorLevel: f,
                constructionStage: 7,
                position: [kitX, baseY + 0.89, wallBackZ],
                dimensions: [Math.min(0.5, kW * 0.28), 0.34, 0.38],
                rotationY: 0,
                material: 'SS 32L Digital Convection Microwave',
                color: '#1E293B',
                roomLabel: r.label,
              });
              add('INT-PUR', {
                name: `${r.label} RO+UV Water Purifier`,
                discipline: 'Interior',
                category: 'water_purifier',
                floorLevel: f,
                constructionStage: 7,
                position: [kitX - kW * 0.26, baseY + 1.42, wallBackZ - 0.18],
                dimensions: [0.38, 0.48, 0.22],
                rotationY: 0,
                material: 'Wall-Mounted RO+UV+UF Purifier',
                color: '#F8FAFC',
                roomLabel: r.label,
              });
              add('INT-SHF', {
                name: `${r.label} Spice & Crockery Wall Shelf`,
                discipline: 'Interior',
                category: 'wall_shelf',
                floorLevel: f,
                constructionStage: 7,
                position: [kitX + kW * 0.22, baseY + 1.48, wallBackZ - 0.14],
                dimensions: [Math.min(0.95, kW * 0.42), 0.72, 0.24],
                rotationY: 0,
                material: 'Teak & Steel Kitchen Crockery Wall Shelf',
                color: '#78350F',
                roomLabel: r.label,
              });
            } else if (r.kind === 'dining') {
              add('INT-FRN', {
                name: `${r.label} Teak Dining Set`,
                discipline: 'Interior',
                category: 'dining',
                floorLevel: f,
                constructionStage: 7,
                position: [r.x, baseY, r.z],
                dimensions: [Math.min(1.75, r.width * 0.55), 0.78, Math.min(0.95, Math.max(0.7, r.depth - 1.3))],
                rotationY: 0,
                shapeProfile: useCurves ? 'rounded' : 'box',
                material: 'Solid Teak + Marble Top',
                color: '#78350F',
                roomLabel: r.label,
              });
            } else if (r.kind === 'bedroom' || r.kind === 'ward') {
              const clearW = Math.max(1.8, r.width - 0.36);
              const clearD = Math.max(2.2, r.depth - 0.36);
              const bedW = Math.min(1.78, Math.max(1.25, clearW * 0.48));
              const bedD = Math.min(1.92, Math.max(1.45, clearD * 0.48));
              const wrdW = 0.56;
              const wrdD = Math.min(1.45, clearD * 0.42);
              const bedX = Number((r.x - clearW * 0.14).toFixed(3));
              const bedZ = Number((r.z - clearD / 2 + bedD / 2 + 0.08).toFixed(3));
              add('INT-BED', {
                name: `${r.label} Queen/King Bed`,
                discipline: 'Interior',
                category: 'bed',
                floorLevel: f,
                constructionStage: 7,
                position: [bedX, baseY, bedZ],
                dimensions: [bedW, 0.95, bedD],
                rotationY: 0,
                material: 'Sheesham Wood + Mattress',
                color: '#7C2D12',
                roomLabel: r.label,
              });
              add('INT-WRD', {
                name: `${r.label} Wardrobe`,
                discipline: 'Interior',
                category: 'wardrobe',
                floorLevel: f,
                constructionStage: 7,
                position: [r.x + clearW / 2 - wrdW / 2 - 0.06, baseY, r.z + clearD * 0.14],
                dimensions: [wrdW, 2.25, wrdD],
                rotationY: 0,
                material: 'HDHMR Laminate',
                color: '#CBD5E1',
                roomLabel: r.label,
              });
              if (clearW >= 3.0 && clearD >= 3.1) {
                add('INT-DRS', {
                  name: `${r.label} Dressing Table & Mirror`,
                  discipline: 'Interior',
                  category: 'dressing_table',
                  floorLevel: f,
                  constructionStage: 7,
                  position: [r.x - clearW / 2 + 0.3, baseY, r.z + clearD / 2 - 0.55],
                  dimensions: [0.8, 1.75, 0.38],
                  rotationY: Math.PI / 2,
                  material: 'Teak Laminate + LED Vanity Mirror',
                  color: '#92400E',
                  roomLabel: r.label,
                });
              }
              add('INT-SHF', {
                name: `${r.label} ${r.kind === 'ward' ? 'Medical Supply Wall Shelf' : 'Bedroom Book Wall Shelf'}`,
                discipline: 'Interior',
                category: 'wall_shelf',
                floorLevel: f,
                constructionStage: 7,
                position: [r.x - clearW / 2 + 0.15, baseY + 1.44, r.z - clearD * 0.12],
                dimensions: [Math.min(1.05, clearD * 0.38), 0.74, 0.24],
                rotationY: Math.PI / 2,
                material: r.kind === 'ward' ? 'SS 304 Hospital Grade Wall Shelf' : 'Walnut Veneer Bedroom Wall Shelf',
                color: r.kind === 'ward' ? '#CBD5E1' : '#78350F',
                roomLabel: r.label,
              });
            } else if (r.kind === 'utility') {
              add('INT-WSH', {
                name: `${r.label} Front-Load Washing Machine`,
                discipline: 'Interior',
                category: 'washing_machine',
                floorLevel: f,
                constructionStage: 7,
                position: [r.x - Math.max(0, r.width * 0.2), baseY, r.z - Math.max(0, r.depth * 0.2)],
                dimensions: [0.62, 0.86, 0.6],
                rotationY: 0,
                material: '7kg Inverter Front-Load Washer',
                color: '#F1F5F9',
                roomLabel: r.label,
              });
            } else if (r.kind === 'study' || r.kind === 'office') {
              const deskD = 0.56;
              const deskZ = Number((r.z - Math.min(0.65, r.depth * 0.2)).toFixed(3));
              add('INT-DSK', {
                name: `${r.label} Study / Work Desk`,
                discipline: 'Interior',
                category: 'study_desk',
                floorLevel: f,
                constructionStage: 7,
                position: [r.x, baseY, deskZ],
                dimensions: [Math.min(1.25, r.width * 0.52), 0.76, deskD],
                rotationY: 0,
                material: 'Oak Wood Desk + Monitor + Desk Lamp',
                color: '#92400E',
                roomLabel: r.label,
              });
              add('INT-CHR', {
                name: `${r.label} Ergonomic Chair`,
                discipline: 'Interior',
                category: 'chair',
                floorLevel: f,
                constructionStage: 7,
                position: [r.x, baseY, Number((deskZ + 0.66).toFixed(3))],
                dimensions: [0.56, 0.96, 0.56],
                rotationY: Math.PI,
                material: 'Mesh Ergonomic Chair',
                color: '#334155',
                roomLabel: r.label,
              });
              add('INT-SHF', {
                name: `${r.label} File & Reference Wall Shelf`,
                discipline: 'Interior',
                category: 'wall_shelf',
                floorLevel: f,
                constructionStage: 7,
                position: [r.x, baseY + 1.45, r.z - r.depth / 2 + 0.16],
                dimensions: [Math.min(1.15, r.width * 0.48), 0.76, 0.26],
                rotationY: 0,
                material: r.kind === 'office' ? 'Powder-Coated Steel File Wall Shelf' : 'Teak Study Book Wall Shelf',
                color: r.kind === 'office' ? '#334155' : '#78350F',
                roomLabel: r.label,
              });
            }
          }

          // Lighting, Fans & AC inside habitable rooms & corridors
          if (enclosedKinds.has(r.kind) && r.kind !== 'staircase') {
            if (spec.includeElectrical) {
              const isNarrowVertCorr = r.kind === 'corridor' && r.depth > r.width;
              add('MEP-TUB', {
                name: `${r.label} LED Tube Light F${f}`,
                discipline: 'Electrical',
                category: 'tube_light',
                floorLevel: f,
                constructionStage: 6,
                position: [r.x, baseY + floorH - 0.45, r.kind === 'corridor' ? r.z : r.z - r.depth * 0.25],
                dimensions: [Math.min(1.2, Math.max(0.65, (isNarrowVertCorr ? r.depth : r.width) * 0.48)), 0.06, 0.08],
                rotationY: isNarrowVertCorr ? Math.PI / 2 : 0,
                material: '20W 4ft LED Tube Light',
                color: '#FFFBEB',
                roomLabel: r.label,
              });
              if (r.kind !== 'bathroom' && r.kind !== 'corridor') {
                add('MEP-FAN', {
                  name: `${r.label} BLDC Ceiling Fan F${f}`,
                  discipline: 'Electrical',
                  category: 'fan',
                  floorLevel: f,
                  constructionStage: 7,
                  position: [r.x, baseY + floorH - 0.78, r.z],
                  dimensions: [1.15, 0.3, 1.15],
                  rotationY: 0,
                  material: 'BLDC Copper Motor Ceiling Fan',
                  color: '#475569',
                  roomLabel: r.label,
                });
              }
            }
            if (spec.includeHvac && (r.kind === 'living' || r.kind === 'bedroom' || r.kind === 'office' || r.kind === 'ward')) {
              add('MEP-AC', {
                name: `${r.label} Inverter Split AC F${f}`,
                discipline: 'HVAC',
                category: 'ac_unit',
                floorLevel: f,
                constructionStage: 6,
                position: [r.x, baseY + 2.15, r.z - r.depth / 2 + 0.38],
                dimensions: [0.95, 0.3, 0.24],
                rotationY: 0,
                material: '1.5 Ton 5-Star Inverter Split AC',
                color: '#F1F5F9',
                roomLabel: r.label,
              });
            }
          }
        }

        // User-drawn Doors, Windows, Balcony Doors & Rolling Shutters
        // Guard upper floors (f > 0): keep Rolling Shutters, Windows & GF untouched; ensure 2F/1F+ doors
        // never sit inside balcony/cantilever decks, never collide with stairs, and always have landing/balcony support.
        const enclosedRooms = plan.rooms.filter(
          (r) => enclosedKinds.has(r.kind) && r.kind !== 'staircase'
        );
        const stairRooms = plan.rooms.filter((r) => r.kind === 'staircase');
        const balconyRects: Array<{ x: number; z: number; width: number; depth: number }> = plan.rooms
          .filter((r) => r.kind === 'balcony')
          .map((b) => ({ x: b.x, z: b.z, width: b.width, depth: b.depth }));

        const inRect = (
          px: number,
          pz: number,
          r: { x: number; z: number; width: number; depth: number },
          pad = 0
        ) =>
          px >= r.x - r.width / 2 + pad &&
          px <= r.x + r.width / 2 - pad &&
          pz >= r.z - r.depth / 2 + pad &&
          pz <= r.z + r.depth / 2 - pad;

        const isBlockedByStair = (px: number, pz: number, horiz: boolean) =>
          stairRooms.some((st) => {
            // Strictly inside stair footprint
            if (inRect(px, pz, st, 0.14)) return true;
            // Rear (-Z) mid-landing wall blocks doors
            if (
              horiz &&
              Math.abs(pz - (st.z - st.depth / 2)) < 0.34 &&
              px >= st.x - st.width / 2 - 0.25 &&
              px <= st.x + st.width / 2 + 0.25
            ) {
              return true;
            }
            // Side (±X) walls have rising inclined steps
            if (
              !horiz &&
              (Math.abs(px - (st.x - st.width / 2)) < 0.34 ||
                Math.abs(px - (st.x + st.width / 2)) < 0.34) &&
              pz >= st.z - st.depth / 2 - 0.25 &&
              pz <= st.z + st.depth / 2 + 0.25
            ) {
              return true;
            }
            return false;
          });

        const liesOnEnclosedWall = (px: number, pz: number, horiz: boolean) =>
          enclosedRooms.some((rm) => {
            const x1 = rm.x - rm.width / 2;
            const x2 = rm.x + rm.width / 2;
            const z1 = rm.z - rm.depth / 2;
            const z2 = rm.z + rm.depth / 2;
            if (horiz) {
              return (
                (Math.abs(pz - z1) < 0.36 || Math.abs(pz - z2) < 0.36) &&
                px >= x1 + 0.3 &&
                px <= x2 - 0.3
              );
            }
            return (
              (Math.abs(px - x1) < 0.36 || Math.abs(px - x2) < 0.36) &&
              pz >= z1 + 0.3 &&
              pz <= z2 - 0.3
            );
          });

        const findBestWallNearPoint = (
          tx: number,
          tz: number,
          preferBalcony?: { x: number; z: number; width: number; depth: number }
        ): { x: number; z: number; horiz: boolean } | null => {
          let best: { x: number; z: number; horiz: boolean; score: number } | null = null;
          for (const rm of enclosedRooms) {
            const x1 = rm.x - rm.width / 2;
            const x2 = rm.x + rm.width / 2;
            const z1 = rm.z - rm.depth / 2;
            const z2 = rm.z + rm.depth / 2;
            const candidates: Array<{ x: number; z: number; horiz: boolean }> = [
              { x: Math.max(x1 + 0.55, Math.min(x2 - 0.55, tx)), z: z1, horiz: true },
              { x: Math.max(x1 + 0.55, Math.min(x2 - 0.55, tx)), z: z2, horiz: true },
              { x: x1, z: Math.max(z1 + 0.55, Math.min(z2 - 0.55, tz)), horiz: false },
              { x: x2, z: Math.max(z1 + 0.55, Math.min(z2 - 0.55, tz)), horiz: false },
            ];
            for (const c of candidates) {
              if (isBlockedByStair(c.x, c.z, c.horiz)) continue;
              if (balconyRects.some((b) => inRect(c.x, c.z, b, 0.28))) continue;
              let dist = Math.hypot(c.x - tx, c.z - tz);
              if (preferBalcony) {
                const touchesBal =
                  Math.abs(c.z - (preferBalcony.z - preferBalcony.depth / 2)) < 0.45 ||
                  Math.abs(c.z - (preferBalcony.z + preferBalcony.depth / 2)) < 0.45 ||
                  Math.abs(c.x - (preferBalcony.x - preferBalcony.width / 2)) < 0.45 ||
                  Math.abs(c.x - (preferBalcony.x + preferBalcony.width / 2)) < 0.45;
                if (!touchesBal) dist += 100;
              }
              if (!best || dist < best.score) {
                best = { ...c, score: dist };
              }
            }
          }
          return best ? { x: Number(best.x.toFixed(2)), z: Number(best.z.toFixed(2)), horiz: best.horiz } : null;
        };

        const resolvedPortals: Array<{ x: number; z: number }> = [];

        for (const op of plan.openings) {
          const isHoriz = op.orientation === 'horizontal';
          if (op.kind === 'window') {
            const winDim: [number, number, number] = isHoriz ? [op.width, 1.35, 0.26] : [0.26, 1.35, op.width];
            add('ARC-WIN', {
              name: `Custom Window F${f}`,
              discipline: 'Architectural',
              category: 'window',
              floorLevel: f,
              constructionStage: 5,
              position: [op.x, baseY + 0.9, op.z],
              dimensions: winDim,
              rotationY: 0,
              material: 'UPVC Frame + Tinted Glass',
              color: '#38BDF8',
              secondaryColor: winFramePaint,
            });
            add('STR-LNT', {
              name: `Lintel above Custom Window F${f}`,
              discipline: 'Structural',
              category: 'lintel',
              floorLevel: f,
              constructionStage: 5,
              position: [op.x, baseY + 2.25, op.z],
              dimensions: isHoriz ? [op.width + 0.28, 0.15, 0.24] : [0.24, 0.15, op.width + 0.28],
              rotationY: 0,
              material: 'RCC M20',
              color: '#94A3B8',
              concreteGrade: 'M20',
            });
          } else if (op.kind === 'shutter') {
            resolvedPortals.push({ x: op.x, z: op.z });
            add('ARC-SHT', {
              name: `Rolling Shutter F${f}`,
              discipline: 'Architectural',
              category: 'rolling_shutter',
              floorLevel: f,
              constructionStage: 5,
              position: [op.x, baseY, op.z],
              dimensions: isHoriz ? [op.width, Math.min(3.0, wallH - 0.25), 0.24] : [0.24, Math.min(3.0, wallH - 0.25), op.width],
              rotationY: 0,
              material: 'Galvanized Rolling Shutter',
              color: '#475569',
            });
          } else {
            let doorX = op.x;
            let doorZ = op.z;
            let doorHoriz = isHoriz;

            if (f > 0) {
              const insideBalcony = balconyRects.find((b) => inRect(doorX, doorZ, b, 0.24));
              const onBalconyOuterEdge = balconyRects.find(
                (b) => inRect(doorX, doorZ, b, -0.35) && !liesOnEnclosedWall(doorX, doorZ, doorHoriz)
              );
              const blockedStair = isBlockedByStair(doorX, doorZ, doorHoriz);
              const onValidRoomWall =
                liesOnEnclosedWall(doorX, doorZ, doorHoriz) && !insideBalcony && !blockedStair;

              if (!onValidRoomWall) {
                let relocated: { x: number; z: number; horiz: boolean } | null = null;
                if (insideBalcony || onBalconyOuterEdge) {
                  relocated = findBestWallNearPoint(doorX, doorZ, insideBalcony ?? onBalconyOuterEdge);
                } else if (blockedStair) {
                  const hitStair = stairRooms.find((st) => inRect(doorX, doorZ, st, -0.35));
                  if (hitStair) {
                    const frontEntryX = hitStair.x;
                    const frontEntryZ = Number((hitStair.z + hitStair.depth / 2).toFixed(2));
                    if (
                      liesOnEnclosedWall(frontEntryX, frontEntryZ, true) &&
                      !resolvedPortals.some((rp) => Math.hypot(rp.x - frontEntryX, rp.z - frontEntryZ) < 1.0)
                    ) {
                      relocated = { x: frontEntryX, z: frontEntryZ, horiz: true };
                    }
                  }
                  if (!relocated) {
                    relocated = findBestWallNearPoint(doorX, doorZ);
                  }
                } else {
                  relocated = findBestWallNearPoint(doorX, doorZ);
                }

                if (!relocated) continue;
                doorX = relocated.x;
                doorZ = relocated.z;
                doorHoriz = relocated.horiz;
              }

              // Ensure exterior upper-floor (f > 0) door never opens onto thin air without a balcony/cantilever deck
              const sideOffset = 0.65;
              const sideA = doorHoriz ? { x: doorX, z: doorZ + sideOffset } : { x: doorX + sideOffset, z: doorZ };
              const sideB = doorHoriz ? { x: doorX, z: doorZ - sideOffset } : { x: doorX - sideOffset, z: doorZ };
              const hasSupport = (px: number, pz: number) =>
                enclosedRooms.some((r) => inRect(px, pz, r, -0.05)) ||
                stairRooms.some((st) => inRect(px, pz, st, -0.05)) ||
                balconyRects.some((b) => inRect(px, pz, b, -0.05));

              const supA = hasSupport(sideA.x, sideA.z);
              const supB = hasSupport(sideB.x, sideB.z);
              if (supA !== supB) {
                const outSide = supA ? sideB : sideA;
                const nx = doorHoriz ? 0 : supA ? -1 : 1;
                const nz = doorHoriz ? (supA ? -1 : 1) : 0;
                const stairBlocksOut = stairRooms.some((st) => inRect(outSide.x, outSide.z, st, -0.25));
                if (stairBlocksOut) continue;

                const deckProj = 1.35;
                const deckSpan = Number(Math.max(2.1, op.width + 0.8).toFixed(2));
                const balX = Number((doorX + nx * (deckProj / 2)).toFixed(2));
                const balZ = Number((doorZ + nz * (deckProj / 2)).toFixed(2));
                const balW = doorHoriz ? deckSpan : deckProj;
                const balD = doorHoriz ? deckProj : deckSpan;
                const alreadyCovered = balconyRects.some(
                  (b) => Math.abs(b.x - balX) < 1.2 && Math.abs(b.z - balZ) < 1.2
                );
                if (!alreadyCovered) {
                  add('ARC-BAL', {
                    name: `Cantilevered Balcony Landing F${f}`,
                    discipline: 'Architectural',
                    category: 'balcony',
                    floorLevel: f,
                    constructionStage: 4,
                    position: [balX, baseY - slabT, balZ],
                    dimensions: [balW, slabT, balD],
                    rotationY: 0,
                    shapeProfile: useCurves && doorHoriz && nz > 0 ? 'curved_arc' : 'box',
                    material: balconyHandrailMat,
                    color: '#94A3B8',
                    concreteGrade: spec.concreteGrade,
                  });
                  balconyRects.push({ x: balX, z: balZ, width: balW, depth: balD });
                  rooms.push({
                    id: `RM-F${f}-CBAL-${balconyRects.length}`,
                    name: `Cantilever Balcony F${f}`,
                    floorLevel: f,
                    x: balX,
                    z: balZ,
                    width: balW * 0.9,
                    depth: balD * 0.9,
                    floorFinish: 'Anti-skid Exterior Deck Tile',
                    fillHex: '#BAE6FD',
                  });
                }
              }
            }

            resolvedPortals.push({ x: doorX, z: doorZ });
            add('ARC-DOR', {
              name: op.kind === 'balcony_door' ? `Balcony French Door F${f}` : `Custom Door F${f}`,
              discipline: 'Architectural',
              category: 'door',
              floorLevel: f,
              constructionStage: 5,
              position: [doorX, baseY, doorZ],
              dimensions: doorHoriz ? [op.width, 2.15, 0.24] : [0.24, 2.15, op.width],
              rotationY: 0,
              material: 'Burma Teak Wood',
              color: trimPaint,
            });
          }
        }

        // Auto-place internal doors on shared interior walls that don't yet have a door nearby
        sharedWallEdges.forEach((sw, idx) => {
          const midSpan = (sw.minSpan + sw.maxSpan) / 2;
          const dx = sw.horiz ? midSpan : sw.coord;
          const dz = sw.horiz ? sw.coord : midSpan;
          if (f > 0 && isBlockedByStair(dx, dz, sw.horiz)) return;
          const hasPortalNear = resolvedPortals.some(
            (rp) => Math.hypot(rp.x - dx, rp.z - dz) < 1.35
          );
          const isCorridorWall = sw.roomA.toLowerCase().includes('corridor');
          const minSharedSpan = isCorridorWall ? 0.92 : 1.2;
          if (!hasPortalNear && sw.maxSpan - sw.minSpan >= minSharedSpan) {
            add('ARC-DOR', {
              name: `${sw.roomA} Internal Door F${f}-${idx + 1}`,
              discipline: 'Architectural',
              category: 'door',
              floorLevel: f,
              constructionStage: 5,
              position: [dx, baseY, dz],
              dimensions: sw.horiz ? [0.95, 2.1, 0.22] : [0.22, 2.1, 0.95],
              rotationY: 0,
              material: 'Teak Veneer Flush Door',
              color: trimPaint,
            });
          }
        });

        // Guarantee Ground Floor Rear Back Door in custom 2D drawn plans if user didn't place one
        if (f === 0 && enclosedRooms.length > 0) {
          const hasRearBackDoor = resolvedPortals.some((rp) => Math.abs(rp.z - fMinZ) < 0.45);
          if (!hasRearBackDoor) {
            const rearRoom = enclosedRooms.find(
              (rm) => Math.abs(rm.z - rm.depth / 2 - fMinZ) < 0.35 && rm.kind !== 'bathroom' && rm.width >= 1.4
            ) ?? enclosedRooms[0];
            const rearDx = Number(rearRoom.x.toFixed(2));
            const rearDz = Number((rearRoom.z - rearRoom.depth / 2).toFixed(2));
            if (!isBlockedByStair(rearDx, rearDz, true)) {
              add('ARC-DOR', {
                name: 'GF Rear Back Exit Door D-0R',
                discipline: 'Architectural',
                category: 'door',
                floorLevel: 0,
                constructionStage: 5,
                position: [rearDx, baseY, rearDz],
                dimensions: [0.95, 2.1, 0.24],
                rotationY: 0,
                material: 'Teak Veneer Flush Back Door',
                color: trimPaint,
              });
            }
          }
        }

        // In-wall concealed Electrical DB & Perimeter Conduit Loop per Custom Floor (below beams, clear of columns)
        if (spec.includeElectrical && floorStructural.length > 0) {
          const wallTopY = Number((baseY + Math.min(2.5, floorH - 0.5)).toFixed(3));
          const cMinX = Number((fMinX + 0.42).toFixed(3));
          const cMaxX = Number((fMaxX - 0.42).toFixed(3));
          const cMinZ = Number((fMinZ + 0.42).toFixed(3));
          const cMaxZ = Number((fMaxZ - 0.42).toFixed(3));
          const dbX = cMinX;
          const dbZ = Number(((cMinZ + cMaxZ) / 2 + 0.55).toFixed(3));
          add('MEP-ELC', {
            name: f === 0 ? 'Main 3-Phase DB Panel' : `Floor ${f} Sub-DB Panel`,
            discipline: 'Electrical',
            category: 'db_panel',
            floorLevel: f,
            constructionStage: 6,
            position: [dbX + 0.04, baseY + 1.45, dbZ],
            dimensions: [0.14, 0.55, 0.45],
            rotationY: Math.PI / 2,
            material: 'CRCA Powder Coated + MCB/RCCB',
            color: '#334155',
            concealed: !largeScale,
          });
          add('MEP-CND', {
            name: `In-Wall Conduit & Cable Loop F${f}`,
            discipline: 'Electrical',
            category: 'conduit',
            floorLevel: f,
            constructionStage: 6,
            position: [(cMinX + cMaxX) / 2, wallTopY, (cMinZ + cMaxZ) / 2],
            dimensions: [Math.max(0.5, cMaxX - cMinX), 0.025, Math.max(0.5, cMaxZ - cMinZ)],
            rotationY: 0,
            material: 'FRLS PVC 25mm Conduit + 2.5 sqmm Cu (In-Wall Chase)',
            color: '#EAB308',
            diameterMm: 25,
            concealed: !largeScale,
            routePoints: [
              [dbX, baseY + 1.75, dbZ],
              [dbX, wallTopY, dbZ],
              [dbX, wallTopY, cMaxZ],
              [cMaxX, wallTopY, cMaxZ],
              [cMaxX, wallTopY, cMinZ],
              [cMinX, wallTopY, cMinZ],
              [cMinX, wallTopY, dbZ],
            ],
          });
        }
      }

      // Roof crown, Plumbing Tank/Borewell/Septic & Compound Wall + Gate for Custom Plan
      const topRoofY = plinthH + maxCustomFloors * floorH;
      if (spec.roofStyle === 'Sloped Tile') {
        const spanW = Math.max(4, gfMaxX - gfMinX + 0.8);
        const spanL = Math.max(4, gfMaxZ - gfMinZ + 0.8);
        add('ARC-ROF', {
          name: 'Sloped Pitched Tile Roof',
          discipline: 'Architectural',
          category: 'roof',
          floorLevel: 99,
          constructionStage: 5,
          position: [(gfMinX + gfMaxX) / 2, topRoofY, (gfMinZ + gfMaxZ) / 2],
          dimensions: [spanW, Math.min(2.4, Math.max(1.2, spanW * 0.16)), spanL],
          rotationY: 0,
          shapeProfile: 'gable_roof',
          material: 'Mangalore Clay Tile + Timber Rafters',
          color: roofPaint,
          secondaryColor: trimPaint,
        });
      }
      if (spec.includePlumbing) {
        add('MEP-TNK', {
          name: 'Overhead Water Tank (1500L)',
          discipline: 'Plumbing',
          category: 'tank',
          floorLevel: 99,
          constructionStage: 6,
          position: [gfMinX + 1.2, topRoofY, gfMinZ + 1.2],
          dimensions: [1.4, 2.0, 1.4],
          rotationY: 0,
          shapeProfile: useCurves ? 'rounded' : 'box',
          material: 'Triple-Layer UV Food Grade HDPE + RCC Stand',
          color: '#1D4ED8',
        });
        add('MEP-BOR', {
          name: '6" Deep Borewell & Submersible Pump',
          discipline: 'Plumbing',
          category: 'borewell',
          floorLevel: 0,
          constructionStage: 6,
          position: [plotW / 2 - 1.6, 0, plotL / 2 - 1.5],
          dimensions: [1.05, 1.15, 1.05],
          rotationY: 0,
          material: '150mm PVC Casing + Submersible Pump',
          color: '#0284C7',
        });
        add('MEP-SEP', {
          name: '3-Chamber RCC Septic Tank (4,500L)',
          discipline: 'Plumbing',
          category: 'septic_tank',
          floorLevel: 0,
          constructionStage: 6,
          position: [-plotW / 2 + 1.8, 0, -plotL / 2 + 1.0],
          dimensions: [2.1, 0.42, 1.2],
          rotationY: 0,
          material: 'RCC M25 3-Chamber Tank',
          color: '#94A3B8',
        });
        const motW = 0.68;
        const motD = 0.52;
        const motCandidates: Array<[number, number]> = [
          [plotW / 2 - 1.25, -plotL / 2 + 1.25],
          [-plotW / 2 + 1.25, -plotL / 2 + 1.25],
          [plotW / 2 - 1.25, plotL / 2 - 1.45],
          [-plotW / 2 + 1.25, plotL / 2 - 1.45],
          [plotW / 2 - 2.5, -plotL / 2 + 1.25],
        ];
        const isCustomClear = (cx: number, cz: number) => {
          const w = motW / 2 + 0.15;
          const d = motD / 2 + 0.15;
          return !elements.some((el) => {
            if (el.floorLevel !== 0) return false;
            if (!['wall', 'column', 'footing', 'borewell', 'septic_tank', 'tank', 'pump', 'gate', 'compound_wall'].includes(el.category)) return false;
            const ew = el.dimensions[0] / 2;
            const ed = el.dimensions[2] / 2;
            return (
              cx + w > el.position[0] - ew &&
              cx - w < el.position[0] + ew &&
              cz + d > el.position[2] - ed &&
              cz - d < el.position[2] + ed
            );
          });
        };
        const [motX, motZ] = motCandidates.find(([x, z]) => isCustomClear(x, z)) ?? motCandidates[0];
        add('MEP-MOT', {
          name: 'Electric Water Lifting Motor (1.5HP TEFC + DOL Starter)',
          discipline: 'Electrical',
          category: 'electric_motor',
          floorLevel: 0,
          constructionStage: 6,
          position: [Number(motX.toFixed(3)), 0, Number(motZ.toFixed(3))],
          dimensions: [motW, 0.92, motD],
          rotationY: 0,
          material: 'TEFC Copper Winding Motor + Cast-Iron Volute + DOL Starter',
          color: '#0F766E',
        });
      }
      if (spec.includeElectrical) {
        const ebParkRoom = gfPlan.rooms.find((r) => r.kind === 'parking');
        const ebSideX = ebParkRoom && ebParkRoom.x < 0 ? plotW / 2 - 0.62 : -plotW / 2 + 0.62;
        add('MEP-EBM', {
          name: 'EB 3-Phase Service Meter Board & Pillar',
          discipline: 'Electrical',
          category: 'eb_meter',
          floorLevel: 0,
          constructionStage: 6,
          position: [ebSideX, 0, plotL / 2 - 0.42],
          dimensions: [0.56, 1.55, 0.34],
          rotationY: 0,
          material: 'TANGEDCO IP65 CRCA Enclosure + 3-Phase kWh Meter + 63A HRC Cutout',
          color: '#334155',
        });
      }
      if (spec.includeExterior) {
        const pHalfW = plotW / 2;
        const pHalfL = plotL / 2;
        const cwH = 1.65;
        add('EXT-CMP', {
          name: 'Compound Wall Rear',
          discipline: 'Exterior',
          category: 'compound_wall',
          floorLevel: 0,
          constructionStage: 8,
          position: [0, 0, -pHalfL],
          dimensions: [plotW, cwH, 0.2],
          rotationY: 0,
          material: 'Plastered Brickwork',
          color: extPaint,
        });
        add('EXT-CMP', {
          name: 'Compound Wall Left',
          discipline: 'Exterior',
          category: 'compound_wall',
          floorLevel: 0,
          constructionStage: 8,
          position: [-pHalfW, 0, 0],
          dimensions: [0.2, cwH, plotL],
          rotationY: 0,
          material: 'Plastered Brickwork',
          color: extPaint,
        });
        add('EXT-CMP', {
          name: 'Compound Wall Right',
          discipline: 'Exterior',
          category: 'compound_wall',
          floorLevel: 0,
          constructionStage: 8,
          position: [pHalfW, 0, 0],
          dimensions: [0.2, cwH, plotL],
          rotationY: 0,
          material: 'Plastered Brickwork',
          color: extPaint,
        });
        const parkRoom = gfPlan.rooms.find((r) => r.kind === 'parking');
        const gateW = Math.min(4.6, plotW * 0.36);
        const gateX = Math.max(-pHalfW + gateW / 2 + 0.75, Math.min(pHalfW - gateW / 2 - 0.75, parkRoom ? parkRoom.x : -pHalfW * 0.35));
        const leftPierW = Math.max(0.4, gateX - gateW / 2 - -pHalfW);
        const rightPierW = Math.max(0.4, pHalfW - (gateX + gateW / 2));
        add('EXT-CMP', {
          name: 'Compound Wall Front Left Pier',
          discipline: 'Exterior',
          category: 'compound_wall',
          floorLevel: 0,
          constructionStage: 8,
          position: [-pHalfW + leftPierW / 2, 0, pHalfL],
          dimensions: [leftPierW, cwH, 0.22],
          rotationY: 0,
          material: 'Stone Cladding + Brick Wall',
          color: cmpPaint,
        });
        add('EXT-CMP', {
          name: 'Compound Wall Front Right Pier',
          discipline: 'Exterior',
          category: 'compound_wall',
          floorLevel: 0,
          constructionStage: 8,
          position: [gateX + gateW / 2 + rightPierW / 2, 0, pHalfL],
          dimensions: [rightPierW, cwH, 0.22],
          rotationY: 0,
          material: 'Stone Cladding + Brick Wall',
          color: cmpPaint,
        });
        add('EXT-GAT', {
          name: 'MS Sliding Main Gate',
          discipline: 'Exterior',
          category: 'gate',
          floorLevel: 0,
          constructionStage: 8,
          position: [gateX, 0, pHalfL],
          dimensions: [gateW, 1.8, 0.24],
          rotationY: 0,
          material: 'MS Laser-Cut CNC + Teak Slats',
          color: '#1E293B',
        });
        add('EXT-STL', {
          name: 'Street LED Lamp Post SL-1',
          discipline: 'Exterior',
          category: 'street_light',
          floorLevel: 0,
          constructionStage: 8,
          position: [0, 0, pHalfL + 1.35],
          dimensions: [0.65, 5.2, 0.65],
          rotationY: 0,
          material: 'Octagonal GI Pole + 60W Cob LED',
          color: '#334155',
        });
      }

      if (
        spec.buildingType === 'Industrial Facility' ||
        spec.buildingType === 'Apartment Block' ||
        spec.buildingType === 'Hospital'
      ) {
        const gfW = Math.max(4, gfMaxX - gfMinX);
        const signW = Number(Math.min(6.2, Math.max(3.2, gfW * 0.44)).toFixed(2));
        const signTag =
          spec.buildingType === 'Hospital'
            ? 'MULTI-SPECIALITY HOSPITAL'
            : spec.buildingType === 'Industrial Facility'
              ? 'INDUSTRIAL PLANT'
              : 'RESIDENCES';
        add('EXT-SGN', {
          name: `${spec.projectName} Front Facade Nameplate`,
          discipline: 'Exterior',
          category: 'name_board',
          floorLevel: 0,
          constructionStage: 8,
          position: [Number(((gfMinX + gfMaxX) / 2).toFixed(3)), Number((topRoofY + 0.14).toFixed(3)), Number((gfMaxZ + 0.28).toFixed(3))],
          dimensions: [signW, 0.72, 0.14],
          rotationY: 0,
          material: 'ACP Illuminated Fascia Frame + Backlit 3D Acrylic Lettering',
          color: spec.buildingType === 'Hospital' ? '#0F766E' : spec.buildingType === 'Industrial Facility' ? '#0284C7' : '#1E293B',
          notes: `${spec.projectName.toUpperCase()} | ${signTag}`,
        });
      }

      carveStairwellSlabCutouts(elements, maxCustomFloors, spec.includeTerrace);

      const version = prevVersion + 1;
      const savedAt = new Date().toISOString();
      return {
        id: existingId ?? `PRJ-${Date.now().toString(36).toUpperCase()}`,
        version,
        updatedAt: savedAt,
        spec,
        elements,
        rooms,
        history: [
          ...prevHistory,
          { version, savedAt, note, spec, elementCount: elements.length },
        ].slice(-15),
      };
    }
  }

  // ==========================================================
  // MODULE 4: FOUNDATION & EARTHWORK (Stage 1 & 2)
  // Includes Deep Bored Cast-in-Situ RCC Pile Caps & Piles under Perimeter Columns
  // ==========================================================
  const isSoftSoil = spec.soilCondition === 'Soft Soil';
  const isPileFnd = spec.foundationType === 'Pile Foundation';
  const hasPerimDeepPiles = isSoftSoil || isPileFnd;
  const pileDia = largeScale || spec.floorsCount >= 3 ? 0.45 : 0.4;
  const pileDepth = isSoftSoil ? 5.5 : 4.8;
  const pileCapH = 0.55;
  const isHybridRaft = spec.foundationType === 'Raft Foundation';
  const pileCapTopY = isHybridRaft ? -1.5 : -1.0;
  const pileCapBotY = Number((pileCapTopY - pileCapH).toFixed(3));
  const pileTipY = Number((pileCapBotY - pileDepth).toFixed(3));
  const pileRebar: RebarSpec = {
    mainBarDiaMm: largeScale || spec.floorsCount >= 3 ? 20 : 16,
    mainBarCount: largeScale ? 8 : 6,
    stirrupDiaMm: 8,
    stirrupSpacingMm: 150,
    coverMm: 50,
    steelGrade: spec.steelGrade,
  };

  const emitPileGroupAtNode = (
    nodeTag: string,
    labelPrefix: string,
    gx: number,
    gz: number,
    pw: number,
    pd: number,
    isCornerNode: boolean,
    alignAxis: 'x_edge' | 'z_edge' | 'both',
    fRebar: RebarSpec
  ) => {
    // Pile offsets within cast-in-situ RCC pile cap
    const pileSpacing = Number(Math.max(1.0, pileDia * 2.5).toFixed(2));
    const offsets: Array<[number, number]> = isCornerNode
      ? [
          [-pileSpacing * 0.42, -pileSpacing * 0.42],
          [pileSpacing * 0.42, -pileSpacing * 0.42],
          [0, pileSpacing * 0.42],
        ]
      : alignAxis === 'x_edge'
        ? [
            [0, -pileSpacing * 0.46],
            [0, pileSpacing * 0.46],
          ]
        : [
            [-pileSpacing * 0.46, 0],
            [pileSpacing * 0.46, 0],
          ];

    const capW = Number(
      Math.max(
        pw + 0.72,
        isCornerNode || alignAxis !== 'x_edge' ? pileSpacing + pileDia + 0.36 : pileDia + 0.48
      ).toFixed(2)
    );
    const capD = Number(
      Math.max(
        pd + 0.72,
        isCornerNode || alignAxis === 'x_edge' ? pileSpacing + pileDia + 0.36 : pileDia + 0.48
      ).toFixed(2)
    );

    if (!isHybridRaft) {
      add('FND-EXC', {
        name: `Pile Cap Excavation ${nodeTag}`,
        discipline: 'Foundation',
        category: 'excavation',
        floorLevel: -1,
        constructionStage: 1,
        position: [gx, pileCapBotY - 0.1, gz],
        dimensions: [capW + 0.3, Math.abs(pileCapBotY - 0.1), capD + 0.3],
        rotationY: 0,
        material: isSoftSoil ? 'Soft Soil Sheet-Shored Excavation' : 'Pile Cap Pit Excavation',
        color: '#8D6E63',
      });
      add('FND-PCC', {
        name: `Pile Cap PCC Mud Mat ${nodeTag}`,
        discipline: 'Foundation',
        category: 'pcc',
        floorLevel: -1,
        constructionStage: 2,
        position: [gx, pileCapBotY - 0.1, gz],
        dimensions: [capW + 0.16, 0.1, capD + 0.16],
        rotationY: 0,
        material: 'PCC M10 Mud Mat',
        color: '#9CA3AF',
        concreteGrade: 'M10',
      });
    }
    add('FND-PCAP', {
      name: `${labelPrefix} Cast-in-Situ RCC Pile Cap ${nodeTag}`,
      discipline: 'Foundation',
      category: 'footing',
      floorLevel: -1,
      constructionStage: 2,
      position: [gx, pileCapBotY, gz],
      dimensions: [capW, pileCapH, capD],
      rotationY: 0,
      material: `Cast-in-Situ RCC ${spec.concreteGrade} Pile Cap (${offsets.length}-Pile Group)`,
      color: '#475569',
      concreteGrade: spec.concreteGrade,
      rebarSpec: fRebar,
      notes: `deep_bored_pile_cap:${offsets.length}_piles`,
    });
    add('RBR-FTG', {
      name: `${labelPrefix} Pile Cap Rebar Cage ${nodeTag}`,
      discipline: 'Reinforcement',
      category: 'rebar_cage',
      floorLevel: -1,
      constructionStage: 2,
      position: [gx, pileCapBotY + 0.05, gz],
      dimensions: [capW - 0.1, pileCapH - 0.1, capD - 0.1],
      rotationY: 0,
      material: `${spec.steelGrade} TMT Steel Pile Cap Mat`,
      color: '#B91C1C',
      steelGrade: spec.steelGrade,
      rebarSpec: fRebar,
    });
    if (!isHybridRaft) {
      add('FND-PED', {
        name: `${labelPrefix} Column Pedestal ${nodeTag}`,
        discipline: 'Foundation',
        category: 'pedestal',
        floorLevel: -1,
        constructionStage: 3,
        position: [gx, pileCapTopY, gz],
        dimensions: [pw + 0.08, Math.abs(pileCapTopY), pd + 0.08],
        rotationY: 0,
        material: `RCC ${spec.concreteGrade}`,
        color: '#71717A',
        concreteGrade: spec.concreteGrade,
      });
    }

    offsets.forEach(([ox, oz], pIdx) => {
      const px = Number((gx + ox).toFixed(3));
      const pz = Number((gz + oz).toFixed(3));
      add('FND-PIL', {
        name: `${labelPrefix} Deep Bored Cast-in-Situ RCC Pile ${nodeTag}-P${pIdx + 1}`,
        discipline: 'Foundation',
        category: 'footing',
        floorLevel: -1,
        constructionStage: 2,
        position: [px, pileTipY, pz],
        dimensions: [pileDia, pileDepth, pileDia],
        rotationY: 0,
        shapeProfile: 'cylindrical',
        material: `Deep Bored Cast-in-Situ RCC ${spec.concreteGrade} Pile (${Math.round(pileDia * 1000)}mm Dia × ${pileDepth.toFixed(1)}m)`,
        color: '#334155',
        concreteGrade: spec.concreteGrade,
        rebarSpec: pileRebar,
        notes: `deep_bored_pile:${isSoftSoil ? 'soft_soil' : 'pile_foundation'}`,
      });
      add('RBR-PIL', {
        name: `Deep Bored Pile Helical Rebar Cage ${nodeTag}-P${pIdx + 1}`,
        discipline: 'Reinforcement',
        category: 'rebar_cage',
        floorLevel: -1,
        constructionStage: 2,
        position: [px, Number((pileTipY + 0.06).toFixed(3)), pz],
        dimensions: [
          Number((pileDia - 0.1).toFixed(3)),
          Number((pileDepth + 0.42).toFixed(3)),
          Number((pileDia - 0.1).toFixed(3)),
        ],
        rotationY: 0,
        shapeProfile: 'cylindrical',
        material: `${spec.steelGrade} TMT Cylindrical Pile Cage + 8mm Helical Spiral`,
        color: '#DC2626',
        steelGrade: spec.steelGrade,
        rebarSpec: pileRebar,
        notes: 'deep_bored_pile_rebar',
      });
    });
  };

  if (spec.foundationType === 'Raft Foundation') {
    add('FND-EXC', {
      name: 'Raft Pit Excavation',
      discipline: 'Foundation',
      category: 'excavation',
      floorLevel: -1,
      constructionStage: 1,
      position: [bCenterX, -1.6, bCenterZ],
      dimensions: [bW + 1.2, 1.6, bL + 1.2],
      rotationY: 0,
      material: 'Earthwork Excavation',
      color: '#8D6E63',
    });
    add('FND-PCC', {
      name: 'Raft PCC Levelling Bed',
      discipline: 'Foundation',
      category: 'pcc',
      floorLevel: -1,
      constructionStage: 2,
      position: [bCenterX, -1.5, bCenterZ],
      dimensions: [bW + 0.8, 0.12, bL + 0.8],
      rotationY: 0,
      material: 'PCC M10',
      color: '#9CA3AF',
      concreteGrade: 'M10',
    });
    add('FND-FTG', {
      name: 'RCC Raft Slab Foundation',
      discipline: 'Foundation',
      category: 'footing',
      floorLevel: -1,
      constructionStage: 2,
      position: [bCenterX, -1.38, bCenterZ],
      dimensions: [bW + 0.6, 0.55, bL + 0.6],
      rotationY: 0,
      material: `RCC ${spec.concreteGrade}`,
      color: '#6B7280',
      concreteGrade: spec.concreteGrade,
      rebarSpec: footingRebar,
    });
    if (isSoftSoil) {
      // Soft Soil Hybrid Piled-Raft: add Deep Bored Perimeter Piles & Pile Caps under every perimeter column
      for (let i = 0; i < gridX.length; i++) {
        for (let j = 0; j < gridZ.length; j++) {
          const onEdgeX = i === 0 || i === gridX.length - 1;
          const onEdgeZ = j === 0 || j === gridZ.length - 1;
          if (!onEdgeX && !onEdgeZ) continue;
          const isCorner = onEdgeX && onEdgeZ;
          const pw = isCorner ? perimCornerW : onEdgeX ? perimEdgeThick : perimEdgeDepth;
          const pd = isCorner ? perimCornerW : onEdgeX ? perimEdgeDepth : perimEdgeThick;
          emitPileGroupAtNode(
            `F-${i + 1}${j + 1}`,
            'Perimeter',
            gridX[i],
            gridZ[j],
            pw,
            pd,
            isCorner,
            isCorner ? 'both' : onEdgeX ? 'x_edge' : 'z_edge',
            perimFootingRebar
          );
        }
      }
      perimeterExtraNodes.forEach((node, idx) => {
        const pw = node.axis === 'x_edge' ? perimEdgeThick : perimEdgeDepth;
        const pd = node.axis === 'x_edge' ? perimEdgeDepth : perimEdgeThick;
        emitPileGroupAtNode(
          `F-PM${idx + 1}`,
          'Perimeter',
          node.x,
          node.z,
          pw,
          pd,
          false,
          node.axis,
          perimFootingRebar
        );
      });
    }
  } else {
    const fSize =
      spec.foundationType === 'Combined Footing'
        ? 2.1
        : spec.foundationType === 'Pile Foundation'
          ? 1.75
          : 1.55;
    for (let i = 0; i < gridX.length; i++) {
      for (let j = 0; j < gridZ.length; j++) {
        const gx = gridX[i];
        const gz = gridZ[j];
        const onEdgeX = i === 0 || i === gridX.length - 1;
        const onEdgeZ = j === 0 || j === gridZ.length - 1;
        const isPerim = onEdgeX || onEdgeZ;
        const isCorner = onEdgeX && onEdgeZ;
        const pw = isCorner ? perimCornerW : isPerim ? (onEdgeX ? perimEdgeThick : perimEdgeDepth) : colW;
        const pd = isCorner ? perimCornerW : isPerim ? (onEdgeX ? perimEdgeDepth : perimEdgeThick) : colD;
        const localFSize = isPerim ? fSize + 0.15 : fSize;
        const localExcSize = localFSize + 0.35;
        const fRebar = isPerim ? perimFootingRebar : footingRebar;

        if ((isPerim && hasPerimDeepPiles) || isPileFnd) {
          emitPileGroupAtNode(
            `${i + 1}${j + 1}`,
            isPerim ? 'Perimeter' : 'Interior',
            gx,
            gz,
            pw,
            pd,
            isCorner,
            isCorner ? 'both' : onEdgeX ? 'x_edge' : 'z_edge',
            fRebar
          );
          continue;
        }

        add('FND-EXC', {
          name: `Excavation Pit F-${i + 1}${j + 1}`,
          discipline: 'Foundation',
          category: 'excavation',
          floorLevel: -1,
          constructionStage: 1,
          position: [gx, -1.55, gz],
          dimensions: [localExcSize, 1.55, localExcSize],
          rotationY: 0,
          material: 'Soil Excavation',
          color: '#8D6E63',
        });
        add('FND-PCC', {
          name: `PCC Bed F-${i + 1}${j + 1}`,
          discipline: 'Foundation',
          category: 'pcc',
          floorLevel: -1,
          constructionStage: 2,
          position: [gx, -1.55, gz],
          dimensions: [localFSize + 0.15, 0.1, localFSize + 0.15],
          rotationY: 0,
          material: 'PCC M10',
          color: '#9CA3AF',
          concreteGrade: 'M10',
        });
        add('FND-FTG', {
          name: `${spec.foundationType} ${isPerim ? 'Perimeter ' : ''}F-${i + 1}${j + 1}`,
          discipline: 'Foundation',
          category: 'footing',
          floorLevel: -1,
          constructionStage: 2,
          position: [gx, -1.45, gz],
          dimensions: [localFSize, 0.45, localFSize],
          rotationY: 0,
          material: `RCC ${spec.concreteGrade}`,
          color: '#6B7280',
          concreteGrade: spec.concreteGrade,
          rebarSpec: fRebar,
        });
        add('FND-PED', {
          name: `${isPerim ? 'Perimeter ' : ''}Column Pedestal P-${i + 1}${j + 1}`,
          discipline: 'Foundation',
          category: 'pedestal',
          floorLevel: -1,
          constructionStage: 3,
          position: [gx, -1.0, gz],
          dimensions: [pw + 0.08, 1.0, pd + 0.08],
          rotationY: 0,
          material: `RCC ${spec.concreteGrade}`,
          color: '#71717A',
          concreteGrade: spec.concreteGrade,
        });
        add('RBR-FTG', {
          name: `${isPerim ? 'Perimeter ' : ''}Footing Steel Mat R-${i + 1}${j + 1}`,
          discipline: 'Reinforcement',
          category: 'rebar_cage',
          floorLevel: -1,
          constructionStage: 2,
          position: [gx, -1.4, gz],
          dimensions: [localFSize - 0.1, 0.35, localFSize - 0.1],
          rotationY: 0,
          material: `${spec.steelGrade} TMT Steel`,
          color: '#B91C1C',
          steelGrade: spec.steelGrade,
          rebarSpec: fRebar,
        });
      }
    }
    // Dedicated footings/pile caps & pedestals for intermediate perimeter RC tie-columns
    perimeterExtraNodes.forEach((node, idx) => {
      const pw = node.axis === 'x_edge' ? perimEdgeThick : perimEdgeDepth;
      const pd = node.axis === 'x_edge' ? perimEdgeDepth : perimEdgeThick;
      const extraFSize = fSize;
      const extraExcSize = extraFSize + 0.3;
      const tag = `PM${idx + 1}`;
      if (hasPerimDeepPiles) {
        emitPileGroupAtNode(
          tag,
          'Perimeter',
          node.x,
          node.z,
          pw,
          pd,
          false,
          node.axis,
          perimFootingRebar
        );
        return;
      }
      add('FND-EXC', {
        name: `Excavation Pit F-${tag}`,
        discipline: 'Foundation',
        category: 'excavation',
        floorLevel: -1,
        constructionStage: 1,
        position: [node.x, -1.55, node.z],
        dimensions: [extraExcSize, 1.55, extraExcSize],
        rotationY: 0,
        material: 'Soil Excavation',
        color: '#8D6E63',
      });
      add('FND-PCC', {
        name: `PCC Bed F-${tag}`,
        discipline: 'Foundation',
        category: 'pcc',
        floorLevel: -1,
        constructionStage: 2,
        position: [node.x, -1.55, node.z],
        dimensions: [extraFSize + 0.15, 0.1, extraFSize + 0.15],
        rotationY: 0,
        material: 'PCC M10',
        color: '#9CA3AF',
        concreteGrade: 'M10',
      });
      add('FND-FTG', {
        name: `${spec.foundationType} Perimeter F-${tag}`,
        discipline: 'Foundation',
        category: 'footing',
        floorLevel: -1,
        constructionStage: 2,
        position: [node.x, -1.45, node.z],
        dimensions: [extraFSize, 0.45, extraFSize],
        rotationY: 0,
        material: `RCC ${spec.concreteGrade}`,
        color: '#6B7280',
        concreteGrade: spec.concreteGrade,
        rebarSpec: perimFootingRebar,
      });
      add('FND-PED', {
        name: `Perimeter Column Pedestal P-${tag}`,
        discipline: 'Foundation',
        category: 'pedestal',
        floorLevel: -1,
        constructionStage: 3,
        position: [node.x, -1.0, node.z],
        dimensions: [pw + 0.08, 1.0, pd + 0.08],
        rotationY: 0,
        material: `RCC ${spec.concreteGrade}`,
        color: '#71717A',
        concreteGrade: spec.concreteGrade,
      });
      add('RBR-FTG', {
        name: `Perimeter Footing Steel Mat R-${tag}`,
        discipline: 'Reinforcement',
        category: 'rebar_cage',
        floorLevel: -1,
        constructionStage: 2,
        position: [node.x, -1.4, node.z],
        dimensions: [extraFSize - 0.1, 0.35, extraFSize - 0.1],
        rotationY: 0,
        material: `${spec.steelGrade} TMT Steel`,
        color: '#B91C1C',
        steelGrade: spec.steelGrade,
        rebarSpec: perimFootingRebar,
      });
    });
  }

  add('FND-BFL', {
    name: 'Compacted Plinth Earth Fill',
    discipline: 'Foundation',
    category: 'backfill',
    floorLevel: -1,
    constructionStage: 3,
    position: [bCenterX, 0, bCenterZ],
    dimensions: [bW, plinthH - 0.12, bL],
    rotationY: 0,
    material: 'Compacted Gravel & Earth',
    color: '#A1887F',
  });

  for (let j = 0; j < gridZ.length; j++) {
    add('STR-BM', {
      name: `Plinth Beam PBX-${j + 1}`,
      discipline: 'Structural',
      category: 'beam',
      floorLevel: 0,
      constructionStage: 3,
      position: [bCenterX, 0.05, gridZ[j]],
      dimensions: [bW, 0.35, 0.25],
      rotationY: 0,
      material: `RCC ${spec.concreteGrade}`,
      color: '#64748B',
      concreteGrade: spec.concreteGrade,
      rebarSpec: beamRebar,
    });
  }
  for (let i = 0; i < gridX.length; i++) {
    add('STR-BM', {
      name: `Plinth Beam PBZ-${i + 1}`,
      discipline: 'Structural',
      category: 'beam',
      floorLevel: 0,
      constructionStage: 3,
      position: [gridX[i], 0.05, bCenterZ],
      dimensions: [0.25, 0.35, bL],
      rotationY: 0,
      material: `RCC ${spec.concreteGrade}`,
      color: '#64748B',
      concreteGrade: spec.concreteGrade,
      rebarSpec: beamRebar,
    });
  }

  // Distribute Residential bedrooms & bathrooms across floors
  let remainingBeds = spec.bedrooms;
  let remainingBaths = spec.bathrooms;

  // ==========================================================
  // FLOOR-BY-FLOOR GENERATION
  // ==========================================================
  for (let f = 0; f < spec.floorsCount; f++) {
    const fCfg = floorConfigs[f];
    const baseY = plinthH + f * floorH;
    const stageRcc = f === 0 ? 3 : 4;
    const wallH = floorH - slabT;

    // 1. FLOOR SLAB (Full, Mezzanine Partial, or Omitted Middle Slab for High-Bay Machinery)
    const slabCov = f === 0 ? 'Full Slab' : fCfg.slabCoverage;
    if (slabCov === 'Full Slab') {
      add('STR-SLB', {
        name: f === 0 ? 'Ground Plinth Floor Slab' : `Floor ${f} RCC Slab`,
        discipline: 'Structural',
        category: 'slab',
        floorLevel: f,
        constructionStage: stageRcc,
        position: [bCenterX, baseY - slabT, bCenterZ],
        dimensions: [bW + 0.2, slabT, bL + 0.2],
        rotationY: 0,
        material: `RCC ${spec.concreteGrade}`,
        color: '#CBD5E1',
        concreteGrade: spec.concreteGrade,
        rebarSpec: slabRebar,
      });
    } else if (slabCov === 'Mezzanine Left') {
      add('STR-SLB', {
        name: `Floor ${f} Mezzanine Left Slab`,
        discipline: 'Structural',
        category: 'slab',
        floorLevel: f,
        constructionStage: stageRcc,
        position: [bCenterX - bW * 0.25, baseY - slabT, bCenterZ],
        dimensions: [bW * 0.52, slabT, bL + 0.2],
        rotationY: 0,
        material: `RCC ${spec.concreteGrade} Mezzanine`,
        color: '#CBD5E1',
        concreteGrade: spec.concreteGrade,
        rebarSpec: slabRebar,
      });
      rooms.push({
        id: `RM-F${f}-VOID-${rooms.length + 1}`,
        name: 'OPEN TO BELOW (High-Bay Machine Void)',
        floorLevel: f,
        x: bCenterX + bW * 0.25,
        z: bCenterZ,
        width: bW * 0.48,
        depth: bL,
        floorFinish: 'Void — Double Height Bay',
        fillHex: '#F1F5F9',
        isVoid: true,
      });
    } else if (slabCov === 'Mezzanine Right') {
      add('STR-SLB', {
        name: `Floor ${f} Mezzanine Right Slab`,
        discipline: 'Structural',
        category: 'slab',
        floorLevel: f,
        constructionStage: stageRcc,
        position: [bCenterX + bW * 0.25, baseY - slabT, bCenterZ],
        dimensions: [bW * 0.52, slabT, bL + 0.2],
        rotationY: 0,
        material: `RCC ${spec.concreteGrade} Mezzanine`,
        color: '#CBD5E1',
        concreteGrade: spec.concreteGrade,
        rebarSpec: slabRebar,
      });
      rooms.push({
        id: `RM-F${f}-VOID-${rooms.length + 1}`,
        name: 'OPEN TO BELOW (High-Bay Machine Void)',
        floorLevel: f,
        x: bCenterX - bW * 0.25,
        z: bCenterZ,
        width: bW * 0.48,
        depth: bL,
        floorFinish: 'Void — Double Height Bay',
        fillHex: '#F1F5F9',
        isVoid: true,
      });
    } else if (slabCov === 'Side Mezzanines') {
      const leftDeckX = Number(((minX + indLeftInnerX) / 2).toFixed(3));
      const rightDeckX = Number(((indRightInnerX + maxX) / 2).toFixed(3));
      const wingDeckW = Number((indSideW + 0.16).toFixed(3));
      add('STR-SLB', {
        name: `Floor ${f} Left Side-Wing Mezzanine Slab`,
        discipline: 'Structural',
        category: 'slab',
        floorLevel: f,
        constructionStage: stageRcc,
        position: [leftDeckX, baseY - slabT, bCenterZ],
        dimensions: [wingDeckW, slabT, bL + 0.2],
        rotationY: 0,
        material: `RCC ${spec.concreteGrade} Side Mezzanine`,
        color: '#CBD5E1',
        concreteGrade: spec.concreteGrade,
        rebarSpec: slabRebar,
      });
      add('STR-SLB', {
        name: `Floor ${f} Right Side-Wing Mezzanine Slab`,
        discipline: 'Structural',
        category: 'slab',
        floorLevel: f,
        constructionStage: stageRcc,
        position: [rightDeckX, baseY - slabT, bCenterZ],
        dimensions: [wingDeckW, slabT, bL + 0.2],
        rotationY: 0,
        material: `RCC ${spec.concreteGrade} Side Mezzanine`,
        color: '#CBD5E1',
        concreteGrade: spec.concreteGrade,
        rebarSpec: slabRebar,
      });
      rooms.push({
        id: `RM-F${f}-VOID-${rooms.length + 1}`,
        name: 'OPEN TO BELOW (Central High-Bay Machine Void)',
        floorLevel: f,
        x: bCenterX,
        z: bCenterZ,
        width: Number((indRightInnerX - indLeftInnerX).toFixed(2)),
        depth: bL,
        floorFinish: 'Void — Double Height Centre Machine Bay',
        fillHex: '#F1F5F9',
        isVoid: true,
      });
    } else if (slabCov === 'Mezzanine Rear') {
      add('STR-SLB', {
        name: `Floor ${f} Rear Mezzanine Slab`,
        discipline: 'Structural',
        category: 'slab',
        floorLevel: f,
        constructionStage: stageRcc,
        position: [bCenterX, baseY - slabT, bCenterZ - bL * 0.25],
        dimensions: [bW + 0.2, slabT, bL * 0.52],
        rotationY: 0,
        material: `RCC ${spec.concreteGrade} Mezzanine`,
        color: '#CBD5E1',
        concreteGrade: spec.concreteGrade,
        rebarSpec: slabRebar,
      });
      rooms.push({
        id: `RM-F${f}-VOID-${rooms.length + 1}`,
        name: 'OPEN TO BELOW (Front High-Bay)',
        floorLevel: f,
        x: bCenterX,
        z: bCenterZ + bL * 0.25,
        width: bW,
        depth: bL * 0.48,
        floorFinish: 'Void — Double Height Bay',
        fillHex: '#F1F5F9',
        isVoid: true,
      });
    } else {
      // No Intermediate Slab at this level
      rooms.push({
        id: `RM-F${f}-VOID-${rooms.length + 1}`,
        name: 'NO MIDDLE SLAB (Full Height Industrial Bay)',
        floorLevel: f,
        x: bCenterX,
        z: bCenterZ,
        width: bW,
        depth: bL,
        floorFinish: 'Open High-Bay Volume',
        fillHex: '#F1F5F9',
        isVoid: true,
      });
    }

    // 2. COLUMNS & REBAR CAGES (Enhanced reinforced concrete columns along all perimeter grid intersections)
    for (let i = 0; i < gridX.length; i++) {
      for (let j = 0; j < gridZ.length; j++) {
        const onEdgeX = i === 0 || i === gridX.length - 1;
        const onEdgeZ = j === 0 || j === gridZ.length - 1;
        const isPerim = onEdgeX || onEdgeZ;
        const isCorner = onEdgeX && onEdgeZ;
        const cw = isCorner ? perimCornerW : isPerim ? (onEdgeX ? perimEdgeThick : perimEdgeDepth) : colW;
        const cd = isCorner ? perimCornerW : isPerim ? (onEdgeX ? perimEdgeDepth : perimEdgeThick) : colD;
        const rSpec = isPerim ? perimColRebar : colRebar;
        const colLabel = isCorner
          ? `Corner Perimeter RCC Column C${f}-P${i + 1}${j + 1}`
          : isPerim
            ? `Perimeter RCC Column C${f}-P${i + 1}${j + 1}`
            : `RCC Column C${f}-${i + 1}${j + 1}`;
        add('STR-COL', {
          name: colLabel,
          discipline: 'Structural',
          category: 'column',
          floorLevel: f,
          constructionStage: stageRcc,
          position: [gridX[i], baseY, gridZ[j]],
          dimensions: [cw, wallH, cd],
          rotationY: 0,
          material: `RCC ${spec.concreteGrade}`,
          color: isPerim ? '#334155' : '#475569',
          concreteGrade: spec.concreteGrade,
          rebarSpec: rSpec,
          concealed: !largeScale,
          notes: isPerim
            ? 'Perimeter grid intersection load-bearing RC column (IS 456 / IS 13920 enhanced confinement)'
            : undefined,
        });
        add('RBR-COL', {
          name: `${isPerim ? 'Perimeter ' : ''}Column Rebar Cage C${f}-${isPerim ? 'P' : ''}${i + 1}${j + 1}`,
          discipline: 'Reinforcement',
          category: 'rebar_cage',
          floorLevel: f,
          constructionStage: stageRcc,
          position: [gridX[i], baseY, gridZ[j]],
          dimensions: [cw - 0.06, floorH - 0.05, cd - 0.06],
          rotationY: 0,
          material: `${spec.steelGrade} TMT Bars`,
          color: '#DC2626',
          steelGrade: spec.steelGrade,
          rebarSpec: rSpec,
          concealed: !largeScale,
        });
      }
    }
    // Intermediate reinforced concrete columns along long perimeter grid spans (> 4.6m)
    perimeterExtraNodes.forEach((node, idx) => {
      const cw = node.axis === 'x_edge' ? perimEdgeThick : perimEdgeDepth;
      const cd = node.axis === 'x_edge' ? perimEdgeDepth : perimEdgeThick;
      const tag = `PM${idx + 1}`;
      add('STR-COL', {
        name: `Perimeter RC Tie-Column C${f}-${tag}`,
        discipline: 'Structural',
        category: 'column',
        floorLevel: f,
        constructionStage: stageRcc,
        position: [node.x, baseY, node.z],
        dimensions: [cw, wallH, cd],
        rotationY: 0,
        material: `RCC ${spec.concreteGrade}`,
        color: '#334155',
        concreteGrade: spec.concreteGrade,
        rebarSpec: perimColRebar,
        concealed: !largeScale,
        notes: 'Intermediate perimeter RC load-transfer column (IS 456 / IS 13920 span stiffener)',
      });
      add('RBR-COL', {
        name: `Perimeter Tie-Column Rebar Cage C${f}-${tag}`,
        discipline: 'Reinforcement',
        category: 'rebar_cage',
        floorLevel: f,
        constructionStage: stageRcc,
        position: [node.x, baseY, node.z],
        dimensions: [cw - 0.06, floorH - 0.05, cd - 0.06],
        rotationY: 0,
        material: `${spec.steelGrade} TMT Bars`,
        color: '#DC2626',
        steelGrade: spec.steelGrade,
        rebarSpec: perimColRebar,
        concealed: !largeScale,
      });
    });

    // 3. CEILING BEAMS (Concealed inside ceiling/wall chases for residential; visible in MEP & Structure mode)
    const beamY = baseY + floorH - 0.42;
    for (let j = 0; j < gridZ.length; j++) {
      const isPerimeterZ = j === 0 || j === gridZ.length - 1;
      if (slabCov === 'No Intermediate Slab' && f > 0 && !isPerimeterZ) continue;
      if (slabCov === 'Side Mezzanines' && f > 0 && !isPerimeterZ && industrial) {
        for (const [bxX, bxLabel] of [
          [Number(((minX + indLeftInnerX) / 2).toFixed(3)), 'L'],
          [Number(((indRightInnerX + maxX) / 2).toFixed(3)), 'R'],
        ] as const) {
          add('STR-BM', {
            name: `Floor ${f} Side-Wing Beam BX-${j + 1}${bxLabel}`,
            discipline: 'Structural',
            category: 'beam',
            floorLevel: f,
            constructionStage: stageRcc,
            position: [bxX, beamY, gridZ[j]],
            dimensions: [indSideW, 0.32, 0.2],
            rotationY: 0,
            material: `RCC ${spec.concreteGrade}`,
            color: '#64748B',
            concreteGrade: spec.concreteGrade,
            rebarSpec: beamRebar,
          });
        }
        continue;
      }
      add('STR-BM', {
        name: `Floor ${f} Beam BX-${j + 1}`,
        discipline: 'Structural',
        category: 'beam',
        floorLevel: f,
        constructionStage: stageRcc,
        position: [bCenterX, beamY, gridZ[j]],
        dimensions: [bW, 0.32, 0.2],
        rotationY: 0,
        material: `RCC ${spec.concreteGrade}`,
        color: '#64748B',
        concreteGrade: spec.concreteGrade,
        rebarSpec: beamRebar,
        concealed: !largeScale,
      });
      add('RBR-BM', {
        name: `Beam Steel Cage BX-${f}-${j + 1}`,
        discipline: 'Reinforcement',
        category: 'rebar_cage',
        floorLevel: f,
        constructionStage: stageRcc,
        position: [bCenterX, beamY + 0.04, gridZ[j]],
        dimensions: [bW - 0.1, 0.24, 0.14],
        rotationY: 0,
        material: `${spec.steelGrade} TMT Bars`,
        color: '#DC2626',
        steelGrade: spec.steelGrade,
        rebarSpec: beamRebar,
        concealed: !largeScale,
      });
    }
    for (let i = 0; i < gridX.length; i++) {
      const isPerimeterX = i === 0 || i === gridX.length - 1;
      if (slabCov === 'No Intermediate Slab' && f > 0 && !isPerimeterX) continue;
      add('STR-BM', {
        name: `Floor ${f} Beam BZ-${i + 1}`,
        discipline: 'Structural',
        category: 'beam',
        floorLevel: f,
        constructionStage: stageRcc,
        position: [gridX[i], beamY, bCenterZ],
        dimensions: [0.2, 0.32, bL],
        rotationY: 0,
        material: `RCC ${spec.concreteGrade}`,
        color: '#64748B',
        concreteGrade: spec.concreteGrade,
        rebarSpec: beamRebar,
        concealed: !largeScale,
      });
    }

    // 4. PERIMETER WALLS (Respect per-facade material: Blockwork vs Aerocon Panel + Paint Colors!)
    const frontMat = largeScale ? fCfg.extWallFront : spec.wallMaterial;
    const rearMat = largeScale ? fCfg.extWallRear : spec.wallMaterial;
    const leftMat = largeScale ? fCfg.extWallLeft : spec.wallMaterial;
    const rightMat = largeScale ? fCfg.extWallRight : spec.wallMaterial;
    const intMat = largeScale ? fCfg.intWallType : spec.wallMaterial;

    addWallSegment(
      `Rear Exterior Wall F${f}`,
      rearMat,
      f,
      [bCenterX, baseY, minZ],
      [bW, wallH, extWallT],
      extPaint
    );
    addWallSegment(
      `Left Exterior Wall F${f}`,
      leftMat,
      f,
      [minX, baseY, bCenterZ],
      [extWallT, wallH, bL],
      extPaint
    );
    addWallSegment(
      `Right Exterior Wall F${f}`,
      rightMat,
      f,
      [maxX, baseY, bCenterZ],
      [extWallT, wallH, bL],
      extPaint
    );

    // Front wall: handle residential parking recess & recessed main entry foyer alcove on ground floor
    const hasResParking = !largeScale && f === 0 && spec.includeParking && spec.carParkingSlots > 0;
    const parkLeft = spec.residentialZones.parkingSide === 'Front-Left';
    const frontWallZ = hasResParking ? maxZ - bL * 0.26 : maxZ;

    // Shared recessed main entry door alcove (starts door 0.62m inside away from sit-out & elevation)
    const gfLivSign = parkLeft ? 1 : -1;
    const gfMainDoorX = Number((bCenterX + gfLivSign * bW * 0.16).toFixed(3));
    const gfDoorRecess = 0.62;
    const gfAlcoveW = 1.64;
    const gfSolidMinX = hasResParking ? (parkLeft ? bCenterX : minX) : minX;
    const gfSolidMaxX = hasResParking ? (parkLeft ? maxX : bCenterX) : maxX;
    const gfAlcoveMinX = gfMainDoorX - gfAlcoveW / 2;
    const gfAlcoveMaxX = gfMainDoorX + gfAlcoveW / 2;
    const canRecessMainDoor =
      !largeScale &&
      f === 0 &&
      gfAlcoveMinX - gfSolidMinX >= 0.32 &&
      gfSolidMaxX - gfAlcoveMaxX >= 0.32;

    if (hasResParking) {
      const porchSideX = parkLeft ? bCenterX - bW * 0.25 : bCenterX + bW * 0.25;
      if (canRecessMainDoor) {
        const leftSegW = gfAlcoveMinX - gfSolidMinX;
        const rightSegW = gfSolidMaxX - gfAlcoveMaxX;
        addWallSegment(
          'Front Living Facade Wall F0 Left',
          frontMat,
          f,
          [gfSolidMinX + leftSegW / 2, baseY, maxZ],
          [leftSegW, wallH, extWallT],
          accPaint
        );
        addWallSegment(
          'Front Living Facade Wall F0 Right',
          frontMat,
          f,
          [gfAlcoveMaxX + rightSegW / 2, baseY, maxZ],
          [rightSegW, wallH, extWallT],
          accPaint
        );
        addWallSegment(
          'Recessed Main Entry Wall F0',
          frontMat,
          f,
          [gfMainDoorX, baseY, maxZ - gfDoorRecess],
          [gfAlcoveW + extWallT, wallH, extWallT],
          extPaint
        );
        addWallSegment(
          'Entry Alcove Return Wall Left F0',
          frontMat,
          f,
          [gfAlcoveMinX, baseY, maxZ - gfDoorRecess / 2],
          [extWallT, wallH, gfDoorRecess],
          extPaint
        );
        addWallSegment(
          'Entry Alcove Return Wall Right F0',
          frontMat,
          f,
          [gfAlcoveMaxX, baseY, maxZ - gfDoorRecess / 2],
          [extWallT, wallH, gfDoorRecess],
          extPaint
        );
      } else {
        const solidSideX = parkLeft ? bCenterX + bW * 0.25 : bCenterX - bW * 0.25;
        addWallSegment(
          'Front Living Facade Wall F0',
          frontMat,
          f,
          [solidSideX, baseY, maxZ],
          [bW * 0.5, wallH, extWallT],
          accPaint
        );
      }
      addWallSegment(
        'Porch Entry Wall F0',
        frontMat,
        f,
        [porchSideX, baseY, frontWallZ],
        [bW * 0.5, wallH, extWallT],
        extPaint
      );
      addWallSegment(
        'Porch Divider Wall F0',
        frontMat,
        f,
        [bCenterX, baseY, (maxZ + frontWallZ) / 2],
        [extWallT, wallH, maxZ - frontWallZ],
        extPaint
      );
    } else if (canRecessMainDoor) {
      const leftSegW = gfAlcoveMinX - gfSolidMinX;
      const rightSegW = gfSolidMaxX - gfAlcoveMaxX;
      addWallSegment(
        'Front Facade Wall F0 Left',
        frontMat,
        f,
        [gfSolidMinX + leftSegW / 2, baseY, maxZ],
        [leftSegW, wallH, extWallT],
        accPaint
      );
      addWallSegment(
        'Front Facade Wall F0 Right',
        frontMat,
        f,
        [gfAlcoveMaxX + rightSegW / 2, baseY, maxZ],
        [rightSegW, wallH, extWallT],
        accPaint
      );
      addWallSegment(
        'Recessed Main Entry Wall F0',
        frontMat,
        f,
        [gfMainDoorX, baseY, maxZ - gfDoorRecess],
        [gfAlcoveW + extWallT, wallH, extWallT],
        extPaint
      );
      addWallSegment(
        'Entry Alcove Return Wall Left F0',
        frontMat,
        f,
        [gfAlcoveMinX, baseY, maxZ - gfDoorRecess / 2],
        [extWallT, wallH, gfDoorRecess],
        extPaint
      );
      addWallSegment(
        'Entry Alcove Return Wall Right F0',
        frontMat,
        f,
        [gfAlcoveMaxX, baseY, maxZ - gfDoorRecess / 2],
        [extWallT, wallH, gfDoorRecess],
        extPaint
      );
    } else {
      addWallSegment(
        `Front Facade Wall F${f}`,
        frontMat,
        f,
        [bCenterX, baseY, maxZ],
        [bW, wallH, extWallT],
        f === 1 || !largeScale ? accPaint : extPaint
      );
    }

    // 5. STAIRCASE (Always placed in Rear Living/Dining hall corner for residential so bedrooms/baths stay 100% clear)
    const livingIsRightGlobal = parkLeft;
    const livingSignGlobal = livingIsRightGlobal ? 1 : -1;
    const resStairW = Number(Math.min(2.05, Math.max(1.45, bW * 0.21)).toFixed(2));
    const resStairD = Number(Math.min(2.65, Math.max(2.05, bL * 0.26)).toFixed(2));
    const resStairX = Number(
      ((livingIsRightGlobal ? maxX - 0.14 : minX + 0.14) - livingSignGlobal * (resStairW / 2 + 0.08)).toFixed(3)
    );
    const resStairZ = Number((minZ + 0.16 + resStairD / 2).toFixed(3));

    const effectiveStairZone = largeScale ? fitZoneToSlab(fCfg.stairZone, slabCov) : fCfg.stairZone;
    const indStairPos = {
      x: Number((maxX - indSideW * 0.5).toFixed(3)),
      z: Number((minZ + 1.6).toFixed(3)),
    };
    const hospStairPos = {
      x: Number((maxX - 1.35).toFixed(3)),
      z: Number((minZ + 1.6).toFixed(3)),
    };
    if (f < spec.floorsCount && (effectiveStairZone || !largeScale)) {
      const stairPos = industrial
        ? indStairPos
        : hospital
          ? hospStairPos
          : largeScale
            ? zoneToCoords(effectiveStairZone!, minX, maxX, minZ, maxZ, 2.3, 2.9, 0.4)
            : { x: resStairX, z: resStairZ };
      // Avoid overlapping mezzanine Front/Rear rooms when shifted onto same side
      const stairZ =
        !industrial &&
        !hospital &&
        largeScale &&
        slabCov !== 'Full Slab' &&
        effectiveStairZone === fitZoneToSlab(fCfg.officeZone, slabCov)
          ? Number((bCenterZ - bL * 0.15).toFixed(3))
          : stairPos.z;
      add('STR-STR', {
        name: largeScale ? `Industrial Steel/RCC Staircase F${f}` : `RCC Dog-Legged Staircase F${f}`,
        discipline: 'Structural',
        category: 'stair',
        floorLevel: f,
        constructionStage: stageRcc,
        position: [stairPos.x, baseY, stairZ],
        dimensions: industrial
          ? [Number(Math.min(2.15, Math.max(1.5, indSideW - 0.55)).toFixed(2)), floorH, 2.7]
          : hospital
            ? [2.1, floorH, 2.7]
            : largeScale
              ? [2.2, floorH, 2.8]
              : [resStairW, floorH, resStairD],
        rotationY: 0,
        shapeProfile: useCurves ? 'rounded' : 'box',
        material: handrailMat,
        color: '#9CA3AF',
        concreteGrade: spec.concreteGrade,
      });
    }

    // ==========================================================
    // BRANCH A: HOSPITAL / INDUSTRIAL / LARGE-SCALE FLOOR LAYOUT
    // ==========================================================
    if (largeScale) {
      const canPlaceOnFloor = slabCov !== 'No Intermediate Slab';

      const emitMedicalReceptionLobby = () => {
        const rcpW = Math.min(6.2, bW * 0.46);
        const rcpD = Number(Math.min(3.8, Math.max(2.9, bL * 0.21)).toFixed(2));
        const rcpZ = avoidGridLine(maxZ - rcpD * 0.55, gridZ, 0.72);
        const deskX = avoidGridLine(bCenterX, gridX, 0.85);
        rooms.push({
          id: 'RM-F0-RCP',
          name: 'Hospital Reception & OPD Waiting Lobby',
          floorLevel: 0,
          x: deskX,
          z: rcpZ,
          width: rcpW,
          depth: rcpD,
          floorFinish:
            interiorTier === 'Ultra'
              ? 'Italian Statuario Marble Lobby Flooring'
              : interiorTier === 'Premium'
                ? 'Polished Granite + Fluted Cladding'
                : 'Anti-Bacterial Vitrified Hospital Tile',
          fillHex: '#E0F2FE',
        });
        if (spec.includeInteriors) {
          add('INT-RCP', {
            name: 'Hospital Reception & Triage Registration Desk',
            discipline: 'Interior',
            category: 'reception_desk',
            floorLevel: 0,
            constructionStage: 7,
            position: [deskX, baseY, rcpZ - 0.15],
            dimensions: [Math.min(2.8, rcpW * 0.52), 1.08, 0.84],
            rotationY: 0,
            shapeProfile: useCurves ? 'rounded' : 'box',
            material:
              interiorTier === 'Ultra'
                ? 'Backlit Onyx Marble + Rosewood & Brass Reception Desk'
                : interiorTier === 'Premium'
                  ? 'Fluted Burma Teak + Quartz Stone Reception Counter'
                  : 'Antimicrobial Corian Reception Counter',
            color: interiorTier === 'Ultra' ? '#451A03' : interiorTier === 'Premium' ? '#78350F' : '#0F172A',
            roomLabel: 'Hospital Reception & OPD Waiting Lobby',
          });
          add('INT-CHR', {
            name: 'OPD Receptionist Task Chair',
            discipline: 'Interior',
            category: 'chair',
            floorLevel: 0,
            constructionStage: 7,
            position: [deskX, baseY, rcpZ - 0.92],
            dimensions: [0.6, 1.0, 0.6],
            rotationY: 0,
            material: 'Ergonomic High-Back Chair',
            color: '#1E293B',
            roomLabel: 'Hospital Reception & OPD Waiting Lobby',
          });
          const waitSofaX = avoidGridLine(bCenterX - Math.min(3.3, bW * 0.27), gridX, 0.85);
          add('INT-FRN', {
            name: 'OPD Patient Waiting Lounge Sofa',
            discipline: 'Interior',
            category: 'sofa',
            floorLevel: 0,
            constructionStage: 7,
            position: [waitSofaX, baseY, maxZ - 1.35],
            dimensions: [2.1, 0.84, 0.92],
            rotationY: Math.PI / 2,
            shapeProfile: useCurves ? 'rounded' : 'box',
            material: 'Easy-Clean Medical Vinyl 3-Seater Waiting Sofa',
            color: '#0284C7',
            roomLabel: 'Hospital Reception & OPD Waiting Lobby',
          });
          add('INT-CTB', {
            name: 'Waiting Lounge Table',
            discipline: 'Interior',
            category: 'coffee_table',
            floorLevel: 0,
            constructionStage: 7,
            position: [waitSofaX + 1.1, baseY, maxZ - 1.35],
            dimensions: [0.95, 0.44, 0.56],
            rotationY: Math.PI / 2,
            material: 'Tempered Glass + SS Frame',
            color: '#64748B',
            roomLabel: 'Hospital Reception & OPD Waiting Lobby',
          });
          add('INT-TV', {
            name: 'OPD Queue & Token LED Display',
            discipline: 'Interior',
            category: 'tv_showcase',
            floorLevel: 0,
            constructionStage: 7,
            position: [avoidGridLine(bCenterX + Math.min(3.1, bW * 0.26), gridX, 0.85), baseY, maxZ - 0.45],
            dimensions: [1.8, 1.9, 0.36],
            rotationY: Math.PI,
            material: '55" Digital Token Display + Wall Mount',
            color: '#1E293B',
            roomLabel: 'Hospital Reception & OPD Waiting Lobby',
          });
          add('INT-POP', {
            name: 'Hospital Lobby Acoustic POP Ceiling',
            discipline: 'Interior',
            category: 'ceiling_pop',
            floorLevel: 0,
            constructionStage: 7,
            position: [deskX, baseY + floorH - slabT - 0.14, rcpZ],
            dimensions: [Math.min(4.2, rcpW * 0.78), 0.08, Math.min(2.8, rcpD * 0.78)],
            rotationY: 0,
            material: 'Acoustic Cleanroom Gypsum Tray + Warm LED Cove',
            color: '#F8FAFC',
            roomLabel: 'Hospital Reception & OPD Waiting Lobby',
          });
        }
        if (spec.includeElectrical) {
          add('MEP-FAN', {
            name: 'OPD Lobby BLDC Ceiling Fan',
            discipline: 'Electrical',
            category: 'fan',
            floorLevel: 0,
            constructionStage: 7,
            position: [deskX, baseY + floorH - 0.75, rcpZ],
            dimensions: [1.2, 0.3, 1.2],
            rotationY: 0,
            material: 'BLDC Silent Ceiling Fan',
            color: '#475569',
            roomLabel: 'Hospital Reception & OPD Waiting Lobby',
          });
          add('MEP-SWT', {
            name: 'Hospital Reception Switchboard SB-RCP',
            discipline: 'Electrical',
            category: 'switch_socket',
            floorLevel: 0,
            constructionStage: 6,
            position: [deskX + 0.9, baseY + 1.15, maxZ - 0.16],
            dimensions: [0.24, 0.15, 0.05],
            rotationY: Math.PI,
            material: 'Antimicrobial Modular 8-Module Panel',
            color: '#F8FAFC',
            roomLabel: 'Hospital Reception & OPD Waiting Lobby',
          });
        }
      };

      if (hospital) {
        // ========================================================
        // BRANCH A1: HOSPITAL MEDICAL WING ARCHITECTURE (0 Clashes)
        // Left Wing [minX .. hospLeftWallX] | Central Medical Corridor | Right Wing [hospRightWallX .. maxX]
        // ========================================================
        const leftWingW = Number((hospLeftWallX - minX).toFixed(3));
        const rightWingW = Number((maxX - hospRightWallX).toFixed(3));
        const cxLeft = Number(((minX + hospLeftWallX) / 2).toFixed(3));
        const cxRight = Number(((hospRightWallX + maxX) / 2).toFixed(3));
        const lobD = f === 0 ? Number(Math.min(3.8, Math.max(2.9, bL * 0.21)).toFixed(2)) : 0;
        const wingMaxZ = Number((maxZ - lobD).toFixed(3));
        const wingL = wingMaxZ - minZ;
        const dRear = Number(Math.max(2.8, Math.min(3.6, wingL * 0.28)).toFixed(2));
        const zRear = Number((minZ + dRear).toFixed(3));
        const zMid = Number(((zRear + wingMaxZ) / 2).toFixed(3));

        // Central Medical Corridor Zone (GF, 1F, 2F)
        if (f === 0 || (fCfg.hasCorridor ?? true)) {
          rooms.push({
            id: `RM-F${f}-CORR`,
            name: f === 0 ? 'Central Medical Corridor F0' : f === 1 ? '1F Central Medical Corridor' : f === 2 ? '2F Central Medical Corridor' : `Central Medical Corridor F${f}`,
            floorLevel: f,
            x: bCenterX,
            z: Number(((minZ + (f === 0 ? wingMaxZ : maxZ)) / 2).toFixed(3)),
            width: hospCorrW,
            depth: Number(((f === 0 ? wingMaxZ : maxZ) - minZ - 0.2).toFixed(2)),
            floorFinish: 'Seamless Antistatic Medical Epoxy Flooring',
            fillHex: '#E2E8F0',
          });
          if (f >= 1 && spec.includeElectrical) {
            add('MEP-TUB', {
              name: `${f === 1 ? '1F' : f === 2 ? '2F' : `F${f}`} Medical Corridor LED Tube Light`,
              discipline: 'Electrical',
              category: 'tube_light',
              floorLevel: f,
              constructionStage: 6,
              position: [bCenterX, baseY + floorH - 0.48, bCenterZ],
              dimensions: [1.35, 0.06, 0.08],
              rotationY: Math.PI / 2,
              material: '20W Cleanroom Sealed LED Batten',
              color: '#FFFBEB',
              roomLabel: `${f === 1 ? '1F' : f === 2 ? '2F' : `F${f}`} Central Medical Corridor`,
            });
          }
        }

        // Corridor Side Partition Walls (Full height along Left Wing & Right Wing, with Stair clearance on Rear-Right)
        addWallSegment(
          `Hospital Left Corridor Wall F${f}`,
          intMat,
          f,
          [hospLeftWallX, baseY, Number(((minZ + wingMaxZ) / 2).toFixed(3))],
          [intWallT, wallH, wingL],
          intPaint,
          true
        );
        addWallSegment(
          `Hospital Right Corridor Wall F${f}`,
          intMat,
          f,
          [hospRightWallX, baseY, Number(((zRear + wingMaxZ) / 2).toFixed(3))],
          [intWallT, wallH, Number((wingMaxZ - zRear).toFixed(3))],
          intPaint,
          true
        );
        const zXrayEnd = Number((zRear + (wingMaxZ - zRear) * 0.3).toFixed(3));
        const zDocEnd = Number((zXrayEnd + (wingMaxZ - zRear) * 0.27).toFixed(3));
        const zCanCorrEnd = Number((zDocEnd + Math.min(1.5, Math.max(1.2, (wingMaxZ - zRear) * 0.14))).toFixed(3));

        // Cross walls separating Rear/Mid/Front wings (+ Canteen Corridor & Lobby on GF)
        if (f === 0) {
          for (const [cz, tag] of [
            [zRear, 'Rear'],
            [zXrayEnd, 'X-Ray'],
            [zDocEnd, 'Doctor-Corridor'],
            [zCanCorrEnd, 'Canteen-Entry'],
            [wingMaxZ, 'Lobby'],
          ] as const) {
            addWallSegment(
              `Hospital Left Wing ${tag} Divider F0`,
              intMat,
              0,
              [cxLeft, baseY, cz],
              [leftWingW, wallH, intWallT],
              intPaint,
              true
            );
          }
          for (const [cz, tag] of [
            [zRear, 'Rear'],
            [zMid, 'Mid'],
            [wingMaxZ, 'Lobby'],
          ] as const) {
            addWallSegment(
              `Hospital Right Wing ${tag} Divider F0`,
              intMat,
              0,
              [cxRight, baseY, cz],
              [rightWingW, wallH, intWallT],
              intPaint,
              true
            );
          }
        } else {
          for (const [cz, tag] of [
            [zRear, 'Rear'],
            [zMid, 'Mid'],
          ] as const) {
            addWallSegment(
              `Hospital Left Wing ${tag} Divider F${f}`,
              intMat,
              f,
              [cxLeft, baseY, cz],
              [leftWingW, wallH, intWallT],
              intPaint,
              true
            );
            addWallSegment(
              `Hospital Right Wing ${tag} Divider F${f}`,
              intMat,
              f,
              [cxRight, baseY, cz],
              [rightWingW, wallH, intWallT],
              intPaint,
              true
            );
          }
        }

        const addCorridorDoor = (roomName: string, wallX: number, z1: number, z2: number, wide = false) => {
          const rawZ = (z1 + z2) / 2;
          const clampedZ = Math.max(z1 + 0.72, Math.min(z2 - 0.72, avoidGridLine(rawZ, gridZ, 0.92)));
          add('ARC-DOR', {
            name: roomName,
            discipline: 'Architectural',
            category: 'door',
            floorLevel: f,
            constructionStage: 5,
            position: [wallX, baseY, Number(clampedZ.toFixed(3))],
            dimensions: [0.22, 2.15, wide ? 1.32 : 1.02],
            rotationY: 0,
            material: wide ? 'Double Clinical Flush Door w/ Vision Panel' : 'Hospital Flush Door w/ Vision Slit',
            color: '#0284C7',
          });
        };

        const addDoctorRoom = (cx: number, w: number, z1: number, z2: number, wallX: number, outerX: number, inSign: number, tag: string) => {
          const rD = Number((z2 - z1).toFixed(2));
          const rZ = Number(((z1 + z2) / 2).toFixed(3));
          rooms.push({
            id: `RM-F${f}-DOC-${rooms.length + 1}`,
            name: `Doctor Consultation Room (${tag})`,
            floorLevel: f,
            x: cx,
            z: rZ,
            width: w,
            depth: rD,
            floorFinish: 'Antimicrobial Vitrified Clinical Tile',
            fillHex: '#FEF9C3',
          });
          addCorridorDoor(`Doctor Cabin Door ${tag}`, wallX, z1, z2, false);
          if (spec.includeInteriors) {
            const deskX = Number((wallX - inSign * Math.min(1.45, w * 0.34)).toFixed(3));
            const deskZ = Number((rZ + Math.min(0.65, rD * 0.14)).toFixed(3));
            add('INT-DSK', {
              name: `Doctor Consultation Desk & EHR Terminal (${tag})`,
              discipline: 'Interior',
              category: 'study_desk',
              floorLevel: f,
              constructionStage: 7,
              position: [deskX, baseY, deskZ],
              dimensions: [Math.min(1.45, w * 0.35), 0.76, 0.68],
              rotationY: 0,
              material: 'Compact HPL Medical Desk + Dual Diagnostic Display',
              color: '#78350F',
              roomLabel: `Doctor Room ${tag}`,
            });
            add('INT-CHR', {
              name: `Doctor Executive Chair (${tag})`,
              discipline: 'Interior',
              category: 'chair',
              floorLevel: f,
              constructionStage: 7,
              position: [deskX, baseY, Number((deskZ - 0.68).toFixed(3))],
              dimensions: [0.6, 1.0, 0.6],
              rotationY: 0,
              material: 'Antimicrobial Leatherette Doctor Chair',
              color: '#0F172A',
              roomLabel: `Doctor Room ${tag}`,
            });
            add('INT-CHR', {
              name: `Patient Consultation Chair (${tag})`,
              discipline: 'Interior',
              category: 'chair',
              floorLevel: f,
              constructionStage: 7,
              position: [deskX, baseY, Number((deskZ + 0.74).toFixed(3))],
              dimensions: [0.56, 0.88, 0.56],
              rotationY: Math.PI,
              material: 'Patient Cushion Chair',
              color: '#0284C7',
              roomLabel: `Doctor Room ${tag}`,
            });
            // Patient Examination Couch along outer wall
            const examX = Number((outerX + inSign * 0.68).toFixed(3));
            add('INT-BED', {
              name: `Patient Examination Bed (${tag})`,
              discipline: 'Interior',
              category: 'bed',
              floorLevel: f,
              constructionStage: 7,
              position: [examX, baseY, Number((z1 + 1.15).toFixed(3))],
              dimensions: [0.82, 0.78, Math.min(1.85, Math.max(1.5, rD * 0.46))],
              rotationY: 0,
              material: 'SS Examination Couch + Headrest Cushion',
              color: '#0F766E',
              roomLabel: `Doctor Room ${tag}`,
            });
            add('INT-SHF', {
              name: `Doctor OPD Medicine & Instrument Wall Shelf (${tag})`,
              discipline: 'Interior',
              category: 'wall_shelf',
              floorLevel: f,
              constructionStage: 7,
              position: [Number((wallX - inSign * 0.16).toFixed(3)), baseY + 1.45, Number((z2 - 0.85).toFixed(3))],
              dimensions: [1.05, 0.76, 0.26],
              rotationY: inSign > 0 ? -Math.PI / 2 : Math.PI / 2,
              material: 'SS 304 Medical Grade Medicine Wall Shelf',
              color: '#E2E8F0',
              roomLabel: `Doctor Room ${tag}`,
            });
          }
          if (spec.includePlumbing) {
            add('MEP-SNK', {
              name: `Doctor Room Clinical Scrub Sink (${tag})`,
              discipline: 'Plumbing',
              category: 'sink',
              floorLevel: f,
              constructionStage: 6,
              position: [Number((outerX + inSign * 0.42).toFixed(3)), baseY, Number((z2 - 0.55).toFixed(3))],
              dimensions: [0.62, 0.86, 0.44],
              rotationY: inSign > 0 ? Math.PI / 2 : -Math.PI / 2,
              material: 'SS Clinical Handwash Basin',
              color: '#F8FAFC',
              roomLabel: `Doctor Room ${tag}`,
            });
            add('MEP-TAP', {
              name: `Doctor Room Elbow-Action Clinical Tap (${tag})`,
              discipline: 'Plumbing',
              category: 'tap',
              floorLevel: f,
              constructionStage: 6,
              position: [Number((outerX + inSign * 0.42).toFixed(3)), baseY + 0.88, Number((z2 - 0.55).toFixed(3))],
              dimensions: [0.16, 0.24, 0.18],
              rotationY: 0,
              material: 'CP Brass Surgical Elbow-Operated Faucet',
              color: '#E2E8F0',
              roomLabel: `Doctor Room ${tag}`,
            });
          }
        };

        const addXRayScanRoom = (cx: number, w: number, z1: number, z2: number, wallX: number, outerX: number, inSign: number, tag: string) => {
          const rD = Number((z2 - z1).toFixed(2));
          const rZ = Number(((z1 + z2) / 2).toFixed(3));
          rooms.push({
            id: `RM-F${f}-XRY-${rooms.length + 1}`,
            name: `X-Ray & CT Scan Diagnostics (${tag})`,
            floorLevel: f,
            x: cx,
            z: rZ,
            width: w,
            depth: rD,
            floorFinish: 'Lead-Lined Radiographic Anti-Static Vinyl',
            fillHex: '#E0F2FE',
          });
          addCorridorDoor(`Lead-Lined X-Ray Room Door ${tag}`, wallX, z1, z2, true);
          if (spec.includeInteriors) {
            const scanW = Number(Math.min(2.15, w * 0.44).toFixed(2));
            const scanD = Number(Math.min(2.45, Math.max(1.85, rD * 0.55)).toFixed(2));
            add('MED-XRY', {
              name: `CT / Digital X-Ray Gantry & Scan Bed (${tag})`,
              discipline: 'Interior',
              category: 'xray_scanner',
              floorLevel: f,
              constructionStage: 7,
              position: [Number((cx - inSign * w * 0.1).toFixed(3)), baseY, rZ],
              dimensions: [scanW, 2.05, scanD],
              rotationY: 0,
              material: '64-Slice CT / Digital X-Ray Gantry + Carbon Table',
              color: '#F8FAFC',
              roomLabel: `X-Ray & Scan ${tag}`,
            });
            const ctrlX = Number((outerX + inSign * Math.min(0.75, w * 0.18)).toFixed(3));
            const ctrlZ = Number((z2 - 0.52).toFixed(3));
            add('INT-DSK', {
              name: `Radiology Console Desk & Lead Glass View (${tag})`,
              discipline: 'Interior',
              category: 'study_desk',
              floorLevel: f,
              constructionStage: 7,
              position: [ctrlX, baseY, ctrlZ],
              dimensions: [1.15, 0.78, 0.54],
              rotationY: Math.PI,
              material: 'Shielded Lead-Glass PACS Workstation',
              color: '#334155',
              roomLabel: `X-Ray & Scan ${tag}`,
            });
            add('INT-CHR', {
              name: `Radiographer Operator Chair (${tag})`,
              discipline: 'Interior',
              category: 'chair',
              floorLevel: f,
              constructionStage: 7,
              position: [ctrlX, baseY, Number((ctrlZ - 0.62).toFixed(3))],
              dimensions: [0.54, 0.92, 0.54],
              rotationY: 0,
              material: 'Operator Task Chair',
              color: '#0F172A',
              roomLabel: `X-Ray & Scan ${tag}`,
            });
          }
        };

        const addPatientWard = (cx: number, w: number, z1: number, z2: number, wallX: number, outerX: number, inSign: number, wardTitle: string) => {
          const rD = Number((z2 - z1).toFixed(2));
          const rZ = Number(((z1 + z2) / 2).toFixed(3));
          rooms.push({
            id: `RM-F${f}-WRD-${rooms.length + 1}`,
            name: wardTitle,
            floorLevel: f,
            x: cx,
            z: rZ,
            width: w,
            depth: rD,
            floorFinish: 'Seamless Medical Vinyl / Antibacterial Vitrified Tile',
            fillHex: '#DBEAFE',
          });
          addCorridorDoor(`${wardTitle} Double Door`, wallX, z1, z2, true);
          if (spec.includeInteriors) {
            const bedCount = rD >= 5.2 ? 3 : 2;
            const bedLen = Number(Math.min(1.92, w * 0.44).toFixed(2));
            const bedW = 0.94;
            const bedX = Number((outerX + inSign * (bedLen / 2 + 0.16)).toFixed(3));
            for (let b = 0; b < bedCount; b++) {
              const bz = Number((z1 + 0.85 + ((rD - 1.7) * b) / Math.max(1, bedCount - 1)).toFixed(3));
              add('INT-BED', {
                name: `${wardTitle} Patient Bed #${b + 1}`,
                discipline: 'Interior',
                category: 'bed',
                floorLevel: f,
                constructionStage: 7,
                position: [bedX, baseY, bz],
                dimensions: [bedW, 0.9, bedLen],
                rotationY: inSign < 0 ? -Math.PI / 2 : Math.PI / 2,
                material: 'Fowler Hospital Bed + Side Rails + IV Pole',
                color: '#0284C7',
                roomLabel: wardTitle,
              });
              if (rD / bedCount >= 1.85) {
                add('INT-CTB', {
                  name: `${wardTitle} Bedside Locker #${b + 1}`,
                  discipline: 'Interior',
                  category: 'coffee_table',
                  floorLevel: f,
                  constructionStage: 7,
                  position: [Number((bedX - inSign * (bedLen * 0.25)).toFixed(3)), baseY, Number((bz + 0.72).toFixed(3))],
                  dimensions: [0.46, 0.72, 0.44],
                  rotationY: 0,
                  material: 'ABS Medical Overbed Locker Table',
                  color: '#CBD5E1',
                  roomLabel: wardTitle,
                });
              }
            }
            // Ward Nurse Station Desk inside near corridor wall clear of door
            const nsX = Number((wallX - inSign * Math.min(1.05, w * 0.22)).toFixed(3));
            const nsZ = Number((z1 + 0.72).toFixed(3));
            add('INT-DSK', {
              name: `${wardTitle} Nursing Station Counter`,
              discipline: 'Interior',
              category: 'study_desk',
              floorLevel: f,
              constructionStage: 7,
              position: [nsX, baseY, nsZ],
              dimensions: [1.1, 0.78, 0.56],
              rotationY: 0,
              material: 'Ward Nurse Call Console & Chart Desk',
              color: '#1E293B',
              roomLabel: wardTitle,
            });
            add('INT-CHR', {
              name: `${wardTitle} Duty Nurse Chair`,
              discipline: 'Interior',
              category: 'chair',
              floorLevel: f,
              constructionStage: 7,
              position: [nsX, baseY, Number((nsZ + 0.64).toFixed(3))],
              dimensions: [0.54, 0.9, 0.54],
              rotationY: Math.PI,
              material: 'Ergonomic Nursing Chair',
              color: '#0F766E',
              roomLabel: wardTitle,
            });
            add('INT-SHF', {
              name: `${wardTitle} Clinical Supply & Chart Wall Shelf`,
              discipline: 'Interior',
              category: 'wall_shelf',
              floorLevel: f,
              constructionStage: 7,
              position: [Number((wallX - inSign * 0.16).toFixed(3)), baseY + 1.44, Number((z2 - 0.92).toFixed(3))],
              dimensions: [1.2, 0.78, 0.26],
              rotationY: inSign > 0 ? -Math.PI / 2 : Math.PI / 2,
              material: 'SS 304 Hospital Ward Medical Wall Shelf',
              color: '#E2E8F0',
              roomLabel: wardTitle,
            });
          }
        };

        const addIcuBay = (cx: number, w: number, z1: number, z2: number, wallX: number, outerX: number, inSign: number, tag: string) => {
          const rD = Number((z2 - z1).toFixed(2));
          const rZ = Number(((z1 + z2) / 2).toFixed(3));
          rooms.push({
            id: `RM-F${f}-ICU-${rooms.length + 1}`,
            name: `Intensive Care Unit (ICU ${tag})`,
            floorLevel: f,
            x: cx,
            z: rZ,
            width: w,
            depth: rD,
            floorFinish: 'Seamless Antistatic Cleanroom Epoxy Flooring',
            fillHex: '#DCFCE7',
          });
          addCorridorDoor(`ICU Glass Isolation Door ${tag}`, wallX, z1, z2, true);
          if (spec.includeInteriors) {
            const icuCount = rD >= 4.7 ? 2 : 1;
            const bedLen = Number(Math.min(1.98, w * 0.45).toFixed(2));
            const bedX = Number((outerX + inSign * (bedLen / 2 + 0.18)).toFixed(3));
            for (let k = 0; k < icuCount; k++) {
              const bz = icuCount === 1
                ? rZ
                : Number((z1 + 1.05 + ((rD - 2.1) * k)).toFixed(3));
              add('INT-BED', {
                name: `Motorized 5-Function ICU Bed #${k + 1} (${tag})`,
                discipline: 'Interior',
                category: 'bed',
                floorLevel: f,
                constructionStage: 7,
                position: [bedX, baseY, bz],
                dimensions: [1.02, 0.96, bedLen],
                rotationY: inSign < 0 ? -Math.PI / 2 : Math.PI / 2,
                material: 'Electric 5-Function ICU Bed + Anti-Decubitus Mattress',
                color: '#0F766E',
                roomLabel: `ICU ${tag}`,
              });
              add('MED-ICU', {
                name: `ICU Multiparameter Vital Monitor & Ventilator #${k + 1} (${tag})`,
                discipline: 'Interior',
                category: 'icu_equipment',
                floorLevel: f,
                constructionStage: 7,
                position: [bedX, baseY, Number((bz + 0.82).toFixed(3))],
                dimensions: [0.68, 1.65, 0.54],
                rotationY: inSign < 0 ? -Math.PI / 2 : Math.PI / 2,
                material: 'ICU Ventilator + Multiparameter ECG Monitor + Infusion Tower',
                color: '#0F172A',
                roomLabel: `ICU ${tag}`,
              });
            }
            add('INT-POP', {
              name: `ICU Laminar HEPA Filter Ceiling (${tag})`,
              discipline: 'Interior',
              category: 'ceiling_pop',
              floorLevel: f,
              constructionStage: 7,
              position: [cx, baseY + floorH - slabT - 0.14, rZ],
              dimensions: [Math.min(3.2, w - 0.8), 0.08, Math.min(2.8, rD - 0.8)],
              rotationY: 0,
              material: 'OT/ICU HEPA Modular Plenum Ceiling + Cleanroom LED',
              color: '#F8FAFC',
              roomLabel: `ICU ${tag}`,
            });
            add('INT-SHF', {
              name: `ICU Sterile Consumables & IV Wall Shelf (${tag})`,
              discipline: 'Interior',
              category: 'wall_shelf',
              floorLevel: f,
              constructionStage: 7,
              position: [Number((wallX - inSign * 0.16).toFixed(3)), baseY + 1.48, Number((z2 - 0.82).toFixed(3))],
              dimensions: [1.1, 0.76, 0.26],
              rotationY: inSign > 0 ? -Math.PI / 2 : Math.PI / 2,
              material: 'SS 304 Sterile ICU Consumables Wall Shelf',
              color: '#E2E8F0',
              roomLabel: `ICU ${tag}`,
            });
          }
          if (spec.includePlumbing) {
            add('MEP-SNK', {
              name: `ICU Sterile Scrub Basin (${tag})`,
              discipline: 'Plumbing',
              category: 'sink',
              floorLevel: f,
              constructionStage: 6,
              position: [Number((wallX - inSign * 0.45).toFixed(3)), baseY, Number((z1 + 0.52).toFixed(3))],
              dimensions: [0.65, 0.86, 0.44],
              rotationY: 0,
              material: 'SS Sterile Scrub Station w/ Knee Sensor',
              color: '#F8FAFC',
              roomLabel: `ICU ${tag}`,
            });
            add('MEP-TAP', {
              name: `ICU Sensor Tap (${tag})`,
              discipline: 'Plumbing',
              category: 'tap',
              floorLevel: f,
              constructionStage: 6,
              position: [Number((wallX - inSign * 0.45).toFixed(3)), baseY + 0.88, Number((z1 + 0.52).toFixed(3))],
              dimensions: [0.16, 0.24, 0.18],
              rotationY: 0,
              material: 'Infrared Sensor Surgical Faucet',
              color: '#E2E8F0',
              roomLabel: `ICU ${tag}`,
            });
          }
        };

        if (f === 0) {
          emitMedicalReceptionLobby();
          // Ground Floor Left Wing: Rear Washrooms + X-Ray/CT Scan + Doctor OPD-1 + Canteen Access Corridor + Hospital Canteen
          addBathroomCluster(
            `Patient Men's Toilet F${f}`,
            f,
            baseY,
            wallH,
            cxLeft,
            Number(((minZ + zRear) / 2).toFixed(3)),
            leftWingW,
            dRear,
            intMat,
            'mens',
            { skipSideWall: true, skipCrossWall: true }
          );
          addXRayScanRoom(cxLeft, leftWingW, zRear, zXrayEnd, hospLeftWallX, minX, 1, 'GF');
          addDoctorRoom(cxLeft, leftWingW, zXrayEnd, zDocEnd, hospLeftWallX, minX, 1, 'OPD-1');

          // Hospital Canteen Access Corridor (branching cleanly from Central Medical Corridor to Hospital Canteen)
          const canCorrD = Number((zCanCorrEnd - zDocEnd).toFixed(2));
          const canCorrZ = Number(((zDocEnd + zCanCorrEnd) / 2).toFixed(3));
          rooms.push({
            id: 'RM-F0-CANCORR',
            name: 'Hospital Canteen Access Corridor F0',
            floorLevel: 0,
            x: cxLeft,
            z: canCorrZ,
            width: leftWingW,
            depth: canCorrD,
            floorFinish: 'Anti-skid Hospital Terrazzo Corridor Flooring',
            fillHex: '#E2E8F0',
          });
          add('ARC-DOR', {
            name: 'Hospital Canteen Corridor Archway F0',
            discipline: 'Architectural',
            category: 'door',
            floorLevel: 0,
            constructionStage: 5,
            position: [hospLeftWallX, baseY, canCorrZ],
            dimensions: [0.22, 2.2, Number(Math.min(1.32, Math.max(0.92, canCorrD - 0.16)).toFixed(2))],
            rotationY: 0,
            material: 'SS Wide Corridor Safety Frame Arch',
            color: '#0284C7',
          });

          // Hospital Canteen & Dietary Cafeteria F0
          const canD = Number((wingMaxZ - zCanCorrEnd).toFixed(2));
          const canZ = Number(((zCanCorrEnd + wingMaxZ) / 2).toFixed(3));
          rooms.push({
            id: 'RM-F0-CANTEEN',
            name: 'Hospital Canteen & Dietary Cafeteria',
            floorLevel: 0,
            x: cxLeft,
            z: canZ,
            width: leftWingW,
            depth: canD,
            floorFinish: 'Anti-skid Matte Ceramic Hygiene Flooring',
            fillHex: '#DCFCE7',
          });
          add('ARC-DOR', {
            name: 'Hospital Canteen Double Door F0',
            discipline: 'Architectural',
            category: 'door',
            floorLevel: 0,
            constructionStage: 5,
            position: [cxLeft, baseY, zCanCorrEnd],
            dimensions: [1.22, 2.15, 0.22],
            rotationY: 0,
            material: 'Double Toughened Glass Hygiene Canteen Door',
            color: '#0F766E',
          });
          add('EXT-SGN', {
            name: 'Hospital Dietary Canteen Nameplate',
            discipline: 'Exterior',
            category: 'name_board',
            floorLevel: 0,
            constructionStage: 8,
            position: [cxLeft, Number((plinthH + 2.28).toFixed(3)), Number((zCanCorrEnd + 0.14).toFixed(3))],
            dimensions: [1.35, 0.36, 0.08],
            rotationY: 0,
            material: 'ACP Backlit Directional Fascia Signboard',
            color: '#0F766E',
            notes: 'HOSPITAL DIETARY CANTEEN | NUTRITIONAL CAFE',
          });
          if (spec.includeInteriors) {
            const pntZ = Number(Math.min(wingMaxZ - 0.42, canZ).toFixed(3));
            add('INT-PNT', {
              name: 'Hospital Canteen Serving & Dietary Counter',
              discipline: 'Interior',
              category: 'pantry_counter',
              floorLevel: 0,
              constructionStage: 7,
              position: [Number((minX + 0.46).toFixed(3)), baseY, pntZ],
              dimensions: [0.62, 0.9, Number(Math.min(1.65, Math.max(1.05, canD * 0.56)).toFixed(2))],
              rotationY: Math.PI / 2,
              material: 'SS 304 Dietary Service Counter + Bain Marie',
              color: '#334155',
              roomLabel: 'Hospital Canteen',
            });
            add('INT-FRN', {
              name: 'Hospital Canteen Patient/Visitor Dining Table',
              discipline: 'Interior',
              category: 'dining',
              floorLevel: 0,
              constructionStage: 7,
              position: [Number((cxLeft + leftWingW * 0.16).toFixed(3)), baseY, canZ],
              dimensions: [Number(Math.min(1.35, leftWingW * 0.34).toFixed(2)), 0.76, Number(Math.min(0.85, Math.max(0.65, canD * 0.34)).toFixed(2))],
              rotationY: 0,
              material: 'SS Tube + Antimicrobial Laminate Dining Top',
              color: '#0F766E',
              roomLabel: 'Hospital Canteen',
            });
            add('INT-CHR', {
              name: 'Hospital Canteen Dining Chair #1',
              discipline: 'Interior',
              category: 'chair',
              floorLevel: 0,
              constructionStage: 7,
              position: [Number((hospLeftWallX - 0.48).toFixed(3)), baseY, canZ],
              dimensions: [0.5, 0.86, 0.5],
              rotationY: -Math.PI / 2,
              material: 'SS Canteen Moulded Chair',
              color: '#0284C7',
              roomLabel: 'Hospital Canteen',
            });
            add('INT-FRG', {
              name: 'Hospital Canteen Chiller Refrigerator',
              discipline: 'Interior',
              category: 'fridge',
              floorLevel: 0,
              constructionStage: 7,
              position: [Number((minX + 0.48).toFixed(3)), baseY, Number((wingMaxZ - 0.44).toFixed(3))],
              dimensions: [0.64, 1.85, 0.62],
              rotationY: Math.PI,
              material: 'Glass-Front Clinical Nutrition Visi-Cooler',
              color: '#CBD5E1',
              roomLabel: 'Hospital Canteen',
            });
            if (spec.includePlumbing) {
              add('MEP-TAP', {
                name: 'Hospital Canteen Hot/Cold RO Drinking Tap',
                discipline: 'Plumbing',
                category: 'tap',
                floorLevel: 0,
                constructionStage: 6,
                position: [Number((minX + 0.46).toFixed(3)), baseY + 0.92, pntZ],
                dimensions: [0.16, 0.24, 0.18],
                rotationY: Math.PI / 2,
                material: 'SS 304 Food-Grade Canteen Faucet',
                color: '#E2E8F0',
                roomLabel: 'Hospital Canteen',
              });
            }
          }

          // Ground Floor Right Wing: Front General/Emergency Ward + Mid ICU + Rear-Right Stair & Women's Toilet
          addPatientWard(cxRight, rightWingW, zMid, wingMaxZ, hospRightWallX, maxX, -1, 'General & Emergency Ward GF');
          addIcuBay(cxRight, rightWingW, zRear, zMid, hospRightWallX, maxX, -1, 'GF');
          if (rightWingW >= 5.1) {
            const wtW = Number((rightWingW - 2.65).toFixed(2));
            addBathroomCluster(
              `Patient Women's Toilet F${f}`,
              f,
              baseY,
              wallH,
              Number((hospRightWallX + wtW / 2).toFixed(3)),
              Number(((minZ + zRear) / 2).toFixed(3)),
              wtW,
              dRear,
              intMat,
              'womens',
              { skipSideWall: false, skipCrossWall: true }
            );
          }
        } else {
          // Upper Floors (1F, 2F+): Dedicated General Wards, Doctor Cabins, Surgical ICU / Scan & Washrooms
          addBathroomCluster(
            f % 2 === 1 ? `Ward Women's Toilet F${f}` : `Ward Men's Toilet F${f}`,
            f,
            baseY,
            wallH,
            cxLeft,
            Number(((minZ + zRear) / 2).toFixed(3)),
            leftWingW,
            dRear,
            intMat,
            f % 2 === 1 ? 'womens' : 'mens',
            { skipSideWall: true, skipCrossWall: true }
          );
          addDoctorRoom(cxLeft, leftWingW, zRear, zMid, hospLeftWallX, minX, 1, `F${f}`);
          addPatientWard(cxLeft, leftWingW, zMid, wingMaxZ, hospLeftWallX, minX, 1, `Male / Surgical General Ward F${f}`);

          if (f === 1) {
            addIcuBay(cxRight, rightWingW, zRear, zMid, hospRightWallX, maxX, -1, `Critical Care F${f}`);
          } else {
            addXRayScanRoom(cxRight, rightWingW, zRear, zMid, hospRightWallX, maxX, -1, `Diagnostic F${f}`);
          }
          addPatientWard(cxRight, rightWingW, zMid, wingMaxZ, hospRightWallX, maxX, -1, `Female & Recovery Ward F${f}`);
        }
      } else if (industrial) {
        // ========================================================
        // BRANCH A2: INDUSTRIAL FACILITY — SIDE-WISE ROOMS BOTH SIDES, CENTRE ONLY MACHINES
        // Left Side Wing [minX .. indLeftInnerX] | Central Machine Bay | Right Side Wing [indRightInnerX .. maxX]
        // ========================================================
        const cxLeft = Number(((minX + indLeftInnerX) / 2).toFixed(3));
        const cxRight = Number(((indRightInnerX + maxX) / 2).toFixed(3));
        const centerBayW = Number((indRightInnerX - indLeftInnerX).toFixed(3));
        const dRear = Number(Math.max(3.0, Math.min(3.8, bL * 0.24)).toFixed(2));
        const zRear = Number((minZ + dRear).toFixed(3));
        const zMid = Number(((zRear + maxZ) / 2).toFixed(3));

        // Central High-Bay RoomZone (strictly machines, zero offices/partitions inside)
        const indHasUpperCorr = f >= 1 && canPlaceOnFloor && (fCfg.hasCorridor ?? true);
        const indCorrW = indHasUpperCorr ? Number(Math.min(1.5, Math.max(1.15, centerBayW * 0.16)).toFixed(2)) : 0;
        if (slabCov !== 'No Intermediate Slab' && (f === 0 || slabCov === 'Full Slab')) {
          rooms.push({
            id: `RM-F${f}-PROD`,
            name: f === 0 ? 'Central High-Bay Machine Floor (Centre Only)' : `Upper Mezzanine Operations F${f}`,
            floorLevel: f,
            x: indHasUpperCorr ? Number((bCenterX - indCorrW / 2).toFixed(3)) : bCenterX,
            z: bCenterZ,
            width: Number(Math.max(2.2, centerBayW - indCorrW).toFixed(2)),
            depth: Number((bL * 0.96).toFixed(2)),
            floorFinish: 'Epoxy Heavy-Duty Industrial Screed',
            fillHex: '#F1F5F9',
          });
        }

        // 1F & 2F Side-Wing Inspection Corridor linking Staircase & Upper Wing Cabins
        if (indHasUpperCorr) {
          const indCorrX = Number((indRightInnerX - indCorrW / 2).toFixed(3));
          const indCorrD = Number((bL * 0.92).toFixed(2));
          if (slabCov === 'Side Mezzanines' || slabCov === 'Mezzanine Left' || slabCov === 'Mezzanine Rear') {
            add('STR-SLB', {
              name: `${f === 1 ? '1F' : f === 2 ? '2F' : `F${f}`} Mezzanine Gallery Walkway Slab`,
              discipline: 'Structural',
              category: 'slab',
              floorLevel: f,
              constructionStage: stageRcc,
              position: [indCorrX, baseY - slabT, bCenterZ],
              dimensions: [Number((indCorrW + 0.14).toFixed(3)), slabT, Number((indCorrD + 0.14).toFixed(3))],
              rotationY: 0,
              material: `RCC ${spec.concreteGrade} Cantilevered Gallery Walkway`,
              color: '#CBD5E1',
              concreteGrade: spec.concreteGrade,
              rebarSpec: slabRebar,
            });
            add('ARC-BAL', {
              name: `${f === 1 ? '1F' : f === 2 ? '2F' : `F${f}`} Gallery Safety Guardrail`,
              discipline: 'Architectural',
              category: 'balcony',
              floorLevel: f,
              constructionStage: 5,
              position: [Number((indCorrX - indCorrW / 2 + 0.04).toFixed(3)), baseY, bCenterZ],
              dimensions: [0.06, 1.02, indCorrD],
              rotationY: 0,
              material: 'Galvanized MS Tubular Safety Railing',
              color: '#F59E0B',
            });
            if (slabCov === 'Side Mezzanines') {
              const bridgeStartX = indLeftInnerX;
              const bridgeEndX = indCorrX - indCorrW / 2;
              const bridgeSpanW = Number(Math.max(1.2, bridgeEndX - bridgeStartX + 0.16).toFixed(3));
              const bridgeCenterX = Number(((bridgeStartX + bridgeEndX) / 2).toFixed(3));
              const bridgeZ = Number((zRear + 0.85).toFixed(3));
              add('STR-SLB', {
                name: `Rear Mezzanine Crossover Bridge Slab F${f}`,
                discipline: 'Structural',
                category: 'slab',
                floorLevel: f,
                constructionStage: stageRcc,
                position: [bridgeCenterX, baseY - slabT, bridgeZ],
                dimensions: [bridgeSpanW, slabT, 1.5],
                rotationY: 0,
                material: `RCC ${spec.concreteGrade} Crossover Link Bridge`,
                color: '#CBD5E1',
                concreteGrade: spec.concreteGrade,
                rebarSpec: slabRebar,
              });
              add('ARC-BAL', {
                name: `Crossover Bridge Guardrail F${f}`,
                discipline: 'Architectural',
                category: 'balcony',
                floorLevel: f,
                constructionStage: 5,
                position: [bridgeCenterX, baseY, Number((bridgeZ + 0.72).toFixed(3))],
                dimensions: [Number(Math.max(1.0, bridgeSpanW - 0.16).toFixed(3)), 1.02, 0.06],
                rotationY: 0,
                material: 'Galvanized MS Tubular Safety Railing',
                color: '#F59E0B',
              });
            }
          }
          rooms.push({
            id: `RM-F${f}-CORR`,
            name: f === 1 ? '1F Mezzanine Gallery Corridor' : f === 2 ? '2F Mezzanine Gallery Corridor' : `Mezzanine Gallery Corridor F${f}`,
            floorLevel: f,
            x: indCorrX,
            z: bCenterZ,
            width: indCorrW,
            depth: indCorrD,
            floorFinish: 'Anti-skid Industrial Corridor Flooring + Safety Guardrail',
            fillHex: '#E2E8F0',
          });
          if (spec.includeElectrical) {
            add('MEP-TUB', {
              name: `${f === 1 ? '1F' : f === 2 ? '2F' : `F${f}`} Gallery Corridor LED Tube Light`,
              discipline: 'Electrical',
              category: 'tube_light',
              floorLevel: f,
              constructionStage: 6,
              position: [indCorrX, baseY + floorH - 0.52, bCenterZ],
              dimensions: [1.35, 0.06, 0.08],
              rotationY: Math.PI / 2,
              material: '20W Industrial Weatherproof LED Batten',
              color: '#FFFBEB',
              roomLabel: `${f === 1 ? '1F' : f === 2 ? '2F' : `F${f}`} Mezzanine Gallery Corridor`,
            });
          }
        }

        const addSideBayDoor = (doorName: string, wallX: number, z1: number, z2: number, glass = false) => {
          const rawZ = (z1 + z2) / 2;
          const clampedZ = Math.max(z1 + 0.72, Math.min(z2 - 0.72, avoidGridLine(rawZ, gridZ, 0.92)));
          add('ARC-DOR', {
            name: doorName,
            discipline: 'Architectural',
            category: 'door',
            floorLevel: f,
            constructionStage: 5,
            position: [wallX, baseY, Number(clampedZ.toFixed(3))],
            dimensions: [0.22, 2.15, 1.05],
            rotationY: 0,
            material: glass ? 'Anodized Aluminium + Toughened Glass' : 'Powder-Coated Steel Door',
            color: glass ? '#334155' : '#475569',
          });
        };

        const placeOnLeftSide =
          canPlaceOnFloor && slabCov !== 'Mezzanine Right' && slabCov !== 'Mezzanine Rear';
        const placeOnRightSide =
          canPlaceOnFloor && slabCov !== 'Mezzanine Left' && slabCov !== 'Mezzanine Rear';
        const allowRearFloor = canPlaceOnFloor;

        if (allowRearFloor && (f === 0 || slabCov === 'Full Slab' || slabCov === 'Side Mezzanines' || slabCov === 'Mezzanine Left' || slabCov === 'Mezzanine Rear')) {
          // Left Wing Inner Corridor Partition along indLeftInnerX
          const leftWallStartZ = fCfg.hasMensToilet ? minZ : zRear;
          const leftWallLen = Number((maxZ - leftWallStartZ).toFixed(3));
          if (placeOnLeftSide || slabCov === 'Mezzanine Rear') {
            addWallSegment(
              `Industrial Left Side-Wing Wall F${f}`,
              intMat,
              f,
              [indLeftInnerX, baseY, Number(((leftWallStartZ + maxZ) / 2).toFixed(3))],
              [intWallT, wallH, leftWallLen],
              intPaint,
              true
            );
            addWallSegment(
              `Industrial Left Rear Divider F${f}`,
              intMat,
              f,
              [cxLeft, baseY, zRear],
              [indSideW, wallH, intWallT],
              intPaint,
              true
            );
            addWallSegment(
              `Industrial Left Mid Divider F${f}`,
              intMat,
              f,
              [cxLeft, baseY, zMid],
              [indSideW, wallH, intWallT],
              intPaint,
              true
            );
          }

          // Rear-Left: Men's Toilet F{f}
          if (fCfg.hasMensToilet) {
            addBathroomCluster(
              `Men's Toilet F${f}`,
              f,
              baseY,
              wallH,
              cxLeft,
              Number(((minZ + zRear) / 2).toFixed(3)),
              indSideW,
              dRear,
              intMat,
              'mens',
              { skipSideWall: true, skipCrossWall: true }
            );
          }

          if (placeOnLeftSide) {
            // Center-Left: QC Lab & Tool Store Room
            const qcZ = Number(((zRear + zMid) / 2).toFixed(3));
            const qcD = Number((zMid - zRear).toFixed(2));
            addSideBayDoor(`QC Lab Door F${f}`, indLeftInnerX, zRear, zMid, false);
            rooms.push({
              id: `RM-F${f}-QCL`,
              name: `QC Lab & Tool Store F${f}`,
              floorLevel: f,
              x: cxLeft,
              z: qcZ,
              width: indSideW,
              depth: qcD,
              floorFinish: 'Industrial Anti-Static Epoxy',
              fillHex: '#E0F2FE',
            });
            if (spec.includeInteriors) {
              add('INT-DSK', {
                name: `QC Inspection & Metrology Desk F${f}`,
                discipline: 'Interior',
                category: 'study_desk',
                floorLevel: f,
                constructionStage: 7,
                position: [Number((cxLeft - indSideW * 0.1).toFixed(3)), baseY, Number((qcZ - qcD * 0.2).toFixed(3))],
                dimensions: [Math.min(1.4, indSideW * 0.45), 0.78, 0.65],
                rotationY: 0,
                material: 'Heavy-Duty Steel QC Workbench + PC',
                color: '#334155',
                roomLabel: `QC Lab F${f}`,
              });
              add('INT-CHR', {
                name: `QC Inspector Chair F${f}`,
                discipline: 'Interior',
                category: 'chair',
                floorLevel: f,
                constructionStage: 7,
                position: [Number((cxLeft - indSideW * 0.1).toFixed(3)), baseY, Number((qcZ - qcD * 0.2 + 0.68).toFixed(3))],
                dimensions: [0.56, 0.94, 0.56],
                rotationY: Math.PI,
                material: 'Ergonomic Lab Stool Chair',
                color: '#1E293B',
                roomLabel: `QC Lab F${f}`,
              });
                add('INT-WRD', {
                  name: `Tool Crib & Gauge Storage Rack F${f}`,
                  discipline: 'Interior',
                  category: 'wardrobe',
                  floorLevel: f,
                  constructionStage: 7,
                  position: [Number((minX + 0.45).toFixed(3)), baseY, Number((qcZ + qcD * 0.22).toFixed(3))],
                  dimensions: [0.62, 2.2, Math.min(1.6, qcD * 0.36)],
                  rotationY: 0,
                  material: 'Heavy Slotted Steel Tool Cabinet',
                  color: '#475569',
                  roomLabel: `QC Lab F${f}`,
                });
                add('INT-SHF', {
                  name: `QC Lab Calibration & Tool Wall Shelf F${f}`,
                  discipline: 'Interior',
                  category: 'wall_shelf',
                  floorLevel: f,
                  constructionStage: 7,
                  position: [Number((minX + 0.18).toFixed(3)), baseY + 1.48, Number((qcZ - qcD * 0.2).toFixed(3))],
                  dimensions: [Math.min(1.25, qcD * 0.34), 0.78, 0.28],
                  rotationY: Math.PI / 2,
                  material: 'Heavy Slotted MS Industrial Tool Wall Shelf',
                  color: '#334155',
                  roomLabel: `QC Lab F${f}`,
                });
              }

            // Front-Left: Supervisor / Admin Office
            if (fCfg.hasOffice) {
              const ofZ = Number(((zMid + maxZ) / 2).toFixed(3));
              const ofD = Number((maxZ - zMid).toFixed(2));
              addSideBayDoor(`Office Glazed Door F${f}`, indLeftInnerX, zMid, maxZ, true);
              rooms.push({
                id: `RM-F${f}-OFC`,
                name: `Supervisor / Admin Office F${f}`,
                floorLevel: f,
                x: cxLeft,
                z: ofZ,
                width: indSideW,
                depth: ofD,
                floorFinish: 'Vitrified Commercial Tile',
                fillHex: '#FEF3C7',
              });
              if (spec.includeInteriors) {
                add('INT-POP', {
                  name: `Office Gypsum Grid LED Ceiling F${f}`,
                  discipline: 'Interior',
                  category: 'ceiling_pop',
                  floorLevel: f,
                  constructionStage: 7,
                  position: [cxLeft, baseY + floorH - slabT - 0.14, ofZ],
                  dimensions: [Math.min(2.8, indSideW - 0.6), 0.08, Math.min(3.0, ofD - 0.8)],
                  rotationY: 0,
                  material: 'Acoustic Gypsum Tray + LED Cove',
                  color: '#F8FAFC',
                  roomLabel: `Office F${f}`,
                });
                add('INT-TV', {
                  name: `Office SCADA & CCTV Display F${f}`,
                  discipline: 'Interior',
                  category: 'tv_showcase',
                  floorLevel: f,
                  constructionStage: 7,
                  position: [cxLeft, baseY, Number((maxZ - 0.42).toFixed(3))],
                  dimensions: [Math.min(1.6, indSideW * 0.5), 1.75, 0.36],
                  rotationY: Math.PI,
                  material: 'Modular Console + 55" SCADA Display',
                  color: '#334155',
                  roomLabel: `Office F${f}`,
                });
                add('INT-DSK', {
                  name: `Plant Manager Executive Desk F${f}`,
                  discipline: 'Interior',
                  category: 'study_desk',
                  floorLevel: f,
                  constructionStage: 7,
                  position: [Number((cxLeft - indSideW * 0.08).toFixed(3)), baseY, ofZ],
                  dimensions: [Math.min(1.4, indSideW * 0.46), 0.76, 0.68],
                  rotationY: 0,
                  material: 'Oak Laminate Manager Desk + PC',
                  color: '#78350F',
                  roomLabel: `Office F${f}`,
                });
                add('INT-CHR', {
                  name: `Supervisor Ergonomic Chair F${f}`,
                  discipline: 'Interior',
                  category: 'chair',
                  floorLevel: f,
                  constructionStage: 7,
                  position: [Number((cxLeft - indSideW * 0.08).toFixed(3)), baseY, Number((ofZ - 0.68).toFixed(3))],
                  dimensions: [0.6, 1.0, 0.6],
                  rotationY: 0,
                  material: 'Mesh Ergonomic Executive Chair',
                  color: '#1E293B',
                  roomLabel: `Office F${f}`,
                });
                add('INT-SHF', {
                  name: `Plant Office Drawings & File Wall Shelf F${f}`,
                  discipline: 'Interior',
                  category: 'wall_shelf',
                  floorLevel: f,
                  constructionStage: 7,
                  position: [Number((minX + 0.18).toFixed(3)), baseY + 1.46, ofZ],
                  dimensions: [Math.min(1.3, ofD * 0.38), 0.78, 0.28],
                  rotationY: Math.PI / 2,
                  material: 'Powder-Coated Industrial Archive Wall Shelf',
                  color: '#334155',
                  roomLabel: `Office F${f}`,
                });
              }
              if (spec.includeElectrical) {
                add('MEP-FAN', {
                  name: `Office BLDC Ceiling Fan F${f}`,
                  discipline: 'Electrical',
                  category: 'fan',
                  floorLevel: f,
                  constructionStage: 7,
                  position: [cxLeft, baseY + floorH - 0.8, ofZ],
                  dimensions: [1.2, 0.3, 1.2],
                  rotationY: 0,
                  material: 'BLDC Silent Ceiling Fan',
                  color: '#475569',
                });
              }
            }
          }
        }

        // Right Side Wing: Staircase Rear-Right, Women's Toilet Center-Right, Pantry/Control Room Front-Right
        if (placeOnRightSide) {
          addWallSegment(
            `Industrial Right Side-Wing Wall F${f}`,
            intMat,
            f,
            [indRightInnerX, baseY, Number(((zRear + maxZ) / 2).toFixed(3))],
            [intWallT, wallH, Number((maxZ - zRear).toFixed(3))],
            intPaint,
            true
          );
          addWallSegment(
            `Industrial Right Rear Divider F${f}`,
            intMat,
            f,
            [cxRight, baseY, zRear],
            [indSideW, wallH, intWallT],
            intPaint,
            true
          );
          addWallSegment(
            `Industrial Right Mid Divider F${f}`,
            intMat,
            f,
            [cxRight, baseY, zMid],
            [indSideW, wallH, intWallT],
            intPaint,
            true
          );

          if (fCfg.hasWomensToilet) {
            addBathroomCluster(
              `Women's Toilet F${f}`,
              f,
              baseY,
              wallH,
              cxRight,
              Number(((zRear + zMid) / 2).toFixed(3)),
              indSideW,
              Number((zMid - zRear).toFixed(2)),
              intMat,
              'womens',
              { skipSideWall: true, skipCrossWall: true }
            );
          } else {
            // Alternate utility electrical store in Center-Right if Women's toilet toggled off
            rooms.push({
              id: `RM-F${f}-ELRM`,
              name: `LT Electrical & Spare Store F${f}`,
              floorLevel: f,
              x: cxRight,
              z: Number(((zRear + zMid) / 2).toFixed(3)),
              width: indSideW,
              depth: Number((zMid - zRear).toFixed(2)),
              floorFinish: 'Insulated Dielectric Epoxy Matting',
              fillHex: '#E2E8F0',
            });
            addSideBayDoor(`Electrical Room Door F${f}`, indRightInnerX, zRear, zMid, false);
          }

          // Front-Right: Pantry & Canteen (when enabled) or Production Engineering Room
          const frZ = Number(((zMid + maxZ) / 2).toFixed(3));
          const frD = Number((maxZ - zMid).toFixed(2));
          if (fCfg.hasPantry) {
            addSideBayDoor(`Pantry Door F${f}`, indRightInnerX, zMid, maxZ, false);
            rooms.push({
              id: `RM-F${f}-PNT`,
              name: `Pantry & Canteen F${f}`,
              floorLevel: f,
              x: cxRight,
              z: frZ,
              width: indSideW,
              depth: frD,
              floorFinish: 'Anti-skid Ceramic Tile',
              fillHex: '#DCFCE7',
            });
            if (spec.includeInteriors) {
              add('INT-PNT', {
                name: `Industrial Pantry Counter & Sink F${f}`,
                discipline: 'Interior',
                category: 'pantry_counter',
                floorLevel: f,
                constructionStage: 7,
                position: [cxRight, baseY, Number((zMid + 0.56).toFixed(3))],
                dimensions: [Math.min(2.4, indSideW * 0.72), 0.9, 0.65],
                rotationY: 0,
                material: 'SS 304 Grade Counter + Granite Top',
                color: '#334155',
                roomLabel: `Pantry F${f}`,
              });
              add('INT-FRN', {
                name: `Worker Canteen Dining Table F${f}`,
                discipline: 'Interior',
                category: 'dining',
                floorLevel: f,
                constructionStage: 7,
                position: [cxRight, baseY, Number((frZ + frD * 0.16).toFixed(3))],
                dimensions: [Math.min(1.65, indSideW * 0.54), 0.76, 0.9],
                rotationY: 0,
                material: 'SS Frame + Laminate Top',
                color: '#475569',
                roomLabel: `Pantry F${f}`,
              });
              add('INT-CHR', {
                name: `Pantry Canteen Chair Set F${f}`,
                discipline: 'Interior',
                category: 'chair',
                floorLevel: f,
                constructionStage: 7,
                position: [Number((cxRight + indSideW * 0.25).toFixed(3)), baseY, Number((frZ + frD * 0.16).toFixed(3))],
                dimensions: [0.52, 0.86, 0.52],
                rotationY: -Math.PI / 2,
                material: 'Powder-Coated Steel + Moulded Seat',
                color: '#334155',
                roomLabel: `Pantry F${f}`,
              });
              if (spec.includePlumbing) {
                add('MEP-TAP', {
                  name: `Pantry Drinking Water & Sink Tap F${f}`,
                  discipline: 'Plumbing',
                  category: 'tap',
                  floorLevel: f,
                  constructionStage: 6,
                  position: [Number((cxRight + 0.32).toFixed(3)), baseY + 0.9, Number((zMid + 0.56).toFixed(3))],
                  dimensions: [0.15, 0.24, 0.2],
                  rotationY: 0,
                  material: 'SS 304 Swan-Neck Pantry Tap',
                  color: '#E2E8F0',
                  roomLabel: `Pantry F${f}`,
                });
              }
            }
          } else {
            addSideBayDoor(`Engineering & CAD Room Door F${f}`, indRightInnerX, zMid, maxZ, true);
            rooms.push({
              id: `RM-F${f}-ENG`,
              name: `Production Engineering Room F${f}`,
              floorLevel: f,
              x: cxRight,
              z: frZ,
              width: indSideW,
              depth: frD,
              floorFinish: 'Vitrified Tile',
              fillHex: '#EDE9FE',
            });
            if (spec.includeInteriors) {
              add('INT-DSK', {
                name: `CAM & Production Planning Desk F${f}`,
                discipline: 'Interior',
                category: 'study_desk',
                floorLevel: f,
                constructionStage: 7,
                position: [cxRight, baseY, frZ],
                dimensions: [Math.min(1.4, indSideW * 0.48), 0.76, 0.66],
                rotationY: 0,
                material: 'CAD Workstation Desk',
                color: '#78350F',
                roomLabel: `Engineering Room F${f}`,
              });
              add('INT-CHR', {
                name: `Process Engineer Chair F${f}`,
                discipline: 'Interior',
                category: 'chair',
                floorLevel: f,
                constructionStage: 7,
                position: [cxRight, baseY, Number((frZ - 0.66).toFixed(3))],
                dimensions: [0.58, 0.96, 0.58],
                rotationY: 0,
                material: 'Ergonomic Engineer Chair',
                color: '#1E293B',
                roomLabel: `Engineering Room F${f}`,
              });
            }
          }
        }

        // Ground Floor Centre Bay = ONLY MACHINES (Aligned strictly along Central Machine Aisle bCenterX!)
        if (f === 0 && spec.machineBay.enabled) {
          const m = spec.machineBay;
          const mainW = Number(Math.min(m.widthM, Math.max(2.6, centerBayW - 2.2)).toFixed(2));
          add('IND-MCH', {
            name: m.machineName,
            discipline: 'Interior',
            category: 'industrial_machine',
            floorLevel: 0,
            constructionStage: 7,
            position: [bCenterX, baseY, bCenterZ],
            dimensions: [mainW, m.heightM, m.depthM],
            rotationY: 0,
            material: 'Heavy Cast Steel CNC Gantry + Control Console',
            color: '#0284C7',
            roomLabel: 'Central High-Bay Machine Floor (Centre Only)',
          });
          if (bL >= 14.5) {
            const auxW = Number(Math.min(3.2, Math.max(2.2, centerBayW * 0.42)).toFixed(2));
            const rearZ = Number((bCenterZ - Math.min(6.4, bL * 0.27)).toFixed(3));
            const frontZ = Number((bCenterZ + Math.min(5.8, bL * 0.25)).toFixed(3));
            add('IND-MCH', {
              name: 'CNC Precision Turning & Milling Cell M-2',
              discipline: 'Interior',
              category: 'industrial_machine',
              floorLevel: 0,
              constructionStage: 7,
              position: [bCenterX, baseY, rearZ],
              dimensions: [auxW, Number(Math.min(3.3, floorH - 0.45).toFixed(2)), 3.2],
              rotationY: 0,
              material: 'Twin-Spindle CNC Machining Center',
              color: '#0F766E',
              roomLabel: 'Central High-Bay Machine Floor (Centre Only)',
            });
            add('IND-MCH', {
              name: 'Automated Hydraulic Press & Conveyor Line M-3',
              discipline: 'Interior',
              category: 'industrial_machine',
              floorLevel: 0,
              constructionStage: 7,
              position: [bCenterX, baseY, frontZ],
              dimensions: [auxW, Number(Math.min(3.0, floorH - 0.5).toFixed(2)), 3.0],
              rotationY: 0,
              material: 'Servo Hydraulic Press + Roller Conveyor',
              color: '#1D4ED8',
              roomLabel: 'Central High-Bay Machine Floor (Centre Only)',
            });
          }
        }
      } else {
        // ========================================================
        // BRANCH A3: COMMERCIAL COMPLEX & OFFICE BUILDING LAYOUT
        // ========================================================
        // Production / Commercial Hall Zone + Dedicated 1F & 2F Central Corridors
        const commHasCorr =
          f >= 1 &&
          canPlaceOnFloor &&
          slabCov === 'Full Slab' &&
          (fCfg.hasCorridor ?? true);

        if (commHasCorr) {
          const commCorrW = Number(Math.min(2.3, Math.max(1.5, fCfg.corridorWidthM ?? bW * 0.14)).toFixed(2));
          // Align corridor clear of central columns if nx === 3 (place along [bCenterX .. bCenterX + commCorrW])
          const corrCenterX =
            nx % 2 === 1
              ? Number((bCenterX + commCorrW / 2).toFixed(3))
              : bCenterX;
          const leftWallX = Number((corrCenterX - commCorrW / 2).toFixed(3));
          const rightWallX = Number((corrCenterX + commCorrW / 2).toFixed(3));
          const corrStartZ = Number((minZ + Math.min(3.5, bL * 0.23)).toFixed(3));
          const corrEndZ = Number((maxZ - Math.min(3.9, bL * 0.24)).toFixed(3));
          const corrLen = Number(Math.max(2.6, corrEndZ - corrStartZ).toFixed(3));
          const corrMidZ = Number(((corrStartZ + corrEndZ) / 2).toFixed(3));

          rooms.push({
            id: `RM-F${f}-CORR`,
            name: f === 1 ? '1F Central Office Corridor' : f === 2 ? '2F Central Office Corridor' : `Central Office Corridor F${f}`,
            floorLevel: f,
            x: corrCenterX,
            z: corrMidZ,
            width: commCorrW,
            depth: corrLen,
            floorFinish: 'Anti-skid Commercial Corridor Vitrified Tile',
            fillHex: '#E2E8F0',
          });
          rooms.push(
            {
              id: `RM-F${f}-WGL`,
              name: `Left Wing Commercial Suites F${f}`,
              floorLevel: f,
              x: Number(((minX + leftWallX) / 2).toFixed(3)),
              z: corrMidZ,
              width: Number(Math.max(2.2, leftWallX - minX).toFixed(2)),
              depth: Number(corrLen.toFixed(2)),
              floorFinish: 'Vitrified Commercial Tile',
              fillHex: '#F1F5F9',
            },
            {
              id: `RM-F${f}-WGR`,
              name: `Right Wing Commercial Suites F${f}`,
              floorLevel: f,
              x: Number(((rightWallX + maxX) / 2).toFixed(3)),
              z: corrMidZ,
              width: Number(Math.max(2.2, maxX - rightWallX).toFixed(2)),
              depth: Number(corrLen.toFixed(2)),
              floorFinish: 'Vitrified Commercial Tile',
              fillHex: '#F8FAFC',
            }
          );

          addWallSegment(
            `Commercial Corridor Left Wall F${f}`,
            intMat,
            f,
            [leftWallX, baseY, corrMidZ],
            [intWallT, wallH, corrLen],
            intPaint,
            true
          );
          addWallSegment(
            `Commercial Corridor Right Wall F${f}`,
            intMat,
            f,
            [rightWallX, baseY, corrMidZ],
            [intWallT, wallH, corrLen],
            intPaint,
            true
          );
          add('ARC-DOR', {
            name: `Left Wing Corridor Glazed Door F${f}`,
            discipline: 'Architectural',
            category: 'door',
            floorLevel: f,
            constructionStage: 5,
            position: [leftWallX, baseY, avoidGridLine(corrMidZ, gridZ, 0.8)],
            dimensions: [0.22, 2.15, 1.1],
            rotationY: 0,
            material: 'Anodized Aluminium + Toughened Glass',
            color: '#334155',
          });
          add('ARC-DOR', {
            name: `Right Wing Corridor Glazed Door F${f}`,
            discipline: 'Architectural',
            category: 'door',
            floorLevel: f,
            constructionStage: 5,
            position: [rightWallX, baseY, avoidGridLine(corrMidZ, gridZ, 0.8)],
            dimensions: [0.22, 2.15, 1.1],
            rotationY: 0,
            material: 'Anodized Aluminium + Toughened Glass',
            color: '#334155',
          });
          if (spec.includeElectrical) {
            add('MEP-TUB', {
              name: `${f === 1 ? '1F' : f === 2 ? '2F' : `F${f}`} Central Corridor LED Tube Light`,
              discipline: 'Electrical',
              category: 'tube_light',
              floorLevel: f,
              constructionStage: 6,
              position: [corrCenterX, baseY + floorH - 0.48, corrMidZ],
              dimensions: [1.35, 0.06, 0.08],
              rotationY: Math.PI / 2,
              material: '20W Commercial Linear LED Batten',
              color: '#FFFBEB',
              roomLabel: `${f === 1 ? '1F' : f === 2 ? '2F' : `F${f}`} Central Office Corridor`,
            });
          }
        } else if (slabCov !== 'No Intermediate Slab') {
          rooms.push({
            id: `RM-F${f}-PROD`,
            name: f === 0 ? 'Main Commercial Hall' : `Mezzanine Floor ${f} Operations`,
            floorLevel: f,
            x:
              slabCov === 'Mezzanine Left'
                ? bCenterX - bW * 0.25
                : slabCov === 'Mezzanine Right'
                  ? bCenterX + bW * 0.25
                  : bCenterX,
            z: slabCov === 'Mezzanine Rear' ? bCenterZ - bL * 0.25 : bCenterZ,
            width:
              slabCov === 'Mezzanine Left' || slabCov === 'Mezzanine Right' ? bW * 0.48 : bW * 0.96,
            depth: slabCov === 'Mezzanine Rear' ? bL * 0.48 : bL * 0.96,
            floorFinish: 'Vitrified Commercial Tile',
            fillHex: '#F1F5F9',
          });
        }

        if (canPlaceOnFloor) {
          // Men's Toilet
          const mensZone = fitZoneToSlab(fCfg.mensToiletZone, slabCov);
          if (fCfg.hasMensToilet && mensZone) {
            const mtW = Math.min(3.6, bW * 0.28);
            const mtD = Math.min(3.2, bL * 0.22);
            const pos = zoneToCoords(mensZone, minX, maxX, minZ, maxZ, mtW, mtD, 0.25);
            addBathroomCluster(
              `Men's Toilet F${f}`,
              f,
              baseY,
              wallH,
              pos.x,
              pos.z,
              mtW,
              mtD,
              intMat,
              'mens'
            );
          }

          // Women's Toilet
          const womensZone = fitZoneToSlab(fCfg.womensToiletZone, slabCov);
          if (fCfg.hasWomensToilet && womensZone) {
            const wtW = Math.min(3.4, bW * 0.26);
            const wtD = Math.min(3.0, bL * 0.2);
            const pos = zoneToCoords(womensZone, minX, maxX, minZ, maxZ, wtW, wtD, 0.25);
            addBathroomCluster(
              `Women's Toilet F${f}`,
              f,
              baseY,
              wallH,
              pos.x,
              pos.z,
              wtW,
              wtD,
              intMat,
              'womens'
            );
          }

          // Pantry / Canteen
          const pantryZone = fitZoneToSlab(fCfg.pantryZone, slabCov);
          if (fCfg.hasPantry && pantryZone) {
            const pW = Math.min(4.2, bW * 0.3);
            const pD = Math.min(3.6, bL * 0.22);
            const pos = zoneToCoords(pantryZone, minX, maxX, minZ, maxZ, pW, pD, 0.25);
            const isLeft = pos.x < bCenterX;
            addWallSegment(
              `Pantry Partition Side F${f}`,
              intMat,
              f,
              [isLeft ? pos.x + pW / 2 : pos.x - pW / 2, baseY, pos.z],
              [intWallT, wallH, pD],
              intPaint,
              true
            );
            addWallSegment(
              `Pantry Partition Cross F${f}`,
              intMat,
              f,
              [pos.x, baseY, pos.z > bCenterZ ? pos.z - pD / 2 : pos.z + pD / 2],
              [pW, wallH, intWallT],
              intPaint,
              true
            );
            add('ARC-DOR', {
              name: `Pantry Door F${f}`,
              discipline: 'Architectural',
              category: 'door',
              floorLevel: f,
              constructionStage: 5,
              position: [isLeft ? pos.x + pW / 2 : pos.x - pW / 2, baseY, pos.z],
              dimensions: [0.22, 2.1, 1.0],
              rotationY: 0,
              material: 'Powder-Coated Steel Door',
              color: '#475569',
            });
            rooms.push({
              id: `RM-F${f}-PNT`,
              name: `Pantry & Canteen F${f}`,
              floorLevel: f,
              x: pos.x,
              z: pos.z,
              width: pW,
              depth: pD,
              floorFinish: 'Anti-skid Ceramic Tile',
              fillHex: '#DCFCE7',
            });
            if (spec.includeInteriors) {
              add('INT-PNT', {
                name: `Industrial Pantry Counter & Sink F${f}`,
                discipline: 'Interior',
                category: 'pantry_counter',
                floorLevel: f,
                constructionStage: 7,
                position: [pos.x, baseY, pos.z - pD * 0.28],
                dimensions: [pW * 0.72, 0.9, 0.65],
                rotationY: 0,
                material: 'SS 304 Grade Counter + Granite Top',
                color: '#334155',
                roomLabel: `Pantry F${f}`,
              });
              add('INT-FRN', {
                name: `Pantry Dining Table F${f}`,
                discipline: 'Interior',
                category: 'dining',
                floorLevel: f,
                constructionStage: 7,
                position: [pos.x, baseY, pos.z + pD * 0.16],
                dimensions: [1.8, 0.76, 0.95],
                rotationY: 0,
                material: 'SS Frame + Laminate Top',
                color: '#475569',
                roomLabel: `Pantry F${f}`,
              });
              add('INT-CHR', {
                name: `Pantry Canteen Chair Set F${f}`,
                discipline: 'Interior',
                category: 'chair',
                floorLevel: f,
                constructionStage: 7,
                position: [pos.x - 1.15, baseY, pos.z + pD * 0.16],
                dimensions: [0.52, 0.86, 0.52],
                rotationY: Math.PI / 2,
                material: 'Powder-Coated Steel + Moulded Seat',
                color: '#334155',
                roomLabel: `Pantry F${f}`,
              });
              if (spec.includePlumbing) {
                add('MEP-TAP', {
                  name: `Pantry Drinking Water & Sink Tap F${f}`,
                  discipline: 'Plumbing',
                  category: 'tap',
                  floorLevel: f,
                  constructionStage: 6,
                  position: [pos.x + 0.35, baseY + 0.9, pos.z - pD * 0.28],
                  dimensions: [0.15, 0.24, 0.2],
                  rotationY: 0,
                  material: 'SS 304 Swan-Neck Pantry Tap',
                  color: '#E2E8F0',
                  roomLabel: `Pantry F${f}`,
                });
              }
            }
          }

          // Admin Office Cabin
          const officeZone = fitZoneToSlab(fCfg.officeZone, slabCov);
          if (fCfg.hasOffice && officeZone) {
            const oW = Math.min(4.5, bW * 0.32);
            const oD = Math.min(3.8, bL * 0.22);
            const pos = zoneToCoords(officeZone, minX, maxX, minZ, maxZ, oW, oD, 0.25);
            const isLeft = pos.x < bCenterX;
            addWallSegment(
              `Office Partition Side F${f}`,
              intMat,
              f,
              [isLeft ? pos.x + oW / 2 : pos.x - oW / 2, baseY, pos.z],
              [intWallT, wallH, oD],
              intPaint,
              true
            );
            addWallSegment(
              `Office Partition Cross F${f}`,
              intMat,
              f,
              [pos.x, baseY, pos.z > bCenterZ ? pos.z - oD / 2 : pos.z + oD / 2],
              [oW, wallH, intWallT],
              intPaint,
              true
            );
            add('ARC-DOR', {
              name: `Office Glazed Door F${f}`,
              discipline: 'Architectural',
              category: 'door',
              floorLevel: f,
              constructionStage: 5,
              position: [pos.x, baseY, pos.z > bCenterZ ? pos.z - oD / 2 : pos.z + oD / 2],
              dimensions: [1.05, 2.15, 0.22],
              rotationY: 0,
              material: 'Anodized Aluminium + Toughened Glass',
              color: '#334155',
            });
            rooms.push({
              id: `RM-F${f}-OFC`,
              name: `Supervisor / Admin Office F${f}`,
              floorLevel: f,
              x: pos.x,
              z: pos.z,
              width: oW,
              depth: oD,
              floorFinish: 'Vitrified Tile',
              fillHex: '#FEF3C7',
            });
            if (spec.includeInteriors) {
              add('INT-POP', {
                name: `Office Gypsum Grid LED Ceiling F${f}`,
                discipline: 'Interior',
                category: 'ceiling_pop',
                floorLevel: f,
                constructionStage: 7,
                position: [pos.x, baseY + floorH - slabT - 0.14, pos.z],
                dimensions: [Math.min(3.4, oW - 0.6), 0.08, Math.min(2.8, oD - 0.6)],
                rotationY: 0,
                material: 'Acoustic Gypsum Tray + LED Cove',
                color: '#F8FAFC',
                roomLabel: `Office F${f}`,
              });
              add('INT-TV', {
                name: `Office CCTV & Monitor Wall F${f}`,
                discipline: 'Interior',
                category: 'tv_showcase',
                floorLevel: f,
                constructionStage: 7,
                position: [pos.x, baseY, pos.z > bCenterZ ? pos.z + oD * 0.36 : pos.z - oD * 0.36],
                dimensions: [1.65, 1.75, 0.38],
                rotationY: pos.z > bCenterZ ? Math.PI : 0,
                material: 'Modular Console + 55" Smart Display',
                color: '#334155',
                roomLabel: `Office F${f}`,
              });
              add('INT-CHR', {
                name: `Supervisor Ergonomic Chair F${f}`,
                discipline: 'Interior',
                category: 'chair',
                floorLevel: f,
                constructionStage: 7,
                position: [pos.x, baseY, pos.z],
                dimensions: [0.62, 1.02, 0.62],
                rotationY: 0,
                material: 'Mesh Ergonomic Executive Chair',
                color: '#1E293B',
                roomLabel: `Office F${f}`,
              });
              add('INT-SHF', {
                name: `Office Archive & Binder Wall Shelf F${f}`,
                discipline: 'Interior',
                category: 'wall_shelf',
                floorLevel: f,
                constructionStage: 7,
                position: [isLeft ? pos.x - oW / 2 + 0.16 : pos.x + oW / 2 - 0.16, baseY + 1.46, pos.z],
                dimensions: [Math.min(1.3, oD * 0.42), 0.78, 0.28],
                rotationY: isLeft ? Math.PI / 2 : -Math.PI / 2,
                material: 'Commercial Steel & Laminate Archive Wall Shelf',
                color: '#334155',
                roomLabel: `Office F${f}`,
              });
            }
            if (spec.includeElectrical) {
              add('MEP-FAN', {
                name: `Office BLDC Ceiling Fan F${f}`,
                discipline: 'Electrical',
                category: 'fan',
                floorLevel: f,
                constructionStage: 7,
                position: [pos.x, baseY + floorH - 0.8, pos.z],
                dimensions: [1.2, 0.3, 1.2],
                rotationY: 0,
                material: 'BLDC Silent Ceiling Fan',
                color: '#475569',
              });
            }
          }
        }

        // Ground Floor Reception & Waiting Lobby for Commercial / Office Buildings
        if (f === 0) {
          const rcpW = Math.min(5.6, bW * 0.44);
          const rcpD = Math.min(3.8, bL * 0.25);
          const rcpZ = avoidGridLine(maxZ - 2.35, gridZ, 0.72);
          const deskX = avoidGridLine(bCenterX, gridX, 0.85);
          rooms.push({
            id: 'RM-F0-RCP',
            name: 'Main Reception & Visitor Lobby',
            floorLevel: 0,
            x: deskX,
            z: rcpZ,
            width: rcpW,
            depth: rcpD,
            floorFinish:
              interiorTier === 'Ultra'
                ? 'Italian Statuario Marble Lobby Flooring'
                : interiorTier === 'Premium'
                  ? 'Polished Granite + Fluted Cladding'
                  : 'Vitrified Commercial Tile',
            fillHex: '#E0F2FE',
          });
          if (spec.includeInteriors) {
            add('INT-RCP', {
              name: `${spec.buildingType} Reception & Concierge Desk`,
              discipline: 'Interior',
              category: 'reception_desk',
              floorLevel: 0,
              constructionStage: 7,
              position: [deskX, baseY, rcpZ - 0.15],
              dimensions: [Math.min(2.9, rcpW * 0.56), 1.08, 0.86],
              rotationY: 0,
              shapeProfile: useCurves ? 'rounded' : 'box',
              material:
                interiorTier === 'Ultra'
                  ? 'Backlit Onyx Marble + Rosewood & Brass Reception Desk'
                  : interiorTier === 'Premium'
                    ? 'Fluted Burma Teak + Quartz Stone Reception Counter'
                    : 'Modular Laminate Reception Counter',
              color: interiorTier === 'Ultra' ? '#451A03' : interiorTier === 'Premium' ? '#78350F' : '#334155',
              roomLabel: 'Reception Lobby',
            });
            add('INT-CHR', {
              name: 'Receptionist Executive Task Chair',
              discipline: 'Interior',
              category: 'chair',
              floorLevel: 0,
              constructionStage: 7,
              position: [deskX, baseY, rcpZ - 0.95],
              dimensions: [0.62, 1.02, 0.62],
              rotationY: 0,
              material: 'Ergonomic High-Back Executive Chair',
              color: '#1E293B',
              roomLabel: 'Reception Lobby',
            });
            const waitSofaX = avoidGridLine(bCenterX - Math.min(2.95, bW * 0.25), gridX, 0.85);
            add('INT-FRN', {
              name: 'Visitor Waiting Lounge Sofa',
              discipline: 'Interior',
              category: 'sofa',
              floorLevel: 0,
              constructionStage: 7,
              position: [waitSofaX, baseY, maxZ - 1.5],
              dimensions: [2.1, 0.84, 0.95],
              rotationY: Math.PI / 2,
              shapeProfile: useCurves ? 'rounded' : 'box',
              material: interiorTier === 'Ultra' ? 'Tufted Italian Leather Lounge Sofa' : 'Commercial Fabric 3-Seater Sofa',
              color: '#0F766E',
              roomLabel: 'Reception Lobby',
            });
            add('INT-CTB', {
              name: 'Reception Waiting Coffee Table',
              discipline: 'Interior',
              category: 'coffee_table',
              floorLevel: 0,
              constructionStage: 7,
              position: [waitSofaX + 1.15, baseY, maxZ - 1.5],
              dimensions: [1.0, 0.44, 0.58],
              rotationY: Math.PI / 2,
              material: 'Tempered Glass + Steel/Teak Frame',
              color: '#78350F',
              roomLabel: 'Reception Lobby',
            });
            add('INT-TV', {
              name: 'Reception Digital Directory & Token Display',
              discipline: 'Interior',
              category: 'tv_showcase',
              floorLevel: 0,
              constructionStage: 7,
              position: [avoidGridLine(bCenterX + Math.min(2.8, bW * 0.24), gridX, 0.85), baseY, maxZ - 0.45],
              dimensions: [1.85, 1.95, 0.38],
              rotationY: Math.PI,
              material: '55" Smart Lobby Display + Feature Wall Panel',
              color: '#1E293B',
              roomLabel: 'Reception Lobby',
            });
            add('INT-POP', {
              name: 'Reception Lobby Feature POP Ceiling',
              discipline: 'Interior',
              category: 'ceiling_pop',
              floorLevel: 0,
              constructionStage: 7,
              position: [deskX, baseY + floorH - slabT - 0.14, rcpZ],
              dimensions: [Math.min(4.2, rcpW * 0.8), 0.08, Math.min(3.0, rcpD * 0.78)],
              rotationY: 0,
              material:
                interiorTier === 'Ultra'
                  ? 'Sculpted Gypsum Halo + Crystal Chandelier & Warm Cove LED'
                  : 'Acoustic Gypsum Tray + Warm LED Cove',
              color: '#F8FAFC',
              roomLabel: 'Reception Lobby',
            });
          }
          if (spec.includeElectrical) {
            add('MEP-FAN', {
              name: 'Reception Lobby BLDC Ceiling Fan',
              discipline: 'Electrical',
              category: 'fan',
              floorLevel: 0,
              constructionStage: 7,
              position: [deskX, baseY + floorH - 0.75, rcpZ],
              dimensions: [1.25, 0.3, 1.25],
              rotationY: 0,
              material: 'BLDC Silent Designer Ceiling Fan',
              color: '#475569',
              roomLabel: 'Reception Lobby',
            });
            add('MEP-SWT', {
              name: 'Reception Control Switchboard SB-RCP',
              discipline: 'Electrical',
              category: 'switch_socket',
              floorLevel: 0,
              constructionStage: 6,
              position: [deskX + 0.9, baseY + 1.15, maxZ - 0.16],
              dimensions: [0.24, 0.15, 0.05],
              rotationY: Math.PI,
              material:
                interiorTier === 'Ultra'
                  ? 'Brushed Champagne Brass 8-Module Touch Panel'
                  : interiorTier === 'Premium'
                    ? 'Tempered Glass 8-Module Smart Switchboard'
                    : 'Polycarbonate 8-Module Plate',
              color: '#F8FAFC',
              roomLabel: 'Reception Lobby',
            });
          }
        }
      }

      // Doors & Rolling Shutters on configured facades
      const hasUpperSlabAt = (px: number, pz: number) => {
        if (f === 0) return true;
        if (slabCov === 'No Intermediate Slab') return false;
        if (slabCov === 'Side Mezzanines') return px <= indLeftInnerX || px >= indRightInnerX;
        if (slabCov === 'Mezzanine Left') return px <= bCenterX - 0.55;
        if (slabCov === 'Mezzanine Right') return px >= bCenterX + 0.55;
        if (slabCov === 'Mezzanine Rear') return pz <= bCenterZ - 0.55;
        return true;
      };
      const stairBoxPos = industrial
        ? indStairPos
        : hospital
          ? hospStairPos
          : effectiveStairZone
            ? zoneToCoords(effectiveStairZone, minX, maxX, minZ, maxZ, 2.3, 2.9, 0.4)
            : null;
      const stairOverlapsDoor = (px: number, pz: number) =>
        stairBoxPos !== null &&
        Math.abs(px - stairBoxPos.x) < 1.65 &&
        Math.abs(pz - stairBoxPos.z) < 1.85;

      if (fCfg.doorWalls.includes('Front')) {
        if (f === 0 && industrial) {
          add('ARC-SHT', {
            name: 'Motorized Industrial Rolling Shutter RS-1',
            discipline: 'Architectural',
            category: 'rolling_shutter',
            floorLevel: f,
            constructionStage: 5,
            position: [bCenterX, baseY, maxZ],
            dimensions: [Number(Math.min(4.4, Math.max(3.2, (indRightInnerX - indLeftInnerX) * 0.5)).toFixed(2)), Math.min(3.5, wallH - 0.3), 0.24],
            rotationY: 0,
            material: 'Galvanized Rolling Shutter + Motor',
            color: '#475569',
          });
        } else {
          const frontDoorX =
            f > 0 && slabCov === 'Side Mezzanines'
              ? Number(((minX + indLeftInnerX) / 2).toFixed(3))
              : f > 0 && slabCov === 'Mezzanine Left'
                ? Number((bCenterX - bW * 0.25).toFixed(3))
                : f > 0 && slabCov === 'Mezzanine Right'
                  ? Number((bCenterX + bW * 0.25).toFixed(3))
                  : bCenterX;
          if (f === 0 || (hasUpperSlabAt(frontDoorX, maxZ - 0.4) && !stairOverlapsDoor(frontDoorX, maxZ))) {
            add('ARC-DOR', {
              name: `Front Double Entry Door F${f}`,
              discipline: 'Architectural',
              category: 'door',
              floorLevel: f,
              constructionStage: 5,
              position: [frontDoorX, baseY, maxZ],
              dimensions: [1.5, 2.2, 0.24],
              rotationY: 0,
              material: 'Powder-Coated Steel Double Door',
              color: '#334155',
            });
            if (
              f > 0 &&
              !(footprintStyle === 'cantilever_shift' && f === 1) &&
              !(footprintStyle === 'stepped_terrace' && f === spec.floorsCount - 1)
            ) {
              add('ARC-BAL', {
                name: `Upper Front Balcony Landing F${f}`,
                discipline: 'Architectural',
                category: 'balcony',
                floorLevel: f,
                constructionStage: 4,
                position: [frontDoorX, baseY - slabT, maxZ + 0.75],
                dimensions: [2.8, slabT, 1.5],
                rotationY: 0,
                shapeProfile: 'box',
                material: balconyHandrailMat,
                color: '#94A3B8',
                concreteGrade: spec.concreteGrade,
              });
            }
          }
        }
      }
      if (fCfg.doorWalls.includes('Rear')) {
        const rearDoorX =
          industrial || hospital
            ? bCenterX
            : f > 0 && slabCov === 'Mezzanine Left'
              ? Number((bCenterX - bW * 0.22).toFixed(3))
              : f > 0 && stairOverlapsDoor(bCenterX + bW * 0.15, minZ)
                ? Number((bCenterX - bW * 0.18).toFixed(3))
                : Number((bCenterX + bW * 0.15).toFixed(3));
        if (f === 0 || (hasUpperSlabAt(rearDoorX, minZ + 0.4) && !stairOverlapsDoor(rearDoorX, minZ))) {
          add('ARC-DOR', {
            name: hospital ? `Rear Back Exit Door F${f}` : `Rear Fire Exit Door F${f}`,
            discipline: 'Architectural',
            category: 'door',
            floorLevel: f,
            constructionStage: 5,
            position: [rearDoorX, baseY, minZ],
            dimensions: [1.2, 2.15, 0.24],
            rotationY: 0,
            material: '2-Hr Fire-Rated Steel Door',
            color: '#B91C1C',
          });
          if (f > 0) {
            add('ARC-BAL', {
              name: `Rear Fire Escape Landing F${f}`,
              discipline: 'Architectural',
              category: 'balcony',
              floorLevel: f,
              constructionStage: 4,
              position: [rearDoorX, baseY - slabT, minZ - 0.7],
              dimensions: [2.2, slabT, 1.4],
              rotationY: 0,
              shapeProfile: 'box',
              material: balconyHandrailMat,
              color: '#94A3B8',
              concreteGrade: spec.concreteGrade,
            });
          }
        }
      }

      // Industrial Glazed Windows on selected walls
      if (fCfg.windowWalls.includes('Front')) {
        add('ARC-WIN', {
          name: `Front Clerestory Window F${f}`,
          discipline: 'Architectural',
          category: 'window',
          floorLevel: f,
          constructionStage: 5,
          position: [bCenterX + bW * 0.26, baseY + 1.2, maxZ],
          dimensions: [2.8, 1.5, 0.26],
          rotationY: 0,
          material: 'Aluminium Fixed + Sliding Glazing',
          color: '#38BDF8',
        });
      }
      if (fCfg.windowWalls.includes('Left')) {
        for (const wz of [minZ + bL * 0.35, minZ + bL * 0.68]) {
          add('ARC-WIN', {
            name: `Left Bay Window F${f}`,
            discipline: 'Architectural',
            category: 'window',
            floorLevel: f,
            constructionStage: 5,
            position: [minX, baseY + 1.2, wz],
            dimensions: [0.26, 1.45, 2.4],
            rotationY: 0,
            material: 'Aluminium Industrial Glazing',
            color: '#38BDF8',
          });
        }
      }
      if (fCfg.windowWalls.includes('Right')) {
        for (const wz of [minZ + bL * 0.35, minZ + bL * 0.68]) {
          add('ARC-WIN', {
            name: `Right Bay Window F${f}`,
            discipline: 'Architectural',
            category: 'window',
            floorLevel: f,
            constructionStage: 5,
            position: [maxX, baseY + 1.2, wz],
            dimensions: [0.26, 1.45, 2.4],
            rotationY: 0,
            material: 'Aluminium Industrial Glazing',
            color: '#38BDF8',
          });
        }
      }
      if (fCfg.windowWalls.includes('Rear')) {
        add('ARC-WIN', {
          name: `Rear Ventilator Window F${f}`,
          discipline: 'Architectural',
          category: 'window',
          floorLevel: f,
          constructionStage: 5,
          position: [bCenterX - bW * 0.15, baseY + 1.4, minZ],
          dimensions: [2.4, 1.2, 0.26],
          rotationY: 0,
          material: 'Louvered Industrial Window',
          color: '#38BDF8',
        });
      }
    } else {
      // ==========================================================
      // BRANCH B: RESIDENTIAL HOUSE / VILLA FLOOR LAYOUT
      // ==========================================================
      const splitZ = minZ + bL * 0.42;
      const splitZ2 = minZ + bL * 0.74;
      const midX = bCenterX;

      const livingIsRight = parkLeft;
      const livingSign = livingIsRight ? 1 : -1; // +1 right half, -1 left half
      const svcSign = -livingSign;
      const svcInSign = -svcSign;
      const livOuterX = livingIsRight ? maxX : minX;
      const svcOuterX = livingIsRight ? minX : maxX;
      const spineEndZ = hasResParking ? frontWallZ : maxZ;

      addWallSegment(
        `Central Spine Wall F${f}`,
        intMat,
        f,
        [midX, baseY, (minZ + spineEndZ) / 2],
        [intWallT, wallH, spineEndZ - minZ],
        intPaint,
        true
      );
      addWallSegment(
        `Rear Service Cross Wall F${f}`,
        intMat,
        f,
        [bCenterX + svcSign * bW * 0.25, baseY, splitZ],
        [bW * 0.5, wallH, intWallT],
        intPaint,
        true
      );
      addWallSegment(
        `Living Cross Wall F${f}`,
        intMat,
        f,
        [bCenterX + livingSign * bW * 0.25, baseY, splitZ2],
        [bW * 0.5, wallH, intWallT],
        intPaint,
        true
      );

      // Allocate Bedrooms & Bathrooms on this floor
      const bedsHere =
        f === spec.floorsCount - 1
          ? Math.max(1, remainingBeds)
          : Math.min(remainingBeds, f === 0 ? 1 : 2);
      remainingBeds = Math.max(0, remainingBeds - bedsHere);

      const bathsHere =
        f === spec.floorsCount - 1
          ? remainingBaths
          : Math.min(remainingBaths, 1);
      remainingBaths = Math.max(0, remainingBaths - bathsHere);

      const halfW = bW / 2;
      const livingCenterX = bCenterX + livingSign * (halfW / 2);
      const svcCenterX = bCenterX + svcSign * (halfW / 2);

      const resHasCorridor = f >= 1 && (fCfg.hasCorridor ?? true);
      const maxSafeCorrW = halfW - resStairW - 0.94;
      const resWalledCorridor = resHasCorridor && maxSafeCorrW >= 0.96;
      const resCorrW = resWalledCorridor
        ? Number(Math.min(1.42, Math.max(0.96, Math.min(maxSafeCorrW, fCfg.corridorWidthM ?? halfW * 0.28))).toFixed(2))
        : resHasCorridor
          ? 0.95
          : 0;
      const resCorrWallX = Number((midX + livingSign * resCorrW).toFixed(3));
      const resCorrCenterX = Number((midX + livingSign * (resCorrW / 2)).toFixed(3));
      const resStudyHallX = Number(((resCorrWallX + livOuterX) / 2).toFixed(3));
      const resStudyHallW = Number(Math.max(1.6, halfW - resCorrW).toFixed(2));

      if (f === 0) {
        if (hasResParking) {
          rooms.push({
            id: 'RM-F0-PRK',
            name: `Car Parking (${spec.carParkingSlots} Car)`,
            floorLevel: 0,
            x: svcCenterX,
            z: (maxZ + frontWallZ) / 2,
            width: halfW,
            depth: maxZ - frontWallZ,
            floorFinish: 'Interlock Pavers',
            fillHex: '#E2E8F0',
          });
        }
        rooms.push(
          {
            id: spec.buildingType === 'Apartment Block' ? 'RM-F0-RCP' : 'RM-F0-LIV',
            name:
              spec.buildingType === 'Apartment Block'
                ? 'Apartment Reception & Waiting Lobby'
                : 'Living Room',
            floorLevel: 0,
            x: livingCenterX,
            z: (maxZ + splitZ2) / 2,
            width: halfW,
            depth: maxZ - splitZ2,
            floorFinish:
              interiorTier === 'Ultra'
                ? 'Italian Marble Flooring'
                : 'Vitrified Tile 800x800',
            fillHex: '#FEF3C7',
          },
          {
            id: 'RM-F0-DIN',
            name: 'Dining & Stair Hall',
            floorLevel: 0,
            x: livingCenterX,
            z: (splitZ2 + minZ) / 2,
            width: halfW,
            depth: splitZ2 - minZ,
            floorFinish: 'Vitrified Tile',
            fillHex: '#E0F2FE',
          },
          {
            id: 'RM-F0-KIT',
            name: 'Modular Kitchen',
            floorLevel: 0,
            x: svcCenterX,
            z: (splitZ + spineEndZ) / 2,
            width: halfW,
            depth: spineEndZ - splitZ,
            floorFinish: 'Anti-skid Ceramic',
            fillHex: '#DCFCE7',
          }
        );
        if (bedsHere > 0) {
          rooms.push({
            id: 'RM-F0-MBR',
            name: 'Master Bedroom',
            floorLevel: 0,
            x: svcCenterX,
            z: (minZ + splitZ) / 2,
            width: halfW,
            depth: splitZ - minZ,
            floorFinish: 'Wooden Laminate',
            fillHex: '#FCE7F3',
          });
        }
      } else {
        if (resWalledCorridor) {
          addWallSegment(
            `Upper Corridor Partition Wall F${f}`,
            intMat,
            f,
            [resCorrWallX, baseY, (minZ + splitZ2) / 2],
            [intWallT, wallH, splitZ2 - minZ],
            intPaint,
            true
          );
        } else if (resHasCorridor) {
          add('ARC-BAL', {
            name: `Upper Open Corridor Guardrail F${f}`,
            discipline: 'Architectural',
            category: 'balcony',
            floorLevel: f,
            constructionStage: 5,
            position: [resCorrWallX, baseY, Number(((minZ + splitZ + 0.55) / 2).toFixed(3))],
            dimensions: [0.08, 1.02, Number(Math.max(1.1, splitZ + 0.55 - minZ - 0.8).toFixed(2))],
            rotationY: 0,
            material: 'Teak Handrail + Toughened Glass Corridor Balustrade',
            color: trimPaint,
          });
        }
        if (resHasCorridor) {
          rooms.push({
            id: `RM-F${f}-CORR`,
            name:
              spec.buildingType === 'Apartment Block'
                ? `Apartment Common Corridor F${f}`
                : f === 1
                  ? '1F Corridor Passage'
                  : f === 2
                    ? '2F Corridor Passage'
                    : `Corridor Passage F${f}`,
            floorLevel: f,
            x: resCorrCenterX,
            z: (minZ + splitZ2) / 2,
            width: resCorrW,
            depth: splitZ2 - minZ,
            floorFinish: 'Anti-skid Corridor Vitrified Tile',
            fillHex: '#E2E8F0',
          });
        }
        rooms.push(
          {
            id: `RM-F${f}-LNG`,
            name: `Family Lounge F${f}`,
            floorLevel: f,
            x: livingCenterX,
            z: (maxZ + splitZ2) / 2,
            width: halfW,
            depth: maxZ - splitZ2,
            floorFinish: 'Vitrified Tile',
            fillHex: '#FEF3C7',
          },
          {
            id: `RM-F${f}-HAL`,
            name: `Upper Stair & Study Hall F${f}`,
            floorLevel: f,
            x: resHasCorridor ? resStudyHallX : livingCenterX,
            z: (splitZ2 + minZ) / 2,
            width: resHasCorridor ? resStudyHallW : halfW,
            depth: splitZ2 - minZ,
            floorFinish: 'Vitrified Tile',
            fillHex: '#E0F2FE',
          }
        );
        if (bedsHere >= 1) {
          rooms.push({
            id: `RM-F${f}-BR1`,
            name: `Bedroom ${f * 2}`,
            floorLevel: f,
            x: svcCenterX,
            z: (minZ + splitZ) / 2,
            width: halfW,
            depth: splitZ - minZ,
            floorFinish: 'Vitrified Tile',
            fillHex: '#EDE9FE',
          });
        }
        if (bedsHere >= 2) {
          rooms.push({
            id: `RM-F${f}-BR2`,
            name: `Bedroom ${f * 2 + 1}`,
            floorLevel: f,
            x: svcCenterX,
            z: (splitZ + maxZ) / 2,
            width: halfW,
            depth: maxZ - splitZ,
            floorFinish: 'Vitrified Tile',
            fillHex: '#FCE7F3',
          });
        }
      }

      // Place Bathrooms cleanly inside Service Half along svcOuterX
      const bathW = Number(Math.min(2.05, Math.max(1.4, bW * 0.21)).toFixed(2));
      const bathD = Number(Math.min(1.85, Math.max(1.35, bL * 0.17)).toFixed(2));
      for (let bIdx = 0; bIdx < bathsHere; bIdx++) {
        const bathX = svcOuterX + svcInSign * (bathW / 2);
        const bz =
          bIdx === 0
            ? minZ + bathD / 2
            : splitZ + bathD / 2 + 0.12;
        addBathroomCluster(
          `Bathroom ${f + 1}${bIdx > 0 ? 'B' : ''}`,
          f,
          baseY,
          wallH,
          bathX,
          bz,
          bathW,
          bathD,
          intMat,
          'residential'
        );
        if (spec.includeInteriors) {
          add('INT-GYS', {
            name: `Bathroom ${f + 1}${bIdx > 0 ? 'B' : ''} 25L Storage Geyser`,
            discipline: 'Interior',
            category: 'geyser',
            floorLevel: f,
            constructionStage: 7,
            position: [bathX + svcInSign * bathW * 0.14, baseY + 1.92, bz - bathD * 0.22],
            dimensions: [0.36, 0.56, 0.36],
            rotationY: 0,
            material: '25L 5-Star Vertical Storage Water Heater',
            color: '#F8FAFC',
            roomLabel: `Bathroom ${f + 1}${bIdx > 0 ? 'B' : ''}`,
          });
        }
      }

      // Doors & Windows — ALWAYS align Main Door & Upper Balcony French Doors with an exterior balcony/cantilever deck!
      const mainDoorX = Number((bCenterX + livingSign * bW * 0.16).toFixed(3));
      const hasCantileverF1 = footprintStyle === 'cantilever_shift' && f === 1;
      const hasSteppedTop = footprintStyle === 'stepped_terrace' && f === spec.floorsCount - 1;
      const hasUpperFrontDeck = f > 0 && (spec.includeBalcony || hasCantileverF1 || hasSteppedTop);

      const mainDoorZ =
        f === 0 && canRecessMainDoor ? Number((maxZ - gfDoorRecess).toFixed(3)) : maxZ;
      if (f === 0 || hasUpperFrontDeck) {
        add('ARC-DOR', {
          name: f === 0 ? 'Main Teakwood Door D1' : `Balcony French Door D${f + 1}`,
          discipline: 'Architectural',
          category: 'door',
          floorLevel: f,
          constructionStage: 5,
          position: [mainDoorX, baseY, mainDoorZ],
          dimensions: [1.2, 2.15, 0.25],
          rotationY: 0,
          material: 'Burma Teak Wood',
          color: trimPaint,
          notes: f === 0 && canRecessMainDoor ? 'recessed_entry_door' : undefined,
        });
      } else {
        add('ARC-WIN', {
          name: `Upper Lounge Glazed Window W${f}-M`,
          discipline: 'Architectural',
          category: 'window',
          floorLevel: f,
          constructionStage: 5,
          position: [mainDoorX, baseY + 0.9, maxZ],
          dimensions: [1.45, 1.45, 0.26],
          rotationY: 0,
          material: 'UPVC Frame + Tinted Glass',
          color: '#38BDF8',
          secondaryColor: winFramePaint,
        });
        add('STR-LNT', {
          name: `Lintel above Upper Lounge Window W${f}-M`,
          discipline: 'Structural',
          category: 'lintel',
          floorLevel: f,
          constructionStage: 5,
          position: [mainDoorX, baseY + 2.35, maxZ],
          dimensions: [1.75, 0.15, 0.24],
          rotationY: 0,
          material: 'RCC M20',
          color: '#94A3B8',
          concreteGrade: 'M20',
        });
      }
      add('ARC-DOR', {
        name: `Internal Flush Door D-${f}A`,
        discipline: 'Architectural',
        category: 'door',
        floorLevel: f,
        constructionStage: 5,
        position: [midX, baseY, Number((splitZ - 0.65).toFixed(3))],
        dimensions: [0.22, 2.1, 0.92],
        rotationY: 0,
        material: 'Teak Veneer Flush Door',
        color: trimPaint,
      });
      add('ARC-DOR', {
        name: f === 0 ? `Dining Passage Door D-${f}B` : `Corridor Lounge Passage Door D-${f}B`,
        discipline: 'Architectural',
        category: 'door',
        floorLevel: f,
        constructionStage: 5,
        position: [
          resWalledCorridor
            ? resCorrCenterX
            : Number((midX + livingSign * Math.min(0.95, halfW * 0.32)).toFixed(3)),
          baseY,
          splitZ2,
        ],
        dimensions: [resWalledCorridor ? Math.min(1.05, Math.max(0.8, resCorrW - 0.14)) : 1.1, 2.1, 0.22],
        rotationY: 0,
        material: 'Teak Veneer Arch Frame',
        color: trimPaint,
      });
      if (resWalledCorridor) {
        const stairLandingDoorZ = Number(
          Math.min(splitZ2 - 0.72, Math.max(splitZ + 0.55, minZ + resStairD + 0.45)).toFixed(3)
        );
        add('ARC-DOR', {
          name: `Corridor to Stair & Study Door D-${f}S`,
          discipline: 'Architectural',
          category: 'door',
          floorLevel: f,
          constructionStage: 5,
          position: [resCorrWallX, baseY, stairLandingDoorZ],
          dimensions: [0.22, 2.1, 0.96],
          rotationY: 0,
          material: 'Teak Veneer Arch Frame',
          color: trimPaint,
        });
      }
      if (f === 0) {
        add('ARC-DOR', {
          name: 'Kitchen Utility Door D-0K',
          discipline: 'Architectural',
          category: 'door',
          floorLevel: 0,
          constructionStage: 5,
          position: [midX, baseY, Number(((splitZ + splitZ2) / 2).toFixed(3))],
          dimensions: [0.22, 2.1, 0.92],
          rotationY: 0,
          material: 'Teak Veneer Flush Door',
          color: trimPaint,
        });
      } else if (bedsHere >= 2) {
        add('ARC-DOR', {
          name: `Bedroom ${f * 2 + 1} Door D-${f}C`,
          discipline: 'Architectural',
          category: 'door',
          floorLevel: f,
          constructionStage: 5,
          position: [midX, baseY, Number(((splitZ + splitZ2) / 2).toFixed(3))],
          dimensions: [0.22, 2.1, 0.92],
          rotationY: 0,
          material: 'Teak Veneer Flush Door',
          color: trimPaint,
        });
      }

      // GF Rear Back / Utility Door on minZ opening cleanly into Dining & Stair Hall clear of Staircase
      const resBackDoorX = Number(
        (midX + livingSign * Math.min(0.88, Math.max(0.6, (halfW - resStairW - 0.28) * 0.48))).toFixed(3)
      );
      if (f === 0) {
        add('ARC-DOR', {
          name: 'GF Rear Back Door D-0R',
          discipline: 'Architectural',
          category: 'door',
          floorLevel: 0,
          constructionStage: 5,
          position: [resBackDoorX, baseY, minZ],
          dimensions: [0.96, 2.1, 0.24],
          rotationY: 0,
          material: 'Burma Teak Back Utility Door',
          color: trimPaint,
        });
      }

      const rawFrontWinX =
        f === 0
          ? Number((bCenterX + livingSign * Math.min(halfW - 0.85, Math.max(1.5, bW * 0.38))).toFixed(3))
          : Number((bCenterX + svcSign * bW * 0.24).toFixed(3));
      const frontWinX =
        f === 0 && canRecessMainDoor
          ? livingSign > 0
            ? Number(Math.min(maxX - 0.85, Math.max(rawFrontWinX, gfAlcoveMaxX + 0.85)).toFixed(3))
            : Number(Math.max(minX + 0.85, Math.min(rawFrontWinX, gfAlcoveMinX - 0.85)).toFixed(3))
          : rawFrontWinX;
      const rearWinPos: [number, number, number] =
        f === 0
          ? [Number((midX + svcSign * Math.max(0.76, (halfW - bathW) * 0.46)).toFixed(3)), baseY + 0.9, minZ]
          : [Number((midX + livingSign * Math.max(0.85, halfW * 0.24)).toFixed(3)), baseY + 0.9, minZ];
      const winPositions: { name: string; pos: [number, number, number]; dim: [number, number, number] }[] = [
        { name: `Front Living Window W${f}-1`, pos: [frontWinX, baseY + 0.9, maxZ], dim: [1.3, 1.35, 0.26] },
        { name: `Service Outer Window W${f}-2`, pos: [svcOuterX, baseY + 0.9, Number(((splitZ + splitZ2) / 2).toFixed(3))], dim: [0.26, 1.35, 1.4] },
        { name: `Living Outer Window W${f}-3`, pos: [livOuterX, baseY + 0.9, Number(((splitZ + splitZ2) / 2).toFixed(3))], dim: [0.26, 1.35, 1.5] },
        { name: `Rear Hall Window W${f}-4`, pos: rearWinPos, dim: [1.05, 1.35, 0.26] },
        { name: `Bathroom Ventilator V${f}-1`, pos: [svcOuterX, baseY + 1.55, Number((minZ + bathD * 0.5).toFixed(3))], dim: [0.26, 0.6, 0.72] },
      ];
      for (const wp of winPositions) {
        add('ARC-WIN', {
          name: wp.name,
          discipline: 'Architectural',
          category: 'window',
          floorLevel: f,
          constructionStage: 5,
          position: wp.pos,
          dimensions: wp.dim,
          rotationY: 0,
          material: 'UPVC Frame + Tinted Glass',
          color: '#38BDF8',
          secondaryColor: winFramePaint,
        });
        add('STR-LNT', {
          name: `Lintel above ${wp.name}`,
          discipline: 'Structural',
          category: 'lintel',
          floorLevel: f,
          constructionStage: 5,
          position: [wp.pos[0], wp.pos[1] + wp.dim[1], wp.pos[2]],
          dimensions: [
            wp.dim[0] > 0.5 ? wp.dim[0] + 0.3 : 0.24,
            0.15,
            wp.dim[2] > 0.5 ? wp.dim[2] + 0.3 : 0.24,
          ],
          rotationY: 0,
          material: 'RCC M20',
          color: '#94A3B8',
          concreteGrade: 'M20',
        });
      }

      if (f > 0 && spec.includeBalcony && !hasCantileverF1 && !hasSteppedTop) {
        const balconyW = Number(Math.min(halfW + 0.4, Math.min(bW * 0.48, 4.4)).toFixed(2));
        add('ARC-BAL', {
          name: `Front Curved Balcony F${f}`,
          discipline: 'Architectural',
          category: 'balcony',
          floorLevel: f,
          constructionStage: 4,
          position: [mainDoorX, baseY - slabT, maxZ + 0.85],
          dimensions: [balconyW, slabT, 1.7],
          rotationY: 0,
          shapeProfile: useCurves ? 'curved_arc' : 'box',
          material: balconyHandrailMat,
          color: '#94A3B8',
          concreteGrade: spec.concreteGrade,
        });
        rooms.push({
          id: `RM-F${f}-BAL`,
          name: `Front Balcony F${f}`,
          floorLevel: f,
          x: mainDoorX,
          z: maxZ + 0.82,
          width: balconyW * 0.9,
          depth: 1.45,
          floorFinish: 'Anti-skid Exterior Deck Tile',
          fillHex: '#BAE6FD',
        });
      }

      if (useCurves && !largeScale && footprintStyle !== 'verandah_wrap') {
        if (f === 0) {
          const porticoBaseY = Number((baseY + 2.32).toFixed(3));
          const porticoH = Number(Math.max(0.45, wallH - 2.28).toFixed(3));
          const porticoColOff = Number(Math.min(1.18, Math.max(0.98, bW * 0.11)).toFixed(2));
          add('EXT-PRT', {
            name: 'Curved Arched Entrance Portico',
            discipline: 'Exterior',
            category: 'canopy',
            floorLevel: 0,
            constructionStage: 8,
            position: [mainDoorX, porticoBaseY, Number((maxZ + 0.65).toFixed(3))],
            dimensions: [Number((porticoColOff * 2 + 0.32).toFixed(2)), porticoH, 1.3],
            rotationY: 0,
            shapeProfile: 'barrel_vault',
            material: 'RCC Arch + Teak Soffit Louvers',
            color: accPaint,
            notes: 'overhead_portico_canopy',
          });
          for (const sideSign of [-1, 1]) {
            add('STR-COL', {
              name: `Cylindrical Portico Column P${sideSign < 0 ? 1 : 2}`,
              discipline: 'Structural',
              category: 'column',
              floorLevel: 0,
              constructionStage: 3,
              position: [Number((mainDoorX + sideSign * porticoColOff).toFixed(3)), 0.04, Number((maxZ + 1.15).toFixed(3))],
              dimensions: [0.24, baseY + wallH - 0.28, 0.24],
              rotationY: 0,
              shapeProfile: 'cylindrical',
              material: `RCC ${spec.concreteGrade} Circular Pillar`,
              color: extPaint,
              concreteGrade: spec.concreteGrade,
            });
          }
        }

        // Sculpted curved bow bay projection along right facade (keeps doorway/interior clear)
        const bayD = Math.min(1.45, Math.max(0.95, plotW - bW - 1.4));
        if (bayD >= 0.9) {
          add('ARC-BAY', {
            name: `Curved Side Rotunda Bay F${f}`,
            discipline: 'Architectural',
            category: 'wall',
            floorLevel: f,
            constructionStage: 5,
            position: [maxX + bayD * 0.45, baseY, minZ + bL * 0.52],
            dimensions: [3.2, wallH, bayD],
            rotationY: Math.PI / 2,
            shapeProfile: 'curved_arc',
            material: `${frontMat} Curved Shell + Glazing`,
            color: f === 1 ? accPaint : extPaint,
          });
          add('STR-SLB', {
            name: `Curved Bay Slab Rim F${f}`,
            discipline: 'Structural',
            category: 'slab',
            floorLevel: f,
            constructionStage: stageRcc,
            position: [maxX + bayD * 0.48, baseY + wallH - 0.05, minZ + bL * 0.52],
            dimensions: [3.35, slabT, bayD + 0.14],
            rotationY: Math.PI / 2,
            shapeProfile: 'curved_arc',
            material: `RCC ${spec.concreteGrade} Curved Band`,
            color: '#CBD5E1',
            concreteGrade: spec.concreteGrade,
          });
        }
      }

      if (spec.includeInteriors) {
        // Compute strict interior clear wall envelopes for every room on this floor
        const livInSign = -livingSign;
        const livWallMinX = Math.min(midX, livOuterX) + 0.14;
        const livWallMaxX = Math.max(midX, livOuterX) - 0.14;
        const livInnerW = Math.max(1.8, livWallMaxX - livWallMinX);
        const livInnerMinZ = splitZ2 + 0.14;
        const livInnerMaxZ = maxZ - 0.14;
        const livInnerD = Math.max(1.8, livInnerMaxZ - livInnerMinZ);

        const svcWallMinX = Math.min(midX, svcOuterX) + 0.14;
        const svcWallMaxX = Math.max(midX, svcOuterX) - 0.14;
        const svcInnerW = Math.max(1.8, svcWallMaxX - svcWallMinX);

        const livX = livingCenterX;
        if (f === 0) {
          // Living Room: Sofa backed against outer living wall, TV on spine wall, Coffee Table centered clear of Main Door
          const sofaLenZ = Number(Math.min(2.05, Math.max(1.35, livInnerD * 0.62)).toFixed(2));
          const sofaDepthX = Number(Math.min(1.02, livInnerW * 0.34).toFixed(2));
          const sofaCenterZ = Number((livInnerMinZ + livInnerD * 0.44).toFixed(3));
          const sofaCenterX = Number((livOuterX + livInSign * (0.14 + sofaDepthX / 2)).toFixed(3));
          add('INT-FRN', {
            name: 'L-Shape Living Sofa',
            discipline: 'Interior',
            category: 'sofa',
            floorLevel: 0,
            constructionStage: 7,
            position: [sofaCenterX, baseY, sofaCenterZ],
            dimensions: [sofaLenZ, 0.85, sofaDepthX],
            rotationY: livingIsRight ? -Math.PI / 2 : Math.PI / 2,
            shapeProfile: useCurves ? 'rounded' : 'box',
            material: 'Teak Frame + Linen Fabric',
            color: '#D97706',
            roomLabel: 'Living Room',
          });

          const tvLenZ = Number(Math.min(1.75, Math.max(1.15, livInnerD * 0.56)).toFixed(2));
          const tvDepthX = 0.38;
          const tvCenterX = Number((midX + livingSign * (0.14 + tvDepthX / 2)).toFixed(3));
          add('INT-TV', {
            name: 'Living Room TV & Wood Showcase Unit',
            discipline: 'Interior',
            category: 'tv_showcase',
            floorLevel: 0,
            constructionStage: 7,
            position: [tvCenterX, baseY, sofaCenterZ],
            dimensions: [tvLenZ, 2.0, tvDepthX],
            rotationY: livingIsRight ? Math.PI / 2 : -Math.PI / 2,
            material: 'Walnut Veneer Showcase + 55" 4K Smart LED TV',
            color: '#78350F',
            roomLabel: 'Living Room',
          });

          const ctbGapW = Math.max(0.45, Math.abs(sofaCenterX - tvCenterX) - sofaDepthX / 2 - tvDepthX / 2);
          const ctbX = Number(((sofaCenterX + tvCenterX) / 2 - livingSign * 0.14).toFixed(3));
          add('INT-CTB', {
            name: 'Living Room Center Coffee Table',
            discipline: 'Interior',
            category: 'coffee_table',
            floorLevel: 0,
            constructionStage: 7,
            position: [ctbX, baseY, sofaCenterZ],
            dimensions: [Number(Math.min(0.95, Math.max(0.55, sofaLenZ * 0.45)).toFixed(2)), 0.44, Number(Math.min(0.56, ctbGapW * 0.52).toFixed(2))],
            rotationY: livingIsRight ? Math.PI / 2 : -Math.PI / 2,
            material: 'Tempered Glass + Walnut Frame',
            color: '#78350F',
            roomLabel: 'Living Room',
          });

          if (spec.buildingType === 'Apartment Block') {
            add('INT-RCP', {
              name: 'Apartment Lobby Reception & Concierge Desk',
              discipline: 'Interior',
              category: 'reception_desk',
              floorLevel: 0,
              constructionStage: 7,
              position: [Number((livOuterX + livInSign * 0.85).toFixed(3)), baseY, Number((livInnerMaxZ - 0.36).toFixed(3))],
              dimensions: [Math.min(1.25, livInnerW * 0.38), 1.06, 0.56],
              rotationY: Math.PI,
              shapeProfile: useCurves ? 'rounded' : 'box',
              material:
                interiorTier === 'Ultra'
                  ? 'Backlit Onyx & Rosewood Concierge Desk'
                  : interiorTier === 'Premium'
                    ? 'Fluted Teak & Quartz Reception Counter'
                    : 'Modular Lobby Reception Desk',
              color: trimPaint,
              roomLabel: 'Apartment Reception Lobby',
            });
          } else {
            add('INT-SHU', {
              name: 'Entry Foyer Walnut Shoe Rack',
              discipline: 'Interior',
              category: 'shoe_rack',
              floorLevel: 0,
              constructionStage: 7,
              position: [Number((livOuterX + livInSign * 0.62).toFixed(3)), baseY, Number((livInnerMaxZ - 0.22).toFixed(3))],
              dimensions: [0.78, 0.9, 0.32],
              rotationY: Math.PI,
              material: 'Burma Teak Louvered Shoe Cabinet',
              color: trimPaint,
              roomLabel: 'Living Room',
            });
          }

          if (livInnerD >= 3.25) {
            add('INT-CHR', {
              name: 'Living Accent Lounge Chair #1',
              discipline: 'Interior',
              category: 'chair',
              floorLevel: 0,
              constructionStage: 7,
              position: [ctbX, baseY, Number((sofaCenterZ - sofaLenZ * 0.5 - 0.48).toFixed(3))],
              dimensions: [0.68, 0.86, 0.68],
              rotationY: 0,
              material: 'Teakwood + Velvet Upholstered Lounge Chair',
              color: '#0F766E',
              roomLabel: 'Living Room',
            });
          }

          // Dining Set inside Dining & Stair Hall strictly forward of Staircase & clear of splitZ2 wall/door
          const stairMaxZ = minZ + 0.16 + resStairD;
          const dinMinZ = stairMaxZ + 0.52;
          const dinMaxZ = splitZ2 - 0.55;
          const dinCenterZ = Number(((dinMinZ + dinMaxZ) / 2).toFixed(3));
          const dinTableD = Number(Math.max(0.74, Math.min(0.95, (dinMaxZ - dinMinZ) * 0.62)).toFixed(2));
          const dinTableW = Number(Math.min(1.55, Math.max(1.15, livInnerW * 0.46)).toFixed(2));
          if (dinMaxZ - dinMinZ >= 0.72) {
            add('INT-FRN', {
              name: '6-Seater Teak Dining Set',
              discipline: 'Interior',
              category: 'dining',
              floorLevel: 0,
              constructionStage: 7,
              position: [Number((midX + livingSign * Math.min(1.05, livInnerW * 0.42)).toFixed(3)), baseY, dinCenterZ],
              dimensions: [dinTableW, 0.78, dinTableD],
              rotationY: 0,
              shapeProfile: useCurves ? 'rounded' : 'box',
              material: 'Solid Teak + Curved Marble Top',
              color: '#78350F',
              roomLabel: 'Dining Hall',
            });
          }

          // Modular Kitchen Set + Fridge + Microwave + Water Purifier + Washing Machine strictly collision-free
          const kitMinZ = bathsHere >= 2 ? splitZ + bathD + 0.25 : splitZ + 0.14;
          const kitMaxZ = frontWallZ - 0.14;
          const kitAvailW = svcInnerW;
          const fridgeW = 0.7;
          const fridgeD = 0.68;
          const kitW = Number(Math.min(2.1, Math.max(1.25, kitAvailW - fridgeW - 0.35)).toFixed(2));
          const kitD = 0.64;
          const fridgeX = Number((svcOuterX + svcInSign * (0.14 + fridgeW / 2)).toFixed(3));
          const kitX = Number((fridgeX + svcInSign * (fridgeW / 2 + 0.18 + kitW / 2)).toFixed(3));
          const kitWallZ = Number((kitMinZ + kitD / 2 + 0.04).toFixed(3));

          add('INT-KIT', {
            name: 'Full Modular Kitchen Set w/ Chimney',
            discipline: 'Interior',
            category: 'kitchen',
            floorLevel: 0,
            constructionStage: 7,
            position: [kitX, baseY, kitWallZ],
            dimensions: [kitW, 2.2, kitD],
            rotationY: 0,
            material: 'Marine Plywood + Black Granite + Chimney',
            color: '#1E293B',
            roomLabel: 'Modular Kitchen',
          });
          add('INT-FRG', {
            name: 'Double-Door Inverter Refrigerator',
            discipline: 'Interior',
            category: 'fridge',
            floorLevel: 0,
            constructionStage: 7,
            position: [fridgeX, baseY, Number((kitMinZ + fridgeD / 2 + 0.04).toFixed(3))],
            dimensions: [fridgeW, 1.88, fridgeD],
            rotationY: 0,
            material: 'Brushed Steel 550L Frost-Free Refrigerator',
            color: '#CBD5E1',
            roomLabel: 'Modular Kitchen',
          });
          add('INT-MWV', {
            name: 'Convection Microwave Oven',
            discipline: 'Interior',
            category: 'microwave',
            floorLevel: 0,
            constructionStage: 7,
            position: [Number((kitX + svcInSign * (kitW * 0.24)).toFixed(3)), baseY + 0.89, kitWallZ],
            dimensions: [0.48, 0.32, 0.38],
            rotationY: 0,
            material: 'SS 32L Digital Convection Microwave',
            color: '#1E293B',
            roomLabel: 'Modular Kitchen',
          });
          add('INT-PUR', {
            name: 'Wall-Mounted RO+UV Water Purifier',
            discipline: 'Interior',
            category: 'water_purifier',
            floorLevel: 0,
            constructionStage: 7,
            position: [Number((kitX - svcInSign * (kitW * 0.24)).toFixed(3)), baseY + 1.44, Number((kitMinZ + 0.15).toFixed(3))],
            dimensions: [0.38, 0.48, 0.22],
            rotationY: 0,
            material: 'RO+UV+UF Mineral Guard Water Purifier',
            color: '#F8FAFC',
            roomLabel: 'Modular Kitchen',
          });
          add('INT-SHF', {
            name: 'Kitchen Wall Spice & Crockery Shelf',
            discipline: 'Interior',
            category: 'wall_shelf',
            floorLevel: 0,
            constructionStage: 7,
            position: [Number((kitX + svcInSign * (kitW * 0.22)).toFixed(3)), baseY + 1.48, Number((kitMinZ + 0.16).toFixed(3))],
            dimensions: [Number(Math.min(0.95, kitW * 0.42).toFixed(2)), 0.72, 0.24],
            rotationY: 0,
            material: 'Teak & SS Kitchen Wall Shelf',
            color: '#78350F',
            roomLabel: 'Modular Kitchen',
          });
          if (kitMaxZ - (kitMinZ + 0.72) >= 0.72) {
            add('INT-WSH', {
              name: 'Front-Load Automatic Washing Machine',
              discipline: 'Interior',
              category: 'washing_machine',
              floorLevel: 0,
              constructionStage: 7,
              position: [Number((svcOuterX + svcInSign * 0.46).toFixed(3)), baseY, Number((kitMaxZ - 0.38).toFixed(3))],
              dimensions: [0.62, 0.86, 0.6],
              rotationY: Math.PI,
              material: '7kg Inverter Direct-Drive Front-Load Washer',
              color: '#F1F5F9',
              roomLabel: 'Modular Kitchen',
            });
          }
          if (spec.includePlumbing) {
            add('MEP-TAP', {
              name: 'Kitchen Sink Swan-Neck Mixer Tap',
              discipline: 'Plumbing',
              category: 'tap',
              floorLevel: 0,
              constructionStage: 6,
              position: [Number((kitX - svcInSign * (kitW * 0.24)).toFixed(3)), baseY + 0.92, kitWallZ],
              dimensions: [0.16, 0.28, 0.22],
              rotationY: 0,
              material: 'SS 304 Pull-Out Kitchen Faucet',
              color: '#E2E8F0',
              roomLabel: 'Modular Kitchen',
            });
          }
        } else {
          // Upper Floor Family Lounge TV Showcase & Reading Chair
          const lngTvZ = Number((livInnerMinZ + livInnerD * 0.45).toFixed(3));
          const lngTvX = Number((midX + livingSign * 0.34).toFixed(3));
          add('INT-TV', {
            name: `Family Lounge TV & Showcase F${f}`,
            discipline: 'Interior',
            category: 'tv_showcase',
            floorLevel: f,
            constructionStage: 7,
            position: [lngTvX, baseY, lngTvZ],
            dimensions: [Number(Math.min(1.6, livInnerD * 0.52).toFixed(2)), 1.9, 0.36],
            rotationY: livingIsRight ? Math.PI / 2 : -Math.PI / 2,
            material: 'Teak Laminate Showcase + 50" Smart TV',
            color: '#78350F',
            roomLabel: `Family Lounge F${f}`,
          });
          add('INT-CHR', {
            name: `Lounge Reading Chair F${f}`,
            discipline: 'Interior',
            category: 'chair',
            floorLevel: f,
            constructionStage: 7,
            position: [Number((livOuterX + livInSign * 0.65).toFixed(3)), baseY, lngTvZ],
            dimensions: [0.72, 0.88, 0.72],
            rotationY: livingIsRight ? -Math.PI / 2 : Math.PI / 2,
            material: 'Teakwood + Cushion Lounge Chair',
            color: '#B45309',
            roomLabel: `Family Lounge F${f}`,
          });
        }

        if (bedsHere >= 1) {
          // Master / Rear Bedroom layout strictly clear of Bathroom 1, Exterior Walls, Spine Wall, and Door D-{f}A
          const bathEdgeX = svcOuterX + svcInSign * (bathW + 0.18);
          const bathEdgeZ = minZ + bathD + 0.22;
          const wrdW = Number(Math.min(1.25, Math.max(0.85, Math.abs(midX - bathEdgeX) - 0.36)).toFixed(2));
          const wrdD = 0.56;
          const wrdX = Number((bathEdgeX + svcInSign * (wrdW / 2 + 0.08)).toFixed(3));
          const wrdZ = Number((minZ + 0.14 + wrdD / 2).toFixed(3));

          const bedLenZ = Number(Math.min(1.75, Math.max(1.42, splitZ - bathEdgeZ - 0.28)).toFixed(2));
          const bedLenX = Number(Math.min(1.92, svcInnerW * 0.56).toFixed(2));
          const bedX = Number((svcOuterX + svcInSign * (0.14 + bedLenX / 2)).toFixed(3));
          const bedZ = Number(Math.min(splitZ - 0.16 - bedLenZ / 2, bathEdgeZ + bedLenZ / 2 + 0.04).toFixed(3));

          add('INT-BED', {
            name: f === 0 ? 'Master King Bed' : `Queen Bed F${f}-1`,
            discipline: 'Interior',
            category: 'bed',
            floorLevel: f,
            constructionStage: 7,
            position: [bedX, baseY, bedZ],
            dimensions: [bedLenZ, 0.95, bedLenX],
            rotationY: livingIsRight ? Math.PI / 2 : -Math.PI / 2,
            material: 'Sheesham Wood + Mattress',
            color: '#7C2D12',
            roomLabel: f === 0 ? 'Master Bedroom' : `Bedroom ${f * 2}`,
          });
          if (wrdW >= 0.8) {
            add('INT-WRD', {
              name: `Floor-to-Ceiling Wardrobe F${f}`,
              discipline: 'Interior',
              category: 'wardrobe',
              floorLevel: f,
              constructionStage: 7,
              position: [wrdX, baseY, wrdZ],
              dimensions: [wrdW, 2.35, wrdD],
              rotationY: 0,
              material: 'HDHMR Laminate',
              color: '#CBD5E1',
              roomLabel: f === 0 ? 'Master Bedroom' : `Bedroom ${f * 2}`,
            });
          }
          add('INT-SHF', {
            name: `${f === 0 ? 'Master Bedroom' : `Bedroom ${f * 2}`} Wall Book & Decor Shelf`,
            discipline: 'Interior',
            category: 'wall_shelf',
            floorLevel: f,
            constructionStage: 7,
            position: [Number((svcOuterX + svcInSign * 0.16).toFixed(3)), baseY + 1.42, bedZ],
            dimensions: [Number(Math.min(1.15, bedLenZ * 0.68).toFixed(2)), 0.74, 0.24],
            rotationY: livingIsRight ? Math.PI / 2 : -Math.PI / 2,
            material: 'Teak Laminate Bedroom Wall Shelf',
            color: '#78350F',
            roomLabel: f === 0 ? 'Master Bedroom' : `Bedroom ${f * 2}`,
          });

          // Study Desk & Chair placed in Upper Stair & Study Hall on F1+ (strictly clear of 1F/2F Corridor)
          if (f > 0) {
            const studyAnchorX = resHasCorridor && resCorrW >= 1.05 ? resCorrWallX : midX;
            const studyX = Number((studyAnchorX + livingSign * 0.72).toFixed(3));
            const studyZ = Number((splitZ2 - 0.48).toFixed(3));
            add('INT-DSK', {
              name: `Bedroom Study & Laptop Desk F${f}`,
              discipline: 'Interior',
              category: 'study_desk',
              floorLevel: f,
              constructionStage: 7,
              position: [studyX, baseY, studyZ],
              dimensions: [1.05, 0.76, 0.54],
              rotationY: Math.PI,
              material: 'Oak Laminate Study Desk + Task Lamp',
              color: '#92400E',
              roomLabel: `Upper Stair & Study Hall F${f}`,
            });
            add('INT-CHR', {
              name: `Bedroom Study Chair F${f}`,
              discipline: 'Interior',
              category: 'chair',
              floorLevel: f,
              constructionStage: 7,
              position: [studyX, baseY, Number((studyZ - 0.62).toFixed(3))],
              dimensions: [0.54, 0.9, 0.54],
              rotationY: 0,
              material: 'Teakwood & Cushion Chair',
              color: '#475569',
              roomLabel: `Upper Stair & Study Hall F${f}`,
            });
          } else if (svcInnerW >= 3.2) {
            const drsX = Number((bedX + svcInSign * (bedLenX / 2 + 0.55)).toFixed(3));
            add('INT-DRS', {
              name: `Bedroom Dressing Table & Mirror F${f}`,
              discipline: 'Interior',
              category: 'dressing_table',
              floorLevel: f,
              constructionStage: 7,
              position: [drsX, baseY, Number((splitZ - 0.36).toFixed(3))],
              dimensions: [0.78, 1.76, 0.38],
              rotationY: Math.PI,
              material: 'Teak Veneer + Backlit Vanity Mirror',
              color: trimPaint,
              roomLabel: 'Master Bedroom',
            });
          }
        }
        if (f > 0 && bedsHere >= 2) {
          const gMinZ = bathsHere >= 2 ? splitZ + bathD + 0.25 : splitZ + 0.16;
          const gBedLenX = Number(Math.min(1.88, svcInnerW * 0.55).toFixed(2));
          const gBedLenZ = Number(Math.min(1.72, Math.max(1.4, (maxZ - gMinZ) * 0.48)).toFixed(2));
          add('INT-BED', {
            name: `Guest Bedroom Queen Bed F${f}`,
            discipline: 'Interior',
            category: 'bed',
            floorLevel: f,
            constructionStage: 7,
            position: [Number((svcOuterX + svcInSign * (0.14 + gBedLenX / 2)).toFixed(3)), baseY, Number((maxZ - 0.22 - gBedLenZ / 2).toFixed(3))],
            dimensions: [gBedLenZ, 0.9, gBedLenX],
            rotationY: livingIsRight ? Math.PI / 2 : -Math.PI / 2,
            material: 'Teak Wood + Mattress',
            color: '#9A3412',
            roomLabel: `Bedroom ${f * 2 + 1}`,
          });
        }
        add('INT-POP', {
          name: `Living/Lounge Gypsum Cove Ceiling F${f}`,
          discipline: 'Interior',
          category: 'ceiling_pop',
          floorLevel: f,
          constructionStage: 7,
          position: [livX, baseY + floorH - slabT - 0.14, Number(((splitZ2 + maxZ) / 2).toFixed(3))],
          dimensions: [Number(Math.min(3.1, livInnerW * 0.78).toFixed(2)), 0.08, Number(Math.min(2.8, livInnerD * 0.72).toFixed(2))],
          rotationY: 0,
          material: 'Gypsum POP Tray + Warm LED Cove + Recessed Spots',
          color: '#F8FAFC',
        });
        add('INT-POP', {
          name: `Bedroom Gypsum Cove Ceiling F${f}`,
          discipline: 'Interior',
          category: 'ceiling_pop',
          floorLevel: f,
          constructionStage: 7,
          position: [svcCenterX, baseY + floorH - slabT - 0.14, Number(((minZ + splitZ) / 2).toFixed(3))],
          dimensions: [Number(Math.min(2.8, svcInnerW * 0.74).toFixed(2)), 0.08, Number(Math.min(2.6, (splitZ - minZ) * 0.68).toFixed(2))],
          rotationY: 0,
          material: 'Gypsum POP Tray + Warm LED Cove + Recessed Spots',
          color: '#F8FAFC',
        });
      }
    }

    // ==========================================================
    // MODULE 10 & 11: ELECTRICAL & HVAC ON EACH FLOOR (In-wall concealed chases for residential)
    // ==========================================================
    const resLivingRight = parkLeft;
    const resLivSign = resLivingRight ? 1 : -1;
    const resSvcSign = -resLivSign;
    const resLivOuterX = resLivingRight ? maxX : minX;
    const resSvcOuterX = resLivingRight ? minX : maxX;
    const resMainDoorX = Number((bCenterX + resLivSign * bW * 0.16).toFixed(3));
    const resSplitZ = Number((minZ + bL * 0.42).toFixed(3));
    const resSplitZ2 = Number((minZ + bL * 0.74).toFixed(3));

    const ductXRight = avoidGridLine(maxX - 0.7, gridX, 0.6);
    const ductXMain = avoidGridLine(bCenterX + 0.95, gridX, 0.6);
    const ductXLeft = avoidGridLine(bCenterX - 0.95, gridX, 0.6);
    const ductZRear = avoidGridLine(minZ + 1.35, gridZ, 0.6);
    const ductZFront = avoidGridLine(maxZ - 1.4, gridZ, 0.6);

    const dbX = largeScale
      ? avoidGridLine(bCenterX + 0.55, [...gridX, ductXMain], 0.62)
      : Number(bCenterX.toFixed(3));
    const dbZ = largeScale
      ? avoidGridLine(bCenterZ + bL * 0.18, [...gridZ, ductZRear, ductZFront], 0.58)
      : Number((resSplitZ + 0.65).toFixed(3));
    const cndLeftX = avoidGridLine(bCenterX - bW * 0.23, gridX, 0.58);
    const cndRightX = avoidGridLine(bCenterX + bW * 0.23, gridX, 0.58);
    const cndFrontZ = avoidGridLine(maxZ - 1.9, gridZ, 0.58);
    const cndRearZ = avoidGridLine(minZ + 1.8, gridZ, 0.58);

    if (spec.includeElectrical && slabCov !== 'No Intermediate Slab') {
      add('MEP-ELC', {
        name: f === 0 ? 'Main 3-Phase DB Panel' : `Floor ${f} Sub-DB Panel`,
        discipline: 'Electrical',
        category: 'db_panel',
        floorLevel: f,
        constructionStage: 6,
        position: [dbX, baseY + 1.45, dbZ],
        dimensions: largeScale ? [0.45, 0.55, 0.14] : [0.14, 0.55, 0.42],
        rotationY: 0,
        material: largeScale ? 'CRCA Powder Coated + MCB/RCCB' : 'Flush In-Wall CRCA DB + MCB/RCCB',
        color: '#334155',
        concealed: !largeScale,
      });
      const condY = Number((baseY + floorH - 0.49).toFixed(3));
      const wallChaseY = Number((baseY + wallH - (largeScale ? 0.48 : 0.41)).toFixed(3));
      const swBoardX = largeScale
        ? Number((bCenterX + bW * 0.12).toFixed(3))
        : Number((resMainDoorX - resLivSign * 0.82).toFixed(3));
      const swBoardZ = Number((maxZ - 0.11).toFixed(3));
      const resLivChaseX = Number((resLivOuterX - resLivSign * 0.24).toFixed(3));
      const resSvcChaseX = Number((resSvcOuterX + resSvcSign * 0.52).toFixed(3));
      const resFrontChaseZ = Number((maxZ - 0.22).toFixed(3));
      const resRearChaseZ = Number((minZ + 0.22).toFixed(3));
      const resMidXClear = Number((bCenterX + resLivSign * 0.22).toFixed(3));

      add('MEP-CND', {
        name: `Lighting Conduit Loop F${f}`,
        discipline: 'Electrical',
        category: 'conduit',
        floorLevel: f,
        constructionStage: 6,
        position: [dbX, largeScale ? condY : wallChaseY, dbZ],
        dimensions: [bW * 0.65, 0.025, bL * 0.55],
        rotationY: 0,
        material: largeScale
          ? 'FRLS PVC 25mm Conduit + 2.5 sqmm Cu'
          : 'Concealed In-Wall FRLS PVC 25mm Conduit + Cu Wire',
        color: '#EAB308',
        diameterMm: 25,
        concealed: !largeScale,
        routePoints: largeScale
          ? [
              [dbX, baseY + 1.75, dbZ],
              [dbX, condY, dbZ],
              [dbX, condY, cndFrontZ],
              [cndRightX, condY, cndFrontZ],
              [cndLeftX, condY, cndFrontZ],
              [cndLeftX, condY, cndRearZ],
              [cndRightX, condY, cndRearZ],
            ]
          : [
              [resMidXClear, baseY + 1.7, dbZ],
              [resMidXClear, wallChaseY, dbZ],
              [resMidXClear, wallChaseY, resSplitZ2 + 0.22],
              [resLivChaseX, wallChaseY, resSplitZ2 + 0.22],
              [resLivChaseX, wallChaseY, resFrontChaseZ],
              [swBoardX, wallChaseY, resFrontChaseZ],
              [swBoardX, baseY + 1.25, resFrontChaseZ],
              [swBoardX, wallChaseY, resFrontChaseZ],
              [resMidXClear, wallChaseY, resSplitZ + 0.22],
              [resSvcChaseX, wallChaseY, resSplitZ + 0.22],
              [resSvcChaseX, wallChaseY, resRearChaseZ],
              [resMidXClear, wallChaseY, resRearChaseZ],
            ],
      });
      const lightPts: [number, number, number][] = largeScale
        ? [
            [cndRightX, condY - 0.04, cndFrontZ],
            [cndLeftX, condY - 0.04, cndRearZ],
            [cndRightX, condY - 0.04, cndRearZ],
          ]
        : [
            [Number((bCenterX + resLivSign * bW * 0.25).toFixed(3)), condY - 0.04, Number(((resSplitZ2 + maxZ) / 2).toFixed(3))],
            [Number((bCenterX + resSvcSign * bW * 0.25).toFixed(3)), condY - 0.04, Number(((minZ + resSplitZ) / 2).toFixed(3))],
            [Number((bCenterX + resLivSign * bW * 0.25).toFixed(3)), condY - 0.04, Number(((resSplitZ + resSplitZ2) / 2).toFixed(3))],
          ];
      lightPts.forEach((lp, idx) => {
        add('MEP-LGT', {
          name: `${largeScale ? 'High-Bay LED Fixture' : 'LED Panel Light'} L${f}-${idx + 1}`,
          discipline: 'Electrical',
          category: 'light_fixture',
          floorLevel: f,
          constructionStage: 6,
          position: lp,
          dimensions: [0.35, 0.05, 0.35],
          rotationY: 0,
          material: largeScale ? '100W Industrial LED High-Bay' : '18W LED Recessed Panel',
          color: '#FEF08A',
        });
      });

      const resHalfWMod = bW / 2;
      const resStairWMod = Number(Math.min(2.05, Math.max(1.45, bW * 0.21)).toFixed(2));
      const resMaxSafeCorrMod = resHalfWMod - resStairWMod - 0.94;
      const actualResCorrW =
        resMaxSafeCorrMod >= 0.96
          ? Number(Math.min(1.42, Math.max(0.96, Math.min(resMaxSafeCorrMod, fCfg.corridorWidthM ?? resHalfWMod * 0.28))).toFixed(2))
          : 0.95;

      // 4ft LED Tube Lights in rooms & production bays
      const tubePlacements: Array<{ name: string; pos: [number, number, number]; rot: number }> = largeScale
        ? [
            { name: `Industrial Bay Twin Tube Light T${f}-1`, pos: [bCenterX - bW * 0.24, condY - 0.06, bCenterZ], rot: 0 },
            { name: `Industrial Bay Twin Tube Light T${f}-2`, pos: [bCenterX + bW * 0.24, condY - 0.06, bCenterZ], rot: 0 },
            { name: `Loading Bay Tube Light T${f}-3`, pos: [bCenterX, condY - 0.06, maxZ - 1.1], rot: 0 },
          ]
        : [
            { name: `Kitchen 4ft LED Tube Light T${f}-1`, pos: [Number((bCenterX + resSvcSign * bW * 0.25).toFixed(3)), condY - 0.05, Number(((resSplitZ + resSplitZ2) / 2).toFixed(3))], rot: 0 },
            { name: `Bedroom 4ft LED Tube Light T${f}-2`, pos: [Number((bCenterX + resSvcSign * bW * 0.2).toFixed(3)), condY - 0.05, Number((minZ + 0.35).toFixed(3))], rot: 0 },
            { name: `Dining Wall 4ft LED Tube Light T${f}-3`, pos: [Number((resLivOuterX - resLivSign * 0.24).toFixed(3)), baseY + 2.35, Number(((minZ + resSplitZ2) / 2).toFixed(3))], rot: Math.PI / 2 },
            ...(f >= 1 && (fCfg.hasCorridor ?? true)
              ? [{ name: `${f === 1 ? '1F' : f === 2 ? '2F' : `F${f}`} Corridor 4ft LED Tube Light T${f}-C`, pos: [Number((bCenterX + resLivSign * (actualResCorrW / 2)).toFixed(3)), condY - 0.05, Number(((minZ + resSplitZ2) / 2).toFixed(3))] as [number, number, number], rot: Math.PI / 2 }]
              : []),
            ...(f === 0
              ? [{ name: 'Porch / Parking 4ft LED Tube Light', pos: [Number((bCenterX + resSvcSign * bW * 0.25).toFixed(3)), condY - 0.05, Number((maxZ - 0.45).toFixed(3))] as [number, number, number], rot: 0 }]
              : []),
          ];
      for (const tb of tubePlacements) {
        add('MEP-TUB', {
          name: tb.name,
          discipline: 'Electrical',
          category: 'tube_light',
          floorLevel: f,
          constructionStage: 6,
          position: tb.pos,
          dimensions: [largeScale ? 1.5 : 1.22, 0.06, largeScale ? 0.16 : 0.08],
          rotationY: tb.rot,
          material: largeScale ? '2×20W Industrial Twin-Batten LED Tube' : '20W 4ft Polycarbonate LED Tube Light',
          color: '#FFFBEB',
        });
      }

      if (!largeScale) {
        add('MEP-FAN', {
          name: `Living BLDC Ceiling Fan F${f}-1`,
          discipline: 'Electrical',
          category: 'fan',
          floorLevel: f,
          constructionStage: 7,
          position: [Number((bCenterX + resLivSign * bW * 0.25).toFixed(3)), condY - 0.32, Number(((resSplitZ2 + maxZ) / 2).toFixed(3))],
          dimensions: [1.2, 0.3, 1.2],
          rotationY: 0,
          material: 'BLDC Copper Motor + Aluminum Blades',
          color: '#475569',
        });
        add('MEP-FAN', {
          name: `Bedroom BLDC Ceiling Fan F${f}-2`,
          discipline: 'Electrical',
          category: 'fan',
          floorLevel: f,
          constructionStage: 7,
          position: [Number((bCenterX + resSvcSign * bW * 0.25).toFixed(3)), condY - 0.32, Number(((minZ + resSplitZ) / 2 + 0.2).toFixed(3))],
          dimensions: [1.2, 0.3, 1.2],
          rotationY: 0,
          material: 'BLDC Copper Motor + Aluminum Blades',
          color: '#475569',
        });
      }
      add('MEP-SWT', {
        name: `Modular Switchboard SB-${f}`,
        discipline: 'Electrical',
        category: 'switch_socket',
        floorLevel: f,
        constructionStage: 6,
        position: [swBoardX, baseY + 1.2, swBoardZ],
        dimensions: [0.24, 0.15, 0.05],
        rotationY: Math.PI,
        material: !pkgEligible
          ? 'Industrial Polycarbonate 8-Module Plate'
          : interiorTier === 'Ultra'
            ? 'Brushed Champagne Brass 8-Module Smart Touch Switchboard'
            : interiorTier === 'Premium'
              ? 'Black Toughened Glass 8-Module Modular Switchboard'
              : 'Polycarbonate 8-Module Plate',
        color: '#F8FAFC',
      });
    }

    if (spec.includeHvac && slabCov !== 'No Intermediate Slab') {
      const ductY = Number((baseY + floorH - 0.72).toFixed(3));
      const acX = avoidGridLine(bCenterX - bW * 0.22, gridX, 0.78);

      add('MEP-AC', {
        name: largeScale ? `Cassette / Packaged AC F${f}` : `Inverter Split AC 1.5T F${f}-1`,
        discipline: 'HVAC',
        category: 'ac_unit',
        floorLevel: f,
        constructionStage: 6,
        position: [acX, baseY + 2.25, minZ + 0.42],
        dimensions: [0.95, 0.3, 0.24],
        rotationY: 0,
        material: largeScale ? '3 Ton Industrial Split/Cassette AC' : '1.5 Ton 5-Star Inverter Split AC',
        color: '#F1F5F9',
      });
      add('MEP-DCT', {
        name: `GI Supply Duct Run F${f}`,
        discipline: 'HVAC',
        category: 'duct',
        floorLevel: f,
        constructionStage: 6,
        position: [bCenterX, ductY, bCenterZ],
        dimensions: [0.35, 0.22, bL * 0.55],
        rotationY: 0,
        material: '24G Galvanized Iron Insulated Duct',
        color: '#38BDF8',
        routePoints: [
          [ductXRight, ductY, ductZRear],
          [ductXMain, ductY, ductZRear],
          [ductXMain, ductY, ductZFront],
          [ductXLeft, ductY, ductZFront],
        ],
      });
      add('MEP-DIF', {
        name: `Supply Air Diffuser D${f}-1`,
        discipline: 'HVAC',
        category: 'diffuser',
        floorLevel: f,
        constructionStage: 6,
        position: [ductXMain, ductY - 0.14, ductZFront],
        dimensions: [0.45, 0.06, 0.45],
        rotationY: 0,
        material: 'Powder Coated Aluminum 4-Way Diffuser',
        color: '#E2E8F0',
      });
    }
  }

  // ==========================================================
  // TERRACE / ROOF LEVEL (floorLevel = 99)
  // ==========================================================
  const roofY = plinthH + spec.floorsCount * floorH;
  add('STR-SLB', {
    name: industrial ? 'Industrial Roof Deck Slab' : 'Terrace RCC Roof Slab',
    discipline: 'Structural',
    category: 'slab',
    floorLevel: 99,
    constructionStage: 5,
    position: [bCenterX, roofY - slabT, bCenterZ],
    dimensions: [bW + 0.45, slabT, bL + 0.45],
    rotationY: 0,
    material: `RCC ${spec.concreteGrade} + Waterproofing`,
    color: '#CBD5E1',
    concreteGrade: spec.concreteGrade,
    rebarSpec: slabRebar,
  });

  if (spec.includeTerrace) {
    const paraH = 0.95;
    if (useCurves && !largeScale) {
      add('ARC-PRP', {
        name: 'Terrace Parapet Front Crest',
        discipline: 'Architectural',
        category: 'parapet',
        floorLevel: 99,
        constructionStage: 5,
        position: [bCenterX, roofY, maxZ + 0.1],
        dimensions: [bW + 0.25, 1.28, 0.16],
        rotationY: 0,
        shapeProfile: 'curved_crest',
        material: `${spec.wallMaterial} + Paint (${accPaint})`,
        color: accPaint,
      });
    } else {
      addWallSegment('Terrace Parapet Front', spec.wallMaterial, 99, [bCenterX, roofY, maxZ + 0.1], [bW + 0.25, paraH, 0.15], accPaint);
    }
    addWallSegment('Terrace Parapet Rear', spec.wallMaterial, 99, [bCenterX, roofY, minZ - 0.1], [bW + 0.25, paraH, 0.15], extPaint);
    addWallSegment('Terrace Parapet Left', spec.wallMaterial, 99, [minX - 0.1, roofY, bCenterZ], [0.15, paraH, bL + 0.25], extPaint);
    addWallSegment('Terrace Parapet Right', spec.wallMaterial, 99, [maxX + 0.1, roofY, bCenterZ], [0.15, paraH, bL + 0.25], extPaint);

    const resParkLeftTop = spec.residentialZones.parkingSide === 'Front-Left';
    const resStairWTop = Number(Math.min(2.05, Math.max(1.45, bW * 0.21)).toFixed(2));
    const resStairDTop = Number(Math.min(2.65, Math.max(2.05, bL * 0.26)).toFixed(2));
    const resStairXTop = Number(
      ((resParkLeftTop ? maxX - 0.14 : minX + 0.14) - (resParkLeftTop ? 1 : -1) * (resStairWTop / 2 + 0.08)).toFixed(3)
    );
    const resStairZTop = Number((minZ + 0.16 + resStairDTop / 2).toFixed(3));
    const stairTop = industrial
      ? { x: Number((maxX - indSideW * 0.5).toFixed(3)), z: Number((minZ + 1.6).toFixed(3)) }
      : hospital
        ? { x: Number((maxX - 1.35).toFixed(3)), z: Number((minZ + 1.6).toFixed(3)) }
        : largeScale
          ? zoneToCoords(floorConfigs[spec.floorsCount - 1].stairZone, minX, maxX, minZ, maxZ, 2.3, 2.9, 0.4)
          : { x: resStairXTop, z: resStairZTop };
    add('ARC-ROF', {
      name: 'Staircase Headroom Mumty',
      discipline: 'Architectural',
      category: 'roof',
      floorLevel: 99,
      constructionStage: 5,
      position: [stairTop.x, roofY, stairTop.z],
      dimensions: industrial
        ? [Number(Math.min(2.35, indSideW - 0.35).toFixed(2)), 2.45, 2.9]
        : largeScale
          ? [2.5, 2.45, 3.0]
          : [resStairWTop + 0.28, 2.45, resStairDTop + 0.24],
      rotationY: 0,
      material: spec.wallMaterial,
      color: extPaint,
    });

    if (spec.roofStyle === 'Sloped Tile') {
      add('ARC-ROF', {
        name: 'Double-Sloped Mangalore/Slate Pitched Roof',
        discipline: 'Architectural',
        category: 'roof',
        floorLevel: 99,
        constructionStage: 5,
        position: [bCenterX, roofY, bCenterZ],
        dimensions: [bW + 0.9, Math.min(2.6, Math.max(1.35, bW * 0.16)), bL + 0.9],
        rotationY: 0,
        shapeProfile: 'gable_roof',
        material: `Pitched Tile Roof (${roofPaint}) + Timber Rafters`,
        color: roofPaint,
        secondaryColor: trimPaint,
      });
    } else if (spec.roofStyle === 'Pergola Hybrid') {
      add('EXT-CNP', {
        name: 'Terrace Arched Timber/MS Pergola',
        discipline: 'Exterior',
        category: 'canopy',
        floorLevel: 99,
        constructionStage: 8,
        position: [bCenterX - bW * 0.16, roofY, maxZ - 2.2],
        dimensions: [bW * 0.5, 2.45, 3.0],
        rotationY: 0,
        shapeProfile: useCurves ? 'barrel_vault' : 'box',
        material: 'Powder Coated MS + Teak Louvers',
        color: roofPaint,
      });
    }

    if (industrial && spec.pebStructure !== false) {
      // Pre-Engineered Building (PEB) Tapered Steel Portal Frames, Z-Purlins, Galvalume Roof & Turbo Vents on ALL Industrial Models
      const pebRise = Number(Math.min(2.9, Math.max(1.65, bW * 0.13)).toFixed(2));
      for (let pf = 0; pf < gridZ.length; pf++) {
        add('STR-PEB', {
          name: `PEB Tapered Built-up Portal Frame PF-${pf + 1}`,
          discipline: 'Structural',
          category: 'peb_portal',
          floorLevel: 99,
          constructionStage: 5,
          position: [bCenterX, roofY, gridZ[pf]],
          dimensions: [bW + 0.45, pebRise, 0.34],
          rotationY: 0,
          material: `PEB Fe550 Built-Up Tapered I-Section Rafter + Haunch`,
          color: '#334155',
          steelGrade: spec.steelGrade,
        });
      }
      const purlinOffsets = [-0.42, -0.28, -0.14, 0.14, 0.28, 0.42];
      purlinOffsets.forEach((frac, idx) => {
        const px = Number((bCenterX + frac * bW).toFixed(3));
        const slopeFraction = 1 - Math.abs(frac) / 0.5;
        const py = Number((roofY + pebRise * Math.max(0.12, slopeFraction) * 0.72).toFixed(3));
        add('STR-PUR', {
          name: `PEB Cold-Formed Z-Purlin Line ZP-${idx + 1}`,
          discipline: 'Structural',
          category: 'peb_purlin',
          floorLevel: 99,
          constructionStage: 5,
          position: [px, py, bCenterZ],
          dimensions: [0.12, 0.18, bL + 0.4],
          rotationY: 0,
          material: 'Cold-Formed GI Z-Purlin 200x60x2.5mm',
          color: '#CBD5E1',
          steelGrade: spec.steelGrade,
        });
      });

      add('ARC-ROF', {
        name: useCurves ? 'PEB Curved Barrel-Vault Galvalume Roof' : 'PEB Pitched Insulated Galvalume PUF Roof',
        discipline: 'Architectural',
        category: 'roof',
        floorLevel: 99,
        constructionStage: 5,
        position: [bCenterX, roofY, bCenterZ],
        dimensions: [bW + 0.55, pebRise, bL + 0.55],
        rotationY: 0,
        shapeProfile: useCurves ? 'barrel_vault' : 'gable_roof',
        material: 'PEB Pre-Painted Galvalume PUF Insulated Panel (50mm)',
        color: roofPaint,
        secondaryColor: '#334155',
      });

      // Ridge Rotary Turbo Ventilators along PEB Crown
      for (let tv = 0; tv < 3; tv++) {
        const tvZ = Number((minZ + bL * (0.24 + tv * 0.26)).toFixed(3));
        if (Math.hypot(bCenterX - stairTop.x, tvZ - stairTop.z) < 2.2) continue;
        add('MEP-EXH', {
          name: `PEB Ridge SS Turbo Ventilator TV-${tv + 1}`,
          discipline: 'HVAC',
          category: 'exhaust',
          floorLevel: 99,
          constructionStage: 6,
          position: [bCenterX, Number((roofY + pebRise + 0.06).toFixed(3)), tvZ],
          dimensions: [0.68, 0.62, 0.68],
          rotationY: 0,
          material: 'SS-304 Wind-Driven 24" Rotary Turbo Ventilator',
          color: '#E2E8F0',
        });
      }
    } else if (useCurves && spec.roofStyle === 'Industrial Truss') {
      add('ARC-ROF', {
        name: 'Curved Barrel-Vault Steel Truss Roof',
        discipline: 'Architectural',
        category: 'roof',
        floorLevel: 99,
        constructionStage: 5,
        position: [bCenterX, roofY, bCenterZ],
        dimensions: [bW + 0.5, Math.min(3.2, Math.max(1.8, bW * 0.14)), bL + 0.5],
        rotationY: 0,
        shapeProfile: 'barrel_vault',
        material: 'Curved Pre-Painted Galvalume Sheet + Bowstring Trusses',
        color: roofPaint,
      });
    }
  }

  // ==========================================================
  // ILLUMINATED BUILDING NAMEPLATE / SIGNBOARD (Industrial, Apartment, Hospital)
  // ==========================================================
  if (
    spec.buildingType === 'Industrial Facility' ||
    spec.buildingType === 'Apartment Block' ||
    spec.buildingType === 'Hospital'
  ) {
    const isHosp = spec.buildingType === 'Hospital';
    const isInd = spec.buildingType === 'Industrial Facility';
    const signW = Number(
      (isInd
        ? Math.min(6.4, Math.max(3.6, bW * 0.42))
        : isHosp
          ? Math.min(5.8, Math.max(3.4, bW * 0.44))
          : Math.min(5.2, Math.max(3.0, bW * 0.44))
      ).toFixed(2)
    );
    const signH = isInd ? 0.78 : isHosp ? 0.72 : 0.68;
    const subtitle = isHosp
      ? 'MULTI-SPECIALITY HOSPITAL'
      : isInd
        ? 'INDUSTRIAL PLANT'
        : 'RESIDENCES';
    add('EXT-SGN', {
      name: `${spec.projectName} Front Facade Nameplate`,
      discipline: 'Exterior',
      category: 'name_board',
      floorLevel: 0,
      constructionStage: 8,
      position: [bCenterX, Number((roofY + 0.14).toFixed(3)), Number((maxZ + 0.28).toFixed(3))],
      dimensions: [signW, signH, 0.14],
      rotationY: 0,
      material: 'ACP Illuminated Fascia Frame + Backlit 3D Acrylic Lettering',
      color: isHosp ? '#0F766E' : isInd ? '#0284C7' : '#1E293B',
      notes: `${spec.projectName.toUpperCase()} | ${subtitle}`,
    });
  }

  // ==========================================================
  // DISTINCT ARCHITECTURAL FOOTPRINT & FACADE MASSING STYLES (30 Presets)
  // ==========================================================
  const parkLeftGlobal = spec.residentialZones.parkingSide === 'Front-Left';
  const livSignGlobal = parkLeftGlobal ? 1 : -1;
  const svcSignGlobal = -livSignGlobal;
  const resMainDoorXGlobal = Number((bCenterX + livSignGlobal * bW * 0.16).toFixed(3));

  if (footprintStyle === 'verandah_wrap') {
    const vColCount = !largeScale ? 2 : Math.max(4, Math.floor(bW / 2.6));
    for (let k = 0; k < vColCount; k++) {
      const vx = !largeScale
        ? k === 0
          ? Number((resMainDoorXGlobal - 0.98).toFixed(3))
          : Number((resMainDoorXGlobal + 0.98).toFixed(3))
        : minX + 0.3 + ((bW - 0.6) * k) / Math.max(1, vColCount - 1);
      add('STR-COL', {
        name: `Verandah Colonnade Pillar V-${k + 1}`,
        discipline: 'Structural',
        category: 'column',
        floorLevel: 0,
        constructionStage: 3,
        position: [vx, 0.04, maxZ + 1.35],
        dimensions: [0.24, plinthH + floorH - 0.2, 0.24],
        rotationY: 0,
        shapeProfile: 'cylindrical',
        material: `Chettinad Turned Pillar (${trimPaint})`,
        color: trimPaint,
        concreteGrade: spec.concreteGrade,
      });
    }
    add('EXT-CNP', {
      name: 'Wrap-Around Verandah Sloped Canopy',
      discipline: 'Exterior',
      category: 'canopy',
      floorLevel: 0,
      constructionStage: 8,
      position: [bCenterX, plinthH + floorH - 0.25, maxZ + 0.72],
      dimensions: [bW + 0.6, 0.22, 1.55],
      rotationY: 0,
      shapeProfile: 'gable_roof',
      material: 'Sloped Terracotta Verandah Eave',
      color: roofPaint,
    });
  } else if (footprintStyle === 'u_courtyard') {
    for (const side of [-1, 1]) {
      const wingW = Math.min(1.65, bW * 0.19);
      const wingX = bCenterX + side * (bW * 0.41);
      if (!largeScale && Math.abs(wingX - resMainDoorXGlobal) < wingW / 2 + 0.65) continue;
      if (
        !largeScale &&
        spec.includeParking &&
        spec.carParkingSlots > 0 &&
        ((spec.residentialZones.parkingSide === 'Front-Left' && side < 0) ||
          (spec.residentialZones.parkingSide === 'Front-Right' && side > 0))
      ) {
        continue;
      }
      add('ARC-WAL', {
        name: `U-Court Projecting ${side < 0 ? 'West' : 'East'} Pavilion`,
        discipline: 'Architectural',
        category: 'wall',
        floorLevel: 0,
        constructionStage: 5,
        position: [wingX, plinthH, maxZ + 1.05],
        dimensions: [wingW, floorH - slabT, 2.0],
        rotationY: 0,
        material: `${spec.wallMaterial} Pavilion Wing`,
        color: extPaint,
      });
    }
    add('EXT-GRD', {
      name: 'Central Courtyard Lawn Bed',
      discipline: 'Exterior',
      category: 'backfill',
      floorLevel: 0,
      constructionStage: 8,
      position: [bCenterX, 0.02, maxZ + 1.05],
      dimensions: [bW * 0.36, 0.08, 1.85],
      rotationY: 0,
      material: 'Courtyard Lawn & Athangudi Stepping Stones',
      color: '#16A34A',
    });
  } else if (footprintStyle === 'l_shape') {
    add('EXT-GRD', {
      name: 'L-Wing Private Lawn & Patio Deck',
      discipline: 'Exterior',
      category: 'backfill',
      floorLevel: 0,
      constructionStage: 8,
      position: [maxX - bW * 0.22, 0.02, maxZ + 1.1],
      dimensions: [bW * 0.42, 0.08, 2.0],
      rotationY: 0,
      material: 'Garden Turf & Paver Terrace',
      color: '#16A34A',
    });
    const pergW = Number((bW * 0.36).toFixed(2));
    const pergX = Number((minX + pergW / 2 + 0.18).toFixed(3));
    const pergMinX = pergX - pergW / 2;
    const pergMaxX = pergX + pergW / 2;
    const frontDoors = elements.filter((e) => e.floorLevel === 0 && e.category === 'door' && Math.abs(e.position[2] - maxZ) < 1.0);
    const hitsFrontDoor = frontDoors.some(
      (d) =>
        Math.min(pergMaxX + 0.35, d.position[0] + d.dimensions[0] / 2) -
          Math.max(pergMinX - 0.35, d.position[0] - d.dimensions[0] / 2) >
        0
    );
    const finalPergX = hitsFrontDoor ? Number((maxX - pergW / 2 - 0.18).toFixed(3)) : pergX;
    const finalPergStillHits = frontDoors.some(
      (d) =>
        Math.min(finalPergX + pergW / 2 + 0.35, d.position[0] + d.dimensions[0] / 2) -
          Math.max(finalPergX - pergW / 2 - 0.35, d.position[0] - d.dimensions[0] / 2) >
        0
    );
    add('EXT-CNP', {
      name: 'L-Shape Side Pergola Trellis',
      discipline: 'Exterior',
      category: 'canopy',
      floorLevel: 0,
      constructionStage: 8,
      position: [finalPergX, finalPergStillHits ? plinthH + 2.45 : plinthH, maxZ + 1.05],
      dimensions: [pergW, finalPergStillHits ? Math.max(0.45, floorH - 2.55) : floorH - 0.1, 2.0],
      rotationY: 0,
      shapeProfile: 'box',
      material: 'MS & Timber L-Wing Pergola',
      color: trimPaint,
    });
  } else if (footprintStyle === 'cantilever_shift' && spec.floorsCount >= 2) {
    const cantX = largeScale
      ? Number((bCenterX + bW * 0.14).toFixed(3))
      : Number((bCenterX + livSignGlobal * bW * 0.16).toFixed(3));
    const cantW = largeScale
      ? bW * 0.56
      : Number(Math.min(bW * 0.54, 4.8).toFixed(2));
    add('ARC-BAL', {
      name: 'Cantilevered Upper Sky-Box Projection',
      discipline: 'Architectural',
      category: 'balcony',
      floorLevel: 1,
      constructionStage: 4,
      position: [cantX, plinthH + floorH - slabT, maxZ + 1.05],
      dimensions: [cantW, slabT, 2.05],
      rotationY: 0,
      shapeProfile: 'box',
      material: `Cantilevered ${spec.concreteGrade} Deck + Glass Balustrade`,
      color: accPaint,
    });
  } else if (footprintStyle === 'stepped_terrace' && spec.floorsCount >= 2) {
    add('ARC-BAL', {
      name: 'Stepped Sky-Terrace Lounge Deck',
      discipline: 'Architectural',
      category: 'balcony',
      floorLevel: spec.floorsCount - 1,
      constructionStage: 4,
      position: [bCenterX, plinthH + (spec.floorsCount - 1) * floorH - slabT, maxZ + 0.95],
      dimensions: [bW * 0.88, slabT, 1.8],
      rotationY: 0,
      shapeProfile: useCurves ? 'curved_arc' : 'box',
      material: 'Stepped Sky Deck + Glass Guardrail',
      color: accPaint,
    });
  } else if (footprintStyle === 'atrium_rotunda') {
    const rotundaX = largeScale
      ? Number((bCenterX - bW * 0.28).toFixed(3))
      : Number((bCenterX + svcSignGlobal * bW * 0.28).toFixed(3));
    const rotundaW = largeScale ? Math.min(3.6, bW * 0.34) : Math.min(2.3, bW * 0.26);
    const liftAboveParking = !largeScale && spec.includeParking && spec.carParkingSlots > 0 && spec.floorsCount >= 2;
    add('ARC-BAY', {
      name: 'Grand Curved Front Atrium Rotunda',
      discipline: 'Architectural',
      category: 'wall',
      floorLevel: liftAboveParking ? 1 : 0,
      constructionStage: 5,
      position: [rotundaX, liftAboveParking ? plinthH + floorH : plinthH, maxZ + 0.9],
      dimensions: [
        rotundaW,
        liftAboveParking
          ? Math.max(floorH - 0.15, (spec.floorsCount - 1) * floorH - 0.2)
          : Math.min(floorH * 1.9, spec.floorsCount * floorH - 0.2),
        1.65,
      ],
      rotationY: 0,
      shapeProfile: 'curved_arc',
      material: 'Double-Height Curved Curtain Glass Atrium',
      color: accPaint,
    });
  }

  if (facadeStyle === 'Minimalist Glass') {
    const finX = largeScale ? bCenterX - bW * 0.28 : Number((bCenterX + svcSignGlobal * bW * 0.39).toFixed(3));
    add('EXT-LVR', {
      name: 'Architectural Mullion Curtain Fins',
      discipline: 'Exterior',
      category: 'facade_louver',
      floorLevel: 1,
      constructionStage: 8,
      position: [finX, plinthH + floorH, maxZ + 0.16],
      dimensions: [largeScale ? 1.8 : 1.05, floorH - 0.2, 0.12],
      rotationY: 0,
      material: 'Anodized Charcoal Curtain Mullions',
      color: winFramePaint,
    });
  }

  // Plumbing Risers, Overhead Tank, Underground Sump, Borewell & Septic Tank (In-Wall Concealed for Residential)
  if (spec.includePlumbing) {
    const pHalfW = plotW / 2;
    const pHalfL = plotL / 2;
    const parkLeft = spec.residentialZones.parkingSide === 'Front-Left';
    const resSvcOuterXPlm = largeScale ? minX : parkLeft ? minX : maxX;
    const resSvcInPlm = largeScale ? 1 : parkLeft ? 1 : -1;

    add('MEP-TNK', {
      name: largeScale ? 'Overhead Water Tank (5000L)' : 'Overhead Water Tank (1500L)',
      discipline: 'Plumbing',
      category: 'tank',
      floorLevel: 99,
      constructionStage: 6,
      position: [Number((resSvcOuterXPlm + resSvcInPlm * 1.25).toFixed(3)), roofY, Number((minZ + 1.25).toFixed(3))],
      dimensions: [1.4, 2.0, 1.4],
      rotationY: 0,
      shapeProfile: useCurves ? 'rounded' : 'box',
      material: 'Triple-Layer UV Food Grade HDPE + RCC Stand',
      color: '#1D4ED8',
    });

    // Underground RCC Water Sump in front utility setback
    const sumpX = largeScale
      ? -pHalfW + 2.2
      : parkLeft
        ? bCenterX + bW * 0.3
        : bCenterX - bW * 0.3;
    const sumpZ = Math.min(pHalfL - 1.15, maxZ + Math.max(0.85, frontSetback * 0.42));
    add('MEP-TNK', {
      name: largeScale ? 'Underground RCC Water Sump (20,000L)' : 'Underground RCC Water Sump (8,000L)',
      discipline: 'Plumbing',
      category: 'tank',
      floorLevel: 0,
      constructionStage: 6,
      position: [sumpX, 0, sumpZ],
      dimensions: [largeScale ? 2.4 : 1.5, 0.24, largeScale ? 1.8 : 1.2],
      rotationY: 0,
      material: 'RCC M25 Waterproofed Underground Sump w/ Manhole Cover',
      color: '#64748B',
    });

    // 6-inch Borewell Drilling, Casing & Submersible Pump Starter in front/side setback
    const boreX = largeScale
      ? pHalfW - 2.1
      : parkLeft
        ? pHalfW - 1.85
        : -pHalfW + 1.85;
    const boreZ = Math.min(pHalfL - 1.3, maxZ + Math.max(0.95, frontSetback * 0.45));
    add('MEP-BOR', {
      name: '6" Deep Borewell & Submersible Pump Assembly',
      discipline: 'Plumbing',
      category: 'borewell',
      floorLevel: 0,
      constructionStage: 6,
      position: [boreX, 0, boreZ],
      dimensions: [1.05, 1.15, 1.05],
      rotationY: 0,
      material: '150mm PVC Casing + 1.5HP Submersible Pump + Starter Panel',
      color: '#0284C7',
    });

    // 3-Chamber RCC Septic Tank in rear setback aligned near Main 110mm Soil Stack
    const sepW = largeScale ? 3.2 : 2.1;
    const sepD = Math.min(1.45, Math.max(0.85, rearSetback * 0.72));
    const sepX = largeScale
      ? Math.max(-pHalfW + sepW / 2 + 0.5, minX + sepW / 2 + 0.25)
      : Math.max(-pHalfW + sepW / 2 + 0.4, Math.min(pHalfW - sepW / 2 - 0.4, resSvcOuterXPlm + resSvcInPlm * (sepW / 2 + 0.25)));
    const sepZ = -pHalfL + sepD / 2 + 0.22;
    add('MEP-SEP', {
      name: largeScale ? 'Industrial 3-Chamber RCC Septic Tank & Soak Pit' : '3-Chamber RCC Septic Tank (4,500L)',
      discipline: 'Plumbing',
      category: 'septic_tank',
      floorLevel: 0,
      constructionStage: 6,
      position: [sepX, 0, sepZ],
      dimensions: [sepW, 0.42, sepD],
      rotationY: 0,
      material: 'RCC M25 3-Chamber Baffle Tank + CI Manhole Covers + Vent',
      color: '#94A3B8',
    });

    const riserWallX = largeScale
      ? minX - 0.32
      : Number((resSvcOuterXPlm + resSvcInPlm * 0.24).toFixed(3));
    add('MEP-PMP', {
      name: 'Monoblock Bore/Sump Pump',
      discipline: 'Plumbing',
      category: 'pump',
      floorLevel: 0,
      constructionStage: 6,
      position: largeScale ? [minX - 0.55, 0, minZ + 0.8] : [sumpX, 0.24, Math.max(maxZ + 0.45, sumpZ - 0.55)],
      dimensions: [0.45, 0.35, 0.35],
      rotationY: 0,
      material: 'Cast Iron + Copper Winding',
      color: '#047857',
    });

    // Dedicated Electric Water Lifting Motor & DOL Starter Panel on Ground Plinth (clash-verified)
    const motW = 0.68;
    const motD = 0.52;
    const motCandidates: Array<[number, number]> = largeScale
      ? [
          [minX - 1.25, minZ + 0.85],
          [-pHalfW + 1.4, maxZ + 1.0],
          [pHalfW - 1.4, maxZ + 1.0],
        ]
      : [
          [sumpX + (parkLeft ? -1.05 : 1.05), sumpZ],
          [sumpX + (parkLeft ? 1.05 : -1.05), sumpZ],
          [boreX + (boreX > 0 ? -1.0 : 1.0), boreZ],
          [parkLeft ? pHalfW - 0.85 : -pHalfW + 0.85, pHalfL - 1.15],
        ];
    const isSpotClearForEquip = (cx: number, cz: number, ew: number, ed: number) => {
      const mMinX = cx - ew / 2 - 0.12;
      const mMaxX = cx + ew / 2 + 0.12;
      const mMinZ = cz - ed / 2 - 0.12;
      const mMaxZ = cz + ed / 2 + 0.12;
      if (mMinX < -pHalfW + 0.25 || mMaxX > pHalfW - 0.25) return false;
      if (mMinZ < -pHalfL + 0.25 || mMaxZ > pHalfL - 0.28) return false;
      return !elements.some((ex) => {
        if (ex.floorLevel !== 0) return false;
        if (
          ![
            'wall',
            'footing',
            'car_parking',
            'borewell',
            'septic_tank',
            'tank',
            'pump',
            'gate',
            'compound_wall',
          ].includes(ex.category)
        ) {
          return false;
        }
        const exW = ex.dimensions[0] / 2;
        const exD = ex.dimensions[2] / 2;
        return (
          mMaxX > ex.position[0] - exW &&
          mMinX < ex.position[0] + exW &&
          mMaxZ > ex.position[2] - exD &&
          mMinZ < ex.position[2] + exD
        );
      });
    };
    const [motX, motZ] =
      motCandidates.find(([cx, cz]) => isSpotClearForEquip(cx, cz, motW, motD)) ??
      motCandidates[0];
    add('MEP-MOT', {
      name: largeScale
        ? 'Electric Water Lifting Motor (3HP 3-Phase + Starter)'
        : 'Electric Water Lifting Motor (1.5HP TEFC + DOL Starter)',
      discipline: 'Electrical',
      category: 'electric_motor',
      floorLevel: 0,
      constructionStage: 6,
      position: [Number(motX.toFixed(3)), 0, Number(motZ.toFixed(3))],
      dimensions: [motW, 0.92, motD],
      rotationY: 0,
      material: 'TEFC Copper Winding Motor + Cast-Iron Volute + DOL Starter',
      color: '#0F766E',
    });
    add('MEP-PLM', {
      name: 'Main CPVC Supply Riser',
      discipline: 'Plumbing',
      category: 'pipe_supply',
      floorLevel: 0,
      constructionStage: 6,
      position: [riserWallX, 0, minZ + 0.45],
      dimensions: [0.04, roofY + 0.6, 0.04],
      rotationY: 0,
      material: largeScale ? 'CPVC 32mm Vertical Riser' : 'Concealed In-Wall CPVC 32mm Supply Riser',
      color: '#0284C7',
      diameterMm: 32,
      concealed: !largeScale,
      routePoints: largeScale
        ? [
            [minX - 0.55, 0.25, minZ + 0.8],
            [minX - 0.32, 0.25, minZ + 0.45],
            [minX - 0.32, roofY + 0.6, minZ + 0.45],
            [minX + 1.35, roofY + 0.65, minZ + 1.35],
          ]
        : [
            [sumpX, -0.14, sumpZ],
            [riserWallX, -0.14, sumpZ],
            [riserWallX, -0.14, minZ + 0.45],
            [riserWallX, roofY + 0.45, minZ + 0.45],
            [resSvcOuterXPlm + resSvcInPlm * 1.25, roofY + 0.55, minZ + 1.25],
          ],
    });
    add('MEP-DRN', {
      name: 'Main 110mm Soil Stack & Septic Drain',
      discipline: 'Plumbing',
      category: 'pipe_drain',
      floorLevel: 0,
      constructionStage: 6,
      position: [riserWallX, 0, minZ + 0.72],
      dimensions: [0.11, roofY + 0.6, 0.11],
      rotationY: 0,
      material: largeScale ? 'UPVC SWR 110mm Stack' : 'Concealed In-Wall UPVC SWR 110mm Stack',
      color: '#EA580C',
      diameterMm: 110,
      concealed: !largeScale,
      routePoints: largeScale
        ? [
            [sepX, 0.14, sepZ],
            [minX - 0.32, 0.14, sepZ],
            [minX - 0.32, 0.14, minZ + 0.65],
            [minX - 0.32, roofY + 0.5, minZ + 0.65],
          ]
        : [
            [sepX, -0.14, sepZ],
            [riserWallX, -0.14, sepZ],
            [riserWallX, -0.14, minZ + 0.72],
            [riserWallX, roofY + 0.45, minZ + 0.72],
          ],
    });
    add('MEP-RNW', {
      name: 'Rainwater Harvesting Pipe RW-1',
      discipline: 'Plumbing',
      category: 'pipe_rain',
      floorLevel: 0,
      constructionStage: 6,
      position: [maxX + 0.3, 0, maxZ - 0.4],
      dimensions: [0.09, roofY, 0.09],
      rotationY: 0,
      material: 'UPVC 90mm Rainwater Pipe',
      color: '#0D9488',
      diameterMm: 90,
      concealed: !largeScale,
      routePoints: [
        [maxX + 0.3, roofY, maxZ - 0.4],
        [maxX + 0.3, 0.1, maxZ - 0.4],
        [maxX + 0.55, 0.1, maxZ - 0.4],
      ],
    });
  }

  // ==========================================================
  // MODULE 8: EXTERIOR DESIGN (Compound, Gate, Street Lights, Trees)
  // ==========================================================
  if (spec.includeExterior) {
    if (!largeScale) {
      const louverX = Number((bCenterX + svcSignGlobal * bW * 0.41).toFixed(3));
      add('EXT-LVR', {
        name: 'Front Teak/WPC Facade Louvers',
        discipline: 'Exterior',
        category: 'facade_louver',
        floorLevel: 1,
        constructionStage: 8,
        position: [louverX, plinthH + floorH, maxZ + 0.16],
        dimensions: [1.05, floorH - 0.2, 0.12],
        rotationY: 0,
        material: 'Exterior WPC Wood Louvers',
        color: '#92400E',
      });
    }

    const pHalfW = plotW / 2;
    const pHalfL = plotL / 2;
    const cwH = 1.65;
    add('EXT-CMP', {
      name: 'Compound Wall Rear',
      discipline: 'Exterior',
      category: 'compound_wall',
      floorLevel: 0,
      constructionStage: 8,
      position: [0, 0, -pHalfL],
      dimensions: [plotW, cwH, 0.2],
      rotationY: 0,
      material: 'Plastered Brickwork + Coping',
      color: extPaint,
    });
    add('EXT-CMP', {
      name: 'Compound Wall Left',
      discipline: 'Exterior',
      category: 'compound_wall',
      floorLevel: 0,
      constructionStage: 8,
      position: [-pHalfW, 0, 0],
      dimensions: [0.2, cwH, plotL],
      rotationY: 0,
      material: 'Plastered Brickwork + Coping',
      color: extPaint,
    });
    add('EXT-CMP', {
      name: 'Compound Wall Right',
      discipline: 'Exterior',
      category: 'compound_wall',
      floorLevel: 0,
      constructionStage: 8,
      position: [pHalfW, 0, 0],
      dimensions: [0.2, cwH, plotL],
      rotationY: 0,
      material: 'Plastered Brickwork + Coping',
      color: extPaint,
    });

    // Align Main Sliding Gate directly with driveway/shutter & split Front Compound Wall flush around gate!
    const parkLeft = spec.residentialZones.parkingSide === 'Front-Left';
    const gateW = largeScale ? Math.min(6.2, plotW * 0.34) : Math.min(4.6, plotW * 0.36);
    const preferredGateX = industrial
      ? bCenterX
      : largeScale
        ? bCenterX - bW * 0.12
        : parkLeft
          ? bCenterX - bW * 0.25
          : bCenterX + bW * 0.25;
    const gateX = Math.max(
      -pHalfW + gateW / 2 + 0.75,
      Math.min(pHalfW - gateW / 2 - 0.75, preferredGateX)
    );
    const gateMinX = gateX - gateW / 2;
    const gateMaxX = gateX + gateW / 2;
    const leftPierW = Math.max(0.4, gateMinX - -pHalfW);
    const rightPierW = Math.max(0.4, pHalfW - gateMaxX);

    add('EXT-CMP', {
      name: 'Compound Wall Front Left Pier',
      discipline: 'Exterior',
      category: 'compound_wall',
      floorLevel: 0,
      constructionStage: 8,
      position: [-pHalfW + leftPierW / 2, 0, pHalfL],
      dimensions: [leftPierW, cwH, 0.22],
      rotationY: 0,
      material: 'Stone Cladding + Brick Wall',
      color: cmpPaint,
    });
    add('EXT-CMP', {
      name: 'Compound Wall Front Right Pier',
      discipline: 'Exterior',
      category: 'compound_wall',
      floorLevel: 0,
      constructionStage: 8,
      position: [gateMaxX + rightPierW / 2, 0, pHalfL],
      dimensions: [rightPierW, cwH, 0.22],
      rotationY: 0,
      material: 'Stone Cladding + Brick Wall',
      color: cmpPaint,
    });
    add('EXT-GAT', {
      name: largeScale ? 'Industrial Heavy Sliding Gate' : 'MS Sliding Main Gate',
      discipline: 'Exterior',
      category: 'gate',
      floorLevel: 0,
      constructionStage: 8,
      position: [gateX, 0, pHalfL],
      dimensions: [gateW, 1.8, 0.24],
      rotationY: 0,
      material: 'MS Laser-Cut CNC + Teak Slats + Gate Pillars',
      color: '#1E293B',
    });

    if (spec.includeElectrical) {
      const ebX =
        rightPierW >= leftPierW
          ? Math.min(pHalfW - 0.55, gateMaxX + Math.min(0.65, rightPierW * 0.45))
          : Math.max(-pHalfW + 0.55, gateMinX - Math.min(0.65, leftPierW * 0.45));
      const ebZ = pHalfL - 0.42;
      add('MEP-EBM', {
        name: largeScale
          ? 'EB HT/3-Phase Service Meter Board & Pillar'
          : 'EB 3-Phase Digital Service Meter Board & Pillar',
        discipline: 'Electrical',
        category: 'eb_meter',
        floorLevel: 0,
        constructionStage: 6,
        position: [Number(ebX.toFixed(3)), 0, Number(ebZ.toFixed(3))],
        dimensions: [0.56, 1.55, 0.34],
        rotationY: 0,
        material: 'TANGEDCO IP65 CRCA Enclosure + 3-Phase kWh Meter + 63A HRC Cutout',
        color: '#334155',
      });
    }

    if (spec.includeParking && spec.carParkingSlots > 0 && !largeScale) {
      const bayMinX = (parkLeft ? minX : bCenterX) + extWallT / 2 + 0.2;
      const bayMaxX = (parkLeft ? bCenterX : maxX) - extWallT / 2 - 0.2;
      const bayW = Math.max(1.9, bayMaxX - bayMinX);
      const bayCenterX = (bayMinX + bayMaxX) / 2;
      const porchEntryWall = elements.find(
        (e) => e.floorLevel === 0 && e.name === 'Porch Entry Wall F0'
      );
      const porchBackZ = porchEntryWall
        ? porchEntryWall.position[2] + porchEntryWall.dimensions[2] / 2
        : maxZ - bL * 0.26;
      const availableCarDepth = Math.max(3.6, pHalfL - 0.35 - (porchBackZ + 0.22));
      const carD = Number(Math.min(4.1, availableCarDepth).toFixed(2));
      const slots = Math.min(2, spec.carParkingSlots);
      const carW = Number(
        (slots === 1 ? Math.min(1.85, bayW - 0.16) : Math.min(1.82, Math.max(1.48, (bayW - 0.56) / 2))).toFixed(2)
      );
      const carZ = Number(
        Math.min(
          pHalfL - carD / 2 - 0.35,
          Math.max(porchBackZ + carD / 2 + 0.24, maxZ - 1.0)
        ).toFixed(3)
      );

      for (let c = 0; c < slots; c++) {
        let cx = bayCenterX;
        let cz = carZ;
        if (slots === 2) {
          if (bayW >= carW * 2 + 0.44) {
            // Two cars fit cleanly side-by-side strictly inside the open porch bay
            const sideGap = (bayW - carW * 2) / 3;
            cx = c === 0 ? bayMinX + sideGap + carW / 2 : bayMaxX - sideGap - carW / 2;
            // Keep Car #1 as close to gateX as allowed inside the bay
            if (c === 0 && Math.abs(cx - gateX) > 0.32 && bayW >= carW * 2 + 0.28) {
              const innerDir = parkLeft ? 1 : -1;
              const ideal1 = Math.max(bayMinX + carW / 2 + 0.08, Math.min(bayMaxX - carW / 2 - 0.08, gateX));
              const cand2 = ideal1 + innerDir * (carW + 0.26);
              if (cand2 - carW / 2 >= bayMinX + 0.04 && cand2 + carW / 2 <= bayMaxX - 0.04) {
                cx = ideal1;
              }
            }
          } else {
            // Narrow porch: Car #1 stays aligned with gate inside bay, Car #2 shifts outward/tandem clear of divider wall
            const outDir = parkLeft ? -1 : 1;
            if (c === 1) {
              const outCandX = bayCenterX + outDir * (carW + 0.26);
              const tandemZ = carZ + carD + 0.35;
              if (outCandX - carW / 2 >= -pHalfW + 0.32 && outCandX + carW / 2 <= pHalfW - 0.32) {
                cx = outCandX;
              } else if (tandemZ + carD / 2 <= pHalfL - 0.28) {
                cz = tandemZ;
              } else {
                const gap = Math.max(0.14, (bayW - carW * 2) / 3);
                cx = bayCenterX + outDir * (carW / 2 + gap / 2);
              }
            }
          }
        }
        add('EXT-PRK', {
          name: `Parked Car #${c + 1}`,
          discipline: 'Exterior',
          category: 'car_parking',
          floorLevel: 0,
          constructionStage: 8,
          position: [Number(cx.toFixed(3)), 0.04, Number(cz.toFixed(3))],
          dimensions: [carW, 1.55, carD],
          rotationY: 0,
          material: 'Vehicle Reference Volume',
          color: c === 0 ? '#2563EB' : '#475569',
        });
      }
    }

    // Street Lights along Front Road Verge (and Gate approach)
    const stPositions = largeScale
      ? [-pHalfW - 1.5, -pHalfW * 0.45, pHalfW * 0.45, pHalfW + 1.5]
      : [-pHalfW - 1.2, 0.4, pHalfW + 1.2];
    stPositions.forEach((sx, idx) => {
      add('EXT-STL', {
        name: `Street LED Lamp Post SL-${idx + 1}`,
        discipline: 'Exterior',
        category: 'street_light',
        floorLevel: 0,
        constructionStage: 8,
        position: [sx, 0, pHalfL + 1.35],
        dimensions: [0.65, 5.2, 0.65],
        rotationY: 0,
        material: 'Octagonal GI Pole + 60W Cob LED Street Luminaire',
        color: '#334155',
      });
    });

    // Rich Courtyard & Roadside Avenue Trees (validated clear of every bathroom, room, slab, and wall)
    const treeExclusionBoxes: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }> = [];
    for (const rm of rooms) {
      treeExclusionBoxes.push({
        minX: rm.x - rm.width / 2,
        maxX: rm.x + rm.width / 2,
        minZ: rm.z - rm.depth / 2,
        maxZ: rm.z + rm.depth / 2,
      });
    }
    for (const el of elements) {
      if (
        el.category === 'wall' ||
        el.category === 'aerocon_panel' ||
        el.category === 'slab' ||
        el.category === 'balcony' ||
        el.category === 'canopy' ||
        el.category === 'toilet' ||
        el.category === 'car_parking' ||
        el.category === 'industrial_machine' ||
        el.category === 'gate' ||
        el.category === 'stair'
      ) {
        treeExclusionBoxes.push({
          minX: el.position[0] - el.dimensions[0] / 2,
          maxX: el.position[0] + el.dimensions[0] / 2,
          minZ: el.position[2] - el.dimensions[2] / 2,
          maxZ: el.position[2] + el.dimensions[2] / 2,
        });
      }
    }

    const placedTrees: Array<{ x: number; z: number; r: number }> = [];
    const isTreeSpotClear = (tx: number, tz: number, treeW: number): boolean => {
      const canopyR = treeW * 0.56 + 0.42;
      const hitsBuilding = treeExclusionBoxes.some(
        (b) =>
          tx + canopyR > b.minX &&
          tx - canopyR < b.maxX &&
          tz + canopyR > b.minZ &&
          tz - canopyR < b.maxZ
      );
      if (hitsBuilding) return false;
      const inPlotX = Math.abs(tx) <= pHalfW + 0.25;
      const inPlotZ = Math.abs(tz) <= pHalfL + 0.25;
      if (inPlotX && inPlotZ) {
        if (Math.abs(tx) > pHalfW - 0.55 || Math.abs(tz) > pHalfL - 0.55) return false;
      } else {
        const outClearX = Math.abs(tx) >= pHalfW + canopyR * 0.85;
        const outClearZ = Math.abs(tz) >= pHalfL + canopyR * 0.85;
        if (!outClearX && !outClearZ) return false;
      }
      return !placedTrees.some((pt) => Math.hypot(tx - pt.x, tz - pt.z) < pt.r + canopyR * 0.75);
    };

    const resolveTreeSpot = (
      preferred: [number, number, number],
      treeW: number
    ): [number, number, number] => {
      const canopyR = treeW * 0.56 + 0.45;
      const candidates: Array<[number, number, number]> = [
        preferred,
        [pHalfW - canopyR - 0.25, 0, pHalfL - canopyR - 0.25],
        [-pHalfW + canopyR + 0.25, 0, pHalfL - canopyR - 0.25],
        [pHalfW + canopyR + 0.75, 0, pHalfL * 0.35],
        [-pHalfW - canopyR - 0.75, 0, -pHalfL * 0.45],
        [-pHalfW - canopyR - 0.75, 0, pHalfL * 0.2],
        [pHalfW + canopyR + 0.75, 0, -pHalfL * 0.45],
        [-pHalfW - 2.6, 0, pHalfL + 1.5],
        [pHalfW + 2.6, 0, pHalfL + 1.5],
        [0, 0, -pHalfL - canopyR - 0.9],
      ];
      for (const cand of candidates) {
        if (isTreeSpotClear(cand[0], cand[2], treeW)) {
          return [Number(cand[0].toFixed(3)), cand[1], Number(cand[2].toFixed(3))];
        }
      }
      // Guaranteed outside-plot green belt fallback
      const signX = preferred[0] >= 0 ? 1 : -1;
      const fx = Number((signX * (pHalfW + canopyR + 1.1)).toFixed(3));
      const fz = Number(preferred[2].toFixed(3));
      return [fx, preferred[1], fz];
    };

    const treeSpecs: Array<{ name: string; pos: [number, number, number]; w: number; h: number; col: string }> = [
      { name: 'Neem Courtyard Tree', pos: [pHalfW - 1.35, 0, pHalfL - 1.35], w: 2.0, h: 4.4, col: '#15803D' },
      { name: 'Garden Ashoka Tree', pos: [-pHalfW - 1.65, 0, -pHalfL * 0.45], w: 1.8, h: 4.2, col: '#166534' },
      { name: 'Roadside Avenue Gulmohar Tree #1', pos: [-pHalfW - 2.6, 0, pHalfL + 1.35], w: 2.5, h: 4.9, col: '#15803D' },
      { name: 'Roadside Avenue Pongamia Tree #2', pos: [pHalfW + 2.6, 0, pHalfL + 1.35], w: 2.4, h: 4.7, col: '#166534' },
      ...(largeScale
        ? [
            { name: 'Perimeter Green Belt Tree #3', pos: [-pHalfW - 2.1, 0, -pHalfL * 0.2] as [number, number, number], w: 2.6, h: 5.1, col: '#15803D' },
            { name: 'Perimeter Green Belt Tree #4', pos: [pHalfW + 2.1, 0, pHalfL * 0.15] as [number, number, number], w: 2.5, h: 4.8, col: '#166534' },
          ]
        : []),
    ];
    for (const tr of treeSpecs) {
      const safePos = resolveTreeSpot(tr.pos, tr.w);
      placedTrees.push({ x: safePos[0], z: safePos[2], r: tr.w * 0.56 + 0.42 });
      add('EXT-TRE', {
        name: tr.name,
        discipline: 'Exterior',
        category: 'tree',
        floorLevel: 0,
        constructionStage: 8,
        position: safePos,
        dimensions: [tr.w, tr.h, tr.w],
        rotationY: 0,
        material: 'Landscaping Foliage',
        color: tr.col,
      });
    }
  }

  const version = prevVersion + 1;
  const savedAt = new Date().toISOString();
  const historyEntry = {
    version,
    savedAt,
    note,
    spec,
    elementCount: elements.length,
  };

  // Guarantee strictly unique room IDs across every floor and room instance
  const seenRoomIds = new Set<string>();
  for (const rm of rooms) {
    let candidate = rm.id;
    let suffix = 2;
    while (seenRoomIds.has(candidate)) {
      candidate = `${rm.id}-${suffix}`;
      suffix += 1;
    }
    rm.id = candidate;
    seenRoomIds.add(candidate);
  }

  // ==========================================================
  // V2 FALSE CEILING & ARCHITECTURAL ELEVATION UPGRADE PASS
  // Applied uniformly across all 30 existing presets & 6 Real New Houses
  // ==========================================================
  {
    const ceilingV2 = resolveCeilingStyle(spec);
    const elevV2 = resolveElevationStyle(spec);
    const cMeta = getCeilingStyleMeta(ceilingV2);
    const eMeta = getElevationStyleMeta(elevV2);

    // 1. Upgrade every existing ceiling_pop to its v2 false ceiling style
    for (const el of elements) {
      if (el.category !== 'ceiling_pop') continue;
      const oldH = el.dimensions[1];
      const nextH = Number(Math.max(oldH, 0.14).toFixed(3));
      const deltaH = nextH - oldH;
      el.dimensions = [el.dimensions[0], nextH, el.dimensions[2]];
      el.position = [el.position[0], Number((el.position[1] - deltaH).toFixed(3)), el.position[2]];
      if (!el.material.startsWith(cMeta.label)) {
        el.material = `${cMeta.label} — ${el.material}`;
      }
      el.notes = tagCeilingNotes(el.notes, ceilingV2);
      if (ceilingV2 === 'slat_baffle') el.color = '#334155';
      else if (ceilingV2 === 'vaulted_rafter') el.color = '#F5EFE6';
      else if (ceilingV2 === 'acoustic_baffle') el.color = '#E2E8F0';
      else if (ceilingV2 === 'curved_wave') el.color = '#F8FAFC';
    }

    // 2. Tag every existing facade_louver with its v2 elevation style
    for (const el of elements) {
      if (el.category !== 'facade_louver') continue;
      if (!el.material.startsWith(eMeta.label)) {
        el.material = `${eMeta.label} — ${el.material}`;
      }
      el.notes = tagElevationNotes(el.notes, elevV2);
    }

    // 3. Helpers to guarantee zero obstruction of doors & windows on the same floor
    const trackedDoors = elements.filter((e) => e.category === 'door');
    const trackedWindows = elements.filter((e) => e.category === 'window');
    const isOpeningClear = (
      floorLvl: number,
      cx: number,
      cw: number,
      cz: number,
      cd: number,
      checkWindows: boolean
    ): boolean => {
      for (const dr of trackedDoors) {
        if (dr.floorLevel !== floorLvl) continue;
        const ox =
          Math.min(dr.position[0] + dr.dimensions[0] / 2 + 0.24, cx + cw / 2) -
          Math.max(dr.position[0] - dr.dimensions[0] / 2 - 0.24, cx - cw / 2);
        const oz =
          Math.min(dr.position[2] + dr.dimensions[2] / 2 + 0.54, cz + cd / 2) -
          Math.max(dr.position[2] - dr.dimensions[2] / 2 - 0.54, cz - cd / 2);
        if (ox > 0.01 && oz > 0.01) return false;
      }
      if (checkWindows) {
        for (const wn of trackedWindows) {
          if (wn.floorLevel !== floorLvl) continue;
          const ox =
            Math.min(wn.position[0] + wn.dimensions[0] / 2 + 0.14, cx + cw / 2) -
            Math.max(wn.position[0] - wn.dimensions[0] / 2 - 0.14, cx - cw / 2);
          const oz =
            Math.min(wn.position[2] + wn.dimensions[2] / 2 + 0.42, cz + cd / 2) -
            Math.max(wn.position[2] - wn.dimensions[2] / 2 - 0.42, cz - cd / 2);
          if (ox > 0.01 && oz > 0.01) return false;
        }
      }
      return true;
    };

    // Anchor strictly to the building's true rectangular exterior wall face (never rotated bays or pavilions)
    const eMinX = minX;
    const eMaxX = maxX;
    const eMaxZ = maxZ;
    const eMinZ = minZ;
    const eWidth = Math.max(4.0, eMaxX - eMinX);
    const eCenterX = (eMinX + eMaxX) / 2;

    const elevPalette: Record<typeof elevV2, { primary: string; trim: string }> = {
      fluted_brise_soleil: { primary: '#92400E', trim: '#1E293B' },
      floating_frame_portal: { primary: accPaint || '#334155', trim: '#0F172A' },
      heritage_jaali_arch: { primary: '#B45339', trim: '#78350F' },
      diagonal_kinetic_fins: { primary: winFramePaint || '#1E293B', trim: '#475569' },
      curtain_diagrid_glass: { primary: '#0F172A', trim: '#38BDF8' },
      tropical_breezeblock: { primary: '#C2410C', trim: '#7C2D12' },
    };
    const eColors = elevPalette[elevV2];

    if (spec.includeExterior) {
      // A. Add front-elevation vertical architectural feature screen flush on the main facade wall
      const upperFloor = spec.floorsCount >= 2 ? 1 : 0;
      const featureH = Number(Math.max(1.75, floorH - 0.36).toFixed(2));
      const featureY = Number((plinthH + upperFloor * floorH + 0.06).toFixed(3));
      const featureW = Number(Math.min(1.65, Math.max(1.05, eWidth * 0.17)).toFixed(2));
      const featureD = elevV2 === 'floating_frame_portal' ? 0.3 : elevV2 === 'tropical_breezeblock' ? 0.24 : 0.18;
      const featureZ = Number((eMaxZ + 0.08 + featureD / 2).toFixed(3));

      const existingFrontLouvers = elements.filter(
        (e) => e.category === 'facade_louver' && Math.abs(e.position[2] - eMaxZ) < 1.0
      );
      const candXs = [
        eMinX + featureW * 0.52 + 0.08,
        eMaxX - featureW * 0.52 - 0.08,
        eCenterX + eWidth * 0.31,
        eCenterX - eWidth * 0.31,
      ];
      let addedFeature = false;
      for (const cx of candXs) {
        const rx = Number(cx.toFixed(3));
        const tooCloseToExisting = existingFrontLouvers.some(
          (l) => Math.abs(l.position[0] - rx) < featureW * 0.9 && l.floorLevel === upperFloor
        );
        if (tooCloseToExisting) continue;
        if (!isOpeningClear(upperFloor, rx, featureW, featureZ, featureD, true)) continue;
        add('EXT-ELV', {
          name: `V2 Elevation Feature — ${eMeta.shortLabel}`,
          discipline: 'Exterior',
          category: 'facade_louver',
          floorLevel: upperFloor,
          constructionStage: 8,
          position: [rx, featureY, featureZ],
          dimensions: [featureW, featureH, featureD],
          rotationY: 0,
          material: `${eMeta.label} — Architectural Elevation Assembly`,
          color: eColors.primary,
          notes: tagElevationNotes(`v2_feature_panel`, elevV2),
        });
        addedFeature = true;
        break;
      }

      // B. Sleek horizontal eyebrow cornice bands flush with the true front facade slab edges
      const bandW = Number((eWidth + 0.16).toFixed(2));
      const bandD = elevV2 === 'floating_frame_portal' ? 0.52 : 0.38;
      const bandLevels = spec.floorsCount >= 2 ? [1, Math.min(spec.floorsCount, 2)] : [1];
      const uniqLevels = Array.from(new Set(bandLevels)).filter((lvl) => lvl <= spec.floorsCount);
      for (const lvl of uniqLevels) {
        const bandY = Number((plinthH + lvl * floorH - 0.16).toFixed(3));
        add('EXT-ELV', {
          name: `V2 Elevation Cornice Band F${lvl} (${eMeta.shortLabel})`,
          discipline: 'Exterior',
          category: 'canopy',
          floorLevel: Math.max(0, lvl - 1),
          constructionStage: 8,
          position: [Number(eCenterX.toFixed(3)), bandY, Number((eMaxZ + bandD / 2 + 0.04).toFixed(3))],
          dimensions: [bandW, 0.2, bandD],
          rotationY: 0,
          material: `${eMeta.label} — Cantilevered Facade Cornice & LED Soffit`,
          color: eColors.trim,
          notes: tagElevationNotes('v2_cornice_band', elevV2),
        });
      }

      // C. Side elevation privacy screen strictly flush against right/left exterior wall & clear of windows
      if (!largeScale && addedFeature) {
        const sideH = Number(Math.max(1.6, floorH - 0.42).toFixed(2));
        const sideY = Number((plinthH + upperFloor * floorH + 0.1).toFixed(3));
        const sideCandidatesZ = [
          eMaxZ - 1.6,
          eMinZ + (eMaxZ - eMinZ) * 0.72,
          eMinZ + (eMaxZ - eMinZ) * 0.26,
        ];
        const sideX = Number((eMaxX + 0.14).toFixed(3));
        for (const szRaw of sideCandidatesZ) {
          const sideZ = Number(szRaw.toFixed(3));
          // Avoid overlapping any curved side rotunda bay
          const hitsBay = elements.some(
            (e) =>
              e.name.toLowerCase().includes('rotunda bay') &&
              e.floorLevel === upperFloor &&
              Math.abs(e.position[2] - sideZ) < 2.2
          );
          if (hitsBay) continue;
          if (!isOpeningClear(upperFloor, sideX, 0.36, sideZ, 1.35, true)) continue;
          add('EXT-ELV', {
            name: `V2 Side Elevation Screen — ${eMeta.shortLabel}`,
            discipline: 'Exterior',
            category: 'facade_louver',
            floorLevel: upperFloor,
            constructionStage: 8,
            position: [sideX, sideY, sideZ],
            dimensions: [1.3, sideH, 0.18],
            rotationY: Math.PI / 2,
            material: `${eMeta.label} — Side Facade Privacy Screen`,
            color: eColors.primary,
            notes: tagElevationNotes('v2_side_screen', elevV2),
          });
          break;
        }
      }
    }
  }

  applyResidentialShowcasePass({
    spec,
    elements,
    rooms,
    minX,
    maxX,
    minZ,
    maxZ,
    plinthH,
    floorH,
    add,
  });

  applyElevationModelsAndLightingPass({
    spec,
    elements,
    minX,
    maxX,
    minZ,
    maxZ,
    plinthH,
    floorH,
    pHalfW: plotW / 2,
    pHalfL: plotL / 2,
    add,
  });

  carveStairwellSlabCutouts(elements, spec.floorsCount, spec.includeTerrace);

  return {
    id: existingId ?? `PRJ-${Date.now().toString(36).toUpperCase()}`,
    version,
    updatedAt: savedAt,
    spec,
    elements,
    rooms,
    history: [...prevHistory, historyEntry].slice(-15),
  };
}
