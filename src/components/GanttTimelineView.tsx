import React, { useMemo, useRef, useState } from 'react';
import { Calendar, GitBranch, ZoomIn, ZoomOut, Play, Pause } from 'lucide-react';
import {
  buildGanttSchedule,
  ganttDayToProgress,
  type GanttBarItem,
  type GanttMode,
} from '../bim/ganttEngine';
import type { ConstructionPlan } from '../bim/types';
import type { WorkWiseDprSchedule } from '../bim/workDprEngine';
import { formatInr } from '../bim/units';

interface GanttTimelineViewProps {
  constructionPlan: ConstructionPlan;
  dprSchedule: WorkWiseDprSchedule;
  simProgress: number;
  simPlaying: boolean;
  onToggleSimPlay: () => void;
  onScrubProgress: (progress: number, day: number) => void;
}

const ROW_H = 34;
const HEADER_H = 32;

export const GanttTimelineView: React.FC<GanttTimelineViewProps> = ({
  constructionPlan,
  dprSchedule,
  simProgress,
  simPlaying,
  onToggleSimPlay,
  onScrubProgress,
}) => {
  const [mode, setMode] = useState<GanttMode>('stages');
  const [zoom, setZoom] = useState<1 | 1.5 | 2>(1);
  const [showCritical, setShowCritical] = useState(true);
  const [showLinks, setShowLinks] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const gantt = useMemo(
    () => buildGanttSchedule(constructionPlan, dprSchedule, simProgress, mode),
    [constructionPlan, dprSchedule, simProgress, mode]
  );

  const selectedBar: GanttBarItem | null = useMemo(() => {
    if (selectedId) {
      const found = gantt.bars.find((b) => b.id === selectedId);
      if (found) return found;
    }
    return (
      gantt.bars.find((b) => b.status === 'in_progress') ??
      gantt.bars[gantt.bars.length - 1] ??
      null
    );
  }, [gantt.bars, selectedId]);

  // Timeline pixel width scales with zoom so users can inspect tightly overlapping days
  const baseTrackWidth = 640;
  const trackWidth = Math.round(baseTrackWidth * zoom);
  const pxPerDay = trackWidth / Math.max(1, gantt.totalDays);

  const tickStep = useMemo(() => {
    const raw = Math.ceil(64 / Math.max(1, pxPerDay));
    if (raw <= 1) return 1;
    if (raw <= 2) return 2;
    if (raw <= 5) return 5;
    if (raw <= 7) return 7;
    if (raw <= 10) return 10;
    if (raw <= 14) return 14;
    if (raw <= 20) return 20;
    return 30;
  }, [pxPerDay]);

  const ticks = useMemo(() => {
    const arr: number[] = [];
    for (let d = 1; d <= gantt.totalDays; d += tickStep) {
      arr.push(d);
    }
    if (arr[arr.length - 1] !== gantt.totalDays) arr.push(gantt.totalDays);
    return arr;
  }, [gantt.totalDays, tickStep]);

  const scrubFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const relX = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const frac = rect.width > 0 ? relX / rect.width : 0;
    const day = Math.max(1, Math.min(gantt.totalDays, Math.round(frac * gantt.totalDays) || 1));
    onScrubProgress(ganttDayToProgress(day, gantt.totalDays), day);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    scrubFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    scrubFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  const playheadLeftPct = Math.max(
    0,
    Math.min(100, (gantt.currentDay / Math.max(1, gantt.totalDays)) * 100)
  );

  const barIndexMap = useMemo(() => {
    const m = new Map<string, number>();
    gantt.bars.forEach((b, i) => m.set(b.id, i));
    return m;
  }, [gantt.bars]);

  const svgHeight = gantt.bars.length * ROW_H;

  return (
    <div
      data-testid="gantt-timeline-view"
      className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm"
    >
      {/* Gantt Toolbar */}
      <div className="px-2.5 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 font-bold text-slate-900 mr-1">
            <Calendar className="w-3.5 h-3.5 text-blue-600" />
            Interactive 4D Gantt
          </span>

          <div className="inline-flex items-center bg-slate-200/80 p-0.5 rounded">
            <button
              type="button"
              data-testid="gantt-mode-stages"
              onClick={() => {
                setMode('stages');
                setSelectedId(null);
              }}
              className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                mode === 'stages'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Stages (8)
            </button>
            <button
              type="button"
              data-testid="gantt-mode-trades"
              onClick={() => {
                setMode('trades');
                setSelectedId(null);
              }}
              className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                mode === 'trades'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Trades (10)
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleSimPlay}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold"
          >
            {simPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            {simPlaying ? 'Pause' : 'Play'}
          </button>

          <span
            data-testid="gantt-current-day-badge"
            className="px-2 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-900 font-mono text-[11px] font-bold"
          >
            Day {gantt.currentDay} / {gantt.totalDays}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowCritical((v) => !v)}
            className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
              showCritical
                ? 'bg-red-50 border-red-300 text-red-700'
                : 'bg-white border-slate-200 text-slate-600'
            }`}
          >
            Critical Path
          </button>
          <button
            type="button"
            onClick={() => setShowLinks((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-semibold ${
              showLinks
                ? 'bg-blue-50 border-blue-300 text-blue-700'
                : 'bg-white border-slate-200 text-slate-600'
            }`}
          >
            <GitBranch className="w-3 h-3" />
            Deps
          </button>
          <div className="inline-flex items-center gap-0.5 bg-white border border-slate-200 rounded p-0.5">
            <button
              type="button"
              aria-label="Zoom out Gantt timeline"
              onClick={() => setZoom((z) => (z === 2 ? 1.5 : 1))}
              className="p-0.5 text-slate-600 hover:bg-slate-100 rounded"
            >
              <ZoomOut className="w-3 h-3" />
            </button>
            <span className="px-1 font-mono text-[10px] text-slate-700">{zoom}x</span>
            <button
              type="button"
              aria-label="Zoom in Gantt timeline"
              onClick={() => setZoom((z) => (z === 1 ? 1.5 : 2))}
              className="p-0.5 text-slate-600 hover:bg-slate-100 rounded"
            >
              <ZoomIn className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Scrollable Split Grid: Sticky Task Names + Scrubbable Chart */}
      <div className="flex overflow-x-auto">
        {/* Left Sticky WBS Column */}
        <div className="w-36 sm:w-52 shrink-0 border-r border-slate-200 bg-white sticky left-0 z-10">
          <div
            className="px-2 flex items-center justify-between bg-slate-100 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wide text-slate-600"
            style={{ height: HEADER_H }}
          >
            <span>{mode === 'stages' ? 'Stage / WBS' : 'Trade Category'}</span>
            <span className="hidden sm:inline font-mono">Dur</span>
          </div>
          {gantt.bars.map((bar) => {
            const isSel = selectedBar?.id === bar.id;
            return (
              <button
                key={bar.id}
                type="button"
                onClick={() => {
                  setSelectedId(bar.id);
                  onScrubProgress(ganttDayToProgress(bar.endDay, gantt.totalDays), bar.endDay);
                }}
                style={{ height: ROW_H }}
                className={`w-full px-2 flex items-center justify-between gap-1.5 border-b border-slate-100 text-left transition-colors ${
                  isSel ? 'bg-blue-50' : 'hover:bg-slate-50'
                }`}
              >
                <div className="min-w-0 flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: bar.colorHex }}
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-slate-900 truncate leading-tight">
                      <span className="font-mono text-[10px] text-slate-500 mr-1">{bar.code}</span>
                      {bar.name}
                    </div>
                  </div>
                </div>
                <span className="hidden sm:inline font-mono text-[10px] text-slate-500 shrink-0">
                  {bar.durationDays}d
                </span>
              </button>
            );
          })}
        </div>

        {/* Right Timeline Track */}
        <div className="flex-1 min-w-0">
          <div style={{ width: trackWidth, minWidth: '100%' }}>
            {/* Scrubbable Day Header */}
            <div
              ref={trackRef}
              data-testid="gantt-scrub-header"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{ height: HEADER_H }}
              title="Click or drag anywhere on the timeline to scrub the 3D simulation"
              className="relative bg-slate-100 border-b border-slate-200 cursor-ew-resize select-none touch-none"
            >
              {ticks.map((day) => {
                const leftPct = ((day - 1) / Math.max(1, gantt.totalDays - 1)) * 100;
                return (
                  <div
                    key={day}
                    style={{ left: `${Math.min(98, leftPct)}%` }}
                    className="absolute top-0 bottom-0 flex flex-col justify-between pointer-events-none"
                  >
                    <span className="text-[9.5px] font-mono text-slate-600 pl-0.5 pt-0.5 whitespace-nowrap">
                      D{day}
                    </span>
                    <span className="w-px h-2 bg-slate-300" />
                  </div>
                );
              })}

              {/* Playhead Handle */}
              <div
                style={{ left: `${playheadLeftPct}%` }}
                className="absolute top-0 bottom-0 -translate-x-1/2 pointer-events-none flex flex-col items-center z-20"
              >
                <div className="w-0 h-0 border-l-[5px] border-r-[5px] border-t-[7px] border-l-transparent border-r-transparent border-t-blue-600" />
                <div className="flex-1 w-0.5 bg-blue-600" />
              </div>
            </div>

            {/* Bars Body */}
            <div className="relative" style={{ height: svgHeight }}>
              {/* Vertical gridlines */}
              {ticks.map((day) => {
                const leftPct = ((day - 1) / Math.max(1, gantt.totalDays - 1)) * 100;
                return (
                  <div
                    key={`gl-${day}`}
                    style={{ left: `${leftPct}%` }}
                    className="absolute inset-y-0 w-px bg-slate-100 pointer-events-none"
                  />
                );
              })}

              {/* Row stripes + interactive bars */}
              {gantt.bars.map((bar, idx) => {
                const leftPct = ((bar.startDay - 1) / Math.max(1, gantt.totalDays)) * 100;
                const widthPct = Math.max(
                  2.5,
                  (bar.durationDays / Math.max(1, gantt.totalDays)) * 100
                );
                const isSel = selectedBar?.id === bar.id;
                const isCrit = showCritical && bar.isCriticalPath;
                return (
                  <div
                    key={bar.id}
                    style={{ height: ROW_H, top: idx * ROW_H }}
                    className={`absolute inset-x-0 border-b border-slate-100 flex items-center ${
                      isSel ? 'bg-blue-50/40' : idx % 2 === 1 ? 'bg-slate-50/40' : ''
                    }`}
                  >
                    <button
                      type="button"
                      data-testid={`gantt-bar-${bar.id}`}
                      onClick={() => {
                        setSelectedId(bar.id);
                        onScrubProgress(
                          ganttDayToProgress(bar.endDay, gantt.totalDays),
                          bar.endDay
                        );
                      }}
                      title={`${bar.name}: Day ${bar.startDay}–${bar.endDay} (${bar.durationDays}d) · ${bar.pctComplete}%`}
                      style={{
                        left: `${leftPct}%`,
                        width: `${widthPct}%`,
                        backgroundColor: `${bar.colorHex}26`,
                        borderColor: isCrit ? '#DC2626' : bar.colorHex,
                      }}
                      className={`relative h-[22px] rounded border overflow-hidden cursor-pointer text-left transition-shadow hover:shadow-md ${
                        isSel ? 'ring-2 ring-blue-500 ring-offset-1' : ''
                      } ${isCrit ? 'border-[1.5px]' : ''}`}
                    >
                      {/* Live progress fill */}
                      <div
                        className="absolute inset-y-0 left-0 transition-all duration-150"
                        style={{
                          width: `${bar.pctComplete}%`,
                          backgroundColor: bar.colorHex,
                        }}
                      />
                      {widthPct >= 14 ? (
                        <span
                          className={`relative z-10 px-1.5 text-[9.5px] font-mono font-bold whitespace-nowrap leading-[20px] block truncate ${
                            bar.pctComplete >= 55 ? 'text-white' : 'text-slate-900'
                          }`}
                        >
                          D{bar.startDay}-{bar.endDay} ({bar.pctComplete}%)
                        </span>
                      ) : widthPct >= 7 ? (
                        <span
                          className={`relative z-10 px-1 text-[9px] font-mono font-bold whitespace-nowrap leading-[20px] block text-center ${
                            bar.pctComplete >= 55 ? 'text-white' : 'text-slate-900'
                          }`}
                        >
                          {bar.durationDays}d
                        </span>
                      ) : null}
                    </button>
                  </div>
                );
              })}

              {/* SVG Dependency Arrows */}
              {showLinks && (
                <svg
                  className="absolute inset-0 pointer-events-none"
                  viewBox={`0 0 ${trackWidth} ${svgHeight}`}
                  preserveAspectRatio="none"
                  width="100%"
                  height="100%"
                >
                  {gantt.links.map((lk) => {
                    const fi = barIndexMap.get(lk.fromId);
                    const ti = barIndexMap.get(lk.toId);
                    if (fi === undefined || ti === undefined) return null;
                    const fromBar = gantt.bars[fi];
                    const toBar = gantt.bars[ti];
                    const x1 =
                      lk.type === 'SS'
                        ? ((fromBar.startDay - 1) / gantt.totalDays) * trackWidth + 8
                        : (fromBar.endDay / gantt.totalDays) * trackWidth;
                    const y1 = fi * ROW_H + ROW_H / 2 + 10;
                    const x2 = ((toBar.startDay - 1) / gantt.totalDays) * trackWidth;
                    const y2 = ti * ROW_H + ROW_H / 2;
                    const midY = (y1 + y2) / 2;
                    const stroke = lk.critical && showCritical ? '#DC2626' : '#64748B';
                    const d =
                      x2 >= x1
                        ? `M ${x1} ${y1 - 10} L ${Math.min(x2, x1 + 8)} ${y1 - 10} L ${Math.min(x2, x1 + 8)} ${y2} L ${x2} ${y2}`
                        : `M ${x1} ${y1} L ${x1} ${midY} L ${Math.max(4, x2 - 6)} ${midY} L ${Math.max(4, x2 - 6)} ${y2} L ${x2} ${y2}`;
                    return (
                      <g key={`${lk.fromId}-${lk.toId}`}>
                        <path
                          d={d}
                          fill="none"
                          stroke={stroke}
                          strokeWidth={lk.critical && showCritical ? 1.25 : 1}
                          strokeDasharray={lk.type === 'SS' ? '3,2' : undefined}
                          opacity={0.55}
                        />
                        <circle cx={x2} cy={y2} r={2} fill={stroke} opacity={0.8} />
                      </g>
                    );
                  })}
                </svg>
              )}

              {/* Live Vertical Playhead Line */}
              <div
                style={{ left: `${playheadLeftPct}%` }}
                className="absolute inset-y-0 w-0.5 bg-blue-600/90 pointer-events-none z-20"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Selected Bar Detail Footer */}
      {selectedBar && (
        <div className="px-2.5 py-2 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 min-w-0">
            <span className="font-bold text-slate-900">
              {selectedBar.code}: {selectedBar.name}
            </span>
            <span className="font-mono text-slate-600">
              D{selectedBar.startDay}–D{selectedBar.endDay} ({selectedBar.durationDays}d)
            </span>
            <span className="text-slate-700">
              Crew: <strong className="font-mono">{selectedBar.crewCount}</strong>
            </span>
            <span className="text-emerald-700 font-mono font-semibold">
              {formatInr(selectedBar.costInr)}
            </span>
            {selectedBar.qtySummary && (
              <span className="font-mono text-indigo-700">{selectedBar.qtySummary}</span>
            )}
            {selectedBar.isCriticalPath && (
              <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 font-semibold text-[10px]">
                Critical Path
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() =>
                onScrubProgress(
                  ganttDayToProgress(selectedBar.startDay, gantt.totalDays),
                  selectedBar.startDay
                )
              }
              className="px-2 py-0.5 bg-white hover:bg-slate-100 border border-slate-300 rounded text-[10px] font-semibold text-slate-700"
            >
              Jump Start
            </button>
            <button
              type="button"
              onClick={() =>
                onScrubProgress(
                  ganttDayToProgress(selectedBar.endDay, gantt.totalDays),
                  selectedBar.endDay
                )
              }
              className="px-2 py-0.5 bg-blue-600 hover:bg-blue-700 rounded text-[10px] font-semibold text-white"
            >
              Jump Complete
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
