import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Play,
  Pause,
  Repeat,
  RotateCcw,
  Download,
  Send,
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  Wrench,
  Eye,
  Search,
} from 'lucide-react';
import {
  SIMULATION_STAGES,
  supportsPackageTiers,
  type BbsRow,
  type BimProject,
  type BoqItem,
  type ClashIssue,
  type ConstructionPlan,
  type DesignPackageTier,
  type QuantityItem,
  type UnitSystem,
} from '../bim/types';
import {
  buildActiveSiteCrew,
  getActiveMilestoneIndex,
  getSimultaneousBuildingStates,
  getSlabSubPhaseStatus,
  getSteppedMilestoneProgress,
  SIMULATION_MILESTONES,
  type SimSpeed,
} from '../bim/siteSimulation';
import {
  extractConcealedAndMepRows,
  filterConcealedMepRows,
  getUniqueMaterialGroups,
  type ConcealedItemKind,
} from '../bim/concealedInspector';
import { floorLabel, formatInr } from '../bim/units';
import { EliteEngineeringDrawer } from './EliteEngineeringDrawer';
import type {
  DesignComparisonResult,
  DesignVariantId,
  SnagPin,
  SnagStatus,
} from '../bim/eliteEngineering';
import {
  buildWorkWiseDprSchedule,
  formatDprCsv,
  getDprForSimProgress,
  WORK_CATEGORIES,
  type WorkCategoryId,
} from '../bim/workDprEngine';
import { computeSandAndMaterialEstimate } from '../bim/constructionPlan';
import { GanttTimelineView } from './GanttTimelineView';

export type BottomTab =
  | 'quantities'
  | 'bbs'
  | 'boq'
  | 'sequence'
  | 'upgrades'
  | 'clashes'
  | 'concealed_mep'
  | 'simulation'
  | 'elite'
  | 'ai_docs';

export interface AiProposal {
  action: 'regenerate_project' | 'modify_elements' | 'answer_only';
  summary: string;
  updatedSpec?: Record<string, unknown>;
  elementsToAdd?: Array<{
    name: string;
    discipline: string;
    category: string;
    floorLevel: number;
    x: number;
    z: number;
    width: number;
    height: number;
    depth: number;
    material: string;
    color: string;
  }>;
  engineeringNotes?: string[];
}

interface BottomEngineeringPanelProps {
  activeTab: BottomTab;
  onChangeTab: (tab: BottomTab) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  project: BimProject;
  unitSystem: UnitSystem;
  quantities: QuantityItem[];
  bbs: BbsRow[];
  boq: BoqItem[];
  constructionPlan: ConstructionPlan;
  clashes: ClashIssue[];
  onRunClashCheck: () => void;
  onSimulateSampleClash: () => void;
  onFocusClash: (pt: [number, number, number]) => void;
  onAutoResolveClash: (clash: ClashIssue) => void;
  onAutoResolveAllClashes?: () => void;
  simProgress: number;
  onChangeSimProgress: (val: number) => void;
  simPlaying: boolean;
  onToggleSimPlay: () => void;
  simSpeed: SimSpeed;
  onChangeSimSpeed: (speed: SimSpeed) => void;
  simLoop: boolean;
  onToggleSimLoop: () => void;
  onExportJson: () => void;
  onExportIfc: () => void;
  onExportDxf: () => void;
  onExportExcel: () => void;
  onExportPdf: () => void;
  onExportGlb: () => void;
  onExportDae?: () => void;
  onExportObj?: () => void;
  onExportStl?: () => void;
  onOpenComplianceReport?: () => void;
  onExportCompliancePdf?: () => void;
  onApplyAiProposal: (proposal: AiProposal) => void;
  onUpdatePackageTiers?: (patch: {
    interiorTier?: DesignPackageTier;
    exteriorTier?: DesignPackageTier;
  }) => void;
  mepStructureView: boolean;
  onToggleMepStructureView: (val?: boolean) => void;
  onFocusConcealedElement: (bimId: string, pos: [number, number, number]) => void;
  highlightedElementIds?: string[];
  onHighlightElements?: (ids: string[]) => void;
  snagPins?: SnagPin[];
  snagPinMode?: boolean;
  onToggleSnagPinMode?: () => void;
  onAddSnagPin?: (pin: Omit<SnagPin, 'id' | 'number' | 'createdAt'>) => void;
  onUpdateSnagStatus?: (id: string, status: SnagStatus) => void;
  onUpdateSnagPhoto?: (id: string, photoDataUrl: string) => void;
  onDeleteSnagPin?: (id: string) => void;
  compareVariantId?: DesignVariantId;
  onChangeCompareVariant?: (id: DesignVariantId) => void;
  designComparison?: DesignComparisonResult;
  onOpenCompareModal?: () => void;
  onOpenClientPresentation?: () => void;
  onApplySpec?: (spec: BimProject['spec'], note: string) => void;
}

export const BottomEngineeringPanel: React.FC<BottomEngineeringPanelProps> = ({
  activeTab,
  onChangeTab,
  collapsed,
  onToggleCollapse,
  project,
  unitSystem,
  quantities,
  bbs,
  boq,
  constructionPlan,
  clashes,
  onRunClashCheck,
  onSimulateSampleClash,
  onFocusClash,
  onAutoResolveClash,
  onAutoResolveAllClashes,
  simProgress,
  onChangeSimProgress,
  simPlaying,
  onToggleSimPlay,
  simSpeed,
  onChangeSimSpeed,
  simLoop,
  onToggleSimLoop,
  onExportJson,
  onExportIfc,
  onExportDxf,
  onExportExcel,
  onExportPdf,
  onExportGlb,
  onExportDae,
  onExportObj,
  onExportStl,
  onOpenComplianceReport,
  onExportCompliancePdf,
  onApplyAiProposal,
  onUpdatePackageTiers,
  mepStructureView,
  onToggleMepStructureView,
  onFocusConcealedElement,
  highlightedElementIds = [],
  onHighlightElements,
  snagPins = [],
  snagPinMode = false,
  onToggleSnagPinMode,
  onAddSnagPin,
  onUpdateSnagStatus,
  onUpdateSnagPhoto,
  onDeleteSnagPin,
  compareVariantId = 'premium_finish',
  onChangeCompareVariant,
  designComparison,
  onOpenCompareModal,
  onOpenClientPresentation,
  onApplySpec,
}) => {
  const [aiPrompt, setAiPrompt] = useState(
    'Create a modern Tamil Nadu-style G+1 house on a 40 x 60 feet plot with three bedrooms, two bathrooms, living room, dining room, kitchen, staircase, balcony, parking and terrace. Include complete interiors, structural components, plumbing, electrical wiring and exterior design.'
  );
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [pendingProposal, setPendingProposal] = useState<AiProposal | null>(null);
  const [qtyFilter, setQtyFilter] = useState<string>('All');
  const [seqSubTab, setSeqSubTab] = useState<'stages' | 'labour' | 'materials'>('stages');
  const [concealedKindFilter, setConcealedKindFilter] = useState<'all' | ConcealedItemKind>('all');
  const [concealedFloorFilter, setConcealedFloorFilter] = useState<number | 'all'>('all');
  const [concealedMatFilter, setConcealedMatFilter] = useState<string>('all');
  const [concealedOnlyFilter, setConcealedOnlyFilter] = useState<boolean>(false);
  const [concealedSearch, setConcealedSearch] = useState<string>('');
  const [dprCategoryFilter, setDprCategoryFilter] = useState<'all' | WorkCategoryId>('all');
  const [dprManualDay, setDprManualDay] = useState<number | null>(null);
  const [simViewMode, setSimViewMode] = useState<'both' | 'gantt' | 'dpr'>('both');

  const dprSchedule = useMemo(
    () => buildWorkWiseDprSchedule(quantities, bbs, boq, constructionPlan),
    [quantities, bbs, boq, constructionPlan]
  );
  const activeDpr = useMemo(() => {
    if (dprManualDay !== null) {
      const clamped = Math.max(1, Math.min(dprSchedule.totalDays, dprManualDay));
      return dprSchedule.days[clamped - 1] ?? dprSchedule.days[0];
    }
    return getDprForSimProgress(dprSchedule, simProgress);
  }, [dprSchedule, simProgress, dprManualDay]);

  const handleExportDprCsv = () => {
    const csv = formatDprCsv(dprSchedule);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.spec.projectName.replace(/[^a-z0-9]+/gi, '_')}_WorkWise_DPR.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const concealedRows = useMemo(() => extractConcealedAndMepRows(project), [project]);
  const concealedMatGroups = useMemo(
    () => getUniqueMaterialGroups(concealedRows),
    [concealedRows]
  );
  const concealedFloors = useMemo(
    () =>
      Array.from(new Set(concealedRows.map((r) => r.floorLevel))).sort((a, b) => a - b),
    [concealedRows]
  );
  const filteredConcealedRows = useMemo(
    () =>
      filterConcealedMepRows(concealedRows, {
        kind: concealedKindFilter,
        floorLevel: concealedFloorFilter,
        materialGroup: concealedMatFilter,
        concealedOnly: concealedOnlyFilter,
        search: concealedSearch,
      }),
    [
      concealedRows,
      concealedKindFilter,
      concealedFloorFilter,
      concealedMatFilter,
      concealedOnlyFilter,
      concealedSearch,
    ]
  );
  const concealedStructCount = useMemo(
    () => concealedRows.filter((r) => r.kind === 'structural_concealed').length,
    [concealedRows]
  );
  const concealedConduitCount = useMemo(
    () => concealedRows.filter((r) => r.kind === 'mep_conduit').length,
    [concealedRows]
  );
  const concealedPipeCount = useMemo(
    () => concealedRows.filter((r) => r.kind === 'pipe_run').length,
    [concealedRows]
  );
  const concealedJunctionCount = useMemo(
    () => concealedRows.filter((r) => r.kind === 'pipe_junction').length,
    [concealedRows]
  );

  const totalCost = boq.reduce((s, b) => s + b.amountInr, 0);
  const totalMatCost = boq.reduce((s, b) => s + b.materialAmountInr, 0);
  const totalLabCost = boq.reduce((s, b) => s + b.labourAmountInr, 0);
  const totalSteelKg = bbs.reduce((s, r) => s + r.totalWeightKg, 0);
  const builtUpSqm = project.elements
    .filter((e) => e.category === 'slab' && e.floorLevel !== 99)
    .reduce((s, e) => s + e.dimensions[0] * e.dimensions[2], 0);
  const builtUpSqft = builtUpSqm * 10.7639;
  const costPerSqft = builtUpSqft > 0 ? totalCost / builtUpSqft : 0;
  const sandMaterialEst = useMemo(
    () => computeSandAndMaterialEstimate(project, quantities, bbs),
    [project, quantities, bbs]
  );

  const sandSummaryBanner = (
    <div
      data-testid="sand-cent-summary-card"
      className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 p-2.5 bg-amber-50/60 border border-amber-200 rounded text-[11px]"
    >
      <div className="bg-white/90 border border-amber-200/80 rounded px-2 py-1.5">
        <div className="text-[10px] font-semibold text-amber-800 uppercase">Total Sand Required</div>
        <div className="font-mono font-bold text-slate-900 text-xs tabular-nums">
          {sandMaterialEst.totalSandCuft.toLocaleString('en-IN')} cu.ft
        </div>
        <div className="text-[10px] text-slate-500 tabular-nums">
          {sandMaterialEst.totalSandUnits} Units · {sandMaterialEst.totalSandM3} m³
        </div>
      </div>
      <div className="bg-white/90 border border-amber-200/80 rounded px-2 py-1.5">
        <div className="text-[10px] font-semibold text-slate-600 uppercase">M-Sand (RCC + Brick)</div>
        <div className="font-mono font-bold text-slate-900 text-xs tabular-nums">
          {sandMaterialEst.mSandCuft.toLocaleString('en-IN')} cu.ft
        </div>
        <div className="text-[10px] text-slate-500 tabular-nums">
          {sandMaterialEst.mSandM3} m³ · Concrete &amp; Masonry
        </div>
      </div>
      <div className="bg-white/90 border border-amber-200/80 rounded px-2 py-1.5">
        <div className="text-[10px] font-semibold text-slate-600 uppercase">P-Sand (Plastering)</div>
        <div className="font-mono font-bold text-slate-900 text-xs tabular-nums">
          {sandMaterialEst.pSandCuft.toLocaleString('en-IN')} cu.ft
        </div>
        <div className="text-[10px] text-slate-500 tabular-nums">
          {sandMaterialEst.pSandM3} m³ · Wall &amp; Ceiling
        </div>
      </div>
      <div className="bg-white/90 border border-slate-200 rounded px-2 py-1.5">
        <div className="text-[10px] font-semibold text-slate-600 uppercase">Cement &amp; Steel</div>
        <div className="font-mono font-bold text-slate-900 text-xs tabular-nums">
          {sandMaterialEst.cementBags.toLocaleString('en-IN')} Bags
        </div>
        <div className="text-[10px] text-slate-500 tabular-nums">
          {sandMaterialEst.steelMt} MT TMT Steel
        </div>
      </div>
      <div className="bg-white/90 border border-slate-200 rounded px-2 py-1.5">
        <div className="text-[10px] font-semibold text-slate-600 uppercase">20mm Jelly / Agg</div>
        <div className="font-mono font-bold text-slate-900 text-xs tabular-nums">
          {sandMaterialEst.coarseAggCuft.toLocaleString('en-IN')} cu.ft
        </div>
        <div className="text-[10px] text-slate-500 tabular-nums">
          {sandMaterialEst.coarseAggM3} m³ Crushed Metal
        </div>
      </div>
      <div className="bg-white/90 border border-teal-200 rounded px-2 py-1.5">
        <div className="text-[10px] font-semibold text-teal-800 uppercase">Plot Area (Cents)</div>
        <div className="font-mono font-bold text-teal-900 text-xs tabular-nums">
          {sandMaterialEst.plotAreaCents} Cents
        </div>
        <div className="text-[10px] text-slate-500 tabular-nums">
          {sandMaterialEst.plotAreaSqft.toLocaleString('en-IN')} sq.ft · {project.spec.soilCondition ?? 'Standard Soil'}
        </div>
      </div>
    </div>
  );

  const activeStage =
    SIMULATION_STAGES.find(
      (s) => simProgress >= s.progressStart && simProgress <= s.progressEnd
    ) ?? SIMULATION_STAGES[SIMULATION_STAGES.length - 1];
  const activeStagePlan = constructionPlan.stages.find((st) => st.stage === activeStage.stage);
  const slabSubPhase = getSlabSubPhaseStatus(simProgress);
  const activeMilestoneIdx = getActiveMilestoneIndex(simProgress);
  const buildingWaves = useMemo(
    () => getSimultaneousBuildingStates(project, simProgress),
    [project, simProgress]
  );
  const parallelCrewTotal = useMemo(
    () => buildActiveSiteCrew(project, constructionPlan, activeStage.stage, simProgress).length,
    [project, constructionPlan, activeStage.stage, simProgress]
  );

  const handleAskAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim()) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai/bim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: aiPrompt.trim(),
          currentSummary: {
            projectName: project.spec.projectName,
            buildingType: project.spec.buildingType,
            plotWidthM: project.spec.plotWidthM,
            plotLengthM: project.spec.plotLengthM,
            floorsCount: project.spec.floorsCount,
            elementCount: project.elements.length,
            rooms: project.rooms.map((r) => r.name),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error || 'AI service returned an error.');
      } else if (data.proposal) {
        setPendingProposal(data.proposal);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Network error calling AI assistant');
    } finally {
      setAiLoading(false);
    }
  };

  const filteredQuantities =
    qtyFilter === 'All'
      ? quantities
      : quantities.filter((q) => q.discipline === qtyFilter);

  return (
    <section
      aria-label="Engineering Data, Simulation and AI Drawer"
      className={`bg-white border-t border-slate-200 flex flex-col shrink-0 transition-all ${
        collapsed ? 'h-9 md:h-10' : 'h-[48vh] max-h-[380px] sm:h-64 lg:h-80 lg:max-h-[48vh]'
      }`}
    >
      {/* Tab Header */}
      <div className="h-9 md:h-10 pl-2 md:pl-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-1 shrink-0">
        <div className="flex items-center gap-1 overflow-x-auto flex-1 min-w-0 py-1 pr-1">
          {(
            [
              ['quantities', `Quantities (${quantities.length})`],
              ['bbs', `BBS Steel (${(totalSteelKg / 1000).toFixed(2)} MT)`],
              ['boq', `BOQ (${formatInr(totalCost)})`],
              ['sequence', `Sequence & Crew (${constructionPlan.totalDurationDays}d)`],
              ['upgrades', `Upgrades (${constructionPlan.upgrades.length})`],
              ['clashes', `Clashes (${clashes.length})`],
              ['concealed_mep', `Concealed & MEP (${concealedRows.length})`],
              ['simulation', `4D Sim (${Math.round(simProgress)}%)`],
              ['elite', 'Elite Pro'],
              ['ai_docs', 'AI & Exports'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                onChangeTab(id);
                if (collapsed) onToggleCollapse();
              }}
              className={`px-2 py-1 text-[11px] font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
                activeTab === id && !collapsed
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand bottom engineering panel' : 'Collapse bottom engineering panel'}
          className="px-2 h-full text-slate-600 hover:text-slate-900 bg-slate-50 border-l border-slate-200 hover:bg-slate-200/70 shrink-0 flex items-center justify-center"
        >
          {collapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {/* Tab Body */}
      {!collapsed && (
        <div className="flex-1 min-h-0 overflow-auto p-3">
          {activeTab === 'quantities' && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="font-semibold text-slate-800">Model-Derived Takeoff</span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-500">Units: {unitSystem.toUpperCase()}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <label htmlFor="qty-disc-filter" className="text-xs text-slate-600">
                    Discipline:
                  </label>
                  <select
                    id="qty-disc-filter"
                    value={qtyFilter}
                    onChange={(e) => setQtyFilter(e.target.value)}
                    className="text-xs border border-slate-200 rounded px-2 py-1 bg-white"
                  >
                    <option value="All">All Disciplines</option>
                    <option value="Foundation">Foundation</option>
                    <option value="Structural">Structural</option>
                    <option value="Reinforcement">Reinforcement</option>
                    <option value="Architectural">Architectural</option>
                    <option value="Interior">Interior</option>
                    <option value="Plumbing">Plumbing</option>
                    <option value="Electrical">Electrical</option>
                    <option value="HVAC">HVAC</option>
                  </select>
                </div>
              </div>
              {sandSummaryBanner}
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 text-left">
                    <th className="py-1.5 px-2.5">Discipline</th>
                    <th className="py-1.5 px-2.5">Description</th>
                    <th className="py-1.5 px-2.5">Floor</th>
                    <th className="py-1.5 px-2.5">Geometry Formula</th>
                    <th className="py-1.5 px-2.5 text-right">Quantity</th>
                    <th className="py-1.5 px-2.5">Unit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {filteredQuantities.map((q) => (
                    <tr key={q.id} className="hover:bg-slate-50">
                      <td className="py-1.5 px-2.5 text-slate-600">{q.discipline}</td>
                      <td className="py-1.5 px-2.5 font-medium text-slate-900">{q.description}</td>
                      <td className="py-1.5 px-2.5 text-slate-600">{q.floor}</td>
                      <td className="py-1.5 px-2.5 font-mono text-[11px] text-slate-500">
                        {q.formula}
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-mono font-semibold text-blue-700">
                        {q.quantity.toLocaleString()}
                      </td>
                      <td className="py-1.5 px-2.5 font-mono text-slate-600">{q.unit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'bbs' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800">
                  Bar Bending Schedule (IS 2502 / {project.spec.steelGrade})
                </span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  Total Steel: {totalSteelKg.toFixed(1)} kg ({(totalSteelKg / 1000).toFixed(2)} MT)
                </span>
              </div>
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 text-left">
                    <th className="py-1.5 px-2.5">Mark</th>
                    <th className="py-1.5 px-2.5">Structural Member</th>
                    <th className="py-1.5 px-2.5">Shape / Hook</th>
                    <th className="py-1.5 px-2.5 text-right">Dia (mm)</th>
                    <th className="py-1.5 px-2.5 text-right">Nos</th>
                    <th className="py-1.5 px-2.5 text-right">Cut Len (m)</th>
                    <th className="py-1.5 px-2.5 text-right">Total Len (m)</th>
                    <th className="py-1.5 px-2.5 text-right">Wt/m (d²/162)</th>
                    <th className="py-1.5 px-2.5 text-right">Total Wt (kg)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {bbs.map((r) => (
                    <tr key={r.barMark} className="hover:bg-slate-50">
                      <td className="py-1.5 px-2.5 font-mono font-semibold text-red-700">{r.barMark}</td>
                      <td className="py-1.5 px-2.5 font-medium text-slate-900">{r.memberGroup}</td>
                      <td className="py-1.5 px-2.5 text-slate-600">{r.shape}</td>
                      <td className="py-1.5 px-2.5 text-right font-mono">{r.barDiaMm}</td>
                      <td className="py-1.5 px-2.5 text-right font-mono">{r.numBars}</td>
                      <td className="py-1.5 px-2.5 text-right font-mono">{r.cutLengthM}</td>
                      <td className="py-1.5 px-2.5 text-right font-mono">{r.totalLengthM}</td>
                      <td className="py-1.5 px-2.5 text-right font-mono">{r.unitWeightKgPerM}</td>
                      <td className="py-1.5 px-2.5 text-right font-mono font-semibold text-slate-900">
                        {r.totalWeightKg}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'boq' && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-semibold text-slate-900">
                    Total: {formatInr(totalCost)}
                  </span>
                  <span className="text-slate-300">|</span>
                  <span className="text-blue-700 font-medium tabular-nums">
                    Material: {formatInr(totalMatCost)} ({totalCost > 0 ? Math.round((totalMatCost / totalCost) * 100) : 0}%)
                  </span>
                  <span className="text-slate-300">|</span>
                  <span className="text-amber-700 font-medium tabular-nums">
                    Labour: {formatInr(totalLabCost)} ({totalCost > 0 ? Math.round((totalLabCost / totalCost) * 100) : 0}%)
                  </span>
                  <span className="text-slate-300">|</span>
                  <span className="text-slate-600 font-mono tabular-nums">
                    {formatInr(costPerSqft)} / sq.ft ({builtUpSqft.toFixed(0)} sq.ft)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onExportExcel}
                  className="flex items-center gap-1.5 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-medium whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Excel (.xlsx)
                </button>
              </div>
              {sandSummaryBanner}
              {supportsPackageTiers(project.spec.buildingType) && onUpdatePackageTiers && (
                <div
                  data-testid="boq-package-tier-bar"
                  className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-800">Interior Package:</span>
                    <div className="inline-flex items-center rounded border border-slate-200 bg-white p-0.5">
                      {(['Normal', 'Premium', 'Ultra'] as const).map((tier) => {
                        const active = (project.spec.interiorTier ?? 'Normal') === tier;
                        return (
                          <button
                            key={tier}
                            type="button"
                            data-testid={`boq-interior-tier-${tier}`}
                            onClick={() => onUpdatePackageTiers({ interiorTier: tier })}
                            className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                              active
                                ? tier === 'Ultra'
                                  ? 'bg-amber-600 text-white'
                                  : tier === 'Premium'
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-900 text-white'
                                : 'text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {tier}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-800">Exterior Package:</span>
                    <div className="inline-flex items-center rounded border border-slate-200 bg-white p-0.5">
                      {(['Normal', 'Premium', 'Ultra'] as const).map((tier) => {
                        const active = (project.spec.exteriorTier ?? 'Normal') === tier;
                        return (
                          <button
                            key={tier}
                            type="button"
                            data-testid={`boq-exterior-tier-${tier}`}
                            onClick={() => onUpdatePackageTiers({ exteriorTier: tier })}
                            className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                              active
                                ? tier === 'Ultra'
                                  ? 'bg-amber-600 text-white'
                                  : tier === 'Premium'
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-900 text-white'
                                : 'text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {tier}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    Elite SS/Glass/Teak &amp; PVD Gold LED handrails update live in 3D &amp; quote
                  </span>
                </div>
              )}
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 text-left">
                    <th className="py-1.5 px-2">Item</th>
                    <th className="py-1.5 px-2">Description & Specification</th>
                    <th className="py-1.5 px-2 text-right">Qty</th>
                    <th className="py-1.5 px-2">Unit</th>
                    <th className="py-1.5 px-2 text-right">Mat Rate</th>
                    <th className="py-1.5 px-2 text-right">Lab Rate</th>
                    <th className="py-1.5 px-2 text-right">Material Cost</th>
                    <th className="py-1.5 px-2 text-right">Labour Cost</th>
                    <th className="py-1.5 px-2 text-right">Total (INR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {boq.map((b) => (
                    <tr key={b.itemNo} className="hover:bg-slate-50">
                      <td className="py-1.5 px-2 font-mono text-slate-600">{b.itemNo}</td>
                      <td className="py-1.5 px-2">
                        <div className="font-medium text-slate-900">{b.description}</div>
                        <div className="text-[11px] text-slate-500">{b.specification}</div>
                      </td>
                      <td className="py-1.5 px-2 text-right font-mono">{b.quantity}</td>
                      <td className="py-1.5 px-2 font-mono">{b.unit}</td>
                      <td className="py-1.5 px-2 text-right font-mono text-slate-600">
                        {b.materialRateInr.toLocaleString('en-IN')}
                      </td>
                      <td className="py-1.5 px-2 text-right font-mono text-slate-600">
                        {b.labourRateInr.toLocaleString('en-IN')}
                      </td>
                      <td className="py-1.5 px-2 text-right font-mono text-blue-700">
                        {b.materialAmountInr.toLocaleString('en-IN')}
                      </td>
                      <td className="py-1.5 px-2 text-right font-mono text-amber-700">
                        {b.labourAmountInr.toLocaleString('en-IN')}
                      </td>
                      <td className="py-1.5 px-2 text-right font-mono font-semibold text-slate-900">
                        {b.amountInr.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'sequence' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded">
                  <button
                    type="button"
                    onClick={() => setSeqSubTab('stages')}
                    className={`px-2.5 py-1 rounded font-medium ${
                      seqSubTab === 'stages' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    1. Construction Sequence (8 Stages)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSeqSubTab('labour')}
                    className={`px-2.5 py-1 rounded font-medium ${
                      seqSubTab === 'labour' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    2. Labours Needed ({constructionPlan.totalManDays} Man-Days)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSeqSubTab('materials')}
                    className={`px-2.5 py-1 rounded font-medium ${
                      seqSubTab === 'materials' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    3. Materials Procurement ({constructionPlan.materials.length})
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-slate-700 font-medium tabular-nums">
                    Duration: <strong>{constructionPlan.totalDurationDays} Days</strong> · Peak Crew:{' '}
                    <strong>{constructionPlan.peakWorkforce} Nos</strong> · Mat:{' '}
                    <strong className="text-blue-700">{formatInr(constructionPlan.totalMaterialCostInr)}</strong> · Lab:{' '}
                    <strong className="text-amber-700">{formatInr(constructionPlan.totalLabourCostInr)}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={onExportExcel}
                    className="flex items-center gap-1.5 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-medium whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Excel All Sheets
                  </button>
                </div>
              </div>

              {seqSubTab === 'stages' && (
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 text-left">
                      <th className="py-1.5 px-2">Seq</th>
                      <th className="py-1.5 px-2">Stage & Activity</th>
                      <th className="py-1.5 px-2">Predecessor</th>
                      <th className="py-1.5 px-2 text-right">Days</th>
                      <th className="py-1.5 px-2 text-right">Window</th>
                      <th className="py-1.5 px-2">Labours Required</th>
                      <th className="py-1.5 px-2 text-right">Material Cost</th>
                      <th className="py-1.5 px-2 text-right">Labour Cost</th>
                      <th className="py-1.5 px-2 text-right">Total Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {constructionPlan.stages.map((st) => (
                      <tr key={st.stage} className="hover:bg-slate-50">
                        <td className="py-1.5 px-2 font-mono font-semibold text-blue-700">S{st.stage}</td>
                        <td className="py-1.5 px-2">
                          <div className="font-semibold text-slate-900">{st.stageName}</div>
                          <div className="text-[11px] text-slate-500">{st.activity}</div>
                        </td>
                        <td className="py-1.5 px-2 text-slate-600">{st.predecessor}</td>
                        <td className="py-1.5 px-2 text-right font-mono font-semibold">{st.durationDays}d</td>
                        <td className="py-1.5 px-2 text-right font-mono text-slate-500">
                          D{st.startDay}–D{st.endDay}
                        </td>
                        <td className="py-1.5 px-2">
                          <span className="font-semibold text-slate-900">{st.crewHeadcount} Nos</span>{' '}
                          <span className="text-[11px] text-slate-500">({st.crewSummary})</span>
                        </td>
                        <td className="py-1.5 px-2 text-right font-mono text-blue-700">
                          {st.materialCostInr.toLocaleString('en-IN')}
                        </td>
                        <td className="py-1.5 px-2 text-right font-mono text-amber-700">
                          {st.labourCostInr.toLocaleString('en-IN')}
                        </td>
                        <td className="py-1.5 px-2 text-right font-mono font-semibold text-slate-900">
                          {st.totalCostInr.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {seqSubTab === 'labour' && (
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 text-left">
                      <th className="py-1.5 px-2">ID</th>
                      <th className="py-1.5 px-2">Trade / Labour Role</th>
                      <th className="py-1.5 px-2">Skill Tier</th>
                      <th className="py-1.5 px-2 text-right">Daily Crew</th>
                      <th className="py-1.5 px-2 text-right">Man-Days</th>
                      <th className="py-1.5 px-2 text-right">Daily Wage (INR)</th>
                      <th className="py-1.5 px-2">Active Stages</th>
                      <th className="py-1.5 px-2 text-right">Total Labour Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {constructionPlan.labourCrew.map((l) => (
                      <tr key={l.id} className="hover:bg-slate-50">
                        <td className="py-1.5 px-2 font-mono text-slate-500">{l.id}</td>
                        <td className="py-1.5 px-2 font-semibold text-slate-900">{l.role}</td>
                        <td className="py-1.5 px-2 text-slate-600">{l.skillLevel}</td>
                        <td className="py-1.5 px-2 text-right font-mono">{l.headcount} Nos</td>
                        <td className="py-1.5 px-2 text-right font-mono">{l.manDays}</td>
                        <td className="py-1.5 px-2 text-right font-mono">
                          {l.dailyWageInr.toLocaleString('en-IN')}
                        </td>
                        <td className="py-1.5 px-2 font-mono text-[11px] text-slate-500">
                          {l.stageNumbers.map((n) => `S${n}`).join(', ')}
                        </td>
                        <td className="py-1.5 px-2 text-right font-mono font-semibold text-amber-700">
                          {l.totalCostInr.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {seqSubTab === 'materials' && (
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 text-left">
                      <th className="py-1.5 px-2">ID</th>
                      <th className="py-1.5 px-2">Material Name</th>
                      <th className="py-1.5 px-2">Specification</th>
                      <th className="py-1.5 px-2 text-right">Derived Qty</th>
                      <th className="py-1.5 px-2">Unit</th>
                      <th className="py-1.5 px-2">Stages</th>
                      <th className="py-1.5 px-2 text-right">Est. Material Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {constructionPlan.materials.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50">
                        <td className="py-1.5 px-2 font-mono text-slate-500">{m.id}</td>
                        <td className="py-1.5 px-2 font-semibold text-slate-900">{m.material}</td>
                        <td className="py-1.5 px-2 text-slate-600">{m.specification}</td>
                        <td className="py-1.5 px-2 text-right font-mono font-semibold text-blue-700">
                          {m.quantity.toLocaleString('en-IN')}
                        </td>
                        <td className="py-1.5 px-2 font-mono">{m.unit}</td>
                        <td className="py-1.5 px-2 text-slate-600">{m.stageUsed}</td>
                        <td className="py-1.5 px-2 text-right font-mono font-semibold text-slate-900">
                          {m.estimatedCostInr.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {activeTab === 'upgrades' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-semibold text-slate-900">
                    Recommended Engineering & Value-Upgrade Roadmap
                  </span>
                  <span className="text-slate-500 ml-2">
                    Tailored to {project.spec.buildingType} ({project.spec.location})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onExportExcel}
                  className="flex items-center gap-1.5 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-medium"
                >
                  <Download className="w-3.5 h-3.5" />
                  Include in Excel
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {constructionPlan.upgrades.map((u) => (
                  <div
                    key={u.id}
                    className="p-2.5 rounded border border-slate-200 bg-slate-50/70 flex flex-col justify-between gap-1.5 text-xs"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-blue-700">
                          {u.category}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                            u.priority === 'High'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {u.priority} Priority
                        </span>
                      </div>
                      <div className="font-semibold text-slate-900 leading-snug">{u.title}</div>
                      <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                        {u.impactSummary}
                      </p>
                    </div>
                    <div className="pt-1.5 border-t border-slate-200 flex items-center justify-between text-[11px]">
                      <span className="font-medium text-emerald-700">{u.paybackOrBenefit}</span>
                      <span className="font-mono font-semibold text-slate-800">
                        {u.estimatedCostDeltaInr === 0
                          ? 'Process Upgrade'
                          : u.estimatedCostDeltaInr < 0
                            ? `Saves ${formatInr(Math.abs(u.estimatedCostDeltaInr))}`
                            : `+${formatInr(u.estimatedCostDeltaInr)}`}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'clashes' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="text-xs">
                  <span className="font-semibold text-slate-900">
                    3D MEP & Structural Coordination Check
                  </span>
                  <span className="text-slate-500 ml-2">
                    Detects AABB and route intersections across Structural, Plumbing, Electrical & HVAC
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onSimulateSampleClash}
                    className="px-2.5 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 rounded"
                  >
                    Test Sample Clash
                  </button>
                  {clashes.length > 0 && onAutoResolveAllClashes && (
                    <button
                      type="button"
                      data-testid="auto-resolve-all-clashes-btn"
                      onClick={onAutoResolveAllClashes}
                      className="px-2.5 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded"
                    >
                      Auto-Resolve All ({clashes.length})
                    </button>
                  )}
                  {onOpenComplianceReport && (
                    <button
                      type="button"
                      data-testid="clashes-open-ifc-compliance-btn"
                      onClick={onOpenComplianceReport}
                      className="px-2.5 py-1.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded"
                    >
                      IFC Compliance Audit
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onRunClashCheck}
                    className="px-3 py-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white rounded"
                  >
                    Run Clash Check
                  </button>
                </div>
              </div>

              {clashes.length === 0 ? (
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded flex items-center gap-2.5 text-xs text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    Zero hard clashes or clearance conflicts detected across all {project.elements.length} BIM objects.
                  </span>
                </div>
              ) : (
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 text-left">
                      <th className="py-1.5 px-2.5">ID</th>
                      <th className="py-1.5 px-2.5">Severity</th>
                      <th className="py-1.5 px-2.5">Element A</th>
                      <th className="py-1.5 px-2.5">Element B</th>
                      <th className="py-1.5 px-2.5 text-right">Overlap</th>
                      <th className="py-1.5 px-2.5">Engineering Hint</th>
                      <th className="py-1.5 px-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {clashes.map((c) => (
                      <tr key={c.clashId} className="hover:bg-red-50/40">
                        <td className="py-1.5 px-2.5 font-mono font-semibold text-red-700">{c.clashId}</td>
                        <td className="py-1.5 px-2.5">
                          <span className="inline-flex items-center gap-1 font-medium text-red-700">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            {c.severity}
                          </span>
                        </td>
                        <td className="py-1.5 px-2.5">
                          {c.elementAName} <span className="font-mono text-slate-400">({c.elementAId})</span>
                        </td>
                        <td className="py-1.5 px-2.5">
                          {c.elementBName} <span className="font-mono text-slate-400">({c.elementBId})</span>
                        </td>
                        <td className="py-1.5 px-2.5 text-right font-mono tabular-nums">{c.overlapCm} cm</td>
                        <td className="py-1.5 px-2.5 text-slate-600">{c.resolutionHint}</td>
                        <td className="py-1.5 px-2.5 text-right whitespace-nowrap space-x-1">
                          <button
                            type="button"
                            onClick={() => onFocusClash(c.intersectionPoint)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] bg-white border border-slate-200 rounded hover:bg-slate-100"
                          >
                            <Crosshair className="w-3 h-3" />
                            Focus
                          </button>
                          <button
                            type="button"
                            onClick={() => onAutoResolveClash(c)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] bg-blue-50 border border-blue-200 text-blue-700 rounded hover:bg-blue-100"
                          >
                            <Wrench className="w-3 h-3" />
                            Auto-Resolve
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {activeTab === 'concealed_mep' && (
            <div className="space-y-2.5" data-testid="concealed-mep-panel">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-900">
                    Concealed Structural, MEP Conduits &amp; Pipe Junctions
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[11px]">
                    Struct: {concealedStructCount}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-mono text-[11px]">
                    Conduits: {concealedConduitCount}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 font-mono text-[11px]">
                    Pipes: {concealedPipeCount}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 font-mono text-[11px]">
                    Junctions: {concealedJunctionCount}
                  </span>
                </div>
                <button
                  type="button"
                  data-testid="drawer-reveal-mep-btn"
                  onClick={() => onToggleMepStructureView()}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold border transition-colors ${
                    mepStructureView
                      ? 'bg-indigo-600 border-indigo-600 text-white'
                      : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  {mepStructureView ? '3D Concealed X-Ray: ON' : 'Reveal Concealed in 3D'}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs" data-testid="concealed-mep-filters">
                <select
                  aria-label="Filter concealed element type"
                  data-testid="concealed-kind-filter"
                  value={concealedKindFilter}
                  onChange={(e) => setConcealedKindFilter(e.target.value as 'all' | ConcealedItemKind)}
                  className="px-2 py-1 border border-slate-200 rounded bg-white text-slate-800"
                >
                  <option value="all">All Element Types ({concealedRows.length})</option>
                  <option value="structural_concealed">Concealed Structural ({concealedStructCount})</option>
                  <option value="mep_conduit">Electrical Conduits &amp; DB ({concealedConduitCount})</option>
                  <option value="pipe_run">Plumbing Pipe Runs ({concealedPipeCount})</option>
                  <option value="pipe_junction">Pipe &amp; Conduit Junctions ({concealedJunctionCount})</option>
                </select>

                <select
                  aria-label="Filter by material specification"
                  data-testid="concealed-material-filter"
                  value={concealedMatFilter}
                  onChange={(e) => setConcealedMatFilter(e.target.value)}
                  className="px-2 py-1 border border-slate-200 rounded bg-white text-slate-800 max-w-[230px]"
                >
                  <option value="all">All Material Specs ({concealedMatGroups.length})</option>
                  {concealedMatGroups.map((mg) => (
                    <option key={mg} value={mg}>
                      {mg}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter concealed elements by floor"
                  data-testid="concealed-floor-filter"
                  value={concealedFloorFilter === 'all' ? 'all' : String(concealedFloorFilter)}
                  onChange={(e) =>
                    setConcealedFloorFilter(
                      e.target.value === 'all' ? 'all' : Number(e.target.value)
                    )
                  }
                  className="px-2 py-1 border border-slate-200 rounded bg-white text-slate-800"
                >
                  <option value="all">All Floors</option>
                  {concealedFloors.map((fl) => (
                    <option key={fl} value={fl}>
                      {floorLabel(fl)}
                    </option>
                  ))}
                </select>

                <label className="flex items-center gap-1.5 text-slate-700 cursor-pointer px-2 py-1 border border-slate-200 rounded bg-slate-50">
                  <input
                    type="checkbox"
                    data-testid="concealed-only-checkbox"
                    checked={concealedOnlyFilter}
                    onChange={(e) => setConcealedOnlyFilter(e.target.checked)}
                    className="accent-indigo-600"
                  />
                  <span>Concealed In-Wall Only</span>
                </label>

                <div className="relative flex-1 min-w-[160px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    aria-label="Search concealed elements, junctions or specs"
                    data-testid="concealed-search-input"
                    value={concealedSearch}
                    onChange={(e) => setConcealedSearch(e.target.value)}
                    placeholder="Search pipe, tee, elbow, Fe500, FRLS..."
                    className="w-full pl-7 pr-2 py-1 border border-slate-200 rounded bg-white text-slate-800"
                  />
                </div>
              </div>

              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 text-left">
                    <th className="py-1.5 px-2">ID</th>
                    <th className="py-1.5 px-2">Type</th>
                    <th className="py-1.5 px-2">Component / Junction</th>
                    <th className="py-1.5 px-2">Floor</th>
                    <th className="py-1.5 px-2">Material Specification</th>
                    <th className="py-1.5 px-2">Size / Ø</th>
                    <th className="py-1.5 px-2 text-right">Elev (m)</th>
                    <th className="py-1.5 px-2 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {filteredConcealedRows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-4 text-center text-slate-500">
                        No concealed structural, MEP conduit, or pipe junction records match the active filters.
                      </td>
                    </tr>
                  ) : (
                    filteredConcealedRows.map((row) => (
                      <tr key={row.id} className="hover:bg-indigo-50/40">
                        <td className="py-1.5 px-2 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                          {row.id}
                        </td>
                        <td className="py-1.5 px-2 whitespace-nowrap">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                              row.kind === 'pipe_junction'
                                ? 'bg-indigo-100 text-indigo-800'
                                : row.kind === 'mep_conduit'
                                  ? 'bg-amber-100 text-amber-800'
                                  : row.kind === 'pipe_run'
                                    ? 'bg-sky-100 text-sky-800'
                                    : 'bg-slate-200 text-slate-800'
                            }`}
                          >
                            {row.kind === 'pipe_junction'
                              ? 'Junction'
                              : row.kind === 'mep_conduit'
                                ? 'Conduit'
                                : row.kind === 'pipe_run'
                                  ? 'Pipe'
                                  : 'Struct'}
                          </span>
                        </td>
                        <td className="py-1.5 px-2">
                          <div className="font-medium text-slate-900">{row.name}</div>
                          {row.concealedInWall && (
                            <span className="text-[10px] text-indigo-700 font-medium">
                              In-Wall Concealed
                            </span>
                          )}
                        </td>
                        <td className="py-1.5 px-2 text-slate-600 whitespace-nowrap">
                          {floorLabel(row.floorLevel)}
                        </td>
                        <td className="py-1.5 px-2">
                          <div className="font-medium text-slate-800">{row.materialGroup}</div>
                          <div className="text-[11px] text-slate-500">{row.specification}</div>
                        </td>
                        <td className="py-1.5 px-2 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                          {row.diameterOrSize}
                        </td>
                        <td className="py-1.5 px-2 text-right font-mono text-slate-600">
                          +{row.elevationM.toFixed(2)}m
                        </td>
                        <td className="py-1.5 px-2 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onFocusConcealedElement(row.bimId, row.position)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] bg-white border border-indigo-200 text-indigo-700 rounded hover:bg-indigo-50 font-medium"
                          >
                            <Crosshair className="w-3 h-3" />
                            Focus 3D
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'simulation' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onToggleSimPlay}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded"
                  >
                    {simPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {simPlaying ? 'Pause' : 'Play 4D Sequence'}
                  </button>
                  <button
                    type="button"
                    onClick={onToggleSimLoop}
                    aria-pressed={simLoop}
                    className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded border transition-colors ${
                      simLoop
                        ? 'bg-emerald-600 border-emerald-700 text-white hover:bg-emerald-700'
                        : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Repeat className="w-3.5 h-3.5" />
                    Loop: {simLoop ? 'ON' : 'OFF'}
                  </button>
                  <div className="flex items-center gap-0.5 bg-slate-100 border border-slate-200 p-0.5 rounded">
                    <button
                      type="button"
                      aria-label="Previous phase milestone"
                      onClick={() =>
                        onChangeSimProgress(
                          getSteppedMilestoneProgress(simProgress, 'prev', simLoop)
                        )
                      }
                      className="flex items-center gap-0.5 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200 rounded"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      Prev
                    </button>
                    <button
                      type="button"
                      aria-label="Next phase milestone"
                      onClick={() =>
                        onChangeSimProgress(
                          getSteppedMilestoneProgress(simProgress, 'next', simLoop)
                        )
                      }
                      className="flex items-center gap-0.5 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200 rounded"
                    >
                      Next
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center gap-0.5 bg-slate-100 border border-slate-200 p-0.5 rounded">
                    {([1, 2, 5] as SimSpeed[]).map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => onChangeSimSpeed(spd)}
                        className={`px-2 py-1 text-xs font-mono font-semibold rounded ${
                          simSpeed === spd
                            ? 'bg-amber-500 text-slate-950'
                            : 'text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => onChangeSimProgress(100)}
                    className="flex items-center gap-1 px-2.5 py-1.5 text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 rounded"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Show Completed (100%)
                  </button>
                </div>
                <div className="text-xs font-medium text-slate-800 flex flex-wrap items-center gap-2">
                  <span>
                    Stage {activeStage.stage}: {activeStage.name}
                  </span>
                  {slabSubPhase.subPhase && (
                    <span
                      data-testid="drawer-slab-subphase"
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                        slabSubPhase.subPhase === 'shuttering'
                          ? 'bg-amber-50 border-amber-300 text-amber-900'
                          : slabSubPhase.subPhase === 'pouring'
                            ? 'bg-orange-50 border-orange-300 text-orange-900'
                            : slabSubPhase.subPhase === 'curing'
                              ? 'bg-cyan-50 border-cyan-300 text-cyan-900'
                              : 'bg-teal-50 border-teal-300 text-teal-900'
                      }`}
                    >
                      {slabSubPhase.subPhaseLabel}
                    </span>
                  )}
                  {activeStagePlan && (
                    <span className="text-[11px] font-mono text-slate-600">
                      ({activeStagePlan.durationDays}d · {activeStagePlan.crewHeadcount} Crew · Click any 3D worker)
                    </span>
                  )}
                </div>
              </div>

              {/* Progress Slider with Visual Milestone Track Markers */}
              <div className="flex items-center gap-3">
                <div className="flex-1 space-y-1">
                  <input
                    type="range"
                    aria-label="Construction simulation progress"
                    min={1}
                    max={100}
                    step={0.5}
                    value={simProgress}
                    onChange={(e) => {
                      setDprManualDay(null);
                      onChangeSimProgress(Number(e.target.value));
                    }}
                    className="w-full accent-blue-600"
                  />
                  <div
                    className="relative h-3.5 mx-1"
                    aria-label="Simulation timeline milestone pins"
                  >
                    <div className="absolute top-1.5 inset-x-0 h-0.5 bg-slate-200 rounded" />
                    {SIMULATION_MILESTONES.map((ms, idx) => {
                      const leftPct = Math.max(0, Math.min(100, ((ms.progress - 1) / 99) * 100));
                      const isCurrent = idx === activeMilestoneIdx;
                      const dotColor =
                        ms.subPhase === 'shuttering'
                          ? 'bg-amber-500 border-amber-700'
                          : ms.subPhase === 'pouring'
                            ? 'bg-orange-500 border-orange-700'
                            : ms.subPhase === 'curing'
                              ? 'bg-cyan-500 border-cyan-700'
                              : ms.subPhase === 'stripping'
                                ? 'bg-teal-500 border-teal-700'
                                : simProgress >= ms.progress
                                  ? 'bg-blue-600 border-blue-800'
                                  : 'bg-white border-slate-400';
                      return (
                        <button
                          key={ms.id}
                          type="button"
                          title={`${ms.label} (${ms.progress}%)`}
                          aria-label={`Jump to ${ms.label}`}
                          onClick={() => onChangeSimProgress(ms.progress)}
                          style={{ left: `${leftPct}%` }}
                          className={`absolute top-0 -translate-x-1/2 flex flex-col items-center group cursor-pointer`}
                        >
                          <span
                            className={`block rounded-full border transition-transform ${dotColor} ${
                              isCurrent
                                ? 'w-3 h-3 ring-2 ring-blue-300 scale-110'
                                : 'w-2.5 h-2.5 mt-0.5 group-hover:scale-125'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
                <span className="font-mono text-xs font-semibold w-12 text-right tabular-nums">
                  {Math.round(simProgress)}%
                </span>
              </div>

              {buildingWaves.length > 1 && (
                <div
                  data-testid="multi-building-sim-waves"
                  className="bg-slate-50 border border-slate-200 rounded p-2 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-slate-800">
                      Simultaneous Non-Linear Multi-Building Execution ({buildingWaves.filter((b) => b.localProgress > 0 && b.localProgress < 100).length} Active Now / {buildingWaves.length} Total)
                    </span>
                    <span className="font-mono text-indigo-700 font-semibold">
                      Scaled Parallel Workforce: {parallelCrewTotal} Crew on Site
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {buildingWaves.slice(0, 14).map((bw) => (
                      <span
                        key={bw.id}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                          bw.localProgress >= 100
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : bw.localProgress > 0
                              ? 'bg-amber-50 border-amber-300 text-amber-900'
                              : 'bg-white border-slate-200 text-slate-500'
                        }`}
                      >
                        {bw.name.split('—')[0].split(' ').slice(0, 2).join(' ')}:{' '}
                        {bw.localProgress >= 100
                          ? 'Done'
                          : bw.localProgress > 0
                            ? `S${bw.activeStage} ${Math.round(bw.localProgress)}%`
                            : `Starts @${bw.startPct}%`}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Step-by-Step Phase Milestone Strip (highlighting Shuttering, Pouring & Curing) */}
              <div className="flex flex-wrap items-center gap-1" data-testid="milestone-step-strip">
                {SIMULATION_MILESTONES.map((ms, idx) => {
                  const isCurrent = idx === activeMilestoneIdx;
                  const passed = simProgress >= ms.progress;
                  const phaseTone =
                    ms.subPhase === 'shuttering'
                      ? isCurrent
                        ? 'bg-amber-500 text-slate-950 border-amber-600'
                        : 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                      : ms.subPhase === 'pouring'
                        ? isCurrent
                          ? 'bg-orange-600 text-white border-orange-700'
                          : 'bg-orange-50 border-orange-300 text-orange-900 hover:bg-orange-100'
                        : ms.subPhase === 'curing'
                          ? isCurrent
                            ? 'bg-cyan-600 text-white border-cyan-700'
                            : 'bg-cyan-50 border-cyan-300 text-cyan-900 hover:bg-cyan-100'
                          : ms.subPhase === 'stripping'
                            ? isCurrent
                              ? 'bg-teal-600 text-white border-teal-700'
                              : 'bg-teal-50 border-teal-300 text-teal-900 hover:bg-teal-100'
                            : isCurrent
                              ? 'bg-blue-600 text-white border-blue-700'
                              : passed
                                ? 'bg-blue-50 border-blue-200 text-blue-800 hover:bg-blue-100'
                                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100';
                  return (
                    <button
                      key={ms.id}
                      type="button"
                      title={ms.label}
                      onClick={() => onChangeSimProgress(ms.progress)}
                      className={`px-2 py-1 rounded border text-[10px] font-medium transition-colors whitespace-nowrap ${phaseTone}`}
                    >
                      <span className="font-mono font-semibold mr-1">{idx + 1}.</span>
                      {ms.shortLabel}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1.5">
                {SIMULATION_STAGES.map((st) => {
                  const active = simProgress >= st.progressStart;
                  const stPlan = constructionPlan.stages.find((p) => p.stage === st.stage);
                  return (
                    <button
                      key={st.stage}
                      type="button"
                      onClick={() => onChangeSimProgress(st.progressEnd)}
                      className={`p-2 text-left rounded border text-[11px] transition-colors ${
                        active
                          ? 'bg-blue-50 border-blue-300 text-blue-900'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                      }`}
                    >
                      <div className="flex items-center justify-between font-mono font-semibold">
                        <span>Stage {st.stage}</span>
                        {stPlan && <span>{stPlan.durationDays}d</span>}
                      </div>
                      <div className="truncate font-medium">{st.name}</div>
                      {stPlan && (
                        <div className="text-[10px] text-slate-500 truncate">
                          {stPlan.crewHeadcount} crew · {formatInr(stPlan.totalCostInr)}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* 4D Sub-View Switcher (Gantt + DPR / Gantt Only / DPR Only) */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <div className="inline-flex items-center bg-slate-100 border border-slate-200 p-0.5 rounded text-[11px]">
                  {(
                    [
                      ['both', 'Gantt + DPR'],
                      ['gantt', 'Gantt Timeline'],
                      ['dpr', 'Work-Wise DPR'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      data-testid={`sim-subview-${id}`}
                      onClick={() => setSimViewMode(id)}
                      className={`px-2.5 py-1 rounded font-semibold transition-colors whitespace-nowrap ${
                        simViewMode === id
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <span className="text-[10px] text-slate-500">
                  Drag the Gantt timeline header or click any bar to sync the 3D scene &amp; daily DPR
                </span>
              </div>

              {(simViewMode === 'both' || simViewMode === 'gantt') && (
                <GanttTimelineView
                  constructionPlan={constructionPlan}
                  dprSchedule={dprSchedule}
                  simProgress={simProgress}
                  simPlaying={simPlaying}
                  onToggleSimPlay={onToggleSimPlay}
                  onScrubProgress={(prog, day) => {
                    setDprManualDay(day);
                    onChangeSimProgress(prog);
                  }}
                />
              )}

              {/* Work-Wise 4D Categories & Day-by-Day DPR Panel */}
              <div
                data-testid="work-wise-dpr-panel"
                className={`bg-white border border-slate-200 rounded-lg p-2.5 space-y-2 shadow-sm ${
                  simViewMode === 'gantt' ? 'hidden' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      Work-Wise Daily Progress Report (DPR) — Every Trade Split by Day
                    </div>
                    <div className="text-[10px] text-slate-500">
                      Exact skilled &amp; helper labour counts, daily quantity completed, plastering &amp; tiling tracked separately
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const prev = Math.max(1, activeDpr.day - 1);
                        setDprManualDay(prev);
                        onChangeSimProgress(Math.max(1, Math.round((prev / dprSchedule.totalDays) * 100)));
                      }}
                      className="px-2 py-1 text-[11px] font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 rounded"
                    >
                      Prev Day
                    </button>
                    <span
                      data-testid="dpr-active-day-label"
                      className="px-2 py-1 text-[11px] font-mono font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 rounded"
                    >
                      Day {activeDpr.day} / {dprSchedule.totalDays}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = Math.min(dprSchedule.totalDays, activeDpr.day + 1);
                        setDprManualDay(next);
                        onChangeSimProgress(Math.min(100, Math.round((next / dprSchedule.totalDays) * 100)));
                      }}
                      className="px-2 py-1 text-[11px] font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 rounded"
                    >
                      Next Day
                    </button>
                    {dprManualDay !== null && (
                      <button
                        type="button"
                        onClick={() => setDprManualDay(null)}
                        className="px-2 py-1 text-[11px] font-medium bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded"
                      >
                        Sync Slider
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid="export-dpr-csv-btn"
                      onClick={handleExportDprCsv}
                      className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded"
                    >
                      <Download className="w-3 h-3" />
                      Export DPR CSV
                    </button>
                  </div>
                </div>

                {/* Live 10-Category Filter Chips */}
                <div className="flex flex-wrap gap-1" data-testid="dpr-category-chips">
                  <button
                    type="button"
                    onClick={() => setDprCategoryFilter('all')}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-colors ${
                      dprCategoryFilter === 'all'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    All 10 Categories
                  </button>
                  {WORK_CATEGORIES.map((cat) => {
                    const summary = dprSchedule.categories.find((c) => c.categoryId === cat.id);
                    const isActiveToday = activeDpr.workLines.some((wl) => wl.categoryId === cat.id);
                    const selected = dprCategoryFilter === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setDprCategoryFilter(cat.id);
                          if (summary) {
                            setDprManualDay(summary.startDay);
                            onChangeSimProgress(
                              Math.max(1, Math.min(100, Math.round((summary.startDay / dprSchedule.totalDays) * 100)))
                            );
                          }
                        }}
                        className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border transition-colors ${
                          selected
                            ? 'bg-slate-900 text-white border-slate-900'
                            : isActiveToday
                              ? 'bg-white text-slate-900 border-slate-400 shadow-sm'
                              : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'
                        }`}
                        title={
                          summary
                            ? `Days ${summary.startDay}-${summary.endDay} (${summary.durationDays}d) · ${summary.totalQty.toFixed(1)} ${summary.unit}`
                            : cat.label
                        }
                      >
                        <span
                          className="w-2 h-2 rounded-full inline-block shrink-0"
                          style={{ backgroundColor: cat.colorHex }}
                        />
                        <span>{cat.shortLabel}</span>
                        {summary && (
                          <span className="font-mono text-[9px] opacity-75">
                            D{summary.startDay}-{summary.endDay}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Day Summary KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-[11px]">
                  <div className="bg-slate-50 border border-slate-200 rounded px-2 py-1">
                    <div className="text-[9.5px] uppercase text-slate-500">Labour on Day {activeDpr.day}</div>
                    <div className="font-mono font-bold text-slate-900">{activeDpr.totalLabourOnSite} Crew</div>
                  </div>
                  <div className="bg-blue-50 border border-blue-200 rounded px-2 py-1">
                    <div className="text-[9.5px] uppercase text-blue-600">Skilled / Masons</div>
                    <div className="font-mono font-bold text-blue-900">{activeDpr.skilledTotal} Nos</div>
                  </div>
                  <div className="bg-amber-50 border border-amber-200 rounded px-2 py-1">
                    <div className="text-[9.5px] uppercase text-amber-700">Helpers / Unskilled</div>
                    <div className="font-mono font-bold text-amber-900">{activeDpr.helperTotal} Nos</div>
                  </div>
                  <div className="bg-emerald-50 border border-emerald-200 rounded px-2 py-1">
                    <div className="text-[9.5px] uppercase text-emerald-700">Day {activeDpr.day} Spend</div>
                    <div className="font-mono font-bold text-emerald-900">{formatInr(activeDpr.totalCostTodayInr)}</div>
                  </div>
                  <div className="bg-indigo-50 border border-indigo-200 rounded px-2 py-1 col-span-2 sm:col-span-1">
                    <div className="text-[9.5px] uppercase text-indigo-700">Cumulative Cost</div>
                    <div className="font-mono font-bold text-indigo-900">{formatInr(activeDpr.cumulativeCostInr)}</div>
                  </div>
                </div>

                {/* Exact Per-Category Daily Table */}
                <div className="overflow-x-auto border border-slate-200 rounded">
                  <table className="w-full text-[11px] border-collapse">
                    <thead className="bg-slate-100 text-slate-700">
                      <tr>
                        <th className="text-left px-2 py-1.5 font-semibold border-b border-slate-200">Work Category</th>
                        <th className="text-left px-2 py-1.5 font-semibold border-b border-slate-200">Trade</th>
                        <th className="text-right px-2 py-1.5 font-semibold border-b border-slate-200">Skilled</th>
                        <th className="text-right px-2 py-1.5 font-semibold border-b border-slate-200">Helpers</th>
                        <th className="text-right px-2 py-1.5 font-semibold border-b border-slate-200">Total</th>
                        <th className="text-right px-2 py-1.5 font-semibold border-b border-slate-200">Done Today</th>
                        <th className="text-right px-2 py-1.5 font-semibold border-b border-slate-200">Cum / Target</th>
                        <th className="text-left px-2 py-1.5 font-semibold border-b border-slate-200">Material Consumed</th>
                        <th className="text-right px-2 py-1.5 font-semibold border-b border-slate-200">Day Cost</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        const rows = activeDpr.workLines.filter(
                          (wl) => dprCategoryFilter === 'all' || wl.categoryId === dprCategoryFilter
                        );
                        if (rows.length === 0) {
                          return (
                            <tr>
                              <td colSpan={9} className="px-2 py-3 text-center text-slate-500 italic">
                                No work scheduled for this filter on Day {activeDpr.day}. Click any category chip above to jump straight to its active days.
                              </td>
                            </tr>
                          );
                        }
                        return rows.map((wl) => (
                          <tr key={wl.categoryId} className="border-b border-slate-100 hover:bg-slate-50">
                            <td className="px-2 py-1.5 font-medium text-slate-900 whitespace-nowrap">
                              <span
                                className="inline-block w-2 h-2 rounded-full mr-1.5"
                                style={{ backgroundColor: wl.colorHex }}
                              />
                              {wl.categoryLabel}
                            </td>
                            <td className="px-2 py-1.5 text-slate-600 whitespace-nowrap">{wl.tradeLabel}</td>
                            <td className="px-2 py-1.5 text-right font-mono text-blue-700">{wl.skilledCount}</td>
                            <td className="px-2 py-1.5 text-right font-mono text-amber-700">{wl.helperCount}</td>
                            <td className="px-2 py-1.5 text-right font-mono font-semibold text-slate-900">{wl.totalLabour}</td>
                            <td className="px-2 py-1.5 text-right font-mono font-semibold text-emerald-700 whitespace-nowrap">
                              {wl.qtyCompletedToday.toFixed(2)} {wl.unit}
                            </td>
                            <td className="px-2 py-1.5 text-right font-mono whitespace-nowrap text-slate-700">
                              {wl.cumulativeQty.toFixed(1)} / {wl.targetQty.toFixed(1)}{' '}
                              <span className="text-[10px] text-indigo-700 font-semibold">({wl.pctComplete}%)</span>
                            </td>
                            <td className="px-2 py-1.5 text-slate-600 max-w-[200px] truncate" title={wl.materialConsumedNote}>
                              {wl.materialConsumedNote}
                            </td>
                            <td className="px-2 py-1.5 text-right font-mono font-medium text-slate-900 whitespace-nowrap">
                              {formatInr(wl.costTodayInr)}
                            </td>
                          </tr>
                        ));
                      })()}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'ai_docs' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-full">
              {/* Gemini AI Architect */}
              <div className="lg:col-span-7 flex flex-col gap-2">
                <div className="text-xs font-semibold text-slate-900">
                  Gemini AI BIM Architect — Natural Language Model Generator
                </div>
                <form onSubmit={handleAskAi} className="flex gap-2">
                  <input
                    type="text"
                    aria-label="AI BIM instruction"
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="Describe a building to generate or elements to add..."
                    className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded bg-white text-slate-900"
                  />
                  <button
                    type="submit"
                    disabled={aiLoading}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded whitespace-nowrap shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {aiLoading ? 'Generating...' : 'Ask AI'}
                  </button>
                </form>

                {aiError && (
                  <div className="p-2.5 text-xs bg-red-50 border border-red-200 text-red-800 rounded">
                    {aiError}
                  </div>
                )}

                {pendingProposal && (
                  <div className="p-3 bg-blue-50/70 border border-blue-200 rounded space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-blue-950">
                        AI Proposed BIM Changes ({pendingProposal.action})
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onApplyAiProposal(pendingProposal);
                            setPendingProposal(null);
                          }}
                          className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded"
                        >
                          Approve & Apply to Model
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingProposal(null)}
                          className="px-2 py-1 bg-white border border-slate-300 text-slate-700 rounded"
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>
                    <p className="text-slate-800">{pendingProposal.summary}</p>
                    {pendingProposal.engineeringNotes && pendingProposal.engineeringNotes.length > 0 && (
                      <ul className="list-disc pl-4 text-[11px] text-slate-600">
                        {pendingProposal.engineeringNotes.map((n, i) => (
                          <li key={i}>{n}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              {/* Multi-Format Engineering Exports */}
              <div className="lg:col-span-5 flex flex-col justify-between bg-slate-50 border border-slate-200 rounded p-3 gap-2">
                <div>
                  <div className="text-xs font-semibold text-slate-900 mb-1">
                    Engineering Deliverables & CAD/BIM Exports
                  </div>
                  <p className="text-[11px] text-slate-500">
                    All exports are generated directly from the active synchronized BIM geometry.
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={onExportPdf}
                    className="py-1.5 px-2 text-xs font-medium bg-white border border-slate-200 hover:border-blue-400 rounded text-slate-800"
                  >
                    PDF Report
                  </button>
                  <button
                    type="button"
                    onClick={onExportExcel}
                    className="py-1.5 px-2 text-xs font-medium bg-white border border-slate-200 hover:border-blue-400 rounded text-slate-800"
                  >
                    Excel (.xlsx)
                  </button>
                  <button
                    type="button"
                    onClick={onExportDxf}
                    className="py-1.5 px-2 text-xs font-medium bg-white border border-slate-200 hover:border-blue-400 rounded text-slate-800"
                  >
                    2D CAD (.dxf)
                  </button>
                  <button
                    type="button"
                    onClick={onExportIfc}
                    className="py-1.5 px-2 text-xs font-medium bg-white border border-slate-200 hover:border-blue-400 rounded text-slate-800"
                  >
                    IFC4 (.ifc)
                  </button>
                  <button
                    type="button"
                    onClick={onExportGlb}
                    className="py-1.5 px-2 text-xs font-medium bg-white border border-slate-200 hover:border-blue-400 rounded text-slate-800"
                  >
                    3D Model (.glb)
                  </button>
                  {onExportDae && (
                    <button
                      type="button"
                      data-testid="panel-export-dae-btn"
                      onClick={onExportDae}
                      className="py-1.5 px-2 text-xs font-medium bg-amber-50 border border-amber-300 hover:border-amber-500 rounded text-amber-900"
                    >
                      SketchUp (.dae)
                    </button>
                  )}
                  {onExportObj && (
                    <button
                      type="button"
                      onClick={onExportObj}
                      className="py-1.5 px-2 text-xs font-medium bg-white border border-slate-200 hover:border-blue-400 rounded text-slate-800"
                    >
                      OBJ + MTL
                    </button>
                  )}
                  {onExportStl && (
                    <button
                      type="button"
                      onClick={onExportStl}
                      className="py-1.5 px-2 text-xs font-medium bg-white border border-slate-200 hover:border-blue-400 rounded text-slate-800"
                    >
                      STL 3D Print
                    </button>
                  )}
                  {onExportCompliancePdf && (
                    <button
                      type="button"
                      data-testid="panel-export-ifc-compliance-btn"
                      onClick={onExportCompliancePdf}
                      className="py-1.5 px-2 text-xs font-semibold bg-blue-50 border border-blue-300 hover:border-blue-500 rounded text-blue-900"
                    >
                      IFC Compliance PDF
                    </button>
                  )}
                  {onOpenComplianceReport && (
                    <button
                      type="button"
                      data-testid="panel-open-ifc-compliance-btn"
                      onClick={onOpenComplianceReport}
                      className="py-1.5 px-2 text-xs font-semibold bg-slate-900 hover:bg-slate-800 rounded text-white"
                    >
                      Audit Report
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onExportJson}
                    className="py-1.5 px-2 text-xs font-medium bg-white border border-slate-200 hover:border-blue-400 rounded text-slate-800"
                  >
                    BIM JSON
                  </button>
                </div>
                <div className="text-[10px] text-slate-500 leading-tight">
                  Engineering Note: Model quantities follow IS 1200 rules; structural sizing and bar schedules must be verified by a licensed engineer per IS 456 / NBC.
                </div>
              </div>
            </div>
          )}
          {activeTab === 'elite' && designComparison && (
            <div className="-m-3 h-[calc(100%+1.5rem)]">
              <EliteEngineeringDrawer
                project={project}
                quantities={quantities}
                bbs={bbs}
                boq={boq}
                constructionPlan={constructionPlan}
                simProgress={simProgress}
                onChangeSimProgress={onChangeSimProgress}
                highlightedElementIds={highlightedElementIds}
                onHighlightElements={(ids) => onHighlightElements?.(ids)}
                snagPins={snagPins}
                snagPinMode={snagPinMode}
                onToggleSnagPinMode={() => onToggleSnagPinMode?.()}
                onAddSnagPin={(pin) => onAddSnagPin?.(pin)}
                onUpdateSnagStatus={(id, status) => onUpdateSnagStatus?.(id, status)}
                onUpdateSnagPhoto={(id, url) => onUpdateSnagPhoto?.(id, url)}
                onDeleteSnagPin={(id) => onDeleteSnagPin?.(id)}
                onFocusPoint={onFocusClash}
                compareVariantId={compareVariantId}
                onChangeCompareVariant={(id) => onChangeCompareVariant?.(id)}
                comparison={designComparison}
                onOpenCompareModal={() => onOpenCompareModal?.()}
                onOpenClientPresentation={() => onOpenClientPresentation?.()}
                onApplySpec={(spec, note) => onApplySpec?.(spec, note)}
              />
            </div>
          )}
        </div>
      )}
    </section>
  );
};
