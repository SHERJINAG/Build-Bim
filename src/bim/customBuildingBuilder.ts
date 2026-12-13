import type {
  BuildingType,
  CustomFloorPlan,
  CustomOpeningItem,
  CustomRoomKind,
  CustomRoomRect,
  DesignPackageTier,
  FootprintStyle,
  ProjectSpec,
  RoofStyle,
  WallMaterialType,
} from './types';

export type CustomRoomWing = 'auto' | 'left' | 'right';

export interface CustomProgramRoom {
  id: string;
  label: string;
  kind: CustomRoomKind;
  wing: CustomRoomWing;
  targetDepthM: number;
  targetWidthM?: number;
}

export interface CustomProgramFloor {
  floorLevel: number;
  includeCorridor: boolean;
  corridorLabel: string;
  corridorWidthM: number;
  rooms: CustomProgramRoom[];
}

export type CustomBuildingArchetype =
  | 'house_corridors'
  | 'mixed_use'
  | 'clinic_ward'
  | 'blank_shell';

export interface CustomBuildingProgram {
  projectName: string;
  location: string;
  buildingType: BuildingType;
  plotWidthM: number;
  plotLengthM: number;
  floorHeightM: number;
  footprintStyle: FootprintStyle;
  roofStyle: RoofStyle;
  wallMaterial: WallMaterialType;
  concreteGrade: 'M20' | 'M25' | 'M30';
  steelGrade: 'Fe500' | 'Fe550';
  interiorTier: DesignPackageTier;
  exteriorTier: DesignPackageTier;
  coverageRatio: number; // 0.58 .. 0.86 of plot width
  floors: CustomProgramFloor[];
}

function snapQ(val: number): number {
  return Number((Math.round(val * 4) / 4).toFixed(2));
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function createCustomProgramPreset(
  archetype: CustomBuildingArchetype,
  plotWidthM = 12.19,
  plotLengthM = 18.29
): CustomBuildingProgram {
  if (archetype === 'mixed_use') {
    return {
      projectName: 'Custom Commercial & Residence G+2 Building',
      location: 'Coimbatore, Tamil Nadu',
      buildingType: 'Commercial Complex',
      plotWidthM,
      plotLengthM,
      floorHeightM: 3.3,
      footprintStyle: 'cantilever_shift',
      roofStyle: 'Flat Terrace',
      wallMaterial: 'AAC Block',
      concreteGrade: 'M25',
      steelGrade: 'Fe500',
      interiorTier: 'Premium',
      exteriorTier: 'Premium',
      coverageRatio: 0.8,
      floors: [
        {
          floorLevel: 0,
          includeCorridor: false,
          corridorLabel: 'GF Central Passage',
          corridorWidthM: 1.5,
          rooms: [
            { id: 'c-gf-1', label: 'Showroom / Retail Hall', kind: 'office', wing: 'right', targetDepthM: 5.2 },
            { id: 'c-gf-2', label: 'Customer Lobby & Reception', kind: 'living', wing: 'right', targetDepthM: 3.4 },
            { id: 'c-gf-3', label: 'Parking & Dispatch Bay', kind: 'parking', wing: 'left', targetDepthM: 4.5 },
            { id: 'c-gf-4', label: 'Store & Utility Room', kind: 'utility', wing: 'left', targetDepthM: 3.0 },
            { id: 'c-gf-5', label: 'Staff Washroom', kind: 'bathroom', wing: 'left', targetDepthM: 2.0 },
          ],
        },
        {
          floorLevel: 1,
          includeCorridor: true,
          corridorLabel: '1F Central Office Corridor',
          corridorWidthM: 1.6,
          rooms: [
            { id: 'c-f1-1', label: 'Workstation Bay 1F', kind: 'office', wing: 'left', targetDepthM: 4.6 },
            { id: 'c-f1-2', label: 'Conference & Study Room', kind: 'study', wing: 'left', targetDepthM: 3.4 },
            { id: 'c-f1-3', label: '1F Restroom', kind: 'bathroom', wing: 'left', targetDepthM: 2.0 },
            { id: 'c-f1-4', label: 'Executive Cabin 1F', kind: 'office', wing: 'right', targetDepthM: 4.2 },
            { id: 'c-f1-5', label: 'Pantry & Lounge 1F', kind: 'dining', wing: 'right', targetDepthM: 3.4 },
            { id: 'c-f1-6', label: 'Front Balcony 1F', kind: 'balcony', wing: 'right', targetDepthM: 1.6 },
          ],
        },
        {
          floorLevel: 2,
          includeCorridor: true,
          corridorLabel: '2F Residence Corridor',
          corridorWidthM: 1.4,
          rooms: [
            { id: 'c-f2-1', label: 'Owner Bedroom 1', kind: 'bedroom', wing: 'left', targetDepthM: 4.2 },
            { id: 'c-f2-2', label: 'Modular Kitchen 2F', kind: 'kitchen', wing: 'left', targetDepthM: 3.4 },
            { id: 'c-f2-3', label: 'Common Bath 2F', kind: 'bathroom', wing: 'left', targetDepthM: 2.0 },
            { id: 'c-f2-4', label: 'Owner Bedroom 2', kind: 'bedroom', wing: 'right', targetDepthM: 4.0 },
            { id: 'c-f2-5', label: 'Family Living 2F', kind: 'living', wing: 'right', targetDepthM: 4.2 },
            { id: 'c-f2-6', label: 'Front Balcony 2F', kind: 'balcony', wing: 'right', targetDepthM: 1.6 },
          ],
        },
      ],
    };
  }

  if (archetype === 'clinic_ward') {
    return {
      projectName: 'Custom Diagnostic Clinic & Ward Building (G+2)',
      location: 'Madurai, Tamil Nadu',
      buildingType: 'Hospital',
      plotWidthM,
      plotLengthM,
      floorHeightM: 3.5,
      footprintStyle: 'rect',
      roofStyle: 'Flat Terrace',
      wallMaterial: 'AAC Block',
      concreteGrade: 'M30',
      steelGrade: 'Fe550',
      interiorTier: 'Premium',
      exteriorTier: 'Premium',
      coverageRatio: 0.8,
      floors: [
        {
          floorLevel: 0,
          includeCorridor: true,
          corridorLabel: 'GF OPD Corridor',
          corridorWidthM: 1.8,
          rooms: [
            { id: 'h-gf-1', label: 'OPD Reception & Waiting', kind: 'living', wing: 'right', targetDepthM: 4.5 },
            { id: 'h-gf-2', label: 'Consultation Cabin 1', kind: 'office', wing: 'left', targetDepthM: 3.8 },
            { id: 'h-gf-3', label: 'Pharmacy & Utility', kind: 'utility', wing: 'left', targetDepthM: 3.2 },
            { id: 'h-gf-4', label: 'OPD Washroom', kind: 'bathroom', wing: 'left', targetDepthM: 2.1 },
            { id: 'h-gf-5', label: 'Ambulance Bay / Parking', kind: 'parking', wing: 'right', targetDepthM: 4.0 },
          ],
        },
        {
          floorLevel: 1,
          includeCorridor: true,
          corridorLabel: '1F Ward & Diagnostics Corridor',
          corridorWidthM: 1.8,
          rooms: [
            { id: 'h-f1-1', label: 'General Ward 1F', kind: 'ward', wing: 'left', targetDepthM: 4.8 },
            { id: 'h-f1-2', label: 'Doctor Duty Room 1F', kind: 'office', wing: 'left', targetDepthM: 3.2 },
            { id: 'h-f1-3', label: 'Ward Toilet 1F', kind: 'bathroom', wing: 'left', targetDepthM: 2.0 },
            { id: 'h-f1-4', label: 'Lab & Scan Suite 1F', kind: 'ward', wing: 'right', targetDepthM: 4.2 },
            { id: 'h-f1-5', label: 'Nursing Station 1F', kind: 'study', wing: 'right', targetDepthM: 3.4 },
          ],
        },
        {
          floorLevel: 2,
          includeCorridor: true,
          corridorLabel: '2F Private Suites & ICU Corridor',
          corridorWidthM: 1.8,
          rooms: [
            { id: 'h-f2-1', label: 'ICU & Recovery Ward 2F', kind: 'ward', wing: 'left', targetDepthM: 5.0 },
            { id: 'h-f2-2', label: 'Private Suite 2F-A', kind: 'bedroom', wing: 'left', targetDepthM: 3.4 },
            { id: 'h-f2-3', label: 'Suite Toilet 2F', kind: 'bathroom', wing: 'left', targetDepthM: 2.0 },
            { id: 'h-f2-4', label: 'Private Suite 2F-B', kind: 'bedroom', wing: 'right', targetDepthM: 4.2 },
            { id: 'h-f2-5', label: 'Doctor Lounge 2F', kind: 'living', wing: 'right', targetDepthM: 3.6 },
            { id: 'h-f2-6', label: 'Balcony Recovery Deck 2F', kind: 'balcony', wing: 'right', targetDepthM: 1.5 },
          ],
        },
      ],
    };
  }

  if (archetype === 'blank_shell') {
    return {
      projectName: 'My Blank Custom G+2 Building',
      location: 'Chennai, Tamil Nadu',
      buildingType: 'Residential House',
      plotWidthM,
      plotLengthM,
      floorHeightM: 3.1,
      footprintStyle: 'rect',
      roofStyle: 'Flat Terrace',
      wallMaterial: 'Clay Brick',
      concreteGrade: 'M25',
      steelGrade: 'Fe500',
      interiorTier: 'Normal',
      exteriorTier: 'Normal',
      coverageRatio: 0.78,
      floors: [
        {
          floorLevel: 0,
          includeCorridor: false,
          corridorLabel: 'GF Hallway',
          corridorWidthM: 1.35,
          rooms: [
            { id: 'b-gf-1', label: 'Main Living Hall', kind: 'living', wing: 'right', targetDepthM: 4.5 },
            { id: 'b-gf-2', label: 'Modular Kitchen', kind: 'kitchen', wing: 'left', targetDepthM: 3.8 },
            { id: 'b-gf-3', label: 'Common Bath GF', kind: 'bathroom', wing: 'left', targetDepthM: 2.2 },
          ],
        },
        {
          floorLevel: 1,
          includeCorridor: true,
          corridorLabel: '1F Corridor',
          corridorWidthM: 1.35,
          rooms: [
            { id: 'b-f1-1', label: 'Bedroom 1F', kind: 'bedroom', wing: 'left', targetDepthM: 4.2 },
            { id: 'b-f1-2', label: 'Bathroom 1F', kind: 'bathroom', wing: 'left', targetDepthM: 2.0 },
            { id: 'b-f1-3', label: 'Lounge 1F', kind: 'living', wing: 'right', targetDepthM: 4.2 },
          ],
        },
        {
          floorLevel: 2,
          includeCorridor: true,
          corridorLabel: '2F Corridor',
          corridorWidthM: 1.35,
          rooms: [
            { id: 'b-f2-1', label: 'Bedroom 2F', kind: 'bedroom', wing: 'left', targetDepthM: 4.2 },
            { id: 'b-f2-2', label: 'Bathroom 2F', kind: 'bathroom', wing: 'left', targetDepthM: 2.0 },
            { id: 'b-f2-3', label: 'Study & Lounge 2F', kind: 'study', wing: 'right', targetDepthM: 4.2 },
          ],
        },
      ],
    };
  }

  // Default: 'house_corridors' — Custom G+2 House with explicit 1F & 2F Corridors
  return {
    projectName: 'My Custom G+2 Residence with 1F & 2F Corridors',
    location: 'Chennai, Tamil Nadu',
    buildingType: 'Modern Villa',
    plotWidthM,
    plotLengthM,
    floorHeightM: 3.1,
    footprintStyle: 'rect',
    roofStyle: 'Pergola Hybrid',
    wallMaterial: 'Clay Brick',
    concreteGrade: 'M25',
    steelGrade: 'Fe500',
    interiorTier: 'Premium',
    exteriorTier: 'Premium',
    coverageRatio: 0.78,
    floors: [
      {
        floorLevel: 0,
        includeCorridor: false,
        corridorLabel: 'GF Passage',
        corridorWidthM: 1.35,
        rooms: [
          { id: 'r-gf-1', label: 'Master Bedroom GF', kind: 'bedroom', wing: 'left', targetDepthM: 3.8 },
          { id: 'r-gf-2', label: 'Common Bathroom GF', kind: 'bathroom', wing: 'left', targetDepthM: 2.0 },
          { id: 'r-gf-3', label: 'Modular Kitchen', kind: 'kitchen', wing: 'left', targetDepthM: 3.4 },
          { id: 'r-gf-4', label: 'Car Parking Bay', kind: 'parking', wing: 'left', targetDepthM: 3.8 },
          { id: 'r-gf-5', label: 'Dining Hall', kind: 'dining', wing: 'right', targetDepthM: 3.8 },
          { id: 'r-gf-6', label: 'Living Hall', kind: 'living', wing: 'right', targetDepthM: 4.2 },
          { id: 'r-gf-7', label: 'Front Garden Lawn', kind: 'garden', wing: 'right', targetDepthM: 2.2 },
        ],
      },
      {
        floorLevel: 1,
        includeCorridor: true,
        corridorLabel: '1F Corridor Passage',
        corridorWidthM: 1.35,
        rooms: [
          { id: 'r-f1-1', label: 'Bedroom 1F-West', kind: 'bedroom', wing: 'left', targetDepthM: 4.0 },
          { id: 'r-f1-2', label: 'Attached Bath 1F', kind: 'bathroom', wing: 'left', targetDepthM: 2.0 },
          { id: 'r-f1-3', label: 'Bedroom 1F-Front', kind: 'bedroom', wing: 'left', targetDepthM: 4.0 },
          { id: 'r-f1-4', label: 'Puja & Study Room 1F', kind: 'study', wing: 'right', targetDepthM: 3.2 },
          { id: 'r-f1-5', label: 'Family Lounge 1F', kind: 'living', wing: 'right', targetDepthM: 4.2 },
          { id: 'r-f1-6', label: 'Front Balcony 1F', kind: 'balcony', wing: 'right', targetDepthM: 1.6 },
        ],
      },
      {
        floorLevel: 2,
        includeCorridor: true,
        corridorLabel: '2F Corridor Passage',
        corridorWidthM: 1.35,
        rooms: [
          { id: 'r-f2-1', label: 'Master Suite 2F', kind: 'bedroom', wing: 'left', targetDepthM: 4.4 },
          { id: 'r-f2-2', label: 'Attached Bath 2F', kind: 'bathroom', wing: 'left', targetDepthM: 2.1 },
          { id: 'r-f2-3', label: 'Home Office / Studio 2F', kind: 'office', wing: 'left', targetDepthM: 3.6 },
          { id: 'r-f2-4', label: 'Utility & Laundry 2F', kind: 'utility', wing: 'right', targetDepthM: 3.0 },
          { id: 'r-f2-5', label: 'Upper Terrace Lounge 2F', kind: 'living', wing: 'right', targetDepthM: 4.2 },
          { id: 'r-f2-6', label: 'Sky Balcony Deck 2F', kind: 'balcony', wing: 'right', targetDepthM: 1.7 },
        ],
      },
    ],
  };
}

function stackColumnRooms(
  items: CustomProgramRoom[],
  x1: number,
  x2: number,
  zStart: number,
  zEnd: number,
  floorLevel: number,
  tagPrefix: string
): CustomRoomRect[] {
  const width = snapQ(Math.max(1.25, x2 - x1));
  const totalDepth = Math.max(1.5, zEnd - zStart);
  if (items.length === 0) return [];

  const minD = Math.min(1.15, totalDepth / items.length);
  const rawSum = items.reduce((s, r) => s + Math.max(1.4, r.targetDepthM), 0);
  const cx = Number(((x1 + x2) / 2).toFixed(3));
  let cursorZ = zStart;

  return items.map((rm, idx) => {
    const isLast = idx === items.length - 1;
    const remCount = items.length - 1 - idx;
    const rawShare = (Math.max(1.4, rm.targetDepthM) / rawSum) * totalDepth;
    const maxAllowedEnd = zEnd - minD * remCount;
    const snappedEnd = snapQ(cursorZ + Math.max(minD, rawShare));
    const endZ = isLast
      ? zEnd
      : clamp(snappedEnd, cursorZ + minD, Math.max(cursorZ + minD, maxAllowedEnd));
    const depth = Number(Math.max(0.5, endZ - cursorZ).toFixed(3));
    const cz = Number(((cursorZ + endZ) / 2).toFixed(3));
    cursorZ = endZ;
    return {
      id: `CB-F${floorLevel}-${tagPrefix}-${idx + 1}`,
      label: rm.label.trim() || rm.kind.toUpperCase(),
      kind: rm.kind,
      x: cx,
      z: cz,
      width,
      depth,
    };
  });
}

/**
 * Pure deterministic solver turning a high-level floor-by-floor CustomBuildingProgram
 * into non-overlapping CustomFloorPlan[] ready for full 3D BIM generation, Clash Check & BOQ.
 */
export function solveCustomBuildingProgram(program: CustomBuildingProgram): CustomFloorPlan[] {
  const plotW = Math.max(7.5, program.plotWidthM);
  const plotL = Math.max(9.0, program.plotLengthM);
  const cov = clamp(program.coverageRatio || 0.78, 0.56, 0.86);

  const bW = snapQ(clamp(plotW * cov, 6.8, plotW - 1.4));
  const bL = snapQ(clamp(plotL * 0.68, 7.2, plotL - 2.4));
  const bLeftX = snapQ(-bW / 2);
  const bRightX = snapQ(bLeftX + bW);
  const bTopZ = snapQ(-bL * 0.46);
  const bBottomZ = snapQ(bTopZ + bL);

  const floors = [...program.floors].sort((a, b) => a.floorLevel - b.floorLevel);
  const hasMultiFloor = floors.length > 1;
  const stairW = snapQ(clamp(bW * 0.19, 1.5, 2.15));
  const stairD = snapQ(clamp(bL * 0.25, 2.0, 2.75));
  const stairX1 = snapQ(bRightX - stairW);
  const stairZ2 = snapQ(bTopZ + stairD);

  return floors.map((fl, fIdx) => {
    const f = fIdx;
    const rooms: CustomRoomRect[] = [];
    const openings: CustomOpeningItem[] = [];

    const gardens = fl.rooms.filter((r) => r.kind === 'garden');
    const balconies = fl.rooms.filter((r) => r.kind === 'balcony');
    const explicitCorridors = fl.rooms.filter((r) => r.kind === 'corridor');
    const coreRooms = fl.rooms.filter(
      (r) => r.kind !== 'garden' && r.kind !== 'balcony' && r.kind !== 'corridor' && r.kind !== 'staircase'
    );

    const hasCorridor = fl.includeCorridor || explicitCorridors.length > 0;
    const corrW = hasCorridor
      ? snapQ(clamp(fl.corridorWidthM || 1.35, 1.05, Math.min(2.4, bW * 0.24)))
      : 0;

    // Partition X coordinates cleanly: Left Wing | Corridor (if active) | Right Wing
    const minRightWingForStair = hasMultiFloor ? stairW + 1.4 : 2.4;
    const leftWingW = snapQ(
      clamp((bW - corrW) * 0.48, 2.4, Math.max(2.4, bW - corrW - minRightWingForStair))
    );
    const corrLeftX = snapQ(bLeftX + leftWingW);
    const corrRightX = snapQ(corrLeftX + corrW);

    if (hasCorridor && corrW >= 1.0) {
      const corrLabel =
        explicitCorridors[0]?.label.trim() ||
        fl.corridorLabel.trim() ||
        (f === 1 ? '1F Corridor' : f === 2 ? '2F Corridor' : `Corridor F${f}`);
      rooms.push({
        id: `CB-F${f}-CORR`,
        label: corrLabel,
        kind: 'corridor',
        x: Number(((corrLeftX + corrRightX) / 2).toFixed(3)),
        z: Number(((bTopZ + bBottomZ) / 2).toFixed(3)),
        width: Number((corrRightX - corrLeftX).toFixed(3)),
        depth: Number((bBottomZ - bTopZ).toFixed(3)),
      });
    }

    // Balance rooms between Left & Right wings
    const leftItems: CustomProgramRoom[] = [];
    const rightItems: CustomProgramRoom[] = [];
    coreRooms.forEach((rm, i) => {
      if (rm.wing === 'left') {
        leftItems.push(rm);
      } else if (rm.wing === 'right') {
        rightItems.push(rm);
      } else {
        if (leftItems.length <= rightItems.length || i % 2 === 0) {
          leftItems.push(rm);
        } else {
          rightItems.push(rm);
        }
      }
    });

    // Guarantee at least one enclosed room on each side if user left a wing empty
    if (leftItems.length === 0) {
      leftItems.push({
        id: `auto-l-${f}`,
        label: f === 0 ? 'Utility Hall GF' : `Studio Bay F${f}`,
        kind: 'study',
        wing: 'left',
        targetDepthM: bL,
      });
    }
    if (rightItems.length === 0) {
      rightItems.push({
        id: `auto-r-${f}`,
        label: f === 0 ? 'Main Lounge GF' : `Family Lounge F${f}`,
        kind: 'living',
        wing: 'right',
        targetDepthM: bL - (hasMultiFloor ? stairD : 0),
      });
    }

    const leftBuilt = stackColumnRooms(leftItems, bLeftX, corrLeftX, bTopZ, bBottomZ, f, 'L');
    rooms.push(...leftBuilt);

    let rightBuilt: CustomRoomRect[] = [];
    if (hasMultiFloor) {
      // Vertically aligned staircase shaft at [stairX1 .. bRightX] x [bTopZ .. stairZ2]
      rooms.push({
        id: `CB-F${f}-STR`,
        label: `Staircase F${f}`,
        kind: 'staircase',
        x: Number(((stairX1 + bRightX) / 2).toFixed(3)),
        z: Number(((bTopZ + stairZ2) / 2).toFixed(3)),
        width: Number((bRightX - stairX1).toFixed(3)),
        depth: Number((stairZ2 - bTopZ).toFixed(3)),
      });
      // Remainder of rear-right landing strip next to staircase [corrRightX .. stairX1]
      const landingW = Number((stairX1 - corrRightX).toFixed(3));
      if (landingW >= 1.25) {
        rooms.push({
          id: `CB-F${f}-LND`,
          label: f === 0 ? 'Stair Foyer GF' : `Stair Landing F${f}`,
          kind: hasCorridor ? 'corridor' : 'study',
          x: Number(((corrRightX + stairX1) / 2).toFixed(3)),
          z: Number(((bTopZ + stairZ2) / 2).toFixed(3)),
          width: landingW,
          depth: Number((stairZ2 - bTopZ).toFixed(3)),
        });
      }
      rightBuilt = stackColumnRooms(rightItems, corrRightX, bRightX, stairZ2, bBottomZ, f, 'R');
    } else {
      rightBuilt = stackColumnRooms(rightItems, corrRightX, bRightX, bTopZ, bBottomZ, f, 'R');
    }
    rooms.push(...rightBuilt);

    // Exterior front Balcony decks (strictly flush outside bBottomZ on f > 0)
    const rightWingSpan = snapQ(bRightX - corrRightX);
    balconies.slice(0, 2).forEach((bal, bIdx) => {
      if (f === 0) return;
      const isSecond = bIdx === 1;
      const hostLeft = isSecond ? bLeftX : corrRightX;
      const hostW = isSecond ? leftWingW : rightWingSpan;
      const balD = snapQ(clamp(bal.targetDepthM || 1.6, 1.2, 2.2));
      const balW = snapQ(clamp(bal.targetWidthM ?? hostW * 0.9, 1.8, hostW));
      const balCx = snapQ(hostLeft + hostW / 2);
      const balCz = snapQ(bBottomZ + balD / 2);
      rooms.push({
        id: `CB-F${f}-BAL-${bIdx + 1}`,
        label: bal.label.trim() || `Balcony F${f}`,
        kind: 'balcony',
        x: balCx,
        z: balCz,
        width: balW,
        depth: balD,
      });
      openings.push({
        id: `OP-CB-F${f}-BAL-${bIdx + 1}`,
        kind: 'balcony_door',
        x: balCx,
        z: bBottomZ,
        width: 1.3,
        orientation: 'horizontal',
      });
    });

    // Front Garden Lawn on GF (outside building envelope in front setback)
    gardens.slice(0, 1).forEach((grd) => {
      if (f > 0) return;
      const maxFrontSetback = Math.max(1.2, plotL / 2 - bBottomZ - 0.35);
      const grdD = snapQ(clamp(grd.targetDepthM || 2.0, 1.1, maxFrontSetback));
      rooms.push({
        id: `CB-F0-GRD`,
        label: grd.label.trim() || 'Front Garden Lawn',
        kind: 'garden',
        x: snapQ((corrRightX + bRightX) / 2),
        z: snapQ(bBottomZ + grdD / 2 + 0.15),
        width: snapQ(Math.max(2.2, rightWingSpan - 0.3)),
        depth: grdD,
      });
    });

    // Main Front Entry Door on GF & Windows on perimeter walls
    if (f === 0) {
      const frontRight = rightBuilt[rightBuilt.length - 1];
      if (frontRight && frontRight.kind !== 'parking') {
        openings.push({
          id: 'OP-CB-GF-MAIN',
          kind: 'door',
          x: frontRight.x,
          z: bBottomZ,
          width: 1.2,
          orientation: 'horizontal',
        });
      } else if (leftBuilt[leftBuilt.length - 1] && leftBuilt[leftBuilt.length - 1].kind !== 'parking') {
        openings.push({
          id: 'OP-CB-GF-MAIN',
          kind: 'door',
          x: leftBuilt[leftBuilt.length - 1].x,
          z: bBottomZ,
          width: 1.2,
          orientation: 'horizontal',
        });
      }
      // GF Rear Back Door
      const rearLeft = leftBuilt[0];
      if (rearLeft && rearLeft.kind !== 'bathroom') {
        openings.push({
          id: 'OP-CB-GF-BACK',
          kind: 'door',
          x: rearLeft.x,
          z: bTopZ,
          width: 0.95,
          orientation: 'horizontal',
        });
      }
    }

    // Perimeter windows on outer left/right/front walls (clear of parking & bathrooms)
    leftBuilt.forEach((rm, idx) => {
      if (rm.kind === 'parking' || rm.depth < 1.8) return;
      openings.push({
        id: `OP-CB-F${f}-WL-${idx + 1}`,
        kind: 'window',
        x: bLeftX,
        z: rm.z,
        width: clamp(snapQ(rm.depth * 0.45), 0.75, 1.45),
        orientation: 'vertical',
      });
    });
    rightBuilt.forEach((rm, idx) => {
      if (rm.kind === 'parking' || rm.depth < 1.8) return;
      openings.push({
        id: `OP-CB-F${f}-WR-${idx + 1}`,
        kind: 'window',
        x: bRightX,
        z: rm.z,
        width: clamp(snapQ(rm.depth * 0.45), 0.75, 1.45),
        orientation: 'vertical',
      });
    });

    if (balconies.length === 0 || f === 0) {
      const frontLeft = leftBuilt[leftBuilt.length - 1];
      if (frontLeft && frontLeft.kind !== 'parking' && frontLeft.width >= 2.0) {
        openings.push({
          id: `OP-CB-F${f}-WF`,
          kind: 'window',
          x: frontLeft.x,
          z: bBottomZ,
          width: 1.35,
          orientation: 'horizontal',
        });
      }
    }

    return { floorLevel: f, rooms, openings };
  });
}

export function buildSpecFromCustomProgram(
  baseSpec: ProjectSpec,
  program: CustomBuildingProgram
): ProjectSpec {
  const customFloorPlans = solveCustomBuildingProgram(program);
  const bedsCount = program.floors.reduce(
    (sum, fl) => sum + fl.rooms.filter((r) => r.kind === 'bedroom').length,
    0
  );
  const bathsCount = program.floors.reduce(
    (sum, fl) => sum + fl.rooms.filter((r) => r.kind === 'bathroom').length,
    0
  );
  const parkingCount = program.floors[0]?.rooms.some((r) => r.kind === 'parking') ? 1 : 0;

  return {
    ...baseSpec,
    projectName: program.projectName.trim() || 'My Custom BIM Building',
    location: program.location.trim() || baseSpec.location,
    buildingType: program.buildingType,
    plotWidthM: program.plotWidthM,
    plotLengthM: program.plotLengthM,
    floorsCount: Math.max(1, customFloorPlans.length),
    floorHeightM: program.floorHeightM,
    footprintStyle: program.footprintStyle,
    roofStyle: program.roofStyle,
    wallMaterial: program.wallMaterial,
    concreteGrade: program.concreteGrade,
    steelGrade: program.steelGrade,
    interiorTier: program.interiorTier,
    exteriorTier: program.exteriorTier,
    bedrooms: Math.max(1, bedsCount),
    bathrooms: Math.max(1, bathsCount),
    carParkingSlots: parkingCount,
    includeParking: parkingCount > 0,
    includeBalcony: customFloorPlans.some((p) => p.rooms.some((r) => r.kind === 'balcony')),
    customFloorPlans,
  };
}
