import type {
  BbsRow,
  BimProject,
  BoqItem,
  ConstructionPlan,
  ConstructionStageTask,
  LabourRoleRequirement,
  MaterialScheduleItem,
  QuantityItem,
  UpgradeSuggestion,
} from './types';

function qMetric(quantities: QuantityItem[], id: string): number {
  return quantities.find((q) => q.id === id)?.metricQty ?? 0;
}

function boqCostByIds(boq: BoqItem[], descriptions: string[]): { mat: number; lab: number } {
  let mat = 0;
  let lab = 0;
  for (const row of boq) {
    if (descriptions.some((d) => row.description.toLowerCase().includes(d.toLowerCase()))) {
      mat += row.materialAmountInr;
      lab += row.labourAmountInr;
    }
  }
  return { mat, lab };
}

export function extractConstructionPlan(
  project: BimProject,
  quantities: QuantityItem[],
  bbs: BbsRow[],
  boq: BoqItem[]
): ConstructionPlan {
  const { spec } = project;
  const isIndustrial = spec.buildingType === 'Industrial Facility' || spec.buildingType === 'Commercial Complex';

  const excVol = qMetric(quantities, 'Q-EXC');
  const pccVol = qMetric(quantities, 'Q-PCC');
  const ftgVol = qMetric(quantities, 'Q-FTG');
  const pilVol = qMetric(quantities, 'Q-PIL');
  const colVol = qMetric(quantities, 'Q-COL');
  const bmVol = qMetric(quantities, 'Q-BM');
  const slbVol = qMetric(quantities, 'Q-SLB');
  const strVol = qMetric(quantities, 'Q-STR');
  const msnVol = qMetric(quantities, 'Q-MSN');
  const aerArea = qMetric(quantities, 'Q-AER');
  const plsArea = qMetric(quantities, 'Q-PLS') + qMetric(quantities, 'Q-PLS-CEIL');
  const pntArea = qMetric(quantities, 'Q-PNT');
  const flrArea = qMetric(quantities, 'Q-FLR');
  const dadoArea = qMetric(quantities, 'Q-DADO');
  const doorNos = qMetric(quantities, 'Q-DOR');
  const winNos = qMetric(quantities, 'Q-WIN');
  const shtArea = qMetric(quantities, 'Q-SHT');
  const plmSupplyM = qMetric(quantities, 'Q-PLM-S');
  const plmDrainM = qMetric(quantities, 'Q-PLM-D');
  const elcConduitM = qMetric(quantities, 'Q-ELC-C');
  const elcWireM = qMetric(quantities, 'Q-ELC-W');
  const hvcDuctM2 = qMetric(quantities, 'Q-HVC-D');
  const steelKg = bbs.reduce((s, r) => s + r.totalWeightKg, 0);

  // Map every BOQ line cleanly into one of the 8 construction stages so total project cost sums identically
  const stageBuckets: Record<number, { mat: number; lab: number }> = {
    1: { mat: 0, lab: 0 },
    2: { mat: 0, lab: 0 },
    3: { mat: 0, lab: 0 },
    4: { mat: 0, lab: 0 },
    5: { mat: 0, lab: 0 },
    6: { mat: 0, lab: 0 },
    7: { mat: 0, lab: 0 },
    8: { mat: 0, lab: 0 },
  };

  for (const row of boq) {
    const desc = row.description.toLowerCase();
    let st = 7;
    if (desc.includes('excavation')) st = 1;
    else if (desc.includes('pcc') || ((desc.includes('footing') || desc.includes('pile')) && !desc.includes('shuttering'))) st = 2;
    else if (desc.includes('shuttering') || desc.includes('formwork')) st = 3;
    else if (desc.includes('slab concrete pouring')) st = 4;
    else if (desc.includes('scaffolding')) st = 5;
    else if (desc.includes('column') || desc.includes('beam')) st = 3;
    else if (desc.includes('handrail') || desc.includes('railing') || desc.includes('reception') || desc.includes('fridge') || desc.includes('washing')) st = 7;
    else if (desc.includes('slab') || desc.includes('staircase') || desc.includes('reinforcement') || desc.includes('tmt')) st = 4;
    else if (desc.includes('peb') || desc.includes('z-purlin') || desc.includes('galvalume')) st = 5;
    else if (desc.includes('campus') || desc.includes('canteen & mess') || desc.includes('hostel')) st = 8;
    else if (desc.includes('masonry') || desc.includes('aerocon') || desc.includes('door') || desc.includes('shutter') || desc.includes('window')) st = 5;
    else if (desc.includes('cpvc') || desc.includes('swr') || desc.includes('conduit') || desc.includes('wiring') || desc.includes('duct') || desc.includes('wcs') || desc.includes('distribution') || desc.includes('septic') || desc.includes('borewell') || desc.includes('tap') || desc.includes('tube light') || desc.includes('meter board') || desc.includes('water motor') || desc.includes('eb ')) st = 6;
    else if (desc.includes('plaster') || desc.includes('painting') || desc.includes('tile') || desc.includes('skirting') || desc.includes('dado') || desc.includes('epox') || desc.includes('modular') || desc.includes('chairs') || desc.includes('tv') || desc.includes('wall-mounted') || desc.includes('shelves') || desc.includes('gypsum') || desc.includes('machinery') || desc.includes('x-ray') || desc.includes('ac units')) st = 7;
    else if (desc.includes('nameplate') || desc.includes('signboard')) st = 8;
    else st = 8;

    // Split RCC structural/steel proportionally between Ground RCC (Stage 3) & Superstructure (Stage 4)
    if (st === 3 || st === 4) {
      const groundShare = Math.min(0.55, 1 / Math.max(1, spec.floorsCount));
      const gMat = Math.round(row.materialAmountInr * groundShare);
      const gLab = Math.round(row.labourAmountInr * groundShare);
      stageBuckets[3].mat += gMat;
      stageBuckets[3].lab += gLab;
      stageBuckets[4].mat += row.materialAmountInr - gMat;
      stageBuckets[4].lab += row.labourAmountInr - gLab;
    } else {
      stageBuckets[st].mat += row.materialAmountInr;
      stageBuckets[st].lab += row.labourAmountInr;
    }
  }

  // Add Stage 8 External site handover contingency/landscaping allowance derived from plot perimeter
  const extItems = project.elements.filter((e) => e.discipline === 'Exterior');
  const extMatBase = extItems.length * 14500;
  const extLabBase = extItems.length * 6200;
  stageBuckets[8].mat += extMatBase;
  stageBuckets[8].lab += extLabBase;

  // Derived realistic durations (Indian / Tamil Nadu productivity rates)
  const d1 = Math.max(4, Math.ceil(excVol / 28) + 2);
  const d2 = Math.max(7, Math.ceil((pccVol + ftgVol + pilVol) / 8.5) + 4);
  const groundConcVol = (colVol + bmVol + slbVol) / Math.max(1, spec.floorsCount);
  const d3 = Math.max(12, Math.ceil(groundConcVol / 3.2) + 8); // includes plinth + curing
  const upperConcVol = Math.max(0, colVol + bmVol + slbVol + strVol - groundConcVol);
  const d4 = Math.max(10, Math.ceil(upperConcVol / 2.8) + (spec.floorsCount - 1) * 9);
  const d5 = Math.max(8, Math.ceil(msnVol / 3.4 + aerArea / 32 + (doorNos + winNos) / 4));
  const d6 = Math.max(7, Math.ceil((plmSupplyM + plmDrainM) / 22 + elcConduitM / 30 + hvcDuctM2 / 14));
  const d7 = Math.max(10, Math.ceil((plsArea + pntArea) / 75 + (flrArea + dadoArea) / 26));
  const d8 = Math.max(5, Math.ceil(extItems.length * 0.9) + 3);

  // Build overlapping critical-path schedule
  const s1Start = 1;
  const s1End = s1Start + d1 - 1;
  const s2Start = s1End + 1;
  const s2End = s2Start + d2 - 1;
  const s3Start = s2End + 1;
  const s3End = s3Start + d3 - 1;
  const s4Start = s3End - 2; // overlap formwork staging prep
  const s4End = s4Start + d4 - 1;
  const s5Start = Math.max(s3End + 2, s4Start + Math.floor(d4 * 0.45));
  const s5End = s5Start + d5 - 1;
  const s6Start = s5Start + Math.max(3, Math.floor(d5 * 0.35));
  const s6End = Math.max(s5End + 2, s6Start + d6 - 1);
  const s7Start = s5End + 1;
  const s7End = s7Start + d7 - 1;
  const s8Start = s7Start + Math.max(3, Math.floor(d7 * 0.45));
  const s8End = Math.max(s7End, s8Start + d8 - 1);

  const stageSpecs: Array<{
    stage: number;
    name: string;
    activity: string;
    pred: string;
    dur: number;
    start: number;
    end: number;
    crew: string;
    headcount: number;
    deliverables: string;
  }> = [
    {
      stage: 1,
      name: 'Site Prep & Excavation',
      activity: 'Site clearing, center-line marking, earthwork excavation & dewatering',
      pred: 'Start (Approved Permit)',
      dur: d1,
      start: s1Start,
      end: s1End,
      crew: isIndustrial ? '6 Mazdoors, 1 Excavator Op, 1 Site Engr' : '4 Mazdoors, 1 JCB Op, 1 Site Engr',
      headcount: isIndustrial ? 8 : 6,
      deliverables: `${excVol.toFixed(1)} m³ pits excavated & SBC verified`,
    },
    {
      stage: 2,
      name: 'PCC & Footings',
      activity: 'Anti-termite treatment, M10 PCC bed, footing steel mat & RCC footings',
      pred: 'Stage 1',
      dur: d2,
      start: s2Start,
      end: s2End,
      crew: '3 Bar Benders, 4 Masons, 6 Helpers, 1 Engr',
      headcount: isIndustrial ? 16 : 14,
      deliverables: `${(pccVol + ftgVol + pilVol).toFixed(1)} m³ foundation concrete poured`,
    },
    {
      stage: 3,
      name: 'Plinth & Ground RCC',
      activity: 'Ground column rebar cages & stirrups, column shuttering yokes, column concreting & curing, plus Acro-Prop 1F slab shuttering & pour',
      pred: 'Stage 2',
      dur: d3,
      start: s3Start,
      end: s3End,
      crew: '5 Centering Carpenters, 4 Bar Benders, 4 Masons, 8 Helpers',
      headcount: isIndustrial ? 24 : 21,
      deliverables: `Ground columns rebar/shuttering/concreted + 1F slab poured`,
    },
    {
      stage: 4,
      name: 'Upper RCC Superstructure',
      activity: 'Upper column Fe500 cages, column boxes & concrete hopper pour, MS Acro-Prop beam/slab shuttering, rebar mesh, boom-pump pour & curing',
      pred: 'Stage 3',
      dur: d4,
      start: s4Start,
      end: s4End,
      crew: '6 Carpenters, 5 Bar Benders, 4 Concrete Masons, 8 Helpers',
      headcount: isIndustrial ? 26 : 23,
      deliverables: `${(colVol + bmVol + slbVol + strVol).toFixed(1)} m³ RCC & ${(steelKg / 1000).toFixed(2)} MT TMT fixed`,
    },
    {
      stage: 5,
      name: 'Masonry, Scaffolding & Openings',
      activity: 'Double-row MS cuplock scaffolding & green safety net, brick/AAC/Aerocon walls, lintels & openings',
      pred: 'Stage 4 (Partial)',
      dur: d5,
      start: s5Start,
      end: s5End,
      crew: aerArea > 5 ? '5 Masons, 4 Aerocon Fitters, 6 Helpers, 2 Carpenters' : '6 Masons, 7 Helpers, 2 Carpenters',
      headcount: isIndustrial ? 19 : 15,
      deliverables: `${msnVol.toFixed(1)} m³ masonry + ${aerArea.toFixed(1)} m² Aerocon + ${doorNos + winNos} openings`,
    },
    {
      stage: 6,
      name: 'MEP Services Rough-In',
      activity: 'Wall chasing, CPVC/SWR piping, FRLS conduits, DB boards, GI HVAC ducts & sanitary stacks',
      pred: 'Stage 5 (Chasing)',
      dur: d6,
      start: s6Start,
      end: s6End,
      crew: '3 Plumbers, 4 Electricians, 3 HVAC Techs, 4 Helpers',
      headcount: isIndustrial ? 16 : 14,
      deliverables: `${(plmSupplyM + plmDrainM).toFixed(0)}m pipes + ${elcConduitM.toFixed(0)}m conduits pressure-tested`,
    },
    {
      stage: 7,
      name: 'Plaster, Tiles, Paint & Interiors',
      activity: 'Wall plaster, vitrified/epoxy flooring, toilet dado tiles, putty/paint, cabinetry & machinery',
      pred: 'Stage 5 & Stage 6',
      dur: d7,
      start: s7Start,
      end: s7End,
      crew: '4 Tile Layers, 5 Painters, 4 Carpenters/Installers, 4 Helpers',
      headcount: isIndustrial ? 20 : 17,
      deliverables: `${flrArea.toFixed(0)} m² flooring + ${pntArea.toFixed(0)} m² painted & interiors fitted`,
    },
    {
      stage: 8,
      name: 'Exterior, Testing & Handover',
      activity: 'Compound wall, main sliding gate, louvers, OHT commissioning, landscaping & snag handover',
      pred: 'Stage 7 (Mid)',
      dur: d8,
      start: s8Start,
      end: s8End,
      crew: '2 Fabricators, 3 Masons, 3 Painters, 3 Helpers, 1 QA Engr',
      headcount: 12,
      deliverables: `Commissioned building ready for occupancy & client handover`,
    },
  ];

  const stages: ConstructionStageTask[] = stageSpecs.map((s) => {
    const bucket = stageBuckets[s.stage];
    return {
      stage: s.stage,
      stageName: s.name,
      activity: s.activity,
      predecessor: s.pred,
      durationDays: s.dur,
      startDay: s.start,
      endDay: s.end,
      crewSummary: s.crew,
      crewHeadcount: s.headcount,
      materialCostInr: bucket.mat,
      labourCostInr: bucket.lab,
      totalCostInr: bucket.mat + bucket.lab,
      deliverables: s.deliverables,
    };
  });

  // Aggregate total labour cost & derive realistic trade-by-trade crew schedule matching Indian daily wage rates
  const totalLabourCostFromBoq = stages.reduce((s, st) => s + st.labourCostInr, 0);
  const totalMaterialCostFromBoq = stages.reduce((s, st) => s + st.materialCostInr, 0);
  const totalDurationDays = Math.max(...stages.map((s) => s.endDay));

  const rawRoles: Array<{
    id: string;
    role: string;
    skillLevel: LabourRoleRequirement['skillLevel'];
    headcount: number;
    manDays: number;
    dailyWageInr: number;
    stageNumbers: number[];
  }> = [
    {
      id: 'LAB-ENG',
      role: 'Site Civil Engineer & Supervisor',
      skillLevel: 'Supervisor',
      headcount: isIndustrial ? 2 : 1,
      manDays: Math.round(totalDurationDays * (isIndustrial ? 1.4 : 0.9)),
      dailyWageInr: 1850,
      stageNumbers: [1, 2, 3, 4, 5, 6, 7, 8],
    },
    {
      id: 'LAB-MSN',
      role: 'Brick / Plaster / Concrete Mason',
      skillLevel: 'Skilled',
      headcount: isIndustrial ? 6 : 4,
      manDays: Math.max(24, Math.ceil(msnVol * 1.4 + plsArea * 0.08 + (pccVol + ftgVol) * 0.55)),
      dailyWageInr: 1100,
      stageNumbers: [2, 3, 4, 5, 7, 8],
    },
    {
      id: 'LAB-CRP',
      role: 'Shuttering & Joinery Carpenter',
      skillLevel: 'Skilled',
      headcount: isIndustrial ? 6 : 5,
      manDays: Math.max(20, Math.ceil((colVol + bmVol + slbVol + strVol) * 1.25 + doorNos * 1.2)),
      dailyWageInr: 1150,
      stageNumbers: [2, 3, 4, 5, 7],
    },
    {
      id: 'LAB-BAR',
      role: 'Bar Bender & Steel Fitter',
      skillLevel: 'Skilled',
      headcount: isIndustrial ? 5 : 4,
      manDays: Math.max(14, Math.ceil((steelKg / 1000) * 8.5)),
      dailyWageInr: 1080,
      stageNumbers: [2, 3, 4],
    },
    ...(aerArea > 2
      ? [
          {
            id: 'LAB-AER',
            role: 'Aerocon Panel & GI Track Installer',
            skillLevel: 'Skilled' as const,
            headcount: 4,
            manDays: Math.max(6, Math.ceil(aerArea / 14)),
            dailyWageInr: 1150,
            stageNumbers: [5],
          },
        ]
      : []),
    {
      id: 'LAB-PLM',
      role: 'Plumbing & Sanitary Technician',
      skillLevel: 'Skilled',
      headcount: 3,
      manDays: Math.max(10, Math.ceil((plmSupplyM + plmDrainM) / 7)),
      dailyWageInr: 1050,
      stageNumbers: [6, 7],
    },
    {
      id: 'LAB-ELC',
      role: 'Licensed Wireman & Electrician',
      skillLevel: 'Skilled',
      headcount: isIndustrial ? 4 : 3,
      manDays: Math.max(10, Math.ceil((elcConduitM + elcWireM * 0.25) / 14)),
      dailyWageInr: 1100,
      stageNumbers: [3, 4, 6, 7],
    },
    {
      id: 'LAB-HVC',
      role: 'HVAC Ducting & AC Technician',
      skillLevel: 'Skilled',
      headcount: isIndustrial ? 3 : 2,
      manDays: Math.max(6, Math.ceil(hvcDuctM2 / 3.5 + 4)),
      dailyWageInr: 1200,
      stageNumbers: [6, 7],
    },
    {
      id: 'LAB-TIL',
      role: 'Vitrified / Epoxy / Dado Tile Mason',
      skillLevel: 'Skilled',
      headcount: 4,
      manDays: Math.max(12, Math.ceil((flrArea + dadoArea) / 9)),
      dailyWageInr: 1150,
      stageNumbers: [7],
    },
    {
      id: 'LAB-PNT',
      role: 'Putty, Primer & Emulsion Painter',
      skillLevel: 'Semi-Skilled',
      headcount: isIndustrial ? 5 : 4,
      manDays: Math.max(14, Math.ceil(pntArea / 24)),
      dailyWageInr: 950,
      stageNumbers: [7, 8],
    },
    {
      id: 'LAB-HLP',
      role: 'General Mazdoor / Construction Helper',
      skillLevel: 'Unskilled',
      headcount: isIndustrial ? 10 : 7,
      manDays: Math.max(45, Math.ceil(excVol * 0.35 + (colVol + bmVol + slbVol) * 1.4 + msnVol * 1.5)),
      dailyWageInr: 720,
      stageNumbers: [1, 2, 3, 4, 5, 6, 7, 8],
    },
  ];

  // Calibrate labour wages/man-days so trade sum equals totalLabourCostFromBoq exactly
  const rawTotalLabour = rawRoles.reduce((s, r) => s + r.manDays * r.dailyWageInr, 0);
  const scale = rawTotalLabour > 0 ? totalLabourCostFromBoq / rawTotalLabour : 1;

  let runningLabSum = 0;
  const labourCrew: LabourRoleRequirement[] = rawRoles.map((r, idx) => {
    const adjustedManDays = Math.max(2, Math.round(r.manDays * Math.min(1.8, Math.max(0.65, scale))));
    const isLast = idx === rawRoles.length - 1;
    const cost = isLast
      ? Math.max(0, totalLabourCostFromBoq - runningLabSum)
      : Math.round(r.manDays * r.dailyWageInr * scale);
    runningLabSum += cost;
    const effectiveWage = adjustedManDays > 0 ? Math.round(cost / adjustedManDays) : r.dailyWageInr;
    return {
      id: r.id,
      role: r.role,
      skillLevel: r.skillLevel,
      headcount: r.headcount,
      manDays: adjustedManDays,
      dailyWageInr: effectiveWage,
      totalCostInr: cost,
      stageNumbers: r.stageNumbers,
    };
  });

  // Derive Material Procurement Schedule strictly from BIM quantities
  const totalRccVol = ftgVol + pilVol + colVol + bmVol + slbVol + strVol;
  const cementBags = Math.ceil(
    pccVol * 4.5 +
      totalRccVol * (spec.concreteGrade === 'M30' ? 8.2 : spec.concreteGrade === 'M25' ? 7.8 : 7.4) +
      msnVol * 1.65 +
      plsArea * 0.22
  );
  const coarseAggM3 = Number((pccVol * 0.92 + totalRccVol * 0.85).toFixed(1));
  const fineSandM3 = Number((pccVol * 0.46 + totalRccVol * 0.45 + msnVol * 0.28 + plsArea * 0.018 + (flrArea + dadoArea) * 0.025).toFixed(1));
  const steelMt = Number(((steelKg * 1.03) / 1000).toFixed(2));
  const brickOrBlockNos = Math.ceil(
    msnVol * (spec.wallMaterial === 'Clay Brick' ? 485 : 68)
  );
  const paintLiters = Math.ceil(pntArea * 0.24);
  const totalTileSqft = Math.ceil((flrArea + dadoArea) * 10.764 * 1.05);

  const materials: MaterialScheduleItem[] = [
    {
      id: 'MAT-CEM',
      material: 'OPC 53 / PPC Cement (50 kg Bags)',
      specification: 'UltraTech / Ramco / Dalmia IS 12269',
      quantity: cementBags,
      unit: 'Bags',
      estimatedCostInr: Math.round(cementBags * 415),
      stageUsed: 'Stages 2–7',
    },
    {
      id: 'MAT-STL',
      material: `${spec.steelGrade} TMT Reinforcement Steel`,
      specification: 'Tata Tiscon / JSW Neosteel (incl. 3% wastage)',
      quantity: steelMt,
      unit: 'MT',
      estimatedCostInr: Math.round(steelMt * 68000),
      stageUsed: 'Stages 2–4',
    },
    {
      id: 'MAT-AGG',
      material: '20mm & 12mm Blue Metal Coarse Aggregate',
      specification: 'Crushed granite HBG graded aggregate',
      quantity: coarseAggM3,
      unit: 'm³',
      estimatedCostInr: Math.round(coarseAggM3 * 1450),
      stageUsed: 'Stages 2–4',
    },
    {
      id: 'MAT-SND',
      material: 'M-Sand & Plastering P-Sand',
      specification: 'IS 383 Zone-II washed manufactured sand',
      quantity: fineSandM3,
      unit: 'm³',
      estimatedCostInr: Math.round(fineSandM3 * 1650),
      stageUsed: 'Stages 2–7',
    },
    ...(msnVol > 0
      ? [
          {
            id: 'MAT-BLK',
            material:
              spec.wallMaterial === 'Clay Brick'
                ? 'First-Class Chamber Clay Bricks'
                : `${spec.wallMaterial} Units`,
            specification:
              spec.wallMaterial === 'Clay Brick'
                ? '230×110×75mm kiln-burnt clay brick'
                : '400×200×200mm load-bearing block',
            quantity: brickOrBlockNos,
            unit: 'Nos',
            estimatedCostInr: Math.round(
              brickOrBlockNos * (spec.wallMaterial === 'Clay Brick' ? 11 : 58)
            ),
            stageUsed: 'Stage 5',
          },
        ]
      : []),
    ...(aerArea > 0
      ? [
          {
            id: 'MAT-AER',
            material: 'Aerocon 100mm Prefab Panels + GI Tracks',
            specification: 'HIL Aerocon tongue-and-groove AAC sandwich',
            quantity: Number((aerArea * 1.04).toFixed(1)),
            unit: 'm²',
            estimatedCostInr: Math.round(aerArea * 1.04 * 1680),
            stageUsed: 'Stage 5',
          },
        ]
      : []),
    {
      id: 'MAT-TIL',
      material: isIndustrial
        ? 'Epoxy Screed & Toilet Ceramic Tiles'
        : 'Vitrified Floor + Bathroom Dado Tiles',
      specification: 'Kajaria / Somany incl. 5% cutting wastage + adhesive',
      quantity: totalTileSqft,
      unit: 'sq.ft',
      estimatedCostInr: Math.round(totalTileSqft * 92),
      stageUsed: 'Stage 7',
    },
    {
      id: 'MAT-PNT',
      material: 'Wall Putty, Primer & Weatherproof Emulsion',
      specification: `Asian Paints Apex Ultima (${spec.exteriorPaintColor}) & Royale (${spec.interiorPaintColor})`,
      quantity: paintLiters,
      unit: 'Liters',
      estimatedCostInr: Math.round(paintLiters * 460),
      stageUsed: 'Stage 7',
    },
    {
      id: 'MAT-PLM',
      material: 'CPVC Water Supply + UPVC SWR Pipes',
      specification: 'Ashirvad SDR-11 & SWR 110mm incl. specials',
      quantity: Number((plmSupplyM + plmDrainM).toFixed(1)),
      unit: 'm',
      estimatedCostInr: boqCostByIds(boq, ['cpvc', 'swr']).mat,
      stageUsed: 'Stage 6',
    },
    {
      id: 'MAT-ELC',
      material: 'FRLS PVC Conduits & Copper Wires',
      specification: 'Finolex / Polycab 1.5–4.0 sqmm multi-strand FRLS',
      quantity: Number((elcConduitM + elcWireM).toFixed(1)),
      unit: 'm',
      estimatedCostInr: boqCostByIds(boq, ['conduit', 'wiring']).mat,
      stageUsed: 'Stage 6',
    },
  ];

  // Context-Aware Upgrade Suggestions tailored to the current BIM model
  const upgrades: UpgradeSuggestion[] = [];

  if (spec.wallMaterial === 'Clay Brick') {
    upgrades.push({
      id: 'UPG-ENV',
      category: 'Structural & Envelope',
      title: 'Switch Clay Bricks to AAC Blocks / Aerocon Panels',
      currentSpec: 'Traditional Clay Brick Masonry',
      recommendedUpgrade: 'Autoclaved Aerated Concrete (AAC) / HIL Aerocon 100mm Panels',
      impactSummary: 'Reduces dead weight on columns/footings by ~32%, cuts masonry cycle by 12–18 days, and drops indoor heat gain in Tamil Nadu summers by 3–4°C.',
      estimatedCostDeltaInr: -Math.round(msnVol * 650),
      paybackOrBenefit: 'Immediate structural & AC savings',
      priority: 'High',
    });
  } else {
    upgrades.push({
      id: 'UPG-RMC',
      category: 'Structural Durability',
      title: 'Upgrade to Corrosion-Inhibiting Concrete + Fusion-Bonded Rebar',
      currentSpec: `${spec.concreteGrade} + ${spec.steelGrade}`,
      recommendedUpgrade: `${spec.concreteGrade} Slag/Fly-Ash Blended RMC + CRS ${spec.steelGrade} Steel`,
      impactSummary: 'Significantly improves chloride resistance for coastal/humid Tamil Nadu zones and extends rebar service life past 60+ years.',
      estimatedCostDeltaInr: Math.round(totalRccVol * 420),
      paybackOrBenefit: '+25 years structural durability',
      priority: 'Recommended',
    });
  }

  const roofEstKw = Math.max(3, Math.floor((spec.plotWidthM * spec.plotLengthM) / 18));
  upgrades.push({
    id: 'UPG-SOL',
    category: 'Energy & Sustainability',
    title: `Add ${roofEstKw} kW Rooftop Solar PV + TANGEDCO Net Metering`,
    currentSpec: 'Grid Electricity Only',
    recommendedUpgrade: `${roofEstKw} kW Mono-PERC Bifacial Solar Array on Terrace / Truss`,
    impactSummary: `Generates ~${Math.round(roofEstKw * 4.2 * 30).toLocaleString()} kWh/month, offsetting 65–85% of daytime residential/plant power demand.`,
    estimatedCostDeltaInr: roofEstKw * 52000,
    paybackOrBenefit: '3.4 Year ROI payback',
    priority: 'High',
  });

  upgrades.push({
    id: 'UPG-RWH',
    category: 'Water & Compliance',
    title: 'Dual Rainwater Recharge Borewell + 10,000L Underground Sump',
    currentSpec: 'Surface RW Downspout Only',
    recommendedUpgrade: 'First-Flush Sand Filter + Recharge Well (CMDA/DTCP Mandatory Norm)',
    impactSummary: 'Captures roof monsoon runoff directly into ground water table and prevents summer tanker dependency.',
    estimatedCostDeltaInr: isIndustrial ? 245000 : 88000,
    paybackOrBenefit: 'Meets TN statutory approval + 40% water savings',
    priority: 'High',
  });

  if (isIndustrial) {
    upgrades.push({
      id: 'UPG-CRN',
      category: 'Industrial Material Handling',
      title: 'Integrate 5-Ton EOT Overhead Crane Corbel Beams in High-Bay Void',
      currentSpec: spec.floorConfigs.some((fc) => fc.slabCoverage !== 'Full Slab')
        ? 'Double-Height Void Ready'
        : 'Standard Full-Slab Columns',
      recommendedUpgrade: 'ISMB Crane Girder Corbels + 400mm Reinforced Haunch Columns',
      impactSummary: 'Enables effortless heavy die & CNC spindle lifting directly over the high-bay production zone.',
      estimatedCostDeltaInr: 480000,
      paybackOrBenefit: '3x faster machine maintenance & loading',
      priority: 'Medium',
    });
    upgrades.push({
      id: 'UPG-APF',
      category: 'Power Quality & Automation',
      title: 'Automatic Power Factor Correction (APFC) + VRF Plant Zoning',
      currentSpec: 'Standard 3-Phase DB & Split/Packaged AC',
      recommendedUpgrade: 'Capacitor Bank APFC Panel + IoT Sub-Metering & VRF AC',
      impactSummary: 'Eliminates TANGEDCO low-PF penalties and cuts industrial cooling electricity consumption by 28%.',
      estimatedCostDeltaInr: 320000,
      paybackOrBenefit: '18-month industrial payback',
      priority: 'Recommended',
    });
  } else {
    upgrades.push({
      id: 'UPG-EVC',
      category: 'Future-Ready Home',
      title: 'EV 7.4kW Charger Point in Car Parking + Double-Glazed UPVC Windows',
      currentSpec: 'Standard Car Porch & Single-Glazed UPVC',
      recommendedUpgrade: 'Dedicated 32A 6 sqmm EV Conduit in Porch + Low-E DGU Glass',
      impactSummary: 'Prepares home parking for electric cars/2-wheelers while DGU glass reduces bedroom AC tonnage by 25%.',
      estimatedCostDeltaInr: 95000,
      paybackOrBenefit: 'Future-proof resale + lower summer EB bills',
      priority: 'Medium',
    });
    upgrades.push({
      id: 'UPG-BIM',
      category: 'Platform & Execution Upgrade',
      title: 'Add 5D Cashflow S-Curve, Contractor Tender Bids & Live Site Photo Sync',
      currentSpec: 'Parametric 3D BIM + Sequence + BOQ Export',
      recommendedUpgrade: 'Connect stage milestones to weekly supplier POs, bar-bending shop drawings & client approval portal',
      impactSummary: 'Prevents steel/cement site wastage (typically 4–6% savings) and tracks contractor RA bills against completed BIM stages.',
      estimatedCostDeltaInr: 0,
      paybackOrBenefit: '4–6% overall construction cost control',
      priority: 'Recommended',
    });
  }

  return {
    totalDurationDays,
    peakWorkforce: Math.max(...stages.map((s) => s.crewHeadcount)),
    totalManDays: labourCrew.reduce((s, r) => s + r.manDays, 0),
    totalMaterialCostInr: totalMaterialCostFromBoq,
    totalLabourCostInr: totalLabourCostFromBoq,
    totalProjectCostInr: totalMaterialCostFromBoq + totalLabourCostFromBoq,
    stages,
    labourCrew,
    materials,
    upgrades,
  };
}

export interface SandAndMaterialEstimate {
  plotAreaSqft: number;
  plotAreaCents: number;
  mSandM3: number;
  mSandCuft: number;
  pSandM3: number;
  pSandCuft: number;
  totalSandM3: number;
  totalSandCuft: number;
  totalSandUnits: number; // 1 Unit = 100 cu.ft (South India standard sand load)
  cementBags: number;
  coarseAggM3: number;
  coarseAggCuft: number;
  steelMt: number;
  breakdown: {
    rccSandCuft: number;
    masonrySandCuft: number;
    plasterSandCuft: number;
    flooringSandCuft: number;
  };
}

export function computeSandAndMaterialEstimate(
  project: BimProject,
  quantities: QuantityItem[],
  bbs: BbsRow[]
): SandAndMaterialEstimate {
  const { spec } = project;
  const pccVol = qMetric(quantities, 'Q-PCC');
  const ftgVol = qMetric(quantities, 'Q-FTG');
  const pilVol = qMetric(quantities, 'Q-PIL');
  const colVol = qMetric(quantities, 'Q-COL');
  const bmVol = qMetric(quantities, 'Q-BM');
  const slbVol = qMetric(quantities, 'Q-SLB');
  const strVol = qMetric(quantities, 'Q-STR');
  const msnVol = qMetric(quantities, 'Q-MSN');
  const plsArea = qMetric(quantities, 'Q-PLS') + qMetric(quantities, 'Q-PLS-CEIL');
  const flrArea = qMetric(quantities, 'Q-FLR');
  const dadoArea = qMetric(quantities, 'Q-DADO');
  const steelKg = bbs.reduce((s, r) => s + r.totalWeightKg, 0);

  const totalRccVol = ftgVol + pilVol + colVol + bmVol + slbVol + strVol;
  const CUFT_PER_M3 = 35.3147;

  const rccSandM3 = totalRccVol * 0.45 + pccVol * 0.48;
  const masonrySandM3 = msnVol * 0.28;
  const flooringSandM3 = (flrArea + dadoArea) * 0.025;
  const pSandM3Raw = plsArea * 0.018;
  const mSandM3Raw = rccSandM3 + masonrySandM3 + flooringSandM3;

  const mSandM3 = Number(mSandM3Raw.toFixed(1));
  const pSandM3 = Number(pSandM3Raw.toFixed(1));
  const totalSandM3 = Number((mSandM3Raw + pSandM3Raw).toFixed(1));

  const mSandCuft = Math.round(mSandM3Raw * CUFT_PER_M3);
  const pSandCuft = Math.round(pSandM3Raw * CUFT_PER_M3);
  const totalSandCuft = mSandCuft + pSandCuft;
  const totalSandUnits = Number((totalSandCuft / 100).toFixed(1));

  const gradeBags = spec.concreteGrade === 'M30' ? 8.2 : spec.concreteGrade === 'M25' ? 7.8 : 7.4;
  const cementBags = Math.ceil(
    pccVol * 4.5 +
      totalRccVol * gradeBags +
      msnVol * 1.65 +
      plsArea * 0.22 +
      (flrArea + dadoArea) * 0.14
  );

  const coarseAggM3Raw = pccVol * 0.92 + totalRccVol * 0.85;
  const coarseAggM3 = Number(coarseAggM3Raw.toFixed(1));
  const coarseAggCuft = Math.round(coarseAggM3Raw * CUFT_PER_M3);
  const steelMt = Number(((steelKg * 1.03) / 1000).toFixed(2));

  const plotAreaSqft = Math.round(spec.plotWidthM * spec.plotLengthM * 10.7639104);
  const plotAreaCents = Number((plotAreaSqft / 435.6).toFixed(2));

  return {
    plotAreaSqft,
    plotAreaCents,
    mSandM3,
    mSandCuft,
    pSandM3,
    pSandCuft,
    totalSandM3,
    totalSandCuft,
    totalSandUnits,
    cementBags,
    coarseAggM3,
    coarseAggCuft,
    steelMt,
    breakdown: {
      rccSandCuft: Math.round(rccSandM3 * CUFT_PER_M3),
      masonrySandCuft: Math.round(masonrySandM3 * CUFT_PER_M3),
      plasterSandCuft: pSandCuft,
      flooringSandCuft: Math.round(flooringSandM3 * CUFT_PER_M3),
    },
  };
}
