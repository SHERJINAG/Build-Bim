import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Play,
  Pause,
  RotateCcw,
  Download,
  Send,
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  Wrench,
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
import type { SimSpeed } from '../bim/siteSimulation';
import { formatInr } from '../bim/units';

export type BottomTab =
  | 'quantities'
  | 'bbs'
  | 'boq'
  | 'sequence'
  | 'upgrades'
  | 'clashes'
  | 'simulation'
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
  simProgress: number;
  onChangeSimProgress: (val: number) => void;
  simPlaying: boolean;
  onToggleSimPlay: () => void;
  simSpeed: SimSpeed;
  onChangeSimSpeed: (speed: SimSpeed) => void;
  onExportJson: () => void;
  onExportIfc: () => void;
  onExportDxf: () => void;
  onExportExcel: () => void;
  onExportPdf: () => void;
  onExportGlb: () => void;
  onApplyAiProposal: (proposal: AiProposal) => void;
  onUpdatePackageTiers?: (patch: {
    interiorTier?: DesignPackageTier;
    exteriorTier?: DesignPackageTier;
  }) => void;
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
  simProgress,
  onChangeSimProgress,
  simPlaying,
  onToggleSimPlay,
  simSpeed,
  onChangeSimSpeed,
  onExportJson,
  onExportIfc,
  onExportDxf,
  onExportExcel,
  onExportPdf,
  onExportGlb,
  onApplyAiProposal,
  onUpdatePackageTiers,
}) => {
  const [aiPrompt, setAiPrompt] = useState(
    'Create a modern Tamil Nadu-style G+1 house on a 40 x 60 feet plot with three bedrooms, two bathrooms, living room, dining room, kitchen, staircase, balcony, parking and terrace. Include complete interiors, structural components, plumbing, electrical wiring and exterior design.'
  );
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [pendingProposal, setPendingProposal] = useState<AiProposal | null>(null);
  const [qtyFilter, setQtyFilter] = useState<string>('All');
  const [seqSubTab, setSeqSubTab] = useState<'stages' | 'labour' | 'materials'>('stages');

  const totalCost = boq.reduce((s, b) => s + b.amountInr, 0);
  const totalMatCost = boq.reduce((s, b) => s + b.materialAmountInr, 0);
  const totalLabCost = boq.reduce((s, b) => s + b.labourAmountInr, 0);
  const totalSteelKg = bbs.reduce((s, r) => s + r.totalWeightKg, 0);
  const builtUpSqm = project.elements
    .filter((e) => e.category === 'slab' && e.floorLevel !== 99)
    .reduce((s, e) => s + e.dimensions[0] * e.dimensions[2], 0);
  const builtUpSqft = builtUpSqm * 10.7639;
  const costPerSqft = builtUpSqft > 0 ? totalCost / builtUpSqft : 0;

  const activeStage =
    SIMULATION_STAGES.find(
      (s) => simProgress >= s.progressStart && simProgress <= s.progressEnd
    ) ?? SIMULATION_STAGES[SIMULATION_STAGES.length - 1];
  const activeStagePlan = constructionPlan.stages.find((st) => st.stage === activeStage.stage);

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
        collapsed ? 'h-9 md:h-10' : 'h-52 sm:h-60 lg:h-72 max-h-[44vh]'
      }`}
    >
      {/* Tab Header */}
      <div className="h-9 md:h-10 px-2 md:px-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-1">
          {(
            [
              ['quantities', `Quantities (${quantities.length})`],
              ['bbs', `BBS Steel (${(totalSteelKg / 1000).toFixed(2)} MT)`],
              ['boq', `BOQ (${formatInr(totalCost)})`],
              ['sequence', `Sequence & Crew (${constructionPlan.totalDurationDays}d)`],
              ['upgrades', `Upgrades (${constructionPlan.upgrades.length})`],
              ['clashes', `Clashes (${clashes.length})`],
              ['simulation', `4D Sim (${Math.round(simProgress)}%)`],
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
              className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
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
          className="p-1 text-slate-600 hover:text-slate-900 rounded hover:bg-slate-200/70 shrink-0"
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
                            Offset MEP
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {activeTab === 'simulation' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onToggleSimPlay}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded"
                  >
                    {simPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {simPlaying ? 'Pause' : 'Play 4D Sequence'}
                  </button>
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
                  {activeStagePlan && (
                    <span className="text-[11px] font-mono text-slate-600">
                      ({activeStagePlan.durationDays}d · {activeStagePlan.crewHeadcount} Crew · Click any 3D worker to inspect)
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <input
                  type="range"
                  aria-label="Construction simulation progress"
                  min={1}
                  max={100}
                  value={simProgress}
                  onChange={(e) => onChangeSimProgress(Number(e.target.value))}
                  className="flex-1 accent-blue-600"
                />
                <span className="font-mono text-xs font-semibold w-12 text-right tabular-nums">
                  {Math.round(simProgress)}%
                </span>
              </div>

              <div className="grid grid-cols-4 lg:grid-cols-8 gap-1.5">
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
        </div>
      )}
    </section>
  );
};
