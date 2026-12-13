import React, { useMemo, useState } from 'react';
import {
  Box,
  Copy,
  Layers,
  PenTool,
  Plus,
  Route,
  Trash2,
} from 'lucide-react';
import {
  buildSpecFromCustomProgram,
  createCustomProgramPreset,
  solveCustomBuildingProgram,
  type CustomBuildingArchetype,
  type CustomBuildingProgram,
  type CustomProgramFloor,
  type CustomProgramRoom,
  type CustomRoomWing,
} from '../bim/customBuildingBuilder';
import type {
  BuildingType,
  CustomFloorPlan,
  CustomRoomKind,
  DesignPackageTier,
  FootprintStyle,
  ProjectSpec,
  RoofStyle,
  UnitSystem,
  WallMaterialType,
} from '../bim/types';
import { feetToMeters, floorLabel, formatArea, formatLength, metersToFeet } from '../bim/units';
import { NumericInput } from './NumericInput';

interface CustomBuildingBuilderProps {
  baseSpec: ProjectSpec;
  unitSystem: UnitSystem;
  onBuildCustom3D: (nextSpec: ProjectSpec, note: string) => void;
  onOpenInSketcher: (plans: CustomFloorPlan[], programSpec: ProjectSpec) => void;
}

const ARCHETYPE_OPTIONS: Array<{
  id: CustomBuildingArchetype;
  title: string;
  subtitle: string;
}> = [
  {
    id: 'house_corridors',
    title: 'G+2 Residence (1F & 2F Corridors)',
    subtitle: 'GF Living/Kitchen + 1F & 2F Corridors linking suites',
  },
  {
    id: 'mixed_use',
    title: 'Commercial + Home G+2',
    subtitle: 'GF Showroom + 1F Office Corridor + 2F Suites',
  },
  {
    id: 'clinic_ward',
    title: 'Clinic & Wards G+2',
    subtitle: 'GF OPD + 1F & 2F Medical Corridors + ICU',
  },
  {
    id: 'blank_shell',
    title: 'Start Minimal (Custom Core)',
    subtitle: 'Clean G+2 starter shell to add your own rooms',
  },
];

const ROOM_PALETTE: Array<{
  kind: CustomRoomKind;
  label: string;
  defaultDepth: number;
  fill: string;
  stroke: string;
}> = [
  { kind: 'living', label: 'Living Hall', defaultDepth: 4.2, fill: '#FEF3C7', stroke: '#D97706' },
  { kind: 'bedroom', label: 'Bedroom', defaultDepth: 4.0, fill: '#FCE7F3', stroke: '#DB2777' },
  { kind: 'kitchen', label: 'Kitchen', defaultDepth: 3.4, fill: '#DCFCE7', stroke: '#16A34A' },
  { kind: 'dining', label: 'Dining', defaultDepth: 3.6, fill: '#E0F2FE', stroke: '#0284C7' },
  { kind: 'bathroom', label: 'Bathroom', defaultDepth: 2.0, fill: '#CCFBF1', stroke: '#0F766E' },
  { kind: 'study', label: 'Study / Puja', defaultDepth: 3.2, fill: '#EDE9FE', stroke: '#7C3AED' },
  { kind: 'office', label: 'Office / Cabin', defaultDepth: 4.0, fill: '#FEF9C3', stroke: '#CA8A04' },
  { kind: 'utility', label: 'Utility / Store', defaultDepth: 2.8, fill: '#F3F4F6', stroke: '#6B7280' },
  { kind: 'balcony', label: 'Balcony (1F+)', defaultDepth: 1.6, fill: '#BAE6FD', stroke: '#0369A1' },
  { kind: 'parking', label: 'Parking (GF)', defaultDepth: 4.0, fill: '#E2E8F0', stroke: '#475569' },
  { kind: 'garden', label: 'Garden (GF)', defaultDepth: 2.0, fill: '#BBF7D0', stroke: '#15803D' },
  { kind: 'ward', label: 'Clinic / Ward', defaultDepth: 4.4, fill: '#DBEAFE', stroke: '#1D4ED8' },
];

const STYLE_LOOKUP: Record<CustomRoomKind, { fill: string; stroke: string; short: string }> = {
  living: { fill: '#FEF3C7', stroke: '#D97706', short: 'LIV' },
  kitchen: { fill: '#DCFCE7', stroke: '#16A34A', short: 'KIT' },
  dining: { fill: '#E0F2FE', stroke: '#0284C7', short: 'DIN' },
  bedroom: { fill: '#FCE7F3', stroke: '#DB2777', short: 'BED' },
  bathroom: { fill: '#CCFBF1', stroke: '#0F766E', short: 'BATH' },
  corridor: { fill: '#E2E8F0', stroke: '#334155', short: 'CORR' },
  parking: { fill: '#E2E8F0', stroke: '#475569', short: 'PARK' },
  garden: { fill: '#BBF7D0', stroke: '#15803D', short: 'GRD' },
  balcony: { fill: '#BAE6FD', stroke: '#0369A1', short: 'BAL' },
  staircase: { fill: '#F1F5F9', stroke: '#334155', short: 'STAIR' },
  study: { fill: '#EDE9FE', stroke: '#7C3AED', short: 'STD' },
  utility: { fill: '#F3F4F6', stroke: '#6B7280', short: 'UTIL' },
  office: { fill: '#FEF9C3', stroke: '#CA8A04', short: 'OFF' },
  ward: { fill: '#DBEAFE', stroke: '#1D4ED8', short: 'WARD' },
};

export const CustomBuildingBuilder: React.FC<CustomBuildingBuilderProps> = ({
  baseSpec,
  unitSystem,
  onBuildCustom3D,
  onOpenInSketcher,
}) => {
  const [archetype, setArchetype] = useState<CustomBuildingArchetype>('house_corridors');
  const [program, setProgram] = useState<CustomBuildingProgram>(() => {
    const preset = createCustomProgramPreset(
      'house_corridors',
      baseSpec.plotWidthM,
      baseSpec.plotLengthM
    );
    return {
      ...preset,
      floorHeightM: baseSpec.floorHeightM,
      interiorTier: baseSpec.interiorTier ?? 'Premium',
      exteriorTier: baseSpec.exteriorTier ?? 'Premium',
    };
  });
  const [activeFloorIdx, setActiveFloorIdx] = useState<number>(1); // Default inspect 1F corridor immediately!

  const solvedPlans = useMemo(() => solveCustomBuildingProgram(program), [program]);
  const safeFloorIdx = Math.min(activeFloorIdx, Math.max(0, program.floors.length - 1));
  const currentFloor = program.floors[safeFloorIdx] ?? program.floors[0];
  const currentSolvedPlan = solvedPlans[safeFloorIdx] ?? solvedPlans[0];

  const handleApplyArchetype = (nextArch: CustomBuildingArchetype) => {
    setArchetype(nextArch);
    setProgram(createCustomProgramPreset(nextArch, program.plotWidthM, program.plotLengthM));
    setActiveFloorIdx(1);
  };

  const updateFloor = (idx: number, patch: Partial<CustomProgramFloor>) => {
    setProgram((prev) => ({
      ...prev,
      floors: prev.floors.map((fl, i) => (i === idx ? { ...fl, ...patch } : fl)),
    }));
  };

  const handleAddFloor = () => {
    if (program.floors.length >= 8) return;
    const nextIdx = program.floors.length;
    const newFloor: CustomProgramFloor = {
      floorLevel: nextIdx,
      includeCorridor: true,
      corridorLabel: `${nextIdx}F Corridor Passage`,
      corridorWidthM: 1.35,
      rooms: [
        {
          id: `r-f${nextIdx}-1`,
          label: `Bedroom ${nextIdx}F-A`,
          kind: 'bedroom',
          wing: 'left',
          targetDepthM: 4.0,
        },
        {
          id: `r-f${nextIdx}-2`,
          label: `Bathroom ${nextIdx}F`,
          kind: 'bathroom',
          wing: 'left',
          targetDepthM: 2.0,
        },
        {
          id: `r-f${nextIdx}-3`,
          label: `Upper Lounge ${nextIdx}F`,
          kind: 'living',
          wing: 'right',
          targetDepthM: 4.2,
        },
      ],
    };
    setProgram((prev) => ({ ...prev, floors: [...prev.floors, newFloor] }));
    setActiveFloorIdx(nextIdx);
  };

  const handleRemoveFloor = (idx: number) => {
    if (program.floors.length <= 1 || idx === 0) return;
    setProgram((prev) => ({
      ...prev,
      floors: prev.floors
        .filter((_, i) => i !== idx)
        .map((fl, reIdx) => ({ ...fl, floorLevel: reIdx })),
    }));
    setActiveFloorIdx(Math.max(0, idx - 1));
  };

  const handleCopyPreviousFloor = () => {
    if (safeFloorIdx === 0) return;
    const src = program.floors[safeFloorIdx - 1];
    if (!src) return;
    updateFloor(safeFloorIdx, {
      rooms: src.rooms
        .filter((r) => r.kind !== 'parking' && r.kind !== 'garden')
        .map((r, i) => ({
          ...r,
          id: `cp-f${safeFloorIdx}-${i}-${Date.now().toString(36).slice(-3)}`,
          label: r.label.replace(/GF|1F|2F|3F/g, `${safeFloorIdx}F`),
        })),
    });
  };

  const handleAddRoom = (kind: CustomRoomKind) => {
    const meta = ROOM_PALETTE.find((m) => m.kind === kind) ?? ROOM_PALETTE[0];
    const count = currentFloor.rooms.filter((r) => r.kind === kind).length + 1;
    const tag = safeFloorIdx === 0 ? 'GF' : `${safeFloorIdx}F`;
    const newRoom: CustomProgramRoom = {
      id: `rm-${safeFloorIdx}-${Date.now().toString(36).slice(-4)}`,
      label: `${meta.label.replace(/\s*\(.*\)/, '')} ${tag}${count > 1 ? `-${count}` : ''}`,
      kind,
      wing: kind === 'living' || kind === 'dining' || kind === 'balcony' ? 'right' : 'auto',
      targetDepthM: meta.defaultDepth,
    };
    updateFloor(safeFloorIdx, { rooms: [...currentFloor.rooms, newRoom] });
  };

  const handleUpdateRoom = (roomId: string, patch: Partial<CustomProgramRoom>) => {
    updateFloor(safeFloorIdx, {
      rooms: currentFloor.rooms.map((r) => (r.id === roomId ? { ...r, ...patch } : r)),
    });
  };

  const handleDeleteRoom = (roomId: string) => {
    updateFloor(safeFloorIdx, {
      rooms: currentFloor.rooms.filter((r) => r.id !== roomId),
    });
  };

  const handleBuildNow = () => {
    const builtSpec = buildSpecFromCustomProgram(baseSpec, program);
    const totalRooms = solvedPlans.reduce((s, p) => s + p.rooms.length, 0);
    onBuildCustom3D(
      builtSpec,
      `Custom Modular Building (${program.floors.length}F, ${totalRooms} spaces incl. 1F/2F corridors)`
    );
  };

  const handleSendToSketcher = () => {
    const builtSpec = buildSpecFromCustomProgram(baseSpec, program);
    onOpenInSketcher(solvedPlans, builtSpec);
  };

  // Preview SVG transform
  const svgW = 420;
  const svgH = 380;
  const pxPerM = Math.min(
    22,
    (svgW - 56) / Math.max(8, program.plotWidthM),
    (svgH - 56) / Math.max(10, program.plotLengthM)
  );
  const cx = svgW / 2;
  const cy = svgH / 2;
  const toX = (wx: number) => cx + wx * pxPerM;
  const toY = (wz: number) => cy + wz * pxPerM;

  const totalBuiltAreaM2 = solvedPlans.reduce(
    (sum, pl) =>
      sum +
      pl.rooms
        .filter((r) => r.kind !== 'garden')
        .reduce((rs, r) => rs + r.width * r.depth, 0),
    0
  );
  const corridorCount = solvedPlans.reduce(
    (s, pl) => s + pl.rooms.filter((r) => r.kind === 'corridor').length,
    0
  );

  return (
    <div className="space-y-3" data-testid="custom-building-builder">
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded">
        <div>
          <div className="text-sm font-bold text-slate-900">
            Create My Own Building (Floor-by-Floor Room &amp; Corridor Composer)
          </div>
          <div className="text-[11px] text-slate-500 font-variant-numeric tabular-nums">
            {program.floors.length} Floors · {solvedPlans.reduce((s, p) => s + p.rooms.length, 0)} Total Spaces ·{' '}
            {corridorCount} Corridors (1F/2F) · Est. Area {formatArea(totalBuiltAreaM2, unitSystem)}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSendToSketcher}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded whitespace-nowrap shrink-0"
          >
            <PenTool className="w-3.5 h-3.5 text-slate-600" />
            Fine-Tune in 2D Sketcher
          </button>
          <button
            type="button"
            data-testid="build-custom-3d-btn"
            onClick={handleBuildNow}
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded shadow-sm whitespace-nowrap shrink-0"
          >
            <Box className="w-3.5 h-3.5" />
            Build My Custom 3D Building
          </button>
        </div>
      </div>

      {/* Quick Starter Blueprint Selector */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {ARCHETYPE_OPTIONS.map((opt) => {
          const active = archetype === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleApplyArchetype(opt.id)}
              className={`p-2 rounded border text-left transition-colors ${
                active
                  ? 'bg-blue-50 border-blue-600 text-slate-900'
                  : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
              }`}
            >
              <div className="text-[11px] font-bold truncate">{opt.title}</div>
              <div className="text-[10px] text-slate-500 mt-0.5 line-clamp-1">{opt.subtitle}</div>
            </button>
          );
        })}
      </div>

      {/* Building Identity & Envelope Specifications */}
      <div className="p-2.5 bg-white border border-slate-200 rounded grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
        <div className="col-span-2">
          <label htmlFor="cb-name" className="block text-[11px] font-medium text-slate-600 mb-0.5">
            Custom Project Name
          </label>
          <input
            id="cb-name"
            type="text"
            value={program.projectName}
            onChange={(e) => setProgram({ ...program, projectName: e.target.value })}
            className="w-full px-2 py-1 border border-slate-200 rounded text-xs"
          />
        </div>
        <div>
          <label htmlFor="cb-type" className="block text-[11px] font-medium text-slate-600 mb-0.5">
            Usage Category
          </label>
          <select
            id="cb-type"
            value={program.buildingType}
            onChange={(e) =>
              setProgram({ ...program, buildingType: e.target.value as BuildingType })
            }
            className="w-full px-2 py-1 border border-slate-200 rounded bg-white text-xs"
          >
            <option value="Residential House">Residential House</option>
            <option value="Modern Villa">Modern Villa</option>
            <option value="Apartment Block">Apartment Block</option>
            <option value="Commercial Complex">Commercial Complex</option>
            <option value="Office Building">Office Building</option>
            <option value="Hospital">Hospital / Clinic</option>
          </select>
        </div>
        <div>
          <label htmlFor="cb-pw" className="block text-[11px] font-medium text-slate-600 mb-0.5">
            Plot Width ({unitSystem === 'imperial' ? 'ft' : 'm'})
          </label>
          <NumericInput
            id="cb-pw"
            step={unitSystem === 'imperial' ? 1 : 0.5}
            min={unitSystem === 'imperial' ? 25 : 7.6}
            max={unitSystem === 'imperial' ? 120 : 36}
            value={
              unitSystem === 'imperial'
                ? Number(metersToFeet(program.plotWidthM).toFixed(1))
                : Number(program.plotWidthM.toFixed(2))
            }
            onChange={(val) =>
              setProgram({
                ...program,
                plotWidthM: unitSystem === 'imperial' ? feetToMeters(val) : val,
              })
            }
            className="w-full px-2 py-1 border border-slate-200 rounded font-mono text-xs tabular-nums"
          />
        </div>
        <div>
          <label htmlFor="cb-pl" className="block text-[11px] font-medium text-slate-600 mb-0.5">
            Plot Length ({unitSystem === 'imperial' ? 'ft' : 'm'})
          </label>
          <NumericInput
            id="cb-pl"
            step={unitSystem === 'imperial' ? 1 : 0.5}
            min={unitSystem === 'imperial' ? 30 : 9.1}
            max={unitSystem === 'imperial' ? 150 : 45}
            value={
              unitSystem === 'imperial'
                ? Number(metersToFeet(program.plotLengthM).toFixed(1))
                : Number(program.plotLengthM.toFixed(2))
            }
            onChange={(val) =>
              setProgram({
                ...program,
                plotLengthM: unitSystem === 'imperial' ? feetToMeters(val) : val,
              })
            }
            className="w-full px-2 py-1 border border-slate-200 rounded font-mono text-xs tabular-nums"
          />
        </div>
        <div>
          <label htmlFor="cb-fh" className="block text-[11px] font-medium text-slate-600 mb-0.5">
            Floor Height ({unitSystem === 'imperial' ? 'ft' : 'm'})
          </label>
          <NumericInput
            id="cb-fh"
            step={unitSystem === 'imperial' ? 0.5 : 0.1}
            min={unitSystem === 'imperial' ? 9 : 2.7}
            max={unitSystem === 'imperial' ? 18 : 5.5}
            value={
              unitSystem === 'imperial'
                ? Number(metersToFeet(program.floorHeightM).toFixed(1))
                : Number(program.floorHeightM.toFixed(2))
            }
            onChange={(val) =>
              setProgram({
                ...program,
                floorHeightM: unitSystem === 'imperial' ? feetToMeters(val) : val,
              })
            }
            className="w-full px-2 py-1 border border-slate-200 rounded font-mono text-xs tabular-nums"
          />
        </div>

        <div>
          <label htmlFor="cb-mass" className="block text-[11px] font-medium text-slate-600 mb-0.5">
            Massing Shape
          </label>
          <select
            id="cb-mass"
            value={program.footprintStyle}
            onChange={(e) =>
              setProgram({ ...program, footprintStyle: e.target.value as FootprintStyle })
            }
            className="w-full px-2 py-1 border border-slate-200 rounded bg-white text-xs"
          >
            <option value="rect">Rectangular</option>
            <option value="l_shape">L-Shape Wing</option>
            <option value="u_courtyard">U-Courtyard</option>
            <option value="cantilever_shift">Cantilever Sky-Box</option>
            <option value="stepped_terrace">Stepped Terrace</option>
            <option value="verandah_wrap">Verandah Wrap</option>
            <option value="atrium_rotunda">Curved Rotunda</option>
          </select>
        </div>
        <div>
          <label htmlFor="cb-roof" className="block text-[11px] font-medium text-slate-600 mb-0.5">
            Roof Style
          </label>
          <select
            id="cb-roof"
            value={program.roofStyle}
            onChange={(e) =>
              setProgram({ ...program, roofStyle: e.target.value as RoofStyle })
            }
            className="w-full px-2 py-1 border border-slate-200 rounded bg-white text-xs"
          >
            <option value="Flat Terrace">Flat Terrace</option>
            <option value="Pergola Hybrid">Pergola Hybrid</option>
            <option value="Sloped Tile">Sloped Mangalore Tile</option>
          </select>
        </div>
        <div>
          <label htmlFor="cb-wall" className="block text-[11px] font-medium text-slate-600 mb-0.5">
            Wall Masonry
          </label>
          <select
            id="cb-wall"
            value={program.wallMaterial}
            onChange={(e) =>
              setProgram({ ...program, wallMaterial: e.target.value as WallMaterialType })
            }
            className="w-full px-2 py-1 border border-slate-200 rounded bg-white text-xs"
          >
            <option value="Clay Brick">Clay Brick</option>
            <option value="AAC Block">AAC Block</option>
            <option value="Solid Concrete Block">Solid Concrete Block</option>
            <option value="Aerocon Panel">Aerocon Panel</option>
          </select>
        </div>
        <div>
          <label htmlFor="cb-grade" className="block text-[11px] font-medium text-slate-600 mb-0.5">
            Concrete Grade
          </label>
          <select
            id="cb-grade"
            value={program.concreteGrade}
            onChange={(e) =>
              setProgram({
                ...program,
                concreteGrade: e.target.value as CustomBuildingProgram['concreteGrade'],
              })
            }
            className="w-full px-2 py-1 border border-slate-200 rounded bg-white text-xs"
          >
            <option value="M20">M20</option>
            <option value="M25">M25</option>
            <option value="M30">M30</option>
          </select>
        </div>
        <div>
          <label htmlFor="cb-tier" className="block text-[11px] font-medium text-slate-600 mb-0.5">
            Interior Package
          </label>
          <select
            id="cb-tier"
            value={program.interiorTier}
            onChange={(e) =>
              setProgram({ ...program, interiorTier: e.target.value as DesignPackageTier })
            }
            className="w-full px-2 py-1 border border-slate-200 rounded bg-white text-xs"
          >
            <option value="Normal">Normal</option>
            <option value="Premium">Premium</option>
            <option value="Ultra">Ultra Luxury</option>
          </select>
        </div>
        <div>
          <label htmlFor="cb-exttier" className="block text-[11px] font-medium text-slate-600 mb-0.5">
            Exterior Package
          </label>
          <select
            id="cb-exttier"
            value={program.exteriorTier}
            onChange={(e) =>
              setProgram({ ...program, exteriorTier: e.target.value as DesignPackageTier })
            }
            className="w-full px-2 py-1 border border-slate-200 rounded bg-white text-xs"
          >
            <option value="Normal">Normal</option>
            <option value="Premium">Premium</option>
            <option value="Ultra">Ultra Luxury</option>
          </select>
        </div>
      </div>

      {/* Main Workspace: Floor & Room Composer (Left 7 cols) + Live 2D Floor Schematic (Right 5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Left: Floor Tabs, Corridor Setup & Room Table */}
        <div className="lg:col-span-7 space-y-2.5">
          {/* Floor Selector Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-2 bg-slate-50 border border-slate-200 rounded">
            <div className="flex items-center gap-1 flex-wrap">
              <span className="text-[11px] font-semibold text-slate-700 mr-1 flex items-center gap-1">
                <Layers className="w-3.5 h-3.5 text-blue-600" />
                Floors:
              </span>
              {program.floors.map((fl, idx) => (
                <button
                  key={fl.floorLevel}
                  type="button"
                  onClick={() => setActiveFloorIdx(idx)}
                  className={`px-2.5 py-1 text-xs font-medium rounded border whitespace-nowrap ${
                    safeFloorIdx === idx
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {floorLabel(fl.floorLevel)} ({fl.rooms.length})
                </button>
              ))}
              {program.floors.length < 8 && (
                <button
                  type="button"
                  onClick={handleAddFloor}
                  className="flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border border-dashed border-blue-400 text-blue-700 bg-blue-50 hover:bg-blue-100 whitespace-nowrap"
                >
                  <Plus className="w-3 h-3" />
                  Add Floor
                </button>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {safeFloorIdx > 0 && (
                <>
                  <button
                    type="button"
                    onClick={handleCopyPreviousFloor}
                    className="flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 whitespace-nowrap"
                  >
                    <Copy className="w-3 h-3" />
                    Copy Below
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveFloor(safeFloorIdx)}
                    aria-label="Remove floor"
                    className="px-2 py-1 text-[11px] font-medium rounded border border-red-200 bg-white hover:bg-red-50 text-red-700 whitespace-nowrap"
                  >
                    Remove Floor
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Dedicated Corridor Control for Selected Floor (1F & 2F default ON) */}
          <div className="p-2.5 bg-white border border-slate-200 rounded flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                data-testid="cb-floor-corridor-toggle"
                checked={currentFloor.includeCorridor}
                onChange={(e) => updateFloor(safeFloorIdx, { includeCorridor: e.target.checked })}
                className="accent-blue-600"
              />
              <Route className="w-3.5 h-3.5 text-slate-600" />
              <span>Include {floorLabel(safeFloorIdx)} Corridor Passage</span>
            </label>
            {currentFloor.includeCorridor && (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  aria-label="Corridor name"
                  value={currentFloor.corridorLabel}
                  onChange={(e) => updateFloor(safeFloorIdx, { corridorLabel: e.target.value })}
                  className="w-40 px-2 py-1 border border-slate-200 rounded text-[11px]"
                />
                <span className="text-[11px] text-slate-500">Width:</span>
                <NumericInput
                  step={0.1}
                  min={1.05}
                  max={2.4}
                  value={currentFloor.corridorWidthM}
                  onChange={(v) => updateFloor(safeFloorIdx, { corridorWidthM: v })}
                  className="w-16 px-1.5 py-1 border border-slate-200 rounded font-mono text-[11px] tabular-nums"
                />
                <span className="text-[10px] text-slate-400">m</span>
              </div>
            )}
          </div>

          {/* Quick-Add Room Buttons */}
          <div className="p-2.5 bg-white border border-slate-200 rounded space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-700">
              Add Room / Space to {floorLabel(safeFloorIdx)}:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ROOM_PALETTE.map((item) => (
                <button
                  key={item.kind}
                  type="button"
                  onClick={() => handleAddRoom(item.kind)}
                  className="flex items-center gap-1 px-2 py-1 text-[11px] font-medium border border-slate-200 rounded bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-slate-800 whitespace-nowrap"
                >
                  <Plus className="w-3 h-3 text-blue-600" />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Room Table for Active Floor */}
          <div className="border border-slate-200 rounded bg-white overflow-hidden">
            <div className="max-h-[260px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                  <tr>
                    <th className="py-1.5 px-2 font-semibold">Room Label</th>
                    <th className="py-1.5 px-2 font-semibold">Type</th>
                    <th className="py-1.5 px-2 font-semibold">Wing</th>
                    <th className="py-1.5 px-2 font-semibold text-right">Target Depth</th>
                    <th className="py-1.5 px-2 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {currentFloor.rooms.map((rm) => (
                    <tr key={rm.id} className="hover:bg-slate-50">
                      <td className="py-1 px-2">
                        <input
                          type="text"
                          value={rm.label}
                          onChange={(e) => handleUpdateRoom(rm.id, { label: e.target.value })}
                          className="w-full px-1.5 py-0.5 border border-slate-200 rounded bg-white text-[11px]"
                        />
                      </td>
                      <td className="py-1 px-2">
                        <select
                          value={rm.kind}
                          onChange={(e) =>
                            handleUpdateRoom(rm.id, { kind: e.target.value as CustomRoomKind })
                          }
                          className="px-1.5 py-0.5 border border-slate-200 rounded bg-white text-[11px]"
                        >
                          {(Object.keys(STYLE_LOOKUP) as CustomRoomKind[]).map((k) => (
                            <option key={k} value={k}>
                              {k}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-1 px-2">
                        <select
                          value={rm.wing}
                          onChange={(e) =>
                            handleUpdateRoom(rm.id, { wing: e.target.value as CustomRoomWing })
                          }
                          className="px-1.5 py-0.5 border border-slate-200 rounded bg-white text-[11px]"
                        >
                          <option value="auto">Auto</option>
                          <option value="left">Left Wing</option>
                          <option value="right">Right Wing</option>
                        </select>
                      </td>
                      <td className="py-1 px-2 text-right">
                        <div className="inline-flex items-center gap-1">
                          <NumericInput
                            step={0.2}
                            min={1.4}
                            max={12}
                            value={rm.targetDepthM}
                            onChange={(val) => handleUpdateRoom(rm.id, { targetDepthM: val })}
                            className="w-14 px-1.5 py-0.5 border border-slate-200 rounded font-mono text-right text-[11px] tabular-nums"
                          />
                          <span className="text-[10px] text-slate-400">m</span>
                        </div>
                      </td>
                      <td className="py-1 px-2 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteRoom(rm.id)}
                          aria-label={`Remove ${rm.label}`}
                          className="p-1 rounded text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {currentFloor.rooms.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-400">
                        No custom rooms on {floorLabel(safeFloorIdx)}. Use the palette above to add rooms.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right: Synchronized Live 2D Architectural Schematic Preview */}
        <div className="lg:col-span-5 flex flex-col border border-slate-200 rounded bg-white p-2.5 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-slate-800">
              Live Solved Layout — {floorLabel(safeFloorIdx)}
            </span>
            <span className="font-mono text-slate-500 tabular-nums">
              {formatLength(program.plotWidthM, unitSystem)} × {formatLength(program.plotLengthM, unitSystem)}
            </span>
          </div>

          <div className="border border-slate-200 rounded bg-slate-50 flex items-center justify-center overflow-hidden">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-auto max-h-[340px]"
              aria-label={`Solved schematic floor plan for ${floorLabel(safeFloorIdx)}`}
            >
              {/* Plot Boundary */}
              <rect
                x={toX(-program.plotWidthM / 2)}
                y={toY(-program.plotLengthM / 2)}
                width={program.plotWidthM * pxPerM}
                height={program.plotLengthM * pxPerM}
                fill="#FFFFFF"
                stroke="#94A3B8"
                strokeWidth={1.5}
                strokeDasharray="5 3"
              />
              {/* Road indicator at front */}
              <text
                x={cx}
                y={toY(program.plotLengthM / 2) + 14}
                textAnchor="middle"
                fontSize={10}
                fill="#64748B"
                fontWeight={600}
              >
                FRONT STREET / ENTRY
              </text>

              {/* Rooms + Corridors */}
              {currentSolvedPlan?.rooms.map((rm) => {
                const st = STYLE_LOOKUP[rm.kind] ?? STYLE_LOOKUP.living;
                const rx = toX(rm.x - rm.width / 2);
                const ry = toY(rm.z - rm.depth / 2);
                const rw = Math.max(4, rm.width * pxPerM);
                const rh = Math.max(4, rm.depth * pxPerM);
                const isCorr = rm.kind === 'corridor';
                const isVerticalStrip = rh > rw * 1.35 && rw < 72;
                const availSpan = isVerticalStrip ? rh : rw;
                return (
                  <g key={rm.id}>
                    <rect
                      x={rx}
                      y={ry}
                      width={rw}
                      height={rh}
                      fill={st.fill}
                      stroke={st.stroke}
                      strokeWidth={isCorr ? 1.8 : 1.3}
                      strokeDasharray={rm.kind === 'balcony' || rm.kind === 'garden' ? '4 2' : undefined}
                    />
                    <g
                      transform={
                        isVerticalStrip ? `rotate(-90 ${toX(rm.x)} ${toY(rm.z)})` : undefined
                      }
                    >
                      <text
                        x={toX(rm.x)}
                        y={toY(rm.z) - 2}
                        textAnchor="middle"
                        fontSize={availSpan < 44 ? 7.5 : 8.5}
                        fontWeight={700}
                        fill="#0F172A"
                      >
                        {availSpan < 44 ? st.short : rm.label}
                      </text>
                      <text
                        x={toX(rm.x)}
                        y={toY(rm.z) + 9}
                        textAnchor="middle"
                        fontSize={7.5}
                        fill="#475569"
                      >
                        {rm.width.toFixed(1)}×{rm.depth.toFixed(1)}m
                      </text>
                    </g>
                  </g>
                );
              })}

              {/* Doors & Windows */}
              {currentSolvedPlan?.openings.map((op) => {
                const horiz = op.orientation === 'horizontal';
                const len = op.width * pxPerM;
                const ox = toX(op.x) - (horiz ? len / 2 : 2.5);
                const oy = toY(op.z) - (horiz ? 2.5 : len / 2);
                const fill = op.kind === 'window' ? '#0284C7' : op.kind === 'balcony_door' ? '#B45309' : '#7C2D12';
                return (
                  <rect
                    key={op.id}
                    x={ox}
                    y={oy}
                    width={horiz ? len : 5}
                    height={horiz ? 5 : len}
                    fill={fill}
                    rx={1}
                  />
                );
              })}
            </svg>
          </div>

          <div className="text-[11px] text-slate-600 leading-relaxed">
            Rooms in Left &amp; Right Wings connect into the{' '}
            <span className="font-semibold text-slate-800">
              {currentFloor.includeCorridor ? currentFloor.corridorLabel : 'Adjacent Passage'}
            </span>{' '}
            with automatic corridor doors, staircase alignment across all floors, concealed MEP, and live BOQ.
          </div>
        </div>
      </div>
    </div>
  );
};
