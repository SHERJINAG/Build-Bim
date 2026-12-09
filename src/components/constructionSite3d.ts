import * as THREE from 'three';
import type {
  BimProject,
} from '../bim/types';
import {
  getSiteStations,
  type ShiftStatusInfo,
  type SimulatedWorker,
  type WeatherLightingConfig,
} from '../bim/siteSimulation';

export interface WorkerRig {
  worker: SimulatedWorker;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  cupMesh: THREE.Mesh;
  toolMesh: THREE.Mesh;
  selectionRing: THREE.Mesh;
  currentPos: THREE.Vector3;
  phaseOffset: number;
}

export interface SiteAnimationHandles {
  excavatorArm?: THREE.Group;
  excavatorDipper?: THREE.Group;
  mixerDrum?: THREE.Group;
  craneJib?: THREE.Group;
  craneTrolley?: THREE.Group;
  craneCable?: THREE.Mesh;
  craneHookLoad?: THREE.Group;
  truckGroup?: THREE.Group;
  truckBasePos?: [number, number, number];
  greenNetMeshes: THREE.Mesh[];
  rainLines?: THREE.LineSegments;
  rainMat?: THREE.LineBasicMaterial;
}

let cachedNetTexture: THREE.CanvasTexture | null = null;

function createGreenNetTexture(): THREE.CanvasTexture {
  if (cachedNetTexture) return cachedNetTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  // Translucent emerald green base weave
  ctx.fillStyle = 'rgba(22, 163, 74, 0.34)';
  ctx.fillRect(0, 0, 128, 128);

  // Vertical HDPE knitted warp ribs
  ctx.fillStyle = 'rgba(21, 128, 61, 0.85)';
  for (let x = 0; x < 128; x += 8) {
    ctx.fillRect(x, 0, 2, 128);
  }
  // Horizontal weft threads
  ctx.fillStyle = 'rgba(34, 197, 94, 0.72)';
  for (let y = 0; y < 128; y += 8) {
    ctx.fillRect(0, y, 128, 2);
  }
  // Reinforced diagonal bracing stripe every 64px
  ctx.strokeStyle = 'rgba(134, 239, 172, 0.48)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 64);
  ctx.lineTo(128, 64);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 3);
  cachedNetTexture = tex;
  return tex;
}

function setRaycastLayerRecursive(obj: THREE.Object3D, workerId?: string) {
  obj.layers.enable(1);
  if (workerId) obj.userData.workerId = workerId;
  obj.traverse((child) => {
    child.layers.enable(1);
    if (workerId) child.userData.workerId = workerId;
  });
}

export function buildWorkerRig(
  worker: SimulatedWorker,
  isSelected: boolean,
  isSoftwareGl: boolean,
  idx: number
): WorkerRig {
  const root = new THREE.Group();
  root.position.set(worker.workPos[0], worker.workPos[1], worker.workPos[2]);

  // Ground contact shadow disc
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.32, 14).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: '#0F172A',
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    })
  );
  shadowDisc.position.y = 0.015;
  root.add(shadowDisc);

  // Interactive Selection Halo Ring (highlighted when user clicks worker)
  const selectionRing = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.5, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: worker.isEngineer ? '#2563EB' : '#F59E0B',
      transparent: true,
      opacity: isSelected ? 0.95 : 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  selectionRing.position.y = 0.024;
  root.add(selectionRing);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const trouserMat = new THREE.MeshStandardMaterial({
    color: worker.isEngineer ? '#1E293B' : '#334155',
    roughness: 0.85,
  });
  const bootMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.9 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#8D5524', roughness: 0.75 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: worker.shirtColor, roughness: 0.78 });
  const vestMat = new THREE.MeshStandardMaterial({
    color: worker.vestColor,
    roughness: 0.52,
    emissive: new THREE.Color(worker.vestColor),
    emissiveIntensity: 0.12,
  });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.35, metalness: 0.35 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: worker.helmetColor, roughness: 0.25 });

  // Left & Right Articulated Legs
  const makeLeg = (xOff: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOff, 0.78, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.66, 0.15), trouserMat);
    thigh.position.y = -0.33;
    thigh.castShadow = !isSoftwareGl;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.13, 0.22), bootMat);
    boot.position.set(0, -0.71, 0.03);
    legPivot.add(thigh, boot);
    return legPivot;
  };
  const leftLeg = makeLeg(-0.1);
  const rightLeg = makeLeg(0.1);
  bodyGroup.add(leftLeg, rightLeg);

  // Torso + High-Vis Reflective Vest
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.52, 0.22), shirtMat);
  torso.position.y = 1.04;
  torso.castShadow = !isSoftwareGl;
  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.24), vestMat);
  vest.position.y = 1.04;
  const reflStripe = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.06, 0.25), stripeMat);
  reflStripe.position.y = 0.96;
  bodyGroup.add(torso, vest, reflStripe);

  // Head + Safety Helmet with Front Visor Brim
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10), skinMat);
  head.position.y = 1.44;
  const helmetDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.155, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    helmetMat
  );
  helmetDome.position.y = 1.47;
  const helmetBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.025, 14), helmetMat);
  helmetBrim.position.set(0, 1.47, 0.025);
  bodyGroup.add(head, helmetDome, helmetBrim);

  // Left & Right Articulated Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.24, 1.24, 0);
  const lSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.44, 0.11), shirtMat);
  lSleeve.position.y = -0.2;
  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), skinMat);
  lHand.position.y = -0.44;
  leftArm.add(lSleeve, lHand);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.24, 1.24, 0);
  const rSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.44, 0.11), shirtMat);
  rSleeve.position.y = -0.2;
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), skinMat);
  rHand.position.y = -0.44;
  rightArm.add(rSleeve, rHand);

  // Held Tool / Clipboard / Water Cup
  const toolGeo =
    worker.isEngineer
      ? new THREE.BoxGeometry(0.22, 0.02, 0.28)
      : worker.action === 'digging'
        ? new THREE.CylinderGeometry(0.02, 0.02, 0.85, 6)
        : worker.action === 'painting_tiling'
          ? new THREE.BoxGeometry(0.22, 0.08, 0.08)
          : new THREE.BoxGeometry(0.09, 0.24, 0.06);
  const toolMesh = new THREE.Mesh(
    toolGeo,
    new THREE.MeshStandardMaterial({
      color: worker.isEngineer ? '#F8FAFC' : '#94A3B8',
      roughness: 0.4,
      metalness: worker.isEngineer ? 0.1 : 0.6,
    })
  );
  toolMesh.position.set(0, -0.46, 0.12);
  rightArm.add(toolMesh);

  // Water Break Drinking Cup (shown only during Water Break)
  const cupMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.035, 0.1, 8),
    new THREE.MeshStandardMaterial({ color: '#38BDF8', roughness: 0.25 })
  );
  cupMesh.position.set(0, -0.42, 0.11);
  cupMesh.visible = false;
  rightArm.add(cupMesh);

  bodyGroup.add(leftArm, rightArm);

  setRaycastLayerRecursive(root, worker.id);

  return {
    worker,
    root,
    bodyGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    cupMesh,
    toolMesh,
    selectionRing,
    currentPos: new THREE.Vector3(...worker.workPos),
    phaseOffset: idx * 0.93,
  };
}

export function animateWorkerRig(
  rig: WorkerRig,
  stations: ReturnType<typeof getSiteStations>,
  shift: ShiftStatusInfo,
  elapsed: number,
  dt: number,
  speedMult: number,
  selectedWorkerId: string | null,
  idx: number
) {
  const w = rig.worker;
  const ringMat = rig.selectionRing.material as THREE.MeshBasicMaterial;
  ringMat.opacity = w.id === selectedWorkerId ? 0.95 : 0;

  let targetX = w.workPos[0];
  let targetY = w.workPos[1];
  let targetZ = w.workPos[2];
  let shouldWalkPatrol = false;

  if (shift.isLunchBreak) {
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    targetX = stations.canteenZone[0] - 1.1 + col * 0.72;
    targetY = stations.canteenZone[1];
    targetZ = stations.canteenZone[2] - 0.8 + row * 0.75;
  } else if (shift.isWaterBreak) {
    const angle = (idx * 0.7) % (Math.PI * 2);
    const rad = 0.75 + (idx % 3) * 0.35;
    targetX = stations.waterStation[0] + Math.cos(angle) * rad;
    targetY = stations.waterStation[1];
    targetZ = stations.waterStation[2] + Math.sin(angle) * rad;
  } else if (w.action === 'carrying_load' || w.action === 'engineer_inspecting') {
    shouldWalkPatrol = true;
    const cycle = Math.sin(elapsed * speedMult * 0.42 + rig.phaseOffset) * 0.5 + 0.5;
    targetX = THREE.MathUtils.lerp(w.workPos[0], w.patrolPos[0], cycle);
    targetY = THREE.MathUtils.lerp(w.workPos[1], w.patrolPos[1], cycle);
    targetZ = THREE.MathUtils.lerp(w.workPos[2], w.patrolPos[2], cycle);
  } else {
    // Active workers step slowly along small local work arc while performing their trade
    const sway = Math.sin(elapsed * speedMult * 0.55 + rig.phaseOffset) * 0.38;
    targetX = w.workPos[0] + sway;
    targetY = w.workPos[1];
    targetZ = w.workPos[2] + Math.cos(elapsed * speedMult * 0.45 + rig.phaseOffset) * 0.25;
  }

  const dx = targetX - rig.currentPos.x;
  const dz = targetZ - rig.currentPos.z;
  const dist = Math.hypot(dx, dz);
  const moveStep = Math.min(dist, dt * 1.65 * speedMult);
  const isWalking = dist > 0.08 || shouldWalkPatrol;

  if (dist > 0.02) {
    rig.currentPos.x += (dx / dist) * moveStep;
    rig.currentPos.z += (dz / dist) * moveStep;
    const faceYaw = Math.atan2(dx, dz);
    rig.root.rotation.y = faceYaw;
  } else if (shift.isWaterBreak) {
    rig.root.rotation.y = Math.atan2(
      stations.waterStation[0] - rig.currentPos.x,
      stations.waterStation[2] - rig.currentPos.z
    );
  }
  rig.currentPos.y = THREE.MathUtils.lerp(rig.currentPos.y, targetY, Math.min(1, dt * 4));
  rig.root.position.copy(rig.currentPos);

  const actTime = elapsed * speedMult * 3.8 + rig.phaseOffset;

  // Toggle Water Break cup vs Trade Tool
  rig.cupMesh.visible = shift.isWaterBreak && dist < 0.45;
  rig.toolMesh.visible = !shift.isLunchBreak && !rig.cupMesh.visible;

  if (shift.isLunchBreak && dist < 0.35) {
    // Sitting / relaxing lunch pose
    rig.bodyGroup.position.y = -0.24;
    rig.leftLeg.rotation.x = -0.95;
    rig.rightLeg.rotation.x = -0.95;
    rig.leftArm.rotation.x = -0.55;
    rig.rightArm.rotation.x = -0.65 + Math.sin(actTime * 0.6) * 0.14;
    return;
  }

  rig.bodyGroup.position.y = 0;

  if (isWalking && dist > 0.12) {
    const stride = Math.sin(actTime * 1.45) * 0.55;
    rig.leftLeg.rotation.x = stride;
    rig.rightLeg.rotation.x = -stride;
    rig.leftArm.rotation.x = -stride * 0.7;
    rig.rightArm.rotation.x = w.isEngineer ? -0.65 : stride * 0.7;
  } else if (shift.isWaterBreak) {
    rig.leftLeg.rotation.x = 0;
    rig.rightLeg.rotation.x = 0;
    rig.leftArm.rotation.x = -0.1;
    // Drinking cup raised to mouth smoothly
    rig.rightArm.rotation.x = -1.45 + Math.sin(actTime * 0.8) * 0.25;
  } else {
    rig.leftLeg.rotation.x = 0;
    rig.rightLeg.rotation.x = 0;
    if (w.action === 'digging') {
      const swing = Math.sin(actTime * 1.3) * 0.75;
      rig.rightArm.rotation.x = -0.8 + swing;
      rig.leftArm.rotation.x = -0.7 + swing * 0.85;
      rig.bodyGroup.position.y = Math.min(0, -Math.abs(swing) * 0.08);
    } else if (w.action === 'painting_tiling') {
      rig.rightArm.rotation.x = -1.15 + Math.sin(actTime * 1.6) * 0.55;
      rig.leftArm.rotation.x = -0.2;
    } else if (w.action === 'mep_fitting') {
      rig.rightArm.rotation.x = -1.85 + Math.sin(actTime * 1.4) * 0.28;
      rig.leftArm.rotation.x = -1.55;
    } else if (w.action === 'carpentry_formwork' || w.action === 'brick_laying') {
      rig.rightArm.rotation.x = -0.9 + Math.sin(actTime * 2.1) * 0.55;
      rig.leftArm.rotation.x = -0.45;
    } else if (w.action === 'rebar_tying' || w.action === 'concrete_pouring') {
      rig.rightArm.rotation.x = -0.85 + Math.sin(actTime * 1.6) * 0.35;
      rig.leftArm.rotation.x = -0.75 - Math.cos(actTime * 1.6) * 0.25;
      rig.bodyGroup.position.y = -0.06;
    } else if (w.isEngineer) {
      // Engineer holds blueprint tablet and nods while inspecting
      rig.leftArm.rotation.x = -0.75;
      rig.rightArm.rotation.x = -0.65 + Math.sin(actTime * 0.7) * 0.15;
    } else {
      rig.rightArm.rotation.x = -0.5 + Math.sin(actTime) * 0.2;
      rig.leftArm.rotation.x = -0.5;
    }
  }
}

export function buildScaffoldingAndGreenNet(
  project: BimProject,
  activeStage: number,
  isSoftwareGl: boolean,
  handles: SiteAnimationHandles
): THREE.Group {
  const grp = new THREE.Group();
  if (activeStage < 3 || activeStage >= 8) return grp;

  // Derive tight outer structural bounds from walls & columns
  const structural = project.elements.filter(
    (e) => e.floorLevel >= 0 && e.floorLevel < 99 && (e.category === 'wall' || e.category === 'column')
  );
  let minX = -project.spec.plotWidthM * 0.36;
  let maxX = project.spec.plotWidthM * 0.36;
  let minZ = -project.spec.plotLengthM * 0.36;
  let maxZ = project.spec.plotLengthM * 0.36;

  if (structural.length > 0) {
    minX = Infinity;
    maxX = -Infinity;
    minZ = Infinity;
    maxZ = -Infinity;
    for (const el of structural) {
      minX = Math.min(minX, el.position[0] - el.dimensions[0] / 2);
      maxX = Math.max(maxX, el.position[0] + el.dimensions[0] / 2);
      minZ = Math.min(minZ, el.position[2] - el.dimensions[2] / 2);
      maxZ = Math.max(maxZ, el.position[2] + el.dimensions[2] / 2);
    }
  }

  const offset = 0.75;
  const sMinX = minX - offset;
  const sMaxX = maxX + offset;
  const sMinZ = minZ - offset;
  const sMaxZ = maxZ + offset;
  const floorsUp =
    activeStage === 3
      ? 1
      : Math.max(1, project.spec.floorsCount);
  const totalH = 0.45 + floorsUp * project.spec.floorHeightM + 0.4;

  const poleMat = new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.45, metalness: 0.72 });
  const plankMat = new THREE.MeshStandardMaterial({ color: '#B45309', roughness: 0.88 });
  const netTex = createGreenNetTexture();
  const netMat = new THREE.MeshStandardMaterial({
    map: netTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide,
    roughness: 0.85,
    depthWrite: false,
  });

  // Vertical MS Scaffolding Poles & Horizontal Ledgers on 4 sides
  const poleGeo = new THREE.CylinderGeometry(0.032, 0.032, totalH, 6);
  const sides: Array<{
    start: [number, number];
    end: [number, number];
    rotY: number;
  }> = [
    { start: [sMinX, sMaxZ], end: [sMaxX, sMaxZ], rotY: 0 },
    { start: [sMinX, sMinZ], end: [sMaxX, sMinZ], rotY: Math.PI },
    { start: [sMinX, sMinZ], end: [sMinX, sMaxZ], rotY: -Math.PI / 2 },
    { start: [sMaxX, sMinZ], end: [sMaxX, sMaxZ], rotY: Math.PI / 2 },
  ];

  for (const s of sides) {
    const len = Math.hypot(s.end[0] - s.start[0], s.end[1] - s.start[1]);
    const midX = (s.start[0] + s.end[0]) / 2;
    const midZ = (s.start[1] + s.end[1]) / 2;

    const posts = Math.max(3, Math.round(len / 2.8) + 1);
    for (let i = 0; i < posts; i++) {
      const t = i / (posts - 1);
      const px = THREE.MathUtils.lerp(s.start[0], s.end[0], t);
      const pz = THREE.MathUtils.lerp(s.start[1], s.end[1], t);
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(px, totalH / 2, pz);
      pole.castShadow = !isSoftwareGl;
      grp.add(pole);
    }

    // Horizontal guardrails + catwalk planks per floor lift
    for (let fl = 0; fl < floorsUp; fl++) {
      const deckY = 0.45 + fl * project.spec.floorHeightM + 1.45;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.045, 0.045), poleMat);
      rail.position.set(midX, deckY + 0.9, midZ);
      rail.rotation.y = s.rotY;
      grp.add(rail);

      const plank = new THREE.Mesh(new THREE.BoxGeometry(len, 0.06, 0.46), plankMat);
      plank.position.set(midX, deckY, midZ);
      plank.rotation.y = s.rotY;
      grp.add(plank);
    }

    // Fixed Emerald-Green HDPE Construction Safety Net covering active floors (leave small front doorway clearance)
    const netH = totalH - 0.55;
    const netGeo = new THREE.PlaneGeometry(len, netH, 6, 3);
    const netMesh = new THREE.Mesh(netGeo, netMat);
    netMesh.position.set(midX, 0.55 + netH / 2, midZ);
    netMesh.rotation.y = s.rotY;
    grp.add(netMesh);
    handles.greenNetMeshes.push(netMesh);
  }

  return grp;
}

function buildWheelMesh(radius: number, width: number): THREE.Group {
  const wGrp = new THREE.Group();
  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, width, 16),
    new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.9 })
  );
  tire.rotation.z = Math.PI / 2;
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, width + 0.02, 12),
    new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.35, metalness: 0.6 })
  );
  hub.rotation.z = Math.PI / 2;
  wGrp.add(tire, hub);
  return wGrp;
}

export function buildExcavatorRig(isSoftwareGl: boolean, handles: SiteAnimationHandles): THREE.Group {
  const g = new THREE.Group();
  const yellowMat = new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.38, metalness: 0.25 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.65, metalness: 0.45 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#38BDF8', roughness: 0.12, metalness: 0.3 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.58, 3.0), darkMat);
  chassis.position.y = 0.65;
  chassis.castShadow = !isSoftwareGl;
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.85, 2.35), yellowMat);
  body.position.set(0, 1.32, -0.2);
  body.castShadow = !isSoftwareGl;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.32, 1.05, 1.25), glassMat);
  cab.position.set(0, 2.15, -0.1);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.1, 1.32), yellowMat);
  roof.position.set(0, 2.7, -0.1);
  g.add(chassis, body, cab, roof);

  for (const [wx, wz, r] of [
    [-0.92, 1.05, 0.45],
    [0.92, 1.05, 0.45],
    [-0.92, -1.05, 0.56],
    [0.92, -1.05, 0.56],
  ]) {
    const wh = buildWheelMesh(r, 0.32);
    wh.position.set(wx, r, wz);
    g.add(wh);
  }

  // Articulated Front Loader/Backhoe Boom + Dipper + Bucket
  const boomPivot = new THREE.Group();
  boomPivot.position.set(0, 1.28, 1.15);
  const boom = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 1.9), yellowMat);
  boom.position.set(0, 0.45, 0.75);
  boom.rotation.x = -0.45;
  boomPivot.add(boom);

  const dipperPivot = new THREE.Group();
  dipperPivot.position.set(0, 0.92, 1.55);
  const dipper = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.45, 0.22), darkMat);
  dipper.position.set(0, -0.65, 0.25);
  const bucket = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.52, 0.65), darkMat);
  bucket.position.set(0, -1.35, 0.45);
  dipperPivot.add(dipper, bucket);
  boomPivot.add(dipperPivot);

  g.add(boomPivot);
  handles.excavatorArm = boomPivot;
  handles.excavatorDipper = dipperPivot;
  return g;
}

export function buildConcreteMixerRig(isSoftwareGl: boolean, handles: SiteAnimationHandles): THREE.Group {
  const g = new THREE.Group();
  const cabMat = new THREE.MeshStandardMaterial({ color: '#EA580C', roughness: 0.35, metalness: 0.3 });
  const drumMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.4, metalness: 0.25 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#2563EB', roughness: 0.4 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.7 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#38BDF8', roughness: 0.15 });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.36, 6.2), darkMat);
  frame.position.y = 0.68;
  frame.castShadow = !isSoftwareGl;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.72, 1.65), cabMat);
  cab.position.set(0, 1.68, 2.1);
  cab.castShadow = !isSoftwareGl;
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.75, 0.12), glassMat);
  windshield.position.set(0, 1.95, 2.91);
  g.add(frame, cab, windshield);

  for (const wz of [2.1, -0.95, -2.15]) {
    for (const wx of [-1.05, 1.05]) {
      const wh = buildWheelMesh(0.48, 0.32);
      wh.position.set(wx, 0.48, wz);
      g.add(wh);
    }
  }

  // Tilted Rotating Spiral RMC Mixing Drum
  const drumWrapper = new THREE.Group();
  drumWrapper.position.set(0, 1.88, -0.75);
  drumWrapper.rotation.x = 0.24;

  const drumSpinGroup = new THREE.Group();
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.72, 3.1, 16), drumMat);
  barrel.rotation.x = Math.PI / 2;
  const stripeRing1 = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.96, 0.36, 16), stripeMat);
  stripeRing1.rotation.x = Math.PI / 2;
  stripeRing1.position.z = 0.35;
  const stripeRing2 = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 0.36, 16), stripeMat);
  stripeRing2.rotation.x = Math.PI / 2;
  stripeRing2.position.z = -0.55;
  // Asymmetric fin to make rotation visually unmistakable
  const spiralFin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.02, 2.4), cabMat);
  drumSpinGroup.add(barrel, stripeRing1, stripeRing2, spiralFin);
  drumWrapper.add(drumSpinGroup);
  g.add(drumWrapper);

  const chute = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 1.35), darkMat);
  chute.position.set(0, 1.35, -3.15);
  chute.rotation.x = -0.42;
  g.add(chute);

  handles.mixerDrum = drumSpinGroup;
  return g;
}

export function buildTowerCraneRig(
  mastHeightM: number,
  isSoftwareGl: boolean,
  handles: SiteAnimationHandles
): THREE.Group {
  const g = new THREE.Group();
  const yellowMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.42, metalness: 0.35 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.5, metalness: 0.65 });
  const padMat = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.85 });

  const h = Math.max(9.5, mastHeightM + 4.2);
  const footing = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.4, 2.4), padMat);
  footing.position.y = 0.2;
  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.88, h, 0.88), yellowMat);
  mast.position.y = h / 2 + 0.4;
  mast.castShadow = !isSoftwareGl;
  g.add(footing, mast);

  // Rotating Jib + Counter-jib + Trolley + Hanging Bucket
  const jibGroup = new THREE.Group();
  jibGroup.position.set(0, h + 0.4, 0);

  const jibBeam = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.62, 13.0), yellowMat);
  jibBeam.position.z = 3.5;
  const apex = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.4, 4), yellowMat);
  apex.position.y = 1.4;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.25, 1.15), steelMat);
  cab.position.set(0.75, -0.3, 0.5);
  const counterweight = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.4), padMat);
  counterweight.position.set(0, -0.1, -2.4);
  jibGroup.add(jibBeam, apex, cab, counterweight);

  const trolley = new THREE.Group();
  trolley.position.set(0, -0.36, 5.5);
  const trolleyBox = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.28, 0.65), steelMat);
  const cableLen = Math.max(2.6, h * 0.45);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, cableLen, 6), steelMat);
  cable.position.y = -cableLen / 2;

  const hookLoad = new THREE.Group();
  hookLoad.position.y = -cableLen;
  const kibble = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.34, 0.85, 10), yellowMat);
  hookLoad.add(kibble);

  trolley.add(trolleyBox, cable, hookLoad);
  jibGroup.add(trolley);
  g.add(jibGroup);

  handles.craneJib = jibGroup;
  handles.craneTrolley = trolley;
  handles.craneCable = cable;
  handles.craneHookLoad = hookLoad;
  return g;
}

export function buildMaterialTruckRig(isSoftwareGl: boolean, handles: SiteAnimationHandles): THREE.Group {
  const g = new THREE.Group();
  const cabMat = new THREE.MeshStandardMaterial({ color: '#1D4ED8', roughness: 0.4, metalness: 0.25 });
  const bedMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.72 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#BAE6FD', roughness: 0.15 });
  const palletMat = new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.88 });
  const blockMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.82 });

  const bed = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.36, 3.8), bedMat);
  bed.position.set(0, 0.82, -0.8);
  bed.castShadow = !isSoftwareGl;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.95, 1.5, 1.45), cabMat);
  cab.position.set(0, 1.38, 1.85);
  cab.castShadow = !isSoftwareGl;
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.65, 0.1), glassMat);
  glass.position.set(0, 1.65, 2.58);
  const cargo1 = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.95, 1.4), blockMat);
  cargo1.position.set(0, 1.48, -0.1);
  const cargo2 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.85, 1.3), palletMat);
  cargo2.position.set(0, 1.42, -1.75);
  g.add(bed, cab, glass, cargo1, cargo2);

  for (const wz of [1.75, -1.45]) {
    for (const wx of [-0.98, 0.98]) {
      const wh = buildWheelMesh(0.42, 0.28);
      wh.position.set(wx, 0.42, wz);
      g.add(wh);
    }
  }
  handles.truckGroup = g;
  return g;
}

export function buildEngineerSuvRig(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.28, metalness: 0.25 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.15 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#16A34A', roughness: 0.4 });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: '#F59E0B',
    emissive: new THREE.Color('#F59E0B'),
    emissiveIntensity: 0.6,
  });

  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.62, 4.1), bodyMat);
  lower.position.y = 0.64;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.62, 2.2), glassMat);
  cabin.position.set(0, 1.24, -0.2);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 2.15), bodyMat);
  roof.position.set(0, 1.56, -0.2);
  const safetyStripe = new THREE.Mesh(new THREE.BoxGeometry(1.81, 0.14, 3.8), stripeMat);
  safetyStripe.position.y = 0.68;
  const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.12, 0.22), beaconMat);
  beacon.position.set(0, 1.66, 0.15);
  g.add(lower, cabin, roof, safetyStripe, beacon);

  for (const wz of [1.3, -1.3]) {
    for (const wx of [-0.88, 0.88]) {
      const wh = buildWheelMesh(0.35, 0.22);
      wh.position.set(wx, 0.35, wz);
      g.add(wh);
    }
  }
  return g;
}

export function buildSiteWelfareAndStockpiles(project: BimProject): THREE.Group {
  const g = new THREE.Group();
  const st = getSiteStations(project);

  // 1. Drinking Water & Hydration Station (RO Dispenser + Blue HDPE Water Drums + Shade)
  const wGrp = new THREE.Group();
  wGrp.position.set(st.waterStation[0], 0, st.waterStation[2]);
  const poleMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.5, metalness: 0.6 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: '#0284C7', roughness: 0.72, side: THREE.DoubleSide });
  const drumMat = new THREE.MeshStandardMaterial({ color: '#2563EB', roughness: 0.35 });
  const lidMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.4 });

  for (const [px, pz] of [
    [-0.9, -0.6],
    [0.9, -0.6],
    [-0.9, 0.6],
    [0.9, 0.6],
  ]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.15, 6), poleMat);
    p.position.set(px, 1.07, pz);
    wGrp.add(p);
  }
  const wRoof = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.06, 1.5), canopyMat);
  wRoof.position.y = 2.15;
  const table = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.45, 0.65), poleMat);
  table.position.y = 0.23;
  wGrp.add(wRoof, table);

  for (const dx of [-0.42, 0.15]) {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.82, 12), drumMat);
    drum.position.set(dx, 0.86, 0);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.05, 12), lidMat);
    lid.position.set(dx, 1.28, 0);
    wGrp.add(drum, lid);
  }
  g.add(wGrp);

  // 2. Shaded Worker Lunch Rest Shed / Canteen Tent
  const cGrp = new THREE.Group();
  cGrp.position.set(st.canteenZone[0], 0, st.canteenZone[2]);
  const tentMat = new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.78, side: THREE.DoubleSide });
  const benchMat = new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.82 });

  for (const [px, pz] of [
    [-1.7, -1.4],
    [1.7, -1.4],
    [-1.7, 1.4],
    [1.7, 1.4],
  ]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.35, 6), poleMat);
    post.position.set(px, 1.18, pz);
    cGrp.add(post);
  }
  const cRoof = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.07, 3.2), tentMat);
  cRoof.position.y = 2.35;
  cGrp.add(cRoof);

  for (const bz of [-0.65, 0.65]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.42, 0.48), benchMat);
    bench.position.set(0, 0.21, bz);
    cGrp.add(bench);
  }
  g.add(cGrp);

  // 3. Site Material Stockpiles (River Sand Cone, 20mm Aggregate Heap, Brick Pallet, Rebar Bundle)
  const mGrp = new THREE.Group();
  mGrp.position.set(st.stockpileZone[0], 0, st.stockpileZone[2]);
  const sand = new THREE.Mesh(
    new THREE.ConeGeometry(1.1, 0.85, 12),
    new THREE.MeshStandardMaterial({ color: '#E6C29F', roughness: 0.95 })
  );
  sand.position.set(-0.6, 0.42, -0.4);
  const jelly = new THREE.Mesh(
    new THREE.ConeGeometry(0.95, 0.75, 10),
    new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.95 })
  );
  jelly.position.set(0.85, 0.37, 0.4);
  const brickPallet = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.8, 0.9),
    new THREE.MeshStandardMaterial({ color: '#B45339', roughness: 0.88 })
  );
  brickPallet.position.set(-0.5, 0.4, 0.95);
  mGrp.add(sand, jelly, brickPallet);
  g.add(mGrp);

  return g;
}

export function buildRainSystem(plotW: number, plotL: number, handles: SiteAnimationHandles): THREE.Group {
  const grp = new THREE.Group();
  const count = 420;
  const positions = new Float32Array(count * 6);
  const spanX = plotW + 18;
  const spanZ = plotL + 18;

  for (let i = 0; i < count; i++) {
    const rx = (Math.random() - 0.5) * spanX;
    const ry = Math.random() * 18 + 1;
    const rz = (Math.random() - 0.5) * spanZ;
    positions[i * 6 + 0] = rx;
    positions[i * 6 + 1] = ry;
    positions[i * 6 + 2] = rz;
    positions[i * 6 + 3] = rx - 0.14;
    positions[i * 6 + 4] = ry - 0.85;
    positions[i * 6 + 5] = rz + 0.08;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.LineBasicMaterial({
    color: '#CBD5E1',
    transparent: true,
    opacity: 0,
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.visible = false;
  grp.add(lines);

  handles.rainLines = lines;
  handles.rainMat = mat;
  return grp;
}

export function animateConstructionProps(
  handles: SiteAnimationHandles,
  weather: WeatherLightingConfig,
  shift: ShiftStatusInfo,
  elapsed: number,
  dt: number,
  speedMult: number
) {
  const workRate = shift.isBreak ? 0.12 : speedMult;

  if (handles.excavatorArm) {
    handles.excavatorArm.rotation.x = Math.sin(elapsed * workRate * 0.9) * 0.22;
  }
  if (handles.excavatorDipper) {
    handles.excavatorDipper.rotation.x = Math.cos(elapsed * workRate * 0.9) * 0.35;
  }
  if (handles.mixerDrum && !shift.isBreak) {
    handles.mixerDrum.rotation.z += dt * 1.65 * speedMult;
  }
  if (handles.craneJib && !shift.isBreak) {
    handles.craneJib.rotation.y = Math.sin(elapsed * speedMult * 0.22) * 0.65;
  }
  if (handles.craneTrolley && !shift.isBreak) {
    handles.craneTrolley.position.z = 4.6 + Math.sin(elapsed * speedMult * 0.38) * 2.1;
  }
  if (handles.craneCable && handles.craneHookLoad && !shift.isBreak) {
    const hoistScale = 0.55 + (Math.sin(elapsed * speedMult * 0.55) * 0.5 + 0.5) * 0.65;
    handles.craneCable.scale.y = hoistScale;
    const baseLen = (handles.craneCable.geometry as THREE.CylinderGeometry).parameters.height;
    handles.craneCable.position.y = -(baseLen * hoistScale) / 2;
    handles.craneHookLoad.position.y = -(baseLen * hoistScale);
  }
  if (handles.truckGroup && handles.truckBasePos) {
    const drive = shift.isBreak ? 0 : Math.sin(elapsed * speedMult * 0.28) * 3.8;
    handles.truckGroup.position.x = handles.truckBasePos[0] + drive;
  }

  // Gentle breeze flutter on green construction nets
  if (handles.greenNetMeshes.length > 0) {
    for (let i = 0; i < handles.greenNetMeshes.length; i++) {
      const m = handles.greenNetMeshes[i];
      m.rotation.x = Math.sin(elapsed * 2.1 + i * 0.8) * 0.014 * weather.windFactor;
    }
  }

  // Monsoon Rainfall Particle Update
  if (handles.rainLines && handles.rainMat) {
    if (weather.rainOpacity > 0.05) {
      handles.rainLines.visible = true;
      handles.rainMat.opacity = weather.rainOpacity;
      const posAttr = handles.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const drop = dt * 15 * Math.min(2.5, speedMult);
      for (let i = 0; i < arr.length; i += 6) {
        arr[i + 1] -= drop;
        arr[i + 4] -= drop;
        if (arr[i + 4] < 0) {
          const resetY = 17 + Math.random() * 2;
          arr[i + 1] = resetY;
          arr[i + 4] = resetY - 0.85;
        }
      }
      posAttr.needsUpdate = true;
    } else {
      handles.rainLines.visible = false;
    }
  }
}
