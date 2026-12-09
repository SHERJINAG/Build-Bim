import type {
  IndustrialCampusBuildingConfig,
  IndustrialCampusBuildingKind,
} from './types';

interface CampusSlotBlueprint {
  col: number;
  row: number;
  wRatio: number;
  dRatio: number;
  name: string;
  kind: IndustrialCampusBuildingKind;
  floorsCount: number;
  floorHeightM: number;
  pebEnabled: boolean;
  wallColor: string;
  roofColor: string;
}

const CAMPUS_BLUEPRINTS: CampusSlotBlueprint[] = [
  {
    col: -1,
    row: 0,
    wRatio: 0.84,
    dRatio: 0.84,
    name: 'PEB Unit-02: CNC Machining & Assembly',
    kind: 'peb_factory',
    floorsCount: 2,
    floorHeightM: 4.2,
    pebEnabled: true,
    wallColor: '#E2E8F0',
    roofColor: '#1E3A8A',
  },
  {
    col: 1,
    row: 0,
    wRatio: 0.82,
    dRatio: 0.82,
    name: 'PEB Unit-03: Raw Material & Logistics Warehouse',
    kind: 'peb_warehouse',
    floorsCount: 1,
    floorHeightM: 6.4,
    pebEnabled: true,
    wallColor: '#F1F5F9',
    roofColor: '#334155',
  },
  {
    col: -1,
    row: -1,
    wRatio: 0.78,
    dRatio: 0.68,
    name: 'Industrial Canteen & Workers Mess Hall',
    kind: 'canteen',
    floorsCount: 1,
    floorHeightM: 4.2,
    pebEnabled: true,
    wallColor: '#FEF3C7',
    roofColor: '#B45309',
  },
  {
    col: 0,
    row: -1,
    wRatio: 0.86,
    dRatio: 0.64,
    name: 'College-Style Boys Hostel Block A',
    kind: 'hostel_boys',
    floorsCount: 3,
    floorHeightM: 3.2,
    pebEnabled: false,
    wallColor: '#F8FAFC',
    roofColor: '#0284C7',
  },
  {
    col: 1,
    row: -1,
    wRatio: 0.86,
    dRatio: 0.64,
    name: 'College-Style Girls & Staff Hostel Block B',
    kind: 'hostel_girls',
    floorsCount: 3,
    floorHeightM: 3.2,
    pebEnabled: false,
    wallColor: '#FFF1F2',
    roofColor: '#BE185D',
  },
  {
    col: -2,
    row: 0,
    wRatio: 0.82,
    dRatio: 0.82,
    name: 'PEB Unit-04: Hydraulic Press & Fabrication',
    kind: 'peb_factory',
    floorsCount: 1,
    floorHeightM: 6.0,
    pebEnabled: true,
    wallColor: '#E5E7EB',
    roofColor: '#0F766E',
  },
  {
    col: 2,
    row: 0,
    wRatio: 0.82,
    dRatio: 0.82,
    name: 'PEB Unit-05: Cold Chain & Dispatch Bay',
    kind: 'peb_warehouse',
    floorsCount: 1,
    floorHeightM: 6.2,
    pebEnabled: true,
    wallColor: '#E2E8F0',
    roofColor: '#1D4ED8',
  },
  {
    col: -2,
    row: -1,
    wRatio: 0.76,
    dRatio: 0.72,
    name: 'Estate Admin, QC Lab & Training Block',
    kind: 'admin_rd',
    floorsCount: 2,
    floorHeightM: 3.6,
    pebEnabled: true,
    wallColor: '#F8FAFC',
    roofColor: '#334155',
  },
  {
    col: -2,
    row: -2,
    wRatio: 0.82,
    dRatio: 0.78,
    name: 'PEB Unit-06: Surface Coating & Heat Treat Shed',
    kind: 'peb_factory',
    floorsCount: 1,
    floorHeightM: 5.8,
    pebEnabled: true,
    wallColor: '#CBD5E1',
    roofColor: '#475569',
  },
  {
    col: -1,
    row: -2,
    wRatio: 0.82,
    dRatio: 0.78,
    name: 'PEB Unit-07: Heavy Tooling & Spares Shed',
    kind: 'peb_warehouse',
    floorsCount: 1,
    floorHeightM: 5.6,
    pebEnabled: true,
    wallColor: '#E2E8F0',
    roofColor: '#0F766E',
  },
  {
    col: 0,
    row: -2,
    wRatio: 0.84,
    dRatio: 0.8,
    name: 'PEB Unit-08: EV Assembly & Robotics Bay',
    kind: 'peb_factory',
    floorsCount: 2,
    floorHeightM: 4.0,
    pebEnabled: true,
    wallColor: '#F1F5F9',
    roofColor: '#16A34A',
  },
  {
    col: 1,
    row: -2,
    wRatio: 0.84,
    dRatio: 0.64,
    name: 'College-Style Apprentice Hostel Block C',
    kind: 'hostel_boys',
    floorsCount: 4,
    floorHeightM: 3.1,
    pebEnabled: false,
    wallColor: '#EFF6FF',
    roofColor: '#1E3A8A',
  },
  {
    col: 2,
    row: -1,
    wRatio: 0.82,
    dRatio: 0.78,
    name: 'PEB Unit-09: Packaging & Export Fulfillment',
    kind: 'peb_warehouse',
    floorsCount: 1,
    floorHeightM: 5.8,
    pebEnabled: true,
    wallColor: '#E5E7EB',
    roofColor: '#1E3A8A',
  },
  {
    col: 2,
    row: -2,
    wRatio: 0.82,
    dRatio: 0.78,
    name: 'PEB Unit-10: Sheet Metal Stamping Shed',
    kind: 'peb_factory',
    floorsCount: 1,
    floorHeightM: 6.2,
    pebEnabled: true,
    wallColor: '#CBD5E1',
    roofColor: '#334155',
  },
  {
    col: -2,
    row: -3,
    wRatio: 0.82,
    dRatio: 0.76,
    name: 'PEB Unit-11: Foundry & Casting Utility Hall',
    kind: 'peb_factory',
    floorsCount: 1,
    floorHeightM: 6.4,
    pebEnabled: true,
    wallColor: '#E2E8F0',
    roofColor: '#7C2D12',
  },
  {
    col: -1,
    row: -3,
    wRatio: 0.82,
    dRatio: 0.72,
    name: 'North Campus Canteen & Mess Annex',
    kind: 'canteen',
    floorsCount: 1,
    floorHeightM: 4.0,
    pebEnabled: true,
    wallColor: '#FEF9C3',
    roofColor: '#D97706',
  },
  {
    col: 0,
    row: -3,
    wRatio: 0.86,
    dRatio: 0.64,
    name: 'College-Style PG & Engineer Hostel Block D',
    kind: 'hostel_girls',
    floorsCount: 4,
    floorHeightM: 3.1,
    pebEnabled: false,
    wallColor: '#F8FAFC',
    roofColor: '#0F766E',
  },
  {
    col: 1,
    row: -3,
    wRatio: 0.82,
    dRatio: 0.78,
    name: 'PEB Unit-12: Substation & Compressor House',
    kind: 'peb_warehouse',
    floorsCount: 1,
    floorHeightM: 5.0,
    pebEnabled: true,
    wallColor: '#F1F5F9',
    roofColor: '#475569',
  },
  {
    col: 2,
    row: -3,
    wRatio: 0.82,
    dRatio: 0.78,
    name: 'PEB Unit-13: Precision Welding & Forging Shed',
    kind: 'peb_factory',
    floorsCount: 1,
    floorHeightM: 6.0,
    pebEnabled: true,
    wallColor: '#CBD5E1',
    roofColor: '#1D4ED8',
  },
  {
    col: 3,
    row: -1,
    wRatio: 0.82,
    dRatio: 0.78,
    name: 'PEB Unit-14: Finished Goods Export Shed',
    kind: 'peb_warehouse',
    floorsCount: 2,
    floorHeightM: 4.2,
    pebEnabled: true,
    wallColor: '#E2E8F0',
    roofColor: '#0284C7',
  },
];

export function createIndustrialCampusBuilding(
  index: number,
  plotWidthM: number,
  plotLengthM: number,
  baseFloorH = 4.2
): IndustrialCampusBuildingConfig {
  const bp = CAMPUS_BLUEPRINTS[index % CAMPUS_BLUEPRINTS.length];
  const cellW = Math.max(20, Math.round(plotWidthM * 0.92));
  const cellD = Math.max(22, Math.round(plotLengthM * 0.82));
  const pitchX = cellW + 10;
  const pitchZ = cellD + 11;

  const cx = bp.col * pitchX;
  const cz = bp.row === 0 ? 0 : -plotLengthM / 2 - 11 + (bp.row + 1) * pitchZ - cellD * 0.42;

  const w = Number((cellW * bp.wRatio).toFixed(1));
  const d = Number((cellD * bp.dRatio).toFixed(1));

  return {
    id: `CMP-${String(index + 1).padStart(2, '0')}`,
    name: bp.name,
    kind: bp.kind,
    fromX: Number((cx - w / 2).toFixed(1)),
    fromZ: Number((cz - d / 2).toFixed(1)),
    toX: Number((cx + w / 2).toFixed(1)),
    toZ: Number((cz + d / 2).toFixed(1)),
    floorsCount: bp.floorsCount,
    floorHeightM: bp.kind === 'peb_factory' && bp.floorsCount > 1 ? Number(baseFloorH.toFixed(1)) : bp.floorHeightM,
    pebEnabled: bp.pebEnabled,
    wallColor: bp.wallColor,
    roofColor: bp.roofColor,
  };
}

export function createDefaultIndustrialCampus(
  count: number,
  plotWidthM: number,
  plotLengthM: number,
  baseFloorH = 4.2
): IndustrialCampusBuildingConfig[] {
  const n = Math.max(0, Math.min(20, Math.round(count)));
  const out: IndustrialCampusBuildingConfig[] = [];
  for (let i = 0; i < n; i++) {
    out.push(createIndustrialCampusBuilding(i, plotWidthM, plotLengthM, baseFloorH));
  }
  return out;
}

export function syncIndustrialCampusBuildings(
  count: number,
  existing: IndustrialCampusBuildingConfig[] | undefined,
  plotWidthM: number,
  plotLengthM: number,
  baseFloorH = 4.2
): IndustrialCampusBuildingConfig[] {
  const n = Math.max(0, Math.min(20, Math.round(count)));
  if (n === 0) return [];
  const base = existing ? existing.slice(0, n) : [];
  while (base.length < n) {
    base.push(createIndustrialCampusBuilding(base.length, plotWidthM, plotLengthM, baseFloorH));
  }
  return base;
}

export function campusBuildingBounds(b: IndustrialCampusBuildingConfig) {
  const minX = Math.min(b.fromX, b.toX);
  const maxX = Math.max(b.fromX, b.toX);
  const minZ = Math.min(b.fromZ, b.toZ);
  const maxZ = Math.max(b.fromZ, b.toZ);
  const width = Math.max(6, Number((maxX - minX).toFixed(2)));
  const depth = Math.max(6, Number((maxZ - minZ).toFixed(2)));
  const cx = Number(((minX + maxX) / 2).toFixed(2));
  const cz = Number(((minZ + maxZ) / 2).toFixed(2));
  const floors = Math.max(1, Math.min(10, Math.round(b.floorsCount)));
  const flH = Math.max(2.6, Math.min(12, b.floorHeightM));
  const totalHeight = Number((floors * flH).toFixed(2));
  return { minX, maxX, minZ, maxZ, cx, cz, width, depth, floors, flH, totalHeight };
}
