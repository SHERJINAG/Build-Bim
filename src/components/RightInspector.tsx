import React, { useEffect, useState } from 'react';
import { Trash2, Plus, RotateCw, Eye, EyeOff, Paintbrush, Sliders } from 'lucide-react';
import {
  BIM_MODULES,
  PAINT_SWATCHES,
  supportsPackageTiers,
  type BimElement,
  type BuildingType,
  type DesignPackageTier,
  type Discipline,
  type ElementShapeProfile,
  type ModuleId,
  type ProjectSpec,
  type RoofStyle,
  type UnitSystem,
} from '../bim/types';
import { createDefaultFloorConfigs, getDefaultProjectSpec } from '../bim/generator';
import { syncIndustrialCampusBuildings } from '../bim/industrialCampus';
import { feetToMeters, floorLabel, formatLength, metersToFeet } from '../bim/units';
import { ALL_BUILDING_PRESETS } from '../bim/presets';
import type { StudioTab } from './BuildingStudioModal';
import { NumericInput } from './NumericInput';
import {
  CEILING_VERSION_STYLES,
  ELEVATION_VERSION_STYLES,
  getCeilingStyleMeta,
  getElevationStyleMeta,
  resolveCeilingStyle,
  resolveElevationStyle,
  type CeilingVersionStyle,
  type ElevationVersionStyle,
} from '../bim/ceilingElevationEngine';

interface RightInspectorProps {
  activeModule: ModuleId;
  spec: ProjectSpec;
  onRegenerateProject: (newSpec: ProjectSpec, note: string) => void;
  onApplyPaintOnly: (
    ext: string,
    int: string,
    acc: string,
    extra?: {
      roofPaintColor?: string;
      trimDoorColor?: string;
      compoundWallColor?: string;
      windowFrameColor?: string;
    }
  ) => void;
  onUpdatePackageTiers?: (patch: {
    interiorTier?: DesignPackageTier;
    exteriorTier?: DesignPackageTier;
  }) => void;
  onOpenStudio: (tab?: StudioTab, pendingSpec?: ProjectSpec) => void;
  selectedElement: BimElement | null;
  onUpdateElement: (bimId: string, patch: Partial<BimElement>) => void;
  onDeleteElement: (bimId: string) => void;
  onAddElement: (el: Omit<BimElement, 'bimId'>) => void;
  unitSystem: UnitSystem;
  visibleDisciplines: Record<Discipline, boolean>;
  onToggleDiscipline: (d: Discipline) => void;
}

const INTERIOR_CATALOG: Array<{
  label: string;
  category: BimElement['category'];
  dims: [number, number, number];
  material: string;
  color: string;
}> = [
  { label: 'L-Shape Sofa', category: 'sofa', dims: [2.2, 0.85, 1.4], material: 'Linen & Teak', color: '#D97706' },
  { label: 'Reception Desk', category: 'reception_desk', dims: [2.4, 1.08, 0.72], material: 'Quartz Top & Fluted Wood Front Desk', color: '#1E293B' },
  { label: 'X-Ray / CT Scanner', category: 'xray_scanner', dims: [2.1, 2.05, 2.35], material: 'CT / Digital X-Ray Gantry + Motorized Bed', color: '#F8FAFC' },
  { label: 'ICU Monitor & Ventilator', category: 'icu_equipment', dims: [0.68, 1.65, 0.56], material: 'Multiparameter ICU Vital Monitor + Ventilator', color: '#0F172A' },
  { label: 'TV Showcase', category: 'tv_showcase', dims: [2.1, 2.05, 0.42], material: 'Walnut Veneer + 65" LED', color: '#78350F' },
  { label: 'Lounge Chair', category: 'chair', dims: [0.76, 0.86, 0.76], material: 'Teak + Linen Cushion', color: '#B45309' },
  { label: 'King Bed', category: 'bed', dims: [1.95, 0.95, 2.1], material: 'Sheesham Wood', color: '#7C2D12' },
  { label: 'Dining Set', category: 'dining', dims: [1.85, 0.78, 1.05], material: 'Teak & Marble', color: '#78350F' },
  { label: 'Wardrobe', category: 'wardrobe', dims: [0.65, 2.35, 1.8], material: 'HDHMR Laminate', color: '#CBD5E1' },
  { label: 'Full Kitchen Set', category: 'kitchen', dims: [2.15, 2.15, 0.68], material: 'Marine Ply + Granite + Chimney', color: '#1E293B' },
  { label: 'Double-Door Fridge', category: 'fridge', dims: [0.88, 1.82, 0.74], material: 'Frost-Free Brushed Steel Refrigerator', color: '#CBD5E1' },
  { label: 'Washing Machine', category: 'washing_machine', dims: [0.62, 0.86, 0.62], material: 'Front-Load Automatic Washer', color: '#F8FAFC' },
  { label: 'Microwave Oven', category: 'microwave', dims: [0.54, 0.34, 0.42], material: 'Convection Microwave Oven', color: '#1E293B' },
  { label: 'Storage Geyser 25L', category: 'geyser', dims: [0.38, 0.58, 0.38], material: '25L 5-Star Vertical Water Heater', color: '#F8FAFC' },
  { label: 'RO Water Purifier', category: 'water_purifier', dims: [0.36, 0.5, 0.24], material: 'Wall-Mounted RO+UV Purifier', color: '#F8FAFC' },
  { label: 'Study Desk & PC', category: 'study_desk', dims: [1.35, 0.76, 0.68], material: 'Engineered Teak + Monitor Chair', color: '#78350F' },
  { label: 'Coffee Table', category: 'coffee_table', dims: [1.05, 0.44, 0.62], material: 'Tempered Glass + Walnut Frame', color: '#78350F' },
  { label: 'Dressing Table', category: 'dressing_table', dims: [1.0, 1.75, 0.46], material: 'Laminate + Full-Length Mirror', color: '#92400E' },
  { label: 'Shoe Rack', category: 'shoe_rack', dims: [0.95, 1.05, 0.36], material: 'Ventilated Teak Laminate Cabinet', color: '#78350F' },
  { label: 'Wall Shelf', category: 'wall_shelf', dims: [1.2, 0.78, 0.28], material: 'Teak Laminate + Powder-Coated Brackets', color: '#78350F' },
  { label: 'Pantry Counter', category: 'pantry_counter', dims: [2.2, 2.1, 0.65], material: 'SS Sink + Granite', color: '#475569' },
  { label: 'Western WC', category: 'toilet', dims: [0.42, 0.78, 0.68], material: 'Vitreous Ceramic', color: '#FFFFFF' },
  { label: 'Vanity Basin', category: 'sink', dims: [0.9, 0.86, 0.48], material: 'Ceramic Basin + Mirror', color: '#FFFFFF' },
  { label: 'Brass Tap', category: 'tap', dims: [0.16, 0.22, 0.18], material: 'Chrome Brass Bib Cock', color: '#CBD5E1' },
  { label: 'Urinal Bowl', category: 'urinal', dims: [0.35, 0.6, 0.34], material: 'Ceramic + Flush Valve', color: '#FFFFFF' },
  { label: 'Rain Shower', category: 'shower', dims: [0.9, 2.1, 0.9], material: 'Chrome + Toughened Glass', color: '#BAE6FD' },
  { label: 'LED Tube Light', category: 'tube_light', dims: [1.22, 0.06, 0.08], material: '20W 4ft LED Batten', color: '#FFFFFF' },
  { label: 'Street Light', category: 'street_light', dims: [0.65, 5.2, 0.65], material: '5.2m GI Pole + 60W LED', color: '#334155' },
  { label: 'Septic Tank', category: 'septic_tank', dims: [2.1, 0.42, 1.1], material: 'RCC 3-Chamber Septic Tank', color: '#94A3B8' },
  { label: 'Borewell', category: 'borewell', dims: [1.05, 1.15, 1.05], material: '150mm Bore + Submersible', color: '#0284C7' },
  { label: 'EB Meter Board', category: 'eb_meter', dims: [0.56, 1.55, 0.34], material: 'IP65 CRCA EB Service Meter', color: '#334155' },
  { label: 'Electric Motor', category: 'electric_motor', dims: [0.68, 0.92, 0.52], material: '1.5HP TEFC Motor + DOL Starter', color: '#0F766E' },
  { label: 'Aerocon Panel', category: 'aerocon_panel', dims: [2.4, 3.0, 0.1], material: 'Aerocon 100mm Panel', color: '#E2E8F0' },
  { label: 'Rolling Shutter', category: 'rolling_shutter', dims: [3.2, 3.2, 0.22], material: 'Galvanized Rolling Shutter', color: '#94A3B8' },
  { label: 'Split AC 1.5T', category: 'ac_unit', dims: [0.95, 0.3, 0.24], material: 'Inverter Split AC', color: '#F1F5F9' },
  { label: 'Ceiling Fan', category: 'fan', dims: [1.2, 0.3, 1.2], material: 'BLDC Aluminum', color: '#475569' },
];

export const RightInspector: React.FC<RightInspectorProps> = ({
  activeModule,
  spec,
  onRegenerateProject,
  onApplyPaintOnly,
  onUpdatePackageTiers,
  onOpenStudio,
  selectedElement,
  onUpdateElement,
  onDeleteElement,
  onAddElement,
  unitSystem,
  visibleDisciplines,
  onToggleDiscipline,
}) => {
  const [draftSpec, setDraftSpec] = useState<ProjectSpec>(spec);

  useEffect(() => {
    setDraftSpec(spec);
  }, [spec]);

  const modMeta = BIM_MODULES.find((m) => m.id === activeModule)!;

  const handleApplySpec = (e: React.FormEvent) => {
    e.preventDefault();
    onRegenerateProject(draftSpec, `Updated spec (${draftSpec.buildingType}, ${draftSpec.floorsCount}F)`);
  };

  const renderQuickPaintSection = () => (
    <div className="p-2.5 bg-slate-50 border border-slate-200 rounded space-y-2 text-xs">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-slate-800 flex items-center gap-1.5">
          <Paintbrush className="w-3.5 h-3.5 text-blue-600" />
          Live Wall Paint Palette
        </span>
        <button
          type="button"
          onClick={() => onOpenStudio('paint', draftSpec)}
          className="text-[11px] text-blue-600 hover:underline font-medium"
        >
          Full Palette
        </button>
      </div>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] text-slate-600">Exterior</span>
          <div className="flex items-center gap-1">
            {PAINT_SWATCHES.exterior.slice(0, 5).map((sw) => (
              <button
                key={sw.hex}
                type="button"
                title={`Exterior: ${sw.name}`}
                aria-label={`Set exterior paint ${sw.name}`}
                onClick={() => onApplyPaintOnly(sw.hex, spec.interiorPaintColor, spec.accentPaintColor)}
                className={`w-4 h-4 rounded-sm border ${
                  spec.exteriorPaintColor.toLowerCase() === sw.hex.toLowerCase()
                    ? 'border-blue-600 ring-1 ring-blue-600'
                    : 'border-slate-300'
                }`}
                style={{ backgroundColor: sw.hex }}
              />
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] text-slate-600">Interior</span>
          <div className="flex items-center gap-1">
            {PAINT_SWATCHES.interior.slice(0, 5).map((sw) => (
              <button
                key={sw.hex}
                type="button"
                title={`Interior: ${sw.name}`}
                aria-label={`Set interior paint ${sw.name}`}
                onClick={() => onApplyPaintOnly(spec.exteriorPaintColor, sw.hex, spec.accentPaintColor)}
                className={`w-4 h-4 rounded-sm border ${
                  spec.interiorPaintColor.toLowerCase() === sw.hex.toLowerCase()
                    ? 'border-blue-600 ring-1 ring-blue-600'
                    : 'border-slate-300'
                }`}
                style={{ backgroundColor: sw.hex }}
              />
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] text-slate-600">Accent</span>
          <div className="flex items-center gap-1">
            {PAINT_SWATCHES.accent.slice(0, 5).map((sw) => (
              <button
                key={sw.hex}
                type="button"
                title={`Accent: ${sw.name}`}
                aria-label={`Set accent paint ${sw.name}`}
                onClick={() => onApplyPaintOnly(spec.exteriorPaintColor, spec.interiorPaintColor, sw.hex)}
                className={`w-4 h-4 rounded-sm border ${
                  spec.accentPaintColor.toLowerCase() === sw.hex.toLowerCase()
                    ? 'border-blue-600 ring-1 ring-blue-600'
                    : 'border-slate-300'
                }`}
                style={{ backgroundColor: sw.hex }}
              />
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] text-slate-600">Roof</span>
          <div className="flex items-center gap-1">
            {PAINT_SWATCHES.roof.slice(0, 5).map((sw) => (
              <button
                key={sw.hex}
                type="button"
                title={`Roof: ${sw.name}`}
                aria-label={`Set roof paint ${sw.name}`}
                onClick={() =>
                  onApplyPaintOnly(spec.exteriorPaintColor, spec.interiorPaintColor, spec.accentPaintColor, {
                    roofPaintColor: sw.hex,
                  })
                }
                className={`w-4 h-4 rounded-sm border ${
                  (spec.roofPaintColor ?? '#451A03').toLowerCase() === sw.hex.toLowerCase()
                    ? 'border-blue-600 ring-1 ring-blue-600'
                    : 'border-slate-300'
                }`}
                style={{ backgroundColor: sw.hex }}
              />
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] text-slate-600">Doors/Trim</span>
          <div className="flex items-center gap-1">
            {PAINT_SWATCHES.trim.slice(0, 5).map((sw) => (
              <button
                key={sw.hex}
                type="button"
                title={`Doors & Trim: ${sw.name}`}
                aria-label={`Set door trim paint ${sw.name}`}
                onClick={() =>
                  onApplyPaintOnly(spec.exteriorPaintColor, spec.interiorPaintColor, spec.accentPaintColor, {
                    trimDoorColor: sw.hex,
                  })
                }
                className={`w-4 h-4 rounded-sm border ${
                  (spec.trimDoorColor ?? '#7C2D12').toLowerCase() === sw.hex.toLowerCase()
                    ? 'border-blue-600 ring-1 ring-blue-600'
                    : 'border-slate-300'
                }`}
                style={{ backgroundColor: sw.hex }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  const renderProjectSetupForm = () => (
    <form onSubmit={handleApplySpec} className="space-y-3 text-xs">
      <div className="grid grid-cols-3 gap-1">
        <button
          type="button"
          onClick={() => onOpenStudio('models', draftSpec)}
          className="py-1.5 px-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded flex items-center justify-center whitespace-nowrap text-[11px]"
        >
          {ALL_BUILDING_PRESETS.length} Models
        </button>
        <button
          type="button"
          onClick={() => onOpenStudio('custom_builder', draftSpec)}
          className="py-1.5 px-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded flex items-center justify-center whitespace-nowrap text-[11px]"
        >
          Build My Own
        </button>
        <button
          type="button"
          onClick={() => onOpenStudio('sketcher', draftSpec)}
          className="py-1.5 px-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded flex items-center justify-center whitespace-nowrap text-[11px]"
        >
          Draw 2D Plan
        </button>
      </div>
      <button
        type="button"
        onClick={() => onOpenStudio(draftSpec.buildingType === 'Industrial Facility' ? 'industrial' : 'residential', draftSpec)}
        className="w-full py-1.5 px-2.5 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded flex items-center justify-center gap-1.5"
      >
        <Sliders className="w-3.5 h-3.5" />
        Configure Rooms, Floors, Aerocon & Slabs
      </button>
      <div>
        <label htmlFor="prj-name" className="block text-slate-600 font-medium mb-1">
          Project Name
        </label>
        <input
          id="prj-name"
          type="text"
          value={draftSpec.projectName}
          onChange={(e) => setDraftSpec({ ...draftSpec, projectName: e.target.value })}
          className="w-full px-2.5 py-1.5 border border-slate-200 rounded bg-white text-slate-900"
          required
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="prj-type" className="block text-slate-600 font-medium mb-1">
            Building Type
          </label>
          <select
            id="prj-type"
            value={draftSpec.buildingType}
            onChange={(e) => {
              const bt = e.target.value as BuildingType;
              const def = getDefaultProjectSpec(bt);
              setDraftSpec({
                ...def,
                customFloorPlans: undefined,
                exteriorPaintColor: draftSpec.exteriorPaintColor,
                interiorPaintColor: draftSpec.interiorPaintColor,
                accentPaintColor: draftSpec.accentPaintColor,
              });
            }}
            className="w-full px-2 py-1.5 border border-slate-200 rounded bg-white text-slate-900"
          >
            {[
              'Residential House',
              'Modern Villa',
              'Apartment Block',
              'Commercial Complex',
              'Office Building',
              'Hospital',
              'Industrial Facility',
            ].map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="prj-loc" className="block text-slate-600 font-medium mb-1">
            Location
          </label>
          <input
            id="prj-loc"
            type="text"
            value={draftSpec.location}
            onChange={(e) => setDraftSpec({ ...draftSpec, location: e.target.value })}
            className="w-full px-2 py-1.5 border border-slate-200 rounded bg-white text-slate-900"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="plot-w" className="block text-slate-600 font-medium mb-1">
            Plot Width ({unitSystem === 'imperial' ? 'ft' : 'm'})
          </label>
          <NumericInput
            id="plot-w"
            step={0.5}
            min={unitSystem === 'imperial' ? 24 : 7.5}
            max={unitSystem === 'imperial' ? 240 : 75}
            value={
              unitSystem === 'imperial'
                ? metersToFeet(draftSpec.plotWidthM)
                : Number(draftSpec.plotWidthM.toFixed(2))
            }
            onChange={(val) =>
              setDraftSpec({
                ...draftSpec,
                plotWidthM: unitSystem === 'imperial' ? feetToMeters(val) : val,
              })
            }
            className="w-full px-2 py-1.5 border border-slate-200 rounded bg-white font-mono tabular-nums"
          />
        </div>
        <div>
          <label htmlFor="plot-l" className="block text-slate-600 font-medium mb-1">
            Plot Depth ({unitSystem === 'imperial' ? 'ft' : 'm'})
          </label>
          <NumericInput
            id="plot-l"
            step={0.5}
            min={unitSystem === 'imperial' ? 32 : 10}
            max={unitSystem === 'imperial' ? 300 : 90}
            value={
              unitSystem === 'imperial'
                ? metersToFeet(draftSpec.plotLengthM)
                : Number(draftSpec.plotLengthM.toFixed(2))
            }
            onChange={(val) =>
              setDraftSpec({
                ...draftSpec,
                plotLengthM: unitSystem === 'imperial' ? feetToMeters(val) : val,
              })
            }
            className="w-full px-2 py-1.5 border border-slate-200 rounded bg-white font-mono tabular-nums"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="prj-floors" className="block text-slate-600 font-medium mb-1">
            Floors (1–8)
          </label>
          <NumericInput
            id="prj-floors"
            integer
            min={1}
            max={8}
            value={draftSpec.floorsCount}
            onChange={(n) => {
              const defs = createDefaultFloorConfigs(n, draftSpec.buildingType);
              const nextConfigs = defs.map((def, i) =>
                draftSpec.floorConfigs[i] ? { ...def, ...draftSpec.floorConfigs[i], floorLevel: i } : def
              );
              setDraftSpec({ ...draftSpec, floorsCount: n, floorConfigs: nextConfigs });
            }}
            className="w-full px-2 py-1.5 border border-slate-200 rounded bg-white font-mono tabular-nums"
          />
        </div>
        <div>
          <label htmlFor="prj-fh" className="block text-slate-600 font-medium mb-1">
            Floor Ht ({unitSystem === 'imperial' ? 'ft' : 'm'})
          </label>
          <NumericInput
            id="prj-fh"
            step={unitSystem === 'imperial' ? 0.5 : 0.1}
            min={unitSystem === 'imperial' ? 8 : 2.4}
            max={unitSystem === 'imperial' ? 25 : 7.5}
            value={
              unitSystem === 'imperial'
                ? metersToFeet(draftSpec.floorHeightM)
                : Number(draftSpec.floorHeightM.toFixed(2))
            }
            onChange={(val) =>
              setDraftSpec({
                ...draftSpec,
                floorHeightM: unitSystem === 'imperial' ? feetToMeters(val) : val,
              })
            }
            className="w-full px-2 py-1.5 border border-slate-200 rounded bg-white font-mono tabular-nums"
          />
        </div>
        <div>
          <label htmlFor="prj-conc" className="block text-slate-600 font-medium mb-1">
            Concrete
          </label>
          <select
            id="prj-conc"
            value={draftSpec.concreteGrade}
            onChange={(e) =>
              setDraftSpec({ ...draftSpec, concreteGrade: e.target.value as ProjectSpec['concreteGrade'] })
            }
            className="w-full px-1.5 py-1.5 border border-slate-200 rounded bg-white"
          >
            <option value="M20">M20</option>
            <option value="M25">M25</option>
            <option value="M30">M30</option>
          </select>
        </div>
        <div>
          <label htmlFor="prj-steel" className="block text-slate-600 font-medium mb-1">
            Steel
          </label>
          <select
            id="prj-steel"
            value={draftSpec.steelGrade}
            onChange={(e) =>
              setDraftSpec({ ...draftSpec, steelGrade: e.target.value as ProjectSpec['steelGrade'] })
            }
            className="w-full px-1.5 py-1.5 border border-slate-200 rounded bg-white"
          >
            <option value="Fe500">Fe500</option>
            <option value="Fe550">Fe550</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="prj-fnd" className="block text-slate-600 font-medium mb-1">
            Foundation
          </label>
          <select
            id="prj-fnd"
            value={draftSpec.foundationType}
            onChange={(e) =>
              setDraftSpec({
                ...draftSpec,
                foundationType: e.target.value as ProjectSpec['foundationType'],
              })
            }
            className="w-full px-2 py-1.5 border border-slate-200 rounded bg-white"
          >
            <option value="Isolated Footing">Isolated Footing</option>
            <option value="Combined Footing">Combined Footing</option>
            <option value="Raft Foundation">Raft Foundation</option>
            <option value="Pile Foundation">Pile Foundation</option>
          </select>
        </div>
        <div>
          <label htmlFor="prj-roof" className="block text-slate-600 font-medium mb-1">
            Roof Style
          </label>
          <select
            id="prj-roof"
            value={draftSpec.roofStyle}
            onChange={(e) =>
              setDraftSpec({ ...draftSpec, roofStyle: e.target.value as RoofStyle })
            }
            className="w-full px-2 py-1.5 border border-slate-200 rounded bg-white"
          >
            <option value="Pergola Hybrid">Pergola Hybrid</option>
            <option value="Sloped Tile">Sloped Tile</option>
            <option value="Flat Terrace">Flat Terrace</option>
            <option value="Industrial Truss">Industrial Truss</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2">
        <div>
          <label htmlFor="prj-soil" className="block text-slate-600 font-medium mb-1">
            Soil Condition &amp; Perimeter Piles
          </label>
          <select
            id="prj-soil"
            data-testid="inspector-soil-condition"
            value={draftSpec.soilCondition ?? 'Standard Soil'}
            onChange={(e) =>
              setDraftSpec({
                ...draftSpec,
                soilCondition: e.target.value as 'Standard Soil' | 'Soft Soil',
              })
            }
            className="w-full px-2 py-1.5 border border-slate-200 rounded bg-white"
          >
            <option value="Standard Soil">Standard Soil (SBC ≥ 150 kN/m²)</option>
            <option value="Soft Soil">Soft Soil (Deep Bored Perimeter Piles &amp; Caps)</option>
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="prj-curve-style" className="block text-slate-600 font-medium mb-1">
          Architectural Form
        </label>
        <select
          id="prj-curve-style"
          value={draftSpec.archCurveStyle ?? 'Curved Modern'}
          onChange={(e) =>
            setDraftSpec({
              ...draftSpec,
              archCurveStyle: e.target.value as 'Curved Modern' | 'Orthogonal Box',
            })
          }
          className="w-full px-2 py-1.5 border border-slate-200 rounded bg-white"
        >
          <option value="Curved Modern">Curved Modern (Arches, Bays & Vaults)</option>
          <option value="Orthogonal Box">Orthogonal Box (Straight Lines)</option>
        </select>
      </div>

      <div className="p-2.5 bg-amber-50/60 border border-amber-200/80 rounded space-y-2">
        <div className="text-[11px] font-semibold text-slate-900">
          V2 Ceiling &amp; Elevation Styles
        </div>
        <div>
          <label htmlFor="prj-ceiling-v2" className="block text-[11px] text-slate-700 mb-1">
            False Ceiling (v2)
          </label>
          <select
            id="prj-ceiling-v2"
            data-testid="inspector-ceiling-v2"
            value={resolveCeilingStyle(draftSpec)}
            onChange={(e) => {
              const val = e.target.value as CeilingVersionStyle;
              const nextSpec = { ...draftSpec, ceilingStyle: val };
              setDraftSpec(nextSpec);
              onRegenerateProject(nextSpec, `Applied False Ceiling v2: ${getCeilingStyleMeta(val).shortLabel}`);
            }}
            className="w-full px-2 py-1.5 border border-slate-200 rounded bg-white text-slate-900"
          >
            {CEILING_VERSION_STYLES.map((st) => (
              <option key={st.id} value={st.id}>
                {st.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="prj-elev-v2" className="block text-[11px] text-slate-700 mb-1">
            Elevation Design (v2)
          </label>
          <select
            id="prj-elev-v2"
            data-testid="inspector-elev-v2"
            value={resolveElevationStyle(draftSpec)}
            onChange={(e) => {
              const val = e.target.value as ElevationVersionStyle;
              const nextSpec = { ...draftSpec, elevationStyle: val };
              setDraftSpec(nextSpec);
              onRegenerateProject(nextSpec, `Applied Elevation v2: ${getElevationStyleMeta(val).shortLabel}`);
            }}
            className="w-full px-2 py-1.5 border border-slate-200 rounded bg-white text-slate-900"
          >
            {ELEVATION_VERSION_STYLES.map((st) => (
              <option key={st.id} value={st.id}>
                {st.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {supportsPackageTiers(draftSpec.buildingType) && (
        <div
          data-testid="inspector-package-tiers"
          className="p-2.5 bg-slate-50 border border-slate-200 rounded space-y-2"
        >
          <div className="text-[11px] font-semibold text-slate-800">
            Design Finish &amp; Handrail Packages
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="prj-int-tier" className="block text-[11px] text-slate-600 mb-1">
                Interior Package
              </label>
              <select
                id="prj-int-tier"
                data-testid="inspector-interior-tier"
                value={draftSpec.interiorTier ?? 'Normal'}
                onChange={(e) => {
                  const val = e.target.value as DesignPackageTier;
                  setDraftSpec({ ...draftSpec, interiorTier: val });
                  if (draftSpec.buildingType === spec.buildingType) {
                    onUpdatePackageTiers?.({ interiorTier: val });
                  }
                }}
                className="w-full px-2 py-1.5 border border-slate-200 rounded bg-white text-slate-900"
              >
                <option value="Normal">Normal (MS Steel)</option>
                <option value="Premium">Premium (SS + Glass + Teak)</option>
                <option value="Ultra">Ultra (PVD Gold + LED + Onyx)</option>
              </select>
            </div>
            <div>
              <label htmlFor="prj-ext-tier" className="block text-[11px] text-slate-600 mb-1">
                Exterior Package
              </label>
              <select
                id="prj-ext-tier"
                data-testid="inspector-exterior-tier"
                value={draftSpec.exteriorTier ?? 'Normal'}
                onChange={(e) => {
                  const val = e.target.value as DesignPackageTier;
                  setDraftSpec({ ...draftSpec, exteriorTier: val });
                  if (draftSpec.buildingType === spec.buildingType) {
                    onUpdatePackageTiers?.({ exteriorTier: val });
                  }
                }}
                className="w-full px-2 py-1.5 border border-slate-200 rounded bg-white text-slate-900"
              >
                <option value="Normal">Normal (Standard)</option>
                <option value="Premium">Premium (Granite + Glass)</option>
                <option value="Ultra">Ultra (PVD CNC + Fluted)</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {draftSpec.buildingType === 'Industrial Facility' && (() => {
        const campusCount = draftSpec.industrialClusterCount ?? 12;
        const campusList = syncIndustrialCampusBuildings(
          campusCount,
          draftSpec.industrialCampusBuildings,
          draftSpec.plotWidthM,
          draftSpec.plotLengthM,
          draftSpec.floorHeightM
        );
        const canteenCount = campusList.filter((b) => b.kind === 'canteen').length;
        const hostelCount = campusList.filter(
          (b) => b.kind === 'hostel_boys' || b.kind === 'hostel_girls'
        ).length;
        const shedCount = campusList.length - canteenCount - hostelCount;
        const applyCampusCount = (nextCount: number) => {
          const clamped = Math.max(0, Math.min(20, Math.round(nextCount)));
          setDraftSpec({
            ...draftSpec,
            industrialClusterCount: clamped,
            industrialCampusBuildings: syncIndustrialCampusBuildings(
              clamped,
              draftSpec.industrialCampusBuildings,
              draftSpec.plotWidthM,
              draftSpec.plotLengthM,
              draftSpec.floorHeightM
            ),
          });
        };
        return (
          <div
            data-testid="inspector-industrial-campus"
            className="p-2.5 bg-slate-50 border border-slate-200 rounded space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-800">
                PEB Structure &amp; Industrial Campus
              </span>
              <label className="flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftSpec.pebStructure ?? true}
                  onChange={(e) =>
                    setDraftSpec({ ...draftSpec, pebStructure: e.target.checked })
                  }
                  className="accent-blue-600"
                />
                <span>PEB Frames</span>
              </label>
            </div>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="prj-cluster" className="text-[11px] text-slate-600 font-medium">
                Campus Buildings (10–20)
              </label>
              <NumericInput
                id="prj-cluster"
                data-testid="inspector-campus-count"
                integer
                min={0}
                max={20}
                value={campusCount}
                onChange={applyCampusCount}
                className="w-16 px-2 py-1 border border-slate-200 rounded bg-white font-mono text-right tabular-nums"
              />
            </div>
            <div className="flex items-center gap-1">
              {[10, 12, 15, 20].map((presetN) => (
                <button
                  key={presetN}
                  type="button"
                  onClick={() => applyCampusCount(presetN)}
                  className={`flex-1 py-1 rounded text-[11px] font-mono font-medium border transition-colors ${
                    campusCount === presetN
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {presetN} Bldgs
                </button>
              ))}
            </div>
            <div className="text-[11px] text-slate-600 flex flex-wrap gap-x-2 gap-y-0.5">
              <span>{shedCount} PEB Sheds/Blocks</span>
              <span>· {canteenCount} Canteen</span>
              <span>· {hostelCount} College Hostels</span>
            </div>
            <button
              type="button"
              data-testid="inspector-configure-campus"
              onClick={() => onOpenStudio('industrial', draftSpec)}
              className="w-full py-1.5 px-2 bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 font-medium rounded text-[11px] transition-colors"
            >
              Configure Building Placement (From→To), Floors &amp; Heights →
            </button>
          </div>
        );
      })()}

      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-1">
        {(
          [
            ['includeParking', 'Car Parking'],
            ['includeBalcony', 'Balconies'],
            ['includeInteriors', 'Interiors'],
            ['includeExterior', 'Exterior/Gate'],
            ['includePlumbing', 'Plumbing BIM'],
            ['includeElectrical', 'Electrical BIM'],
            ['includeHvac', 'HVAC BIM'],
            ['includeTerrace', 'Terrace/Tank'],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="flex items-center gap-1.5 text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={draftSpec[key]}
              onChange={(e) => setDraftSpec({ ...draftSpec, [key]: e.target.checked })}
              className="accent-blue-600"
            />
            <span>{label}</span>
          </label>
        ))}
      </div>

      <button
        type="submit"
        className="w-full py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded transition-colors"
      >
        Generate Building Model
      </button>
    </form>
  );

  const renderElementInspector = (el: BimElement) => (
    <div className="space-y-3 text-xs">
      <div className="p-2.5 bg-slate-50 border border-slate-200 rounded space-y-1">
        <div className="flex items-center justify-between">
          <span className="font-mono font-semibold text-blue-700">{el.bimId}</span>
          <span className="text-[11px] text-slate-500">{el.discipline}</span>
        </div>
        <div className="font-semibold text-slate-900 text-sm">{el.name}</div>
        <div className="text-[11px] text-slate-500">
          {floorLabel(el.floorLevel)} · Stage {el.constructionStage} · {el.category}
        </div>
      </div>

      <div>
        <label htmlFor="el-name" className="block text-slate-600 font-medium mb-1">
          Element Name
        </label>
        <input
          id="el-name"
          type="text"
          value={el.name}
          onChange={(e) => onUpdateElement(el.bimId, { name: e.target.value })}
          className="w-full px-2 py-1.5 border border-slate-200 rounded bg-white"
        />
      </div>

      <div>
        <label htmlFor="el-floor-lvl" className="block text-slate-600 font-medium mb-1">
          {el.category === 'slab' ? 'Slab Level / Floor Assignment' : 'Assigned Floor Level'}
        </label>
        <select
          id="el-floor-lvl"
          value={el.floorLevel}
          onChange={(e) => {
            const nextFl = Number(e.target.value);
            if (el.category === 'slab' && nextFl >= 0) {
              const targetTopY =
                nextFl === 99
                  ? 0.45 + spec.floorsCount * spec.floorHeightM
                  : 0.45 + nextFl * spec.floorHeightM;
              const nextPos: [number, number, number] = [
                el.position[0],
                Number((targetTopY - el.dimensions[1]).toFixed(3)),
                el.position[2],
              ];
              onUpdateElement(el.bimId, { floorLevel: nextFl, position: nextPos });
            } else {
              onUpdateElement(el.bimId, { floorLevel: nextFl });
            }
          }}
          className="w-full px-2 py-1.5 border border-slate-200 rounded bg-white"
        >
          <option value={-1}>Foundation (-1)</option>
          {Array.from({ length: spec.floorsCount }, (_, f) => (
            <option key={f} value={f}>
              {floorLabel(f)} (FFL +{formatLength(0.45 + f * spec.floorHeightM, unitSystem)})
            </option>
          ))}
          <option value={99}>
            Terrace / Roof (FFL +{formatLength(0.45 + spec.floorsCount * spec.floorHeightM, unitSystem)})
          </option>
        </select>
      </div>

      {el.category === 'slab' && (
        <div className="px-2 py-1.5 bg-blue-50 border border-blue-200 rounded text-[11px] text-blue-900 flex items-center justify-between">
          <span>Slab Top Elevation (FFL):</span>
          <span className="font-mono font-semibold">
            {formatLength(el.position[1] + el.dimensions[1], unitSystem)}
          </span>
        </div>
      )}

      <div className="grid grid-cols-3 gap-1.5">
        {(['W', 'H', 'D'] as const).map((axis, idx) => (
          <div key={axis}>
            <label className="block text-[11px] text-slate-500 mb-0.5">
              {axis} ({unitSystem === 'imperial' ? 'ft' : 'm'})
            </label>
            <NumericInput
              step={unitSystem === 'imperial' ? 0.25 : 0.05}
              min={unitSystem === 'imperial' ? 0.05 : 0.02}
              value={
                unitSystem === 'imperial'
                  ? metersToFeet(el.dimensions[idx])
                  : Number(el.dimensions[idx].toFixed(2))
              }
              onChange={(val) => {
                const valM = unitSystem === 'imperial' ? feetToMeters(val) : val;
                const next: [number, number, number] = [...el.dimensions] as [number, number, number];
                next[idx] = Math.max(0.02, valM);
                onUpdateElement(el.bimId, { dimensions: next });
              }}
              className="w-full px-1.5 py-1 border border-slate-200 rounded font-mono tabular-nums"
            />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {(['X', 'Y', 'Z'] as const).map((axis, idx) => (
          <div key={axis}>
            <label className="block text-[11px] text-slate-500 mb-0.5">
              Pos {axis} ({unitSystem === 'imperial' ? 'ft' : 'm'})
            </label>
            <NumericInput
              step={unitSystem === 'imperial' ? 0.25 : 0.1}
              value={
                unitSystem === 'imperial'
                  ? metersToFeet(el.position[idx])
                  : Number(el.position[idx].toFixed(2))
              }
              onChange={(val) => {
                const valM = unitSystem === 'imperial' ? feetToMeters(val) : val;
                const next: [number, number, number] = [...el.position] as [number, number, number];
                next[idx] = valM;
                onUpdateElement(el.bimId, { position: next });
              }}
              className="w-full px-1.5 py-1 border border-slate-200 rounded font-mono tabular-nums"
            />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="el-mat" className="block text-slate-600 font-medium mb-1">
            Material
          </label>
          <input
            id="el-mat"
            type="text"
            value={el.material}
            onChange={(e) => onUpdateElement(el.bimId, { material: e.target.value })}
            className="w-full px-2 py-1 border border-slate-200 rounded bg-white"
          />
        </div>
        <div>
          <label htmlFor="el-col" className="block text-slate-600 font-medium mb-1">
            Finish Color
          </label>
          <div className="flex items-center gap-1.5">
            <input
              id="el-col"
              type="color"
              value={el.color.startsWith('#') ? el.color : '#64748B'}
              onChange={(e) => onUpdateElement(el.bimId, { color: e.target.value })}
              className="w-8 h-7 border border-slate-200 rounded cursor-pointer"
            />
            <span className="font-mono text-[11px] text-slate-600">{el.color}</span>
          </div>
        </div>
      </div>

      {['wall', 'slab', 'balcony', 'canopy', 'roof', 'parapet', 'column', 'stair', 'sofa', 'dining', 'tank'].includes(el.category) && (
        <div>
          <label htmlFor="el-shape" className="block text-slate-600 font-medium mb-1">
            Geometry Shape Profile
          </label>
          <select
            id="el-shape"
            value={el.shapeProfile ?? 'box'}
            onChange={(e) =>
              onUpdateElement(el.bimId, { shapeProfile: e.target.value as ElementShapeProfile })
            }
            className="w-full px-2 py-1.5 border border-slate-200 rounded bg-white"
          >
            <option value="box">Orthogonal Box</option>
            <option value="curved_arc">Curved Arc / Bow Wall</option>
            <option value="barrel_vault">Arched Barrel Vault</option>
            <option value="gable_roof">Sloped Gable Pitched Roof</option>
            <option value="cylindrical">Cylindrical Column</option>
            <option value="curved_crest">Curved Arch Crest</option>
            <option value="rounded">Rounded Contour</option>
          </select>
        </div>
      )}

      {el.concreteGrade && (
        <div className="text-[11px] text-slate-600 bg-slate-50 p-2 rounded border border-slate-200">
          Structural Grade: <span className="font-mono font-semibold">{el.concreteGrade}</span>
          {el.rebarSpec && (
            <div className="mt-1">
              Rebar: {el.rebarSpec.mainBarCount}×Ø{el.rebarSpec.mainBarDiaMm}mm ({el.rebarSpec.steelGrade}) · Ties Ø{el.rebarSpec.stirrupDiaMm}@{el.rebarSpec.stirrupSpacingMm}c/c
            </div>
          )}
        </div>
      )}

      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() =>
            onUpdateElement(el.bimId, {
              rotationY: Number(((el.rotationY + Math.PI / 2) % (Math.PI * 2)).toFixed(3)),
            })
          }
          className="flex-1 flex items-center justify-center gap-1 py-1.5 px-2 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 rounded font-medium"
        >
          <RotateCw className="w-3.5 h-3.5" />
          Rotate 90°
        </button>
        <button
          type="button"
          onClick={() => onDeleteElement(el.bimId)}
          className="flex items-center justify-center gap-1 py-1.5 px-2.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded font-medium"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Delete
        </button>
      </div>
    </div>
  );

  const renderInteriorCatalog = () => (
    <div className="space-y-2.5 pt-3 border-t border-slate-200">
      <div className="text-xs font-semibold text-slate-800">
        Interior & MEP Asset Library
      </div>
      <p className="text-[11px] text-slate-500">
        Drag any item onto the 3D floor or click + Add to place at origin.
      </p>
      <div className="grid grid-cols-2 gap-1.5">
        {INTERIOR_CATALOG.map((item) => (
          <div
            key={item.label}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData('application/x-bim-asset', item.category);
            }}
            className="p-2 border border-slate-200 rounded bg-slate-50 hover:bg-white cursor-grab active:cursor-grabbing flex flex-col justify-between gap-1.5"
          >
            <div className="text-[11px] font-medium text-slate-800 truncate">{item.label}</div>
            <button
              type="button"
              onClick={() =>
                onAddElement({
                  name: item.label,
                  discipline:
                    item.category === 'ac_unit'
                      ? 'HVAC'
                      : item.category === 'fan' ||
                          item.category === 'tube_light' ||
                          item.category === 'eb_meter' ||
                          item.category === 'electric_motor'
                        ? 'Electrical'
                        : item.category === 'toilet' ||
                            item.category === 'urinal' ||
                            item.category === 'shower' ||
                            item.category === 'sink' ||
                            item.category === 'tap' ||
                            item.category === 'septic_tank' ||
                            item.category === 'borewell'
                          ? 'Plumbing'
                          : item.category === 'street_light'
                            ? 'Exterior'
                            : item.category === 'aerocon_panel' || item.category === 'rolling_shutter'
                              ? 'Architectural'
                              : 'Interior',
                  category: item.category,
                  floorLevel: 0,
                  constructionStage:
                    item.category === 'aerocon_panel' || item.category === 'rolling_shutter'
                      ? 5
                      : item.category === 'septic_tank' ||
                          item.category === 'borewell' ||
                          item.category === 'tap' ||
                          item.category === 'tube_light' ||
                          item.category === 'eb_meter' ||
                          item.category === 'electric_motor'
                        ? 6
                        : item.category === 'street_light'
                          ? 8
                          : 7,
                  position: [
                    0.5,
                    item.category === 'fan' || item.category === 'tube_light'
                      ? 3.05
                      : item.category === 'ac_unit'
                        ? 2.65
                        : item.category === 'geyser'
                          ? 2.35
                          : item.category === 'water_purifier'
                            ? 1.93
                            : item.category === 'microwave'
                              ? 1.37
                              : item.category === 'wall_shelf'
                                ? 1.9
                                : item.category === 'street_light' ||
                                    item.category === 'septic_tank' ||
                                    item.category === 'borewell' ||
                                    item.category === 'eb_meter' ||
                                    item.category === 'electric_motor'
                                  ? 0
                                  : item.category === 'tap'
                                    ? 1.15
                                    : 0.45,
                    0.5,
                  ],
                  dimensions: item.dims,
                  rotationY: 0,
                  material: item.material,
                  color: item.color,
                })
              }
              className="flex items-center justify-center gap-1 text-[11px] py-1 px-1.5 bg-white border border-slate-200 rounded hover:bg-blue-50 hover:border-blue-300 text-blue-700 font-medium"
            >
              <Plus className="w-3 h-3" />
              Add
            </button>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <aside
      aria-label="BIM Properties and Module Controls"
      className="w-72 lg:w-80 bg-white border-l border-slate-200 flex flex-col h-full shrink-0"
    >
      <div className="px-3 py-2.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
        <div>
          <div className="text-xs font-semibold text-slate-900">{modMeta.title}</div>
          <div className="text-[11px] text-slate-500">
            {selectedElement
              ? `Inspecting ${selectedElement.bimId}`
              : `Plot ${formatLength(spec.plotWidthM, unitSystem)} × ${formatLength(spec.plotLengthM, unitSystem)}`}
          </div>
        </div>
        {modMeta.discipline && (
          <button
            type="button"
            onClick={() => onToggleDiscipline(modMeta.discipline!)}
            aria-label={`Toggle ${modMeta.discipline} layer`}
            className={`p-1.5 rounded border text-xs ${
              visibleDisciplines[modMeta.discipline]
                ? 'bg-blue-50 border-blue-200 text-blue-700'
                : 'bg-white border-slate-200 text-slate-400'
            }`}
          >
            {visibleDisciplines[modMeta.discipline] ? (
              <Eye className="w-3.5 h-3.5" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" />
            )}
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {selectedElement ? (
          <>
            {renderElementInspector(selectedElement)}
            {activeModule === 7 && renderInteriorCatalog()}
          </>
        ) : activeModule === 1 ? (
          <>
            {renderQuickPaintSection()}
            {renderProjectSetupForm()}
          </>
        ) : (
          <>
            {renderQuickPaintSection()}
            {activeModule === 7 ? (
              renderInteriorCatalog()
            ) : (
              <div className="space-y-3">
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded text-xs text-slate-600 space-y-1">
                  <div className="font-semibold text-slate-800">Object Inspector</div>
                  <p>
                    Click any wall, column, beam, pipe, duct, door, or furniture piece in the 3D/2D
                    viewport to inspect its BIM ID, edit dimensions, or drag it with the 3D gizmo.
                  </p>
                </div>
                {renderInteriorCatalog()}
                <div className="pt-2 border-t border-slate-200">
                  <div className="text-xs font-semibold text-slate-800 mb-2">
                    Quick Project Parameters
                  </div>
                  {renderProjectSetupForm()}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
};
