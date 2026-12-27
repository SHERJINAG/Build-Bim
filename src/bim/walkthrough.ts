import type { BimElement, BimProject, RoomWaypoint, WalkTourFocus } from './types';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  kind: 'wall' | 'column' | 'furniture' | 'machine';
}

function splitIntervalByOpenings(
  start: number,
  end: number,
  openings: Array<[number, number]>
): Array<[number, number]> {
  let intervals: Array<[number, number]> = [[start, end]];
  for (const [oStart, oEnd] of openings) {
    const next: Array<[number, number]> = [];
    for (const [a, b] of intervals) {
      if (oEnd <= a || oStart >= b) {
        next.push([a, b]);
      } else {
        if (oStart - a > 0.12) next.push([a, oStart]);
        if (b - oEnd > 0.12) next.push([oEnd, b]);
      }
    }
    intervals = next;
  }
  return intervals;
}

export function buildFloorColliders(
  project: BimProject,
  floorLevel: number
): ColliderBox[] {
  if (floorLevel === 99) return [];

  const floorEls = project.elements.filter((e) => e.floorLevel === floorLevel);
  const portals = floorEls.filter(
    (e) =>
      e.category === 'door' ||
      e.category === 'rolling_shutter' ||
      e.category === 'gate'
  );

  const colliders: ColliderBox[] = [];

  for (const el of floorEls) {
    const [w, , d] = el.dimensions;
    const cx = el.position[0];
    const cz = el.position[2];

    if (
      el.category === 'wall' ||
      el.category === 'aerocon_panel' ||
      el.category === 'compound_wall'
    ) {
      const spanX = w >= d;
      const wallMinX = cx - w / 2;
      const wallMaxX = cx + w / 2;
      const wallMinZ = cz - d / 2;
      const wallMaxZ = cz + d / 2;

      if (spanX) {
        const openings: Array<[number, number]> = [];
        for (const p of portals) {
          const pw = Math.max(1.05, p.dimensions[0] + 0.2);
          const pd = Math.max(0.65, p.dimensions[2] + 0.45);
          if (Math.abs(p.position[2] - cz) <= (d + pd) * 0.55) {
            openings.push([p.position[0] - pw / 2, p.position[0] + pw / 2]);
          }
        }
        for (const [sx, ex] of splitIntervalByOpenings(wallMinX, wallMaxX, openings)) {
          colliders.push({
            minX: sx,
            maxX: ex,
            minZ: wallMinZ,
            maxZ: wallMaxZ,
            kind: 'wall',
          });
        }
      } else {
        const openings: Array<[number, number]> = [];
        for (const p of portals) {
          const pw = Math.max(0.65, p.dimensions[0] + 0.45);
          const pd = Math.max(1.05, p.dimensions[2] + 0.2);
          if (Math.abs(p.position[0] - cx) <= (w + pw) * 0.55) {
            openings.push([p.position[2] - pd / 2, p.position[2] + pd / 2]);
          }
        }
        for (const [sz, ez] of splitIntervalByOpenings(wallMinZ, wallMaxZ, openings)) {
          colliders.push({
            minX: wallMinX,
            maxX: wallMaxX,
            minZ: sz,
            maxZ: ez,
            kind: 'wall',
          });
        }
      }
      continue;
    }

    if (el.category === 'column') {
      colliders.push({
        minX: cx - w / 2,
        maxX: cx + w / 2,
        minZ: cz - d / 2,
        maxZ: cz + d / 2,
        kind: 'column',
      });
      continue;
    }

    if (el.category === 'industrial_machine') {
      colliders.push({
        minX: cx - w / 2,
        maxX: cx + w / 2,
        minZ: cz - d / 2,
        maxZ: cz + d / 2,
        kind: 'machine',
      });
      continue;
    }

    if (
      el.category === 'sofa' ||
      el.category === 'chair' ||
      el.category === 'tv_showcase' ||
      el.category === 'bed' ||
      el.category === 'dining' ||
      el.category === 'kitchen' ||
      el.category === 'pantry_counter' ||
      el.category === 'wardrobe' ||
      el.category === 'fridge' ||
      el.category === 'washing_machine' ||
      el.category === 'study_desk' ||
      el.category === 'coffee_table' ||
      el.category === 'dressing_table' ||
      el.category === 'shoe_rack' ||
      el.category === 'reception_desk' ||
      el.category === 'xray_scanner' ||
      el.category === 'icu_equipment' ||
      el.category === 'car_parking' ||
      el.category === 'septic_tank' ||
      el.category === 'borewell'
    ) {
      colliders.push({
        minX: cx - w / 2,
        maxX: cx + w / 2,
        minZ: cz - d / 2,
        maxZ: cz + d / 2,
        kind: 'furniture',
      });
    }
  }

  return colliders;
}

export function resolveWalkCollision(
  targetX: number,
  targetZ: number,
  prevX: number,
  prevZ: number,
  radius: number,
  colliders: ColliderBox[],
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }
): { x: number; z: number } {
  const resolvePass = (px: number, pz: number) => {
    let rx = px;
    let rz = pz;
    for (const box of colliders) {
      const closestX = Math.max(box.minX, Math.min(rx, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(rz, box.maxZ));
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          rx += (dx / dist) * push;
          rz += (dz / dist) * push;
        } else {
          // Inside AABB: push out along shallowest penetration face
          const leftPen = Math.abs(rx - box.minX);
          const rightPen = Math.abs(box.maxX - rx);
          const topPen = Math.abs(rz - box.minZ);
          const botPen = Math.abs(box.maxZ - rz);
          const m = Math.min(leftPen, rightPen, topPen, botPen);
          if (m === leftPen) rx = box.minX - radius;
          else if (m === rightPen) rx = box.maxX + radius;
          else if (m === topPen) rz = box.minZ - radius;
          else rz = box.maxZ + radius;
        }
      }
    }
    return { x: rx, z: rz };
  };

  // Axis-separated movement preserves smooth sliding along walls
  const stepX = resolvePass(targetX, prevZ);
  const stepXZ = resolvePass(stepX.x, targetZ);

  return {
    x: Math.max(bounds.minX, Math.min(bounds.maxX, stepXZ.x)),
    z: Math.max(bounds.minZ, Math.min(bounds.maxZ, stepXZ.z)),
  };
}

function findClearStandingSpot(
  cx: number,
  cz: number,
  colliders: ColliderBox[],
  radius = 0.34
): [number, number] {
  const offsets: Array<[number, number]> = [
    [0, 0],
    [0.85, 0],
    [-0.85, 0],
    [0, 0.85],
    [0, -0.85],
    [1.3, 0.9],
    [-1.3, 0.9],
    [1.3, -0.9],
    [-1.3, -0.9],
  ];
  for (const [ox, oz] of offsets) {
    const tx = cx + ox;
    const tz = cz + oz;
    const blocked = colliders.some(
      (b) =>
        tx + radius > b.minX &&
        tx - radius < b.maxX &&
        tz + radius > b.minZ &&
        tz - radius < b.maxZ
    );
    if (!blocked) return [tx, tz];
  }
  return [cx, cz];
}

export function buildRoomWaypoints(
  project: BimProject,
  focus: WalkTourFocus = 'rooms'
): RoomWaypoint[] {
  const waypoints: RoomWaypoint[] = [];
  const seenWpIds = new Set<string>();
  const pushWaypoint = (wp: RoomWaypoint) => {
    let uniqueId = wp.id;
    let suffix = 2;
    while (seenWpIds.has(uniqueId)) {
      uniqueId = `${wp.id}-${suffix}`;
      suffix += 1;
    }
    seenWpIds.add(uniqueId);
    waypoints.push({ ...wp, id: uniqueId });
  };

  const plinthH = 0.45;
  const floorH = Math.max(2.8, project.spec.floorHeightM);
  const eyeH = 1.66;
  const halfPlotW = project.spec.plotWidthM / 2;
  const halfPlotL = project.spec.plotLengthM / 2;
  const collidersByFloor = new Map<number, ColliderBox[]>();
  const getColliders = (fl: number) => {
    let list = collidersByFloor.get(fl);
    if (!list) {
      list = buildFloorColliders(project, fl);
      collidersByFloor.set(fl, list);
    }
    return list;
  };

  const makeInspectionWaypoint = (
    id: string,
    label: string,
    el: BimElement,
    offsetDir: [number, number] = [0, 2.0]
  ) => {
    const fl = el.floorLevel;
    const baseY = fl < 0 ? 0 : fl === 99 ? plinthH + project.spec.floorsCount * floorH : plinthH + fl * floorH;
    const pts = el.routePoints && el.routePoints.length >= 2 ? el.routePoints : null;
    const midPt = pts ? pts[Math.floor(pts.length / 2)] : null;
    const tx = midPt ? midPt[0] : el.position[0];
    const ty = midPt ? midPt[1] : el.position[1] + Math.min(1.4, Math.max(0.45, el.dimensions[1] * 0.55));
    const tz = midPt ? midPt[2] : el.position[2];

    const col = getColliders(fl);
    const rawX = Math.max(-halfPlotW + 0.65, Math.min(halfPlotW - 0.65, tx + offsetDir[0]));
    const rawZ = Math.max(-halfPlotL + 0.65, Math.min(halfPlotL - 0.65, tz + offsetDir[1]));
    const [sx, sz] = findClearStandingSpot(rawX, rawZ, col, 0.3);
    const standFloorY = fl === 99 ? baseY : fl <= 0 ? (tz > project.spec.plotLengthM * 0.36 ? 0 : plinthH) : baseY;
    pushWaypoint({
      id,
      label,
      floorLevel: fl,
      x: Math.max(-halfPlotW + 0.5, Math.min(halfPlotW - 0.5, sx)),
      y: standFloorY + eyeH,
      z: Math.max(-halfPlotL + 0.5, Math.min(halfPlotL - 0.5, sz)),
      lookAt: [tx, ty, tz],
    });
  };

  if (focus === 'plumbing') {
    const oht = project.elements.find((e) => e.category === 'tank' && e.floorLevel === 99);
    if (oht) makeInspectionWaypoint('WP-PLM-OHT', 'Overhead Water Tank (OHT)', oht, [1.8, 2.2]);

    const sump = project.elements.find((e) => e.category === 'tank' && e.floorLevel === 0);
    if (sump) makeInspectionWaypoint('WP-PLM-SUMP', 'Underground RCC Water Sump', sump, [0, 2.0]);

    const bore = project.elements.find((e) => e.category === 'borewell');
    if (bore) makeInspectionWaypoint('WP-PLM-BORE', '6" Deep Borewell & Casing', bore, [-1.6, 1.8]);

    const supply = project.elements.find((e) => e.category === 'pipe_supply');
    if (supply) makeInspectionWaypoint('WP-PLM-SUP', 'Main CPVC Supply Riser', supply, [1.9, 1.9]);

    const drain = project.elements.find((e) => e.category === 'pipe_drain');
    if (drain) makeInspectionWaypoint('WP-PLM-SWR', 'Main 110mm SWR Soil Stack', drain, [1.8, -1.6]);

    const rain = project.elements.find((e) => e.category === 'pipe_rain');
    if (rain) makeInspectionWaypoint('WP-PLM-RNW', 'Rainwater Harvesting Stack', rain, [1.6, 1.6]);

    const septic = project.elements.find((e) => e.category === 'septic_tank');
    if (septic) makeInspectionWaypoint('WP-PLM-SEP', '3-Chamber RCC Septic Tank', septic, [2.1, -0.4]);

    const toilets = project.elements.filter((e) => e.category === 'toilet');
    toilets.slice(0, 4).forEach((wc, idx) => {
      makeInspectionWaypoint(`WP-PLM-WC${idx + 1}`, `Bathroom Piping & WC #${idx + 1}`, wc, [0.9, 1.3]);
    });

    const sinks = project.elements.filter((e) => e.category === 'sink');
    if (sinks[0]) makeInspectionWaypoint('WP-PLM-SNK', 'Kitchen / Vanity Sink Traps', sinks[0], [0, 1.4]);

    if (waypoints.length > 0) return waypoints;
  }

  if (focus === 'electrical') {
    const eb = project.elements.find((e) => e.category === 'eb_meter');
    if (eb) makeInspectionWaypoint('WP-ELC-EB', 'EB 3-Phase Service Meter Board', eb, [0, -1.75]);

    const motor = project.elements.find((e) => e.category === 'electric_motor');
    if (motor) makeInspectionWaypoint('WP-ELC-MOT', 'Electric Water Motor & DOL Starter', motor, [1.2, 1.7]);

    const dbs = project.elements.filter((e) => e.category === 'db_panel');
    dbs.forEach((db, idx) => {
      makeInspectionWaypoint(
        `WP-ELC-DB${idx + 1}`,
        db.floorLevel === 0 ? 'Main 3-Phase DB Panel' : `Floor ${db.floorLevel} Sub-DB Panel`,
        db,
        [1.6, 1.6]
      );
    });

    const sws = project.elements.filter((e) => e.category === 'switch_socket');
    sws.slice(0, 2).forEach((sw, idx) => {
      makeInspectionWaypoint(`WP-ELC-SW${idx + 1}`, `Modular Switchboard SB-${sw.floorLevel}`, sw, [0, -1.55]);
    });

    const conduits = project.elements.filter((e) => e.category === 'conduit');
    conduits.slice(0, 3).forEach((cnd, idx) => {
      makeInspectionWaypoint(`WP-ELC-CND${idx + 1}`, `Conduit Loop F${cnd.floorLevel}`, cnd, [1.8, 1.8]);
    });

    const fans = project.elements.filter((e) => e.category === 'fan');
    if (fans[0]) makeInspectionWaypoint('WP-ELC-FAN', 'BLDC Ceiling Fan & Lighting Loop', fans[0], [1.6, 1.9]);

    const tubes = project.elements.filter((e) => e.category === 'tube_light' || e.category === 'light_fixture');
    if (tubes[0]) makeInspectionWaypoint('WP-ELC-LGT', 'LED Luminaires & Battens', tubes[0], [1.7, 1.7]);

    if (waypoints.length > 0) return waypoints;
  }

  if (focus === 'mechanical') {
    const motor = project.elements.find((e) => e.category === 'electric_motor');
    if (motor) makeInspectionWaypoint('WP-MCH-MOT', 'Electric Water Motor & DOL Starter', motor, [1.2, 1.75]);

    const pump = project.elements.find((e) => e.category === 'pump');
    if (pump) makeInspectionWaypoint('WP-MCH-PMP', 'Monoblock Sump/Booster Pump', pump, [-1.4, 1.8]);

    const acs = project.elements.filter((e) => e.category === 'ac_unit');
    acs.slice(0, 4).forEach((ac, idx) => {
      makeInspectionWaypoint(`WP-MCH-AC${idx + 1}`, `${ac.name}`, ac, [1.4, 1.8]);
    });

    const ducts = project.elements.filter((e) => e.category === 'duct');
    ducts.slice(0, 3).forEach((d, idx) => {
      makeInspectionWaypoint(`WP-MCH-DCT${idx + 1}`, `${d.name}`, d, [1.9, 1.9]);
    });

    const diffusers = project.elements.filter((e) => e.category === 'diffuser');
    if (diffusers[0]) makeInspectionWaypoint('WP-MCH-DIF', 'Supply Air Diffusers', diffusers[0], [1.6, 1.6]);

    const exhausts = project.elements.filter((e) => e.category === 'exhaust');
    exhausts.slice(0, 3).forEach((ex, idx) => {
      makeInspectionWaypoint(`WP-MCH-EX${idx + 1}`, `${ex.name}`, ex, [1.5, 1.6]);
    });

    const machines = project.elements.filter((e) => e.category === 'industrial_machine');
    machines.slice(0, 3).forEach((mc, idx) => {
      makeInspectionWaypoint(`WP-MCH-IND${idx + 1}`, `${mc.name}`, mc, [-1.2, 2.5]);
    });

    const shutters = project.elements.filter((e) => e.category === 'rolling_shutter');
    if (shutters[0]) makeInspectionWaypoint('WP-MCH-SHT', 'Motorized Rolling Shutter', shutters[0], [0, 2.4]);

    if (waypoints.length > 0) return waypoints;
  }

  // 1. Exterior Front Porch / Main Entry Doorway looking inside
  const mainDoor =
    project.elements.find(
      (e) =>
        e.floorLevel === 0 &&
        (e.name.toLowerCase().includes('main') || e.category === 'rolling_shutter')
    ) ??
    project.elements.find((e) => e.floorLevel === 0 && e.category === 'door');

  const entryX = mainDoor ? mainDoor.position[0] : 0;
  const entryZ = mainDoor ? mainDoor.position[2] + 2.2 : project.spec.plotLengthM * 0.38;
  pushWaypoint({
    id: 'WP-ENTRY',
    label: 'Front Porch (Main Entry)',
    floorLevel: 0,
    x: entryX,
    y: plinthH + eyeH,
    z: Math.min(project.spec.plotLengthM / 2 - 1.1, entryZ),
    lookAt: [entryX, plinthH + eyeH - 0.1, entryZ - 6.0],
  });

  // 2. Active rooms across every floor
  for (const rm of project.rooms) {
    if (rm.isVoid) continue;
    const floorBaseY = plinthH + Math.max(0, rm.floorLevel) * floorH;
    const colliders = getColliders(rm.floorLevel);
    const isParking = rm.name.toLowerCase().includes('parking');

    const anchorX = isParking ? rm.x + rm.width * 0.25 : rm.x;
    const anchorZ = isParking
      ? Math.min(project.spec.plotLengthM / 2 - 1.0, rm.z + rm.depth * 0.42)
      : rm.z + Math.min(0.9, rm.depth * 0.22);
    const [sx, sz] = findClearStandingSpot(anchorX, anchorZ, colliders);

    // Prefer aiming toward key furniture/fixtures inside this room for vivid interior perspective
    const focalPriority: BimElement['category'][] = [
      'car_parking',
      'xray_scanner',
      'icu_equipment',
      'reception_desk',
      'tv_showcase',
      'fridge',
      'sink',
      'kitchen',
      'pantry_counter',
      'dining',
      'sofa',
      'bed',
      'study_desk',
      'dressing_table',
      'toilet',
    ];
    let focalItem: BimElement | undefined;
    for (const cat of focalPriority) {
      focalItem = project.elements.find(
        (e) =>
          e.floorLevel === rm.floorLevel &&
          e.category === cat &&
          Math.abs(e.position[0] - rm.x) <= rm.width * 0.55 &&
          Math.abs(e.position[2] - rm.z) <= rm.depth * 0.55
      );
      if (focalItem) break;
    }

    const lookAtTarget: [number, number, number] = focalItem
      ? [
          focalItem.position[0],
          floorBaseY + Math.min(eyeH - 0.12, Math.max(1.12, focalItem.dimensions[1] * 0.85)),
          focalItem.position[2],
        ]
      : [
          rm.x + (sx > rm.x ? -rm.width * 0.25 : rm.width * 0.25),
          floorBaseY + eyeH - 0.14,
          rm.z - rm.depth * 0.28,
        ];

    pushWaypoint({
      id: `WP-${rm.id}`,
      label: rm.name,
      floorLevel: rm.floorLevel,
      x: sx,
      y: floorBaseY + eyeH,
      z: sz,
      lookAt: lookAtTarget,
    });
  }

  // 3. Industrial High-Bay Machine viewing station
  const machine = project.elements.find((e) => e.category === 'industrial_machine');
  if (machine) {
    const viewZ = machine.position[2] + machine.dimensions[2] / 2 + 2.4;
    pushWaypoint({
      id: 'WP-CNC',
      label: `${machine.name} Inspection`,
      floorLevel: 0,
      x: machine.position[0] - 0.8,
      y: plinthH + eyeH,
      z: viewZ,
      lookAt: [machine.position[0], plinthH + machine.dimensions[1] * 0.45, machine.position[2]],
    });
  }

  // 3b. Sit-Out Porch, Under-Staircase Nook & External Rear Bay viewpoints
  const isInsideAnyGfRoom = (tx: number, tz: number, pad = 0.25) =>
    project.rooms.some(
      (r) =>
        !r.isVoid &&
        r.floorLevel === 0 &&
        tx >= r.x - r.width / 2 - pad &&
        tx <= r.x + r.width / 2 + pad &&
        tz >= r.z - r.depth / 2 - pad &&
        tz <= r.z + r.depth / 2 + pad
    );
  const gfColliders = getColliders(0);

  const sitOutEl = project.elements.find((e) => e.notes?.includes('showcase_feat:sit_out_slab'));
  if (sitOutEl) {
    const rawX = sitOutEl.position[0] + sitOutEl.dimensions[0] * 0.35;
    const rawZ = Math.min(halfPlotL - 0.85, sitOutEl.position[2] + sitOutEl.dimensions[2] * 0.85);
    const [sx, sz] = findClearStandingSpot(rawX, rawZ, gfColliders, 0.28);
    pushWaypoint({
      id: 'WP-SITOUT',
      label: 'Front Sit-Out & Grill',
      floorLevel: 0,
      x: Math.max(-halfPlotW + 0.65, Math.min(halfPlotW - 0.65, sx)),
      y: plinthH + eyeH - 0.08,
      z: Math.max(-halfPlotL + 0.65, Math.min(halfPlotL - 0.65, sz)),
      lookAt: [sitOutEl.position[0], plinthH + 0.9, sitOutEl.position[2] - 0.4],
    });
  }

  const ustEl = project.elements.find((e) => e.notes?.includes('showcase_feat:under_stair'));
  if (ustEl) {
    pushWaypoint({
      id: 'WP-UNDERSTAIR',
      label: ustEl.name.replace(/^Under-Stair Innovation — /, 'Under-Stair: '),
      floorLevel: 0,
      x: ustEl.position[0] - 0.2,
      y: plinthH + eyeH - 0.12,
      z: ustEl.position[2] + 1.85,
      lookAt: [ustEl.position[0], plinthH + 0.95, ustEl.position[2]],
    });
  }

  const extBayEl =
    project.elements.find((e) => e.notes?.includes('showcase_feat:ext_utility_bay')) ??
    project.elements.find((e) => e.notes?.includes('showcase_feat:ext_rear_bath'));
  if (extBayEl) {
    const [px, , pz] = extBayEl.position;
    const [pw, , pd] = extBayEl.dimensions;
    const candidates: Array<[number, number]> = [
      [px, pz + pd * 0.85],
      [px - pw * 0.85, pz],
      [px + pw * 0.85, pz],
      [px, pz - pd * 0.85],
      [px, pz],
    ];
    let bestSpot: [number, number] = [px, pz];
    for (const [cx, cz] of candidates) {
      const clampedX = Math.max(-halfPlotW + 0.5, Math.min(halfPlotW - 0.5, cx));
      const clampedZ = Math.max(-halfPlotL + 0.5, Math.min(halfPlotL - 0.5, cz));
      if (isInsideAnyGfRoom(clampedX, clampedZ, 0.18)) continue;
      const blocked = gfColliders.some(
        (b) =>
          clampedX + 0.2 > b.minX &&
          clampedX - 0.2 < b.maxX &&
          clampedZ + 0.2 > b.minZ &&
          clampedZ - 0.2 < b.maxZ
      );
      if (!blocked) {
        bestSpot = [clampedX, clampedZ];
        break;
      }
    }
    pushWaypoint({
      id: 'WP-EXT-BATH',
      label: 'External Rear Bath & Utility Bay',
      floorLevel: 0,
      x: bestSpot[0],
      y: eyeH,
      z: bestSpot[1],
      lookAt: [px, plinthH + 0.9, pz],
    });
  }

  // 4. Terrace Roof Viewpoint (incl. Waterproofing Membrane)
  if (project.spec.includeTerrace) {
    const roofY = plinthH + project.spec.floorsCount * floorH;
    pushWaypoint({
      id: 'WP-ROOF',
      label: 'Terrace Waterproof Roof',
      floorLevel: 99,
      x: 0,
      y: roofY + eyeH,
      z: 2.0,
      lookAt: [0, roofY + eyeH - 0.15, -3.5],
    });
  }

  return waypoints;
}

export function detectCurrentRoom(
  project: BimProject,
  x: number,
  z: number,
  floorLevel: number
): string {
  if (floorLevel === 99) return 'Terrace Roof Deck';

  // Prefer specific enclosed rooms (Bathroom, Toilet, Pantry, Office, Kitchen, Bedroom) over broad Production Hall
  const candidates = project.rooms.filter(
    (r) =>
      !r.isVoid &&
      r.floorLevel === floorLevel &&
      x >= r.x - r.width / 2 - 0.15 &&
      x <= r.x + r.width / 2 + 0.15 &&
      z >= r.z - r.depth / 2 - 0.15 &&
      z <= r.z + r.depth / 2 + 0.15
  );

  if (candidates.length === 0) return 'Exterior Plot / Driveway';
  candidates.sort((a, b) => a.width * a.depth - b.width * b.depth);
  return candidates[0].name;
}

export function getFloorLightingPoints(
  elements: BimElement[],
  floorLevel: number,
  floorHeightM: number
): Array<[number, number, number]> {
  const floorLights = elements.filter(
    (e) =>
      (e.category === 'light_fixture' || e.category === 'tube_light') &&
      e.floorLevel === floorLevel
  );
  if (floorLights.length > 0) {
    return floorLights.slice(0, 4).map((l) => [
      l.position[0],
      Math.max(0.5, l.position[1] - 0.18),
      l.position[2],
    ]);
  }
  const baseY = 0.45 + Math.max(0, floorLevel) * floorHeightM + floorHeightM - 0.55;
  return [
    [1.8, baseY, 1.8],
    [-1.8, baseY, -1.8],
  ];
}
