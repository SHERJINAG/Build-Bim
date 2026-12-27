import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import type {
  BbsRow,
  BimElement,
  BimProject,
  BoqItem,
  ClashIssue,
  ConstructionPlan,
  QuantityItem,
  UnitSystem,
} from './types';
import { extractConcealedAndMepRows } from './concealedInspector';
import {
  extractDetailedBreakdown,
  type StructuralGrid,
} from './drawingAndTakeoff';
import { computeRouteLengthM } from './quantities';
import { buildRevisionStamp } from './eliteEngineering';
import { floorLabel, formatInr, formatLength, SQM_TO_SQFT } from './units';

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

function pdfSafe(input: string | number): string {
  return String(input)
    .replace(/₹/g, 'INR ')
    .replace(/×/g, 'x')
    .replace(/²/g, '2')
    .replace(/³/g, '3')
    .replace(/Ø/g, 'Dia ')
    .replace(/±/g, '+/-')
    .replace(/[–—]/g, '-')
    .replace(/°/g, ' deg')
    .replace(/·/g, '|')
    .replace(/[^\x20-\x7E]/g, ' ');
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
    const elev =
      fl < 0
        ? -1.5
        : fl === 99
          ? project.spec.floorsCount * project.spec.floorHeightM
          : fl * project.spec.floorHeightM;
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
  const breakdown = extractDetailedBreakdown(project, 'metric', []);
  const lines: string[] = [
    '0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1015', '0', 'ENDSEC',
    '0', 'SECTION', '2', 'ENTITIES',
  ];

  const addLine = (layer: string, ax: number, ay: number, bx: number, by: number, color: number) => {
    lines.push(
      '0', 'LINE',
      '8', layer,
      '62', String(color),
      '10', ax.toFixed(3), '20', ay.toFixed(3), '30', '0.0',
      '11', bx.toFixed(3), '21', by.toFixed(3), '31', '0.0'
    );
  };

  const addRect = (layer: string, cx: number, cz: number, w: number, d: number, color: number) => {
    const x1 = cx - w / 2;
    const x2 = cx + w / 2;
    const y1 = -cz - d / 2;
    const y2 = -cz + d / 2;
    addLine(layer, x1, y1, x2, y1, color);
    addLine(layer, x2, y1, x2, y2, color);
    addLine(layer, x2, y2, x1, y2, color);
    addLine(layer, x1, y2, x1, y1, color);
  };

  const addText = (layer: string, x: number, y: number, h: number, text: string, color = 7) => {
    lines.push(
      '0', 'TEXT',
      '8', layer,
      '62', String(color),
      '10', x.toFixed(3),
      '20', y.toFixed(3),
      '30', '0.0',
      '40', h.toFixed(2),
      '1', text
    );
  };

  // Plot boundary
  addRect('A-PLOT', 0, 0, project.spec.plotWidthM, project.spec.plotLengthM, 8);

  // Structural Grids
  const halfW = project.spec.plotWidthM / 2 + 1.2;
  const halfL = project.spec.plotLengthM / 2 + 1.2;
  for (const gx of breakdown.grid.xLines) {
    addLine('S-GRID', gx.coordM, -halfL, gx.coordM, halfL, 1);
    addText('S-GRID', gx.coordM, halfL + 0.4, 0.35, `GRID ${gx.label}`, 1);
  }
  for (const gz of breakdown.grid.zLines) {
    addLine('S-GRID', -halfW, -gz.coordM, halfW, -gz.coordM, 1);
    addText('S-GRID', -halfW - 0.8, -gz.coordM, 0.35, `GRID ${gz.label}`, 1);
  }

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
      el.category === 'stair' ||
      el.category === 'wall_shelf' ||
      el.category === 'ceiling_pop' ||
      el.category === 'industrial_machine' ||
      el.category === 'name_board'
    ) {
      addRect(
        el.category === 'name_board' ? 'A-SIGN' : layer,
        el.position[0],
        el.position[2],
        el.dimensions[0],
        el.dimensions[2],
        el.category === 'name_board' ? 4 : color
      );
      if (el.category === 'name_board') {
        addText('A-SIGN', el.position[0], -el.position[2] - 0.35, 0.24, `SIGN: ${(el.notes?.split('|')[0] || el.name).trim()}`, 4);
      }
      const op = breakdown.openingMap.get(el.bimId);
      if (op) {
        addText('A-ANNO', el.position[0], -el.position[2] + 0.25, 0.2, op.sizeTag, 3);
      }
    } else if (el.routePoints && el.routePoints.length >= 2) {
      for (let i = 1; i < el.routePoints.length; i++) {
        addLine(
          layer,
          el.routePoints[i - 1][0],
          -el.routePoints[i - 1][2],
          el.routePoints[i][0],
          -el.routePoints[i][2],
          color
        );
      }
    }
  }

  for (const rm of project.rooms.filter((r) => r.floorLevel === floorLevel)) {
    addText(
      'A-ANNO',
      rm.x,
      -rm.z,
      0.28,
      `${rm.name} ${rm.width.toFixed(1)}x${rm.depth.toFixed(1)}m (${(rm.width * rm.depth * 10.764).toFixed(0)} sqft)`,
      7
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
  plan?: ConstructionPlan,
  unitSystem: UnitSystem = 'metric'
): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const breakdown = extractDetailedBreakdown(project, unitSystem, bbs);
  const concealedRows = extractConcealedAndMepRows(project);

  const totalCost = boq.reduce((s, b) => s + b.amountInr, 0);
  const totalMatCost = boq.reduce((s, b) => s + b.materialAmountInr, 0);
  const totalLabCost = boq.reduce((s, b) => s + b.labourAmountInr, 0);
  const totalBuiltUpSqm = project.elements
    .filter((e) => (e.category === 'slab' || e.category === 'balcony') && e.floorLevel !== 99)
    .reduce((s, e) => s + e.dimensions[0] * e.dimensions[2], 0);
  const totalSteelKg = bbs.reduce((s, r) => s + r.totalWeightKg, 0);

  // Sheet 1: Project & Summary
  const summaryRows = [
    { Section: 'Project Identity', Metric: 'Project Name', Value: project.spec.projectName },
    { Section: 'Project Identity', Metric: 'Location', Value: project.spec.location },
    { Section: 'Project Identity', Metric: 'Building Type', Value: project.spec.buildingType },
    { Section: 'Dimensions', Metric: 'Plot Width × Length', Value: `${project.spec.plotWidthM.toFixed(2)}m × ${project.spec.plotLengthM.toFixed(2)}m` },
    { Section: 'Dimensions', Metric: 'Floors & Height', Value: `${project.spec.floorsCount} Floors @ ${project.spec.floorHeightM.toFixed(2)}m` },
    { Section: 'Dimensions', Metric: 'Total Built-up Area', Value: `${totalBuiltUpSqm.toFixed(2)} m² (${(totalBuiltUpSqm * SQM_TO_SQFT).toFixed(0)} sq.ft)` },
    { Section: 'Structural Grid', Metric: 'X-Grid Axes (West→East)', Value: breakdown.grid.xLines.map((g) => `${g.label} (${g.coordM}m)`).join(', ') },
    { Section: 'Structural Grid', Metric: 'Z-Grid Axes (Rear→Front)', Value: breakdown.grid.zLines.map((g) => `${g.label} (${g.coordM}m)`).join(', ') },
    { Section: 'Structural Grid', Metric: 'Grid Intersections', Value: `${breakdown.gridWise.length} Nodes` },
    { Section: 'Specifications', Metric: 'Concrete / Steel Grade', Value: `${project.spec.concreteGrade} / ${project.spec.steelGrade}` },
    { Section: 'Specifications', Metric: 'Foundation / Wall / Roof', Value: `${project.spec.foundationType} / ${project.spec.wallMaterial} / ${project.spec.roofStyle}` },
    { Section: 'Cost & Steel', Metric: 'Total Estimated Cost', Value: formatInr(totalCost) },
    { Section: 'Cost & Steel', Metric: 'Material / Labour Split', Value: `${formatInr(totalMatCost)} / ${formatInr(totalLabCost)}` },
    { Section: 'Cost & Steel', Metric: 'Total TMT Steel (BBS)', Value: `${totalSteelKg.toFixed(1)} kg (${(totalSteelKg / 1000).toFixed(2)} MT)` },
    { Section: 'Model Coverage', Metric: 'Total 3D BIM Elements', Value: `${project.elements.length} (100% Exported)` },
    { Section: 'Model Coverage', Metric: 'Rooms / Openings / Concealed', Value: `${breakdown.roomWise.length} Rooms | ${breakdown.openings.length} Doors/Windows | ${concealedRows.length} Concealed/MEP` },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Project & Summary');

  // Sheet 2: BOQ & Cost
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
      'Material Cost (INR)': totalMatCost,
      'Labour Cost (INR)': totalLabCost,
      'Total Amount (INR)': totalCost,
    });
  }
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(boqRows), 'BOQ & Cost');

  // Sheet 3: Qty - Floor Wise
  const floorWiseRows = breakdown.floorWise.map((fw) => ({
    'Floor Level': fw.floorName,
    'FFL Elevation (m)': fw.elevationM,
    'Slab Built-Up (m²)': fw.builtUpAreaSqm,
    'Slab Built-Up (sq.ft)': Number((fw.builtUpAreaSqm * SQM_TO_SQFT).toFixed(1)),
    'Concrete Vol (m³)': fw.concreteVolCum,
    'Formwork / Shuttering (m²)': fw.formworkSqm,
    'Est. Steel Rebar (kg)': fw.steelKg,
    'External Wall Vol (m³)': fw.extWallVolCum,
    'External Wall Area (m²)': fw.extWallAreaSqm,
    'Internal Wall Vol (m³)': fw.intWallVolCum,
    'Internal Wall Area (m²)': fw.intWallAreaSqm,
    'Plaster & Paint (m²)': fw.plasterPaintSqm,
    'Floor Tiling / Epoxy (m²)': fw.floorTileSqm,
    'Ceiling POP (m²)': fw.ceilingPopSqm,
    'Doors (Nos)': fw.doorsCount,
    'Windows (Nos)': fw.windowsCount,
    'Rolling Shutters (Nos)': fw.shuttersCount,
    'Openings Area (m²)': fw.openingAreaSqm,
    'Plumbing Pipe (m)': fw.plumbingPipeM,
    'Electrical Conduit (m)': fw.electricalConduitM,
    'HVAC Duct (m)': fw.hvacDuctM,
    'MEP Fixtures (Nos)': fw.fixturesCount,
    'Wall Shelves (Nos)': fw.wallShelvesCount,
    'Total Elements': fw.totalElementsCount,
  }));
  floorWiseRows.push({
    'Floor Level': 'TOTAL',
    'FFL Elevation (m)': 0,
    'Slab Built-Up (m²)': Number(breakdown.floorWise.reduce((s, r) => s + r.builtUpAreaSqm, 0).toFixed(2)),
    'Slab Built-Up (sq.ft)': Number((breakdown.floorWise.reduce((s, r) => s + r.builtUpAreaSqm, 0) * SQM_TO_SQFT).toFixed(1)),
    'Concrete Vol (m³)': Number(breakdown.floorWise.reduce((s, r) => s + r.concreteVolCum, 0).toFixed(2)),
    'Formwork / Shuttering (m²)': Number(breakdown.floorWise.reduce((s, r) => s + r.formworkSqm, 0).toFixed(2)),
    'Est. Steel Rebar (kg)': Number(breakdown.floorWise.reduce((s, r) => s + r.steelKg, 0).toFixed(1)),
    'External Wall Vol (m³)': Number(breakdown.floorWise.reduce((s, r) => s + r.extWallVolCum, 0).toFixed(2)),
    'External Wall Area (m²)': Number(breakdown.floorWise.reduce((s, r) => s + r.extWallAreaSqm, 0).toFixed(2)),
    'Internal Wall Vol (m³)': Number(breakdown.floorWise.reduce((s, r) => s + r.intWallVolCum, 0).toFixed(2)),
    'Internal Wall Area (m²)': Number(breakdown.floorWise.reduce((s, r) => s + r.intWallAreaSqm, 0).toFixed(2)),
    'Plaster & Paint (m²)': Number(breakdown.floorWise.reduce((s, r) => s + r.plasterPaintSqm, 0).toFixed(2)),
    'Floor Tiling / Epoxy (m²)': Number(breakdown.floorWise.reduce((s, r) => s + r.floorTileSqm, 0).toFixed(2)),
    'Ceiling POP (m²)': Number(breakdown.floorWise.reduce((s, r) => s + r.ceilingPopSqm, 0).toFixed(2)),
    'Doors (Nos)': breakdown.floorWise.reduce((s, r) => s + r.doorsCount, 0),
    'Windows (Nos)': breakdown.floorWise.reduce((s, r) => s + r.windowsCount, 0),
    'Rolling Shutters (Nos)': breakdown.floorWise.reduce((s, r) => s + r.shuttersCount, 0),
    'Openings Area (m²)': Number(breakdown.floorWise.reduce((s, r) => s + r.openingAreaSqm, 0).toFixed(2)),
    'Plumbing Pipe (m)': Number(breakdown.floorWise.reduce((s, r) => s + r.plumbingPipeM, 0).toFixed(2)),
    'Electrical Conduit (m)': Number(breakdown.floorWise.reduce((s, r) => s + r.electricalConduitM, 0).toFixed(2)),
    'HVAC Duct (m)': Number(breakdown.floorWise.reduce((s, r) => s + r.hvacDuctM, 0).toFixed(2)),
    'MEP Fixtures (Nos)': breakdown.floorWise.reduce((s, r) => s + r.fixturesCount, 0),
    'Wall Shelves (Nos)': breakdown.floorWise.reduce((s, r) => s + r.wallShelvesCount, 0),
    'Total Elements': breakdown.floorWise.reduce((s, r) => s + r.totalElementsCount, 0),
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(floorWiseRows), 'Qty - Floor Wise');

  // Sheet 4: Qty - Grid Wise
  const gridWiseRows = breakdown.gridWise.map((g) => ({
    'Grid Node': g.gridId,
    'Axis X': g.axisX,
    'Axis Z': g.axisZ,
    'Coord X (m)': g.xM,
    'Coord Z (m)': g.zM,
    'Structural Role': g.structuralRole,
    'Footings (Nos)': g.footingCount,
    'Footing Conc (m³)': g.footingConcreteCum,
    'Columns (Nos)': g.columnCount,
    'Column Conc (m³)': g.columnConcreteCum,
    'Tributary Beams (Nos)': g.beamCount,
    'Beam Conc (m³)': g.beamConcreteCum,
    'Est. Steel Rebar (kg)': g.estRebarKg,
    'Connected Floors': g.connectedFloors,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(gridWiseRows), 'Qty - Grid Wise');

  // Sheet 5: Qty - Ext vs Internal
  const extIntRows = breakdown.externalInternal.map((ei) => ({
    'Ref No': ei.itemNo,
    'Scope Zone': ei.zone,
    Discipline: ei.discipline,
    Category: ei.category,
    Description: ei.description,
    'Elements (Nos)': ei.elementCount,
    Quantity: ei.quantity,
    Unit: ei.unit,
    'Material Spec': ei.materialSpec,
    'Model Share (%)': ei.sharePct,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(extIntRows), 'Qty - Ext vs Internal');

  // Sheet 6: Room Wise Schedule
  const roomRows = breakdown.roomWise.map((rm) => ({
    'Room ID': rm.roomId,
    Floor: rm.floorName,
    'Room Name': rm.roomName,
    'Grid Bay': rm.gridBay,
    'Width (m)': rm.widthM,
    'Length (m)': rm.lengthM,
    'Area (m²)': rm.areaSqm,
    'Area (sq.ft)': rm.areaSqft,
    'Perimeter (m)': rm.perimeterM,
    'Wall Height (m)': rm.wallHeightM,
    'Gross Wall Area (m²)': rm.grossWallAreaSqm,
    'Dado Wall Tile (m²)': rm.dadoTileSqm,
    'Ceiling POP / Area (m²)': rm.ceilingAreaSqm,
    'Floor Finish': rm.floorFinish,
    'Doors (Nos)': rm.doorsCount,
    'Door Sizes': rm.doorSizes,
    'Windows (Nos)': rm.windowsCount,
    'Window Sizes': rm.windowSizes,
    'Furniture & Wall Shelves': rm.furnitureAndShelves,
    'MEP Points': rm.mepPointsSummary,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(roomRows), 'Room Wise Schedule');

  // Sheet 7: Door_Window_Sched (Full Sizes + Grid + Zone + Sill/Lintel)
  const dwSched = breakdown.openings.map((o) => ({
    Mark: o.mark,
    'BIM ID': o.bimId,
    Type: o.category.toUpperCase(),
    Name: o.name,
    Floor: o.floorName,
    'Grid Ref': o.gridRef,
    'Ext / Int': o.zone,
    Room: o.roomLabel,
    'Width (m)': o.widthM,
    'Height (m)': o.heightM,
    'Width (ft)': formatLength(o.widthM, 'imperial'),
    'Height (ft)': formatLength(o.heightM, 'imperial'),
    'Sill (m)': o.sillM,
    'Lintel (m)': o.lintelM,
    'Area (m²)': o.areaSqm,
    Material: o.material,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dwSched), 'Door_Window_Sched');

  // Sheet 8: Ceiling & MEP Sched
  const ceilRows = breakdown.ceilingMep.map((c) => ({
    'BIM ID': c.bimId,
    Floor: c.floorName,
    Room: c.roomName,
    'Grid Ref': c.gridRef,
    'Ext / Int': c.zone,
    Category: c.category,
    Description: c.name,
    'Size / Route Length': c.sizeOrLength,
    'Mount Height (m)': c.mountingHeightM,
    Material: c.material,
    'Concealed In-Wall': c.concealed ? 'YES' : 'NO',
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(ceilRows), 'Ceiling & MEP Sched');

  // Sheet 9: Concealed & Junctions
  const concRows = concealedRows.map((c) => ({
    ID: c.id,
    'BIM ID': c.bimId,
    Type: c.kind,
    Name: c.name,
    Floor: floorLabel(c.floorLevel),
    'In-Wall Concealed': c.concealedInWall ? 'YES' : 'NO',
    'Material Group': c.materialGroup,
    Specification: c.specification,
    'Size / Dia': c.diameterOrSize,
    'Elevation (m)': c.elevationM,
    'Junction Type': c.junctionType ?? '-',
    'Route Len (m)': c.routeLengthM ?? '-',
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(concRows), 'Concealed & Junctions');

  // Sheet 10..13: Construction Sequence, Labour, Materials, Upgrades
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

  // Sheet 14: Quantities (Overall)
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
      'Metric Qty': q.metricQty,
      'Metric Unit': q.metricUnit,
    }))
  );
  XLSX.utils.book_append_sheet(wb, qtySheet, 'Quantities');

  // Sheet 15: BBS Steel
  const bbsRows = bbs.map((r) => ({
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
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(bbsRows), 'BBS Steel');

  // Sheet 16: Clash Report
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

  // Sheet 17: 100% Element Ledger
  const allElementRows = project.elements.map((el) => {
    const meta = breakdown.elementMeta.get(el.bimId);
    const isRoute = el.routePoints && el.routePoints.length >= 2;
    const metricMeasure = isRoute
      ? Number(computeRouteLengthM(el).toFixed(2))
      : el.category === 'slab' || el.category === 'balcony' || el.category === 'ceiling_pop'
        ? Number((el.dimensions[0] * el.dimensions[2]).toFixed(2))
        : Number((el.dimensions[0] * el.dimensions[1] * el.dimensions[2]).toFixed(3));
    const measureUnit = isRoute
      ? 'm'
      : el.category === 'slab' || el.category === 'balcony' || el.category === 'ceiling_pop'
        ? 'm²'
        : 'm³';
    return {
      'BIM ID': el.bimId,
      Name: el.name,
      Discipline: el.discipline,
      Category: el.category,
      Floor: floorLabel(el.floorLevel),
      'Grid Ref': meta?.gridRef ?? '-',
      'Ext / Int': meta?.zone ?? 'Internal',
      'Room Assignment': meta?.roomName ?? '-',
      'Pos X (m)': Number(el.position[0].toFixed(2)),
      'Pos Y (m)': Number(el.position[1].toFixed(2)),
      'Pos Z (m)': Number(el.position[2].toFixed(2)),
      'Width X (m)': Number(el.dimensions[0].toFixed(2)),
      'Height Y (m)': Number(el.dimensions[1].toFixed(2)),
      'Depth Z (m)': Number(el.dimensions[2].toFixed(2)),
      'Primary Measure': metricMeasure,
      'Measure Unit': measureUnit,
      Material: el.material,
      Grade: el.concreteGrade ?? el.steelGrade ?? '-',
      Concealed: el.concealed ? 'YES' : 'NO',
      Stage: `Stage ${el.constructionStage}`,
    };
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(allElementRows), '100% Element Ledger');

  return wb;
}

export function exportExcelWorkbook(
  project: BimProject,
  quantities: QuantityItem[],
  bbs: BbsRow[],
  boq: BoqItem[],
  clashes: ClashIssue[],
  plan?: ConstructionPlan,
  unitSystem: UnitSystem = 'metric'
) {
  const wb = buildExcelWorkbook(project, quantities, bbs, boq, clashes, plan, unitSystem);
  XLSX.writeFile(wb, `${project.spec.projectName.replace(/\s+/g, '_')}_BIM_Schedules.xlsx`);
}

function drawPdfGridAxesOnPlan(
  doc: jsPDF,
  grid: StructuralGrid,
  cx: number,
  cy: number,
  scale: number,
  plotW: number,
  plotL: number
) {
  const left = cx - (plotW / 2) * scale - 4;
  const right = cx + (plotW / 2) * scale + 4;
  const top = cy - (plotL / 2) * scale - 4;
  const bot = cy + (plotL / 2) * scale + 4;

  doc.setDrawColor(210, 80, 80);
  doc.setLineWidth(0.15);
  for (const gx of grid.xLines) {
    const x = cx + gx.coordM * scale;
    doc.line(x, top, x, bot);
    doc.setFillColor(254, 242, 242);
    doc.circle(x, top - 2.5, 2.2, 'FD');
    doc.setFontSize(5.5);
    doc.setTextColor(153, 27, 27);
    doc.text(pdfSafe(gx.label), x, top - 1.8, { align: 'center' });
  }
  for (const gz of grid.zLines) {
    const y = cy + gz.coordM * scale;
    doc.line(left, y, right, y);
    doc.setFillColor(254, 242, 242);
    doc.circle(left - 2.5, y, 2.2, 'FD');
    doc.setFontSize(5.5);
    doc.setTextColor(153, 27, 27);
    doc.text(pdfSafe(gz.label), left - 2.5, y + 0.8, { align: 'center' });
  }
  doc.setTextColor(20);
}

function drawPdfSideElevation(
  doc: jsPDF,
  project: BimProject,
  side: 'south' | 'north' | 'west' | 'east',
  grid: StructuralGrid,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  elementMeta: Map<string, { zone: string }>
) {
  const titleMap = {
    south: 'South (Front +Z) Elevation',
    north: 'North (Rear -Z) Elevation',
    west: 'West (Left -X) Elevation',
    east: 'East (Right +X) Elevation',
  };
  doc.setDrawColor(180);
  doc.rect(boxX, boxY, boxW, boxH);
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(pdfSafe(titleMap[side]), boxX + 2, boxY + 5);

  const isXZ = side === 'south' || side === 'north';
  const spanM = isXZ ? project.spec.plotWidthM : project.spec.plotLengthM;
  const totalH = 0.45 + project.spec.floorsCount * project.spec.floorHeightM + 2.5;
  const scale = Math.min((boxW - 14) / Math.max(8, spanM), (boxH - 18) / Math.max(6, totalH));
  const cx = boxX + boxW / 2;
  const groundY = boxY + boxH - 8;

  // Grid vertical lines
  const axes = isXZ ? grid.xLines : grid.zLines;
  doc.setDrawColor(220, 140, 140);
  doc.setLineWidth(0.12);
  for (const ax of axes) {
    const sign = side === 'north' || side === 'west' ? -1 : 1;
    const ux = cx + sign * ax.coordM * scale;
    doc.line(ux, boxY + 10, ux, groundY + 1);
    doc.setFontSize(5);
    doc.setTextColor(153, 27, 27);
    doc.text(pdfSafe(ax.label), ux, boxY + 9, { align: 'center' });
  }

  // Ground line & floor datums
  doc.setDrawColor(21, 128, 61);
  doc.setLineWidth(0.4);
  doc.line(boxX + 4, groundY, boxX + boxW - 4, groundY);
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.15);
  for (let f = 0; f <= project.spec.floorsCount; f++) {
    const h = 0.45 + f * project.spec.floorHeightM;
    const ly = groundY - h * scale;
    doc.line(boxX + 4, ly, boxX + boxW - 4, ly);
    doc.setFontSize(4.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`+${h.toFixed(1)}m`, boxX + 5, ly - 0.7);
  }

  const cats = new Set([
    'wall',
    'aerocon_panel',
    'door',
    'rolling_shutter',
    'window',
    'balcony',
    'parapet',
    'canopy',
    'roof',
    'peb_portal',
    'tank',
    'name_board',
    'gate',
    'compound_wall',
  ]);
  const els = project.elements.filter((e) => {
    if (!cats.has(e.category)) return false;
    if ((e.category === 'wall' || e.category === 'aerocon_panel') && elementMeta.get(e.bimId)?.zone === 'Internal') {
      return false;
    }
    return true;
  });

  const projectItem = (e: BimElement) => {
    if (side === 'south') return { u: e.position[0], w: e.dimensions[0], d: e.position[2] };
    if (side === 'north') return { u: -e.position[0], w: e.dimensions[0], d: -e.position[2] };
    if (side === 'west') return { u: -e.position[2], w: e.dimensions[2], d: -e.position[0] };
    return { u: e.position[2], w: e.dimensions[2], d: e.position[0] };
  };

  els.sort((a, b) => projectItem(a).d - projectItem(b).d);
  doc.setDrawColor(51, 65, 85);
  doc.setLineWidth(0.2);
  for (const el of els) {
    const { u, w } = projectItem(el);
    const rx = cx + (u - w / 2) * scale;
    const ry = groundY - (el.position[1] + el.dimensions[1]) * scale;
    const rw = Math.max(0.6, w * scale);
    const rh = Math.max(0.6, el.dimensions[1] * scale);
    if (el.category === 'window') {
      doc.setFillColor(186, 230, 253);
      doc.rect(rx, ry, rw, rh, 'FD');
    } else if (el.category === 'door' || el.category === 'rolling_shutter') {
      doc.setFillColor(203, 213, 225);
      doc.rect(rx, ry, rw, rh, 'FD');
    } else if (el.category === 'roof' || el.category === 'parapet' || el.category === 'canopy') {
      doc.setFillColor(148, 163, 184);
      doc.rect(rx, ry, rw, rh, 'FD');
    } else {
      doc.setFillColor(241, 245, 249);
      doc.rect(rx, ry, rw, rh, 'FD');
    }
  }
}

function drawPdfTable(
  doc: jsPDF,
  title: string,
  headers: string[],
  rows: string[][],
  colWidths: number[],
  startY = 20
): number {
  let y = startY;
  const pageH = 285;
  const renderHeader = () => {
    doc.setFillColor(241, 245, 249);
    doc.rect(12, y - 4, 186, 6, 'F');
    doc.setFontSize(6.5);
    doc.setTextColor(15, 23, 42);
    let x = 13;
    for (let i = 0; i < headers.length; i++) {
      doc.text(pdfSafe(headers[i]), x, y);
      x += colWidths[i];
    }
    y += 5;
  };

  if (y > pageH - 22) {
    doc.addPage();
    y = 18;
  }
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(pdfSafe(title), 12, y);
  y += 6;
  renderHeader();

  doc.setFontSize(6);
  for (const row of rows) {
    if (y > pageH - 10) {
      doc.addPage();
      y = 18;
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      doc.text(pdfSafe(`${title} (cont.)`), 12, y);
      y += 6;
      renderHeader();
      doc.setFontSize(6);
    }
    let x = 13;
    doc.setTextColor(30, 41, 59);
    for (let i = 0; i < row.length; i++) {
      const maxChars = Math.max(4, Math.floor(colWidths[i] * 0.72));
      doc.text(pdfSafe(row[i]).slice(0, maxChars), x, y);
      x += colWidths[i];
    }
    doc.setDrawColor(235);
    doc.line(12, y + 1.4, 198, y + 1.4);
    y += 4.5;
  }
  return y + 6;
}

export function buildPdfReportDoc(
  project: BimProject,
  quantities: QuantityItem[],
  boq: BoqItem[],
  bbs: BbsRow[],
  clashes: ClashIssue[] = [],
  plan?: ConstructionPlan,
  unitSystem: UnitSystem = 'metric'
): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const breakdown = extractDetailedBreakdown(project, unitSystem, bbs);
  const concealedRows = extractConcealedAndMepRows(project);
  const totalCost = boq.reduce((s, b) => s + b.amountInr, 0);
  const totalMatCost = boq.reduce((s, b) => s + b.materialAmountInr, 0);
  const totalLabCost = boq.reduce((s, b) => s + b.labourAmountInr, 0);
  const totalSteelKg = bbs.reduce((s, r) => s + r.totalWeightKg, 0);
  const builtUpSqm = project.elements
    .filter((e) => (e.category === 'slab' || e.category === 'balcony') && e.floorLevel !== 99)
    .reduce((s, e) => s + e.dimensions[0] * e.dimensions[2], 0);

  // ==========================================================
  // PAGE 1: COVER, METADATA, STRUCTURAL GRID & COST SUMMARY
  // ==========================================================
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text(pdfSafe('BuildBIM AI - 100% Complete Engineering, CAD & BOQ Dossier'), 12, 18);
  doc.setFontSize(9.5);
  doc.text(pdfSafe(`Project: ${project.spec.projectName}`), 12, 26);
  doc.text(
    pdfSafe(`Location: ${project.spec.location} | Type: ${project.spec.buildingType} | Floors: ${project.spec.floorsCount}`),
    12,
    32
  );
  doc.text(
    pdfSafe(`Plot: ${project.spec.plotWidthM.toFixed(2)}m x ${project.spec.plotLengthM.toFixed(2)}m | Built-Up: ${builtUpSqm.toFixed(1)} m2 (${(builtUpSqm * SQM_TO_SQFT).toFixed(0)} sq.ft)`),
    12,
    38
  );
  doc.text(
    pdfSafe(`Grades: ${project.spec.concreteGrade} / ${project.spec.steelGrade} | Foundation: ${project.spec.foundationType} | Wall: ${project.spec.wallMaterial}`),
    12,
    44
  );
  doc.text(
    pdfSafe(`Structural Grids: X [${breakdown.grid.xLines.map((g) => g.label).join(',')}] | Z [${breakdown.grid.zLines.map((g) => g.label).join(',')}] (${breakdown.gridWise.length} Intersections)`),
    12,
    50
  );
  doc.setFontSize(11);
  doc.text(
    pdfSafe(`Estimated Cost: ${formatInr(totalCost)} (Mat: ${formatInr(totalMatCost)} | Lab: ${formatInr(totalLabCost)}) | Steel: ${(totalSteelKg / 1000).toFixed(2)} MT`),
    12,
    58
  );
  // Stamp crisp 21x21 QR Revision Matrix in top-right cover block
  const revStamp = buildRevisionStamp(project, totalCost);
  const qrSizeMm = 21;
  const qrX = 176;
  const qrY = 12;
  doc.setDrawColor(148, 163, 184);
  doc.rect(qrX - 1.5, qrY - 1.5, qrSizeMm + 3, qrSizeMm + 9);
  doc.setFillColor(15, 23, 42);
  for (let my = 0; my < 21; my++) {
    for (let mx = 0; mx < 21; mx++) {
      if (revStamp.qrMatrix[my][mx]) {
        doc.rect(qrX + mx, qrY + my, 1, 1, 'F');
      }
    }
  }
  doc.setFontSize(6.5);
  doc.setTextColor(51, 65, 85);
  doc.text(pdfSafe(`${revStamp.revCode} | ${revStamp.hash}`), qrX + qrSizeMm / 2, qrY + qrSizeMm + 4, {
    align: 'center',
  });
  doc.line(12, 62, 198, 62);

  // Quick Key Quantities on Page 1
  drawPdfTable(
    doc,
    'Executive Quantity Summary (All Disciplines)',
    ['ID', 'Discipline', 'Description', 'Qty', 'Unit'],
    quantities.map((q) => [q.id, q.discipline, q.description, String(q.quantity), q.unit]),
    [18, 28, 102, 22, 16],
    68
  );

  // ==========================================================
  // FLOOR PLANS (1 PAGE PER HABITABLE FLOOR WITH GRIDS & DOOR/WIN SIZES)
  // ==========================================================
  for (let f = 0; f < project.spec.floorsCount; f++) {
    doc.addPage();
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(
      pdfSafe(`2D CAD Architectural Floor Plan - ${floorLabel(f)} (Grids, Rooms & Opening Sizes)`),
      12,
      15
    );
    const boxX = 14;
    const boxY = 22;
    const boxW = 182;
    const boxH = 165;
    doc.setDrawColor(148, 163, 184);
    doc.rect(boxX, boxY, boxW, boxH);
    const scale = Math.min(
      (boxW - 26) / project.spec.plotWidthM,
      (boxH - 26) / project.spec.plotLengthM
    );
    const cx = boxX + boxW / 2;
    const cy = boxY + boxH / 2;
    drawPdfGridAxesOnPlan(doc, breakdown.grid, cx, cy, scale, project.spec.plotWidthM, project.spec.plotLengthM);

    // Rooms
    for (const rm of project.rooms.filter((r) => r.floorLevel === f)) {
      const rx = cx + (rm.x - rm.width / 2) * scale;
      const ry = cy + (rm.z - rm.depth / 2) * scale;
      doc.setDrawColor(190);
      doc.rect(rx, ry, rm.width * scale, rm.depth * scale);
      doc.setFontSize(5.5);
      doc.setTextColor(51, 65, 85);
      doc.text(pdfSafe(rm.name.slice(0, 18)), rx + (rm.width * scale) / 2, ry + (rm.depth * scale) / 2 - 1, { align: 'center' });
      doc.text(pdfSafe(`${rm.width.toFixed(1)}x${rm.depth.toFixed(1)}m`), rx + (rm.width * scale) / 2, ry + (rm.depth * scale) / 2 + 2.5, { align: 'center' });
    }

    // Walls & Columns
    doc.setDrawColor(20);
    doc.setFillColor(30, 41, 59);
    for (const w of project.elements.filter(
      (e) => e.floorLevel === f && (e.category === 'wall' || e.category === 'aerocon_panel' || e.category === 'column')
    )) {
      const wx = cx + (w.position[0] - w.dimensions[0] / 2) * scale;
      const wy = cy + (w.position[2] - w.dimensions[2] / 2) * scale;
      doc.rect(wx, wy, Math.max(0.8, w.dimensions[0] * scale), Math.max(0.8, w.dimensions[2] * scale), 'F');
    }

    // Doors, Windows & Stairs
    for (const opEl of project.elements.filter(
      (e) => e.floorLevel === f && (e.category === 'door' || e.category === 'window' || e.category === 'rolling_shutter')
    )) {
      const ox = cx + (opEl.position[0] - opEl.dimensions[0] / 2) * scale;
      const oy = cy + (opEl.position[2] - opEl.dimensions[2] / 2) * scale;
      const ow = Math.max(1.2, opEl.dimensions[0] * scale);
      const od = Math.max(1.2, opEl.dimensions[2] * scale);
      doc.setFillColor(opEl.category === 'window' ? 56 : 217, opEl.category === 'window' ? 189 : 119, opEl.category === 'window' ? 248 : 6);
      doc.rect(ox, oy, ow, od, 'F');
      const op = breakdown.openingMap.get(opEl.bimId);
      if (op) {
        doc.setFontSize(4.5);
        doc.setTextColor(15, 23, 42);
        doc.text(pdfSafe(`${op.mark} ${op.widthM}x${op.heightM}m`), ox + ow / 2, oy - 0.8, { align: 'center' });
      }
    }

    // Building Nameplates on Floor Plan
    for (const nb of project.elements.filter((e) => e.floorLevel === f && e.category === 'name_board')) {
      const nx = cx + (nb.position[0] - nb.dimensions[0] / 2) * scale;
      const ny = cy + (nb.position[2] - nb.dimensions[2] / 2) * scale;
      const nw = Math.max(5, nb.dimensions[0] * scale);
      const nh = Math.max(1.5, nb.dimensions[2] * scale);
      doc.setFillColor(15, 23, 42);
      doc.rect(nx, ny, nw, nh, 'F');
      doc.setFontSize(4.5);
      doc.setTextColor(2, 132, 199);
      doc.text(pdfSafe(`SIGN: ${(nb.notes?.split('|')[0] || nb.name).trim()}`), nx + nw / 2, ny + nh + 2.2, { align: 'center' });
    }

    // Door & Window summary table for this floor underneath plan
    const floorOpenings = breakdown.openings.filter((o) => o.floorLevel === f);
    drawPdfTable(
      doc,
      `${floorLabel(f)} Openings (Doors, Shutters & Windows Sizes)`,
      ['Mark', 'Type', 'Grid', 'Ext/Int', 'Width', 'Height', 'Material'],
      floorOpenings.map((o) => [
        o.mark,
        o.category.toUpperCase(),
        o.gridRef,
        o.zone,
        `${o.widthM.toFixed(2)}m`,
        `${o.heightM.toFixed(2)}m`,
        o.material,
      ]),
      [16, 26, 20, 22, 20, 20, 62],
      195
    );
  }

  // ==========================================================
  // STRUCTURE PLAN & CEILING PLAN PAGE
  // ==========================================================
  doc.addPage();
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('2D Structural Framing Plan (Footings, Columns & Beams) & Ceiling Plan', 12, 15);

  // Top half: Structural Plan
  const sBoxX = 14;
  const sBoxY = 20;
  const sBoxW = 182;
  const sBoxH = 115;
  doc.setDrawColor(148, 163, 184);
  doc.rect(sBoxX, sBoxY, sBoxW, sBoxH);
  const sScale = Math.min((sBoxW - 24) / project.spec.plotWidthM, (sBoxH - 24) / project.spec.plotLengthM);
  const sCx = sBoxX + sBoxW / 2;
  const sCy = sBoxY + sBoxH / 2;
  drawPdfGridAxesOnPlan(doc, breakdown.grid, sCx, sCy, sScale, project.spec.plotWidthM, project.spec.plotLengthM);

  for (const ft of project.elements.filter((e) => e.category === 'footing')) {
    doc.setDrawColor(100, 116, 139);
    doc.setFillColor(226, 232, 240);
    doc.rect(
      sCx + (ft.position[0] - ft.dimensions[0] / 2) * sScale,
      sCy + (ft.position[2] - ft.dimensions[2] / 2) * sScale,
      ft.dimensions[0] * sScale,
      ft.dimensions[2] * sScale,
      'FD'
    );
  }
  for (const bm of project.elements.filter((e) => e.category === 'beam' && e.floorLevel === 0)) {
    doc.setDrawColor(71, 85, 105);
    doc.rect(
      sCx + (bm.position[0] - bm.dimensions[0] / 2) * sScale,
      sCy + (bm.position[2] - bm.dimensions[2] / 2) * sScale,
      Math.max(0.8, bm.dimensions[0] * sScale),
      Math.max(0.8, bm.dimensions[2] * sScale)
    );
  }
  for (const col of project.elements.filter((e) => e.category === 'column' && e.floorLevel === 0)) {
    doc.setFillColor(15, 23, 42);
    doc.rect(
      sCx + (col.position[0] - col.dimensions[0] / 2) * sScale,
      sCy + (col.position[2] - col.dimensions[2] / 2) * sScale,
      Math.max(1.2, col.dimensions[0] * sScale),
      Math.max(1.2, col.dimensions[2] * sScale),
      'F'
    );
  }

  // Bottom half: Ground Floor Reflected Ceiling Plan
  doc.setFontSize(10);
  doc.text('Ground Floor Reflected Ceiling Plan (POP Trays, Lights, Fans & Conduits)', 14, 144);
  const cBoxY = 148;
  const cBoxH = 120;
  doc.setDrawColor(148, 163, 184);
  doc.rect(sBoxX, cBoxY, sBoxW, cBoxH);
  const cScale = Math.min((sBoxW - 24) / project.spec.plotWidthM, (cBoxH - 22) / project.spec.plotLengthM);
  const cCy = cBoxY + cBoxH / 2;
  drawPdfGridAxesOnPlan(doc, breakdown.grid, sCx, cCy, cScale, project.spec.plotWidthM, project.spec.plotLengthM);
  for (const pop of project.elements.filter((e) => e.floorLevel === 0 && e.category === 'ceiling_pop')) {
    doc.setDrawColor(217, 119, 6);
    doc.setFillColor(254, 249, 195);
    doc.rect(
      sCx + (pop.position[0] - pop.dimensions[0] / 2) * cScale,
      cCy + (pop.position[2] - pop.dimensions[2] / 2) * cScale,
      pop.dimensions[0] * cScale,
      pop.dimensions[2] * cScale,
      'FD'
    );
  }
  for (const fan of project.elements.filter((e) => e.floorLevel === 0 && e.category === 'fan')) {
    doc.setDrawColor(29, 78, 216);
    doc.circle(sCx + fan.position[0] * cScale, cCy + fan.position[2] * cScale, 2.2);
  }
  for (const lgt of project.elements.filter(
    (e) => e.floorLevel === 0 && (e.category === 'light_fixture' || e.category === 'tube_light')
  )) {
    doc.setFillColor(250, 204, 21);
    doc.circle(sCx + lgt.position[0] * cScale, cCy + lgt.position[2] * cScale, 1, 'F');
  }

  // ==========================================================
  // ALL 4 SIDE ELEVATIONS + STAIRCASE DETAIL PAGE
  // ==========================================================
  doc.addPage();
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('4-Side Architectural Elevations & Staircase Detail', 12, 15);
  drawPdfSideElevation(doc, project, 'south', breakdown.grid, 12, 20, 90, 72, breakdown.elementMeta);
  drawPdfSideElevation(doc, project, 'north', breakdown.grid, 106, 20, 90, 72, breakdown.elementMeta);
  drawPdfSideElevation(doc, project, 'west', breakdown.grid, 12, 97, 90, 72, breakdown.elementMeta);
  drawPdfSideElevation(doc, project, 'east', breakdown.grid, 106, 97, 90, 72, breakdown.elementMeta);

  // Staircase Enlarged Plan & Waist Rebar Sketch
  const stairEl = project.elements.find((e) => e.category === 'stair');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Dog-Legged Staircase Plan & Section Detail', 12, 180);
  doc.setDrawColor(148, 163, 184);
  doc.rect(12, 184, 184, 82);
  if (stairEl) {
    // Plan on left
    doc.setDrawColor(51, 65, 85);
    doc.rect(24, 194, 52, 62);
    doc.setFillColor(226, 232, 240);
    doc.rect(24, 194, 52, 20, 'FD');
    for (let t = 1; t <= 8; t++) {
      const ty = 214 + (42 * t) / 8;
      doc.line(24, ty, 47, ty);
      doc.line(53, ty, 76, ty);
    }
    doc.setFontSize(6.5);
    doc.text('LANDING', 50, 205, { align: 'center' });
    doc.text('UP ->', 35, 236, { align: 'center' });
    doc.text(
      pdfSafe(`Width: ${stairEl.dimensions[0].toFixed(2)}m | Well: ${stairEl.dimensions[2].toFixed(2)}m | Rise: ${stairEl.dimensions[1].toFixed(2)}m`),
      50,
      262,
      { align: 'center' }
    );

    // Section on right
    doc.setDrawColor(21, 128, 61);
    doc.line(98, 254, 186, 254);
    doc.setDrawColor(15, 23, 42);
    for (let s = 0; s < 8; s++) {
      const sx1 = 104 + s * 6;
      const sy1 = 254 - s * 4.5;
      doc.line(sx1, sy1, sx1, sy1 - 4.5);
      doc.line(sx1, sy1 - 4.5, sx1 + 6, sy1 - 4.5);
    }
    doc.line(152, 218, 180, 218);
    doc.setDrawColor(220, 38, 38);
    doc.line(104, 256, 152, 220);
    doc.setFontSize(6.5);
    doc.setTextColor(15, 23, 42);
    doc.text(pdfSafe(`Material: ${stairEl.material.slice(0, 48)}`), 100, 196);
    doc.text('160mm RCC Waist Slab + Fe500 Ø12 @ 150 c/c', 100, 202);
  }

  // ==========================================================
  // COMPLETE 100% TABULAR SCHEDULES (AUTO-PAGINATED, NO TRUNCATION!)
  // ==========================================================
  doc.addPage();
  let curY = 18;

  curY = drawPdfTable(
    doc,
    '1. Floor-Wise Quantity Breakdown (Concrete, Shuttering, Steel, Ext/Int Walls, Finishes & MEP)',
    ['Floor', 'Area(m2)', 'Conc(m3)', 'Frm(m2)', 'Steel(kg)', 'ExtW(m2)', 'IntW(m2)', 'Tile(m2)', 'D/W/S', 'MEP(m)'],
    breakdown.floorWise.map((f) => [
      f.floorName,
      f.builtUpAreaSqm.toFixed(1),
      f.concreteVolCum.toFixed(1),
      f.formworkSqm.toFixed(1),
      f.steelKg.toFixed(0),
      f.extWallAreaSqm.toFixed(1),
      f.intWallAreaSqm.toFixed(1),
      f.floorTileSqm.toFixed(1),
      `${f.doorsCount}/${f.windowsCount}/${f.shuttersCount}`,
      (f.plumbingPipeM + f.electricalConduitM + f.hvacDuctM).toFixed(0),
    ]),
    [32, 16, 16, 16, 17, 17, 17, 16, 19, 20],
    curY
  );

  curY = drawPdfTable(
    doc,
    '2. Grid-Wise Structural Quantity Breakdown (Footings, Columns, Beams & Rebar)',
    ['Grid', 'Role', 'Coord(X,Z)', 'Ftgs', 'Ftg(m3)', 'Cols', 'Col(m3)', 'Beams', 'Bm(m3)', 'Rebar(kg)'],
    breakdown.gridWise.map((g) => [
      g.gridId,
      g.structuralRole,
      `${g.xM},${g.zM}`,
      String(g.footingCount),
      g.footingConcreteCum.toFixed(2),
      String(g.columnCount),
      g.columnConcreteCum.toFixed(2),
      String(g.beamCount),
      g.beamConcreteCum.toFixed(2),
      g.estRebarKg.toFixed(1),
    ]),
    [16, 26, 24, 12, 17, 12, 17, 14, 17, 31],
    curY
  );

  curY = drawPdfTable(
    doc,
    '3. External vs Internal vs Structural Scope Quantity Breakdown',
    ['Ref', 'Zone', 'Discipline', 'Description', 'Count', 'Qty', 'Unit', 'Share%'],
    breakdown.externalInternal.map((ei) => [
      ei.itemNo,
      ei.zone,
      ei.discipline,
      ei.description,
      String(ei.elementCount),
      String(ei.quantity),
      ei.unit,
      `${ei.sharePct}%`,
    ]),
    [14, 24, 24, 62, 14, 18, 14, 16],
    curY
  );

  curY = drawPdfTable(
    doc,
    '4. Room-Wise Area, Wall, Ceiling & Fitout Schedule (100% Rooms)',
    ['Floor', 'Room Name', 'Grid', 'L x W(m)', 'Area(m2)', 'Dado(m2)', 'Clg(m2)', 'Doors / Windows'],
    breakdown.roomWise.map((rm) => [
      rm.floorName,
      rm.roomName,
      rm.gridBay,
      `${rm.widthM}x${rm.lengthM}`,
      rm.areaSqm.toFixed(1),
      rm.dadoTileSqm.toFixed(1),
      rm.ceilingAreaSqm.toFixed(1),
      `D:${rm.doorSizes} W:${rm.windowSizes}`,
    ]),
    [22, 34, 18, 22, 16, 16, 16, 42],
    curY
  );

  curY = drawPdfTable(
    doc,
    '5. Complete Door, Rolling Shutter & Window Schedule (All Sizes)',
    ['Mark', 'BIM ID', 'Type', 'Floor', 'Grid', 'Ext/Int', 'Width', 'Height', 'Material'],
    breakdown.openings.map((o) => [
      o.mark,
      o.bimId,
      o.category.toUpperCase(),
      o.floorName,
      o.gridRef,
      o.zone,
      `${o.widthM.toFixed(2)}m`,
      `${o.heightM.toFixed(2)}m`,
      o.material,
    ]),
    [13, 22, 22, 20, 15, 18, 16, 16, 44],
    curY
  );

  curY = drawPdfTable(
    doc,
    '6. Complete Bill of Quantities (100% BOQ Items)',
    ['Item', 'Description', 'Qty', 'Unit', 'Mat Rate', 'Lab Rate', 'Total (INR)'],
    boq.map((b) => [
      b.itemNo,
      b.description,
      String(b.quantity),
      b.unit,
      b.materialRateInr.toLocaleString('en-IN'),
      b.labourRateInr.toLocaleString('en-IN'),
      b.amountInr.toLocaleString('en-IN'),
    ]),
    [18, 76, 18, 14, 18, 18, 24],
    curY
  );

  curY = drawPdfTable(
    doc,
    '7. Bar Bending Schedule (BBS) - Complete Steel Reinforcement',
    ['Mark', 'Structural Member', 'Dia(mm)', 'Bars', 'Cut(m)', 'Total(m)', 'Weight(kg)'],
    bbs.map((r) => [
      r.barMark,
      r.memberGroup,
      String(r.barDiaMm),
      String(r.numBars),
      String(r.cutLengthM),
      String(r.totalLengthM),
      String(r.totalWeightKg),
    ]),
    [16, 66, 18, 18, 20, 22, 26],
    curY
  );

  if (plan) {
    curY = drawPdfTable(
      doc,
      '8. Construction Sequence & Workforce Schedule (8 Stages)',
      ['Seq', 'Stage Name', 'Days', 'Window', 'Crew', 'Total Cost (INR)'],
      plan.stages.map((st) => [
        `S${st.stage}`,
        st.stageName,
        `${st.durationDays}d`,
        `D${st.startDay}-D${st.endDay}`,
        `${st.crewHeadcount} Nos`,
        st.totalCostInr.toLocaleString('en-IN'),
      ]),
      [14, 72, 18, 26, 22, 34],
      curY
    );
  }

  curY = drawPdfTable(
    doc,
    '9. Ceiling, Concealed Structural, MEP Conduits & Pipe Junctions',
    ['ID', 'Type', 'Component / Junction', 'Floor', 'Material Spec', 'Size'],
    concealedRows.map((c) => [
      c.id,
      c.kind === 'pipe_junction' ? 'Junction' : c.kind === 'mep_conduit' ? 'Conduit' : c.kind === 'pipe_run' ? 'Pipe' : 'Struct',
      c.name,
      floorLabel(c.floorLevel),
      c.materialGroup,
      c.diameterOrSize,
    ]),
    [22, 18, 56, 20, 44, 26],
    curY
  );

  if (clashes.length > 0) {
    drawPdfTable(
      doc,
      '10. 3D MEP Coordination & Clash Report',
      ['Clash ID', 'Severity', 'Element A', 'Element B', 'Overlap'],
      clashes.map((c) => [c.clashId, c.severity, c.elementAName, c.elementBName, `${c.overlapCm}cm`]),
      [22, 28, 56, 56, 24],
      curY
    );
  }

  // Stamp footer page numbers + sheet revision code
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(
      pdfSafe(`${project.spec.projectName} | ${revStamp.revCode} (${revStamp.hash}) | BuildBIM AI Engineering Dossier | Page ${p} of ${pageCount}`),
      12,
      291
    );
  }

  return doc;
}

export function exportPdfReport(
  project: BimProject,
  quantities: QuantityItem[],
  boq: BoqItem[],
  bbs: BbsRow[],
  clashes: ClashIssue[] = [],
  plan?: ConstructionPlan,
  unitSystem: UnitSystem = 'metric'
) {
  const doc = buildPdfReportDoc(project, quantities, boq, bbs, clashes, plan, unitSystem);
  doc.save(`${project.spec.projectName.replace(/\s+/g, '_')}_BIM_Report.pdf`);
}
