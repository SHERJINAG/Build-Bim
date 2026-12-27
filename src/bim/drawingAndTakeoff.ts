import type {
  BbsRow,
  BimElement,
  BimProject,
  BoqItem,
  RoomZone,
  UnitSystem,
} from './types';
import { computeRouteLengthM } from './quantities';
import {
  CUM_TO_CUFT,
  floorLabel,
  formatLength,
  KG_TO_LBS,
  SQM_TO_SQFT,
} from './units';
import { campusBuildingBounds } from './industrialCampus';

export interface GridLine {
  label: string;
  coordM: number;
  axis: 'X' | 'Z';
}

export interface StructuralGrid {
  xLines: GridLine[]; // Labeled A, B, C... along West (-X) -> East (+X)
  zLines: GridLine[]; // Labeled 1, 2, 3... along Rear (-Z) -> Front (+Z)
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export type ElementZoneScope = 'External' | 'Internal' | 'Structural Grid';

export interface OpeningScheduleRow {
  mark: string;
  bimId: string;
  category: 'door' | 'window' | 'rolling_shutter';
  name: string;
  floorLevel: number;
  floorName: string;
  gridRef: string;
  zone: 'External' | 'Internal';
  widthM: number;
  heightM: number;
  sillM: number;
  lintelM: number;
  areaSqm: number;
  sizeTag: string;
  material: string;
  roomLabel: string;
}

export interface FloorWiseRow {
  floorLevel: number;
  floorName: string;
  elevationM: number;
  builtUpAreaSqm: number;
  concreteVolCum: number;
  formworkSqm: number;
  steelKg: number;
  extWallVolCum: number;
  extWallAreaSqm: number;
  intWallVolCum: number;
  intWallAreaSqm: number;
  plasterPaintSqm: number;
  floorTileSqm: number;
  ceilingPopSqm: number;
  doorsCount: number;
  windowsCount: number;
  shuttersCount: number;
  openingAreaSqm: number;
  plumbingPipeM: number;
  electricalConduitM: number;
  hvacDuctM: number;
  fixturesCount: number;
  wallShelvesCount: number;
  totalElementsCount: number;
}

export interface GridWiseRow {
  gridId: string;
  axisX: string;
  axisZ: string;
  xM: number;
  zM: number;
  structuralRole: 'Corner Grid' | 'Perimeter Grid' | 'Interior Grid';
  footingCount: number;
  footingConcreteCum: number;
  columnCount: number;
  columnConcreteCum: number;
  beamCount: number;
  beamConcreteCum: number;
  estRebarKg: number;
  connectedFloors: string;
}

export interface ExternalInternalRow {
  itemNo: string;
  zone: ElementZoneScope;
  discipline: string;
  category: string;
  description: string;
  elementCount: number;
  quantity: number;
  unit: string;
  materialSpec: string;
  sharePct: number;
}

export interface RoomWiseRow {
  roomId: string;
  roomName: string;
  floorLevel: number;
  floorName: string;
  gridBay: string;
  lengthM: number;
  widthM: number;
  areaSqm: number;
  areaSqft: number;
  perimeterM: number;
  wallHeightM: number;
  grossWallAreaSqm: number;
  dadoTileSqm: number;
  ceilingAreaSqm: number;
  floorFinish: string;
  doorsCount: number;
  doorSizes: string;
  windowsCount: number;
  windowSizes: string;
  furnitureAndShelves: string;
  mepPointsSummary: string;
  isVoid: boolean;
}

export interface CeilingMepScheduleRow {
  bimId: string;
  floorLevel: number;
  floorName: string;
  roomName: string;
  gridRef: string;
  category: string;
  name: string;
  zone: ElementZoneScope;
  sizeOrLength: string;
  mountingHeightM: number;
  material: string;
  concealed: boolean;
}

export interface DetailedProjectBreakdown {
  grid: StructuralGrid;
  openings: OpeningScheduleRow[];
  openingMap: Map<string, OpeningScheduleRow>;
  floorWise: FloorWiseRow[];
  gridWise: GridWiseRow[];
  externalInternal: ExternalInternalRow[];
  roomWise: RoomWiseRow[];
  ceilingMep: CeilingMepScheduleRow[];
  elementMeta: Map<
    string,
    {
      gridRef: string;
      zone: ElementZoneScope;
      roomName: string;
    }
  >;
}

const EXCEL_COL_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function indexToColLabel(idx: number): string {
  if (idx < EXCEL_COL_LETTERS.length) return EXCEL_COL_LETTERS[idx];
  const first = Math.floor(idx / 26) - 1;
  const second = idx % 26;
  return `${EXCEL_COL_LETTERS[first] ?? 'A'}${EXCEL_COL_LETTERS[second]}`;
}

function clusterCoords(values: number[], tolerance = 0.45): number[] {
  if (values.length === 0) return [];
  const sorted = [...values].sort((a, b) => a - b);
  const groups: number[][] = [[sorted[0]]];
  for (let i = 1; i < sorted.length; i++) {
    const last = groups[groups.length - 1];
    const avg = last.reduce((s, v) => s + v, 0) / last.length;
    if (Math.abs(sorted[i] - avg) <= tolerance) {
      last.push(sorted[i]);
    } else {
      groups.push([sorted[i]]);
    }
  }
  return groups.map((g) => Number((g.reduce((s, v) => s + v, 0) / g.length).toFixed(2)));
}

export function extractStructuralGrid(project: BimProject): StructuralGrid {
  const structSources = project.elements.filter(
    (e) => e.category === 'column' || e.category === 'footing' || e.category === 'pedestal'
  );
  const rawX: number[] = [];
  const rawZ: number[] = [];
  for (const el of structSources) {
    if (el.category === 'footing' && el.dimensions[0] > project.spec.plotWidthM * 0.5) continue;
    rawX.push(el.position[0]);
    rawZ.push(el.position[2]);
  }
  if (rawX.length === 0 || rawZ.length === 0) {
    const halfW = Math.max(3, project.spec.plotWidthM * 0.35);
    const halfL = Math.max(4, project.spec.plotLengthM * 0.35);
    rawX.push(-halfW, 0, halfW);
    rawZ.push(-halfL, 0, halfL);
  }
  const xCoords = clusterCoords(rawX, 0.55);
  const zCoords = clusterCoords(rawZ, 0.55);

  const xLines: GridLine[] = xCoords.map((c, idx) => ({
    label: indexToColLabel(idx),
    coordM: c,
    axis: 'X',
  }));
  const zLines: GridLine[] = zCoords.map((c, idx) => ({
    label: String(idx + 1),
    coordM: c,
    axis: 'Z',
  }));

  const structBounds = project.elements.filter(
    (e) => e.floorLevel >= 0 && e.floorLevel < 99 && (e.category === 'wall' || e.category === 'column' || e.category === 'slab')
  );
  const minX =
    structBounds.length > 0
      ? Math.min(...structBounds.map((e) => e.position[0] - e.dimensions[0] / 2))
      : xLines[0]?.coordM ?? -project.spec.plotWidthM * 0.35;
  const maxX =
    structBounds.length > 0
      ? Math.max(...structBounds.map((e) => e.position[0] + e.dimensions[0] / 2))
      : xLines[xLines.length - 1]?.coordM ?? project.spec.plotWidthM * 0.35;
  const minZ =
    structBounds.length > 0
      ? Math.min(...structBounds.map((e) => e.position[2] - e.dimensions[2] / 2))
      : zLines[0]?.coordM ?? -project.spec.plotLengthM * 0.35;
  const maxZ =
    structBounds.length > 0
      ? Math.max(...structBounds.map((e) => e.position[2] + e.dimensions[2] / 2))
      : zLines[zLines.length - 1]?.coordM ?? project.spec.plotLengthM * 0.35;

  return {
    xLines,
    zLines,
    minX: Number(minX.toFixed(2)),
    maxX: Number(maxX.toFixed(2)),
    minZ: Number(minZ.toFixed(2)),
    maxZ: Number(maxZ.toFixed(2)),
  };
}

function nearestGridLine(coord: number, lines: GridLine[]): string {
  if (lines.length === 0) return '?';
  let best = lines[0];
  let bestDist = Math.abs(coord - best.coordM);
  for (let i = 1; i < lines.length; i++) {
    const d = Math.abs(coord - lines[i].coordM);
    if (d < bestDist) {
      best = lines[i];
      bestDist = d;
    }
  }
  return best.label;
}

function findAxisSpan(minC: number, maxC: number, lines: GridLine[]): string {
  if (lines.length === 0) return '?';
  if (lines.length === 1) return lines[0].label;
  const inside = lines.filter((l) => l.coordM >= minC - 0.5 && l.coordM <= maxC + 0.5);
  if (inside.length >= 2) {
    return `${inside[0].label}–${inside[inside.length - 1].label}`;
  }
  const center = (minC + maxC) / 2;
  for (let i = 0; i < lines.length - 1; i++) {
    if (center >= lines[i].coordM - 0.35 && center <= lines[i + 1].coordM + 0.35) {
      return `${lines[i].label}–${lines[i + 1].label}`;
    }
  }
  return nearestGridLine(center, lines);
}

export function findElementGridRef(el: BimElement, grid: StructuralGrid): string {
  const gx = nearestGridLine(el.position[0], grid.xLines);
  const gz = nearestGridLine(el.position[2], grid.zLines);
  if (el.category === 'beam') {
    const isXRun = el.dimensions[0] >= el.dimensions[2];
    if (isXRun && grid.xLines.length >= 2) {
      return `${findAxisSpan(el.position[0] - el.dimensions[0] / 2, el.position[0] + el.dimensions[0] / 2, grid.xLines)} / ${gz}`;
    }
    if (!isXRun && grid.zLines.length >= 2) {
      return `${gx} / ${findAxisSpan(el.position[2] - el.dimensions[2] / 2, el.position[2] + el.dimensions[2] / 2, grid.zLines)}`;
    }
  }
  return `${gx}-${gz}`;
}

export function classifyElementZone(el: BimElement, grid: StructuralGrid): ElementZoneScope {
  if (
    el.discipline === 'Foundation' ||
    el.discipline === 'Structural' ||
    el.discipline === 'Reinforcement' ||
    el.category === 'peb_portal' ||
    el.category === 'peb_purlin'
  ) {
    if (el.category === 'balcony' || el.category === 'roof' || el.category === 'stair') {
      return el.category === 'stair' ? 'Internal' : 'External';
    }
    return 'Structural Grid';
  }

  const extCats = new Set([
    'compound_wall',
    'gate',
    'car_parking',
    'tree',
    'street_light',
    'parapet',
    'balcony',
    'canopy',
    'facade_louver',
    'roof',
    'septic_tank',
    'borewell',
    'pipe_rain',
    'rolling_shutter',
    'window',
  ]);
  if (extCats.has(el.category) || el.discipline === 'Exterior') {
    return 'External';
  }

  const lname = el.name.toLowerCase();
  if (
    lname.includes('exterior') ||
    lname.includes('facade') ||
    lname.includes('outer') ||
    lname.includes('rear wall') ||
    lname.includes('front') ||
    lname.includes('porch') ||
    lname.includes('lawn')
  ) {
    return 'External';
  }

  if (el.category === 'wall' || el.category === 'aerocon_panel' || el.category === 'door') {
    const nearLeft = Math.abs(el.position[0] - grid.minX) < 0.45;
    const nearRight = Math.abs(el.position[0] - grid.maxX) < 0.45;
    const nearRear = Math.abs(el.position[2] - grid.minZ) < 0.45;
    const nearFront = Math.abs(el.position[2] - grid.maxZ) < 0.45;
    if (nearLeft || nearRight || nearRear || nearFront) {
      return 'External';
    }
  }

  return 'Internal';
}

export function assignElementRoom(el: BimElement, rooms: RoomZone[]): string {
  if (el.roomLabel) return el.roomLabel;
  const candidates = rooms.filter((r) => r.floorLevel === el.floorLevel && !r.isVoid);
  for (const r of candidates) {
    if (
      Math.abs(el.position[0] - r.x) <= r.width / 2 + 0.35 &&
      Math.abs(el.position[2] - r.z) <= r.depth / 2 + 0.35
    ) {
      return r.name;
    }
  }
  if (el.floorLevel === -1) return 'Foundation / Plinth';
  if (el.floorLevel === 99) return 'Terrace / Roof';
  if (el.discipline === 'Exterior') return 'Site / Plot Perimeter';
  return `${floorLabel(el.floorLevel)} General`;
}

export function extractOpeningSchedule(
  project: BimProject,
  grid: StructuralGrid,
  unitSystem: UnitSystem
): { rows: OpeningScheduleRow[]; byId: Map<string, OpeningScheduleRow> } {
  const openings = project.elements.filter(
    (e) => e.category === 'door' || e.category === 'window' || e.category === 'rolling_shutter'
  );

  const signatureToMark = new Map<string, string>();
  let doorIdx = 1;
  let winIdx = 1;
  let ventIdx = 1;
  let shutIdx = 1;

  const rows: OpeningScheduleRow[] = [];
  const byId = new Map<string, OpeningScheduleRow>();

  for (const el of openings) {
    const wM = Number(Math.max(el.dimensions[0], el.dimensions[2]).toFixed(2));
    const hM = Number(el.dimensions[1].toFixed(2));
    const isVent = el.category === 'window' && (hM <= 0.75 || el.name.toLowerCase().includes('ventilator'));
    const sig = `${el.category}|${isVent ? 'V' : 'STD'}|${wM.toFixed(2)}x${hM.toFixed(2)}`;
    let mark = signatureToMark.get(sig);
    if (!mark) {
      if (el.category === 'door') {
        const lname = el.name.toLowerCase();
        mark = lname.includes('main') && doorIdx === 1 ? 'MD' : `D${doorIdx++}`;
      } else if (el.category === 'rolling_shutter') {
        mark = `RS${shutIdx++}`;
      } else if (isVent) {
        mark = `V${ventIdx++}`;
      } else {
        mark = `W${winIdx++}`;
      }
      signatureToMark.set(sig, mark);
    }

    const baseFloorY =
      el.floorLevel <= 0
        ? 0.45
        : 0.45 + el.floorLevel * project.spec.floorHeightM;
    const sillM =
      el.category === 'door' || el.category === 'rolling_shutter'
        ? 0
        : Number(Math.max(0, el.position[1] - baseFloorY).toFixed(2));
    const lintelM = Number((sillM + hM).toFixed(2));
    const zone = classifyElementZone(el, grid) === 'External' ? 'External' : 'Internal';
    const sizeStr =
      unitSystem === 'imperial'
        ? `${formatLength(wM, 'imperial')} × ${formatLength(hM, 'imperial')}`
        : `${wM.toFixed(2)} × ${hM.toFixed(2)} m`;

    const row: OpeningScheduleRow = {
      mark,
      bimId: el.bimId,
      category: el.category as 'door' | 'window' | 'rolling_shutter',
      name: el.name,
      floorLevel: el.floorLevel,
      floorName: floorLabel(el.floorLevel),
      gridRef: findElementGridRef(el, grid),
      zone,
      widthM: wM,
      heightM: hM,
      sillM,
      lintelM,
      areaSqm: Number((wM * hM).toFixed(2)),
      sizeTag: `${mark} (${sizeStr})`,
      material: el.material,
      roomLabel: assignElementRoom(el, project.rooms),
    };
    rows.push(row);
    byId.set(el.bimId, row);
  }

  return { rows, byId };
}

export function extractDetailedBreakdown(
  project: BimProject,
  unitSystem: UnitSystem,
  bbs: BbsRow[]
): DetailedProjectBreakdown {
  const grid = extractStructuralGrid(project);
  const { rows: openings, byId: openingMap } = extractOpeningSchedule(project, grid, unitSystem);
  const elementMeta = new Map<
    string,
    { gridRef: string; zone: ElementZoneScope; roomName: string }
  >();

  for (const el of project.elements) {
    elementMeta.set(el.bimId, {
      gridRef: findElementGridRef(el, grid),
      zone: classifyElementZone(el, grid),
      roomName: assignElementRoom(el, project.rooms),
    });
  }

  // 1. FLOOR-WISE BREAKDOWN
  const totalSteelKgAll = bbs.reduce((s, r) => s + r.totalWeightKg, 0);
  const totalConcreteAll = project.elements
    .filter((e) => ['footing', 'pedestal', 'column', 'beam', 'lintel', 'slab', 'balcony', 'stair'].includes(e.category))
    .reduce((s, e) => s + e.dimensions[0] * e.dimensions[1] * e.dimensions[2], 0);

  const floorLevels = Array.from(
    new Set([-1, ...Array.from({ length: project.spec.floorsCount }, (_, i) => i), ...project.elements.map((e) => e.floorLevel)])
  ).sort((a, b) => a - b);

  const floorWise: FloorWiseRow[] = [];
  for (const fl of floorLevels) {
    const fEls = project.elements.filter((e) => e.floorLevel === fl);
    const fRooms = project.rooms.filter((r) => r.floorLevel === fl && !r.isVoid);
    const slabArea = fEls
      .filter((e) => e.category === 'slab' || e.category === 'balcony')
      .reduce((s, e) => {
        const gross = e.dimensions[0] * e.dimensions[2];
        const cut = (e.cutouts ?? []).reduce((hs, c) => hs + c.width * c.depth, 0);
        return s + Math.max(gross * 0.25, gross - cut);
      }, 0);

    const concreteVol = fEls
      .filter((e) => ['footing', 'pedestal', 'column', 'beam', 'lintel', 'slab', 'balcony', 'stair'].includes(e.category))
      .reduce((s, e) => {
        if (e.category === 'slab' || e.category === 'balcony') {
          const gross = e.dimensions[0] * e.dimensions[2];
          const cut = (e.cutouts ?? []).reduce((hs, c) => hs + c.width * c.depth, 0);
          return s + Math.max(gross * 0.25, gross - cut) * e.dimensions[1];
        }
        return s + e.dimensions[0] * e.dimensions[1] * e.dimensions[2];
      }, 0);

    const colFormwork = fEls
      .filter((e) => e.category === 'column')
      .reduce((s, c) => s + 2 * (c.dimensions[0] + c.dimensions[2]) * c.dimensions[1], 0);
    const beamFormwork = fEls
      .filter((e) => e.category === 'beam' || e.category === 'lintel')
      .reduce((s, b) => s + (Math.min(b.dimensions[0], b.dimensions[2]) + 2 * b.dimensions[1]) * Math.max(b.dimensions[0], b.dimensions[2]), 0);
    const ftgFormwork = fEls
      .filter((e) => e.category === 'footing' || e.category === 'pedestal')
      .reduce((s, f) => s + 2 * (f.dimensions[0] + f.dimensions[2]) * f.dimensions[1], 0);
    const stairFormwork = fEls
      .filter((e) => e.category === 'stair')
      .reduce((s, st) => s + st.dimensions[0] * Math.hypot(st.dimensions[2] * 0.66, st.dimensions[1] * 0.5) * 2, 0);
    const formworkSqm = colFormwork + beamFormwork + ftgFormwork + slabArea + stairFormwork;

    const estFloorSteel =
      totalConcreteAll > 0 ? (concreteVol / totalConcreteAll) * totalSteelKgAll : 0;

    let extWallVolCum = 0;
    let extWallAreaSqm = 0;
    let intWallVolCum = 0;
    let intWallAreaSqm = 0;
    for (const w of fEls.filter((e) => e.category === 'wall' || e.category === 'aerocon_panel' || e.category === 'parapet')) {
      const vol = w.dimensions[0] * w.dimensions[1] * w.dimensions[2];
      const area = Math.max(w.dimensions[0], w.dimensions[2]) * w.dimensions[1];
      const meta = elementMeta.get(w.bimId);
      if (meta?.zone === 'External') {
        extWallVolCum += vol;
        extWallAreaSqm += area;
      } else {
        intWallVolCum += vol;
        intWallAreaSqm += area;
      }
    }

    const fDoors = fEls.filter((e) => e.category === 'door');
    const fWins = fEls.filter((e) => e.category === 'window');
    const fShuts = fEls.filter((e) => e.category === 'rolling_shutter');
    const openArea = [...fDoors, ...fWins, ...fShuts].reduce(
      (s, o) => s + Math.max(o.dimensions[0], o.dimensions[2]) * o.dimensions[1],
      0
    );

    const plasterPaintSqm = Math.max(
      0,
      2 * (extWallAreaSqm + intWallAreaSqm) - 2 * openArea + slabArea * 0.65
    );
    const floorTileSqm =
      fRooms.length > 0 ? fRooms.reduce((s, r) => s + r.width * r.depth, 0) : fl >= 0 && fl < 99 ? slabArea * 0.85 : 0;
    const ceilingPopSqm = fEls
      .filter((e) => e.category === 'ceiling_pop')
      .reduce((s, c) => s + c.dimensions[0] * c.dimensions[2], 0);

    const plumbingPipeM = fEls
      .filter((e) => e.category === 'pipe_supply' || e.category === 'pipe_drain' || e.category === 'pipe_rain')
      .reduce((s, p) => s + computeRouteLengthM(p), 0);
    const electricalConduitM = fEls
      .filter((e) => e.category === 'conduit')
      .reduce((s, c) => s + computeRouteLengthM(c), 0);
    const hvacDuctM = fEls
      .filter((e) => e.category === 'duct')
      .reduce((s, d) => s + computeRouteLengthM(d), 0);

    const fixturesCount = fEls.filter((e) =>
      ['toilet', 'urinal', 'shower', 'sink', 'tap', 'light_fixture', 'tube_light', 'fan', 'switch_socket', 'db_panel', 'eb_meter', 'electric_motor', 'ac_unit', 'diffuser', 'exhaust'].includes(e.category)
    ).length;
    const wallShelvesCount = fEls.filter((e) => e.category === 'wall_shelf').length;

    const elevM =
      fl < 0
        ? -1.5
        : fl === 99
          ? Number((0.45 + project.spec.floorsCount * project.spec.floorHeightM).toFixed(2))
          : Number((0.45 + fl * project.spec.floorHeightM).toFixed(2));

    floorWise.push({
      floorLevel: fl,
      floorName: floorLabel(fl),
      elevationM: elevM,
      builtUpAreaSqm: Number(slabArea.toFixed(2)),
      concreteVolCum: Number(concreteVol.toFixed(2)),
      formworkSqm: Number(formworkSqm.toFixed(2)),
      steelKg: Number(estFloorSteel.toFixed(1)),
      extWallVolCum: Number(extWallVolCum.toFixed(2)),
      extWallAreaSqm: Number(extWallAreaSqm.toFixed(2)),
      intWallVolCum: Number(intWallVolCum.toFixed(2)),
      intWallAreaSqm: Number(intWallAreaSqm.toFixed(2)),
      plasterPaintSqm: Number(plasterPaintSqm.toFixed(2)),
      floorTileSqm: Number(floorTileSqm.toFixed(2)),
      ceilingPopSqm: Number(ceilingPopSqm.toFixed(2)),
      doorsCount: fDoors.length,
      windowsCount: fWins.length,
      shuttersCount: fShuts.length,
      openingAreaSqm: Number(openArea.toFixed(2)),
      plumbingPipeM: Number(plumbingPipeM.toFixed(2)),
      electricalConduitM: Number(electricalConduitM.toFixed(2)),
      hvacDuctM: Number(hvacDuctM.toFixed(2)),
      fixturesCount,
      wallShelvesCount,
      totalElementsCount: fEls.length,
    });
  }

  // 2. GRID-WISE BREAKDOWN
  const gridWise: GridWiseRow[] = [];
  const xLast = grid.xLines.length - 1;
  const zLast = grid.zLines.length - 1;
  const totalGridCount = Math.max(1, grid.xLines.length * grid.zLines.length);

  for (let xi = 0; xi < grid.xLines.length; xi++) {
    for (let zi = 0; zi < grid.zLines.length; zi++) {
      const gx = grid.xLines[xi];
      const gz = grid.zLines[zi];
      const gridId = `${gx.label}-${gz.label}`;
      const isCorner = (xi === 0 || xi === xLast) && (zi === 0 || zi === zLast);
      const isPerimeter = xi === 0 || xi === xLast || zi === 0 || zi === zLast;
      const role: GridWiseRow['structuralRole'] = isCorner
        ? 'Corner Grid'
        : isPerimeter
          ? 'Perimeter Grid'
          : 'Interior Grid';

      const nodeFootings = project.elements.filter((e) => {
        if (e.category !== 'footing' && e.category !== 'pedestal') return false;
        if (e.dimensions[0] > project.spec.plotWidthM * 0.5) return false;
        return Math.hypot(e.position[0] - gx.coordM, e.position[2] - gz.coordM) <= 0.65;
      });
      const raftFootings = project.elements.filter(
        (e) => e.category === 'footing' && e.dimensions[0] > project.spec.plotWidthM * 0.5
      );
      const ftgVol =
        nodeFootings.length > 0
          ? nodeFootings.reduce((s, e) => s + e.dimensions[0] * e.dimensions[1] * e.dimensions[2], 0)
          : raftFootings.reduce(
              (s, e) => s + (e.dimensions[0] * e.dimensions[1] * e.dimensions[2]) / totalGridCount,
              0
            );

      const nodeCols = project.elements.filter(
        (e) => e.category === 'column' && Math.hypot(e.position[0] - gx.coordM, e.position[2] - gz.coordM) <= 0.65
      );
      const colVol = nodeCols.reduce((s, c) => s + c.dimensions[0] * c.dimensions[1] * c.dimensions[2], 0);

      // Beams half-tributary centered on this grid intersection
      const xBeams = project.elements.filter(
        (e) =>
          (e.category === 'beam' || e.category === 'lintel') &&
          e.dimensions[0] >= e.dimensions[2] &&
          Math.abs(e.position[2] - gz.coordM) <= 0.45 &&
          Math.abs(e.position[0] - gx.coordM) <= e.dimensions[0] / 2 + 0.5
      );
      const zBeams = project.elements.filter(
        (e) =>
          (e.category === 'beam' || e.category === 'lintel') &&
          e.dimensions[2] > e.dimensions[0] &&
          Math.abs(e.position[0] - gx.coordM) <= 0.45 &&
          Math.abs(e.position[2] - gz.coordM) <= e.dimensions[2] / 2 + 0.5
      );
      const beamVol =
        xBeams.reduce(
          (s, b) => s + (b.dimensions[0] * b.dimensions[1] * b.dimensions[2]) / Math.max(1, grid.xLines.length),
          0
        ) +
        zBeams.reduce(
          (s, b) => s + (b.dimensions[0] * b.dimensions[1] * b.dimensions[2]) / Math.max(1, grid.zLines.length),
          0
        );

      const nodeConcrete = ftgVol + colVol + beamVol;
      const nodeSteel =
        totalConcreteAll > 0 ? (nodeConcrete / totalConcreteAll) * totalSteelKgAll : 0;
      const floorsSet = Array.from(new Set(nodeCols.map((c) => floorLabel(c.floorLevel)))).join(', ') || 'Foundation–Roof';

      gridWise.push({
        gridId,
        axisX: gx.label,
        axisZ: gz.label,
        xM: gx.coordM,
        zM: gz.coordM,
        structuralRole: role,
        footingCount: nodeFootings.filter((f) => f.category === 'footing').length || (raftFootings.length > 0 ? 1 : 0),
        footingConcreteCum: Number(ftgVol.toFixed(2)),
        columnCount: nodeCols.length,
        columnConcreteCum: Number(colVol.toFixed(2)),
        beamCount: xBeams.length + zBeams.length,
        beamConcreteCum: Number(beamVol.toFixed(2)),
        estRebarKg: Number(nodeSteel.toFixed(1)),
        connectedFloors: floorsSet,
      });
    }
  }

  // 3. EXTERNAL vs INTERNAL vs STRUCTURAL GRID BREAKDOWN
  const extIntGroups = new Map<
    string,
    {
      zone: ElementZoneScope;
      discipline: string;
      category: string;
      description: string;
      count: number;
      qty: number;
      unit: string;
      spec: string;
    }
  >();

  for (const el of project.elements) {
    const meta = elementMeta.get(el.bimId)!;
    const key = `${meta.zone}|${el.discipline}|${el.category}`;
    let qty = 1;
    let unit = 'Nos';
    if (
      ['excavation', 'pcc', 'footing', 'pedestal', 'column', 'beam', 'lintel', 'wall', 'parapet', 'compound_wall'].includes(
        el.category
      )
    ) {
      qty = el.dimensions[0] * el.dimensions[1] * el.dimensions[2];
      unit = 'm³';
    } else if (['slab', 'balcony', 'ceiling_pop', 'aerocon_panel', 'roof'].includes(el.category)) {
      qty = el.dimensions[0] * el.dimensions[2];
      if (el.category === 'aerocon_panel') qty = Math.max(el.dimensions[0], el.dimensions[2]) * el.dimensions[1];
      unit = 'm²';
    } else if (['pipe_supply', 'pipe_drain', 'pipe_rain', 'conduit', 'duct'].includes(el.category)) {
      qty = computeRouteLengthM(el);
      unit = 'm';
    }

    const existing = extIntGroups.get(key);
    if (existing) {
      existing.count += 1;
      existing.qty += qty;
    } else {
      extIntGroups.set(key, {
        zone: meta.zone,
        discipline: el.discipline,
        category: el.category,
        description: `${meta.zone} — ${el.category.replace(/_/g, ' ').toUpperCase()} (${el.discipline})`,
        count: 1,
        qty,
        unit,
        spec: el.material,
      });
    }
  }

  const totalElCount = Math.max(1, project.elements.length);
  const externalInternal: ExternalInternalRow[] = [];
  let eiIdx = 1;
  const sortedGroups = Array.from(extIntGroups.values()).sort((a, b) =>
    a.zone === b.zone ? a.discipline.localeCompare(b.discipline) : a.zone.localeCompare(b.zone)
  );
  for (const g of sortedGroups) {
    externalInternal.push({
      itemNo: `EI-${String(eiIdx++).padStart(2, '0')}`,
      zone: g.zone,
      discipline: g.discipline,
      category: g.category,
      description: g.description,
      elementCount: g.count,
      quantity: Number(g.qty.toFixed(2)),
      unit: g.unit,
      materialSpec: g.spec,
      sharePct: Number(((g.count / totalElCount) * 100).toFixed(1)),
    });
  }

  // 4. ROOM-WISE BREAKDOWN
  const wallH = Math.max(2.6, project.spec.floorHeightM - 0.16);
  const roomWise: RoomWiseRow[] = project.rooms.map((rm) => {
    const minRX = rm.x - rm.width / 2;
    const maxRX = rm.x + rm.width / 2;
    const minRZ = rm.z - rm.depth / 2;
    const maxRZ = rm.z + rm.depth / 2;
    const gridBay = `${findAxisSpan(minRX, maxRX, grid.xLines)} / ${findAxisSpan(minRZ, maxRZ, grid.zLines)}`;
    const areaSqm = Number((rm.width * rm.depth).toFixed(2));
    const areaSqft = Number((areaSqm * SQM_TO_SQFT).toFixed(1));
    const perim = Number((2 * (rm.width + rm.depth)).toFixed(2));
    const isWet =
      !rm.isVoid &&
      (rm.name.toLowerCase().includes('toilet') ||
        rm.name.toLowerCase().includes('bathroom') ||
        rm.name.toLowerCase().includes('pantry'));
    const dadoSqm = isWet ? Number((perim * 2.1).toFixed(2)) : 0;

    const inRoom = (el: BimElement, tol = 0.45) =>
      el.floorLevel === rm.floorLevel &&
      (el.roomLabel === rm.name ||
        (Math.abs(el.position[0] - rm.x) <= rm.width / 2 + tol &&
          Math.abs(el.position[2] - rm.z) <= rm.depth / 2 + tol));

    const rOpenings = openings.filter((o) => {
      const el = project.elements.find((e) => e.bimId === o.bimId);
      return el ? inRoom(el, 0.35) : false;
    });
    const rDoors = rOpenings.filter((o) => o.category === 'door' || o.category === 'rolling_shutter');
    const rWins = rOpenings.filter((o) => o.category === 'window');

    const rPop = project.elements.filter((e) => e.category === 'ceiling_pop' && inRoom(e, 0.25));
    const ceilingAreaSqm =
      rPop.length > 0
        ? Number(rPop.reduce((s, p) => s + p.dimensions[0] * p.dimensions[2], 0).toFixed(2))
        : rm.isVoid
          ? 0
          : areaSqm;

    const rFurn = project.elements.filter(
      (e) =>
        inRoom(e, 0.15) &&
        e.discipline === 'Interior' &&
        e.category !== 'ceiling_pop'
    );
    const rMep = project.elements.filter(
      (e) =>
        inRoom(e, 0.2) &&
        ['Plumbing', 'Electrical', 'HVAC'].includes(e.discipline) &&
        !['pipe_supply', 'pipe_drain', 'pipe_rain', 'conduit', 'duct'].includes(e.category)
    );

    const summarizeNames = (arr: BimElement[]) => {
      if (arr.length === 0) return 'None';
      const counts = new Map<string, number>();
      for (const a of arr) {
        const lbl = a.category.replace(/_/g, ' ');
        counts.set(lbl, (counts.get(lbl) ?? 0) + 1);
      }
      return Array.from(counts.entries())
        .map(([k, v]) => `${v}× ${k}`)
        .join(', ');
    };

    return {
      roomId: rm.id,
      roomName: rm.name,
      floorLevel: rm.floorLevel,
      floorName: floorLabel(rm.floorLevel),
      gridBay,
      lengthM: Number(rm.depth.toFixed(2)),
      widthM: Number(rm.width.toFixed(2)),
      areaSqm,
      areaSqft,
      perimeterM: perim,
      wallHeightM: Number(wallH.toFixed(2)),
      grossWallAreaSqm: Number((perim * wallH).toFixed(2)),
      dadoTileSqm: dadoSqm,
      ceilingAreaSqm,
      floorFinish: rm.floorFinish,
      doorsCount: rDoors.length,
      doorSizes: rDoors.map((d) => `${d.mark}:${d.widthM}×${d.heightM}m`).join(', ') || '-',
      windowsCount: rWins.length,
      windowSizes: rWins.map((w) => `${w.mark}:${w.widthM}×${w.heightM}m`).join(', ') || '-',
      furnitureAndShelves: summarizeNames(rFurn),
      mepPointsSummary: summarizeNames(rMep),
      isVoid: Boolean(rm.isVoid),
    };
  });

  // 5. CEILING & MEP SCHEDULE
  const ceilingCats = new Set([
    'ceiling_pop',
    'light_fixture',
    'tube_light',
    'fan',
    'ac_unit',
    'diffuser',
    'exhaust',
    'conduit',
    'db_panel',
    'switch_socket',
    'duct',
    'pipe_supply',
    'pipe_drain',
    'pipe_rain',
    'wall_shelf',
  ]);
  const ceilingMep: CeilingMepScheduleRow[] = project.elements
    .filter((e) => ceilingCats.has(e.category))
    .map((e) => {
      const meta = elementMeta.get(e.bimId)!;
      const isRoute = e.routePoints && e.routePoints.length >= 2;
      const sizeOrLength = isRoute
        ? `${computeRouteLengthM(e).toFixed(2)} m run`
        : e.diameterMm
          ? `${e.diameterMm} mm Ø`
          : `${e.dimensions[0].toFixed(2)}×${e.dimensions[1].toFixed(2)}×${e.dimensions[2].toFixed(2)} m`;
      return {
        bimId: e.bimId,
        floorLevel: e.floorLevel,
        floorName: floorLabel(e.floorLevel),
        roomName: meta.roomName,
        gridRef: meta.gridRef,
        category: e.category,
        name: e.name,
        zone: meta.zone,
        sizeOrLength,
        mountingHeightM: Number(e.position[1].toFixed(2)),
        material: e.material,
        concealed: Boolean(e.concealed),
      };
    });

  // Append Industrial Campus summary note into floorWise if present
  if (
    project.spec.buildingType === 'Industrial Facility' &&
    project.spec.industrialCampusBuildings &&
    project.spec.industrialCampusBuildings.length > 0
  ) {
    const cmpArea = project.spec.industrialCampusBuildings.reduce((s, b) => {
      const bnd = campusBuildingBounds(b);
      return s + bnd.width * bnd.depth * bnd.floors;
    }, 0);
    if (cmpArea > 0) {
      floorWise.push({
        floorLevel: 100,
        floorName: `Industrial Estate Campus (${project.spec.industrialCampusBuildings.length} Bldgs)`,
        elevationM: 0.45,
        builtUpAreaSqm: Number(cmpArea.toFixed(2)),
        concreteVolCum: Number((cmpArea * 0.28).toFixed(2)),
        formworkSqm: Number((cmpArea * 1.15).toFixed(2)),
        steelKg: Number((cmpArea * 34).toFixed(1)),
        extWallVolCum: Number((cmpArea * 0.14).toFixed(2)),
        extWallAreaSqm: Number((cmpArea * 0.72).toFixed(2)),
        intWallVolCum: Number((cmpArea * 0.06).toFixed(2)),
        intWallAreaSqm: Number((cmpArea * 0.48).toFixed(2)),
        plasterPaintSqm: Number((cmpArea * 1.6).toFixed(2)),
        floorTileSqm: Number((cmpArea * 0.92).toFixed(2)),
        ceilingPopSqm: 0,
        doorsCount: project.spec.industrialCampusBuildings.length * 2,
        windowsCount: project.spec.industrialCampusBuildings.length * 6,
        shuttersCount: project.spec.industrialCampusBuildings.filter((b) => b.pebEnabled).length * 2,
        openingAreaSqm: Number((project.spec.industrialCampusBuildings.length * 14).toFixed(2)),
        plumbingPipeM: Number((project.spec.industrialCampusBuildings.length * 28).toFixed(1)),
        electricalConduitM: Number((project.spec.industrialCampusBuildings.length * 46).toFixed(1)),
        hvacDuctM: Number((project.spec.industrialCampusBuildings.length * 18).toFixed(1)),
        fixturesCount: project.spec.industrialCampusBuildings.length * 12,
        wallShelvesCount: 0,
        totalElementsCount: project.spec.industrialCampusBuildings.length,
      });
    }
  }

  return {
    grid,
    openings,
    openingMap,
    floorWise,
    gridWise,
    externalInternal,
    roomWise,
    ceilingMep,
    elementMeta,
  };
}

export function formatBreakdownVol(valCum: number, unitSystem: UnitSystem): string {
  return unitSystem === 'imperial'
    ? `${(valCum * CUM_TO_CUFT).toFixed(1)} cu.ft`
    : `${valCum.toFixed(2)} m³`;
}

export function formatBreakdownArea(valSqm: number, unitSystem: UnitSystem): string {
  return unitSystem === 'imperial'
    ? `${(valSqm * SQM_TO_SQFT).toFixed(1)} sq.ft`
    : `${valSqm.toFixed(2)} m²`;
}

export function formatBreakdownWt(valKg: number, unitSystem: UnitSystem): string {
  return unitSystem === 'imperial'
    ? `${(valKg * KG_TO_LBS).toFixed(1)} lb`
    : `${valKg.toFixed(1)} kg`;
}
