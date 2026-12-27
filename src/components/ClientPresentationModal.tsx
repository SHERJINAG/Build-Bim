import React, { useMemo, useState } from 'react';
import { ClipboardCopy, Moon, Printer, QrCode, Sun, X } from 'lucide-react';
import type { BimProject, BoqItem, ConstructionPlan } from '../bim/types';
import { buildRevisionStamp, getPbrFinishPreset, type PbrFinishId } from '../bim/eliteEngineering';
import { computeRoomBudgets } from '../bim/workDprEngine';
import { floorLabel, formatInr } from '../bim/units';

interface ClientPresentationModalProps {
  open: boolean;
  onClose: () => void;
  project: BimProject;
  boq: BoqItem[];
  constructionPlan: ConstructionPlan;
  pbrFinish: PbrFinishId;
}

export const ClientPresentationModal: React.FC<ClientPresentationModalProps> = ({
  open,
  onClose,
  project,
  boq,
  constructionPlan,
  pbrFinish,
}) => {
  const [facadeMode, setFacadeMode] = useState<'day' | 'night'>('day');
  const [copiedLink, setCopiedLink] = useState(false);

  const totalCostInr = useMemo(() => boq.reduce((s, b) => s + b.amountInr, 0), [boq]);
  const revStamp = useMemo(
    () => buildRevisionStamp(project, totalCostInr),
    [project, totalCostInr]
  );
  const roomBudgets = useMemo(() => computeRoomBudgets(project, boq), [project, boq]);
  const activeFinish = getPbrFinishPreset(pbrFinish);

  if (!open) return null;

  const isNight = facadeMode === 'night';
  const shareUrl = (() => {
    try {
      const payload = btoa(
        unescape(
          encodeURIComponent(
            JSON.stringify({
              p: project.spec.projectName,
              t: project.spec.buildingType,
              f: project.spec.floorsCount,
              c: totalCostInr,
              r: revStamp.revCode,
              h: revStamp.hash,
            })
          )
        )
      );
      return `${window.location.origin}${window.location.pathname}#client=${payload}`;
    } catch {
      return `${window.location.origin}${window.location.pathname}#client=${revStamp.hash}`;
    }
  })();

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  // Architectural Facade SVG (Day vs Night render snapshot)
  const w = 520;
  const h = 210;
  const groundY = h - 26;
  const { floorsCount, floorHeightM, plotWidthM, exteriorPaintColor, accentPaintColor, trimDoorColor } =
    project.spec;
  const maxH = Math.max(8, floorsCount * floorHeightM + 2.4);
  const bW = Math.min(340, Math.max(200, plotWidthM * 18));
  const startX = (w - bW) / 2;
  const scaleY = (h - 54) / maxH;

  const finishes = [
    { label: 'Exterior Wall', hex: exteriorPaintColor || '#F4EDE4' },
    { label: 'Interior Wall', hex: project.spec.interiorPaintColor || '#F8FAFC' },
    { label: 'Facade Accent', hex: accentPaintColor || '#B45339' },
    { label: 'Joinery / Trim', hex: trimDoorColor || '#7C2D12' },
    { label: `PBR: ${activeFinish.shortLabel}`, hex: activeFinish.swatchHex },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="bg-white rounded-lg shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2.5">
            <QrCode className="w-4 h-4 text-indigo-600" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Client Presentation Snapshot · Read-Only Walkthrough
              </h2>
              <p className="text-[11px] text-slate-500">
                {project.spec.projectName} · {project.spec.location} · Revision {revStamp.revCode} ({revStamp.hash})
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyLink}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded"
            >
              <ClipboardCopy className="w-3.5 h-3.5" />
              {copiedLink ? 'Client Link Copied!' : 'Copy Client Link'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-100 rounded"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Snapshot
            </button>
            <button
              type="button"
              aria-label="Close client presentation"
              onClick={onClose}
              className="p-1.5 rounded hover:bg-slate-200 text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto space-y-4">
          {/* Day / Night Facade Render Preview */}
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 bg-slate-100 border-b border-slate-200">
              <span className="text-xs font-semibold text-slate-800">
                Architectural Facade Render ({isNight ? 'Night Illumination' : 'Daylight Natural Sun'})
              </span>
              <div className="inline-flex rounded border border-slate-300 bg-white overflow-hidden">
                <button
                  type="button"
                  onClick={() => setFacadeMode('day')}
                  className={`flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold ${
                    !isNight ? 'bg-amber-400 text-slate-950' : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Sun className="w-3 h-3" />
                  Day
                </button>
                <button
                  type="button"
                  onClick={() => setFacadeMode('night')}
                  className={`flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold ${
                    isNight ? 'bg-slate-900 text-amber-300' : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Moon className="w-3 h-3" />
                  Night
                </button>
              </div>
            </div>

            <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-52 block">
              <defs>
                <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={isNight ? '#0B1120' : '#7DD3FC'} />
                  <stop offset="100%" stopColor={isNight ? '#1E293B' : '#E0F2FE'} />
                </linearGradient>
              </defs>
              <rect width={w} height={h} fill="url(#skyGrad)" />
              {/* Sun or Moon */}
              <circle
                cx={isNight ? 445 : 78}
                cy={40}
                r={isNight ? 14 : 18}
                fill={isNight ? '#E2E8F0' : '#FDE047'}
              />
              {isNight && (
                <>
                  <circle cx={120} cy={28} r={1.4} fill="#FFFFFF" opacity="0.8" />
                  <circle cx={210} cy={18} r={1.1} fill="#FFFFFF" opacity="0.7" />
                  <circle cx={340} cy={34} r={1.6} fill="#FFFFFF" opacity="0.9" />
                  <circle cx={395} cy={22} r={1.2} fill="#FFFFFF" opacity="0.6" />
                </>
              )}
              {/* Ground & Landscaping */}
              <rect x={0} y={groundY} width={w} height={h - groundY} fill={isNight ? '#14532D' : '#86EFAC'} />
              <rect x={startX - 18} y={groundY - 7} width={bW + 36} height={7} fill={isNight ? '#334155' : '#64748B'} />

              {/* Building Floors */}
              {Array.from({ length: floorsCount }).map((_, idx) => {
                const fh = floorHeightM * scaleY;
                const y = groundY - 7 - (idx + 1) * fh;
                return (
                  <g key={idx}>
                    <rect
                      x={startX}
                      y={y}
                      width={bW}
                      height={fh}
                      fill={isNight ? '#334155' : exteriorPaintColor || '#F4EDE4'}
                      stroke={isNight ? '#0F172A' : '#475569'}
                      strokeWidth="1.2"
                    />
                    {/* Slab band & accent */}
                    <rect
                      x={startX - 4}
                      y={y}
                      width={bW + 8}
                      height={Math.max(4, fh * 0.14)}
                      fill={accentPaintColor || '#B45339'}
                    />
                    {/* Windows */}
                    {[0.18, 0.42, 0.66, 0.84].map((rx) => (
                      <rect
                        key={rx}
                        x={startX + bW * rx - 14}
                        y={y + fh * 0.34}
                        width={28}
                        height={Math.max(10, fh * 0.4)}
                        rx={1}
                        fill={isNight ? '#FDE68A' : '#BAE6FD'}
                        stroke={isNight ? '#F59E0B' : '#334155'}
                        strokeWidth="1.1"
                      />
                    ))}
                    {/* Warm wall wash sconce at night */}
                    {isNight && (
                      <ellipse cx={startX + bW * 0.5} cy={y + fh * 0.22} rx={26} ry={7} fill="#FBBF24" opacity="0.28" />
                    )}
                  </g>
                );
              })}

              {/* Ground Floor Main Entrance Door */}
              <rect
                x={startX + bW / 2 - 14}
                y={groundY - 7 - Math.max(18, floorHeightM * scaleY * 0.62)}
                width={28}
                height={Math.max(18, floorHeightM * scaleY * 0.62)}
                fill={trimDoorColor || '#7C2D12'}
                stroke="#0F172A"
              />
              {/* Trees */}
              <rect x={startX - 50} y={groundY - 24} width={6} height={24} fill="#5C4033" />
              <circle cx={startX - 47} cy={groundY - 34} r={16} fill={isNight ? '#065F46' : '#16A34A'} />
              <rect x={startX + bW + 44} y={groundY - 22} width={6} height={22} fill="#5C4033" />
              <circle cx={startX + bW + 47} cy={groundY - 32} r={14} fill={isNight ? '#047857' : '#22C55E'} />

              {/* Title Badge inside render */}
              <text x={14} y={h - 9} fontSize="10" fontWeight="600" fill={isNight ? '#E2E8F0' : '#0F172A'}>
                {project.spec.projectName} · {project.spec.floorsCount}F {project.spec.buildingType} · {activeFinish.label}
              </text>
            </svg>
          </div>

          {/* Finishes + QR Code Strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2 border border-slate-200 rounded-md p-3 space-y-2">
              <div className="text-xs font-bold text-slate-900">Selected Finishes &amp; Specification</div>
              <div className="flex flex-wrap gap-2">
                {finishes.map((f) => (
                  <div
                    key={f.label}
                    className="flex items-center gap-1.5 border border-slate-200 rounded px-2 py-1 bg-slate-50 text-[11px]"
                  >
                    <span
                      className="w-3.5 h-3.5 rounded border border-slate-400 shrink-0"
                      style={{ backgroundColor: f.hex }}
                    />
                    <span className="font-medium text-slate-800">{f.label}</span>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1 font-mono text-[11px]">
                <div className="bg-indigo-50 border border-indigo-100 rounded p-2">
                  <div className="text-[9px] text-indigo-700 uppercase">Total Estimate</div>
                  <div className="font-bold text-indigo-950">{formatInr(totalCostInr)}</div>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded p-2">
                  <div className="text-[9px] text-slate-500 uppercase">Duration</div>
                  <div className="font-bold text-slate-900">{constructionPlan.totalDurationDays} Days</div>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded p-2">
                  <div className="text-[9px] text-slate-500 uppercase">Package Tier</div>
                  <div className="font-bold text-slate-900">
                    {project.spec.interiorTier ?? 'Std'} / {project.spec.exteriorTier ?? 'Std'}
                  </div>
                </div>
              </div>
            </div>

            <div className="border border-slate-200 rounded-md p-3 flex items-center gap-3 bg-slate-50">
              <svg
                viewBox="0 0 21 21"
                width="74"
                height="74"
                className="bg-white p-1 border border-slate-300 rounded shrink-0"
                shapeRendering="crispEdges"
              >
                <rect width="21" height="21" fill="#FFFFFF" />
                {revStamp.qrMatrix.map((row, y) =>
                  row.map((cell, x) =>
                    cell ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#0F172A" /> : null
                  )
                )}
              </svg>
              <div className="text-[11px] space-y-0.5 min-w-0">
                <div className="font-mono font-bold text-slate-900">{revStamp.revCode}</div>
                <div className="font-mono text-[10px] text-slate-600">SHA: {revStamp.hash}</div>
                <div className="text-[10px] text-slate-500">Read-Only Verified Client Snapshot</div>
              </div>
            </div>
          </div>

          {/* Room-by-Room Budget Allocation */}
          <div className="border border-slate-200 rounded-md overflow-hidden">
            <div className="px-3 py-2 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">
                Room-by-Room Budget Breakdown ({roomBudgets.length} Spaces)
              </span>
              <span className="text-[11px] font-mono text-slate-600">
                Total: {formatInr(totalCostInr)}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="text-left px-3 py-1.5">Room / Space</th>
                    <th className="text-left px-3 py-1.5">Floor</th>
                    <th className="text-left px-3 py-1.5">Finish Spec</th>
                    <th className="text-right px-3 py-1.5">Area</th>
                    <th className="text-right px-3 py-1.5">Rate / sq.ft</th>
                    <th className="text-right px-3 py-1.5">Allocated Budget</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {roomBudgets.map((rb) => (
                    <tr key={rb.roomId} className="hover:bg-slate-50">
                      <td className="px-3 py-1.5 font-sans font-medium text-slate-900">{rb.roomName}</td>
                      <td className="px-3 py-1.5 font-sans text-slate-600">{floorLabel(rb.floorLevel)}</td>
                      <td className="px-3 py-1.5 font-sans text-slate-600">{rb.floorFinish}</td>
                      <td className="px-3 py-1.5 text-right text-slate-700">{rb.areaSqft} sq.ft</td>
                      <td className="px-3 py-1.5 text-right text-slate-600">{formatInr(rb.ratePerSqftInr)}</td>
                      <td className="px-3 py-1.5 text-right font-semibold text-indigo-700">
                        {formatInr(rb.allocatedBudgetInr)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
