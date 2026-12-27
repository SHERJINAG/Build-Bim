import React, { useEffect, useState } from 'react';
import { X, Paintbrush, Home, Factory, Layers, Check, Building2, PenTool, LayoutGrid, ImagePlus } from 'lucide-react';
import {
  PAINT_SWATCHES,
  supportsPackageTiers,
  type BuildingType,
  type DesignPackageTier,
  type FacadeStyle,
  type FloorPlanConfig,
  type FootprintStyle,
  type IndustrialCampusBuildingConfig,
  type IndustrialCampusBuildingKind,
  type ProjectSpec,
  type RoofStyle,
  type SlabCoverage,
  type UnitSystem,
  type WallMaterialType,
  type ZoneCorner,
} from '../bim/types';
import { createDefaultFloorConfigs, getDefaultProjectSpec, isLargeScaleBuilding } from '../bim/generator';
import {
  campusBuildingBounds,
  createDefaultIndustrialCampus,
  syncIndustrialCampusBuildings,
} from '../bim/industrialCampus';
import {
  ALL_BUILDING_PRESETS,
  BUILDING_MODEL_PRESETS,
  ELEVATION_NEW_HOUSE_PRESETS,
  REAL_NEW_HOUSE_PRESETS,
  SHOWCASE_NEW_HOUSE_PRESETS,
  SOUTH_INDIA_INNOVATION_PRESETS,
  TRENDING_NEW_HOUSE_PRESETS,
  buildSpecFromPreset,
  type PresetCategory,
} from '../bim/presets';
import {
  ELEVATION_HOUSE_GALLERY,
  ELEVATION_UNDER_STAIR_MAP,
} from '../bim/elevationHousesEngine';
import {
  CEILING_VERSION_STYLES,
  ELEVATION_VERSION_STYLES,
  PRESET_DESIGN_V2_MAP,
  getCeilingStyleMeta,
  getElevationStyleMeta,
  resolveCeilingStyle,
  resolveElevationStyle,
  type CeilingVersionStyle,
  type ElevationVersionStyle,
} from '../bim/ceilingElevationEngine';
import { getUnderStairMeta, SHOWCASE_UNDER_STAIR_MAP } from '../bim/showcaseHouseEngine';
import { TRENDING_UNDER_STAIR_MAP } from '../bim/trendingHousesEngine';
import { SOUTH_INDIA_UNDER_STAIR_MAP } from '../bim/southIndiaHousesEngine';
import { feetToMeters, floorLabel, metersToFeet } from '../bim/units';
import { CustomBuildingBuilder } from './CustomBuildingBuilder';
import { ElevationToHousePanel } from './ElevationToHousePanel';
import { FloorPlanSketcher } from './FloorPlanSketcher';
import { NumericInput } from './NumericInput';

export type StudioTab =
  | 'models'
  | 'elevation_to_house'
  | 'custom_builder'
  | 'sketcher'
  | 'general'
  | 'paint'
  | 'residential'
  | 'industrial';

interface BuildingStudioModalProps {
  open: boolean;
  initialTab?: StudioTab;
  spec: ProjectSpec;
  unitSystem: UnitSystem;
  onClose: () => void;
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
  onRegenerate: (nextSpec: ProjectSpec, note: string) => void;
}

const ZONE_OPTIONS: ZoneCorner[] = [
  'Front-Left',
  'Front-Right',
  'Center-Left',
  'Center-Right',
  'Rear-Left',
  'Rear-Right',
];

const WALL_MATERIALS: WallMaterialType[] = [
  'Clay Brick',
  'AAC Block',
  'Solid Concrete Block',
  'Aerocon Panel',
];

const SLAB_COVERAGES: SlabCoverage[] = [
  'Full Slab',
  'Side Mezzanines',
  'Mezzanine Left',
  'Mezzanine Right',
  'Mezzanine Rear',
  'No Intermediate Slab',
];

const WALL_SIDES: Array<'Front' | 'Rear' | 'Left' | 'Right'> = ['Front', 'Rear', 'Left', 'Right'];

export const BuildingStudioModal: React.FC<BuildingStudioModalProps> = ({
  open,
  initialTab = 'general',
  spec,
  unitSystem,
  onClose,
  onApplyPaintOnly,
  onRegenerate,
}) => {
  const [tab, setTab] = useState<StudioTab>(initialTab);
  const [draft, setDraft] = useState<ProjectSpec>(spec);
  const [activeFloorIdx, setActiveFloorIdx] = useState<number>(0);
  const [presetCategory, setPresetCategory] = useState<'All' | PresetCategory>('All');

  useEffect(() => {
    if (open) {
      setDraft(spec);
      setTab(initialTab);
      setActiveFloorIdx(0);
    }
  }, [open, spec, initialTab]);

  if (!open) return null;

  const isLarge = isLargeScaleBuilding(draft.buildingType);

  const ensureFloorConfigs = (count: number, type: BuildingType, current: FloorPlanConfig[]) => {
    const defaults = createDefaultFloorConfigs(count, type);
    return defaults.map((def, i) => (current[i] ? { ...def, ...current[i], floorLevel: i } : def));
  };

  const activeFloorCfg: FloorPlanConfig =
    draft.floorConfigs[activeFloorIdx] ??
    createDefaultFloorConfigs(draft.floorsCount, draft.buildingType)[activeFloorIdx] ??
    createDefaultFloorConfigs(1, draft.buildingType)[0];

  const updateFloorCfg = (patch: Partial<FloorPlanConfig>) => {
    const next = ensureFloorConfigs(draft.floorsCount, draft.buildingType, draft.floorConfigs);
    next[activeFloorIdx] = { ...next[activeFloorIdx], ...patch, floorLevel: activeFloorIdx };
    setDraft({ ...draft, floorConfigs: next });
  };

  const toggleSideList = (
    listKey: 'doorWalls' | 'windowWalls',
    side: 'Front' | 'Rear' | 'Left' | 'Right'
  ) => {
    const curr = activeFloorCfg[listKey] ?? [];
    const exists = curr.includes(side);
    const updated = exists ? curr.filter((s) => s !== side) : [...curr, side];
    updateFloorCfg({ [listKey]: updated });
  };

  const handleSwitchBuildingTemplate = (type: BuildingType) => {
    const preset = getDefaultProjectSpec(type);
    setDraft({
      ...preset,
      customFloorPlans: undefined,
      exteriorPaintColor: draft.exteriorPaintColor,
      interiorPaintColor: draft.interiorPaintColor,
      accentPaintColor: draft.accentPaintColor,
      roofPaintColor: draft.roofPaintColor,
      trimDoorColor: draft.trimDoorColor,
      compoundWallColor: draft.compoundWallColor,
      windowFrameColor: draft.windowFrameColor,
    });
    setActiveFloorIdx(0);
    if (isLargeScaleBuilding(type) && tab === 'residential') {
      setTab('industrial');
    } else if (!isLargeScaleBuilding(type) && tab === 'industrial') {
      setTab('residential');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Building Layout, Rooms, Industrial Floor & Paint Studio"
      className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-2 sm:p-4"
    >
      <div className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Building Layout, Room Placement, Industrial Floors & Paint Studio
            </h2>
            <p className="text-[11px] text-slate-500">
              Configure plot, bedrooms & toilets, parking, floor-by-floor Aerocon/Blockwork, middle slab voids, heavy machines & paint colors.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close building studio"
            className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 py-2 bg-white border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto shrink-0">
          <button
            type="button"
            onClick={() => setTab('models')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
              tab === 'models' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            {ALL_BUILDING_PRESETS.length} Models (v6)
          </button>
          <button
            type="button"
            data-testid="studio-tab-custom-builder"
            onClick={() => setTab('custom_builder')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
              tab === 'custom_builder'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Build My Own
          </button>
          <button
            type="button"
            onClick={() => setTab('sketcher')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
              tab === 'sketcher' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            Draw 2D Plan -&gt; 3D
          </button>
          <button
            type="button"
            data-testid="studio-tab-elevation-to-house"
            onClick={() => setTab('elevation_to_house')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
              tab === 'elevation_to_house'
                ? 'bg-sky-600 text-white'
                : 'bg-sky-50 text-sky-800 border border-sky-200 hover:bg-sky-100'
            }`}
          >
            <ImagePlus className="w-3.5 h-3.5" />
            Elevation Image -&gt; 3D
          </button>
          <button
            type="button"
            onClick={() => setTab('general')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
              tab === 'general' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Plot &amp; Form
          </button>
          <button
            type="button"
            onClick={() => setTab('paint')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
              tab === 'paint' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Paintbrush className="w-3.5 h-3.5" />
            Paint &amp; Looks
          </button>
          <button
            type="button"
            onClick={() => setTab('residential')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
              tab === 'residential' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Home className="w-3.5 h-3.5" />
            House Rooms &amp; Parking
          </button>
          <button
            type="button"
            onClick={() => setTab('industrial')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
              tab === 'industrial' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Factory className="w-3.5 h-3.5" />
            Industrial &amp; Slabs
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {tab === 'models' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    {ELEVATION_NEW_HOUSE_PRESETS.length} Elevation (v6) + {SOUTH_INDIA_INNOVATION_PRESETS.length} South India (v5) + {TRENDING_NEW_HOUSE_PRESETS.length} Trending (v4) + {SHOWCASE_NEW_HOUSE_PRESETS.length} Showcase (v3) + {REAL_NEW_HOUSE_PRESETS.length} Real (v2) + {BUILDING_MODEL_PRESETS.length} Base
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Every house includes photo-grade external lighting (up-down sconces, gate lanterns, ground uplighters), top lighting (soffit puck spots &amp; fascia LED glow strips), full MEP, living showcase, under-stair fit-out, waterproofing &amp; complete BOQ.
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {(
                  [
                    'All',
                    'Elevation Models',
                    'South India Low-Cost (v5)',
                    'Trending Houses (v4)',
                    'Showcase Houses (v3)',
                    'Real New Houses (v2)',
                    'Houses & Villas',
                    'Apartments',
                    'Hospitals & Clinics',
                    'Commercial & Hotels',
                    'Civic & Industrial',
                  ] as const
                ).map((cat) => {
                  const isElevCat = cat === 'Elevation Models';
                  const isSouthIndiaCat = cat === 'South India Low-Cost (v5)';
                  const isTrendingCat = cat === 'Trending Houses (v4)';
                  const isShowcaseCat = cat === 'Showcase Houses (v3)';
                  const isNewCat = cat === 'Real New Houses (v2)';
                  const count =
                    cat === 'All'
                      ? ALL_BUILDING_PRESETS.length
                      : ALL_BUILDING_PRESETS.filter((p) => p.category === cat).length;
                  return (
                    <button
                      key={cat}
                      type="button"
                      data-testid={
                        isElevCat
                          ? 'filter-elevation-models'
                          : isSouthIndiaCat
                            ? 'filter-south-india-houses'
                            : isTrendingCat
                              ? 'filter-trending-houses'
                              : isShowcaseCat
                                ? 'filter-showcase-houses'
                                : isNewCat
                                  ? 'filter-real-new-houses'
                                  : undefined
                      }
                      onClick={() => setPresetCategory(cat)}
                      className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors ${
                        presetCategory === cat
                          ? isElevCat
                            ? 'bg-indigo-700 text-white border-indigo-700'
                            : isSouthIndiaCat
                              ? 'bg-teal-700 text-white border-teal-700'
                              : isTrendingCat
                                ? 'bg-rose-700 text-white border-rose-700'
                                : isShowcaseCat
                                  ? 'bg-amber-700 text-white border-amber-700'
                                  : isNewCat
                                    ? 'bg-emerald-700 text-white border-emerald-700'
                                    : 'bg-slate-900 text-white border-slate-900'
                          : isElevCat
                            ? 'bg-indigo-50 text-indigo-900 border-indigo-300 hover:bg-indigo-100'
                            : isSouthIndiaCat
                              ? 'bg-teal-50 text-teal-900 border-teal-300 hover:bg-teal-100'
                              : isTrendingCat
                                ? 'bg-rose-50 text-rose-800 border-rose-300 hover:bg-rose-100'
                                : isShowcaseCat
                                  ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                                  : isNewCat
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-white'
                      }`}
                    >
                      {cat === 'All' ? `All (${count})` : `${cat} (${count})`}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {ALL_BUILDING_PRESETS.filter(
                  (p) => presetCategory === 'All' || p.category === presetCategory
                ).map((preset) => {
                  const active = spec.modelPresetId === preset.id;
                  const isElevationModel = preset.category === 'Elevation Models';
                  const elevationDef = ELEVATION_HOUSE_GALLERY.find((d) => d.id === preset.id);
                  const isSouthIndiaV5 = preset.category === 'South India Low-Cost (v5)';
                  const isTrendingV4 = preset.category === 'Trending Houses (v4)';
                  const isShowcaseV3 = preset.category === 'Showcase Houses (v3)';
                  const isNewReal = preset.category === 'Real New Houses (v2)';
                  const pair = PRESET_DESIGN_V2_MAP[preset.id];
                  const cStyle = preset.ceilingStyle ?? pair?.ceilingStyle ?? 'coffered_grid';
                  const eStyle = preset.elevationStyle ?? pair?.elevationStyle ?? 'fluted_brise_soleil';
                  const cMeta = getCeilingStyleMeta(cStyle);
                  const eMeta = getElevationStyleMeta(eStyle);
                  const stairId =
                    preset.underStairIdea ??
                    ELEVATION_UNDER_STAIR_MAP[preset.id] ??
                    SOUTH_INDIA_UNDER_STAIR_MAP[preset.id] ??
                    TRENDING_UNDER_STAIR_MAP[preset.id] ??
                    SHOWCASE_UNDER_STAIR_MAP[preset.id];
                  const stairMeta = stairId ? getUnderStairMeta(stairId) : null;
                  return (
                    <div
                      key={preset.id}
                      data-testid={`preset-card-${preset.id}`}
                      className={`p-3 rounded-md border flex flex-col justify-between gap-2 transition-colors ${
                        active
                          ? 'border-blue-600 bg-blue-50/60'
                          : isElevationModel
                            ? 'border-indigo-400 bg-indigo-50/45 hover:border-indigo-600 shadow-sm'
                            : isSouthIndiaV5
                              ? 'border-teal-300 bg-teal-50/40 hover:border-teal-500'
                              : isTrendingV4
                                ? 'border-rose-300 bg-rose-50/35 hover:border-rose-500'
                                : isShowcaseV3
                                  ? 'border-amber-300 bg-amber-50/40 hover:border-amber-500'
                                  : isNewReal
                                    ? 'border-emerald-300 bg-emerald-50/35 hover:border-emerald-500'
                                    : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="space-y-1.5">
                        {elevationDef && (
                          <div className="relative w-full h-32 rounded overflow-hidden bg-slate-900 border border-slate-700/60 mb-1.5 group">
                            <img
                              src={elevationDef.imageAssetPath}
                              alt={elevationDef.name}
                              className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                            <span className="absolute bottom-1.5 left-2 px-1.5 py-0.5 rounded bg-violet-900/90 text-[9px] font-semibold text-violet-200 border border-violet-700/60">
                              📸 User Elevation Photo
                            </span>
                            <span className="absolute top-1.5 right-2 px-1.5 py-0.5 rounded bg-amber-400 text-[9px] font-bold text-slate-950 shadow-sm">
                              💡 Facade & Top Lit
                            </span>
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`text-[10px] font-semibold uppercase tracking-wide ${
                              isElevationModel
                                ? 'text-indigo-800'
                                : isSouthIndiaV5
                                  ? 'text-teal-800'
                                  : isTrendingV4
                                    ? 'text-rose-700'
                                    : isShowcaseV3
                                      ? 'text-amber-800'
                                      : isNewReal
                                        ? 'text-emerald-700'
                                        : 'text-blue-700'
                            }`}
                          >
                            {isElevationModel
                              ? 'ELEVATION PHOTO · v6'
                              : isSouthIndiaV5
                                ? 'SOUTH INDIA · v5'
                                : isTrendingV4
                                  ? 'TRENDING · New v4'
                                  : isShowcaseV3
                                    ? 'NEW · Showcase v3'
                                    : isNewReal
                                      ? 'NEW · Real House v2'
                                      : preset.category}
                          </span>
                          <div className="flex items-center gap-1">
                            {[
                              preset.exteriorPaintColor,
                              preset.accentPaintColor,
                              preset.roofPaintColor,
                            ].map((hex, i) => (
                              <span
                                key={i}
                                className="w-3 h-3 rounded-sm border border-slate-300"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                        </div>
                        <div className="font-bold text-slate-900 text-xs">{preset.name}</div>
                        <div className="text-[11px] text-slate-600 leading-snug">{preset.tagline}</div>
                        <div className="text-[10px] font-mono text-slate-500 pt-0.5">
                          {preset.plotWidthFt}×{preset.plotLengthFt}ft · {preset.floorsCount}F · {preset.footprintStyle.replace('_', ' ')} · {preset.soilCondition ?? 'Standard Soil'}
                        </div>
                        <div className="flex flex-wrap gap-1 pt-0.5 text-[10px]">
                          <span className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 font-medium">
                            Ceiling: {cMeta.shortLabel}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-sky-50 border border-sky-200 text-sky-800 font-medium">
                            Elev: {eMeta.shortLabel}
                          </span>
                          {stairMeta && (
                            <span className="px-1.5 py-0.5 rounded bg-violet-50 border border-violet-200 text-violet-800 font-medium">
                              Stair: {stairMeta.shortLabel}
                            </span>
                          )}
                          {isElevationModel && (
                            <span className="px-1.5 py-0.5 rounded bg-yellow-100 border border-yellow-300 text-yellow-900 font-bold">
                              Top & Exterior Lighting Included
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const nextSpec = buildSpecFromPreset(preset, createDefaultFloorConfigs);
                          onRegenerate(nextSpec, `Loaded Model Preset: ${preset.name}`);
                          onClose();
                        }}
                        className={`w-full py-1.5 px-2.5 rounded text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-blue-600 text-white'
                            : isElevationModel
                              ? 'bg-indigo-700 hover:bg-indigo-800 text-white shadow-sm'
                              : isSouthIndiaV5
                                ? 'bg-teal-700 hover:bg-teal-800 text-white'
                                : isShowcaseV3
                                  ? 'bg-amber-700 hover:bg-amber-800 text-white'
                                  : isNewReal
                                    ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                                    : 'bg-slate-900 hover:bg-blue-600 text-white'
                        }`}
                      >
                        {active ? 'Active Model (Regenerate)' : 'Build This Model in 3D'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'elevation_to_house' && (
            <ElevationToHousePanel
              baseSpec={draft}
              unitSystem={unitSystem}
              onBuildHouse={(nextSpec, note) => {
                onRegenerate(nextSpec, note);
                onClose();
              }}
            />
          )}

          {tab === 'custom_builder' && (
            <CustomBuildingBuilder
              baseSpec={draft}
              unitSystem={unitSystem}
              onBuildCustom3D={(nextSpec, note) => {
                onRegenerate(nextSpec, note);
                onClose();
              }}
              onOpenInSketcher={(plans, programSpec) => {
                setDraft({ ...programSpec, customFloorPlans: plans });
                setTab('sketcher');
              }}
            />
          )}

          {tab === 'sketcher' && (
            <FloorPlanSketcher
              plotWidthM={draft.plotWidthM}
              plotLengthM={draft.plotLengthM}
              floorsCount={draft.floorsCount}
              initialPlans={draft.customFloorPlans}
              unitSystem={unitSystem}
              onConvertTo3D={(plans) => {
                const nextSpec: ProjectSpec = {
                  ...draft,
                  floorsCount: Math.max(1, plans.length),
                  customFloorPlans: plans,
                };
                onRegenerate(
                  nextSpec,
                  `Custom 2D Floor Plan (${plans.length}F, ${plans.reduce((s, p) => s + p.rooms.length, 0)} rooms) -> Real 3D`
                );
                onClose();
              }}
            />
          )}
          {tab === 'general' && (
            <div className="space-y-4">
              <div>
                <div className="font-semibold text-slate-800 mb-2">
                  Select Building Preset (Resets Plot, Rooms & Structural Defaults for Building Type)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      'Residential House',
                      'Modern Villa',
                      'Apartment Block',
                      'Commercial Complex',
                      'Office Building',
                      'Hospital',
                      'Industrial Facility',
                    ] as BuildingType[]
                  ).map((bt) => (
                    <button
                      key={bt}
                      type="button"
                      onClick={() => handleSwitchBuildingTemplate(bt)}
                      className={`px-2.5 py-2 rounded border text-left font-medium transition-colors ${
                        draft.buildingType === bt
                          ? 'bg-blue-50 border-blue-500 text-blue-800'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white'
                      }`}
                    >
                      {bt}
                    </button>
                  ))}
                </div>
              </div>

              {supportsPackageTiers(draft.buildingType) && (
                <div
                  data-testid="studio-package-tiers"
                  className="p-3 bg-blue-50/60 border border-blue-200 rounded space-y-2.5"
                >
                  <div>
                    <div className="font-semibold text-slate-900">
                      Select Interior &amp; Exterior Design Packages (Quote, Handrails &amp; Finishes)
                    </div>
                    <div className="text-[11px] text-slate-600">
                      Available for Houses, Villas, Apartments &amp; Reception Buildings. Upgrades 3D glass/SS/PVD-gold handrails, chandeliers, furniture, gates &amp; BOQ quote.
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <span className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Interior Design Package
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(['Normal', 'Premium', 'Ultra'] as DesignPackageTier[]).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setDraft({ ...draft, interiorTier: t })}
                            className={`px-2 py-1.5 rounded border text-xs font-semibold ${
                              (draft.interiorTier ?? 'Normal') === t
                                ? 'bg-blue-600 text-white border-blue-600'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <span className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Exterior Design Package
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(['Normal', 'Premium', 'Ultra'] as DesignPackageTier[]).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setDraft({ ...draft, exteriorTier: t })}
                            className={`px-2 py-1.5 rounded border text-xs font-semibold ${
                              (draft.exteriorTier ?? 'Normal') === t
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="st-name" className="block text-slate-600 font-medium mb-1">
                    Project Name
                  </label>
                  <input
                    id="st-name"
                    type="text"
                    value={draft.projectName}
                    onChange={(e) => setDraft({ ...draft, projectName: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded"
                  />
                </div>
                <div>
                  <label htmlFor="st-loc" className="block text-slate-600 font-medium mb-1">
                    Location
                  </label>
                  <input
                    id="st-loc"
                    type="text"
                    value={draft.location}
                    onChange={(e) => setDraft({ ...draft, location: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded"
                  />
                </div>
                <div>
                  <label htmlFor="st-roof" className="block text-slate-600 font-medium mb-1">
                    Roof Style
                  </label>
                  <select
                    id="st-roof"
                    value={draft.roofStyle}
                    onChange={(e) => setDraft({ ...draft, roofStyle: e.target.value as RoofStyle })}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded bg-white"
                  >
                    <option value="Pergola Hybrid">Pergola Hybrid</option>
                    <option value="Sloped Tile">Sloped Tile</option>
                    <option value="Flat Terrace">Flat Terrace</option>
                    <option value="Industrial Truss">Industrial Truss</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="st-curve-style" className="block text-slate-600 font-medium mb-1">
                    Architectural Form
                  </label>
                  <select
                    id="st-curve-style"
                    value={draft.archCurveStyle ?? 'Curved Modern'}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        archCurveStyle: e.target.value as 'Curved Modern' | 'Orthogonal Box',
                      })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded bg-white"
                  >
                    <option value="Curved Modern">Curved Modern</option>
                    <option value="Orthogonal Box">Orthogonal Box</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-teal-50/50 border border-teal-200/80 rounded">
                <div>
                  <label htmlFor="st-foundation" className="block text-slate-800 font-semibold mb-1">
                    Foundation System
                  </label>
                  <select
                    id="st-foundation"
                    value={draft.foundationType}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        foundationType: e.target.value as ProjectSpec['foundationType'],
                      })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded bg-white text-slate-900"
                  >
                    <option value="Isolated Footing">Isolated Footing</option>
                    <option value="Combined Footing">Combined Footing</option>
                    <option value="Raft Foundation">Raft Foundation</option>
                    <option value="Pile Foundation">Pile Foundation</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="st-soil-cond" className="block text-slate-800 font-semibold mb-1">
                    Soil Condition &amp; Deep Bored Perimeter Piles
                  </label>
                  <select
                    id="st-soil-cond"
                    data-testid="studio-soil-condition"
                    value={draft.soilCondition ?? 'Standard Soil'}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        soilCondition: e.target.value as 'Standard Soil' | 'Soft Soil',
                      })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded bg-white text-slate-900"
                  >
                    <option value="Standard Soil">Standard Soil (Normal Strata)</option>
                    <option value="Soft Soil">Soft Soil (Deep Bored Perimeter Piles &amp; Caps)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-amber-50/50 border border-amber-200/80 rounded">
                <div>
                  <label htmlFor="st-ceiling-v2" className="block text-slate-800 font-semibold mb-1">
                    False Ceiling &amp; Ceiling (v2)
                  </label>
                  <select
                    id="st-ceiling-v2"
                    value={resolveCeilingStyle(draft)}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        ceilingStyle: e.target.value as CeilingVersionStyle,
                      })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded bg-white text-slate-900"
                  >
                    {CEILING_VERSION_STYLES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-slate-600 mt-1">
                    {getCeilingStyleMeta(resolveCeilingStyle(draft)).description}
                  </p>
                </div>
                <div>
                  <label htmlFor="st-elev-v2" className="block text-slate-800 font-semibold mb-1">
                    Architectural Elevation (v2)
                  </label>
                  <select
                    id="st-elev-v2"
                    value={resolveElevationStyle(draft)}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        elevationStyle: e.target.value as ElevationVersionStyle,
                      })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded bg-white text-slate-900"
                  >
                    {ELEVATION_VERSION_STYLES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-slate-600 mt-1">
                    {getElevationStyleMeta(resolveElevationStyle(draft)).description}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="st-pw" className="block text-slate-600 font-medium mb-1">
                    Plot Width ({unitSystem === 'imperial' ? 'ft' : 'm'})
                  </label>
                  <NumericInput
                    id="st-pw"
                    step={0.5}
                    min={unitSystem === 'imperial' ? 24 : 7.5}
                    max={unitSystem === 'imperial' ? 240 : 75}
                    value={
                      unitSystem === 'imperial'
                        ? metersToFeet(draft.plotWidthM)
                        : Number(draft.plotWidthM.toFixed(2))
                    }
                    onChange={(val) =>
                      setDraft({
                        ...draft,
                        plotWidthM: unitSystem === 'imperial' ? feetToMeters(val) : val,
                      })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="st-pl" className="block text-slate-600 font-medium mb-1">
                    Plot Depth ({unitSystem === 'imperial' ? 'ft' : 'm'})
                  </label>
                  <NumericInput
                    id="st-pl"
                    step={0.5}
                    min={unitSystem === 'imperial' ? 32 : 10}
                    max={unitSystem === 'imperial' ? 300 : 90}
                    value={
                      unitSystem === 'imperial'
                        ? metersToFeet(draft.plotLengthM)
                        : Number(draft.plotLengthM.toFixed(2))
                    }
                    onChange={(val) =>
                      setDraft({
                        ...draft,
                        plotLengthM: unitSystem === 'imperial' ? feetToMeters(val) : val,
                      })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="st-fl" className="block text-slate-600 font-medium mb-1">
                    Floors Count (1–8)
                  </label>
                  <NumericInput
                    id="st-fl"
                    integer
                    min={1}
                    max={8}
                    value={draft.floorsCount}
                    onChange={(n) => {
                      setDraft({
                        ...draft,
                        floorsCount: n,
                        floorConfigs: ensureFloorConfigs(n, draft.buildingType, draft.floorConfigs),
                      });
                      if (activeFloorIdx >= n) setActiveFloorIdx(n - 1);
                    }}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="st-fh" className="block text-slate-600 font-medium mb-1">
                    Floor Height ({unitSystem === 'imperial' ? 'ft' : 'm'})
                  </label>
                  <NumericInput
                    id="st-fh"
                    step={unitSystem === 'imperial' ? 0.5 : 0.1}
                    min={unitSystem === 'imperial' ? 8 : 2.4}
                    max={unitSystem === 'imperial' ? 25 : 7.5}
                    value={
                      unitSystem === 'imperial'
                        ? metersToFeet(draft.floorHeightM)
                        : Number(draft.floorHeightM.toFixed(2))
                    }
                    onChange={(val) =>
                      setDraft({
                        ...draft,
                        floorHeightM: unitSystem === 'imperial' ? feetToMeters(val) : val,
                      })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded font-mono"
                  />
                  <div className="text-[10px] text-slate-400 mt-0.5 font-mono">
                    {unitSystem === 'imperial'
                      ? `= ${draft.floorHeightM.toFixed(2)} m`
                      : `= ${metersToFeet(draft.floorHeightM).toFixed(1)} ft`}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'paint' && (
            <div className="space-y-4">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-600">
                  Customize every paint surface (Exterior, Interior, Accent, Roof, Doors/Trim, Compound Wall &amp; Window Frames) plus architectural form &amp; facade style.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onApplyPaintOnly(
                      draft.exteriorPaintColor,
                      draft.interiorPaintColor,
                      draft.accentPaintColor,
                      {
                        roofPaintColor: draft.roofPaintColor,
                        trimDoorColor: draft.trimDoorColor,
                        compoundWallColor: draft.compoundWallColor,
                        windowFrameColor: draft.windowFrameColor,
                      }
                    );
                    onClose();
                  }}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded"
                >
                  Apply All Paint Colors Live (Keep Edits)
                </button>
              </div>

              {/* Architectural Look & Massing Selectors */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 border border-slate-200 rounded bg-slate-50/70">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Footprint Massing Shape</label>
                  <select
                    value={draft.footprintStyle ?? 'rect'}
                    onChange={(e) => setDraft({ ...draft, footprintStyle: e.target.value as FootprintStyle })}
                    className="w-full px-2 py-1.5 border border-slate-200 rounded bg-white"
                  >
                    <option value="rect">Classic Rectangular</option>
                    <option value="u_courtyard">U-Shape Courtyard Wings</option>
                    <option value="l_shape">L-Shape Lawn Wing</option>
                    <option value="verandah_wrap">Pillared Verandah Wrap</option>
                    <option value="cantilever_shift">Cantilevered Floating Floor</option>
                    <option value="stepped_terrace">Stepped Sky-Terrace Setback</option>
                    <option value="atrium_rotunda">Double-Height Atrium Rotunda</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Architectural Facade Look</label>
                  <select
                    value={draft.facadeStyle ?? 'Contemporary Curved'}
                    onChange={(e) => setDraft({ ...draft, facadeStyle: e.target.value as FacadeStyle })}
                    className="w-full px-2 py-1.5 border border-slate-200 rounded bg-white"
                  >
                    <option value="Contemporary Curved">Contemporary Curved</option>
                    <option value="Traditional Chettinad">Traditional Chettinad</option>
                    <option value="Kerala Courtyard">Kerala Courtyard</option>
                    <option value="Minimalist Glass">Minimalist Glass Curtain</option>
                    <option value="Mediterranean Arch">Mediterranean Arch</option>
                    <option value="Industrial Cladding">Industrial Cladding</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Roof Geometry Style</label>
                  <select
                    value={draft.roofStyle}
                    onChange={(e) => setDraft({ ...draft, roofStyle: e.target.value as RoofStyle })}
                    className="w-full px-2 py-1.5 border border-slate-200 rounded bg-white"
                  >
                    <option value="Pergola Hybrid">Pergola Hybrid</option>
                    <option value="Sloped Tile">Sloped Pitched Clay Tile</option>
                    <option value="Flat Terrace">Flat Terrace</option>
                    <option value="Industrial Truss">Industrial Barrel Truss</option>
                  </select>
                </div>
              </div>

              {supportsPackageTiers(draft.buildingType) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 border border-amber-200 rounded bg-amber-50/40">
                  <div>
                    <label htmlFor="paint-int-tier" className="block text-slate-800 font-semibold mb-1">
                      Interior Finish &amp; Elite Handrail Tier
                    </label>
                    <select
                      id="paint-int-tier"
                      value={draft.interiorTier ?? 'Normal'}
                      onChange={(e) =>
                        setDraft({ ...draft, interiorTier: e.target.value as DesignPackageTier })
                      }
                      className="w-full px-2 py-1.5 border border-slate-200 rounded bg-white"
                    >
                      <option value="Normal">Normal — Painted MS Rail &amp; Standard Fitout</option>
                      <option value="Premium">Premium — Elite SS-304 + Toughened Glass + Teak Rail</option>
                      <option value="Ultra">Ultra — PVD Gold + Smoked Glass + Rosewood + LED</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="paint-ext-tier" className="block text-slate-800 font-semibold mb-1">
                      Exterior Facade &amp; Gate Package
                    </label>
                    <select
                      id="paint-ext-tier"
                      value={draft.exteriorTier ?? 'Normal'}
                      onChange={(e) =>
                        setDraft({ ...draft, exteriorTier: e.target.value as DesignPackageTier })
                      }
                      className="w-full px-2 py-1.5 border border-slate-200 rounded bg-white"
                    >
                      <option value="Normal">Normal — Standard Plaster &amp; MS Gate</option>
                      <option value="Premium">Premium — Granite Piers &amp; Glass Railings</option>
                      <option value="Ultra">Ultra — PVD CNC Gate, Onyx &amp; LED Pillars</option>
                    </select>
                  </div>
                </div>
              )}

              {(
                [
                  ['exteriorPaintColor', 'Exterior Wall Paint', PAINT_SWATCHES.exterior, '#F4EDE4'],
                  ['interiorPaintColor', 'Interior Wall & Partition Paint', PAINT_SWATCHES.interior, '#F8FAFC'],
                  ['accentPaintColor', 'Facade Accent & Highlight Paint', PAINT_SWATCHES.accent, '#B45339'],
                  ['roofPaintColor', 'Roof Tiles, Pergola & Canopy Paint', PAINT_SWATCHES.roof, '#451A03'],
                  ['trimDoorColor', 'Doors, Shutters & Timber Trim Paint', PAINT_SWATCHES.trim, '#7C2D12'],
                  ['compoundWallColor', 'Compound Wall & Gate Pillars Paint', PAINT_SWATCHES.accent, '#B45339'],
                  ['windowFrameColor', 'Window Frames & Mullion Paint', PAINT_SWATCHES.trim, '#E2E8F0'],
                ] as const
              ).map(([field, title, swatches, fallback]) => {
                const currentHex = (draft[field] as string | undefined) ?? fallback;
                return (
                  <div key={field} className="p-3 border border-slate-200 rounded space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-800">{title}</span>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          aria-label={`${title} color picker`}
                          value={currentHex}
                          onChange={(e) => setDraft({ ...draft, [field]: e.target.value })}
                          className="w-8 h-7 border border-slate-200 rounded cursor-pointer"
                        />
                        <span className="font-mono text-slate-600">{currentHex}</span>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {swatches.map((sw) => {
                        const active = currentHex.toLowerCase() === sw.hex.toLowerCase();
                        return (
                          <button
                            key={sw.hex}
                            type="button"
                            onClick={() => setDraft({ ...draft, [field]: sw.hex })}
                            className={`p-1.5 border rounded flex items-center gap-1.5 text-left ${
                              active ? 'border-blue-600 bg-blue-50' : 'border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            <span
                              className="w-4 h-4 rounded-sm border border-slate-300 shrink-0 flex items-center justify-center"
                              style={{ backgroundColor: sw.hex }}
                            >
                              {active && <Check className="w-3 h-3 text-slate-900" />}
                            </span>
                            <span className="text-[11px] text-slate-700 truncate">{sw.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'residential' && (
            <div className="space-y-4">
              {isLarge && (
                <div className="p-2.5 bg-amber-50 border border-amber-200 text-amber-800 rounded">
                  Current Building Type is <b>{draft.buildingType}</b>. Switch to Residential House / Villa / Apartment in Tab 1 or use Tab 4 for Industrial Floor Layout.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="res-beds" className="block text-slate-600 font-medium mb-1">
                    Total Bedrooms (1–6)
                  </label>
                  <NumericInput
                    id="res-beds"
                    integer
                    min={1}
                    max={6}
                    value={draft.bedrooms}
                    onChange={(val) => setDraft({ ...draft, bedrooms: val })}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="res-baths" className="block text-slate-600 font-medium mb-1">
                    Bathrooms / Toilets (1–5)
                  </label>
                  <NumericInput
                    id="res-baths"
                    integer
                    min={1}
                    max={5}
                    value={draft.bathrooms}
                    onChange={(val) => setDraft({ ...draft, bathrooms: val })}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="res-cars" className="block text-slate-600 font-medium mb-1">
                    Car Parking Slots (0–3)
                  </label>
                  <NumericInput
                    id="res-cars"
                    integer
                    min={0}
                    max={3}
                    value={draft.carParkingSlots}
                    onChange={(slots) =>
                      setDraft({ ...draft, carParkingSlots: slots, includeParking: slots > 0 })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded font-mono"
                  />
                </div>
              </div>

              <div className="p-3 border border-slate-200 rounded space-y-3">
                <div className="font-semibold text-slate-800">
                  Where Should Rooms, Staircase & Car Parking Be Placed?
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="rz-park" className="block text-slate-600 mb-1">
                      Car Parking Porch Side
                    </label>
                    <select
                      id="rz-park"
                      value={draft.residentialZones.parkingSide}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          residentialZones: {
                            ...draft.residentialZones,
                            parkingSide: e.target.value as 'Front-Left' | 'Front-Right',
                            livingZone: e.target.value === 'Front-Left' ? 'Front-Right' : 'Front-Left',
                          },
                        })
                      }
                      className="w-full px-2 py-1.5 border border-slate-200 rounded bg-white"
                    >
                      <option value="Front-Left">Front-Left (Living on Front-Right)</option>
                      <option value="Front-Right">Front-Right (Living on Front-Left)</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="rz-kit" className="block text-slate-600 mb-1">
                      Kitchen & Dining Zone
                    </label>
                    <select
                      id="rz-kit"
                      value={draft.residentialZones.kitchenZone}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          residentialZones: {
                            ...draft.residentialZones,
                            kitchenZone: e.target.value as ProjectSpec['residentialZones']['kitchenZone'],
                          },
                        })
                      }
                      className="w-full px-2 py-1.5 border border-slate-200 rounded bg-white"
                    >
                      <option value="Center-Left">Center-Left</option>
                      <option value="Center-Right">Center-Right</option>
                      <option value="Rear-Left">Rear-Left</option>
                      <option value="Rear-Right">Rear-Right</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="rz-bed" className="block text-slate-600 mb-1">
                      Master Bedroom & Attached Toilet Zone
                    </label>
                    <select
                      id="rz-bed"
                      value={draft.residentialZones.masterBedZone}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          residentialZones: {
                            ...draft.residentialZones,
                            masterBedZone: e.target.value as 'Rear-Left' | 'Rear-Right',
                          },
                        })
                      }
                      className="w-full px-2 py-1.5 border border-slate-200 rounded bg-white"
                    >
                      <option value="Rear-Left">Rear-Left</option>
                      <option value="Rear-Right">Rear-Right</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="rz-str" className="block text-slate-600 mb-1">
                      Staircase Zone
                    </label>
                    <select
                      id="rz-str"
                      value={draft.residentialZones.stairZone}
                      onChange={(e) => {
                        const sz = e.target.value as ProjectSpec['residentialZones']['stairZone'];
                        const updatedFloors = draft.floorConfigs.map((fc) => ({ ...fc, stairZone: sz }));
                        setDraft({
                          ...draft,
                          residentialZones: { ...draft.residentialZones, stairZone: sz },
                          floorConfigs: updatedFloors,
                        });
                      }}
                      className="w-full px-2 py-1.5 border border-slate-200 rounded bg-white"
                    >
                      <option value="Rear-Right">Rear-Right</option>
                      <option value="Rear-Left">Rear-Left</option>
                      <option value="Center-Right">Center-Right</option>
                      <option value="Center-Left">Center-Left</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* 1F & 2F Upper-Floor Corridors Toggle */}
              <div className="p-3 border border-slate-200 rounded bg-slate-50 space-y-2">
                <div className="font-semibold text-slate-800">
                  1F &amp; 2F Upper-Floor Corridor Passages
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {Array.from({ length: Math.max(2, draft.floorsCount) }, (_, idx) => idx)
                    .filter((fIdx) => fIdx >= 1)
                    .map((fIdx) => {
                      const configs = ensureFloorConfigs(
                        Math.max(draft.floorsCount, fIdx + 1),
                        draft.buildingType,
                        draft.floorConfigs
                      );
                      const fc = configs[fIdx];
                      const enabled = fc?.hasCorridor ?? true;
                      return (
                        <div
                          key={fIdx}
                          className="flex items-center justify-between gap-2 p-2 bg-white border border-slate-200 rounded"
                        >
                          <label className="flex items-center gap-2 cursor-pointer text-slate-800 font-medium">
                            <input
                              type="checkbox"
                              checked={enabled}
                              onChange={(e) => {
                                const next = ensureFloorConfigs(
                                  Math.max(draft.floorsCount, fIdx + 1),
                                  draft.buildingType,
                                  draft.floorConfigs
                                );
                                next[fIdx] = { ...next[fIdx], hasCorridor: e.target.checked };
                                setDraft({ ...draft, floorConfigs: next });
                              }}
                              className="accent-blue-600"
                            />
                            <span>{floorLabel(fIdx)} Corridor Passage</span>
                          </label>
                          <div className="flex items-center gap-1">
                            <NumericInput
                              step={0.1}
                              min={1.05}
                              max={2.2}
                              value={fc?.corridorWidthM ?? 1.3}
                              onChange={(w) => {
                                const next = ensureFloorConfigs(
                                  Math.max(draft.floorsCount, fIdx + 1),
                                  draft.buildingType,
                                  draft.floorConfigs
                                );
                                next[fIdx] = { ...next[fIdx], corridorWidthM: w };
                                setDraft({ ...draft, floorConfigs: next });
                              }}
                              className="w-16 px-1.5 py-1 border border-slate-200 rounded font-mono text-[11px] tabular-nums"
                            />
                            <span className="text-[10px] text-slate-400">m</span>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          )}

          {tab === 'industrial' && (
            <div className="space-y-4">
              {!isLarge && (
                <div className="p-2.5 bg-blue-50 border border-blue-200 text-blue-800 rounded flex items-center justify-between gap-2">
                  <span>
                    Want to design a Large-Scale Industrial Factory with Men&apos;s/Women&apos;s Toilets, Pantry, Aerocon Panels & Machine Bays?
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSwitchBuildingTemplate('Industrial Facility')}
                    className="px-2.5 py-1 bg-blue-600 text-white rounded font-semibold whitespace-nowrap"
                  >
                    Switch to Industrial Facility
                  </button>
                </div>
              )}

              {/* Floor Selector Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <span className="font-semibold text-slate-700 mr-1">Configure Floor:</span>
                {Array.from({ length: draft.floorsCount }, (_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setActiveFloorIdx(i)}
                    className={`px-3 py-1.5 rounded font-medium whitespace-nowrap border ${
                      activeFloorIdx === i
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-white'
                    }`}
                  >
                    {floorLabel(i)}
                  </button>
                ))}
              </div>

              {/* Middle Slab + Staircase */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 border border-slate-200 rounded bg-slate-50">
                <div>
                  <label htmlFor="ind-slab" className="block font-semibold text-slate-800 mb-1">
                    Middle / Intermediate Slab ({floorLabel(activeFloorIdx)})
                  </label>
                  <select
                    id="ind-slab"
                    disabled={activeFloorIdx === 0}
                    value={activeFloorIdx === 0 ? 'Full Slab' : activeFloorCfg.slabCoverage}
                    onChange={(e) => updateFloorCfg({ slabCoverage: e.target.value as SlabCoverage })}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded bg-white disabled:opacity-60"
                  >
                    {SLAB_COVERAGES.map((sc) => (
                      <option key={sc} value={sc}>
                        {sc}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {activeFloorIdx === 0
                      ? 'Ground plinth slab is always full.'
                      : 'Choose Mezzanine or No Intermediate Slab if a tall machine spans across this floor.'}
                  </p>
                </div>

                <div>
                  <label htmlFor="ind-stair" className="block font-semibold text-slate-800 mb-1">
                    Staircase Location ({floorLabel(activeFloorIdx)})
                  </label>
                  <select
                    id="ind-stair"
                    value={activeFloorCfg.stairZone}
                    onChange={(e) => updateFloorCfg({ stairZone: e.target.value as ZoneCorner })}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded bg-white"
                  >
                    {ZONE_OPTIONS.map((z) => (
                      <option key={z} value={z}>
                        {z}
                      </option>
                    ))}
                  </select>
                </div>

                {activeFloorIdx >= 1 && (
                  <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
                    <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
                      <input
                        type="checkbox"
                        checked={activeFloorCfg.hasCorridor ?? true}
                        onChange={(e) => updateFloorCfg({ hasCorridor: e.target.checked })}
                        className="accent-blue-600"
                      />
                      <span>Include {floorLabel(activeFloorIdx)} Corridor Passage</span>
                    </label>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-slate-600">Corridor Width (m):</span>
                      <NumericInput
                        step={0.1}
                        min={1.1}
                        max={2.6}
                        value={activeFloorCfg.corridorWidthM ?? 2.1}
                        onChange={(w) => updateFloorCfg({ corridorWidthM: w })}
                        className="w-16 px-2 py-1 border border-slate-200 rounded bg-white font-mono tabular-nums"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Industrial Rooms on Selected Floor */}
              <div className="p-3 border border-slate-200 rounded space-y-2.5">
                <div className="font-semibold text-slate-800">
                  Rooms & Sanitary Facilities on {floorLabel(activeFloorIdx)}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(
                    [
                      ['hasMensToilet', 'mensToiletZone', "Men's Toilet (WCs + Urinals + Basins)"],
                      ['hasWomensToilet', 'womensToiletZone', "Women's Toilet (WCs + Vanity)"],
                      ['hasPantry', 'pantryZone', 'Pantry / Worker Canteen'],
                      ['hasOffice', 'officeZone', 'Supervisor / Admin Office'],
                    ] as const
                  ).map(([toggleKey, zoneKey, label]) => (
                    <div key={toggleKey} className="flex items-center justify-between gap-2 p-2 bg-slate-50 rounded border border-slate-200">
                      <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-800">
                        <input
                          type="checkbox"
                          checked={activeFloorCfg[toggleKey]}
                          onChange={(e) => updateFloorCfg({ [toggleKey]: e.target.checked })}
                          className="accent-blue-600"
                        />
                        <span>{label}</span>
                      </label>
                      <select
                        aria-label={`${label} location`}
                        disabled={!activeFloorCfg[toggleKey]}
                        value={activeFloorCfg[zoneKey]}
                        onChange={(e) => updateFloorCfg({ [zoneKey]: e.target.value as ZoneCorner })}
                        className="px-2 py-1 border border-slate-200 rounded bg-white text-[11px] disabled:opacity-50"
                      >
                        {ZONE_OPTIONS.map((z) => (
                          <option key={z} value={z}>
                            {z}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              {/* Blockwork vs Aerocon Panel & Doors/Windows Placement */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 border border-slate-200 rounded space-y-2">
                  <div className="font-semibold text-slate-800">
                    Blockwork vs. Aerocon Panel Assignment ({floorLabel(activeFloorIdx)})
                  </div>
                  {(
                    [
                      ['extWallFront', 'Front Wall'],
                      ['extWallRear', 'Rear Wall'],
                      ['extWallLeft', 'Left Wall'],
                      ['extWallRight', 'Right Wall'],
                      ['intWallType', 'Internal Partitions'],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key} className="flex items-center justify-between gap-2">
                      <span className="text-slate-600">{label}</span>
                      <select
                        aria-label={`${label} material`}
                        value={activeFloorCfg[key]}
                        onChange={(e) => updateFloorCfg({ [key]: e.target.value as WallMaterialType })}
                        className="px-2 py-1 border border-slate-200 rounded bg-white text-[11px]"
                      >
                        {WALL_MATERIALS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>

                <div className="p-3 border border-slate-200 rounded space-y-3">
                  <div>
                    <div className="font-semibold text-slate-800 mb-1.5">
                      Rolling Shutters & Doors on Walls
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {WALL_SIDES.map((side) => (
                        <label key={side} className="flex items-center gap-1.5 cursor-pointer text-slate-700">
                          <input
                            type="checkbox"
                            checked={activeFloorCfg.doorWalls.includes(side)}
                            onChange={() => toggleSideList('doorWalls', side)}
                            className="accent-blue-600"
                          />
                          <span>{side} Wall Door/Shutter</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-800 mb-1.5">
                      Windows & Louver Glazing on Walls
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {WALL_SIDES.map((side) => (
                        <label key={side} className="flex items-center gap-1.5 cursor-pointer text-slate-700">
                          <input
                            type="checkbox"
                            checked={activeFloorCfg.windowWalls.includes(side)}
                            onChange={() => toggleSideList('windowWalls', side)}
                            className="accent-blue-600"
                          />
                          <span>{side} Wall Windows</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Heavy Machine Bay Configuration */}
              <div className="p-3 border border-slate-200 rounded bg-slate-50 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 font-semibold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.machineBay.enabled}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          machineBay: { ...draft.machineBay, enabled: e.target.checked },
                        })
                      }
                      className="accent-blue-600"
                    />
                    <span>Large Multi-Floor / High-Bay Industrial Machine</span>
                  </label>
                  <span className="text-[11px] text-slate-500">
                    Requires Mezzanine or No Intermediate Slab above Ground Floor when height exceeds 1 floor
                  </span>
                </div>

                {draft.machineBay.enabled && (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <div className="col-span-2 sm:col-span-2">
                      <label className="block text-[11px] text-slate-600 mb-0.5">Machine Name</label>
                      <input
                        type="text"
                        value={draft.machineBay.machineName}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            machineBay: { ...draft.machineBay, machineName: e.target.value },
                          })
                        }
                        className="w-full px-2 py-1 border border-slate-200 rounded bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-0.5">Machine Zone</label>
                      <select
                        value={draft.machineBay.zone}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            machineBay: {
                              ...draft.machineBay,
                              zone: e.target.value as ProjectSpec['machineBay']['zone'],
                            },
                          })
                        }
                        className="w-full px-2 py-1 border border-slate-200 rounded bg-white"
                      >
                        <option value="Center-Left">Center-Left</option>
                        <option value="Center-Right">Center-Right</option>
                        <option value="Rear-Left">Rear-Left</option>
                        <option value="Rear-Right">Rear-Right</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-0.5">Width × Depth (m)</label>
                      <div className="flex gap-1">
                        <NumericInput
                          step={0.2}
                          min={1.5}
                          max={12}
                          value={draft.machineBay.widthM}
                          onChange={(val) =>
                            setDraft({
                              ...draft,
                              machineBay: { ...draft.machineBay, widthM: val },
                            })
                          }
                          className="w-full px-1.5 py-1 border border-slate-200 rounded bg-white font-mono"
                        />
                        <NumericInput
                          step={0.2}
                          min={1.5}
                          max={14}
                          value={draft.machineBay.depthM}
                          onChange={(val) =>
                            setDraft({
                              ...draft,
                              machineBay: { ...draft.machineBay, depthM: val },
                            })
                          }
                          className="w-full px-1.5 py-1 border border-slate-200 rounded bg-white font-mono"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-0.5">Machine Height (m)</label>
                      <NumericInput
                        step={0.2}
                        min={1.8}
                        max={14}
                        value={draft.machineBay.heightM}
                        onChange={(val) =>
                          setDraft({
                            ...draft,
                            machineBay: { ...draft.machineBay, heightM: val },
                          })
                        }
                        className="w-full px-2 py-1 border border-slate-200 rounded bg-white font-mono"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* PEB Framing & Industrial Campus Master Plan (10–20 Buildings: Sheds, Canteen & College Hostels) */}
              {(() => {
                const campusCount = draft.industrialClusterCount ?? 12;
                const campusBuildings = syncIndustrialCampusBuildings(
                  campusCount,
                  draft.industrialCampusBuildings,
                  draft.plotWidthM,
                  draft.plotLengthM,
                  draft.floorHeightM
                );
                const updateCampusCount = (nextCount: number) => {
                  const clamped = Math.max(0, Math.min(20, Math.round(nextCount)));
                  setDraft({
                    ...draft,
                    industrialClusterCount: clamped,
                    industrialCampusBuildings: syncIndustrialCampusBuildings(
                      clamped,
                      campusBuildings,
                      draft.plotWidthM,
                      draft.plotLengthM,
                      draft.floorHeightM
                    ),
                  });
                };
                const updateBuildingRow = (
                  idx: number,
                  patch: Partial<IndustrialCampusBuildingConfig>
                ) => {
                  const updated = campusBuildings.map((b, i) =>
                    i === idx ? { ...b, ...patch } : b
                  );
                  setDraft({
                    ...draft,
                    industrialClusterCount: updated.length,
                    industrialCampusBuildings: updated,
                  });
                };

                return (
                  <div className="p-3 border border-slate-200 rounded bg-slate-50 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-slate-800">
                          Industrial Campus Master Plan (10–20 Buildings: PEB Sheds, Canteen &amp; College Hostels)
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Configure how many campus buildings to generate, each building&apos;s Where-to-Where coordinates (From X/Z → To X/Z in meters), floors, floor height, and PEB steel portal framing.
                        </div>
                      </div>
                      <label className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-slate-200 rounded text-xs font-medium text-slate-800 cursor-pointer shrink-0">
                        <input
                          type="checkbox"
                          checked={draft.pebStructure ?? true}
                          onChange={(e) =>
                            setDraft({ ...draft, pebStructure: e.target.checked })
                          }
                          className="accent-blue-600"
                        />
                        <span>PEB Steel Portal + Z-Purlins (Main + Sheds)</span>
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-2.5 rounded border border-slate-200">
                      <div className="flex items-center gap-2">
                        <label htmlFor="ind-cluster" className="text-xs font-semibold text-slate-700">
                          Campus Building Count (0–20):
                        </label>
                        <NumericInput
                          id="ind-cluster"
                          data-testid="studio-campus-count"
                          integer
                          min={0}
                          max={20}
                          value={campusCount}
                          onChange={updateCampusCount}
                          className="w-16 px-2 py-1 border border-slate-300 rounded font-mono text-xs text-right tabular-nums"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {[10, 12, 15, 20].map((presetN) => (
                          <button
                            key={presetN}
                            type="button"
                            onClick={() => updateCampusCount(presetN)}
                            className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors ${
                              campusCount === presetN
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {presetN} Buildings
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              industrialClusterCount: campusCount,
                              industrialCampusBuildings: createDefaultIndustrialCampus(
                                campusCount,
                                draft.plotWidthM,
                                draft.plotLengthM,
                                draft.floorHeightM
                              ),
                            })
                          }
                          className="px-2.5 py-1 rounded text-xs font-medium border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100"
                        >
                          Reset Auto-Grid Layout
                        </button>
                      </div>
                    </div>

                    {campusBuildings.length > 0 && (
                      <div className="max-h-72 overflow-y-auto border border-slate-200 rounded bg-white divide-y divide-slate-100">
                        {campusBuildings.map((b, idx) => {
                          const bounds = campusBuildingBounds(b);
                          const totalH = Number((b.floorsCount * b.floorHeightM).toFixed(1));
                          return (
                            <div
                              key={b.id}
                              data-testid={`studio-campus-row-${idx}`}
                              className="p-2.5 grid grid-cols-12 gap-1.5 items-end text-[11px] hover:bg-slate-50"
                            >
                              <div className="col-span-12 sm:col-span-3">
                                <label className="block text-[10px] text-slate-500 mb-0.5">
                                  #{idx + 1} Building Name
                                </label>
                                <input
                                  type="text"
                                  value={b.name}
                                  onChange={(e) => updateBuildingRow(idx, { name: e.target.value })}
                                  className="w-full px-2 py-1 border border-slate-200 rounded bg-white text-slate-900"
                                />
                              </div>
                              <div className="col-span-6 sm:col-span-2">
                                <label className="block text-[10px] text-slate-500 mb-0.5">Type</label>
                                <select
                                  value={b.kind}
                                  onChange={(e) =>
                                    updateBuildingRow(idx, {
                                      kind: e.target.value as IndustrialCampusBuildingKind,
                                    })
                                  }
                                  className="w-full px-1.5 py-1 border border-slate-200 rounded bg-white text-slate-800"
                                >
                                  <option value="peb_factory">PEB Factory</option>
                                  <option value="peb_warehouse">PEB Warehouse</option>
                                  <option value="canteen">Canteen &amp; Mess</option>
                                  <option value="hostel_boys">Boys College Hostel</option>
                                  <option value="hostel_girls">Girls College Hostel</option>
                                  <option value="admin_rd">Admin &amp; QC Block</option>
                                </select>
                              </div>
                              <div className="col-span-3 sm:col-span-1">
                                <label className="block text-[10px] text-slate-500 mb-0.5">From X</label>
                                <NumericInput
                                  step={1}
                                  min={-250}
                                  max={250}
                                  value={b.fromX}
                                  onChange={(val) => updateBuildingRow(idx, { fromX: val })}
                                  className="w-full px-1.5 py-1 border border-slate-200 rounded bg-white font-mono"
                                />
                              </div>
                              <div className="col-span-3 sm:col-span-1">
                                <label className="block text-[10px] text-slate-500 mb-0.5">To X</label>
                                <NumericInput
                                  step={1}
                                  min={-250}
                                  max={250}
                                  value={b.toX}
                                  onChange={(val) => updateBuildingRow(idx, { toX: val })}
                                  className="w-full px-1.5 py-1 border border-slate-200 rounded bg-white font-mono"
                                />
                              </div>
                              <div className="col-span-3 sm:col-span-1">
                                <label className="block text-[10px] text-slate-500 mb-0.5">From Z</label>
                                <NumericInput
                                  step={1}
                                  min={-250}
                                  max={250}
                                  value={b.fromZ}
                                  onChange={(val) => updateBuildingRow(idx, { fromZ: val })}
                                  className="w-full px-1.5 py-1 border border-slate-200 rounded bg-white font-mono"
                                />
                              </div>
                              <div className="col-span-3 sm:col-span-1">
                                <label className="block text-[10px] text-slate-500 mb-0.5">To Z</label>
                                <NumericInput
                                  step={1}
                                  min={-250}
                                  max={250}
                                  value={b.toZ}
                                  onChange={(val) => updateBuildingRow(idx, { toZ: val })}
                                  className="w-full px-1.5 py-1 border border-slate-200 rounded bg-white font-mono"
                                />
                              </div>
                              <div className="col-span-3 sm:col-span-1">
                                <label className="block text-[10px] text-slate-500 mb-0.5">Floors</label>
                                <NumericInput
                                  integer
                                  min={1}
                                  max={6}
                                  value={b.floorsCount}
                                  onChange={(val) => updateBuildingRow(idx, { floorsCount: val })}
                                  className="w-full px-1.5 py-1 border border-slate-200 rounded bg-white font-mono"
                                />
                              </div>
                              <div className="col-span-3 sm:col-span-1">
                                <label className="block text-[10px] text-slate-500 mb-0.5">Flr Ht(m)</label>
                                <NumericInput
                                  step={0.2}
                                  min={2.6}
                                  max={14}
                                  value={b.floorHeightM}
                                  onChange={(val) => updateBuildingRow(idx, { floorHeightM: val })}
                                  className="w-full px-1.5 py-1 border border-slate-200 rounded bg-white font-mono"
                                />
                              </div>
                              <div className="col-span-6 sm:col-span-1 flex flex-col justify-end items-end gap-0.5">
                                <label className="flex items-center gap-1 cursor-pointer text-[10px] text-slate-700">
                                  <input
                                    type="checkbox"
                                    checked={b.pebEnabled}
                                    onChange={(e) =>
                                      updateBuildingRow(idx, { pebEnabled: e.target.checked })
                                    }
                                    className="accent-blue-600"
                                  />
                                  <span>PEB</span>
                                </label>
                                <span className="text-[9px] font-mono text-slate-500 whitespace-nowrap">
                                  {bounds.width.toFixed(0)}×{bounds.depth.toFixed(0)}×{totalH}m
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="text-[11px] text-slate-500">
            All 3D geometry, 2D plans, quantities, BBS & BOQ automatically recalculate from these selections.
          </div>
          {tab !== 'models' && tab !== 'sketcher' && tab !== 'custom_builder' && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 text-xs font-medium border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 rounded"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onRegenerate(
                    draft,
                    `Studio Config (${draft.buildingType}, ${draft.floorsCount}F, Paint ${draft.exteriorPaintColor})`
                  );
                  onClose();
                }}
                className="px-4 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded"
              >
                Generate Updated 3D BIM Model
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
