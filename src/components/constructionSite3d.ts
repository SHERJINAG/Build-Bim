import * as THREE from 'three';
import type {
  BimProject,
} from '../bim/types';
import {
  getActivePouringColumnElements,
  getActivePouringSlabElements,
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

export interface PourSlabLayerHandle {
  mesh: THREE.Mesh;
  minX: number;
  slabWidth: number;
}

export interface PourNozzleHandle {
  group: THREE.Group;
  stream: THREE.Mesh;
  puddle: THREE.Mesh;
  minX: number;
  slabWidth: number;
  zCenter: number;
  zAmp: number;
}

export interface VibratorHandle {
  group: THREE.Group;
  minX: number;
  slabWidth: number;
  zCenter: number;
  zAmp: number;
}

export interface CuringLayerHandle {
  group: THREE.Group;
  waterMeshes: THREE.Mesh[];
  waterMat: THREE.MeshStandardMaterial;
}

export interface ColumnFormworkHandle {
  rebarGroup: THREE.Group;
  columnBoxGroup: THREE.Group;
  frontDoorPanel: THREE.Mesh;
  frontDoorMat: THREE.MeshStandardMaterial;
  frontDoorClosedZ: number;
  frontDoorOpenZ: number;
  wetConcreteMesh: THREE.Mesh;
  baseY: number;
  colHeight: number;
  curingWrapGroup: THREE.Group;
  curingMoistureMat: THREE.MeshStandardMaterial;
}

export interface ColumnPourChuteHandle {
  group: THREE.Group;
  stream: THREE.Mesh;
  vibrator: THREE.Mesh;
  targets: Array<[number, number, number]>;
}

export interface SiteAnimationHandles {
  excavatorArm?: THREE.Group;
  excavatorDipper?: THREE.Group;
  mixerDrum?: THREE.Group;
  craneJib?: THREE.Group;
  craneTrolley?: THREE.Group;
  craneCable?: THREE.Mesh;
  craneHookLoad?: THREE.Group;
  cranePourStream?: THREE.Mesh;
  truckGroup?: THREE.Group;
  truckBasePos?: [number, number, number];
  greenNetMeshes: THREE.Mesh[];
  pourLayers?: PourSlabLayerHandle[];
  pourNozzles?: PourNozzleHandle[];
  vibrators?: VibratorHandle[];
  curingLayers?: CuringLayerHandle[];
  columnFormworks?: ColumnFormworkHandle[];
  columnPourChute?: ColumnPourChuteHandle;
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

  // Held Tool / Concrete Vibrator / Formwork Hammer / Clipboard
  const toolGeo =
    worker.isEngineer
      ? new THREE.BoxGeometry(0.22, 0.02, 0.28)
      : worker.action === 'digging'
        ? new THREE.CylinderGeometry(0.02, 0.02, 0.85, 6)
        : worker.action === 'concrete_pouring'
          ? new THREE.CylinderGeometry(0.03, 0.025, 0.65, 8)
          : worker.action === 'carpentry_formwork'
            ? new THREE.BoxGeometry(0.22, 0.08, 0.06)
            : worker.action === 'painting_tiling'
              ? new THREE.BoxGeometry(0.22, 0.08, 0.08)
              : new THREE.BoxGeometry(0.09, 0.24, 0.06);
  const toolMesh = new THREE.Mesh(
    toolGeo,
    new THREE.MeshStandardMaterial({
      color: worker.isEngineer
        ? '#F8FAFC'
        : worker.action === 'concrete_pouring'
          ? '#FACC15'
          : worker.action === 'carpentry_formwork'
            ? '#B45309'
            : '#94A3B8',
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
      rig.rightArm.rotation.x = -0.85 + Math.sin(actTime * 1.9) * 0.35;
      rig.leftArm.rotation.x = -0.75 - Math.cos(actTime * 1.9) * 0.25;
      rig.bodyGroup.position.y = -0.06;
    } else if (w.isEngineer) {
      rig.leftArm.rotation.x = -0.75;
      rig.rightArm.rotation.x = -0.65 + Math.sin(actTime * 0.7) * 0.15;
    } else {
      rig.rightArm.rotation.x = -0.5 + Math.sin(actTime) * 0.2;
      rig.leftArm.rotation.x = -0.5;
    }
  }
}

function getBuildingStructuralFootprint(project: BimProject): {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
} {
  const structural = project.elements.filter(
    (e) => e.floorLevel >= 0 && e.floorLevel < 99 && (e.category === 'wall' || e.category === 'column')
  );
  if (structural.length === 0) {
    return {
      minX: -project.spec.plotWidthM * 0.36,
      maxX: project.spec.plotWidthM * 0.36,
      minZ: -project.spec.plotLengthM * 0.36,
      maxZ: project.spec.plotLengthM * 0.36,
    };
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const el of structural) {
    minX = Math.min(minX, el.position[0] - el.dimensions[0] / 2);
    maxX = Math.max(maxX, el.position[0] + el.dimensions[0] / 2);
    minZ = Math.min(minZ, el.position[2] - el.dimensions[2] / 2);
    maxZ = Math.max(maxZ, el.position[2] + el.dimensions[2] / 2);
  }
  return { minX, maxX, minZ, maxZ };
}

// Reusable scratch objects for InstancedMesh matrix placement (outside render loop)
const _instMat4 = new THREE.Matrix4();
const _instPos = new THREE.Vector3();
const _instQuat = new THREE.Quaternion();
const _instScale = new THREE.Vector3();
const _instEuler = new THREE.Euler();

export function buildSlabShutteringAndPourSystem(
  project: BimProject,
  activeStage: number,
  isSoftwareGl: boolean,
  handles: SiteAnimationHandles
): THREE.Group {
  const grp = new THREE.Group();
  const activeSlabs = getActivePouringSlabElements(project, activeStage);
  if (activeSlabs.length === 0) return grp;

  handles.pourLayers = handles.pourLayers ?? [];
  handles.pourNozzles = handles.pourNozzles ?? [];
  handles.vibrators = handles.vibrators ?? [];
  handles.curingLayers = handles.curingLayers ?? [];

  // Identify primary highest active pouring slab(s) vs lower reshoring slabs
  const maxSlabFloorRank = Math.max(
    ...activeSlabs.map((s) => (s.floorLevel === 99 ? 99 : s.floorLevel))
  );

  // In Stage 4, also keep telescopic MS Acro-Prop reshoring on the F1 slab underneath if F2/Roof is pouring
  const allPropSlabs =
    activeStage === 4
      ? project.elements.filter(
          (e) =>
            e.category === 'slab' &&
            e.shapeProfile !== 'curved_arc' &&
            Math.min(e.dimensions[0], e.dimensions[2]) >= 1.2 &&
            (e.floorLevel >= 1 || e.floorLevel === 99)
        )
      : activeSlabs;

  // Shared materials & geometries
  const propLowerMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.72 });
  const propInnerMat = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.35, metalness: 0.8 });
  const collarMat = new THREE.MeshStandardMaterial({ color: '#EAB308', roughness: 0.4, metalness: 0.45 });
  const uHeadMat = new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.45, metalness: 0.55 });
  const plyMat = new THREE.MeshStandardMaterial({ color: '#7C3A16', roughness: 0.82 });
  const sideBoardMat = new THREE.MeshStandardMaterial({ color: '#B45309', roughness: 0.78 });
  const runnerMat = new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.75 });
  const rebarMat = new THREE.MeshStandardMaterial({ color: '#B91C1C', roughness: 0.45, metalness: 0.65 });
  const wetConcreteMat = new THREE.MeshStandardMaterial({
    color: '#64748B',
    roughness: 0.22,
    metalness: 0.08,
  });
  const pourStreamMat = new THREE.MeshStandardMaterial({
    color: '#94A3B8',
    roughness: 0.2,
    metalness: 0.05,
    transparent: true,
    opacity: 0.92,
  });
  const pipeMat = new THREE.MeshStandardMaterial({ color: '#EA580C', roughness: 0.35, metalness: 0.45 });
  const hoseMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.85 });

  // Collect instanced prop placements across all supported slabs
  const propPoints: Array<{ x: number; z: number; floorY: number; clearH: number }> = [];
  for (const sl of allPropSlabs) {
    const flIdx =
      sl.floorLevel === 99
        ? Math.max(0, project.spec.floorsCount - 1)
        : Math.max(0, sl.floorLevel - 1);
    const supportFloorTopY = 0.45 + flIdx * project.spec.floorHeightM;
    const slabBottomY = sl.position[1];
    const clearH = slabBottomY - supportFloorTopY;
    if (clearH < 1.2) continue;

    const halfW = sl.dimensions[0] / 2 - 0.55;
    const halfD = sl.dimensions[2] / 2 - 0.55;
    if (halfW <= 0.3 || halfD <= 0.3) continue;

    const nx = Math.max(3, Math.min(9, Math.floor((halfW * 2) / 1.45) + 1));
    const nz = Math.max(3, Math.min(9, Math.floor((halfD * 2) / 1.45) + 1));
    for (let ix = 0; ix < nx; ix++) {
      const px = sl.position[0] - halfW + ((halfW * 2) * ix) / Math.max(1, nx - 1);
      for (let iz = 0; iz < nz; iz++) {
        const pz = sl.position[2] - halfD + ((halfD * 2) * iz) / Math.max(1, nz - 1);
        propPoints.push({ x: px, z: pz, floorY: supportFloorTopY, clearH });
      }
    }
  }

  // Render dense vertical MS Acro-Props via 4 single-draw-call InstancedMeshes
  if (propPoints.length > 0) {
    const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 6);
    const unitBox = new THREE.BoxGeometry(1, 1, 1);

    const lowerInst = new THREE.InstancedMesh(unitCyl, propLowerMat, propPoints.length);
    const collarInst = new THREE.InstancedMesh(unitCyl, collarMat, propPoints.length);
    const upperInst = new THREE.InstancedMesh(unitCyl, propInnerMat, propPoints.length);
    const uHeadInst = new THREE.InstancedMesh(unitBox, uHeadMat, propPoints.length);

    propPoints.forEach((p, idx) => {
      const lowH = p.clearH * 0.54;
      const upH = Math.max(0.4, p.clearH - lowH - 0.1);

      _instPos.set(p.x, p.floorY + lowH / 2, p.z);
      _instQuat.identity();
      _instScale.set(0.036, lowH, 0.036);
      _instMat4.compose(_instPos, _instQuat, _instScale);
      lowerInst.setMatrixAt(idx, _instMat4);

      _instPos.set(p.x, p.floorY + lowH + 0.05, p.z);
      _instScale.set(0.056, 0.14, 0.056);
      _instMat4.compose(_instPos, _instQuat, _instScale);
      collarInst.setMatrixAt(idx, _instMat4);

      _instPos.set(p.x, p.floorY + lowH + upH / 2, p.z);
      _instScale.set(0.025, upH, 0.025);
      _instMat4.compose(_instPos, _instQuat, _instScale);
      upperInst.setMatrixAt(idx, _instMat4);

      _instPos.set(p.x, p.floorY + p.clearH - 0.09, p.z);
      _instScale.set(0.18, 0.08, 0.14);
      _instMat4.compose(_instPos, _instQuat, _instScale);
      uHeadInst.setMatrixAt(idx, _instMat4);
    });

    lowerInst.instanceMatrix.needsUpdate = true;
    collarInst.instanceMatrix.needsUpdate = true;
    upperInst.instanceMatrix.needsUpdate = true;
    uHeadInst.instanceMatrix.needsUpdate = true;
    grp.add(lowerInst, collarInst, upperInst, uHeadInst);
  }

  // Primary active pouring slab(s): centering ply deck, H-beam runners, edge shuttering, Fe500 rebar mat, wet concrete pour & concrete pump hose
  const stations = getSiteStations(project);
  const rebarBars: Array<{ pos: [number, number, number]; scale: [number, number, number] }> = [];
  const primarySlabs = activeSlabs.filter(
    (s) => (s.floorLevel === 99 ? 99 : s.floorLevel) === maxSlabFloorRank
  );
  const unitBarGeo = new THREE.BoxGeometry(1, 1, 1);

  primarySlabs.forEach((sl, sIdx) => {
    const slabW = sl.dimensions[0];
    const slabT = Math.max(0.12, sl.dimensions[1]);
    const slabD = sl.dimensions[2];
    const slabBottomY = sl.position[1];
    const slabTopY = slabBottomY + slabT;
    const minX = sl.position[0] - slabW / 2;

    // 1. Primary Timber/Aluminum Runner Beams under centering plywood
    const runnerCount = Math.max(3, Math.floor(slabD / 1.45) + 1);
    for (let r = 0; r < runnerCount; r++) {
      const rz = sl.position[2] - slabD / 2 + 0.35 + ((slabD - 0.7) * r) / Math.max(1, runnerCount - 1);
      const runner = new THREE.Mesh(new THREE.BoxGeometry(slabW + 0.18, 0.09, 0.09), runnerMat);
      runner.position.set(sl.position[0], slabBottomY - 0.085, rz);
      grp.add(runner);
    }

    // 2. Phenolic Brown 18mm Centering Plywood Deck (just below slab soffit)
    const plyDeck = new THREE.Mesh(
      new THREE.BoxGeometry(slabW + 0.14, 0.04, slabD + 0.14),
      plyMat
    );
    plyDeck.position.set(sl.position[0], slabBottomY - 0.02, sl.position[2]);
    plyDeck.receiveShadow = !isSoftwareGl;
    grp.add(plyDeck);

    // 3. Perimeter Vertical Slab Edge Shuttering Boards
    const edgeH = slabT + 0.12;
    const edgeY = slabBottomY + edgeH / 2 - 0.02;
    const fEdge = new THREE.Mesh(new THREE.BoxGeometry(slabW + 0.26, edgeH, 0.055), sideBoardMat);
    fEdge.position.set(sl.position[0], edgeY, sl.position[2] + slabD / 2 + 0.05);
    const bEdge = fEdge.clone();
    bEdge.position.z = sl.position[2] - slabD / 2 - 0.05;
    const lEdge = new THREE.Mesh(new THREE.BoxGeometry(0.055, edgeH, slabD + 0.26), sideBoardMat);
    lEdge.position.set(sl.position[0] - slabW / 2 - 0.05, edgeY, sl.position[2]);
    const rEdge = lEdge.clone();
    rEdge.position.x = sl.position[0] + slabW / 2 + 0.05;
    grp.add(fEdge, bEdge, lEdge, rEdge);

    // 4. Fe500 TMT Rebar Grid Mat lying on centering plywood awaiting pour
    const stepX = Math.max(0.45, slabW / 18);
    const stepZ = Math.max(0.45, slabD / 18);
    for (let x = sl.position[0] - slabW / 2 + 0.22; x <= sl.position[0] + slabW / 2 - 0.2; x += stepX) {
      rebarBars.push({
        pos: [x, slabBottomY + 0.048, sl.position[2]],
        scale: [0.022, 0.022, Math.max(0.5, slabD - 0.22)],
      });
    }
    for (let z = sl.position[2] - slabD / 2 + 0.22; z <= sl.position[2] + slabD / 2 - 0.2; z += stepZ) {
      rebarBars.push({
        pos: [sl.position[0], slabBottomY + 0.072, z],
        scale: [Math.max(0.5, slabW - 0.22), 0.022, 0.022],
      });
    }

    // 5. Advancing Wet Concrete Pour Layer (driven along X by pourFrac in animateConstructionProps)
    const pourMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1, slabT, Math.max(0.4, slabD - 0.04)),
      wetConcreteMat
    );
    pourMesh.position.set(minX + slabW * 0.25, slabBottomY + slabT / 2 + 0.006, sl.position[2]);
    pourMesh.scale.set(slabW * 0.5, 1, 1);
    pourMesh.receiveShadow = !isSoftwareGl;
    grp.add(pourMesh);
    handles.pourLayers!.push({
      mesh: pourMesh,
      minX,
      slabWidth: slabW,
    });

    // 6. Concrete Boom/Line Pump Delivery Pipe + Drop Hose + Vertical Falling Concrete Stream on primary slab
    if (sIdx === 0) {
      const pipeOriginX = stations.mixerPad[0] - 0.9;
      const pipeOriginZ = stations.mixerPad[2] - 0.4;
      const riserTopY = slabTopY + 1.95;

      // Vertical steel delivery pipe clamped beside building edge (clear of 1.42m outer scaffold)
      const riserX = sl.position[0] + slabW / 2 + 1.85;
      const riserZ = sl.position[2] + slabD * 0.22;
      const groundRun = Math.hypot(riserX - pipeOriginX, riserZ - pipeOriginZ);
      const groundPipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.075, groundRun, 8),
        pipeMat
      );
      groundPipe.position.set((pipeOriginX + riserX) / 2, 0.14, (pipeOriginZ + riserZ) / 2);
      groundPipe.rotation.z = Math.PI / 2;
      groundPipe.rotation.y = -Math.atan2(riserZ - pipeOriginZ, riserX - pipeOriginX);
      grp.add(groundPipe);

      const riserPipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.075, riserTopY, 8),
        pipeMat
      );
      riserPipe.position.set(riserX, riserTopY / 2, riserZ);
      grp.add(riserPipe);

      // Horizontal elbow connecting riser at riserZ into overhead boom line at slab Z center
      const elbowLen = Math.max(0.4, Math.abs(riserZ - sl.position[2]));
      const elbowPipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.068, elbowLen, 8),
        pipeMat
      );
      elbowPipe.rotation.x = Math.PI / 2;
      elbowPipe.position.set(riserX, riserTopY, (riserZ + sl.position[2]) / 2);
      grp.add(elbowPipe);

      // Overhead boom line stretching across slab span from riserX at riserTopY
      const boomLen = slabW + 2.05;
      const boomPipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.068, boomLen, 8),
        pipeMat
      );
      boomPipe.rotation.z = Math.PI / 2;
      boomPipe.position.set(riserX - boomLen / 2, riserTopY, sl.position[2]);
      grp.add(boomPipe);

      // Sliding Drop-Hose + Active Vertical Pouring Concrete Stream + Splash Puddle Ring
      const nozzleGroup = new THREE.Group();
      nozzleGroup.position.set(sl.position[0], riserTopY, sl.position[2]);

      const flexHose = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.072, 1.05, 8),
        hoseMat
      );
      flexHose.position.y = -0.52;
      nozzleGroup.add(flexHose);

      const streamLen = Math.max(0.85, riserTopY - 1.0 - slabTopY);
      const stream = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.14, streamLen, 10),
        pourStreamMat
      );
      stream.position.y = -1.0 - streamLen / 2;
      nozzleGroup.add(stream);

      const puddle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.62, 0.07, 14),
        wetConcreteMat
      );
      puddle.position.y = -(riserTopY - slabTopY) + 0.04;
      nozzleGroup.add(puddle);

      grp.add(nozzleGroup);
      handles.pourNozzles!.push({
        group: nozzleGroup,
        stream,
        puddle,
        minX,
        slabWidth: slabW,
        zCenter: sl.position[2],
        zAmp: Math.max(0.5, slabD * 0.24),
      });

      // Handheld Needle Concrete Vibrator Unit vibrating behind pour front
      const vibGroup = new THREE.Group();
      vibGroup.position.set(sl.position[0] - 0.6, slabTopY, sl.position[2] + 0.4);
      const vibEngine = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.28), collarMat);
      vibEngine.position.y = 0.14;
      const vibShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.025, 0.72, 6), hoseMat);
      vibShaft.position.set(0.35, 0.24, 0);
      vibShaft.rotation.z = -0.55;
      vibGroup.add(vibEngine, vibShaft);
      grp.add(vibGroup);
      handles.vibrators!.push({
        group: vibGroup,
        minX,
        slabWidth: slabW,
        zCenter: sl.position[2],
        zAmp: Math.max(0.4, slabD * 0.2),
      });
    }

    // 7. Ponding Curing Mortar Check-Bunds + Glistening Cyan Curing Water + Damp Burlap Mats (active during Curing phase)
    const curingGroup = new THREE.Group();
    const bundMat = new THREE.MeshStandardMaterial({ color: '#9CA3AF', roughness: 0.92 });
    const burlapMat = new THREE.MeshStandardMaterial({ color: '#A16207', roughness: 0.94 });
    const waterMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      roughness: 0.12,
      metalness: 0.18,
      transparent: true,
      opacity: 0.62,
    });
    const pondTopY = slabTopY + 0.032;
    const bundH = 0.095;
    const bundW = 0.09;
    const bayCols = Math.max(2, Math.min(4, Math.round(slabW / 3.2)));
    const bayRows = Math.max(2, Math.min(4, Math.round(slabD / 3.2)));

    // Perimeter & internal grid cement-mortar ponding bunds
    for (let ix = 0; ix <= bayCols; ix++) {
      const bx = sl.position[0] - slabW / 2 + 0.14 + ((slabW - 0.28) * ix) / bayCols;
      const bLine = new THREE.Mesh(
        new THREE.BoxGeometry(bundW, bundH, Math.max(0.4, slabD - 0.2)),
        bundMat
      );
      bLine.position.set(bx, slabTopY + bundH / 2, sl.position[2]);
      curingGroup.add(bLine);
    }
    for (let iz = 0; iz <= bayRows; iz++) {
      const bz = sl.position[2] - slabD / 2 + 0.14 + ((slabD - 0.28) * iz) / bayRows;
      const bLine = new THREE.Mesh(
        new THREE.BoxGeometry(Math.max(0.4, slabW - 0.2), bundH, bundW),
        bundMat
      );
      bLine.position.set(sl.position[0], slabTopY + bundH / 2, bz);
      curingGroup.add(bLine);
    }
    // Wet hessian burlap curing strips along outer edge beams
    const burlapFront = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(0.4, slabW - 0.35), 0.024, 0.32),
      burlapMat
    );
    burlapFront.position.set(sl.position[0], slabTopY + 0.018, sl.position[2] + slabD / 2 - 0.22);
    const burlapRear = burlapFront.clone();
    burlapRear.position.z = sl.position[2] - slabD / 2 + 0.22;
    curingGroup.add(burlapFront, burlapRear);

    // Glistening water pond sheets inside every mortar check-bay
    const waterMeshes: THREE.Mesh[] = [];
    const cellW = Math.max(0.3, (slabW - 0.28) / bayCols - 0.11);
    const cellD = Math.max(0.3, (slabD - 0.28) / bayRows - 0.11);
    const pondGeo = new THREE.BoxGeometry(cellW, 0.025, cellD);
    for (let ix = 0; ix < bayCols; ix++) {
      const cx =
        sl.position[0] - slabW / 2 + 0.14 + ((slabW - 0.28) * (ix + 0.5)) / bayCols;
      for (let iz = 0; iz < bayRows; iz++) {
        const cz =
          sl.position[2] - slabD / 2 + 0.14 + ((slabD - 0.28) * (iz + 0.5)) / bayRows;
        const wMesh = new THREE.Mesh(pondGeo, waterMat);
        wMesh.position.set(cx, pondTopY, cz);
        curingGroup.add(wMesh);
        waterMeshes.push(wMesh);
      }
    }
    curingGroup.visible = false;
    grp.add(curingGroup);
    handles.curingLayers!.push({
      group: curingGroup,
      waterMeshes,
      waterMat,
    });
  });

  if (rebarBars.length > 0) {
    const rebarInst = new THREE.InstancedMesh(unitBarGeo, rebarMat, rebarBars.length);
    _instQuat.identity();
    rebarBars.forEach((b, idx) => {
      _instPos.set(b.pos[0], b.pos[1], b.pos[2]);
      _instScale.set(b.scale[0], b.scale[1], b.scale[2]);
      _instMat4.compose(_instPos, _instQuat, _instScale);
      rebarInst.setMatrixAt(idx, _instMat4);
    });
    rebarInst.instanceMatrix.needsUpdate = true;
    grp.add(rebarInst);
  }

  return grp;
}

export function buildColumnShutteringAndPourSystem(
  project: BimProject,
  activeStage: number,
  isSoftwareGl: boolean,
  handles: SiteAnimationHandles
): THREE.Group {
  const grp = new THREE.Group();
  const activeCols = getActivePouringColumnElements(project, activeStage);
  if (activeCols.length === 0) return grp;

  handles.columnFormworks = handles.columnFormworks ?? [];

  const rebarMat = new THREE.MeshStandardMaterial({
    color: '#B91C1C',
    roughness: 0.38,
    metalness: 0.72,
  });
  const tieMat = new THREE.MeshStandardMaterial({
    color: '#DC2626',
    roughness: 0.42,
    metalness: 0.65,
  });
  const plyMat = new THREE.MeshStandardMaterial({
    color: '#7C3A16',
    roughness: 0.8,
  });
  const yokeMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    roughness: 0.4,
    metalness: 0.75,
  });
  const tieBoltMat = new THREE.MeshStandardMaterial({
    color: '#EAB308',
    roughness: 0.38,
    metalness: 0.5,
  });
  const propMat = new THREE.MeshStandardMaterial({
    color: '#64748B',
    roughness: 0.42,
    metalness: 0.72,
  });
  const wetConcreteMat = new THREE.MeshStandardMaterial({
    color: '#64748B',
    roughness: 0.2,
    metalness: 0.08,
  });
  const burlapMat = new THREE.MeshStandardMaterial({
    color: '#A16207',
    roughness: 0.94,
  });
  const hopperMat = new THREE.MeshStandardMaterial({
    color: '#F59E0B',
    roughness: 0.4,
    metalness: 0.45,
  });
  const streamMat = new THREE.MeshStandardMaterial({
    color: '#94A3B8',
    roughness: 0.22,
    transparent: true,
    opacity: 0.92,
  });
  const vibMat = new THREE.MeshStandardMaterial({
    color: '#111827',
    roughness: 0.65,
  });

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
  const chuteTargets: Array<[number, number, number]> = [];

  for (let idx = 0; idx < activeCols.length; idx++) {
    const col = activeCols[idx];
    const colW = Math.max(0.22, col.dimensions[0]);
    const colH = Math.max(1.2, col.dimensions[1]);
    const colD = Math.max(0.22, col.dimensions[2]);
    const baseY = col.position[1];
    const colGroup = new THREE.Group();
    colGroup.position.set(col.position[0], baseY, col.position[2]);
    colGroup.rotation.y = col.rotationY;

    // 1. Fe500 Longitudinal Main TMT Bars (incl. 0.42m starter lap projecting above column top) + Lateral Stirrup Hoops
    const rebarGroup = new THREE.Group();
    const lapProj = 0.42;
    const barH = colH + lapProj;
    const barOffX = Math.max(0.06, colW / 2 - 0.045);
    const barOffZ = Math.max(0.06, colD / 2 - 0.045);
    const mainBarOffsets: Array<[number, number]> =
      colW >= 0.42 || colD >= 0.42
        ? [
            [-barOffX, -barOffZ],
            [barOffX, -barOffZ],
            [-barOffX, barOffZ],
            [barOffX, barOffZ],
            [0, -barOffZ],
            [0, barOffZ],
          ]
        : [
            [-barOffX, -barOffZ],
            [barOffX, -barOffZ],
            [-barOffX, barOffZ],
            [barOffX, barOffZ],
          ];
    for (const [bx, bz] of mainBarOffsets) {
      const rod = new THREE.Mesh(unitCyl, rebarMat);
      rod.scale.set(0.022, barH, 0.022);
      rod.position.set(bx, barH / 2, bz);
      rebarGroup.add(rod);
    }

    const stirrupCount = Math.max(5, Math.min(14, Math.floor(colH / 0.28)));
    const stW = Math.max(0.14, colW - 0.065);
    const stD = Math.max(0.14, colD - 0.065);
    for (let s = 0; s < stirrupCount; s++) {
      const sy = 0.14 + ((colH - 0.24) * s) / Math.max(1, stirrupCount - 1);
      const barF = new THREE.Mesh(unitBox, tieMat);
      barF.scale.set(stW + 0.016, 0.014, 0.014);
      barF.position.set(0, sy, stD / 2);
      const barB = barF.clone();
      barB.position.z = -stD / 2;
      const barL = new THREE.Mesh(unitBox, tieMat);
      barL.scale.set(0.014, 0.014, stD + 0.016);
      barL.position.set(-stW / 2, sy, 0);
      const barR = barL.clone();
      barR.position.x = stW / 2;
      rebarGroup.add(barF, barB, barL, barR);
    }
    colGroup.add(rebarGroup);

    // 2. Column Shuttering Box (Back, Left, Right ply + Front Inspection/Clamp Panel + MS Clamp Yokes + Diagonal Plumb Props)
    const columnBoxGroup = new THREE.Group();
    const plyT = 0.036;
    const boxW = colW + plyT * 2;
    const boxD = colD + plyT * 2;

    const backPly = new THREE.Mesh(unitBox, plyMat);
    backPly.scale.set(boxW, colH, plyT);
    backPly.position.set(0, colH / 2, -colD / 2 - plyT / 2);
    backPly.castShadow = !isSoftwareGl;

    const leftPly = new THREE.Mesh(unitBox, plyMat);
    leftPly.scale.set(plyT, colH, colD);
    leftPly.position.set(-colW / 2 - plyT / 2, colH / 2, 0);
    leftPly.castShadow = !isSoftwareGl;

    const rightPly = new THREE.Mesh(unitBox, plyMat);
    rightPly.scale.set(plyT, colH, colD);
    rightPly.position.set(colW / 2 + plyT / 2, colH / 2, 0);
    rightPly.castShadow = !isSoftwareGl;

    const frontDoorMat = new THREE.MeshStandardMaterial({
      color: '#8B4513',
      roughness: 0.75,
      transparent: false,
      opacity: 1.0,
    });
    const frontDoorClosedZ = colD / 2 + plyT / 2;
    const frontDoorOpenZ = colD / 2 + plyT / 2 + 0.48;
    const frontDoorPanel = new THREE.Mesh(unitBox, frontDoorMat);
    frontDoorPanel.scale.set(boxW, colH, plyT);
    frontDoorPanel.position.set(0, colH / 2, frontDoorClosedZ);
    columnBoxGroup.add(backPly, leftPly, rightPly, frontDoorPanel);

    // Horizontal Steel Clamp Yokes & Wing-Nut Tie Bolts around column box
    const yokeCount = Math.max(3, Math.min(6, Math.round(colH / 0.65)));
    for (let yk = 0; yk < yokeCount; yk++) {
      const yy = 0.25 + ((colH - 0.5) * yk) / Math.max(1, yokeCount - 1);
      const ykBack = new THREE.Mesh(unitBox, yokeMat);
      ykBack.scale.set(boxW + 0.14, 0.055, 0.045);
      ykBack.position.set(0, yy, -boxD / 2 - 0.025);
      const ykFront = ykBack.clone();
      ykFront.position.z = boxD / 2 + 0.025;
      const ykLeft = new THREE.Mesh(unitBox, yokeMat);
      ykLeft.scale.set(0.045, 0.055, boxD + 0.14);
      ykLeft.position.set(-boxW / 2 - 0.025, yy, 0);
      const ykRight = ykLeft.clone();
      ykRight.position.x = boxW / 2 + 0.025;

      // Yellow tie-rod wing nuts on left & right yoke corners
      for (const nx of [-boxW / 2 - 0.055, boxW / 2 + 0.055]) {
        const nut = new THREE.Mesh(unitBox, tieBoltMat);
        nut.scale.set(0.04, 0.075, 0.04);
        nut.position.set(nx, yy, boxD / 2 + 0.025);
        columnBoxGroup.add(nut);
      }
      columnBoxGroup.add(ykBack, ykFront, ykLeft, ykRight);
    }

    // Dual Diagonal Telescopic Plumb Push-Pull Props bracing column formwork
    const propLen = Math.hypot(0.85, colH * 0.65);
    const propTilt = Math.atan2(0.85, colH * 0.65);
    const propL = new THREE.Mesh(unitCyl, propMat);
    propL.scale.set(0.036, propLen, 0.036);
    propL.position.set(-boxW / 2 - 0.42, colH * 0.34, 0);
    propL.rotation.z = -propTilt;
    const propB = new THREE.Mesh(unitCyl, propMat);
    propB.scale.set(0.036, propLen, 0.036);
    propB.position.set(0, colH * 0.34, -boxD / 2 - 0.42);
    propB.rotation.x = propTilt;
    columnBoxGroup.add(propL, propB);

    colGroup.add(columnBoxGroup);

    // 3. Rising Wet Concrete Core inside column shuttering (active during Concrete Pouring)
    const wetConcreteMesh = new THREE.Mesh(unitBox, wetConcreteMat);
    wetConcreteMesh.scale.set(Math.max(0.18, colW - 0.015), colH, Math.max(0.18, colD - 0.015));
    wetConcreteMesh.position.set(0, colH / 2, 0);
    wetConcreteMesh.visible = false;
    colGroup.add(wetConcreteMesh);

    // 4. Deshuttered Damp Hessian Gunny-Bag Curing Collars & Shimmering Moisture Rings (active during Curing)
    const curingWrapGroup = new THREE.Group();
    const curingMoistureMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      roughness: 0.14,
      metalness: 0.18,
      transparent: true,
      opacity: 0.56,
    });
    const wrapBandH = Math.max(0.42, colH * 0.36);
    for (const wy of [colH * 0.28, colH * 0.72]) {
      const gunny = new THREE.Mesh(unitBox, burlapMat);
      gunny.scale.set(colW + 0.035, wrapBandH, colD + 0.035);
      gunny.position.set(0, wy, 0);
      const wetRing = new THREE.Mesh(unitBox, curingMoistureMat);
      wetRing.scale.set(colW + 0.048, wrapBandH * 0.45, colD + 0.048);
      wetRing.position.set(0, wy, 0);
      curingWrapGroup.add(gunny, wetRing);
    }
    curingWrapGroup.visible = false;
    colGroup.add(curingWrapGroup);

    grp.add(colGroup);
    chuteTargets.push([col.position[0], baseY + colH, col.position[2]]);
    handles.columnFormworks!.push({
      rebarGroup,
      columnBoxGroup,
      frontDoorPanel,
      frontDoorMat,
      frontDoorClosedZ,
      frontDoorOpenZ,
      wetConcreteMesh,
      baseY,
      colHeight: colH,
      curingWrapGroup,
      curingMoistureMat,
    });
  }

  // Shared Overhead Column Tremie Pour Hopper + Falling Concrete Stream + Handheld Needle Vibrator
  if (chuteTargets.length > 0) {
    const chuteGroup = new THREE.Group();
    chuteGroup.position.set(...chuteTargets[0]);

    const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.12, 0.58, 10), hopperMat);
    hopper.position.y = 1.15;
    const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.085, 0.95, 8), streamMat);
    stream.position.y = 0.42;
    const vibrator = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.022, 0.75, 6), vibMat);
    vibrator.position.set(0.18, 0.18, 0.14);
    vibrator.rotation.z = 0.25;

    chuteGroup.add(hopper, stream, vibrator);
    chuteGroup.visible = false;
    grp.add(chuteGroup);

    handles.columnPourChute = {
      group: chuteGroup,
      stream,
      vibrator,
      targets: chuteTargets,
    };
  }

  return grp;
}

export function buildScaffoldingAndGreenNet(
  project: BimProject,
  activeStage: number,
  isSoftwareGl: boolean,
  handles: SiteAnimationHandles
): THREE.Group {
  const grp = new THREE.Group();
  if (activeStage < 3 || activeStage >= 8) return grp;

  const { minX, maxX, minZ, maxZ } = getBuildingStructuralFootprint(project);

  const innerOffset = 0.68;
  const outerOffset = 1.42;
  const floorsUp =
    activeStage === 3
      ? 1
      : Math.max(1, project.spec.floorsCount);
  const totalH = 0.45 + floorsUp * project.spec.floorHeightM + 0.55;

  const poleMat = new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.42, metalness: 0.75 });
  const braceMat = new THREE.MeshStandardMaterial({ color: '#EAB308', roughness: 0.45, metalness: 0.5 });
  const plankMat = new THREE.MeshStandardMaterial({ color: '#B45309', roughness: 0.86 });
  const toeMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.62 });
  const netTex = createGreenNetTexture();
  const netMat = new THREE.MeshStandardMaterial({
    map: netTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.56,
    side: THREE.DoubleSide,
    roughness: 0.85,
    depthWrite: false,
  });

  const sides: Array<{
    isFront: boolean;
    axis: 'x' | 'z';
    coordInner: number;
    coordOuter: number;
    spanMin: number;
    spanMax: number;
    rotY: number;
  }> = [
    {
      isFront: true,
      axis: 'z',
      coordInner: maxZ + innerOffset,
      coordOuter: maxZ + outerOffset,
      spanMin: minX - outerOffset,
      spanMax: maxX + outerOffset,
      rotY: 0,
    },
    {
      isFront: false,
      axis: 'z',
      coordInner: minZ - innerOffset,
      coordOuter: minZ - outerOffset,
      spanMin: minX - outerOffset,
      spanMax: maxX + outerOffset,
      rotY: Math.PI,
    },
    {
      isFront: false,
      axis: 'x',
      coordInner: minX - innerOffset,
      coordOuter: minX - outerOffset,
      spanMin: minZ - outerOffset,
      spanMax: maxZ + outerOffset,
      rotY: -Math.PI / 2,
    },
    {
      isFront: false,
      axis: 'x',
      coordInner: maxX + innerOffset,
      coordOuter: maxX + outerOffset,
      spanMin: minZ - outerOffset,
      spanMax: maxZ + outerOffset,
      rotY: Math.PI / 2,
    },
  ];

  const poleMatrices: THREE.Matrix4[] = [];
  const barMatrices: THREE.Matrix4[] = [];
  const braceMatrices: THREE.Matrix4[] = [];
  const plankMatrices: THREE.Matrix4[] = [];
  const toeMatrices: THREE.Matrix4[] = [];

  const pushBox = (
    arr: THREE.Matrix4[],
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    rotX = 0,
    rotY = 0,
    rotZ = 0
  ) => {
    _instPos.set(x, y, z);
    _instEuler.set(rotX, rotY, rotZ);
    _instQuat.setFromEuler(_instEuler);
    _instScale.set(sx, sy, sz);
    arr.push(new THREE.Matrix4().compose(_instPos, _instQuat, _instScale));
  };

  for (const s of sides) {
    const len = Math.max(2.5, s.spanMax - s.spanMin);
    const midSpan = (s.spanMin + s.spanMax) / 2;
    const bays = Math.max(3, Math.round(len / 2.6));
    const posts = bays + 1;
    const bayLen = len / bays;

    // Inner & outer MS Cuplock vertical standards + connecting horizontal transoms
    for (let i = 0; i < posts; i++) {
      const spanCoord = s.spanMin + bayLen * i;
      const inX = s.axis === 'z' ? spanCoord : s.coordInner;
      const inZ = s.axis === 'z' ? s.coordInner : spanCoord;
      const outX = s.axis === 'z' ? spanCoord : s.coordOuter;
      const outZ = s.axis === 'z' ? s.coordOuter : spanCoord;

      pushBox(poleMatrices, inX, totalH / 2, inZ, 0.055, totalH, 0.055);
      pushBox(poleMatrices, outX, totalH / 2, outZ, 0.06, totalH, 0.06);

      // Transverse transoms bridging inner & outer standards at each floor lift
      const transomSpan = Math.abs(s.coordOuter - s.coordInner) + 0.08;
      const midPerp = (s.coordInner + s.coordOuter) / 2;
      for (let fl = 0; fl < floorsUp; fl++) {
        const deckY = 0.45 + fl * project.spec.floorHeightM + 1.45;
        if (s.axis === 'z') {
          pushBox(barMatrices, spanCoord, deckY - 0.04, midPerp, 0.045, 0.045, transomSpan);
        } else {
          pushBox(barMatrices, midPerp, deckY - 0.04, spanCoord, transomSpan, 0.045, 0.045);
        }
      }
    }

    // Horizontal double guardrails, catwalk planks, toe-boards & outer diagonal X-bracing per floor lift
    const midDeckPerp = (s.coordInner + s.coordOuter) / 2;
    const walkWidth = Math.max(0.55, Math.abs(s.coordOuter - s.coordInner) - 0.04);

    for (let fl = 0; fl < floorsUp; fl++) {
      const deckY = 0.45 + fl * project.spec.floorHeightM + 1.45;

      // Top & mid guardrails + inner ledger
      for (const railY of [deckY + 0.52, deckY + 1.02]) {
        const cx = s.axis === 'z' ? midSpan : s.coordOuter;
        const cz = s.axis === 'z' ? s.coordOuter : midSpan;
        pushBox(barMatrices, cx, railY, cz, len, 0.042, 0.042, 0, s.rotY, 0);
      }
      {
        const cx = s.axis === 'z' ? midSpan : s.coordInner;
        const cz = s.axis === 'z' ? s.coordInner : midSpan;
        pushBox(barMatrices, cx, deckY - 0.02, cz, len, 0.042, 0.042, 0, s.rotY, 0);
      }

      // Steel/Timber Catwalk Working Planks + Yellow Safety Toe-Board
      {
        const cx = s.axis === 'z' ? midSpan : midDeckPerp;
        const cz = s.axis === 'z' ? midDeckPerp : midSpan;
        pushBox(plankMatrices, cx, deckY, cz, len, 0.055, walkWidth, 0, s.rotY, 0);

        const tx = s.axis === 'z' ? midSpan : s.coordOuter;
        const tz = s.axis === 'z' ? s.coordOuter : midSpan;
        pushBox(toeMatrices, tx, deckY + 0.11, tz, len, 0.16, 0.035, 0, s.rotY, 0);
      }

      // Diagonal Cross-Bracing Bars on alternating bays for structural lateral rigidity
      const liftH = project.spec.floorHeightM;
      const diagLen = Math.hypot(bayLen, liftH * 0.72);
      const diagAngle = Math.atan2(liftH * 0.72, bayLen);
      for (let bi = 0; bi < bays; bi += 2) {
        const bCenterSpan = s.spanMin + bayLen * (bi + 0.5);
        const bx = s.axis === 'z' ? bCenterSpan : s.coordOuter;
        const bz = s.axis === 'z' ? s.coordOuter : bCenterSpan;
        const braceY = Math.max(0.95, deckY - liftH * 0.25);
        pushBox(braceMatrices, bx, braceY, bz, diagLen, 0.036, 0.036, 0, s.rotY, diagAngle);
        pushBox(braceMatrices, bx, braceY, bz, diagLen, 0.036, 0.036, 0, s.rotY, -diagAngle);
      }
    }

    // Exterior Inclined Access Ladder on Front-Right outer bay
    if (s.isFront) {
      const ladX = s.spanMax - 0.85;
      const ladZ = s.coordOuter + 0.25;
      for (const railOff of [-0.22, 0.22]) {
        pushBox(poleMatrices, ladX + railOff, totalH * 0.48, ladZ, 0.04, totalH * 0.94, 0.04, -0.14, 0, 0);
      }
      const rungCount = Math.max(4, Math.floor((totalH * 0.9) / 0.38));
      for (let r = 1; r < rungCount; r++) {
        const ry = r * 0.38;
        const rz = ladZ + 0.07 - (ry / (totalH * 0.94)) * 0.12;
        pushBox(braceMatrices, ladX, ry, rz, 0.46, 0.028, 0.028);
      }
    }

    // Fixed Emerald-Green HDPE Construction Safety Net draped on outer scaffold bay
    const netBottomY = s.isFront ? Math.min(2.3, totalH * 0.42) : 0.65;
    const netH = Math.max(1.2, totalH - netBottomY);
    const netGeo = new THREE.PlaneGeometry(len, netH, 6, 3);
    const netMesh = new THREE.Mesh(netGeo, netMat);
    netMesh.position.set(
      s.axis === 'z' ? midSpan : s.coordOuter + (s.coordOuter > 0 ? 0.05 : -0.05),
      netBottomY + netH / 2,
      s.axis === 'z' ? s.coordOuter + (s.coordOuter > 0 ? 0.05 : -0.05) : midSpan
    );
    netMesh.rotation.y = s.rotY;
    grp.add(netMesh);
    handles.greenNetMeshes.push(netMesh);
  }

  // Emit ultra-fast instanced scaffold geometry (just 5 draw calls for the entire multi-storey scaffold!)
  const unitCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 6);
  const unitBox = new THREE.BoxGeometry(1, 1, 1);

  const emitInst = (matrices: THREE.Matrix4[], geo: THREE.BufferGeometry, mat: THREE.Material, castShadow = false) => {
    if (matrices.length === 0) return;
    const inst = new THREE.InstancedMesh(geo, mat, matrices.length);
    for (let i = 0; i < matrices.length; i++) {
      inst.setMatrixAt(i, matrices[i]);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = castShadow && !isSoftwareGl;
    grp.add(inst);
  };

  emitInst(poleMatrices, unitCyl, poleMat, true);
  emitInst(barMatrices, unitBox, poleMat, false);
  emitInst(braceMatrices, unitBox, braceMat, false);
  emitInst(plankMatrices, unitBox, plankMat, false);
  emitInst(toeMatrices, unitBox, toeMat, false);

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
  const kibbleStream = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.095, 1.35, 8),
    new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.25, transparent: true, opacity: 0.88 })
  );
  kibbleStream.position.y = -1.08;
  hookLoad.add(kibble, kibbleStream);

  trolley.add(trolleyBox, cable, hookLoad);
  jibGroup.add(trolley);
  g.add(jibGroup);

  handles.craneJib = jibGroup;
  handles.craneTrolley = trolley;
  handles.craneCable = cable;
  handles.craneHookLoad = hookLoad;
  handles.cranePourStream = kibbleStream;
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
  speedMult: number,
  stageFrac = 0.5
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
  // Phase-driven slab work inside Stage 3 & Stage 4:
  // - Shuttering (stageFrac < 0.42): props, centering ply & rebar visible; concrete pour & curing hidden
  // - Concrete Pouring (0.42 <= stageFrac < 0.78): wet concrete wave sweeps 0->100%, drop-hose & vibrator active
  // - Ponding Curing (stageFrac >= 0.78): full concrete deck + mortar curing check-bunds & shimmering water ponds
  const isShuttering = stageFrac < 0.42;
  const isPouring = stageFrac >= 0.42 && stageFrac < 0.78;
  const isCuring = stageFrac >= 0.78;
  const rawPourNorm = isShuttering
    ? 0
    : isCuring
      ? 1
      : Math.max(0.03, Math.min(1, (stageFrac - 0.42) / 0.36));
  const pourOsc = isPouring && !shift.isBreak ? Math.sin(elapsed * speedMult * 0.65) * 0.045 : 0;
  const pourFrac = THREE.MathUtils.clamp(rawPourNorm + pourOsc, 0.02, 1.0);

  if (handles.cranePourStream) {
    const isPouringWave = isPouring && !shift.isBreak && Math.sin(elapsed * speedMult * 0.65) > -0.25;
    handles.cranePourStream.visible = isPouringWave;
    if (isPouringWave) {
      const pulse = 0.85 + Math.sin(elapsed * 9) * 0.15;
      handles.cranePourStream.scale.set(pulse, 1, pulse);
    }
  }
  if (handles.truckGroup && handles.truckBasePos) {
    const drive = shift.isBreak ? 0 : Math.sin(elapsed * speedMult * 0.28) * 3.8;
    handles.truckGroup.position.x = handles.truckBasePos[0] + drive;
  }

  if (handles.pourLayers && handles.pourLayers.length > 0) {
    for (let i = 0; i < handles.pourLayers.length; i++) {
      const layer = handles.pourLayers[i];
      if (isShuttering) {
        layer.mesh.visible = false;
      } else {
        layer.mesh.visible = true;
        const coverW = Math.max(0.35, layer.slabWidth * pourFrac);
        layer.mesh.scale.x = coverW;
        layer.mesh.position.x = layer.minX + coverW / 2;
      }
    }
  }

  if (handles.pourNozzles && handles.pourNozzles.length > 0) {
    for (let i = 0; i < handles.pourNozzles.length; i++) {
      const n = handles.pourNozzles[i];
      n.group.visible = isPouring;
      if (isPouring) {
        const frontX = n.minX + n.slabWidth * pourFrac;
        const sweepZ = shift.isBreak ? 0 : Math.sin(elapsed * speedMult * 1.1 + i) * n.zAmp;
        n.group.position.x = frontX;
        n.group.position.z = n.zCenter + sweepZ;
        n.stream.visible = !shift.isBreak;
        n.puddle.visible = !shift.isBreak;
        if (!shift.isBreak) {
          const sPulse = 0.82 + Math.sin(elapsed * 12) * 0.22;
          n.stream.scale.set(sPulse, 1, sPulse);
          const puddlePulse = 0.92 + Math.cos(elapsed * 8) * 0.14;
          n.puddle.scale.set(puddlePulse, 1, puddlePulse);
        }
      }
    }
  }

  if (handles.vibrators && handles.vibrators.length > 0) {
    for (let i = 0; i < handles.vibrators.length; i++) {
      const v = handles.vibrators[i];
      v.group.visible = isPouring;
      if (isPouring) {
        const trailX = v.minX + Math.max(0.35, v.slabWidth * Math.max(0.04, pourFrac - 0.08));
        const vibZ = shift.isBreak ? 0 : Math.cos(elapsed * speedMult * 0.95 + i) * v.zAmp;
        const buzz = shift.isBreak ? 0 : Math.sin(elapsed * 32) * 0.018;
        v.group.position.x = trailX + buzz;
        v.group.position.z = v.zCenter + vibZ;
      }
    }
  }

  if (handles.curingLayers && handles.curingLayers.length > 0) {
    for (let i = 0; i < handles.curingLayers.length; i++) {
      const cur = handles.curingLayers[i];
      cur.group.visible = isCuring;
      if (isCuring) {
        const cureNorm = Math.max(0, Math.min(1, (stageFrac - 0.78) / 0.22));
        cur.waterMat.opacity = 0.42 + cureNorm * 0.24 + Math.sin(elapsed * 2.4 + i) * 0.06;
        for (let m = 0; m < cur.waterMeshes.length; m++) {
          const wm = cur.waterMeshes[m];
          wm.scale.y = 0.8 + cureNorm * 0.45 + Math.sin(elapsed * 3.1 + m * 0.7) * 0.08;
        }
      }
    }
  }

  // Phase-driven Column Rebar, Shuttering Box, Rising Concrete Pour & Damp Hessian Curing (Stages 3 & 4)
  if (handles.columnFormworks && handles.columnFormworks.length > 0) {
    const shutCloseFrac = isShuttering
      ? THREE.MathUtils.clamp((stageFrac - 0.14) / 0.2, 0, 1)
      : 1;
    const colPourFrac = isShuttering
      ? 0
      : isCuring
        ? 1
        : THREE.MathUtils.clamp((stageFrac - 0.42) / 0.34, 0.06, 1);

    for (let i = 0; i < handles.columnFormworks.length; i++) {
      const cf = handles.columnFormworks[i];
      if (isShuttering) {
        cf.rebarGroup.visible = true;
        cf.columnBoxGroup.visible = true;
        cf.wetConcreteMesh.visible = false;
        cf.curingWrapGroup.visible = false;
        cf.frontDoorPanel.position.z = THREE.MathUtils.lerp(
          cf.frontDoorOpenZ,
          cf.frontDoorClosedZ,
          shutCloseFrac
        );
        cf.frontDoorPanel.rotation.y = (1 - shutCloseFrac) * 0.45;
        cf.frontDoorMat.transparent = false;
        cf.frontDoorMat.opacity = 1.0;
      } else if (isPouring) {
        cf.rebarGroup.visible = true;
        cf.columnBoxGroup.visible = true;
        cf.frontDoorPanel.position.z = cf.frontDoorClosedZ;
        cf.frontDoorPanel.rotation.y = 0;
        cf.frontDoorMat.transparent = true;
        cf.frontDoorMat.opacity = 0.36;
        cf.wetConcreteMesh.visible = true;
        const fillH = Math.max(0.08, cf.colHeight * colPourFrac);
        cf.wetConcreteMesh.scale.y = fillH;
        cf.wetConcreteMesh.position.y = fillH / 2;
        cf.curingWrapGroup.visible = false;
      } else {
        // Curing phase: shuttering stripped off, completed column wrapped in damp hessian gunny-bags
        cf.rebarGroup.visible = false;
        cf.columnBoxGroup.visible = false;
        cf.wetConcreteMesh.visible = false;
        cf.curingWrapGroup.visible = true;
        const cureNorm = Math.max(0, Math.min(1, (stageFrac - 0.78) / 0.22));
        cf.curingMoistureMat.opacity = 0.42 + cureNorm * 0.28 + Math.sin(elapsed * 2.5 + i) * 0.08;
      }
    }
  }

  if (handles.columnPourChute && handles.columnPourChute.targets.length > 0) {
    const ch = handles.columnPourChute;
    ch.group.visible = isPouring;
    if (isPouring) {
      const tIdx =
        Math.floor(((elapsed * speedMult * 0.35) % 1) * ch.targets.length) % ch.targets.length;
      const [tx, ty, tz] = ch.targets[tIdx];
      ch.group.position.set(tx, ty, tz);
      ch.stream.visible = !shift.isBreak;
      if (!shift.isBreak) {
        const sPulse = 0.8 + Math.sin(elapsed * 13) * 0.2;
        ch.stream.scale.set(sPulse, 1, sPulse);
        ch.vibrator.position.x = 0.16 + Math.sin(elapsed * 30) * 0.025;
      }
    }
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
