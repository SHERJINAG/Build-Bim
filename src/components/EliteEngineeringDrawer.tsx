import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Camera,
  CheckCircle2,
  ClipboardCopy,
  Download,
  ExternalLink,
  GitCompare,
  Layers,
  MapPin,
  Printer,
  QrCode,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Truck,
  XCircle,
} from 'lucide-react';
import {
  buildRevisionStamp,
  computeFiveDCashflow,
  computePourDispatchLog,
  DESIGN_VARIANT_PRESETS,
  formatSnagCsv,
  runIsCodeChecks,
  simulateScheduleWhatIf,
  type DesignComparisonResult,
  type DesignVariantId,
  type SnagPin,
  type SnagStatus,
} from '../bim/eliteEngineering';
import type {
  BbsRow,
  BimProject,
  BoqItem,
  ConstructionPlan,
  ProjectSpec,
  QuantityItem,
} from '../bim/types';
import { floorLabel, formatInr } from '../bim/units';

export type EliteSubTab =
  | 'scurve'
  | 'whatif'
  | 'pour'
  | 'iscode'
  | 'compare'
  | 'snags'
  | 'share';

interface EliteEngineeringDrawerProps {
  project: BimProject;
  quantities: QuantityItem[];
  bbs: BbsRow[];
  boq: BoqItem[];
  constructionPlan: ConstructionPlan;
  simProgress: number;
  onChangeSimProgress: (val: number) => void;
  highlightedElementIds: string[];
  onHighlightElements: (ids: string[]) => void;
  snagPins: SnagPin[];
  snagPinMode: boolean;
  onToggleSnagPinMode: () => void;
  onAddSnagPin: (pin: Omit<SnagPin, 'id' | 'number' | 'createdAt'>) => void;
  onUpdateSnagStatus: (id: string, status: SnagStatus) => void;
  onUpdateSnagPhoto?: (id: string, photoDataUrl: string) => void;
  onDeleteSnagPin: (id: string) => void;
  onFocusPoint: (pt: [number, number, number]) => void;
  compareVariantId: DesignVariantId;
  onChangeCompareVariant: (id: DesignVariantId) => void;
  comparison: DesignComparisonResult;
  onOpenCompareModal: () => void;
  onOpenClientPresentation?: () => void;
  onApplySpec: (spec: ProjectSpec, note: string) => void;
}

function compressPhotoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 360;
        const scale = Math.min(1, maxW / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.7));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export const EliteEngineeringDrawer: React.FC<EliteEngineeringDrawerProps> = ({
  project,
  quantities,
  bbs,
  boq,
  constructionPlan,
  simProgress,
  onChangeSimProgress,
  highlightedElementIds,
  onHighlightElements,
  snagPins,
  snagPinMode,
  onToggleSnagPinMode,
  onAddSnagPin,
  onUpdateSnagStatus,
  onUpdateSnagPhoto,
  onDeleteSnagPin,
  onFocusPoint,
  compareVariantId,
  onChangeCompareVariant,
  comparison,
  onOpenCompareModal,
  onOpenClientPresentation,
  onApplySpec,
}) => {
  const [subTab, setSubTab] = useState<EliteSubTab>('scurve');
  const [stageDelays, setStageDelays] = useState<Record<number, number>>({});
  const [crewMultiplier, setCrewMultiplier] = useState<number>(1.0);
  const [snagFilter, setSnagFilter] = useState<'all' | SnagStatus>('all');
  const [newSnagTitle, setNewSnagTitle] = useState('');
  const [newSnagDisc, setNewSnagDisc] = useState('Structural');
  const [newSnagAssignee, setNewSnagAssignee] = useState('Site Engineer');
  const [newSnagPhoto, setNewSnagPhoto] = useState<string | undefined>(undefined);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);
  const [punchPreviewOpen, setPunchPreviewOpen] = useState(false);

  const dragRef = useRef<{ stage: number; startX: number; baseDelay: number } | null>(null);

  const cashflow = useMemo(
    () => computeFiveDCashflow(constructionPlan, boq, bbs, simProgress),
    [constructionPlan, boq, bbs, simProgress]
  );

  const whatIf = useMemo(
    () => simulateScheduleWhatIf(constructionPlan, stageDelays, crewMultiplier),
    [constructionPlan, stageDelays, crewMultiplier]
  );

  const pourLog = useMemo(() => computePourDispatchLog(project), [project]);
  const isReport = useMemo(
    () => runIsCodeChecks(project, quantities, bbs),
    [project, quantities, bbs]
  );
  const revStamp = useMemo(
    () => buildRevisionStamp(project, cashflow.totalCostInr),
    [project, cashflow.totalCostInr]
  );

  const filteredSnags = useMemo(
    () => snagPins.filter((p) => snagFilter === 'all' || p.status === snagFilter),
    [snagPins, snagFilter]
  );

  const handleDownloadSnagCsv = () => {
    const csv = formatSnagCsv(snagPins);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.spec.projectName.replace(/\s+/g, '_')}_SnagList.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopySummary = async () => {
    const summary = [
      `BuildBIM Revision Sheet · ${revStamp.revCode} (${revStamp.hash})`,
      `Project: ${project.spec.projectName} (${project.spec.buildingType})`,
      `Location: ${project.spec.location}`,
      `Floors: ${project.spec.floorsCount} | Concrete: ${project.spec.concreteGrade} | Steel: ${project.spec.steelGrade}`,
      `Total BOQ Estimate: ${formatInr(cashflow.totalCostInr)}`,
      `Duration: ${constructionPlan.totalDurationDays} days | IS-Code Score: ${isReport.scorePct}%`,
      `Total Concrete: ${pourLog.totalConcreteM3} m³ (${pourLog.totalMixerTrips} mixer trips)`,
      `Open Snags: ${snagPins.filter((p) => p.status !== 'fixed').length}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedMsg('Copied!');
      setTimeout(() => setCopiedMsg(null), 1800);
    } catch {
      setCopiedMsg('Ready to copy');
      setTimeout(() => setCopiedMsg(null), 1800);
    }
  };

  // Pure SVG S-Curve + Monthly Billing Peaks geometry
  const svgW = 540;
  const svgH = 128;
  const padL = 42;
  const padR = 14;
  const padT = 12;
  const padB = 22;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const curvePts = cashflow.points
    .map((pt) => {
      const x = padL + (pt.progressPct / 100) * plotW;
      const y = padT + plotH - (pt.cumulativePct / 100) * plotH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const areaPts = `${padL},${padT + plotH} ${curvePts} ${padL + plotW},${padT + plotH}`;
  const cursorX = padL + (Math.max(0, Math.min(100, simProgress)) / 100) * plotW;
  const cursorY = padT + plotH - (cashflow.currentPct / 100) * plotH;

  const maxWhatIfDay = Math.max(whatIf.baselineDays, whatIf.newDays, 1);

  const subTabs: Array<{ id: EliteSubTab; label: string; icon: React.ReactNode }> = [
    { id: 'scurve', label: '5D S-Curve', icon: <TrendingUp className="w-3 h-3" /> },
    { id: 'whatif', label: 'What-If Delay', icon: <CalendarClock className="w-3 h-3" /> },
    { id: 'pour', label: `Pour Log (${pourLog.totalMixerTrips})`, icon: <Truck className="w-3 h-3" /> },
    { id: 'iscode', label: `IS Codes (${isReport.scorePct}%)`, icon: <ShieldCheck className="w-3 h-3" /> },
    { id: 'compare', label: 'Compare Opts', icon: <GitCompare className="w-3 h-3" /> },
    { id: 'snags', label: `Snag Pins (${snagPins.length})`, icon: <MapPin className="w-3 h-3" /> },
    { id: 'share', label: 'QR Sheet', icon: <QrCode className="w-3 h-3" /> },
  ];

  return (
    <div className="h-full flex flex-col bg-white">
      {/* Compact Sub-tab Switcher */}
      <div className="flex items-center gap-1 px-2.5 py-1 border-b border-slate-200 bg-slate-50 overflow-x-auto shrink-0">
        {subTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            data-testid={`elite-subtab-${t.id}`}
            onClick={() => setSubTab(t.id)}
            className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap shrink-0 border transition-colors ${
              subTab === t.id
                ? 'bg-indigo-600 border-indigo-600 text-white'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {/* Sub-tab Body */}
      <div className="flex-1 min-h-0 overflow-auto p-2.5 text-xs">
        {subTab === 'scurve' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-start">
            <div className="lg:col-span-7 border border-slate-200 rounded bg-slate-50/70 p-2">
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold text-slate-800 text-[11px]">
                  Live 5D S-Curve &amp; Monthly Billing Peaks
                </span>
                <span className="text-[10px] font-mono text-indigo-700 font-semibold">
                  Day {Math.round((simProgress / 100) * constructionPlan.totalDurationDays)} /{' '}
                  {constructionPlan.totalDurationDays} ({simProgress.toFixed(0)}%)
                </span>
              </div>
              <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-28 block">
                {[0, 50, 100].map((pct) => {
                  const y = padT + plotH - (pct / 100) * plotH;
                  return (
                    <g key={pct}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={padL + plotW}
                        y2={y}
                        stroke="#E2E8F0"
                        strokeDasharray="3,3"
                      />
                      <text x={padL - 5} y={y + 3} fontSize="8.5" fill="#64748B" textAnchor="end">
                        {pct}%
                      </text>
                    </g>
                  );
                })}
                {/* Monthly billing peak bars */}
                {cashflow.monthlyPeaks.map((mp) => {
                  const totalD = Math.max(1, constructionPlan.totalDurationDays);
                  const x1 = padL + ((mp.startDay - 1) / totalD) * plotW;
                  const x2 = padL + (mp.endDay / totalD) * plotW;
                  const bw = Math.max(8, x2 - x1 - 4);
                  const bh = Math.max(4, (mp.spendInr / cashflow.peakMonthSpendInr) * plotH * 0.72);
                  return (
                    <g key={mp.monthIndex}>
                      <rect
                        x={x1 + 2}
                        y={padT + plotH - bh}
                        width={bw}
                        height={bh}
                        rx={2}
                        fill="rgba(245,158,11,0.28)"
                        stroke="rgba(217,119,6,0.45)"
                        strokeWidth="0.6"
                      />
                      <text
                        x={x1 + 2 + bw / 2}
                        y={svgH - 6}
                        fontSize="8"
                        fill="#64748B"
                        textAnchor="middle"
                      >
                        {mp.label}
                      </text>
                    </g>
                  );
                })}
                <polygon points={areaPts} fill="rgba(79,70,229,0.12)" />
                <polyline
                  points={curvePts}
                  fill="none"
                  stroke="#4F46E5"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <line
                  x1={cursorX}
                  y1={padT}
                  x2={cursorX}
                  y2={padT + plotH}
                  stroke="#EA580C"
                  strokeWidth="1.5"
                  strokeDasharray="3,2"
                />
                <circle cx={cursorX} cy={cursorY} r="4" fill="#EA580C" stroke="#FFFFFF" strokeWidth="1.5" />
              </svg>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-[10px] text-slate-500 whitespace-nowrap font-medium">Scrub 5D:</span>
                <input
                  type="range"
                  aria-label="Scrub 5D cashflow timeline"
                  min={0}
                  max={100}
                  step={1}
                  value={simProgress}
                  onChange={(e) => onChangeSimProgress(Number(e.target.value))}
                  className="flex-1 accent-indigo-600 h-1.5"
                />
                <span className="text-[10px] font-mono text-amber-700 whitespace-nowrap">
                  Peak: {formatInr(cashflow.peakMonthSpendInr)}/mo
                </span>
              </div>
            </div>

            <div className="lg:col-span-5 grid grid-cols-2 gap-1.5">
              <div className="border border-slate-200 rounded p-2 bg-white">
                <div className="text-[9px] text-slate-500 uppercase">Spent to Date</div>
                <div className="text-[13px] font-bold font-mono text-indigo-700 mt-0.5">
                  {formatInr(cashflow.currentCumCostInr)}
                </div>
                <div className="text-[10px] text-slate-500">
                  {cashflow.currentPct}% of {formatInr(cashflow.totalCostInr)}
                </div>
              </div>
              <div className="border border-slate-200 rounded p-2 bg-white">
                <div className="text-[9px] text-slate-500 uppercase">Labour Burn Rate</div>
                <div className="text-[13px] font-bold font-mono text-amber-700 mt-0.5">
                  {formatInr(cashflow.dailyLabourBurnInr)}/d
                </div>
                <div className="text-[10px] text-slate-500">
                  Used {formatInr(cashflow.labourUsedInr)}
                </div>
              </div>
              <div className="border border-slate-200 rounded p-2 bg-white">
                <div className="text-[9px] text-slate-500 uppercase">TMT Steel Used</div>
                <div className="text-[13px] font-bold font-mono text-slate-900 mt-0.5">
                  {cashflow.steelMtUsed.toFixed(2)} MT
                </div>
                <div className="text-[10px] text-slate-500">
                  Total {cashflow.steelMtTotal.toFixed(2)} MT
                </div>
              </div>
              <div className="border border-slate-200 rounded p-2 bg-white">
                <div className="text-[9px] text-slate-500 uppercase">Cement Consumed</div>
                <div className="text-[13px] font-bold font-mono text-slate-900 mt-0.5">
                  {cashflow.cementBagsUsed} Bags
                </div>
                <div className="text-[10px] text-slate-500">
                  Total {cashflow.cementBagsTotal} bags
                </div>
              </div>
            </div>
          </div>
        )}

        {subTab === 'whatif' && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded p-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700">
                  Crew:
                  <input
                    type="range"
                    min={0.75}
                    max={2.0}
                    step={0.05}
                    value={crewMultiplier}
                    onChange={(e) => setCrewMultiplier(Number(e.target.value))}
                    className="w-20 accent-indigo-600"
                  />
                  <span className="font-mono font-bold text-indigo-700">
                    {crewMultiplier.toFixed(2)}×
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => setStageDelays((prev) => ({ ...prev, 3: 7 }))}
                  className="px-2 py-0.5 text-[10px] border border-amber-300 bg-amber-50 text-amber-900 rounded hover:bg-amber-100 font-medium"
                >
                  Monsoon +7d Curing
                </button>
                <button
                  type="button"
                  onClick={() => setCrewMultiplier(2.0)}
                  className="px-2 py-0.5 text-[10px] border border-emerald-300 bg-emerald-50 text-emerald-900 rounded hover:bg-emerald-100 font-medium"
                >
                  Double Masonry Crew
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStageDelays({});
                    setCrewMultiplier(1.0);
                  }}
                  className="px-2 py-0.5 text-[10px] border border-slate-300 bg-white rounded hover:bg-slate-100"
                >
                  Reset
                </button>
              </div>
              <div className="flex items-center gap-2.5 font-mono text-[11px]">
                <span>
                  Handover: <strong>Day {whatIf.newDays}</strong>{' '}
                  <span className={whatIf.dayDelta > 0 ? 'text-red-600' : whatIf.dayDelta < 0 ? 'text-emerald-700' : 'text-slate-500'}>
                    ({whatIf.dayDelta >= 0 ? '+' : ''}{whatIf.dayDelta}d)
                  </span>
                </span>
                <span>
                  Impact:{' '}
                  <strong className={whatIf.netCostDeltaInr > 0 ? 'text-red-600' : 'text-slate-700'}>
                    +{formatInr(whatIf.netCostDeltaInr)}
                  </strong>
                </span>
              </div>
            </div>

            <div className="border border-slate-200 rounded p-2 space-y-1 bg-white">
              <div className="text-[10px] text-slate-500 mb-1">
                Drag any orange/blue stage bar left or right to simulate monsoon, supply, or curing delays:
              </div>
              {whatIf.stages.map((st) => {
                const leftPct = ((st.newStartDay - 1) / maxWhatIfDay) * 100;
                const widthPct = Math.max(4, ((st.newEndDay - st.newStartDay + 1) / maxWhatIfDay) * 100);
                const delay = stageDelays[st.stage] ?? 0;
                return (
                  <div key={st.stage} className="grid grid-cols-12 items-center gap-2 text-[10px]">
                    <div className="col-span-3 truncate font-medium text-slate-800">
                      S{st.stage}: {st.stageName}
                    </div>
                    <div className="col-span-7 relative h-5 bg-slate-100 rounded overflow-hidden select-none">
                      <div
                        role="slider"
                        aria-label={`Drag S${st.stage} delay`}
                        aria-valuemin={0}
                        aria-valuemax={21}
                        aria-valuenow={delay}
                        tabIndex={0}
                        onPointerDown={(e) => {
                          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                          dragRef.current = { stage: st.stage, startX: e.clientX, baseDelay: delay };
                        }}
                        onPointerMove={(e) => {
                          if (!dragRef.current || dragRef.current.stage !== st.stage) return;
                          const dx = e.clientX - dragRef.current.startX;
                          const deltaDays = Math.round(dx / 12);
                          const next = Math.max(0, Math.min(21, dragRef.current.baseDelay + deltaDays));
                          setStageDelays((prev) => ({ ...prev, [st.stage]: next }));
                        }}
                        onPointerUp={() => {
                          dragRef.current = null;
                        }}
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                        className={`absolute top-0.5 bottom-0.5 rounded cursor-ew-resize flex items-center px-1.5 text-[9px] font-mono text-white font-semibold truncate ${
                          delay > 0
                            ? 'bg-red-600'
                            : st.isCritical
                              ? 'bg-indigo-600'
                              : 'bg-slate-500'
                        }`}
                      >
                        D{st.newStartDay}–D{st.newEndDay}
                      </div>
                    </div>
                    <div className="col-span-2 flex items-center justify-end gap-1 font-mono">
                      <span className={delay > 0 ? 'text-red-600 font-bold' : 'text-slate-500'}>
                        +{delay}d
                      </span>
                      <span
                        className={`px-1 rounded text-[9px] font-semibold ${
                          st.isCritical ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {st.isCritical ? 'CP' : 'Fl'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center gap-4 text-[10px] text-slate-500">
              <span>Overtime Cost: {formatInr(whatIf.overtimeCostInr)}</span>
              <span>Idle Crane / Site Overhead: {formatInr(whatIf.idleEquipCostInr)}</span>
            </div>
          </div>
        )}

        {subTab === 'pour' && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="border border-slate-200 rounded p-2 bg-slate-50">
                <div className="text-[10px] text-slate-500">Total Concrete</div>
                <div className="text-sm font-bold font-mono text-slate-900">
                  {pourLog.totalConcreteM3} m³
                </div>
              </div>
              <div className="border border-slate-200 rounded p-2 bg-slate-50">
                <div className="text-[10px] text-slate-500">6m³ Mixer Trips</div>
                <div className="text-sm font-bold font-mono text-indigo-700">
                  {pourLog.totalMixerTrips} trips
                </div>
              </div>
              <div className="border border-slate-200 rounded p-2 bg-slate-50">
                <div className="text-[10px] text-slate-500">Boom Pump Hours</div>
                <div className="text-sm font-bold font-mono text-amber-700">
                  {pourLog.totalPumpHours} hrs
                </div>
              </div>
              <div className="border border-slate-200 rounded p-2 bg-slate-50">
                <div className="text-[10px] text-slate-500">Crane Hoist Cycles</div>
                <div className="text-sm font-bold font-mono text-emerald-700">
                  {pourLog.totalCraneCycles} lifts
                </div>
              </div>
            </div>
            <div className="overflow-x-auto border border-slate-200 rounded">
              <table className="w-full text-[11px]">
                <thead className="bg-slate-100 text-slate-600">
                  <tr>
                    <th className="text-left px-2 py-1">Batch Lift</th>
                    <th className="text-left px-2 py-1">Floor</th>
                    <th className="text-left px-2 py-1">Grade</th>
                    <th className="text-right px-2 py-1">Volume (m³)</th>
                    <th className="text-right px-2 py-1">6m³ Mixers</th>
                    <th className="text-right px-2 py-1">Pump (hrs)</th>
                    <th className="text-right px-2 py-1">Crane Lifts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pourLog.rows.map((r) => (
                    <tr key={r.id}>
                      <td className="px-2 py-1 font-medium text-slate-800">{r.batchLabel}</td>
                      <td className="px-2 py-1 text-slate-600">{floorLabel(r.floorLevel)}</td>
                      <td className="px-2 py-1 font-mono text-slate-700">{r.grade}</td>
                      <td className="px-2 py-1 text-right font-mono">{r.volumeM3.toFixed(1)}</td>
                      <td className="px-2 py-1 text-right font-mono font-semibold text-indigo-700">
                        {r.mixerTrips6m3}
                      </td>
                      <td className="px-2 py-1 text-right font-mono">{r.pumpHours.toFixed(1)}</td>
                      <td className="px-2 py-1 text-right font-mono">{r.craneCycles}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {subTab === 'iscode' && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded p-2">
              <div className="flex items-center gap-3">
                <span className="text-sm font-bold text-slate-900">
                  Compliance Score:{' '}
                  <span className={isReport.scorePct >= 80 ? 'text-emerald-700' : 'text-amber-700'}>
                    {isReport.scorePct}%
                  </span>
                </span>
                <span className="text-[11px] text-emerald-700 font-medium">{isReport.passCount} Pass</span>
                <span className="text-[11px] text-amber-700 font-medium">{isReport.warnCount} Warn</span>
                <span className="text-[11px] text-red-700 font-medium">{isReport.failCount} Fail</span>
              </div>
              {highlightedElementIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => onHighlightElements([])}
                  className="px-2 py-0.5 text-[10px] bg-white border border-slate-300 rounded hover:bg-slate-100"
                >
                  Clear 3D Highlight ({highlightedElementIds.length})
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {isReport.checks.map((c) => (
                <div
                  key={c.id}
                  className={`border rounded p-2 flex flex-col gap-1 ${
                    c.status === 'pass'
                      ? 'border-emerald-200 bg-emerald-50/40'
                      : c.status === 'warn'
                        ? 'border-amber-200 bg-amber-50/50'
                        : 'border-red-200 bg-red-50/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                      {c.status === 'pass' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : c.status === 'warn' ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                      )}
                      <span>{c.title}</span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-500">{c.code}</span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-700 font-mono">
                    <span>Actual: {c.actualValue}</span>
                    <span>Req: {c.requiredValue}</span>
                  </div>
                  <div className="text-[10px] text-slate-600">{c.recommendation}</div>
                  {c.affectedElementIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onHighlightElements(c.affectedElementIds)}
                      className="self-start mt-0.5 px-1.5 py-0.5 text-[10px] font-medium bg-white border border-slate-300 rounded hover:bg-indigo-50 hover:border-indigo-300 text-indigo-700"
                    >
                      Highlight in 3D ({c.affectedElementIds.length})
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {subTab === 'compare' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {DESIGN_VARIANT_PRESETS.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onChangeCompareVariant(v.id)}
                    className={`px-2 py-1 text-[11px] font-medium rounded border ${
                      compareVariantId === v.id
                        ? 'bg-indigo-600 border-indigo-600 text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {v.label.replace('Option B: ', '')}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="open-split-compare-btn"
                  onClick={onOpenCompareModal}
                  className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded"
                >
                  <Layers className="w-3 h-3" />
                  Synced 3D Split-Screen
                </button>
                <button
                  type="button"
                  onClick={() => onApplySpec(comparison.variantSpec, `Applied ${comparison.variantLabel}`)}
                  className="px-2.5 py-1 text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded"
                >
                  Apply Option B
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="border border-slate-200 rounded p-2 bg-slate-50">
                <div className="text-[10px] text-slate-500">BOQ Cost Delta</div>
                <div className={`text-sm font-bold font-mono ${comparison.deltas.costInr > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                  {comparison.deltas.costInr >= 0 ? '+' : ''}
                  {formatInr(comparison.deltas.costInr)}
                </div>
                <div className="text-[10px] text-slate-500">
                  {comparison.deltas.costPct >= 0 ? '+' : ''}
                  {comparison.deltas.costPct}% vs Option A
                </div>
              </div>
              <div className="border border-slate-200 rounded p-2 bg-slate-50">
                <div className="text-[10px] text-slate-500">Schedule Delta</div>
                <div className="text-sm font-bold font-mono text-slate-900">
                  {comparison.deltas.durationDays >= 0 ? '+' : ''}
                  {comparison.deltas.durationDays} days
                </div>
                <div className="text-[10px] text-slate-500">{comparison.variantStats.durationDays}d total</div>
              </div>
              <div className="border border-slate-200 rounded p-2 bg-slate-50">
                <div className="text-[10px] text-slate-500">TMT Steel Delta</div>
                <div className="text-sm font-bold font-mono text-slate-900">
                  {comparison.deltas.steelMt >= 0 ? '+' : ''}
                  {comparison.deltas.steelMt} MT
                </div>
                <div className="text-[10px] text-slate-500">{comparison.variantStats.steelMt} MT total</div>
              </div>
              <div className="border border-slate-200 rounded p-2 bg-slate-50">
                <div className="text-[10px] text-slate-500">Built-up Slab Delta</div>
                <div className="text-sm font-bold font-mono text-indigo-700">
                  {comparison.deltas.slabAreaM2 >= 0 ? '+' : ''}
                  {comparison.deltas.slabAreaM2} m²
                </div>
                <div className="text-[10px] text-slate-500">{comparison.variantStats.floorsCount} floor(s)</div>
              </div>
            </div>
          </div>
        )}

        {subTab === 'snags' && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded p-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  data-testid="toggle-snag-pin-mode"
                  onClick={onToggleSnagPinMode}
                  className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold border ${
                    snagPinMode
                      ? 'bg-red-600 border-red-600 text-white'
                      : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <MapPin className="w-3 h-3" />
                  {snagPinMode ? 'Click in 3D to Drop Pin (Active)' : 'Drop Pin in 3D'}
                </button>
                <select
                  value={snagFilter}
                  onChange={(e) => setSnagFilter(e.target.value as 'all' | SnagStatus)}
                  className="text-[11px] border border-slate-200 rounded px-1.5 py-1 bg-white"
                >
                  <option value="all">All ({snagPins.length})</option>
                  <option value="open">Open ({snagPins.filter((p) => p.status === 'open').length})</option>
                  <option value="in_progress">
                    In Progress ({snagPins.filter((p) => p.status === 'in_progress').length})
                  </option>
                  <option value="fixed">Fixed ({snagPins.filter((p) => p.status === 'fixed').length})</option>
                </select>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleDownloadSnagCsv}
                  className="flex items-center gap-1 px-2 py-1 text-[11px] border border-slate-200 bg-white rounded hover:bg-slate-100"
                >
                  <Download className="w-3 h-3" />
                  CSV
                </button>
                <button
                  type="button"
                  onClick={() => setPunchPreviewOpen((v) => !v)}
                  className="flex items-center gap-1 px-2 py-1 text-[11px] border border-slate-200 bg-white rounded hover:bg-slate-100"
                >
                  <Printer className="w-3 h-3" />
                  Punch-List PDF
                </button>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newSnagTitle.trim()) return;
                onAddSnagPin({
                  title: newSnagTitle.trim(),
                  discipline: newSnagDisc,
                  floorLevel: 0,
                  position: [0, 1.4, 0],
                  status: 'open',
                  assignee: newSnagAssignee.trim() || 'Site Engineer',
                  photoDataUrl: newSnagPhoto,
                });
                setNewSnagTitle('');
                setNewSnagPhoto(undefined);
              }}
              className="flex flex-wrap items-center gap-1.5"
            >
              <input
                type="text"
                placeholder="Snag note (e.g. Honeycombing on C3 beam joint)"
                value={newSnagTitle}
                onChange={(e) => setNewSnagTitle(e.target.value)}
                className="flex-1 min-w-[180px] border border-slate-200 rounded px-2 py-1 text-[11px]"
              />
              <select
                value={newSnagDisc}
                onChange={(e) => setNewSnagDisc(e.target.value)}
                className="border border-slate-200 rounded px-1.5 py-1 text-[11px] bg-white"
              >
                <option>Structural</option>
                <option>Plastering</option>
                <option>Tiling</option>
                <option>Masonry</option>
                <option>Plumbing</option>
                <option>Electrical</option>
                <option>HVAC</option>
              </select>
              <input
                type="text"
                value={newSnagAssignee}
                onChange={(e) => setNewSnagAssignee(e.target.value)}
                className="w-24 border border-slate-200 rounded px-2 py-1 text-[11px]"
              />
              <label className="flex items-center gap-1 px-2 py-1 border border-slate-200 bg-slate-50 rounded text-[11px] cursor-pointer hover:bg-slate-100">
                <Camera className="w-3 h-3 text-slate-600" />
                <span>{newSnagPhoto ? 'Photo Ready' : 'Photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const url = await compressPhotoFile(file);
                      setNewSnagPhoto(url);
                    }
                  }}
                />
              </label>
              <button
                type="submit"
                className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-[11px] font-semibold"
              >
                Add Snag
              </button>
            </form>

            {punchPreviewOpen && (
              <div className="border border-indigo-200 bg-indigo-50/40 rounded p-2.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-indigo-950 text-[11px]">
                    Site Supervisor Punch-List Report ({project.spec.projectName} · {revStamp.revCode})
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="px-2 py-0.5 bg-indigo-600 text-white rounded text-[10px] font-semibold"
                    >
                      Print / Save PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => setPunchPreviewOpen(false)}
                      className="px-2 py-0.5 bg-white border border-slate-300 rounded text-[10px]"
                    >
                      Close
                    </button>
                  </div>
                </div>
                <div className="text-[10px] text-slate-600">
                  Open: {snagPins.filter((p) => p.status === 'open').length} · In Progress:{' '}
                  {snagPins.filter((p) => p.status === 'in_progress').length} · Fixed:{' '}
                  {snagPins.filter((p) => p.status === 'fixed').length}
                </div>
              </div>
            )}

            {filteredSnags.length === 0 ? (
              <div className="text-[11px] text-slate-500 border border-dashed border-slate-200 rounded p-3 text-center">
                No snag pins logged yet. Click &ldquo;Drop Pin in 3D&rdquo; and click on any wall, column, or pipe, or add one with a site photo above.
              </div>
            ) : (
              <div className="space-y-1">
                {filteredSnags.map((pin) => {
                  const nextStatus: SnagStatus =
                    pin.status === 'open'
                      ? 'in_progress'
                      : pin.status === 'in_progress'
                        ? 'fixed'
                        : 'open';
                  return (
                    <div
                      key={pin.id}
                      className="flex flex-wrap items-center justify-between gap-2 border border-slate-200 rounded px-2 py-1.5 bg-white"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-5 h-5 rounded-full text-white text-[10px] font-bold flex items-center justify-center shrink-0 ${
                            pin.status === 'fixed'
                              ? 'bg-emerald-600'
                              : pin.status === 'in_progress'
                                ? 'bg-amber-500'
                                : 'bg-red-600'
                          }`}
                        >
                          {pin.number}
                        </span>
                        {pin.photoDataUrl && (
                          <img
                            src={pin.photoDataUrl}
                            alt={`Snag ${pin.number} site photo`}
                            className="w-8 h-8 object-cover rounded border border-slate-200 shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 truncate">{pin.title}</div>
                          <div className="text-[10px] text-slate-500">
                            {pin.discipline} · {floorLabel(pin.floorLevel)} · {pin.assignee}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {onUpdateSnagPhoto && (
                          <label
                            title="Attach site photo"
                            className="px-1.5 py-0.5 text-[10px] border border-slate-200 rounded hover:bg-slate-100 cursor-pointer flex items-center gap-0.5"
                          >
                            <Camera className="w-3 h-3" />
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  const url = await compressPhotoFile(file);
                                  onUpdateSnagPhoto(pin.id, url);
                                }
                              }}
                            />
                          </label>
                        )}
                        <button
                          type="button"
                          onClick={() => onFocusPoint(pin.position)}
                          className="px-1.5 py-0.5 text-[10px] border border-slate-200 rounded hover:bg-slate-100"
                        >
                          Focus 3D
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateSnagStatus(pin.id, nextStatus)}
                          className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border ${
                            pin.status === 'fixed'
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : pin.status === 'in_progress'
                                ? 'bg-amber-50 border-amber-200 text-amber-700'
                                : 'bg-red-50 border-red-200 text-red-700'
                          }`}
                        >
                          {pin.status === 'in_progress'
                            ? 'In Progress'
                            : pin.status === 'fixed'
                              ? 'Fixed'
                              : 'Open'}
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete snag ${pin.number}`}
                          onClick={() => onDeleteSnagPin(pin.id)}
                          className="p-1 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {subTab === 'share' && (
          <div className="flex flex-col sm:flex-row items-start gap-4 border border-slate-200 rounded p-2.5 bg-slate-50/70 max-w-3xl">
            <div className="bg-white border border-slate-300 rounded p-2 shrink-0">
              <svg
                viewBox="0 0 21 21"
                width="84"
                height="84"
                className="block"
                shapeRendering="crispEdges"
                aria-label="Revision QR Code"
              >
                <rect width="21" height="21" fill="#FFFFFF" />
                {revStamp.qrMatrix.map((row, y) =>
                  row.map((cell, x) =>
                    cell ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#0F172A" /> : null
                  )
                )}
              </svg>
              <div className="text-[9px] font-mono text-center text-slate-500 mt-1">
                {revStamp.revCode} · {revStamp.hash}
              </div>
            </div>
            <div className="space-y-1.5 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-900">{project.spec.projectName}</span>
                <span className="px-1.5 py-0.5 bg-indigo-100 text-indigo-800 rounded text-[10px] font-mono font-bold">
                  {revStamp.revCode}
                </span>
              </div>
              <div className="text-[11px] text-slate-600">
                {project.spec.buildingType} · {project.spec.location} · {project.spec.floorsCount}{' '}
                Floor(s) ({project.spec.concreteGrade} / {project.spec.steelGrade})
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 font-mono text-[11px]">
                <div>
                  <span className="text-slate-500 block text-[9px] uppercase">BOQ Estimate</span>
                  <strong>{formatInr(cashflow.totalCostInr)}</strong>
                </div>
                <div>
                  <span className="text-slate-500 block text-[9px] uppercase">Schedule</span>
                  <strong>{constructionPlan.totalDurationDays} days</strong>
                </div>
                <div>
                  <span className="text-slate-500 block text-[9px] uppercase">IS Code Score</span>
                  <strong>{isReport.scorePct}%</strong>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1.5">
                {onOpenClientPresentation && (
                  <button
                    type="button"
                    data-testid="open-client-presentation-btn"
                    onClick={onOpenClientPresentation}
                    className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Client Presentation (Day/Night &amp; Room Budgets)
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded"
                >
                  <ClipboardCopy className="w-3 h-3" />
                  {copiedMsg ?? 'Copy Revision Summary'}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-slate-300 bg-white hover:bg-slate-100 rounded"
                >
                  <Printer className="w-3 h-3" />
                  Print Sheet
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
