import React, { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  Copy,
  Layers,
  Box,
  DoorOpen,
  Square,
  Sparkles,
  RotateCw,
  MousePointer2,
} from 'lucide-react';
import type {
  CustomFloorPlan,
  CustomOpeningItem,
  CustomRoomKind,
  CustomRoomRect,
  UnitSystem,
} from '../bim/types';
import { floorLabel, formatArea, formatLength } from '../bim/units';
import { NumericInput } from './NumericInput';

interface FloorPlanSketcherProps {
  plotWidthM: number;
  plotLengthM: number;
  floorsCount: number;
  initialPlans?: CustomFloorPlan[];
  unitSystem: UnitSystem;
  onConvertTo3D: (plans: CustomFloorPlan[]) => void;
}

type ToolMode = 'select' | 'draw_room' | 'place_opening';

const ROOM_META: Record<
  CustomRoomKind,
  { label: string; fill: string; stroke: string; short: string }
> = {
  living: { label: 'Living Hall', fill: '#FEF3C7', stroke: '#D97706', short: 'LIV' },
  kitchen: { label: 'Kitchen', fill: '#DCFCE7', stroke: '#16A34A', short: 'KIT' },
  dining: { label: 'Dining', fill: '#E0F2FE', stroke: '#0284C7', short: 'DIN' },
  bedroom: { label: 'Bedroom', fill: '#FCE7F3', stroke: '#DB2777', short: 'BED' },
  bathroom: { label: 'Bathroom / WC', fill: '#CCFBF1', stroke: '#0F766E', short: 'BATH' },
  corridor: { label: 'Corridor / Hallway', fill: '#E2E8F0', stroke: '#475569', short: 'CORR' },
  parking: { label: 'Car Parking', fill: '#E2E8F0', stroke: '#475569', short: 'PARK' },
  garden: { label: 'Garden / Lawn', fill: '#BBF7D0', stroke: '#15803D', short: 'GRD' },
  balcony: { label: 'Balcony Deck', fill: '#BAE6FD', stroke: '#0369A1', short: 'BAL' },
  staircase: { label: 'Staircase', fill: '#F1F5F9', stroke: '#334155', short: 'STAIR' },
  study: { label: 'Study / Puja', fill: '#EDE9FE', stroke: '#7C3AED', short: 'STD' },
  utility: { label: 'Utility / Wash', fill: '#F3F4F6', stroke: '#6B7280', short: 'UTIL' },
  office: { label: 'Office / Cabin', fill: '#FEF9C3', stroke: '#CA8A04', short: 'OFF' },
  ward: { label: 'Medical Ward', fill: '#DBEAFE', stroke: '#1D4ED8', short: 'WARD' },
};

const OPENING_META: Record<
  CustomOpeningItem['kind'],
  { label: string; defaultWidth: number; color: string }
> = {
  door: { label: 'Door', defaultWidth: 1.05, color: '#7C2D12' },
  window: { label: 'Window', defaultWidth: 1.4, color: '#0284C7' },
  balcony_door: { label: 'Balcony Door', defaultWidth: 1.35, color: '#B45309' },
  shutter: { label: 'Rolling Shutter', defaultWidth: 2.8, color: '#334155' },
};

function snapQ(val: number): number {
  return Number((Math.round(val * 4) / 4).toFixed(2));
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

const NON_WALL_KINDS = new Set<CustomRoomKind>(['garden', 'balcony']);

function pointInRect(
  px: number,
  pz: number,
  rm: { x: number; z: number; width: number; depth: number },
  pad = 0
): boolean {
  return (
    px >= rm.x - rm.width / 2 + pad &&
    px <= rm.x + rm.width / 2 - pad &&
    pz >= rm.z - rm.depth / 2 + pad &&
    pz <= rm.z + rm.depth / 2 - pad
  );
}

function isDoorBlockedByStair2D(
  px: number,
  pz: number,
  orient: 'horizontal' | 'vertical',
  stairs: CustomRoomRect[]
): boolean {
  return stairs.some((st) => {
    if (pointInRect(px, pz, st, 0.14)) return true;
    // -Z rear mid-landing wall blocks doors
    if (
      orient === 'horizontal' &&
      Math.abs(pz - (st.z - st.depth / 2)) < 0.34 &&
      px >= st.x - st.width / 2 - 0.25 &&
      px <= st.x + st.width / 2 + 0.25
    ) {
      return true;
    }
    // ±X side step walls block doors
    if (
      orient === 'vertical' &&
      (Math.abs(px - (st.x - st.width / 2)) < 0.34 ||
        Math.abs(px - (st.x + st.width / 2)) < 0.34) &&
      pz >= st.z - st.depth / 2 - 0.25 &&
      pz <= st.z + st.depth / 2 + 0.25
    ) {
      return true;
    }
    return false;
  });
}

function snapUpperFloorDoor2D(
  wx: number,
  wz: number,
  defaultOrient: 'horizontal' | 'vertical',
  rooms: CustomRoomRect[]
): { x: number; z: number; orientation: 'horizontal' | 'vertical'; hint?: string } {
  const enclosedRooms = rooms.filter(
    (r) => !NON_WALL_KINDS.has(r.kind) && r.kind !== 'staircase'
  );
  const stairs = rooms.filter((r) => r.kind === 'staircase');
  const balconies = rooms.filter((r) => r.kind === 'balcony');

  const hitBalcony = balconies.find((b) => pointInRect(wx, wz, b, -0.25));
  const hitStair = stairs.find((st) => pointInRect(wx, wz, st, -0.25));

  // Direct edge snap on valid enclosed room walls (plus +Z open stair entry edge)
  let bestDist = 0.75;
  let snapX = wx;
  let snapZ = wz;
  let orient = defaultOrient;
  let snappedValid = false;

  const tryCandidate = (cx: number, cz: number, co: 'horizontal' | 'vertical', dist: number) => {
    if (isDoorBlockedByStair2D(cx, cz, co, stairs)) return;
    if (balconies.some((b) => pointInRect(cx, cz, b, 0.24))) return;
    if (dist < bestDist) {
      bestDist = dist;
      snapX = cx;
      snapZ = cz;
      orient = co;
      snappedValid = true;
    }
  };

  for (const rm of enclosedRooms) {
    const x1 = rm.x - rm.width / 2;
    const x2 = rm.x + rm.width / 2;
    const z1 = rm.z - rm.depth / 2;
    const z2 = rm.z + rm.depth / 2;
    if (wx >= x1 - 0.4 && wx <= x2 + 0.4) {
      const clampedX = clamp(wx, x1 + 0.45, x2 - 0.45);
      tryCandidate(clampedX, z1, 'horizontal', Math.abs(wz - z1));
      tryCandidate(clampedX, z2, 'horizontal', Math.abs(wz - z2));
    }
    if (wz >= z1 - 0.4 && wz <= z2 + 0.4) {
      const clampedZ = clamp(wz, z1 + 0.45, z2 - 0.45);
      tryCandidate(x1, clampedZ, 'vertical', Math.abs(wx - x1));
      tryCandidate(x2, clampedZ, 'vertical', Math.abs(wx - x2));
    }
  }

  for (const st of stairs) {
    const x1 = st.x - st.width / 2;
    const x2 = st.x + st.width / 2;
    const zFront = st.z + st.depth / 2; // only +Z open landing wall is valid
    if (wx >= x1 - 0.35 && wx <= x2 + 0.35) {
      tryCandidate(st.x, zFront, 'horizontal', Math.abs(wz - zFront));
    }
  }

  if (snappedValid && !hitStair) {
    return { x: snapQ(snapX), z: snapQ(snapZ), orientation: orient };
  }

  // If clicked inside balcony/cantilever or inside/along blocked stair walls, project to nearest valid room wall
  let bestFallback: { x: number; z: number; orientation: 'horizontal' | 'vertical'; score: number } | null = null;
  for (const rm of enclosedRooms) {
    const x1 = rm.x - rm.width / 2;
    const x2 = rm.x + rm.width / 2;
    const z1 = rm.z - rm.depth / 2;
    const z2 = rm.z + rm.depth / 2;
    const cands: Array<{ x: number; z: number; orientation: 'horizontal' | 'vertical' }> = [
      { x: clamp(wx, x1 + 0.55, x2 - 0.55), z: z1, orientation: 'horizontal' },
      { x: clamp(wx, x1 + 0.55, x2 - 0.55), z: z2, orientation: 'horizontal' },
      { x: x1, z: clamp(wz, z1 + 0.55, z2 - 0.55), orientation: 'vertical' },
      { x: x2, z: clamp(wz, z1 + 0.55, z2 - 0.55), orientation: 'vertical' },
    ];
    for (const c of cands) {
      if (isDoorBlockedByStair2D(c.x, c.z, c.orientation, stairs)) continue;
      if (balconies.some((b) => pointInRect(c.x, c.z, b, 0.24))) continue;
      let score = Math.hypot(c.x - wx, c.z - wz);
      if (hitBalcony) {
        const touchesBal =
          Math.abs(c.z - (hitBalcony.z - hitBalcony.depth / 2)) < 0.45 ||
          Math.abs(c.z - (hitBalcony.z + hitBalcony.depth / 2)) < 0.45 ||
          Math.abs(c.x - (hitBalcony.x - hitBalcony.width / 2)) < 0.45 ||
          Math.abs(c.x - (hitBalcony.x + hitBalcony.width / 2)) < 0.45;
        if (!touchesBal) score += 100;
      }
      if (!bestFallback || score < bestFallback.score) {
        bestFallback = { ...c, score };
      }
    }
  }

  if (bestFallback) {
    return {
      x: snapQ(bestFallback.x),
      z: snapQ(bestFallback.z),
      orientation: bestFallback.orientation,
      hint: hitBalcony
        ? 'Upper-floor door snapped to room wall facing balcony (never floats in balcony/cantilever).'
        : hitStair
          ? 'Upper-floor door moved clear of staircase flights & mid-landing.'
          : undefined,
    };
  }

  return { x: snapQ(wx), z: snapQ(wz), orientation: orient };
}

export function createStarterCustomPlans(
  plotW: number,
  plotL: number,
  floorsCount: number
): CustomFloorPlan[] {
  const bW = Number(Math.max(7.2, Math.min(plotW - 1.8, plotW * 0.78)).toFixed(2));
  const bL = Number(Math.max(7.6, Math.min(plotL - 2.6, plotL * 0.66)).toFixed(2));
  const leftW = snapQ(bW * 0.5);
  const rightW = snapQ(bW - leftW);
  const rearD = snapQ(bL * 0.38);
  const midD = snapQ(bL * 0.34);
  const frontD = snapQ(bL - rearD - midD);
  const bTopZ = snapQ(-bL * 0.45);
  const bLeftX = snapQ(-bW / 2);

  const gfRooms: CustomRoomRect[] = [
    {
      id: 'RM-GF-PRK',
      label: 'Car Parking',
      kind: 'parking',
      x: snapQ(bLeftX + leftW / 2),
      z: snapQ(bTopZ + rearD + midD + frontD / 2),
      width: leftW,
      depth: frontD,
    },
    {
      id: 'RM-GF-LIV',
      label: 'Living Hall',
      kind: 'living',
      x: snapQ(bLeftX + leftW + rightW / 2),
      z: snapQ(bTopZ + rearD + midD + frontD / 2),
      width: rightW,
      depth: frontD,
    },
    {
      id: 'RM-GF-KIT',
      label: 'Modular Kitchen',
      kind: 'kitchen',
      x: snapQ(bLeftX + leftW / 2),
      z: snapQ(bTopZ + rearD + midD / 2),
      width: leftW,
      depth: midD,
    },
    {
      id: 'RM-GF-DIN',
      label: 'Dining Hall',
      kind: 'dining',
      x: snapQ(bLeftX + leftW + rightW * 0.3),
      z: snapQ(bTopZ + rearD + midD / 2),
      width: snapQ(rightW * 0.6),
      depth: midD,
    },
    {
      id: 'RM-GF-STR',
      label: 'Staircase',
      kind: 'staircase',
      x: snapQ(bLeftX + leftW + rightW * 0.8),
      z: snapQ(bTopZ + rearD + midD / 2),
      width: snapQ(rightW * 0.4),
      depth: midD,
    },
    {
      id: 'RM-GF-BTH',
      label: 'Common Bath',
      kind: 'bathroom',
      x: snapQ(bLeftX + Math.min(2.2, leftW * 0.45) / 2),
      z: snapQ(bTopZ + rearD / 2),
      width: snapQ(Math.min(2.2, leftW * 0.45)),
      depth: rearD,
    },
    {
      id: 'RM-GF-MBR',
      label: 'Master Bedroom',
      kind: 'bedroom',
      x: snapQ(bLeftX + leftW + rightW / 2),
      z: snapQ(bTopZ + rearD / 2),
      width: rightW,
      depth: rearD,
    },
    {
      id: 'RM-GF-UTL',
      label: 'Utility & Wash',
      kind: 'utility',
      x: snapQ(bLeftX + Math.min(2.2, leftW * 0.45) + (leftW - Math.min(2.2, leftW * 0.45)) / 2),
      z: snapQ(bTopZ + rearD / 2),
      width: snapQ(Math.max(1.8, leftW - Math.min(2.2, leftW * 0.45))),
      depth: rearD,
    },
    {
      id: 'RM-GF-GRD',
      label: 'Front Garden Lawn',
      kind: 'garden',
      x: snapQ(bLeftX + leftW + rightW / 2),
      z: snapQ(bTopZ + bL + 1.45),
      width: snapQ(Math.max(2.6, rightW - 0.3)),
      depth: 2.2,
    },
  ];

  const gfOpenings: CustomOpeningItem[] = [
    {
      id: 'OP-GF-1',
      kind: 'door',
      x: snapQ(bLeftX + leftW + rightW / 2),
      z: snapQ(bTopZ + bL),
      width: 1.2,
      orientation: 'horizontal',
    },
    {
      id: 'OP-GF-2',
      kind: 'window',
      x: snapQ(bLeftX + leftW + rightW * 0.8),
      z: snapQ(bTopZ + bL),
      width: 1.4,
      orientation: 'horizontal',
    },
    {
      id: 'OP-GF-3',
      kind: 'window',
      x: bLeftX,
      z: snapQ(bTopZ + rearD + midD / 2),
      width: 1.3,
      orientation: 'vertical',
    },
  ];

  const plans: CustomFloorPlan[] = [
    { floorLevel: 0, rooms: gfRooms, openings: gfOpenings },
  ];

  for (let f = 1; f < Math.max(2, floorsCount); f++) {
    const corrW = snapQ(Math.min(1.4, Math.max(1.15, rightW * 0.28)));
    const studyW = snapQ(Math.max(1.2, rightW * 0.56 - corrW * 0.5));
    const stairW = snapQ(Math.max(1.4, rightW - corrW - studyW));
    const f1Rooms: CustomRoomRect[] = [
      {
        id: `RM-F${f}-BAL`,
        label: 'Front Balcony',
        kind: 'balcony',
        x: snapQ(bLeftX + leftW + rightW / 2),
        z: snapQ(bTopZ + bL + 0.85),
        width: snapQ(rightW * 0.9),
        depth: 1.7,
      },
      {
        id: `RM-F${f}-CORR`,
        label: f === 1 ? '1F Corridor' : f === 2 ? '2F Corridor' : `Corridor F${f}`,
        kind: 'corridor',
        x: snapQ(bLeftX + leftW + corrW / 2),
        z: snapQ(bTopZ + rearD + midD / 2),
        width: corrW,
        depth: midD,
      },
      {
        id: `RM-F${f}-LNG`,
        label: 'Family Lounge',
        kind: 'living',
        x: snapQ(bLeftX + leftW + rightW / 2),
        z: snapQ(bTopZ + rearD + midD + frontD / 2),
        width: rightW,
        depth: frontD,
      },
      {
        id: `RM-F${f}-BR2`,
        label: `Bedroom ${f * 2}`,
        kind: 'bedroom',
        x: snapQ(bLeftX + leftW / 2),
        z: snapQ(bTopZ + rearD + (midD + frontD) / 2),
        width: leftW,
        depth: snapQ(midD + frontD),
      },
      {
        id: `RM-F${f}-STR`,
        label: 'Staircase',
        kind: 'staircase',
        x: snapQ(bLeftX + leftW + corrW + studyW + stairW / 2),
        z: snapQ(bTopZ + rearD + midD / 2),
        width: stairW,
        depth: midD,
      },
      {
        id: `RM-F${f}-STD`,
        label: 'Study & Puja',
        kind: 'study',
        x: snapQ(bLeftX + leftW + corrW + studyW / 2),
        z: snapQ(bTopZ + rearD + midD / 2),
        width: studyW,
        depth: midD,
      },
      {
        id: `RM-F${f}-BTH`,
        label: 'Attached Bath',
        kind: 'bathroom',
        x: snapQ(bLeftX + Math.min(2.2, leftW * 0.45) / 2),
        z: snapQ(bTopZ + rearD / 2),
        width: snapQ(Math.min(2.2, leftW * 0.45)),
        depth: rearD,
      },
      {
        id: `RM-F${f}-BR3`,
        label: `Bedroom ${f * 2 + 1}`,
        kind: 'bedroom',
        x: snapQ(bLeftX + leftW + rightW / 2),
        z: snapQ(bTopZ + rearD / 2),
        width: rightW,
        depth: rearD,
      },
    ];
    const f1Openings: CustomOpeningItem[] = [
      {
        id: `OP-F${f}-BAL`,
        kind: 'balcony_door',
        x: snapQ(bLeftX + leftW + rightW / 2),
        z: snapQ(bTopZ + bL),
        width: 1.3,
        orientation: 'horizontal',
      },
      {
        id: `OP-F${f}-WIN1`,
        kind: 'window',
        x: snapQ(bLeftX + leftW / 2),
        z: snapQ(bTopZ + bL),
        width: 1.4,
        orientation: 'horizontal',
      },
    ];
    plans.push({ floorLevel: f, rooms: f1Rooms, openings: f1Openings });
  }

  return plans;
}

export const FloorPlanSketcher: React.FC<FloorPlanSketcherProps> = ({
  plotWidthM,
  plotLengthM,
  floorsCount,
  initialPlans,
  unitSystem,
  onConvertTo3D,
}) => {
  const [plans, setPlans] = useState<CustomFloorPlan[]>(() =>
    initialPlans && initialPlans.length > 0
      ? initialPlans
      : createStarterCustomPlans(plotWidthM, plotLengthM, Math.max(3, floorsCount))
  );
  const [activeFloor, setActiveFloor] = useState<number>(0);
  const [tool, setTool] = useState<ToolMode>('select');
  const [roomBrush, setRoomBrush] = useState<CustomRoomKind>('bedroom');
  const [openingBrush, setOpeningBrush] = useState<CustomOpeningItem['kind']>('door');
  const [openingOrient, setOpeningOrient] = useState<'horizontal' | 'vertical'>('horizontal');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [snapNotice, setSnapNotice] = useState<string | null>(null);

  const [drawDraft, setDrawDraft] = useState<{
    startX: number;
    startZ: number;
    curX: number;
    curZ: number;
  } | null>(null);

  const dragRef = useRef<
    | {
        mode: 'move_room';
        id: string;
        offsetX: number;
        offsetZ: number;
      }
    | {
        mode: 'resize_room';
        id: string;
        anchorX: number;
        anchorZ: number;
      }
    | {
        mode: 'move_opening';
        id: string;
      }
    | null
  >(null);

  const svgRef = useRef<SVGSVGElement>(null);

  const svgW = 640;
  const svgH = 480;
  const pxPerM = Math.min(
    28,
    (svgW - 84) / Math.max(8, plotWidthM),
    (svgH - 76) / Math.max(10, plotLengthM)
  );
  const cx = svgW / 2;
  const cy = svgH / 2;
  const toSvgX = (wx: number) => cx + wx * pxPerM;
  const toSvgY = (wz: number) => cy + wz * pxPerM;

  const clientToWorld = (clientX: number, clientY: number): { wx: number; wz: number } => {
    const svg = svgRef.current;
    if (!svg) return { wx: 0, wz: 0 };
    const rect = svg.getBoundingClientRect();
    const sx = ((clientX - rect.left) / Math.max(1, rect.width)) * svgW;
    const sy = ((clientY - rect.top) / Math.max(1, rect.height)) * svgH;
    const wx = snapQ(clamp((sx - cx) / pxPerM, -plotWidthM / 2 + 0.25, plotWidthM / 2 - 0.25));
    const wz = snapQ(clamp((sy - cy) / pxPerM, -plotLengthM / 2 + 0.25, plotLengthM / 2 - 0.25));
    return { wx, wz };
  };

  const currentPlan = useMemo(
    () =>
      plans.find((p) => p.floorLevel === activeFloor) ??
      plans[0] ?? { floorLevel: activeFloor, rooms: [], openings: [] },
    [plans, activeFloor]
  );

  const updateCurrentPlan = (updater: (p: CustomFloorPlan) => CustomFloorPlan) => {
    setPlans((prev) => {
      const exists = prev.some((p) => p.floorLevel === activeFloor);
      if (!exists) {
        return [...prev, updater({ floorLevel: activeFloor, rooms: [], openings: [] })].sort(
          (a, b) => a.floorLevel - b.floorLevel
        );
      }
      return prev.map((p) => (p.floorLevel === activeFloor ? updater(p) : p));
    });
  };

  const selectedRoom = currentPlan.rooms.find((r) => r.id === selectedId) ?? null;
  const selectedOpening = currentPlan.openings.find((o) => o.id === selectedId) ?? null;

  const handleAddFloor = () => {
    const nextLvl = plans.length > 0 ? Math.max(...plans.map((p) => p.floorLevel)) + 1 : 0;
    const prevUpper = plans.find((p) => p.floorLevel === nextLvl - 1 && p.floorLevel > 0);
    const gf = plans.find((p) => p.floorLevel === 0);
    const sourcePlan = prevUpper ?? gf;
    const clonedRooms: CustomRoomRect[] = (sourcePlan?.rooms ?? [])
      .filter((r) => r.kind !== 'garden')
      .map((r, i) => ({
        ...r,
        id: `RM-F${nextLvl}-${Date.now().toString(36).slice(-3)}-${i}`,
        label:
          r.kind === 'parking'
            ? `Bedroom ${nextLvl * 2}`
            : r.kind === 'living'
              ? 'Upper Lounge'
              : r.kind === 'kitchen'
                ? 'Bedroom / Study'
                : r.label,
        kind: r.kind === 'parking' || r.kind === 'kitchen' ? 'bedroom' : r.kind,
      }));
    const clonedOpenings: CustomOpeningItem[] = prevUpper
      ? prevUpper.openings.map((op, i) => ({
          ...op,
          id: `OP-F${nextLvl}-${Date.now().toString(36).slice(-3)}-${i}`,
        }))
      : [];
    setPlans((prev) => [
      ...prev,
      {
        floorLevel: nextLvl,
        rooms: clonedRooms,
        openings: clonedOpenings,
      },
    ]);
    setActiveFloor(nextLvl);
    setSelectedId(null);
    setSnapNotice(null);
  };

  const handleCopyGfToCurrent = () => {
    const gf = plans.find((p) => p.floorLevel === 0);
    if (!gf || activeFloor === 0) return;
    const cloned: CustomRoomRect[] = gf.rooms
      .filter((r) => r.kind !== 'garden' && r.kind !== 'parking')
      .map((r, i) => ({
        ...r,
        id: `RM-F${activeFloor}-${Date.now().toString(36).slice(-3)}-${i}`,
      }));
    updateCurrentPlan((p) => ({ ...p, rooms: cloned }));
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const { wx, wz } = clientToWorld(e.clientX, e.clientY);

    if (tool === 'draw_room') {
      setDrawDraft({ startX: wx, startZ: wz, curX: wx, curZ: wz });
      return;
    }

    if (tool === 'place_opening') {
      let orient = openingOrient;
      let snapX = wx;
      let snapZ = wz;

      // Upper floors (1F, 2F+): keep Rolling Shutters & Windows free; guard doors from balcony decks & stair steps
      if (activeFloor > 0 && (openingBrush === 'door' || openingBrush === 'balcony_door')) {
        const res = snapUpperFloorDoor2D(wx, wz, openingOrient, currentPlan.rooms);
        snapX = res.x;
        snapZ = res.z;
        orient = res.orientation;
        setSnapNotice(res.hint ?? null);
      } else {
        setSnapNotice(null);
        // Auto-detect orientation if near a room wall
        let bestDist = 0.75;
        for (const rm of currentPlan.rooms) {
          const x1 = rm.x - rm.width / 2;
          const x2 = rm.x + rm.width / 2;
          const z1 = rm.z - rm.depth / 2;
          const z2 = rm.z + rm.depth / 2;
          if (wx >= x1 - 0.5 && wx <= x2 + 0.5) {
            if (Math.abs(wz - z1) < bestDist) {
              bestDist = Math.abs(wz - z1);
              snapZ = z1;
              orient = 'horizontal';
            }
            if (Math.abs(wz - z2) < bestDist) {
              bestDist = Math.abs(wz - z2);
              snapZ = z2;
              orient = 'horizontal';
            }
          }
          if (wz >= z1 - 0.5 && wz <= z2 + 0.5) {
            if (Math.abs(wx - x1) < bestDist) {
              bestDist = Math.abs(wx - x1);
              snapX = x1;
              orient = 'vertical';
            }
            if (Math.abs(wx - x2) < bestDist) {
              bestDist = Math.abs(wx - x2);
              snapX = x2;
              orient = 'vertical';
            }
          }
        }
      }

      const newOp: CustomOpeningItem = {
        id: `OP-${Date.now().toString(36).slice(-4).toUpperCase()}`,
        kind: openingBrush,
        x: snapQ(snapX),
        z: snapQ(snapZ),
        width: OPENING_META[openingBrush].defaultWidth,
        orientation: orient,
      };
      updateCurrentPlan((p) => ({ ...p, openings: [...p.openings, newOp] }));
      setSelectedId(newOp.id);
      return;
    }

    // Clicked empty background in select mode
    setSelectedId(null);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const { wx, wz } = clientToWorld(e.clientX, e.clientY);

    if (drawDraft) {
      setDrawDraft({ ...drawDraft, curX: wx, curZ: wz });
      return;
    }

    const drag = dragRef.current;
    if (!drag) return;

    if (drag.mode === 'move_room') {
      updateCurrentPlan((p) => ({
        ...p,
        rooms: p.rooms.map((rm) =>
          rm.id === drag.id
            ? {
                ...rm,
                x: snapQ(clamp(wx - drag.offsetX, -plotWidthM / 2 + rm.width / 2, plotWidthM / 2 - rm.width / 2)),
                z: snapQ(clamp(wz - drag.offsetZ, -plotLengthM / 2 + rm.depth / 2, plotLengthM / 2 - rm.depth / 2)),
              }
            : rm
        ),
      }));
    } else if (drag.mode === 'resize_room') {
      const nw = snapQ(Math.max(1.25, wx - drag.anchorX));
      const nd = snapQ(Math.max(1.25, wz - drag.anchorZ));
      updateCurrentPlan((p) => ({
        ...p,
        rooms: p.rooms.map((rm) =>
          rm.id === drag.id
            ? {
                ...rm,
                width: nw,
                depth: nd,
                x: snapQ(drag.anchorX + nw / 2),
                z: snapQ(drag.anchorZ + nd / 2),
              }
            : rm
        ),
      }));
    } else if (drag.mode === 'move_opening') {
      updateCurrentPlan((p) => ({
        ...p,
        openings: p.openings.map((op) => {
          if (op.id !== drag.id) return op;
          if (activeFloor > 0 && (op.kind === 'door' || op.kind === 'balcony_door')) {
            const res = snapUpperFloorDoor2D(wx, wz, op.orientation, p.rooms);
            if (res.hint) setSnapNotice(res.hint);
            return { ...op, x: res.x, z: res.z, orientation: res.orientation };
          }
          return { ...op, x: wx, z: wz };
        }),
      }));
    }
  };

  const handleCanvasPointerUp = () => {
    if (drawDraft) {
      const x1 = Math.min(drawDraft.startX, drawDraft.curX);
      const x2 = Math.max(drawDraft.startX, drawDraft.curX);
      const z1 = Math.min(drawDraft.startZ, drawDraft.curZ);
      const z2 = Math.max(drawDraft.startZ, drawDraft.curZ);
      const w = snapQ(x2 - x1);
      const d = snapQ(z2 - z1);
      if (w >= 1.0 && d >= 1.0) {
        const meta = ROOM_META[roomBrush];
        const countSame = currentPlan.rooms.filter((r) => r.kind === roomBrush).length;
        const newRm: CustomRoomRect = {
          id: `RM-F${activeFloor}-${Date.now().toString(36).slice(-4).toUpperCase()}`,
          label: countSame > 0 ? `${meta.label} ${countSame + 1}` : meta.label,
          kind: roomBrush,
          x: snapQ((x1 + x2) / 2),
          z: snapQ((z1 + z2) / 2),
          width: w,
          depth: d,
        };
        updateCurrentPlan((p) => ({ ...p, rooms: [...p.rooms, newRm] }));
        setSelectedId(newRm.id);
      }
      setDrawDraft(null);
    }
    dragRef.current = null;
  };

  const handleQuickAddRoom = (kind: CustomRoomKind) => {
    const meta = ROOM_META[kind];
    const w =
      kind === 'bathroom'
        ? 2.0
        : kind === 'corridor'
          ? 1.4
          : kind === 'garden'
            ? 3.5
            : kind === 'balcony'
              ? 3.4
              : 3.5;
    const d = kind === 'bathroom' ? 1.8 : kind === 'balcony' ? 1.6 : kind === 'corridor' ? 4.4 : 3.2;
    const offset = (currentPlan.rooms.length % 4) * 0.6 - 0.9;
    const newRm: CustomRoomRect = {
      id: `RM-F${activeFloor}-${Date.now().toString(36).slice(-4).toUpperCase()}`,
      label: meta.label,
      kind,
      x: snapQ(offset),
      z: snapQ(offset),
      width: w,
      depth: d,
    };
    updateCurrentPlan((p) => ({ ...p, rooms: [...p.rooms, newRm] }));
    setSelectedId(newRm.id);
    setTool('select');
  };

  const totalRoomsCount = plans.reduce((s, p) => s + p.rooms.length, 0);

  return (
    <div className="space-y-3">
      {/* Top Action Strip: Floor Tabs & Convert Button */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] font-semibold text-slate-700 mr-1 flex items-center gap-1">
            <Layers className="w-3.5 h-3.5 text-blue-600" />
            Floors:
          </span>
          {plans.map((pl) => (
            <button
              key={pl.floorLevel}
              type="button"
              onClick={() => {
                setActiveFloor(pl.floorLevel);
                setSelectedId(null);
              }}
              className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors ${
                activeFloor === pl.floorLevel
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {floorLabel(pl.floorLevel)} ({pl.rooms.length})
            </button>
          ))}
          <button
            type="button"
            onClick={handleAddFloor}
            className="flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border border-dashed border-blue-400 text-blue-700 bg-blue-50 hover:bg-blue-100"
          >
            <Plus className="w-3 h-3" />
            Add Floor
          </button>
          {activeFloor > 0 && (
            <button
              type="button"
              onClick={handleCopyGfToCurrent}
              className="flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-700"
            >
              <Copy className="w-3 h-3" />
              Copy GF Layout
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setPlans(createStarterCustomPlans(plotWidthM, plotLengthM, Math.max(2, floorsCount)));
              setActiveFloor(0);
              setSelectedId(null);
            }}
            className="flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-700"
          >
            <Sparkles className="w-3 h-3 text-amber-600" />
            Reset Starter 2BHK
          </button>
        </div>

        <button
          type="button"
          disabled={totalRoomsCount === 0}
          onClick={() => onConvertTo3D(plans)}
          className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded shadow-sm"
        >
          <Box className="w-3.5 h-3.5" />
          Convert 2D Plan to Real 3D Building
        </button>
      </div>

      {/* Main Split Editor: Left Palette/Tools | Center Interactive Plot | Right Selection Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Left Toolbox */}
        <div className="lg:col-span-4 space-y-3">
          <div className="p-2.5 border border-slate-200 rounded bg-white space-y-2">
            <div className="text-[11px] font-semibold text-slate-800">1. Sketcher Tool Mode</div>
            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={() => setTool('select')}
                className={`flex flex-col items-center gap-0.5 py-1.5 px-1 rounded border text-[11px] font-medium ${
                  tool === 'select'
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white'
                }`}
              >
                <MousePointer2 className="w-3.5 h-3.5" />
                Select
              </button>
              <button
                type="button"
                onClick={() => setTool('draw_room')}
                className={`flex flex-col items-center gap-0.5 py-1.5 px-1 rounded border text-[11px] font-medium ${
                  tool === 'draw_room'
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white'
                }`}
              >
                <Square className="w-3.5 h-3.5" />
                Draw Room
              </button>
              <button
                type="button"
                onClick={() => setTool('place_opening')}
                className={`flex flex-col items-center gap-0.5 py-1.5 px-1 rounded border text-[11px] font-medium ${
                  tool === 'place_opening'
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white'
                }`}
              >
                <DoorOpen className="w-3.5 h-3.5" />
                Door/Win
              </button>
            </div>
          </div>

          <div className="p-2.5 border border-slate-200 rounded bg-white space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-800">2. Room Rectangle Brush</span>
              <span className="text-[10px] text-slate-400">Drag on plot or +Add</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 max-h-52 overflow-y-auto pr-0.5">
              {(Object.keys(ROOM_META) as CustomRoomKind[]).map((kind) => {
                const m = ROOM_META[kind];
                const active = tool === 'draw_room' && roomBrush === kind;
                return (
                  <div key={kind} className="flex items-center gap-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => {
                        setRoomBrush(kind);
                        setTool('draw_room');
                      }}
                      className={`flex-1 min-w-0 flex items-center gap-1.5 px-1.5 py-1 rounded border text-left text-[11px] font-medium ${
                        active
                          ? 'border-blue-600 bg-blue-50 text-blue-900'
                          : 'border-slate-200 bg-slate-50 hover:bg-white text-slate-700'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-sm border shrink-0"
                        style={{ backgroundColor: m.fill, borderColor: m.stroke }}
                      />
                      <span className="truncate">{m.label}</span>
                    </button>
                    <button
                      type="button"
                      title={`Quick drop ${m.label}`}
                      onClick={() => handleQuickAddRoom(kind)}
                      className="p-1 border border-slate-200 rounded bg-white hover:bg-blue-50 text-blue-600 shrink-0"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="p-2.5 border border-slate-200 rounded bg-white space-y-2">
            <div className="text-[11px] font-semibold text-slate-800">3. Doors, Windows & Shutters</div>
            <div className="grid grid-cols-2 gap-1.5">
              {(Object.keys(OPENING_META) as CustomOpeningItem['kind'][]).map((ok) => {
                const m = OPENING_META[ok];
                const active = tool === 'place_opening' && openingBrush === ok;
                return (
                  <button
                    key={ok}
                    type="button"
                    onClick={() => {
                      setOpeningBrush(ok);
                      setTool('place_opening');
                    }}
                    className={`px-2 py-1 rounded border text-[11px] font-medium text-left truncate ${
                      active
                        ? 'border-blue-600 bg-blue-50 text-blue-900'
                        : 'border-slate-200 bg-slate-50 hover:bg-white text-slate-700'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() =>
                setOpeningOrient((o) => (o === 'horizontal' ? 'vertical' : 'horizontal'))
              }
              className="w-full flex items-center justify-center gap-1 py-1 px-2 border border-slate-200 rounded bg-slate-50 hover:bg-white text-[11px] text-slate-700"
            >
              <RotateCw className="w-3 h-3" />
              Default Wall: {openingOrient === 'horizontal' ? 'Front/Rear (Horizontal)' : 'Left/Right (Vertical)'}
            </button>
          </div>
        </div>

        {/* Center Interactive Plot SVG Canvas */}
        <div className="lg:col-span-5 border border-slate-200 rounded bg-slate-50 p-2 flex flex-col">
          <div className="flex items-center justify-between text-[11px] text-slate-600 mb-1.5 px-1">
            <span>
              <b>{floorLabel(activeFloor)}</b> · Plot {formatLength(plotWidthM, unitSystem)} ×{' '}
              {formatLength(plotLengthM, unitSystem)}
            </span>
            <span className="text-slate-500">
              {tool === 'draw_room'
                ? `Drag rectangle to draw ${ROOM_META[roomBrush].label}`
                : tool === 'place_opening'
                  ? activeFloor > 0 && (openingBrush === 'door' || openingBrush === 'balcony_door')
                    ? `Click room wall to place ${OPENING_META[openingBrush].label} (clear of stairs & balcony decks)`
                    : `Click wall edge to place ${OPENING_META[openingBrush].label}`
                  : 'Drag rooms to move · Drag blue corner to resize'}
            </span>
          </div>
          {snapNotice && (
            <div className="mb-1.5 px-2 py-1 text-[11px] bg-amber-50 border border-amber-200 text-amber-800 rounded flex items-center justify-between gap-2">
              <span>{snapNotice}</span>
              <button
                type="button"
                onClick={() => setSnapNotice(null)}
                className="text-[10px] font-semibold text-amber-700 hover:underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}
          <svg
            ref={svgRef}
            viewBox={`0 0 ${svgW} ${svgH}`}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            onPointerLeave={handleCanvasPointerUp}
            className="w-full h-[380px] bg-white border border-slate-200 rounded select-none touch-none cursor-crosshair"
          >
            <defs>
              <pattern id="sketch-grid" width={pxPerM} height={pxPerM} patternUnits="userSpaceOnUse">
                <path d={`M ${pxPerM} 0 L 0 0 0 ${pxPerM}`} fill="none" stroke="#E2E8F0" strokeWidth="0.6" />
              </pattern>
            </defs>
            <rect width={svgW} height={svgH} fill="url(#sketch-grid)" />

            {/* Plot Boundary */}
            <rect
              x={toSvgX(-plotWidthM / 2)}
              y={toSvgY(-plotLengthM / 2)}
              width={plotWidthM * pxPerM}
              height={plotLengthM * pxPerM}
              fill="#F8FAFC"
              stroke="#334155"
              strokeWidth="1.8"
              strokeDasharray="6 3"
            />

            {/* Road Front Indicator */}
            <text
              x={cx}
              y={toSvgY(plotLengthM / 2) + 16}
              textAnchor="middle"
              fontSize="10"
              fontWeight="700"
              fill="#475569"
            >
              FRONT STREET / MAIN GATE APPROACH (+Z)
            </text>
            <text
              x={cx}
              y={toSvgY(-plotLengthM / 2) - 8}
              textAnchor="middle"
              fontSize="9"
              fill="#94A3B8"
            >
              REAR SETBACK (-Z)
            </text>

            {/* Drawn Room Rectangles */}
            {currentPlan.rooms.map((rm) => {
              const meta = ROOM_META[rm.kind] ?? ROOM_META.living;
              const rx = toSvgX(rm.x - rm.width / 2);
              const ry = toSvgY(rm.z - rm.depth / 2);
              const rw = rm.width * pxPerM;
              const rd = rm.depth * pxPerM;
              const isSel = selectedId === rm.id;
              return (
                <g
                  key={rm.id}
                  onPointerDown={(e) => {
                    if (tool !== 'select') return;
                    e.stopPropagation();
                    const { wx, wz } = clientToWorld(e.clientX, e.clientY);
                    setSelectedId(rm.id);
                    dragRef.current = {
                      mode: 'move_room',
                      id: rm.id,
                      offsetX: wx - rm.x,
                      offsetZ: wz - rm.z,
                    };
                  }}
                  className={tool === 'select' ? 'cursor-move' : ''}
                >
                  <rect
                    x={rx}
                    y={ry}
                    width={rw}
                    height={rd}
                    fill={meta.fill}
                    fillOpacity={0.82}
                    stroke={isSel ? '#2563EB' : meta.stroke}
                    strokeWidth={isSel ? 2.5 : 1.5}
                  />
                  <text
                    x={toSvgX(rm.x)}
                    y={toSvgY(rm.z) - 3}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="700"
                    fill="#0F172A"
                    pointerEvents="none"
                  >
                    {rm.label}
                  </text>
                  <text
                    x={toSvgX(rm.x)}
                    y={toSvgY(rm.z) + 9}
                    textAnchor="middle"
                    fontSize="8"
                    fontFamily="IBM Plex Mono, monospace"
                    fill="#334155"
                    pointerEvents="none"
                  >
                    {rm.width.toFixed(1)}×{rm.depth.toFixed(1)}m ({formatArea(rm.width * rm.depth, unitSystem)})
                  </text>
                  {isSel && tool === 'select' && (
                    <rect
                      x={rx + rw - 6}
                      y={ry + rd - 6}
                      width={12}
                      height={12}
                      rx={2}
                      fill="#2563EB"
                      stroke="#FFFFFF"
                      strokeWidth={1.5}
                      className="cursor-nwse-resize"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        dragRef.current = {
                          mode: 'resize_room',
                          id: rm.id,
                          anchorX: rm.x - rm.width / 2,
                          anchorZ: rm.z - rm.depth / 2,
                        };
                      }}
                    />
                  )}
                </g>
              );
            })}

            {/* Drawn Doors, Windows & Shutters */}
            {currentPlan.openings.map((op) => {
              const meta = OPENING_META[op.kind] ?? OPENING_META.door;
              const isHoriz = op.orientation === 'horizontal';
              const wPx = isHoriz ? Math.max(10, op.width * pxPerM) : 8;
              const dPx = isHoriz ? 8 : Math.max(10, op.width * pxPerM);
              const ox = toSvgX(op.x) - wPx / 2;
              const oy = toSvgY(op.z) - dPx / 2;
              const isSel = selectedId === op.id;
              return (
                <g
                  key={op.id}
                  onPointerDown={(e) => {
                    if (tool !== 'select') return;
                    e.stopPropagation();
                    setSelectedId(op.id);
                    dragRef.current = { mode: 'move_opening', id: op.id };
                  }}
                  className={tool === 'select' ? 'cursor-grab' : ''}
                >
                  <rect
                    x={ox}
                    y={oy}
                    width={wPx}
                    height={dPx}
                    rx={2}
                    fill={meta.color}
                    stroke={isSel ? '#2563EB' : '#FFFFFF'}
                    strokeWidth={isSel ? 2 : 1}
                  />
                  <text
                    x={toSvgX(op.x)}
                    y={toSvgY(op.z) - (isHoriz ? 7 : 0)}
                    textAnchor="middle"
                    fontSize="7.5"
                    fontWeight="700"
                    fill="#0F172A"
                    pointerEvents="none"
                  >
                    {op.kind === 'window'
                      ? 'W'
                      : op.kind === 'shutter'
                        ? 'RS'
                        : op.kind === 'balcony_door'
                          ? 'BD'
                          : 'D'}
                  </text>
                </g>
              );
            })}

            {/* Active Rubber-band Draw Box */}
            {drawDraft && (
              <rect
                x={toSvgX(Math.min(drawDraft.startX, drawDraft.curX))}
                y={toSvgY(Math.min(drawDraft.startZ, drawDraft.curZ))}
                width={Math.max(4, Math.abs(drawDraft.curX - drawDraft.startX) * pxPerM)}
                height={Math.max(4, Math.abs(drawDraft.curZ - drawDraft.startZ) * pxPerM)}
                fill={ROOM_META[roomBrush].fill}
                fillOpacity={0.55}
                stroke="#2563EB"
                strokeWidth="2"
                strokeDasharray="4 2"
              />
            )}
          </svg>
        </div>

        {/* Right Selection Properties */}
        <div className="lg:col-span-3 space-y-3">
          {selectedRoom ? (
            <div className="p-3 border border-slate-200 rounded bg-white space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">Selected Room</span>
                <button
                  type="button"
                  onClick={() => {
                    updateCurrentPlan((p) => ({
                      ...p,
                      rooms: p.rooms.filter((r) => r.id !== selectedRoom.id),
                    }));
                    setSelectedId(null);
                  }}
                  className="flex items-center gap-1 px-2 py-1 rounded bg-red-50 text-red-700 border border-red-200 hover:bg-red-100"
                >
                  <Trash2 className="w-3 h-3" />
                  Delete
                </button>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">Room Name</label>
                <input
                  type="text"
                  value={selectedRoom.label}
                  onChange={(e) =>
                    updateCurrentPlan((p) => ({
                      ...p,
                      rooms: p.rooms.map((r) =>
                        r.id === selectedRoom.id ? { ...r, label: e.target.value } : r
                      ),
                    }))
                  }
                  className="w-full px-2 py-1 border border-slate-200 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">Room Function</label>
                <select
                  value={selectedRoom.kind}
                  onChange={(e) =>
                    updateCurrentPlan((p) => ({
                      ...p,
                      rooms: p.rooms.map((r) =>
                        r.id === selectedRoom.id
                          ? { ...r, kind: e.target.value as CustomRoomKind }
                          : r
                      ),
                    }))
                  }
                  className="w-full px-2 py-1 border border-slate-200 rounded bg-white"
                >
                  {(Object.keys(ROOM_META) as CustomRoomKind[]).map((k) => (
                    <option key={k} value={k}>
                      {ROOM_META[k].label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-0.5">Width (m)</label>
                  <NumericInput
                    step={0.25}
                    min={1}
                    max={plotWidthM}
                    value={selectedRoom.width}
                    onChange={(val) =>
                      updateCurrentPlan((p) => ({
                        ...p,
                        rooms: p.rooms.map((r) => (r.id === selectedRoom.id ? { ...r, width: val } : r)),
                      }))
                    }
                    className="w-full px-2 py-1 border border-slate-200 rounded font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-0.5">Depth (m)</label>
                  <NumericInput
                    step={0.25}
                    min={1}
                    max={plotLengthM}
                    value={selectedRoom.depth}
                    onChange={(val) =>
                      updateCurrentPlan((p) => ({
                        ...p,
                        rooms: p.rooms.map((r) => (r.id === selectedRoom.id ? { ...r, depth: val } : r)),
                      }))
                    }
                    className="w-full px-2 py-1 border border-slate-200 rounded font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-0.5">Center X (m)</label>
                  <NumericInput
                    step={0.25}
                    value={selectedRoom.x}
                    onChange={(val) =>
                      updateCurrentPlan((p) => ({
                        ...p,
                        rooms: p.rooms.map((r) => (r.id === selectedRoom.id ? { ...r, x: val } : r)),
                      }))
                    }
                    className="w-full px-2 py-1 border border-slate-200 rounded font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-0.5">Center Z (m)</label>
                  <NumericInput
                    step={0.25}
                    value={selectedRoom.z}
                    onChange={(val) =>
                      updateCurrentPlan((p) => ({
                        ...p,
                        rooms: p.rooms.map((r) => (r.id === selectedRoom.id ? { ...r, z: val } : r)),
                      }))
                    }
                    className="w-full px-2 py-1 border border-slate-200 rounded font-mono"
                  />
                </div>
              </div>
              <div className="p-2 bg-slate-50 rounded text-[11px] text-slate-600">
                Auto-populates real 3D walls, slab, ceiling lights, appliances &amp; sanitary fixtures for <b>{ROOM_META[selectedRoom.kind].label}</b>.
              </div>
            </div>
          ) : selectedOpening ? (
            <div className="p-3 border border-slate-200 rounded bg-white space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">Selected Opening</span>
                <button
                  type="button"
                  onClick={() => {
                    updateCurrentPlan((p) => ({
                      ...p,
                      openings: p.openings.filter((o) => o.id !== selectedOpening.id),
                    }));
                    setSelectedId(null);
                  }}
                  className="flex items-center gap-1 px-2 py-1 rounded bg-red-50 text-red-700 border border-red-200 hover:bg-red-100"
                >
                  <Trash2 className="w-3 h-3" />
                  Delete
                </button>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">Opening Type</label>
                <select
                  value={selectedOpening.kind}
                  onChange={(e) =>
                    updateCurrentPlan((p) => ({
                      ...p,
                      openings: p.openings.map((o) =>
                        o.id === selectedOpening.id
                          ? { ...o, kind: e.target.value as CustomOpeningItem['kind'] }
                          : o
                      ),
                    }))
                  }
                  className="w-full px-2 py-1 border border-slate-200 rounded bg-white"
                >
                  {(Object.keys(OPENING_META) as CustomOpeningItem['kind'][]).map((ok) => (
                    <option key={ok} value={ok}>
                      {OPENING_META[ok].label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-0.5">Width (m)</label>
                  <NumericInput
                    step={0.1}
                    min={0.6}
                    max={5}
                    value={selectedOpening.width}
                    onChange={(val) =>
                      updateCurrentPlan((p) => ({
                        ...p,
                        openings: p.openings.map((o) =>
                          o.id === selectedOpening.id ? { ...o, width: val } : o
                        ),
                      }))
                    }
                    className="w-full px-2 py-1 border border-slate-200 rounded font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-0.5">Wall Direction</label>
                  <select
                    value={selectedOpening.orientation}
                    onChange={(e) =>
                      updateCurrentPlan((p) => ({
                        ...p,
                        openings: p.openings.map((o) =>
                          o.id === selectedOpening.id
                            ? { ...o, orientation: e.target.value as 'horizontal' | 'vertical' }
                            : o
                        ),
                      }))
                    }
                    className="w-full px-2 py-1 border border-slate-200 rounded bg-white"
                  >
                    <option value="horizontal">Horizontal (F/R)</option>
                    <option value="vertical">Vertical (L/R)</option>
                  </select>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-3 border border-slate-200 rounded bg-white space-y-2 text-xs text-slate-600">
              <div className="font-semibold text-slate-900">How 2D -&gt; 3D Works</div>
              <ul className="list-disc pl-4 space-y-1 text-[11px]">
                <li>Draw or adjust rectangles for Kitchen, Hall, Bedrooms, Bathrooms, Parking, Garden &amp; Balcony on <b>GF, 1F, 2F...</b></li>
                <li>Place Doors, Balcony Doors &amp; Windows along room walls.</li>
                <li>Shared interior edges auto-generate internal connecting doors &amp; partition walls.</li>
                <li>Click <b>Convert 2D Plan to Real 3D Building</b> to generate footings, columns, beams, walls, furniture, appliances, MEP &amp; BOQ!</li>
              </ul>
            </div>
          )}

          {/* Floor Room Summary */}
          <div className="p-2.5 border border-slate-200 rounded bg-white space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-800">
              {floorLabel(activeFloor)} Summary ({currentPlan.rooms.length} Rooms ·{' '}
              {currentPlan.openings.length} Openings)
            </div>
            <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 text-[11px]">
              {currentPlan.rooms.map((rm) => (
                <button
                  key={rm.id}
                  type="button"
                  onClick={() => setSelectedId(rm.id)}
                  className={`w-full py-1 px-1.5 flex items-center justify-between text-left rounded ${
                    selectedId === rm.id ? 'bg-blue-50 text-blue-800 font-semibold' : 'hover:bg-slate-50'
                  }`}
                >
                  <span className="truncate">{rm.label}</span>
                  <span className="font-mono text-[10px] text-slate-500">
                    {rm.width.toFixed(1)}×{rm.depth.toFixed(1)}m
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
