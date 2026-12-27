import type { BimElement, ClashIssue, Discipline } from './types';

interface AABB {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

function getElementBoxes(el: BimElement): AABB[] {
  if (el.routePoints && el.routePoints.length >= 2) {
    const radius = Math.max(0.03, (el.diameterMm ?? 120) / 2000);
    const boxes: AABB[] = [];
    for (let i = 1; i < el.routePoints.length; i++) {
      const [x1, y1, z1] = el.routePoints[i - 1];
      const [x2, y2, z2] = el.routePoints[i];
      boxes.push({
        minX: Math.min(x1, x2) - radius,
        maxX: Math.max(x1, x2) + radius,
        minY: Math.min(y1, y2) - radius,
        maxY: Math.max(y1, y2) + radius,
        minZ: Math.min(z1, z2) - radius,
        maxZ: Math.max(z1, z2) + radius,
      });
    }
    return boxes;
  }

  const [x, y, z] = el.position;
  const [w, h, d] = el.dimensions;
  const halfW = (el.rotationY !== 0 ? Math.max(w, d) : w) / 2;
  const halfD = (el.rotationY !== 0 ? Math.max(w, d) : d) / 2;
  return [
    {
      minX: x - halfW,
      maxX: x + halfW,
      minY: y,
      maxY: y + h,
      minZ: z - halfD,
      maxZ: z + halfD,
    },
  ];
}

function intersectAABB(a: AABB, b: AABB, tolerance = 0): {
  overlaps: boolean;
  overlapCm: number;
  center: [number, number, number];
} {
  const ox = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX) + tolerance;
  const oy = Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY) + tolerance;
  const oz = Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ) + tolerance;
  if (ox > 0.005 && oy > 0.005 && oz > 0.005) {
    const minOverlap = Math.min(ox, oy, oz);
    return {
      overlaps: true,
      overlapCm: Number((minOverlap * 100).toFixed(1)),
      center: [
        Number(((Math.max(a.minX, b.minX) + Math.min(a.maxX, b.maxX)) / 2).toFixed(2)),
        Number(((Math.max(a.minY, b.minY) + Math.min(a.maxY, b.maxY)) / 2).toFixed(2)),
        Number(((Math.max(a.minZ, b.minZ) + Math.min(a.maxZ, b.maxZ)) / 2).toFixed(2)),
      ],
    };
  }
  return { overlaps: false, overlapCm: 0, center: [0, 0, 0] };
}

const STRUCT_CATS = new Set(['column', 'beam', 'footing', 'lintel']);
const MEP_CATS = new Set([
  'pipe_supply',
  'pipe_drain',
  'pipe_rain',
  'conduit',
  'duct',
  'ac_unit',
  'db_panel',
  'eb_meter',
  'electric_motor',
]);

function suggestResolution(dA: Discipline, dB: Discipline, catA: string, catB: string): string {
  if ((dA === 'Structural' || dB === 'Structural') && (catA === 'duct' || catB === 'duct')) {
    return 'Lower GI duct soffit by 180mm below RCC beam bottom or provide sleeved web opening.';
  }
  if ((dA === 'Structural' || dB === 'Structural') && (catA.startsWith('pipe_') || catB.startsWith('pipe_'))) {
    return 'Reroute pipe around column/beam face or insert GI puddle flange sleeve prior to concreting.';
  }
  if (catA === 'duct' || catB === 'duct') {
    return 'Maintain minimum 100mm vertical clearance between HVAC duct and plumbing/electrical conduit.';
  }
  return 'Offset MEP route horizontally by 150mm to maintain coordination clearance.';
}

export function detectClashes(elements: BimElement[]): ClashIssue[] {
  const issues: ClashIssue[] = [];
  const seenPairs = new Set<string>();
  let idx = 1;

  const relevant = elements.filter(
    (e) => STRUCT_CATS.has(e.category) || MEP_CATS.has(e.category)
  );

  for (let i = 0; i < relevant.length; i++) {
    const a = relevant[i];
    const aStruct = STRUCT_CATS.has(a.category);
    const aMep = MEP_CATS.has(a.category);
    const boxesA = getElementBoxes(a);

    for (let j = i + 1; j < relevant.length; j++) {
      const b = relevant[j];
      const bStruct = STRUCT_CATS.has(b.category);
      const bMep = MEP_CATS.has(b.category);

      // Check Structural vs MEP OR MEP vs different-discipline MEP
      const validPair =
        (aStruct && bMep) ||
        (aMep && bStruct) ||
        (aMep && bMep && a.discipline !== b.discipline);

      if (!validPair) continue;

      const pairKey = `${a.bimId}::${b.bimId}`;
      if (seenPairs.has(pairKey)) continue;

      const boxesB = getElementBoxes(b);
      let bestHit: { overlapCm: number; center: [number, number, number] } | null = null;

      for (const ba of boxesA) {
        for (const bb of boxesB) {
          const hit = intersectAABB(ba, bb, 0);
          if (hit.overlaps && (!bestHit || hit.overlapCm > bestHit.overlapCm)) {
            bestHit = { overlapCm: hit.overlapCm, center: hit.center };
          }
        }
      }

      if (bestHit) {
        seenPairs.add(pairKey);
        const isHard = aStruct || bStruct || bestHit.overlapCm >= 4.0;
        issues.push({
          clashId: `CLH-${String(idx++).padStart(3, '0')}`,
          severity: isHard ? 'Hard Clash' : 'Clearance Warning',
          elementAId: a.bimId,
          elementAName: a.name,
          disciplineA: a.discipline,
          elementBId: b.bimId,
          elementBName: b.name,
          disciplineB: b.discipline,
          intersectionPoint: bestHit.center,
          overlapCm: bestHit.overlapCm,
          resolutionHint: suggestResolution(a.discipline, b.discipline, a.category, b.category),
        });
      }
    }
  }

  return issues;
}
