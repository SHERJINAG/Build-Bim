import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import type {
  BbsRow,
  BimProject,
  BoqItem,
  ClashIssue,
  ConstructionPlan,
  QuantityItem,
} from './types';
import { floorLabel, formatInr } from './units';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportProjectJson(project: BimProject) {
  const blob = new Blob([JSON.stringify(project, null, 2)], {
    type: 'application/json',
  });
  triggerDownload(blob, `${project.spec.projectName.replace(/\s+/g, '_')}.bim.json`);
}

export function generateIfcString(project: BimProject): string {
  const now = Math.floor(Date.now() / 1000);
  const lines: string[] = [
    'ISO-10303-21;',
    'HEADER;',
    `FILE_DESCRIPTION(('ViewDefinition [CoordinationView_V2.0]'),'2;1');`,
    `FILE_NAME('${project.spec.projectName.replace(/'/g, '')}.ifc','${new Date().toISOString()}',('BuildBIM AI'),('BuildBIM Engineering'),'BuildBIM IFC4 Exporter','BuildBIM AI','');`,
    `FILE_SCHEMA(('IFC4'));`,
    'ENDSEC;',
    'DATA;',
    `#1=IFCPERSON($,$,'Project Engineer',$,$,$,$,$);`,
    `#2=IFCORGANIZATION($,'BuildBIM AI',$,$,$);`,
    `#3=IFCPERSONANDORGANIZATION(#1,#2,$);`,
    `#4=IFCAPPLICATION(#2,'1.0','BuildBIM AI','BuildBIM');`,
    `#5=IFCOWNERHISTORY(#3,#4,$,.NOCHANGE.,$,$,$,${now});`,
    `#6=IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.);`,
    `#7=IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.);`,
    `#8=IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.);`,
    `#9=IFCUNITASSIGNMENT((#6,#7,#8));`,
    `#10=IFCDIRECTION((0.,0.,1.));`,
    `#11=IFCDIRECTION((1.,0.,0.));`,
    `#12=IFCCARTESIANPOINT((0.,0.,0.));`,
    `#13=IFCAXIS2PLACEMENT3D(#12,#10,#11);`,
    `#14=IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,#13,$);`,
    `#15=IFCPROJECT('${project.id}',#5,'${project.spec.projectName.replace(/'/g, '')}',$,$,$,$,(#14),#9);`,
    `#16=IFCSITE('SITE-01',#5,'${project.spec.location.replace(/'/g, '')}',$,$,$,$,$,.ELEMENT.,$,$,$,$,$);`,
    `#17=IFCBUILDING('BLDG-01',#5,'${project.spec.buildingType}',$,$,$,$,$,.ELEMENT.,$,$,$);`,
    `#18=IFCRELAGGREGATES('REL-SITE',#5,$,$,#15,(#16));`,
    `#19=IFCRELAGGREGATES('REL-BLDG',#5,$,$,#16,(#17));`,
  ];

  let nextId = 20;
  const storeyIds: Record<number, number> = {};
  const floorLevels = Array.from(new Set(project.elements.map((e) => e.floorLevel))).sort(
    (a, b) => a - b
  );
  const storeyRefs: number[] = [];

  for (const fl of floorLevels) {
    const sid = nextId++;
    storeyIds[fl] = sid;
    storeyRefs.push(sid);
    const elev = fl < 0 ? -1.5 : fl === 99 ? project.spec.floorsCount * project.spec.floorHeightM : fl * project.spec.floorHeightM;
    lines.push(
      `#${sid}=IFCBUILDINGSTOREY('STRY-${fl}',#5,'${floorLabel(fl)}',$,$,$,$,$,.ELEMENT.,${elev.toFixed(3)});`
    );
  }
  if (storeyRefs.length > 0) {
    lines.push(
      `#${nextId++}=IFCRELAGGREGATES('REL-STRY',#5,$,$,#17,(${storeyRefs.map((s) => `#${s}`).join(',')}));`
    );
  }

  const storeyElements: Record<number, number[]> = {};
  for (const el of project.elements) {
    const eid = nextId++;
    const ifcType =
      el.category === 'wall' || el.category === 'parapet' || el.category === 'aerocon_panel'
        ? 'IFCWALL'
        : el.category === 'column'
          ? 'IFCCOLUMN'
          : el.category === 'beam' || el.category === 'lintel'
            ? 'IFCBEAM'
            : el.category === 'slab' || el.category === 'balcony'
              ? 'IFCSLAB'
              : el.category === 'door' || el.category === 'rolling_shutter'
                ? 'IFCDOOR'
                : el.category === 'window'
                  ? 'IFCWINDOW'
                  : el.category === 'footing'
                    ? 'IFCFOOTING'
                    : el.category === 'stair'
                      ? 'IFCSTAIR'
                      : el.category.startsWith('pipe_') || el.category === 'duct' || el.category === 'conduit'
                        ? 'IFCFLOWSEGMENT'
                        : 'IFCBUILDINGELEMENTPROXY';

    const ptId = nextId++;
    const axId = nextId++;
    const lpId = nextId++;
    lines.push(
      `#${ptId}=IFCCARTESIANPOINT((${el.position[0].toFixed(3)},${el.position[2].toFixed(3)},${el.position[1].toFixed(3)}));`
    );
    lines.push(`#${axId}=IFCAXIS2PLACEMENT3D(#${ptId},#10,#11);`);
    lines.push(`#${lpId}=IFCLOCALPLACEMENT($,#${axId});`);

    const safeName = el.name.replace(/'/g, '');
    const safeMat = el.material.replace(/'/g, '');
    if (ifcType === 'IFCDOOR' || ifcType === 'IFCWINDOW') {
      lines.push(
        `#${eid}=${ifcType}('${el.bimId}',#5,'${safeName}','${safeMat}',$,#${lpId},$,'${el.bimId}',${el.dimensions[1].toFixed(3)},${Math.max(el.dimensions[0], el.dimensions[2]).toFixed(3)});`
      );
    } else if (ifcType === 'IFCSLAB') {
      lines.push(
        `#${eid}=IFCSLAB('${el.bimId}',#5,'${safeName}','${safeMat}',$,#${lpId},$,'${el.bimId}',.FLOOR.);`
      );
    } else {
      lines.push(
        `#${eid}=${ifcType}('${el.bimId}',#5,'${safeName}','${safeMat}',$,#${lpId},$,'${el.bimId}');`
      );
    }
    storeyElements[el.floorLevel] = storeyElements[el.floorLevel] ?? [];
    storeyElements[el.floorLevel].push(eid);
  }

  for (const fl of floorLevels) {
    const refs = storeyElements[fl];
    if (refs && refs.length > 0) {
      lines.push(
        `#${nextId++}=IFCRELCONTAINEDINSPATIALSTRUCTURE('REL-CNT-${fl}',#5,$,$,(${refs.map((r) => `#${r}`).join(',')}),#${storeyIds[fl]});`
      );
    }
  }

  lines.push('ENDSEC;', 'END-ISO-10303-21;');
  return lines.join('\n');
}

export function exportIfc(project: BimProject) {
  const content = generateIfcString(project);
  triggerDownload(
    new Blob([content], { type: 'application/x-step' }),
    `${project.spec.projectName.replace(/\s+/g, '_')}.ifc`
  );
}

export function generateDxfString(project: BimProject, floorLevel = 0): string {
  const lines: string[] = [
    '0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1015', '0', 'ENDSEC',
    '0', 'SECTION', '2', 'ENTITIES',
  ];

  const addRect = (layer: string, cx: number, cz: number, w: number, d: number, color: number) => {
    const x1 = cx - w / 2;
    const x2 = cx + w / 2;
    const y1 = -cz - d / 2;
    const y2 = -cz + d / 2;
    const segs = [
      [x1, y1, x2, y1],
      [x2, y1, x2, y2],
      [x2, y2, x1, y2],
      [x1, y2, x1, y1],
    ];
    for (const [ax, ay, bx, by] of segs) {
      lines.push(
        '0', 'LINE',
        '8', layer,
        '62', String(color),
        '10', ax.toFixed(3), '20', ay.toFixed(3), '30', '0.0',
        '11', bx.toFixed(3), '21', by.toFixed(3), '31', '0.0'
      );
    }
  };

  // Plot boundary
  addRect('A-PLOT', 0, 0, project.spec.plotWidthM, project.spec.plotLengthM, 8);

  const floorEls = project.elements.filter((e) => e.floorLevel === floorLevel);
  for (const el of floorEls) {
    const layer =
      el.discipline === 'Structural'
        ? 'S-STR'
        : el.discipline === 'Plumbing'
          ? 'M-PLM'
          : el.discipline === 'Electrical'
            ? 'E-ELC'
            : el.discipline === 'HVAC'
              ? 'M-HVC'
              : 'A-WALL';
    const color =
      el.discipline === 'Structural'
        ? 1
        : el.discipline === 'Plumbing'
          ? 5
          : el.discipline === 'Electrical'
            ? 2
            : 7;

    if (
      el.category === 'wall' ||
      el.category === 'aerocon_panel' ||
      el.category === 'column' ||
      el.category === 'door' ||
      el.category === 'rolling_shutter' ||
      el.category === 'window' ||
      el.category === 'industrial_machine'
    ) {
      addRect(layer, el.position[0], el.position[2], el.dimensions[0], el.dimensions[2], color);
    }
  }

  for (const rm of project.rooms.filter((r) => r.floorLevel === floorLevel)) {
    lines.push(
      '0', 'TEXT',
      '8', 'A-ANNO',
      '10', rm.x.toFixed(3),
      '20', (-rm.z).toFixed(3),
      '30', '0.0',
      '40', '0.28',
      '1', `${rm.name} (${(rm.width * rm.depth * 10.764).toFixed(0)} sqft)`
    );
  }

  lines.push('0', 'ENDSEC', '0', 'EOF');
  return lines.join('\n');
}

export function exportDxf(project: BimProject, floorLevel = 0) {
  const dxf = generateDxfString(project, floorLevel);
  triggerDownload(
    new Blob([dxf], { type: 'application/dxf' }),
    `${project.spec.projectName.replace(/\s+/g, '_')}_F${floorLevel}.dxf`
  );
}

export function buildExcelWorkbook(
  project: BimProject,
  quantities: QuantityItem[],
  bbs: BbsRow[],
  boq: BoqItem[],
  clashes: ClashIssue[],
  plan?: ConstructionPlan
): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();

  const boqRows = boq.map((b) => ({
    'Item No': b.itemNo,
    Section: b.section,
    Description: b.description,
    Specification: b.specification,
    Unit: b.unit,
    Quantity: b.quantity,
    'Material Rate (INR)': b.materialRateInr,
    'Labour Rate (INR)': b.labourRateInr,
    'Total Rate (INR)': b.rateInr,
    'Material Cost (INR)': b.materialAmountInr,
    'Labour Cost (INR)': b.labourAmountInr,
    'Total Amount (INR)': b.amountInr,
  }));
  if (boq.length > 0) {
    boqRows.push({
      'Item No': 'TOTAL',
      Section: 'GRAND TOTAL',
      Description: 'Total Civil, Architectural, Interior & MEP Cost Breakdown',
      Specification: `${project.spec.concreteGrade} / ${project.spec.steelGrade}`,
      Unit: '-',
      Quantity: 1,
      'Material Rate (INR)': 0,
      'Labour Rate (INR)': 0,
      'Total Rate (INR)': 0,
      'Material Cost (INR)': boq.reduce((s, b) => s + b.materialAmountInr, 0),
      'Labour Cost (INR)': boq.reduce((s, b) => s + b.labourAmountInr, 0),
      'Total Amount (INR)': boq.reduce((s, b) => s + b.amountInr, 0),
    });
  }
  const boqSheet = XLSX.utils.json_to_sheet(boqRows);
  XLSX.utils.book_append_sheet(wb, boqSheet, 'BOQ & Cost');

  if (plan) {
    const seqRows = plan.stages.map((st) => ({
      'Seq #': st.stage,
      'Construction Phase': st.stageName,
      'Scope & Activity': st.activity,
      Predecessor: st.predecessor,
      'Duration (Days)': st.durationDays,
      'Start Day': st.startDay,
      'End Day': st.endDay,
      'Crew Headcount': st.crewHeadcount,
      'Labours Needed': st.crewSummary,
      'Material Cost (INR)': st.materialCostInr,
      'Labour Cost (INR)': st.labourCostInr,
      'Total Stage Cost (INR)': st.totalCostInr,
      'Milestone Deliverables': st.deliverables,
    }));
    seqRows.push({
      'Seq #': 0,
      'Construction Phase': 'PROJECT SUMMARY',
      'Scope & Activity': `Critical Path Schedule (${project.spec.floorsCount} Floors)`,
      Predecessor: '-',
      'Duration (Days)': plan.totalDurationDays,
      'Start Day': 1,
      'End Day': plan.totalDurationDays,
      'Crew Headcount': plan.peakWorkforce,
      'Labours Needed': `${plan.totalManDays} Total Man-Days`,
      'Material Cost (INR)': plan.totalMaterialCostInr,
      'Labour Cost (INR)': plan.totalLabourCostInr,
      'Total Stage Cost (INR)': plan.totalProjectCostInr,
      'Milestone Deliverables': '100% BIM Handover',
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(seqRows), 'Construction Sequence');

    const labourRows = plan.labourCrew.map((l) => ({
      'Trade ID': l.id,
      'Role / Trade': l.role,
      'Skill Tier': l.skillLevel,
      'Daily Crew (Nos)': l.headcount,
      'Total Man-Days': l.manDays,
      'Daily Wage (INR)': l.dailyWageInr,
      'Total Labour Cost (INR)': l.totalCostInr,
      'Active Stages': l.stageNumbers.map((n) => `S${n}`).join(', '),
    }));
    labourRows.push({
      'Trade ID': 'TOTAL',
      'Role / Trade': 'TOTAL WORKFORCE & LABOUR BUDGET',
      'Skill Tier': 'Supervisor',
      'Daily Crew (Nos)': plan.peakWorkforce,
      'Total Man-Days': plan.totalManDays,
      'Daily Wage (INR)': Math.round(plan.totalLabourCostInr / Math.max(1, plan.totalManDays)),
      'Total Labour Cost (INR)': plan.totalLabourCostInr,
      'Active Stages': 'S1–S8',
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(labourRows), 'Labour & Crew');

    const matRows = plan.materials.map((m) => ({
      'Material ID': m.id,
      'Material Name': m.material,
      Specification: m.specification,
      'Required Quantity': m.quantity,
      Unit: m.unit,
      'Est. Material Cost (INR)': m.estimatedCostInr,
      'Procurement Stage': m.stageUsed,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(matRows), 'Material Schedule');

    const upgradeRows = plan.upgrades.map((u) => ({
      ID: u.id,
      Category: u.category,
      'Upgrade Suggestion': u.title,
      'Current BIM Spec': u.currentSpec,
      'Recommended Upgrade': u.recommendedUpgrade,
      'Engineering & Cost Impact': u.impactSummary,
      'Est. Cost Delta (INR)': u.estimatedCostDeltaInr,
      'Payback / Benefit': u.paybackOrBenefit,
      Priority: u.priority,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(upgradeRows), 'Upgrade Suggestions');
  }

  const qtySheet = XLSX.utils.json_to_sheet(
    quantities.map((q) => ({
      ID: q.id,
      Discipline: q.discipline,
      Category: q.category,
      Floor: q.floor,
      Description: q.description,
      Formula: q.formula,
      Quantity: q.quantity,
      Unit: q.unit,
    }))
  );
  XLSX.utils.book_append_sheet(wb, qtySheet, 'Quantities');

  const bbsSheet = XLSX.utils.json_to_sheet(
    bbs.map((r) => ({
      'Bar Mark': r.barMark,
      'Member Group': r.memberGroup,
      Shape: r.shape,
      'Dia (mm)': r.barDiaMm,
      Grade: r.steelGrade,
      'No. of Bars': r.numBars,
      'Cut Length (m)': r.cutLengthM,
      'Total Length (m)': r.totalLengthM,
      'Unit Wt (kg/m)': r.unitWeightKgPerM,
      'Total Wt (kg)': r.totalWeightKg,
    }))
  );
  XLSX.utils.book_append_sheet(wb, bbsSheet, 'BBS Steel');

  const dwSched = project.elements
    .filter((e) => e.category === 'door' || e.category === 'window' || e.category === 'rolling_shutter')
    .map((e) => ({
      'BIM ID': e.bimId,
      Type: e.category.toUpperCase(),
      Name: e.name,
      Floor: floorLabel(e.floorLevel),
      'Width (m)': Math.max(e.dimensions[0], e.dimensions[2]).toFixed(2),
      'Height (m)': e.dimensions[1].toFixed(2),
      Material: e.material,
    }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dwSched), 'Door_Window_Sched');

  const clashSheet = XLSX.utils.json_to_sheet(
    clashes.map((c) => ({
      'Clash ID': c.clashId,
      Severity: c.severity,
      'Element A': `${c.elementAId} (${c.elementAName})`,
      'Element B': `${c.elementBId} (${c.elementBName})`,
      'Overlap (cm)': c.overlapCm,
      Resolution: c.resolutionHint,
    }))
  );
  XLSX.utils.book_append_sheet(wb, clashSheet, 'Clash Report');

  return wb;
}

export function exportExcelWorkbook(
  project: BimProject,
  quantities: QuantityItem[],
  bbs: BbsRow[],
  boq: BoqItem[],
  clashes: ClashIssue[],
  plan?: ConstructionPlan
) {
  const wb = buildExcelWorkbook(project, quantities, bbs, boq, clashes, plan);
  XLSX.writeFile(wb, `${project.spec.projectName.replace(/\s+/g, '_')}_BIM_Schedules.xlsx`);
}

export function exportPdfReport(
  project: BimProject,
  quantities: QuantityItem[],
  boq: BoqItem[],
  bbs: BbsRow[]
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const totalCost = boq.reduce((s, b) => s + b.amountInr, 0);

  doc.setFontSize(16);
  doc.text('BuildBIM AI — Engineering & BOQ Dossier', 14, 18);
  doc.setFontSize(10);
  doc.text(`Project: ${project.spec.projectName}`, 14, 26);
  doc.text(
    `Location: ${project.spec.location} | Type: ${project.spec.buildingType} | Floors: ${project.spec.floorsCount}`,
    14,
    32
  );
  doc.text(
    `Plot: ${project.spec.plotWidthM.toFixed(2)}m x ${project.spec.plotLengthM.toFixed(2)}m | Concrete: ${project.spec.concreteGrade} | Steel: ${project.spec.steelGrade}`,
    14,
    38
  );
  doc.text(`Estimated Construction Cost: ${formatInr(totalCost)}`, 14, 44);
  doc.line(14, 47, 196, 47);

  // Simple 2D Ground Floor Plan Schematic in PDF
  doc.setFontSize(11);
  doc.text('Ground Floor Plan Schematic (Scale to Fit)', 14, 54);
  const boxX = 14;
  const boxY = 58;
  const boxW = 90;
  const boxH = 110;
  doc.rect(boxX, boxY, boxW, boxH);
  const scale = Math.min(
    (boxW - 10) / project.spec.plotWidthM,
    (boxH - 10) / project.spec.plotLengthM
  );
  const cx = boxX + boxW / 2;
  const cy = boxY + boxH / 2;

  for (const rm of project.rooms.filter((r) => r.floorLevel === 0)) {
    const rx = cx + (rm.x - rm.width / 2) * scale;
    const ry = cy + (rm.z - rm.depth / 2) * scale;
    doc.setDrawColor(180);
    doc.rect(rx, ry, rm.width * scale, rm.depth * scale);
    doc.setFontSize(6.5);
    doc.text(rm.name.slice(0, 14), rx + 1.5, ry + 4);
  }
  doc.setDrawColor(20);
  for (const w of project.elements.filter(
    (e) => e.floorLevel === 0 && (e.category === 'wall' || e.category === 'aerocon_panel' || e.category === 'column')
  )) {
    const wx = cx + (w.position[0] - w.dimensions[0] / 2) * scale;
    const wy = cy + (w.position[2] - w.dimensions[2] / 2) * scale;
    doc.rect(
      wx,
      wy,
      Math.max(0.8, w.dimensions[0] * scale),
      Math.max(0.8, w.dimensions[2] * scale),
      'F'
    );
  }

  // Quantity Summary on Right of Schematic
  doc.setFontSize(11);
  doc.text('Key Extracted Quantities', 112, 54);
  doc.setFontSize(8);
  let qy = 62;
  for (const q of quantities.slice(0, 16)) {
    doc.text(`${q.description.slice(0, 34)}: ${q.quantity} ${q.unit}`, 112, qy);
    qy += 6.2;
  }

  // Page 2: BOQ Summary
  doc.addPage();
  doc.setFontSize(13);
  doc.text('Bill of Quantities (BOQ) & Cost Estimation', 14, 18);
  doc.setFontSize(8);
  let y = 26;
  doc.text('Item', 14, y);
  doc.text('Description', 30, y);
  doc.text('Qty', 124, y);
  doc.text('Unit', 140, y);
  doc.text('Rate', 155, y);
  doc.text('Amount (INR)', 175, y);
  doc.line(14, y + 2, 196, y + 2);
  y += 7;
  for (const b of boq) {
    if (y > 275) {
      doc.addPage();
      y = 20;
    }
    doc.text(b.itemNo, 14, y);
    doc.text(b.description.slice(0, 48), 30, y);
    doc.text(String(b.quantity), 124, y);
    doc.text(b.unit, 140, y);
    doc.text(String(b.rateInr), 155, y);
    doc.text(b.amountInr.toLocaleString('en-IN'), 175, y);
    y += 6;
  }
  y += 4;
  doc.line(14, y - 2, 196, y - 2);
  doc.setFontSize(10);
  doc.text(`Total Estimated Project Cost: ${formatInr(totalCost)}`, 14, y + 4);

  // BBS summary
  doc.setFontSize(12);
  doc.text('Bar Bending Schedule (BBS) Summary', 14, y + 16);
  doc.setFontSize(8);
  let by = y + 23;
  for (const r of bbs) {
    if (by > 280) break;
    doc.text(
      `${r.barMark} | ${r.memberGroup} | Ø${r.barDiaMm}mm × ${r.numBars} nos | Cut: ${r.cutLengthM}m | Wt: ${r.totalWeightKg} kg`,
      14,
      by
    );
    by += 5.5;
  }

  doc.setFontSize(7);
  doc.text(
    'Engineering Disclaimer: Quantities are model-derived for estimation. Structural adequacy and reinforcement must be certified by a licensed structural engineer per IS 456 / NBC.',
    14,
    290
  );

  doc.save(`${project.spec.projectName.replace(/\s+/g, '_')}_BIM_Report.pdf`);
}
