import { SIMULATION_STAGES, type ConstructionPlan } from './types';
import { WORK_CATEGORIES, type WorkWiseDprSchedule } from './workDprEngine';

export type GanttMode = 'stages' | 'trades';

export interface GanttBarItem {
  id: string;
  code: string;
  name: string;
  subtitle: string;
  startDay: number;
  endDay: number;
  durationDays: number;
  pctComplete: number; // 0..100 based on current sim day
  status: 'not_started' | 'in_progress' | 'completed';
  isCriticalPath: boolean;
  colorHex: string;
  crewCount: number;
  costInr: number;
  qtySummary?: string;
  predecessors: string[];
  deliverables?: string;
  stageNum?: number;
}

export interface GanttDependencyLink {
  fromId: string;
  toId: string;
  type: 'FS' | 'SS';
  critical: boolean;
}

export interface GanttScheduleData {
  mode: GanttMode;
  totalDays: number;
  currentDay: number;
  bars: GanttBarItem[];
  links: GanttDependencyLink[];
}

const STAGE_COLORS: Record<number, string> = {
  1: '#92400E',
  2: '#475569',
  3: '#0369A1',
  4: '#1D4ED8',
  5: '#C2410C',
  6: '#7C3AED',
  7: '#0F766E',
  8: '#059669',
};

export function progressToGanttDay(simProgress: number, totalDays: number): number {
  const safeTotal = Math.max(1, totalDays);
  const clamped = Math.max(0, Math.min(100, simProgress));
  if (clamped <= 0) return 1;
  return Math.max(1, Math.min(safeTotal, Math.round((clamped / 100) * safeTotal)));
}

export function ganttDayToProgress(day: number, totalDays: number): number {
  const safeTotal = Math.max(1, totalDays);
  const clamped = Math.max(1, Math.min(safeTotal, day));
  return Math.max(1, Math.min(100, Number(((clamped / safeTotal) * 100).toFixed(1))));
}

/**
 * Builds a synchronized Gantt schedule for either the 8 construction stages
 * (with critical-path and FS/SS dependency links) or all 10 trade categories
 * (including Plastering & Tiling split out separately).
 */
export function buildGanttSchedule(
  plan: ConstructionPlan,
  dprSchedule: WorkWiseDprSchedule,
  simProgress: number,
  mode: GanttMode
): GanttScheduleData {
  const totalDays = Math.max(
    1,
    mode === 'stages'
      ? plan.totalDurationDays
      : Math.max(plan.totalDurationDays, dprSchedule.totalDays)
  );
  const currentDay = progressToGanttDay(simProgress, totalDays);

  const calcPct = (start: number, end: number): { pct: number; status: GanttBarItem['status'] } => {
    if (currentDay < start || simProgress <= 1) {
      if (currentDay === 1 && start === 1 && simProgress >= 1) {
        return { pct: Math.min(100, Math.round((1 / Math.max(1, end - start + 1)) * 100)), status: 'in_progress' };
      }
      return { pct: 0, status: 'not_started' };
    }
    if (currentDay >= end || simProgress >= 99.5) return { pct: 100, status: 'completed' };
    const span = Math.max(1, end - start + 1);
    const elapsed = Math.max(0, currentDay - start + 1);
    return { pct: Math.max(1, Math.min(99, Math.round((elapsed / span) * 100))), status: 'in_progress' };
  };

  if (mode === 'stages') {
    // Critical path: trace backwards from the stage with the latest endDay
    const sorted = [...plan.stages].sort((a, b) => a.stage - b.stage);
    const critIds = new Set<string>(['S1', 'S2', 'S3', 'S4', 'S5', 'S7', 'S8']);
    if (sorted.length > 0) {
      const s6 = sorted.find((s) => s.stage === 6);
      const s7 = sorted.find((s) => s.stage === 7);
      if (s6 && s7 && s6.endDay > s7.startDay + 3) {
        critIds.add('S6');
      }
    }

    const bars: GanttBarItem[] = sorted.map((st) => {
      const meta = SIMULATION_STAGES.find((m) => m.stage === st.stage);
      const { pct, status } = calcPct(st.startDay, st.endDay);
      const id = `S${st.stage}`;
      const preds = st.stage <= 1 ? [] : [`S${st.stage - 1}`];
      if (st.stage === 7) preds.push('S5');

      return {
        id,
        code: id,
        name: st.stageName,
        subtitle: meta?.name ?? st.activity,
        startDay: st.startDay,
        endDay: st.endDay,
        durationDays: st.durationDays,
        pctComplete: pct,
        status,
        isCriticalPath: critIds.has(id),
        colorHex: STAGE_COLORS[st.stage] ?? '#2563EB',
        crewCount: st.crewHeadcount,
        costInr: st.totalCostInr,
        predecessors: st.predecessor ? [st.predecessor] : preds,
        deliverables: st.deliverables,
        stageNum: st.stage,
      };
    });

    const links: GanttDependencyLink[] = [];
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1];
      const cur = sorted[i];
      const type: 'FS' | 'SS' = cur.startDay <= prev.endDay ? 'SS' : 'FS';
      links.push({
        fromId: `S${prev.stage}`,
        toId: `S${cur.stage}`,
        type,
        critical: critIds.has(`S${prev.stage}`) && critIds.has(`S${cur.stage}`),
      });
    }

    return { mode, totalDays, currentDay, bars, links };
  }

  // Trade-level Gantt mode (all 10 work categories)
  const bars: GanttBarItem[] = dprSchedule.categories.map((cat, idx) => {
    const { pct, status } = calcPct(cat.startDay, cat.endDay);
    const id = `T-${cat.categoryId}`;
    const prev = idx > 0 ? dprSchedule.categories[idx - 1] : null;
    const isCrit =
      cat.categoryId === 'earthwork' ||
      cat.categoryId === 'foundation' ||
      cat.categoryId === 'rcc_structure' ||
      cat.categoryId === 'masonry' ||
      cat.categoryId === 'plastering' ||
      cat.categoryId === 'finishing';

    const catMeta = WORK_CATEGORIES.find((m) => m.id === cat.categoryId);
    return {
      id,
      code: `W${idx + 1}`,
      name: cat.label,
      subtitle: catMeta?.tradeLabel ?? cat.shortLabel,
      startDay: cat.startDay,
      endDay: cat.endDay,
      durationDays: cat.durationDays,
      pctComplete: pct,
      status,
      isCriticalPath: isCrit,
      colorHex: cat.colorHex,
      crewCount: Math.max(1, Math.round(cat.avgSkilledPerDay + cat.avgHelpersPerDay)),
      costInr: cat.totalCostInr,
      qtySummary: `${cat.totalQty.toFixed(1)} ${cat.unit}`,
      predecessors: prev ? [prev.shortLabel] : ['Permit Approved'],
    };
  });

  const links: GanttDependencyLink[] = [];
  for (let i = 1; i < bars.length; i++) {
    links.push({
      fromId: bars[i - 1].id,
      toId: bars[i].id,
      type: bars[i].startDay <= bars[i - 1].endDay ? 'SS' : 'FS',
      critical: bars[i - 1].isCriticalPath && bars[i].isCriticalPath,
    });
  }

  return { mode, totalDays, currentDay, bars, links };
}
