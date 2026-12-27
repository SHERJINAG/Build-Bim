import type {
  BbsRow,
  BimProject,
  BoqItem,
  ConstructionPlan,
  QuantityItem,
} from './types';

export type WorkCategoryId =
  | 'earthwork'
  | 'foundation'
  | 'formwork'
  | 'rebar'
  | 'rcc_structure'
  | 'masonry'
  | 'plastering'
  | 'tiling'
  | 'mep'
  | 'finishing';

export interface WorkCategoryMeta {
  id: WorkCategoryId;
  label: string;
  shortLabel: string;
  colorHex: string;
  badgeClass: string;
  barClass: string;
  defaultUnit: string;
  tradeLabel: string;
  productivityPerSkilledDay: number;
  helperRatio: number; // helpers per skilled worker
  materialHint: (qty: number) => string;
}

export const WORK_CATEGORIES: WorkCategoryMeta[] = [
  {
    id: 'earthwork',
    label: 'Earthwork & Excavation',
    shortLabel: 'Earthwork',
    colorHex: '#92400E',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
    barClass: 'bg-amber-700',
    defaultUnit: 'm³',
    tradeLabel: 'Excavation Gang',
    productivityPerSkilledDay: 14,
    helperRatio: 2,
    materialHint: (q) => `${Math.ceil(q * 0.08)} diesel L · shoring props`,
  },
  {
    id: 'foundation',
    label: 'PCC & Footing Concrete',
    shortLabel: 'Foundation',
    colorHex: '#475569',
    badgeClass: 'bg-slate-200 text-slate-900 border-slate-300',
    barClass: 'bg-slate-600',
    defaultUnit: 'm³',
    tradeLabel: 'Foundation Masons',
    productivityPerSkilledDay: 2.2,
    helperRatio: 1.5,
    materialHint: (q) => `${Math.ceil(q * 7.2)} cement bags · ${(q * 0.85).toFixed(1)}m³ agg`,
  },
  {
    id: 'formwork',
    label: 'Shuttering & Formwork',
    shortLabel: 'Formwork',
    colorHex: '#D97706',
    badgeClass: 'bg-yellow-100 text-yellow-900 border-yellow-300',
    barClass: 'bg-amber-500',
    defaultUnit: 'm²',
    tradeLabel: 'Centering Carpenters',
    productivityPerSkilledDay: 9.5,
    helperRatio: 1,
    materialHint: (q) => `${Math.ceil(q / 3.0)} ply sheets · Acro props`,
  },
  {
    id: 'rebar',
    label: 'TMT Rebar Bending & Tying',
    shortLabel: 'Rebar Steel',
    colorHex: '#B91C1C',
    badgeClass: 'bg-red-100 text-red-900 border-red-300',
    barClass: 'bg-red-700',
    defaultUnit: 'kg',
    tradeLabel: 'Bar Benders',
    productivityPerSkilledDay: 145,
    helperRatio: 0.75,
    materialHint: (q) => `${(q / 1000).toFixed(2)} MT TMT · ${Math.max(1, Math.ceil(q / 120))} kg binding wire`,
  },
  {
    id: 'rcc_structure',
    label: 'RCC Columns, Beams & Slabs',
    shortLabel: 'RCC Pour',
    colorHex: '#0369A1',
    badgeClass: 'bg-sky-100 text-sky-900 border-sky-300',
    barClass: 'bg-sky-700',
    defaultUnit: 'm³',
    tradeLabel: 'Concrete Masons',
    productivityPerSkilledDay: 3.1,
    helperRatio: 1.8,
    materialHint: (q) => `${Math.ceil(q * 7.8)} cement bags · ${(q / 6).toFixed(1)} RMC mixers`,
  },
  {
    id: 'masonry',
    label: 'Brick / Block / Aerocon Masonry',
    shortLabel: 'Masonry',
    colorHex: '#C2410C',
    badgeClass: 'bg-orange-100 text-orange-900 border-orange-300',
    barClass: 'bg-orange-600',
    defaultUnit: 'm³',
    tradeLabel: 'Brick Masons',
    productivityPerSkilledDay: 1.35,
    helperRatio: 1.25,
    materialHint: (q) => `${Math.ceil(q * 1.65)} cement bags · ${Math.ceil(q * 68)} blocks`,
  },
  {
    id: 'plastering',
    label: 'Internal & External Plastering',
    shortLabel: 'Plastering',
    colorHex: '#0F766E',
    badgeClass: 'bg-teal-100 text-teal-900 border-teal-300',
    barClass: 'bg-teal-600',
    defaultUnit: 'm²',
    tradeLabel: 'Plaster Masons',
    productivityPerSkilledDay: 12.5,
    helperRatio: 1,
    materialHint: (q) => `${Math.ceil(q * 0.22)} cement bags · ${(q * 0.018).toFixed(2)}m³ P-sand`,
  },
  {
    id: 'tiling',
    label: 'Floor Vitrified & Wall Dado Tiling',
    shortLabel: 'Tiling',
    colorHex: '#4F46E5',
    badgeClass: 'bg-indigo-100 text-indigo-900 border-indigo-300',
    barClass: 'bg-indigo-600',
    defaultUnit: 'm²',
    tradeLabel: 'Tile Layers',
    productivityPerSkilledDay: 9.2,
    helperRatio: 1,
    materialHint: (q) => `${Math.ceil(q * 10.764 * 1.05)} sq.ft tiles · ${Math.ceil(q * 0.25)} adhesive bags`,
  },
  {
    id: 'mep',
    label: 'Plumbing, Electrical & HVAC',
    shortLabel: 'MEP Services',
    colorHex: '#7C3AED',
    badgeClass: 'bg-violet-100 text-violet-900 border-violet-300',
    barClass: 'bg-violet-600',
    defaultUnit: 'm',
    tradeLabel: 'MEP Technicians',
    productivityPerSkilledDay: 16,
    helperRatio: 0.65,
    materialHint: (q) => `${Math.ceil(q)} m pipes/conduits · fittings & clamps`,
  },
  {
    id: 'finishing',
    label: 'Putty, Painting & Handover',
    shortLabel: 'Painting/Finish',
    colorHex: '#059669',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    barClass: 'bg-emerald-600',
    defaultUnit: 'm²',
    tradeLabel: 'Painters & Fitters',
    productivityPerSkilledDay: 24,
    helperRatio: 0.5,
    materialHint: (q) => `${(q * 0.24).toFixed(1)} L emulsion · ${Math.ceil(q * 0.08)} kg putty`,
  },
];

export interface WorkCategorySummary {
  categoryId: WorkCategoryId;
  label: string;
  shortLabel: string;
  colorHex: string;
  unit: string;
  totalQty: number;
  startDay: number;
  endDay: number;
  durationDays: number;
  avgSkilledPerDay: number;
  avgHelpersPerDay: number;
  totalManDays: number;
  totalCostInr: number;
  stageRef: number;
}

export interface DailyWorkLine {
  categoryId: WorkCategoryId;
  categoryLabel: string;
  shortLabel: string;
  colorHex: string;
  tradeLabel: string;
  unit: string;
  skilledCount: number;
  helperCount: number;
  totalLabour: number;
  qtyCompletedToday: number;
  cumulativeQty: number;
  targetQty: number;
  pctComplete: number;
  costTodayInr: number;
  materialConsumedNote: string;
}

export interface DailyDprReport {
  day: number;
  totalDays: number;
  progressPct: number;
  totalLabourOnSite: number;
  skilledTotal: number;
  helperTotal: number;
  totalCostTodayInr: number;
  cumulativeCostInr: number;
  workLines: DailyWorkLine[];
}

export interface WorkWiseDprSchedule {
  totalDays: number;
  categories: WorkCategorySummary[];
  days: DailyDprReport[];
  totalManDays: number;
  peakDailyLabour: number;
  totalCostInr: number;
}

function qVal(quantities: QuantityItem[], id: string): number {
  return quantities.find((q) => q.id === id)?.metricQty ?? 0;
}

function boqCostByPrefixes(boq: BoqItem[], matcher: (b: BoqItem) => boolean): number {
  return boq.filter(matcher).reduce((s, b) => s + b.amountInr, 0);
}

/**
 * Generates an exact, work-wise, day-by-day Daily Progress Report (DPR) schedule
 * covering Earthwork, Foundation, Formwork, Rebar, RCC, Masonry, Plastering,
 * Tiling, MEP, and Painting/Finishing — never lumped into a single blob!
 */
export function buildWorkWiseDprSchedule(
  quantities: QuantityItem[],
  bbs: BbsRow[],
  boq: BoqItem[],
  plan: ConstructionPlan
): WorkWiseDprSchedule {
  const totalDays = Math.max(14, plan.totalDurationDays);
  const stageWindow = (stageNo: number): [number, number] => {
    const found = plan.stages.find((s) => s.stage === stageNo);
    if (found) return [found.startDay, found.endDay];
    const start = Math.max(1, Math.round(((stageNo - 1) / 8) * totalDays) + 1);
    const end = Math.max(start + 1, Math.round((stageNo / 8) * totalDays));
    return [start, Math.min(totalDays, end)];
  };

  const [s1Start, s1End] = stageWindow(1);
  const [s2Start, s2End] = stageWindow(2);
  const [s3Start, s3End] = stageWindow(3);
  const [s4Start, s4End] = stageWindow(4);
  const [s5Start, s5End] = stageWindow(5);
  const [s6Start, s6End] = stageWindow(6);
  const [s7Start, s7End] = stageWindow(7);
  const [s8Start, s8End] = stageWindow(8);

  const excVol = Math.max(1, qVal(quantities, 'Q-EXC'));
  const fndVol = Math.max(1, qVal(quantities, 'Q-PCC') + qVal(quantities, 'Q-FTG'));
  const frmArea = Math.max(1, qVal(quantities, 'Q-FRM') + qVal(quantities, 'Q-COL-FRM'));
  const steelKg = Math.max(100, bbs.reduce((s, r) => s + r.totalWeightKg, 0));
  const rccVol = Math.max(
    1,
    qVal(quantities, 'Q-COL') +
      qVal(quantities, 'Q-BM') +
      qVal(quantities, 'Q-SLB') +
      qVal(quantities, 'Q-STR')
  );
  const msnVol = Math.max(1, qVal(quantities, 'Q-MSN') + qVal(quantities, 'Q-AER') * 0.15);
  const plasterArea = Math.max(
    12,
    qVal(quantities, 'Q-PLS') + qVal(quantities, 'Q-PLS-CEIL')
  );
  const tilingArea = Math.max(
    10,
    qVal(quantities, 'Q-FLR') + qVal(quantities, 'Q-DADO') + qVal(quantities, 'Q-TIL-SKR') * 0.15
  );
  const mepLen = Math.max(
    15,
    qVal(quantities, 'Q-PLM-S') +
      qVal(quantities, 'Q-PLM-D') +
      qVal(quantities, 'Q-ELC-C') +
      qVal(quantities, 'Q-HVC-D') * 1.2
  );
  const paintArea = Math.max(15, qVal(quantities, 'Q-PNT'));

  // Partition Stage 7 so Plastering -> Tiling -> Painting run in realistic overlapping waves
  const s7Span = Math.max(6, s7End - s7Start + 1);
  const plasterStart = Math.max(s5Start + Math.floor((s5End - s5Start) * 0.55), s7Start - 3);
  const plasterEnd = Math.min(totalDays, plasterStart + Math.max(4, Math.ceil(s7Span * 0.58)));
  const tilingStart = Math.min(totalDays - 1, plasterStart + Math.max(2, Math.floor(s7Span * 0.30)));
  const tilingEnd = Math.min(totalDays, Math.max(tilingStart + 3, plasterEnd + Math.ceil(s7Span * 0.35)));
  const finishStart = Math.min(totalDays - 1, tilingStart + Math.max(2, Math.floor(s7Span * 0.28)));
  const finishEnd = Math.max(finishStart + 2, s8End);

  const qtyByCat: Record<WorkCategoryId, number> = {
    earthwork: Number(excVol.toFixed(2)),
    foundation: Number(fndVol.toFixed(2)),
    formwork: Number(frmArea.toFixed(2)),
    rebar: Number(steelKg.toFixed(1)),
    rcc_structure: Number(rccVol.toFixed(2)),
    masonry: Number(msnVol.toFixed(2)),
    plastering: Number(plasterArea.toFixed(2)),
    tiling: Number(tilingArea.toFixed(2)),
    mep: Number(mepLen.toFixed(2)),
    finishing: Number(paintArea.toFixed(2)),
  };

  const windowByCat: Record<WorkCategoryId, [number, number, number]> = {
    earthwork: [s1Start, s1End, 1],
    foundation: [s2Start, s2End, 2],
    formwork: [s3Start, s4End, 3],
    rebar: [Math.max(s2Start + 1, s2Start), s4End, 3],
    rcc_structure: [s3Start, s4End, 4],
    masonry: [s5Start, s5End, 5],
    plastering: [plasterStart, plasterEnd, 7],
    tiling: [tilingStart, tilingEnd, 7],
    mep: [s6Start, s6End, 6],
    finishing: [finishStart, finishEnd, 8],
  };

  const costByCat: Record<WorkCategoryId, number> = {
    earthwork: boqCostByPrefixes(boq, (b) => b.description.toLowerCase().includes('excavation')),
    foundation: boqCostByPrefixes(
      boq,
      (b) => b.description.toLowerCase().includes('pcc') || b.description.toLowerCase().includes('footing')
    ),
    formwork: boqCostByPrefixes(
      boq,
      (b) =>
        b.description.toLowerCase().includes('shuttering') ||
        b.description.toLowerCase().includes('formwork') ||
        b.description.toLowerCase().includes('scaffolding')
    ),
    rebar: boqCostByPrefixes(
      boq,
      (b) => b.description.toLowerCase().includes('tmt') || b.description.toLowerCase().includes('reinforcement')
    ),
    rcc_structure: boqCostByPrefixes(
      boq,
      (b) =>
        (b.description.toLowerCase().includes('rcc') || b.description.toLowerCase().includes('pouring')) &&
        !b.description.toLowerCase().includes('footing') &&
        !b.description.toLowerCase().includes('septic')
    ),
    masonry: boqCostByPrefixes(
      boq,
      (b) => b.description.toLowerCase().includes('masonry') || b.description.toLowerCase().includes('aerocon')
    ),
    plastering: boqCostByPrefixes(boq, (b) => b.description.toLowerCase().includes('plaster')),
    tiling: boqCostByPrefixes(
      boq,
      (b) =>
        b.description.toLowerCase().includes('tile') ||
        b.description.toLowerCase().includes('dado') ||
        b.description.toLowerCase().includes('skirting') ||
        b.description.toLowerCase().includes('epoxy')
    ),
    mep: boqCostByPrefixes(
      boq,
      (b) => b.section.toLowerCase().includes('mep') || b.description.toLowerCase().includes('pipe') || b.description.toLowerCase().includes('conduit')
    ),
    finishing: boqCostByPrefixes(
      boq,
      (b) =>
        b.description.toLowerCase().includes('paint') ||
        b.description.toLowerCase().includes('door') ||
        b.description.toLowerCase().includes('window') ||
        b.description.toLowerCase().includes('handrail')
    ),
  };

  // Precompute daily weight curve (mild bell ramp-up / ramp-down) per category
  const catDailyQty: Record<WorkCategoryId, number[]> = {} as Record<WorkCategoryId, number[]>;
  const catCumQty: Record<WorkCategoryId, number> = {} as Record<WorkCategoryId, number>;
  const categories: WorkCategorySummary[] = [];

  for (const meta of WORK_CATEGORIES) {
    const [rawStart, rawEnd, stageRef] = windowByCat[meta.id];
    const startDay = Math.max(1, Math.min(totalDays, rawStart));
    const endDay = Math.max(startDay, Math.min(totalDays, rawEnd));
    const dur = endDay - startDay + 1;
    const totalQty = qtyByCat[meta.id];

    const weights: number[] = [];
    for (let i = 0; i < dur; i++) {
      const t = dur === 1 ? 0.5 : i / (dur - 1);
      // Slight mid-phase peak: 0.75 at ends -> 1.25 at peak
      weights.push(0.75 + 0.5 * Math.sin(t * Math.PI));
    }
    const wSum = weights.reduce((a, b) => a + b, 0);

    const arr: number[] = new Array(totalDays).fill(0);
    let allocated = 0;
    for (let i = 0; i < dur; i++) {
      const dIdx = startDay - 1 + i;
      const isLast = i === dur - 1;
      const qDay = isLast
        ? Math.max(0, Number((totalQty - allocated).toFixed(2)))
        : Number(((totalQty * weights[i]) / wSum).toFixed(2));
      arr[dIdx] = qDay;
      allocated += qDay;
    }

    catDailyQty[meta.id] = arr;
    catCumQty[meta.id] = 0;

    let sumSkilled = 0;
    let sumHelpers = 0;
    for (let i = 0; i < dur; i++) {
      const qDay = arr[startDay - 1 + i];
      const sk = Math.max(1, Math.ceil(qDay / meta.productivityPerSkilledDay));
      const hl = Math.max(1, Math.ceil(sk * meta.helperRatio));
      sumSkilled += sk;
      sumHelpers += hl;
    }

    categories.push({
      categoryId: meta.id,
      label: meta.label,
      shortLabel: meta.shortLabel,
      colorHex: meta.colorHex,
      unit: meta.defaultUnit,
      totalQty,
      startDay,
      endDay,
      durationDays: dur,
      avgSkilledPerDay: Number((sumSkilled / dur).toFixed(1)),
      avgHelpersPerDay: Number((sumHelpers / dur).toFixed(1)),
      totalManDays: sumSkilled + sumHelpers,
      totalCostInr: Math.max(0, costByCat[meta.id]),
      stageRef,
    });
  }

  // Assemble every single day's separate work-wise DPR report
  const days: DailyDprReport[] = [];
  let cumulativeCost = 0;
  let peakDailyLabour = 0;
  let totalManDays = 0;

  for (let day = 1; day <= totalDays; day++) {
    const workLines: DailyWorkLine[] = [];
    let skilledTotal = 0;
    let helperTotal = 0;
    let totalCostTodayInr = 0;

    for (const meta of WORK_CATEGORIES) {
      const qToday = catDailyQty[meta.id][day - 1];
      if (qToday <= 0) continue;

      catCumQty[meta.id] = Math.min(qtyByCat[meta.id], Number((catCumQty[meta.id] + qToday).toFixed(2)));
      const target = qtyByCat[meta.id];
      const pct = target > 0 ? Math.min(100, Math.round((catCumQty[meta.id] / target) * 100)) : 100;

      const skilled = Math.max(1, Math.ceil(qToday / meta.productivityPerSkilledDay));
      const helpers = Math.max(1, Math.ceil(skilled * meta.helperRatio));
      const totalLab = skilled + helpers;
      const costToday =
        target > 0 ? Math.round((qToday / target) * Math.max(0, costByCat[meta.id])) : 0;

      skilledTotal += skilled;
      helperTotal += helpers;
      totalCostTodayInr += costToday;

      workLines.push({
        categoryId: meta.id,
        categoryLabel: meta.label,
        shortLabel: meta.shortLabel,
        colorHex: meta.colorHex,
        tradeLabel: meta.tradeLabel,
        unit: meta.defaultUnit,
        skilledCount: skilled,
        helperCount: helpers,
        totalLabour: totalLab,
        qtyCompletedToday: qToday,
        cumulativeQty: catCumQty[meta.id],
        targetQty: target,
        pctComplete: pct,
        costTodayInr: costToday,
        materialConsumedNote: meta.materialHint(qToday),
      });
    }

    const totalLabDay = skilledTotal + helperTotal;
    cumulativeCost += totalCostTodayInr;
    peakDailyLabour = Math.max(peakDailyLabour, totalLabDay);
    totalManDays += totalLabDay;

    days.push({
      day,
      totalDays,
      progressPct: Math.round((day / totalDays) * 100),
      totalLabourOnSite: totalLabDay,
      skilledTotal,
      helperTotal,
      totalCostTodayInr,
      cumulativeCostInr: cumulativeCost,
      workLines,
    });
  }

  return {
    totalDays,
    categories,
    days,
    totalManDays,
    peakDailyLabour,
    totalCostInr: cumulativeCost,
  };
}

export function getDprForSimProgress(
  schedule: WorkWiseDprSchedule,
  simProgress: number
): DailyDprReport {
  const clamped = Math.max(0, Math.min(100, simProgress));
  const day = Math.max(1, Math.min(schedule.totalDays, Math.round((clamped / 100) * schedule.totalDays) || 1));
  return schedule.days[day - 1] ?? schedule.days[0];
}

export function formatDprCsv(schedule: WorkWiseDprSchedule): string {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const header = [
    'Day',
    'Work Category',
    'Trade',
    'Skilled Nos',
    'Helpers Nos',
    'Total Labour',
    'Completed Today',
    'Unit',
    'Cumulative Qty',
    'Target Qty',
    '% Done',
    'Daily Cost (INR)',
    'Material Used',
  ];
  const rows: Array<Array<string | number>> = [];
  for (const d of schedule.days) {
    for (const w of d.workLines) {
      rows.push([
        `Day ${d.day}`,
        w.categoryLabel,
        w.tradeLabel,
        w.skilledCount,
        w.helperCount,
        w.totalLabour,
        w.qtyCompletedToday,
        w.unit,
        w.cumulativeQty,
        w.targetQty,
        w.pctComplete,
        w.costTodayInr,
        w.materialConsumedNote,
      ]);
    }
  }
  return [header.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
}

// ── Room-by-Room Budget Allocation (for Client Presentation Snapshot) ────────

export interface RoomBudgetRow {
  roomId: string;
  roomName: string;
  floorLevel: number;
  areaSqm: number;
  areaSqft: number;
  floorFinish: string;
  weightFactor: number;
  allocatedBudgetInr: number;
  ratePerSqftInr: number;
}

export function computeRoomBudgets(project: BimProject, boq: BoqItem[]): RoomBudgetRow[] {
  const totalBoq = boq.reduce((s, b) => s + b.amountInr, 0);
  const rooms = project.rooms.filter((r) => !r.isVoid);
  if (rooms.length === 0) return [];

  const weightForRoom = (name: string): number => {
    const n = name.toLowerCase();
    if (n.includes('kitchen')) return 1.55;
    if (n.includes('toilet') || n.includes('bath')) return 1.45;
    if (n.includes('icu') || n.includes('ot') || n.includes('x-ray') || n.includes('scanner')) return 1.85;
    if (n.includes('machine') || n.includes('production')) return 1.4;
    if (n.includes('living') || n.includes('reception') || n.includes('lobby')) return 1.15;
    if (n.includes('parking') || n.includes('balcony') || n.includes('corridor')) return 0.65;
    return 1.0;
  };

  const rawWeights = rooms.map((r) => {
    const area = Math.max(2, r.width * r.depth);
    const w = weightForRoom(r.name);
    return area * w;
  });
  const totalW = rawWeights.reduce((a, b) => a + b, 0) || 1;

  let running = 0;
  return rooms.map((r, idx) => {
    const areaSqm = Number((r.width * r.depth).toFixed(1));
    const areaSqft = Math.round(areaSqm * 10.7639);
    const w = weightForRoom(r.name);
    const isLast = idx === rooms.length - 1;
    const allocated = isLast
      ? Math.max(0, totalBoq - running)
      : Math.round((rawWeights[idx] / totalW) * totalBoq);
    running += allocated;
    return {
      roomId: r.id,
      roomName: r.name,
      floorLevel: r.floorLevel,
      areaSqm,
      areaSqft,
      floorFinish: r.floorFinish,
      weightFactor: w,
      allocatedBudgetInr: allocated,
      ratePerSqftInr: areaSqft > 0 ? Math.round(allocated / areaSqft) : 0,
    };
  });
}
