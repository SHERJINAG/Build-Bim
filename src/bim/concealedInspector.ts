import type { BimElement, BimProject, Discipline } from './types';

export type ConcealedItemKind =
  | 'structural_concealed'
  | 'mep_conduit'
  | 'pipe_run'
  | 'pipe_junction';

export interface ConcealedMepRow {
  id: string;
  bimId: string;
  name: string;
  kind: ConcealedItemKind;
  discipline: Discipline;
  category: string;
  floorLevel: number;
  concealedInWall: boolean;
  material: string;
  materialGroup: string;
  specification: string;
  diameterOrSize: string;
  elevationM: number;
  position: [number, number, number];
  junctionType?: string;
  routeLengthM?: number;
  bendCount?: number;
}

export interface ConcealedMepFilter {
  kind: 'all' | ConcealedItemKind;
  floorLevel: number | 'all';
  materialGroup: string;
  concealedOnly: boolean;
  search: string;
}

const STRUCTURAL_CATEGORIES = new Set(['column', 'beam', 'lintel', 'rebar_cage']);
const PIPE_CATEGORIES = new Set(['pipe_supply', 'pipe_drain', 'pipe_rain']);
const PIPE_EQUIP_CATEGORIES = new Set(['pump', 'tank', 'septic_tank', 'borewell', 'electric_motor']);
const CONDUIT_CATEGORIES = new Set(['conduit', 'db_panel', 'eb_meter']);

export function classifyMaterialGroup(el: BimElement, isJunction = false): string {
  const mat = (el.material || '').toLowerCase();
  if (isJunction) {
    if (el.category === 'pipe_supply') return 'CPVC SDR-11 Brass/Solvent Fittings';
    if (el.category === 'pipe_drain' || el.category === 'pipe_rain') return 'UPVC SWR Inspection Tees & Elbows';
    return 'FRLS PVC Conduit Junction Boxes';
  }
  if (el.category === 'conduit' || mat.includes('frls')) return 'FRLS PVC Conduit & Cu Wiring';
  if (el.category === 'eb_meter') return 'EB Service Meter Board & Pillar';
  if (el.category === 'electric_motor') return 'Electric Water Motor & Starter';
  if (el.category === 'db_panel' || mat.includes('crca')) return 'CRCA Steel DB & MCB/RCCB';
  if (el.category === 'pipe_supply' || mat.includes('cpvc')) return 'CPVC SDR-11 Supply Piping';
  if (el.category === 'pipe_drain' || el.category === 'pipe_rain' || mat.includes('swr') || mat.includes('upvc')) {
    return 'UPVC SWR Drainage & Rainwater';
  }
  if (mat.includes('fe500') || mat.includes('fe550') || el.category === 'rebar_cage') {
    return `${el.steelGrade ?? 'Fe500'} TMT Reinforcement`;
  }
  if (el.concreteGrade || mat.includes('rcc') || mat.includes('m20') || mat.includes('m25') || mat.includes('m30')) {
    return `RCC ${el.concreteGrade ?? 'M25'} Concrete`;
  }
  if (el.discipline === 'Plumbing') return 'Plumbing Equipment & Storage';
  return el.material || 'Engineering Spec';
}

function computePolylineLength(pts: [number, number, number][]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(
      pts[i][0] - pts[i - 1][0],
      pts[i][1] - pts[i - 1][1],
      pts[i][2] - pts[i - 1][2]
    );
  }
  return Number(len.toFixed(2));
}

function inferJunctionSpec(
  el: BimElement,
  prev: [number, number, number],
  curr: [number, number, number],
  next: [number, number, number]
): { junctionType: string; spec: string } {
  const dy1 = Math.abs(curr[1] - prev[1]);
  const dy2 = Math.abs(next[1] - curr[1]);
  const isRiserTransition = (dy1 > 0.35 && dy2 < 0.25) || (dy2 > 0.35 && dy1 < 0.25);
  const dia = el.diameterMm ? `${el.diameterMm}mm` : el.category === 'conduit' ? '25mm' : '32mm';

  if (el.category === 'pipe_supply') {
    if (isRiserTransition) {
      return {
        junctionType: 'Riser Tee Junction',
        spec: `Ashirvad/Astral CPVC SDR-11 ${dia} Equal Tee w/ Brass Reducer & Solvent Weld`,
      };
    }
    return {
      junctionType: '90° Concealed Elbow',
      spec: `Ashirvad/Astral CPVC SDR-11 ${dia} 90° Concealed Wall-Chase Elbow`,
    };
  }

  if (el.category === 'pipe_drain') {
    if (isRiserTransition) {
      return {
        junctionType: 'SWR Sanitary Tee w/ Door',
        spec: `Astral UPVC SWR Type-B ${dia} Single Tee w/ Rubber Ring & Inspection Door`,
      };
    }
    return {
      junctionType: 'SWR 87.5° Bend Junction',
      spec: `Astral UPVC SWR Type-B ${dia} Swept Bend + Elastomeric Seal Ring`,
    };
  }

  if (el.category === 'pipe_rain') {
    return {
      junctionType: isRiserTransition ? 'Rainwater Downspout Shoe' : 'Rainwater 90° Offset Bend',
      spec: `UPVC Type-B ${dia} Rainwater Stack Shoe & Leaf-Guard Collar`,
    };
  }

  // Electrical Conduit
  if (isRiserTransition) {
    return {
      junctionType: 'DB Drop Junction Box',
      spec: `25mm FRLS PVC 2-Way Deep Draw-Box + Brass Earth Terminal`,
    };
  }
  return {
    junctionType: 'Wall Chase Conduit Bend',
    spec: `25mm Heavy-Duty FRLS PVC Inspection Elbow + Pull-Wire Sleeve`,
  };
}

export function extractConcealedAndMepRows(project: BimProject): ConcealedMepRow[] {
  const rows: ConcealedMepRow[] = [];

  for (const el of project.elements) {
    const isStruct = STRUCTURAL_CATEGORIES.has(el.category);
    const isConduit = CONDUIT_CATEGORIES.has(el.category);
    const isPipe = PIPE_CATEGORIES.has(el.category);
    const isPipeEquip = PIPE_EQUIP_CATEGORIES.has(el.category);

    if (!isStruct && !isConduit && !isPipe && !isPipeEquip) continue;

    // Include concealed structural elements + all lintels/columns/beams + all conduits + all pipe runs
    if (isStruct) {
      const sizeStr = `${Math.round(el.dimensions[0] * 1000)}×${Math.round(el.dimensions[2] * 1000)} mm (H ${(el.dimensions[1]).toFixed(2)}m)`;
      rows.push({
        id: el.bimId,
        bimId: el.bimId,
        name: el.name,
        kind: 'structural_concealed',
        discipline: el.discipline,
        category: el.category,
        floorLevel: el.floorLevel,
        concealedInWall: Boolean(el.concealed || el.category === 'lintel' || el.category === 'rebar_cage'),
        material: el.material,
        materialGroup: classifyMaterialGroup(el, false),
        specification: `${el.material}${el.concreteGrade ? ` · IS 456 ${el.concreteGrade}` : ''}${el.steelGrade ? ` · ${el.steelGrade} TMT` : ''}`,
        diameterOrSize: sizeStr,
        elevationM: Number(el.position[1].toFixed(2)),
        position: [...el.position],
      });
      continue;
    }

    if (isConduit) {
      const routeLen = el.routePoints && el.routePoints.length >= 2 ? computePolylineLength(el.routePoints) : undefined;
      const bends = el.routePoints ? Math.max(0, el.routePoints.length - 2) : 0;
      rows.push({
        id: el.bimId,
        bimId: el.bimId,
        name: el.name,
        kind: 'mep_conduit',
        discipline: el.discipline,
        category: el.category,
        floorLevel: el.floorLevel,
        concealedInWall: Boolean(el.concealed || el.category === 'conduit'),
        material: el.material,
        materialGroup: classifyMaterialGroup(el, false),
        specification:
          el.category === 'db_panel'
            ? `${el.material} · Flush IP43 Enclosure w/ 63A RCCB + MCBs`
            : `${el.material}${routeLen ? ` · ${routeLen}m run (${bends} junction bends)` : ''}`,
        diameterOrSize: el.diameterMm ? `${el.diameterMm} mm Ø` : `${Math.round(el.dimensions[0] * 1000)}×${Math.round(el.dimensions[1] * 1000)} mm`,
        elevationM: Number(el.position[1].toFixed(2)),
        position: [...el.position],
        routeLengthM: routeLen,
        bendCount: bends,
      });
    } else if (isPipe || isPipeEquip) {
      const routeLen = el.routePoints && el.routePoints.length >= 2 ? computePolylineLength(el.routePoints) : undefined;
      const bends = el.routePoints ? Math.max(0, el.routePoints.length - 2) : 0;
      rows.push({
        id: el.bimId,
        bimId: el.bimId,
        name: el.name,
        kind: 'pipe_run',
        discipline: el.discipline,
        category: el.category,
        floorLevel: el.floorLevel,
        concealedInWall: Boolean(el.concealed),
        material: el.material,
        materialGroup: classifyMaterialGroup(el, false),
        specification: `${el.material}${routeLen ? ` · ${routeLen}m run (${bends} pipe junctions)` : ''}`,
        diameterOrSize: el.diameterMm
          ? `${el.diameterMm} mm Ø`
          : `${el.dimensions[0].toFixed(2)}×${el.dimensions[1].toFixed(2)}×${el.dimensions[2].toFixed(2)} m`,
        elevationM: Number(el.position[1].toFixed(2)),
        position: [...el.position],
        routeLengthM: routeLen,
        bendCount: bends,
      });
    }

    // Extract every intermediate junction / tee / elbow from routePoints
    if (el.routePoints && el.routePoints.length >= 3) {
      for (let i = 1; i < el.routePoints.length - 1; i++) {
        const prev = el.routePoints[i - 1];
        const curr = el.routePoints[i];
        const next = el.routePoints[i + 1];
        const { junctionType, spec } = inferJunctionSpec(el, prev, curr, next);
        const estFloor = curr[1] < 0.25 ? 0 : Math.max(0, Math.floor((curr[1] - 0.45) / Math.max(2.4, project.spec.floorHeightM)));
        rows.push({
          id: `${el.bimId}-J${i}`,
          bimId: el.bimId,
          name: `${el.name} — ${junctionType} #${i}`,
          kind: 'pipe_junction',
          discipline: el.discipline,
          category: el.category,
          floorLevel: el.floorLevel === 0 && curr[1] > project.spec.floorHeightM ? estFloor : el.floorLevel,
          concealedInWall: Boolean(el.concealed || el.category === 'conduit'),
          material: spec,
          materialGroup: classifyMaterialGroup(el, true),
          specification: spec,
          diameterOrSize: el.diameterMm ? `${el.diameterMm} mm Ø` : '25 mm Ø',
          elevationM: Number(curr[1].toFixed(2)),
          position: [Number(curr[0].toFixed(2)), Number(curr[1].toFixed(2)), Number(curr[2].toFixed(2))],
          junctionType,
        });
      }
    }
  }

  return rows;
}

export function getUniqueMaterialGroups(rows: ConcealedMepRow[]): string[] {
  return Array.from(new Set(rows.map((r) => r.materialGroup))).sort((a, b) => a.localeCompare(b));
}

export function filterConcealedMepRows(
  rows: ConcealedMepRow[],
  filter: ConcealedMepFilter
): ConcealedMepRow[] {
  const q = filter.search.trim().toLowerCase();
  return rows.filter((r) => {
    if (filter.kind !== 'all' && r.kind !== filter.kind) return false;
    if (filter.floorLevel !== 'all' && r.floorLevel !== filter.floorLevel) return false;
    if (filter.materialGroup !== 'all' && r.materialGroup !== filter.materialGroup) return false;
    if (filter.concealedOnly && !r.concealedInWall) return false;
    if (q) {
      const hay = `${r.id} ${r.bimId} ${r.name} ${r.material} ${r.materialGroup} ${r.specification} ${r.diameterOrSize} ${r.junctionType ?? ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
