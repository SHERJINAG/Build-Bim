import * as THREE from 'three';
import type {
  BimProject,
} from '../bim/types';
import {
  SLAB_CURING_END_FRAC,
  SLAB_POURING_END_FRAC,
  SLAB_SHUTTERING_END_FRAC,
  getActivePouringColumnElements,
  getActivePouringSlabElements,
  getConcreteCuringVisualState,
  getFormworkStrippingState,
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
  burlapMat: THREE.MeshStandardMaterial;
  bundMat: THREE.MeshStandardMaterial;
}

export interface EdgeBoardHandle {
  mesh: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  normalX: number;
  normalZ: number;
}

export interface SlabFormworkHandle {
  plyDeckGroup: THREE.Group;
  plyBaseY: number;
  plyMat: THREE.MeshStandardMaterial;
  runnerMat: THREE.MeshStandardMaterial;
  sideBoardMat: THREE.MeshStandardMaterial;
  edgeBoards: EdgeBoardHandle[];
}

export interface SlabPropSystemHandle {
  group: THREE.Group;
  materials: THREE.MeshStandardMaterial[];
}

export interface ColumnFormworkHandle {
  rebarGroup: THREE.Group;
  columnBoxGroup: THREE.Group;
  backPly: THREE.Mesh;
  leftPly: THREE.Mesh;
  rightPly: THREE.Mesh;
  frontDoorPanel: THREE.Mesh;
  frontDoorMat: THREE.MeshStandardMaterial;
  plyPanelMat: THREE.MeshStandardMaterial;
  yokesGroup: THREE.Group;
  propsGroup: THREE.Group;
  backBaseZ: number;
  leftBaseX: number;
  rightBaseX: number;
  frontDoorClosedZ: number;
  frontDoorOpenZ: number;
  wetConcreteMesh: THREE.Mesh;
  baseY: number;
  colHeight: number;
  curingWrapGroup: THREE.Group;
  curingMoistureMat: THREE.MeshStandardMaterial;
  curingBurlapMat: THREE.MeshStandardMaterial;
}

export interface ColumnPourChuteHandle {
  group: THREE.Group;
  stream: THREE.Mesh;
  vibrator: THREE.Mesh;
  targets: Array<[number, number, number]>;
}

export interface SiteAnimationHandles {
  excavatorTurret?: THREE.Group;
  excavatorArm?: THREE.Group;
  excavatorDipper?: THREE.Group;
  excavatorBucket?: THREE.Group;
  mixerDrum?: THREE.Group;
  rollerDrum?: THREE.Group;
  rollerGroup?: THREE.Group;
  rollerBasePos?: [number, number, number];
  craneJib?: THREE.Group;
  craneTrolley?: THREE.Group;
  craneCable?: THREE.Mesh;
  craneHookLoad?: THREE.Group;
  cranePourStream?: THREE.Mesh;
  truckGroup?: THREE.Group;
  truckBasePos?: [number, number, number];
  truckWheels?: THREE.Group[];
  truckTipBed?: THREE.Group;
  beaconLights?: THREE.MeshStandardMaterial[];
  greenNetMeshes: THREE.Mesh[];
  pourLayers?: PourSlabLayerHandle[];
  slabConcreteMat?: THREE.MeshStandardMaterial;
  slabFormworks?: SlabFormworkHandle[];
  slabPropSystem?: SlabPropSystemHandle;
  slabRebarMeshes?: THREE.Object3D[];
  slabPumpMeshes?: THREE.Object3D[];
  pourNozzles?: PourNozzleHandle[];
  vibrators?: VibratorHandle[];
  curingLayers?: CuringLayerHandle[];
  columnFormworks?: ColumnFormworkHandle[];
  colConcreteMat?: THREE.MeshStandardMaterial;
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
  handles.slabFormworks = handles.slabFormworks ?? [];
  handles.slabRebarMeshes = handles.slabRebarMeshes ?? [];
  handles.slabPumpMeshes = handles.slabPumpMeshes ?? [];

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

  // Shared materials (transparent enabled cleanly only during stripping in animateConstructionProps)
  const propLowerMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.72 });
  const propInnerMat = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.35, metalness: 0.8 });
  const collarMat = new THREE.MeshStandardMaterial({ color: '#EAB308', roughness: 0.4, metalness: 0.45 });
  const uHeadMat = new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.45, metalness: 0.55 });
  const plyMat = new THREE.MeshStandardMaterial({ color: '#7C3A16', roughness: 0.82 });
  const sideBoardMat = new THREE.MeshStandardMaterial({ color: '#B45309', roughness: 0.78 });
  const runnerMat = new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.75 });
  const rebarMat = new THREE.MeshStandardMaterial({ color: '#B91C1C', roughness: 0.45, metalness: 0.65 });
  const wetConcreteMat = new THREE.MeshStandardMaterial({
    color: '#3b4654',
    roughness: 0.16,
    metalness: 0.1,
  });
  handles.slabConcreteMat = wetConcreteMat;

  const pourStreamMat = new THREE.MeshStandardMaterial({
    color: '#64748B',
    roughness: 0.18,
    metalness: 0.08,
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

  // Render dense vertical MS Acro-Props via 4 single-draw-call InstancedMeshes grouped for stripping drop animation
  if (propPoints.length > 0) {
    const propGroup = new THREE.Group();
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
    propGroup.add(lowerInst, collarInst, upperInst, uHeadInst);
    grp.add(propGroup);

    handles.slabPropSystem = {
      group: propGroup,
      materials: [propLowerMat, propInnerMat, collarMat, uHeadMat],
    };
  }

  // Primary active pouring slab(s): centering ply deck, H-beam runners, edge shuttering, Fe500 rebar mat, wet->cured concrete & pump hose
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

    // 1. Centering Plywood Deck + Runner Beams inside a single lowering group for stripping sequence
    const plyDeckGroup = new THREE.Group();
    const runnerCount = Math.max(3, Math.floor(slabD / 1.45) + 1);
    for (let r = 0; r < runnerCount; r++) {
      const rz = sl.position[2] - slabD / 2 + 0.35 + ((slabD - 0.7) * r) / Math.max(1, runnerCount - 1);
      const runner = new THREE.Mesh(new THREE.BoxGeometry(slabW + 0.18, 0.09, 0.09), runnerMat);
      runner.position.set(sl.position[0], slabBottomY - 0.085, rz);
      plyDeckGroup.add(runner);
    }

    const plyDeck = new THREE.Mesh(
      new THREE.BoxGeometry(slabW + 0.14, 0.04, slabD + 0.14),
      plyMat
    );
    plyDeck.position.set(sl.position[0], slabBottomY - 0.02, sl.position[2]);
    plyDeck.receiveShadow = !isSoftwareGl;
    plyDeckGroup.add(plyDeck);
    grp.add(plyDeckGroup);

    // 2. Perimeter Vertical Slab Edge Shuttering Boards (tilt & pull outward during stripping)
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

    handles.slabFormworks!.push({
      plyDeckGroup,
      plyBaseY: 0,
      plyMat,
      runnerMat,
      sideBoardMat,
      edgeBoards: [
        { mesh: fEdge, baseX: fEdge.position.x, baseY: edgeY, baseZ: fEdge.position.z, normalX: 0, normalZ: 1 },
        { mesh: bEdge, baseX: bEdge.position.x, baseY: edgeY, baseZ: bEdge.position.z, normalX: 0, normalZ: -1 },
        { mesh: lEdge, baseX: lEdge.position.x, baseY: edgeY, baseZ: lEdge.position.z, normalX: -1, normalZ: 0 },
        { mesh: rEdge, baseX: rEdge.position.x, baseY: edgeY, baseZ: rEdge.position.z, normalX: 1, normalZ: 0 },
      ],
    });

    // 3. Fe500 TMT Rebar Grid Mat lying on centering plywood awaiting pour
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

    // 4. Advancing Wet->Cured Concrete Slab Layer (smooth hydration color + roughness transition)
    const pourMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1, slabT, Math.max(0.4, slabD - 0.04)),
      wetConcreteMat
    );
    pourMesh.position.set(minX + slabW * 0.25, slabBottomY + slabT / 2 + 0.006, sl.position[2]);
    pourMesh.scale.set(slabW * 0.5, 1, 1);
    pourMesh.receiveShadow = !isSoftwareGl;
    pourMesh.castShadow = !isSoftwareGl;
    grp.add(pourMesh);
    handles.pourLayers!.push({
      mesh: pourMesh,
      minX,
      slabWidth: slabW,
    });

    // 5. Concrete Boom/Line Pump Delivery Pipe + Drop Hose + Vertical Falling Concrete Stream on primary slab
    if (sIdx === 0) {
      const pumpGroup = new THREE.Group();
      const pipeOriginX = stations.mixerPad[0] - 0.9;
      const pipeOriginZ = stations.mixerPad[2] - 0.4;
      const riserTopY = slabTopY + 1.95;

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
      pumpGroup.add(groundPipe);

      const riserPipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.075, riserTopY, 8),
        pipeMat
      );
      riserPipe.position.set(riserX, riserTopY / 2, riserZ);
      pumpGroup.add(riserPipe);

      const elbowLen = Math.max(0.4, Math.abs(riserZ - sl.position[2]));
      const elbowPipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.068, elbowLen, 8),
        pipeMat
      );
      elbowPipe.rotation.x = Math.PI / 2;
      elbowPipe.position.set(riserX, riserTopY, (riserZ + sl.position[2]) / 2);
      pumpGroup.add(elbowPipe);

      const boomLen = slabW + 2.05;
      const boomPipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.068, boomLen, 8),
        pipeMat
      );
      boomPipe.rotation.z = Math.PI / 2;
      boomPipe.position.set(riserX - boomLen / 2, riserTopY, sl.position[2]);
      pumpGroup.add(boomPipe);

      grp.add(pumpGroup);
      handles.slabPumpMeshes!.push(pumpGroup);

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

    // 6. Ponding Curing Mortar Check-Bunds + Evaporating Water Ponds + Drying Burlap Mats
    const curingGroup = new THREE.Group();
    const bundMat = new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.55 });
    const burlapMat = new THREE.MeshStandardMaterial({ color: '#5c3807', roughness: 0.9 });
    const waterMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      roughness: 0.1,
      metalness: 0.2,
      transparent: true,
      opacity: 0.68,
    });
    const pondTopY = slabTopY + 0.028;
    const bundH = 0.085;
    const bundW = 0.08;
    const bayCols = Math.max(2, Math.min(4, Math.round(slabW / 3.2)));
    const bayRows = Math.max(2, Math.min(4, Math.round(slabD / 3.2)));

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
    const burlapFront = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(0.4, slabW - 0.35), 0.026, 0.38),
      burlapMat
    );
    burlapFront.position.set(sl.position[0], slabTopY + 0.018, sl.position[2] + slabD / 2 - 0.24);
    const burlapRear = burlapFront.clone();
    burlapRear.position.z = sl.position[2] - slabD / 2 + 0.24;
    curingGroup.add(burlapFront, burlapRear);

    const waterMeshes: THREE.Mesh[] = [];
    const cellW = Math.max(0.3, (slabW - 0.28) / bayCols - 0.1);
    const cellD = Math.max(0.3, (slabD - 0.28) / bayRows - 0.1);
    const pondGeo = new THREE.BoxGeometry(cellW, 0.02, cellD);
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
      burlapMat,
      bundMat,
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
    handles.slabRebarMeshes!.push(rebarInst);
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
    color: '#3b4654',
    roughness: 0.16,
    metalness: 0.1,
  });
  handles.colConcreteMat = wetConcreteMat;

  const hopperMat = new THREE.MeshStandardMaterial({
    color: '#F59E0B',
    roughness: 0.4,
    metalness: 0.45,
  });
  const streamMat = new THREE.MeshStandardMaterial({
    color: '#64748B',
    roughness: 0.18,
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

    // 1. Fe500 Longitudinal Main TMT Bars + Lateral Stirrup Hoops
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

    // 2. Column Shuttering Box (Back/Left/Right ply + Front door + separate Yokes & Props groups for realistic stripping)
    const columnBoxGroup = new THREE.Group();
    const plyT = 0.036;
    const boxW = colW + plyT * 2;
    const boxD = colD + plyT * 2;

    const plyPanelMat = new THREE.MeshStandardMaterial({
      color: '#7C3A16',
      roughness: 0.8,
    });
    const backBaseZ = -colD / 2 - plyT / 2;
    const backPly = new THREE.Mesh(unitBox, plyPanelMat);
    backPly.scale.set(boxW, colH, plyT);
    backPly.position.set(0, colH / 2, backBaseZ);
    backPly.castShadow = !isSoftwareGl;

    const leftBaseX = -colW / 2 - plyT / 2;
    const leftPly = new THREE.Mesh(unitBox, plyPanelMat);
    leftPly.scale.set(plyT, colH, colD);
    leftPly.position.set(leftBaseX, colH / 2, 0);
    leftPly.castShadow = !isSoftwareGl;

    const rightBaseX = colW / 2 + plyT / 2;
    const rightPly = new THREE.Mesh(unitBox, plyPanelMat);
    rightPly.scale.set(plyT, colH, colD);
    rightPly.position.set(rightBaseX, colH / 2, 0);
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

    // Clamp yokes group (drops down first when unclamped during stripping)
    const yokesGroup = new THREE.Group();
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

      for (const nx of [-boxW / 2 - 0.055, boxW / 2 + 0.055]) {
        const nut = new THREE.Mesh(unitBox, tieBoltMat);
        nut.scale.set(0.04, 0.075, 0.04);
        nut.position.set(nx, yy, boxD / 2 + 0.025);
        yokesGroup.add(nut);
      }
      yokesGroup.add(ykBack, ykFront, ykLeft, ykRight);
    }
    columnBoxGroup.add(yokesGroup);

    // Dual diagonal telescopic push-pull props group
    const propsGroup = new THREE.Group();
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
    propsGroup.add(propL, propB);
    columnBoxGroup.add(propsGroup);

    colGroup.add(columnBoxGroup);

    // 3. Rising Wet -> Cured Concrete Column Core (remains visible through curing & stripping!)
    const wetConcreteMesh = new THREE.Mesh(unitBox, wetConcreteMat);
    wetConcreteMesh.scale.set(Math.max(0.18, colW - 0.008), colH, Math.max(0.18, colD - 0.008));
    wetConcreteMesh.position.set(0, colH / 2, 0);
    wetConcreteMesh.castShadow = !isSoftwareGl;
    wetConcreteMesh.receiveShadow = !isSoftwareGl;
    wetConcreteMesh.visible = false;
    colGroup.add(wetConcreteMesh);

    // 4. Damp Hessian Gunny-Bag Curing Collars (leaves concrete bands exposed to show curing color progression!)
    const curingWrapGroup = new THREE.Group();
    const curingBurlapMat = new THREE.MeshStandardMaterial({
      color: '#5c3807',
      roughness: 0.94,
      transparent: true,
      opacity: 1,
    });
    const curingMoistureMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      roughness: 0.12,
      metalness: 0.18,
      transparent: true,
      opacity: 0.65,
    });
    const wrapBandH = Math.max(0.32, colH * 0.24);
    for (const wy of [colH * 0.3, colH * 0.68]) {
      const gunny = new THREE.Mesh(unitBox, curingBurlapMat);
      gunny.scale.set(colW + 0.032, wrapBandH, colD + 0.032);
      gunny.position.set(0, wy, 0);
      const wetRing = new THREE.Mesh(unitBox, curingMoistureMat);
      wetRing.scale.set(colW + 0.046, wrapBandH * 0.42, colD + 0.046);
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
      backPly,
      leftPly,
      rightPly,
      frontDoorPanel,
      frontDoorMat,
      plyPanelMat,
      yokesGroup,
      propsGroup,
      backBaseZ,
      leftBaseX,
      rightBaseX,
      frontDoorClosedZ,
      frontDoorOpenZ,
      wetConcreteMesh,
      baseY,
      colHeight: colH,
      curingWrapGroup,
      curingMoistureMat,
      curingBurlapMat,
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

let cachedMixerDrumTex: THREE.CanvasTexture | null = null;
let cachedVehicleShadowTex: THREE.CanvasTexture | null = null;

function createMixerDrumTexture(): THREE.CanvasTexture {
  if (cachedMixerDrumTex) return cachedMixerDrumTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 256);

  // Diagonal blue & orange spiral transit-mixer stripes
  for (let i = -2; i < 6; i++) {
    const y0 = i * 64;
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.lineTo(256, y0 + 128);
    ctx.lineTo(256, y0 + 156);
    ctx.lineTo(0, y0 + 28);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.moveTo(0, y0 + 32);
    ctx.lineTo(256, y0 + 160);
    ctx.lineTo(256, y0 + 172);
    ctx.lineTo(0, y0 + 44);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  cachedMixerDrumTex = tex;
  return tex;
}

function getVehicleContactShadowTex(): THREE.CanvasTexture {
  if (cachedVehicleShadowTex) return cachedVehicleShadowTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 14, 64, 64, 62);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.48)');
  grad.addColorStop(0.65, 'rgba(15, 23, 42, 0.22)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  cachedVehicleShadowTex = tex;
  return tex;
}

function buildContactShadow(width: number, length: number): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: getVehicleContactShadowTex(),
    transparent: true,
    depthWrite: false,
    opacity: 0.85,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, length), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.018;
  return mesh;
}

function buildWheelMesh(radius: number, width: number, dual = false): THREE.Group {
  const wGrp = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.92, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.3, metalness: 0.72 });
  const hubMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.65 });

  const offsets = dual ? [-width * 0.56, width * 0.56] : [0];
  for (const ox of offsets) {
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 18), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.position.x = ox;
    const sidewall = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.72, radius * 0.72, width + 0.018, 16),
      hubMat
    );
    sidewall.rotation.z = Math.PI / 2;
    sidewall.position.x = ox;
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.48, radius * 0.48, width + 0.028, 12),
      rimMat
    );
    rim.rotation.z = Math.PI / 2;
    rim.position.x = ox;
    const axleCap = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.16, radius * 0.16, width + 0.048, 8),
      hubMat
    );
    axleCap.rotation.z = Math.PI / 2;
    axleCap.position.x = ox;
    // Lug nuts ring to make rolling rotation visible
    const lugMarker = new THREE.Mesh(new THREE.BoxGeometry(width + 0.05, radius * 0.14, radius * 0.14), hubMat);
    lugMarker.position.set(ox, radius * 0.28, 0);
    wGrp.add(tire, sidewall, rim, axleCap, lugMarker);
  }
  return wGrp;
}

function buildSafetyBeacon(handles: SiteAnimationHandles): THREE.Group {
  const grp = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.13, 0.08, 10),
    new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.5, metalness: 0.6 })
  );
  const beaconMat = new THREE.MeshStandardMaterial({
    color: '#F59E0B',
    emissive: new THREE.Color('#F59E0B'),
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, 0.16, 10), beaconMat);
  dome.position.y = 0.11;
  grp.add(base, dome);
  handles.beaconLights = handles.beaconLights ?? [];
  handles.beaconLights.push(beaconMat);
  return grp;
}

function buildHeadlightsAndTail(g: THREE.Group, halfW: number, frontZ: number, rearZ: number, y: number) {
  const headMat = new THREE.MeshStandardMaterial({
    color: '#FEF3C7',
    emissive: new THREE.Color('#FDE68A'),
    emissiveIntensity: 0.65,
    roughness: 0.15,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: '#DC2626',
    emissive: new THREE.Color('#EF4444'),
    emissiveIntensity: 0.55,
    roughness: 0.25,
  });
  for (const sx of [-halfW + 0.22, halfW - 0.22]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.06), headMat);
    hl.position.set(sx, y, frontZ);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.06), tailMat);
    tl.position.set(sx, y - 0.04, rearZ);
    g.add(hl, tl);
  }
}

export function buildExcavatorRig(isSoftwareGl: boolean, handles: SiteAnimationHandles): THREE.Group {
  const g = new THREE.Group();
  const yellowMat = new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.34, metalness: 0.28 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.62, metalness: 0.48 });
  const trackMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.92, metalness: 0.15 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.14, metalness: 0.92 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#0F172A',
    roughness: 0.08,
    metalness: 0.12,
    transmission: 0.35,
    transparent: true,
    opacity: 0.78,
  });
  const hazardMat = new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.45 });

  g.add(buildContactShadow(3.1, 4.4));

  // Heavy tracked steel undercarriage with drive sprockets & idlers
  const underFrame = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.32, 2.35), darkMat);
  underFrame.position.y = 0.44;
  underFrame.castShadow = !isSoftwareGl;
  g.add(underFrame);

  for (const tx of [-0.96, 0.96]) {
    const track = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 3.15), trackMat);
    track.position.set(tx, 0.28, 0);
    track.castShadow = !isSoftwareGl;
    g.add(track);
    for (const tz of [-1.42, 1.42]) {
      const sprocket = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.48, 12), darkMat);
      sprocket.rotation.z = Math.PI / 2;
      sprocket.position.set(tx, 0.28, tz);
      g.add(sprocket);
    }
  }
  // Front dozer/stabilizer blade
  const blade = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.34, 0.22), yellowMat);
  blade.position.set(0, 0.24, 1.72);
  g.add(blade);

  // Rotating upper turret house + engine bay + counterweight + exhaust + glass cab
  const turret = new THREE.Group();
  turret.position.y = 0.62;
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.76, 0.18, 16), darkMat);
  ring.position.y = 0.08;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.72, 2.45), yellowMat);
  deck.position.set(0, 0.52, -0.22);
  deck.castShadow = !isSoftwareGl;
  const counterweight = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.66, 0.62), darkMat);
  counterweight.position.set(0, 0.48, -1.52);
  const cStripe = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.12, 0.64), hazardMat);
  cStripe.position.set(0, 0.34, -1.52);
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.72, 8), darkMat);
  exhaust.position.set(-0.56, 1.18, -0.95);

  // Sculpted glass operator cab with roof & interior seat
  const cabBase = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.24, 1.25), darkMat);
  cabBase.position.set(0.45, 0.96, 0.32);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.52, 0.36), darkMat);
  seat.position.set(0.45, 1.22, 0.22);
  const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.98, 1.2), glassMat);
  cabGlass.position.set(0.45, 1.48, 0.32);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.1, 1.32), yellowMat);
  roof.position.set(0.45, 2.02, 0.32);
  // Window mullions
  for (const px of [0.04, 0.86]) {
    for (const pz of [-0.26, 0.9]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.02, 0.06), darkMat);
      pillar.position.set(px, 1.48, pz);
      turret.add(pillar);
    }
  }
  const beacon = buildSafetyBeacon(handles);
  beacon.position.set(0.45, 2.08, 0.1);
  turret.add(ring, deck, counterweight, cStripe, exhaust, cabBase, seat, cabGlass, roof, beacon);

  // Articulated Boom + Twin Chrome Hydraulic Pistons + Dipper + Toothed Steel Bucket
  const boomPivot = new THREE.Group();
  boomPivot.position.set(-0.18, 0.62, 0.92);
  const boom = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 2.35), yellowMat);
  boom.position.set(0, 0.68, 0.88);
  boom.rotation.x = -0.58;
  boom.castShadow = !isSoftwareGl;
  // Twin hydraulic cylinders lifting boom
  for (const hx of [-0.22, 0.22]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.95, 8), darkMat);
    barrel.position.set(hx, 0.22, 0.45);
    barrel.rotation.x = -0.82;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.85, 8), chromeMat);
    rod.position.set(hx, 0.56, 0.82);
    rod.rotation.x = -0.82;
    boomPivot.add(barrel, rod);
  }
  boomPivot.add(boom);

  const dipperPivot = new THREE.Group();
  dipperPivot.position.set(0, 1.32, 1.85);
  const dipper = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.85, 0.24), yellowMat);
  dipper.position.set(0, -0.78, 0.28);
  dipper.castShadow = !isSoftwareGl;
  const stickBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.9, 8), darkMat);
  stickBarrel.position.set(0, 0.18, -0.22);
  stickBarrel.rotation.x = 0.72;
  const stickRod = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.75, 8), chromeMat);
  stickRod.position.set(0, -0.25, 0.15);
  stickRod.rotation.x = 0.72;

  const bucketPivot = new THREE.Group();
  bucketPivot.position.set(0, -1.62, 0.36);
  const bucketShell = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.56, 0.72), darkMat);
  bucketShell.position.set(0, -0.14, 0.26);
  bucketPivot.add(bucketShell);
  for (let t = -2; t <= 2; t++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.24), chromeMat);
    tooth.position.set(t * 0.19, -0.34, 0.68);
    bucketPivot.add(tooth);
  }
  dipperPivot.add(dipper, stickBarrel, stickRod, bucketPivot);
  boomPivot.add(dipperPivot);
  turret.add(boomPivot);
  g.add(turret);

  handles.excavatorTurret = turret;
  handles.excavatorArm = boomPivot;
  handles.excavatorDipper = dipperPivot;
  handles.excavatorBucket = bucketPivot;
  return g;
}

export function buildRoadRollerRig(isSoftwareGl: boolean, handles: SiteAnimationHandles): THREE.Group {
  const g = new THREE.Group();
  const yellowMat = new THREE.MeshStandardMaterial({ color: '#EAB308', roughness: 0.36, metalness: 0.28 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.58, metalness: 0.52 });
  const drumMat = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.32, metalness: 0.85 });

  g.add(buildContactShadow(2.7, 4.6));

  // Heavy front steel vibratory compactor drum + side scraper yoke
  const drumSpin = new THREE.Group();
  drumSpin.position.set(0, 0.64, 1.38);
  const drumCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.64, 1.98, 22), drumMat);
  drumCyl.rotation.z = Math.PI / 2;
  drumCyl.castShadow = !isSoftwareGl;
  const band = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 1.3), yellowMat);
  drumSpin.add(drumCyl, band);
  g.add(drumSpin);

  const yokeL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 1.45), yellowMat);
  yokeL.position.set(-1.08, 0.66, 0.92);
  const yokeR = yokeL.clone();
  yokeR.position.x = 1.08;
  const frontBar = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.26, 0.2), darkMat);
  frontBar.position.set(0, 0.72, 2.08);
  g.add(yokeL, yokeR, frontBar);

  // Rear engine chassis + sloped hood + exhaust + ROPS canopy
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.45, 2.35), darkMat);
  chassis.position.set(0, 0.78, -0.78);
  chassis.castShadow = !isSoftwareGl;
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.85, 1.85), yellowMat);
  hood.position.set(0, 1.32, -1.05);
  hood.castShadow = !isSoftwareGl;
  const cabFloor = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.12, 0.95), darkMat);
  cabFloor.position.set(0, 1.08, 0.15);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.48, 0.42), darkMat);
  seat.position.set(0, 1.38, 0.1);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 1.25), darkMat);
  roof.position.set(0, 2.36, 0.05);
  for (const px of [-0.68, 0.68]) {
    for (const pz of [-0.45, 0.55]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.25, 0.07), darkMat);
      post.position.set(px, 1.72, pz);
      g.add(post);
    }
  }
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.62, 8), darkMat);
  exhaust.position.set(0.55, 1.98, -1.32);
  const beacon = buildSafetyBeacon(handles);
  beacon.position.set(0, 2.42, 0.05);
  buildHeadlightsAndTail(g, 0.82, 2.18, -1.98, 1.22);
  g.add(chassis, hood, cabFloor, seat, roof, exhaust, beacon);

  // Heavy treaded rear drive tires
  for (const wx of [-0.92, 0.92]) {
    const wh = buildWheelMesh(0.58, 0.42);
    wh.position.set(wx, 0.58, -1.15);
    g.add(wh);
  }

  handles.rollerDrum = drumSpin;
  handles.rollerGroup = g;
  return g;
}

export function buildConcreteMixerRig(isSoftwareGl: boolean, handles: SiteAnimationHandles): THREE.Group {
  const g = new THREE.Group();
  const cabMat = new THREE.MeshStandardMaterial({ color: '#EA580C', roughness: 0.32, metalness: 0.3 });
  const drumMat = new THREE.MeshStandardMaterial({
    map: createMixerDrumTexture(),
    roughness: 0.34,
    metalness: 0.22,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.68, metalness: 0.42 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.42, metalness: 0.72 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#0F172A',
    roughness: 0.08,
    metalness: 0.14,
    transparent: true,
    opacity: 0.82,
  });

  g.add(buildContactShadow(3.0, 7.6));

  // Heavy C-channel chassis frame, front bumper, fuel tank, rear mudguards
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.38, 6.8), darkMat);
  frame.position.set(0, 0.68, -0.1);
  frame.castShadow = !isSoftwareGl;
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.36, 0.32), steelMat);
  bumper.position.set(0, 0.64, 3.28);
  const fuelTank = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 1.15), steelMat);
  fuelTank.position.set(-1.12, 0.62, 0.45);
  const waterTank = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.9, 12), cabMat);
  waterTank.rotation.z = Math.PI / 2;
  waterTank.position.set(0, 2.38, 1.1);

  // Sculpted cab-over truck cabin + windshield + side windows + grille + mirrors
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.12, 1.82, 1.72), cabMat);
  cab.position.set(0, 1.72, 2.32);
  cab.castShadow = !isSoftwareGl;
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.52, 0.08), darkMat);
  grille.position.set(0, 1.18, 3.19);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.72, 0.08), glassMat);
  windshield.position.set(0, 2.02, 3.18);
  const sideWinL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 1.05), glassMat);
  sideWinL.position.set(-1.05, 2.02, 2.48);
  const sideWinR = sideWinL.clone();
  sideWinR.position.x = 1.05;
  for (const mx of [-1.22, 1.22]) {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.16), darkMat);
    mirror.position.set(mx, 2.02, 2.86);
    g.add(mirror);
  }
  const beacon = buildSafetyBeacon(handles);
  beacon.position.set(0, 2.66, 2.45);
  buildHeadlightsAndTail(g, 1.02, 3.22, -3.48, 0.98);
  g.add(frame, bumper, fuelTank, waterTank, cab, grille, windshield, sideWinL, sideWinR, beacon);

  // Steerable front axle + dual tandem rear bogie axles
  for (const [wz, isDual] of [[2.32, false], [-1.05, true], [-2.28, true]] as Array<[number, boolean]>) {
    for (const wx of [-1.04, 1.04]) {
      const wh = buildWheelMesh(0.49, 0.28, isDual);
      wh.position.set(wx, 0.49, wz);
      g.add(wh);
    }
  }

  // Tilted Rotating Spiral RMC Mixing Drum + A-frame support rollers + Rear Hopper & Chute
  const drumWrapper = new THREE.Group();
  drumWrapper.position.set(0, 1.98, -0.82);
  drumWrapper.rotation.x = 0.23;

  const drumSpinGroup = new THREE.Group();
  const frontCone = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 0.56, 1.15, 20), drumMat);
  frontCone.rotation.x = Math.PI / 2;
  frontCone.position.z = 1.38;
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 0.98, 1.95, 20), drumMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.castShadow = !isSoftwareGl;
  const rearCone = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 1.02, 1.15, 20), drumMat);
  rearCone.rotation.x = Math.PI / 2;
  rearCone.position.z = -1.38;
  drumSpinGroup.add(frontCone, barrel, rearCone);
  drumWrapper.add(drumSpinGroup);
  g.add(drumWrapper);

  // Rear charging hopper, A-frame cradle, and discharge chute
  const rearFrame = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.15, 0.22), darkMat);
  rearFrame.position.set(0, 1.35, -2.92);
  const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.22, 0.65, 10), cabMat);
  hopper.position.set(0, 2.75, -2.85);
  const chute = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.16, 1.55), steelMat);
  chute.position.set(0, 1.48, -3.52);
  chute.rotation.x = -0.38;
  g.add(rearFrame, hopper, chute);

  handles.mixerDrum = drumSpinGroup;
  return g;
}

export function buildTowerCraneRig(
  mastHeightM: number,
  isSoftwareGl: boolean,
  handles: SiteAnimationHandles
): THREE.Group {
  const g = new THREE.Group();
  const yellowMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.38, metalness: 0.38 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.48, metalness: 0.68 });
  const padMat = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.85 });
  const cabGlassMat = new THREE.MeshStandardMaterial({ color: '#0EA5E9', roughness: 0.12, metalness: 0.35 });

  const h = Math.max(10.5, mastHeightM + 4.8);
  const footing = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.48, 2.8), padMat);
  footing.position.y = 0.24;
  footing.receiveShadow = !isSoftwareGl;
  g.add(footing);

  // Authentic cross-braced steel lattice mast (4 corner chords + horizontal rings + X-bracing)
  const mw = 0.46;
  const chordGeo = new THREE.BoxGeometry(0.11, h, 0.11);
  for (const [cx, cz] of [[-mw, -mw], [mw, -mw], [-mw, mw], [mw, mw]]) {
    const chord = new THREE.Mesh(chordGeo, yellowMat);
    chord.position.set(cx, h / 2 + 0.48, cz);
    chord.castShadow = !isSoftwareGl;
    g.add(chord);
  }
  const bays = Math.max(5, Math.floor(h / 1.8));
  const bayH = h / bays;
  const horizGeo = new THREE.BoxGeometry(mw * 2, 0.06, 0.06);
  const diagLen = Math.hypot(mw * 2, bayH);
  const diagAng = Math.atan2(bayH, mw * 2);
  const diagGeo = new THREE.BoxGeometry(diagLen, 0.045, 0.045);
  for (let b = 0; b <= bays; b++) {
    const ry = 0.48 + b * bayH;
    for (const side of [0, 1, 2, 3]) {
      const hBar = new THREE.Mesh(horizGeo, yellowMat);
      hBar.position.set(
        side === 2 ? -mw : side === 3 ? mw : 0,
        ry,
        side === 0 ? mw : side === 1 ? -mw : 0
      );
      if (side >= 2) hBar.rotation.y = Math.PI / 2;
      g.add(hBar);
      if (b < bays) {
        const dBar = new THREE.Mesh(diagGeo, yellowMat);
        dBar.position.set(
          side === 2 ? -mw : side === 3 ? mw : 0,
          ry + bayH / 2,
          side === 0 ? mw : side === 1 ? -mw : 0
        );
        if (side >= 2) {
          dBar.rotation.y = Math.PI / 2;
          dBar.rotation.z = b % 2 === 0 ? diagAng : -diagAng;
        } else {
          dBar.rotation.z = b % 2 === 0 ? diagAng : -diagAng;
        }
        g.add(dBar);
      }
    }
  }

  // Rotating Jib Truss + Counter-jib Ballast + Operator Cabin + Apex Tie-Rods + Trolley + Bucket
  const jibGroup = new THREE.Group();
  jibGroup.position.set(0, h + 0.56, 0);

  const jibBeam = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.62, 14.5), yellowMat);
  jibBeam.position.z = 3.85;
  jibBeam.castShadow = !isSoftwareGl;
  const apex = new THREE.Mesh(new THREE.ConeGeometry(0.62, 2.8, 4), yellowMat);
  apex.position.y = 1.65;
  const stayMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.4, metalness: 0.8 });
  const foreStay = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 9.2, 6), stayMat);
  foreStay.position.set(0, 1.55, 4.4);
  foreStay.rotation.x = Math.PI / 2 - 0.28;
  const backStay = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 4.4, 6), stayMat);
  backStay.position.set(0, 1.65, -1.75);
  backStay.rotation.x = -(Math.PI / 2 - 0.62);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.38, 1.28), yellowMat);
  cab.position.set(0.86, -0.32, 0.55);
  const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.82, 0.85), cabGlassMat);
  cabGlass.position.set(0.86, -0.22, 0.78);

  // Stacked concrete counterweight ballast blocks
  for (let bi = 0; bi < 3; bi++) {
    const blk = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.96, 0.48), padMat);
    blk.position.set(0, 0.02, -2.1 - bi * 0.56);
    jibGroup.add(blk);
  }
  const beacon = buildSafetyBeacon(handles);
  beacon.position.set(0, 3.05, 0);
  jibGroup.add(jibBeam, apex, foreStay, backStay, cab, cabGlass, beacon);

  const trolley = new THREE.Group();
  trolley.position.set(0, -0.36, 5.8);
  const trolleyBox = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.3, 0.72), steelMat);
  const cableLen = Math.max(2.6, h * 0.44);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, cableLen, 6), steelMat);
  cable.position.y = -cableLen / 2;

  const hookLoad = new THREE.Group();
  hookLoad.position.y = -cableLen;
  const kibble = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.32, 0.92, 12), yellowMat);
  const kibbleRim = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.1, 12), steelMat);
  kibbleRim.position.y = 0.45;
  const kibbleStream = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.1, 1.4, 8),
    new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.2, transparent: true, opacity: 0.9 })
  );
  kibbleStream.position.y = -1.12;
  hookLoad.add(kibble, kibbleRim, kibbleStream);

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
  const cabMat = new THREE.MeshStandardMaterial({ color: '#1D4ED8', roughness: 0.32, metalness: 0.28 });
  const bedMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.65, metalness: 0.45 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.4, metalness: 0.72 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#0F172A',
    roughness: 0.08,
    metalness: 0.12,
    transparent: true,
    opacity: 0.82,
  });
  const brickMat = new THREE.MeshStandardMaterial({ color: '#B45339', roughness: 0.88 });
  const cementBagMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.86 });
  const rebarMat = new THREE.MeshStandardMaterial({ color: '#991B1B', roughness: 0.42, metalness: 0.7 });

  g.add(buildContactShadow(2.9, 6.8));

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.34, 6.1), bedMat);
  chassis.position.set(0, 0.66, 0);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.04, 1.66, 1.62), cabMat);
  cab.position.set(0, 1.54, 2.08);
  cab.castShadow = !isSoftwareGl;
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.3, 0.24), steelMat);
  bumper.position.set(0, 0.62, 2.98);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.68, 0.08), glassMat);
  glass.position.set(0, 1.82, 2.89);
  for (const mx of [-1.18, 1.18]) {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.14), bedMat);
    mirror.position.set(mx, 1.84, 2.55);
    g.add(mirror);
  }
  const beacon = buildSafetyBeacon(handles);
  beacon.position.set(0, 2.42, 2.2);
  buildHeadlightsAndTail(g, 0.96, 2.96, -3.02, 0.96);
  g.add(chassis, cab, bumper, glass, beacon);

  // Articulated hydraulic tipper cargo bed (pivots gently near rear axle when unloading)
  const tipBed = new THREE.Group();
  tipBed.position.set(0, 0.88, -2.55);
  const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.18, 3.85), bedMat);
  bedFloor.position.set(0, 0.08, 1.65);
  bedFloor.castShadow = !isSoftwareGl;
  const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.82, 3.85), steelMat);
  wallL.position.set(-1.02, 0.52, 1.65);
  const wallR = wallL.clone();
  wallR.position.x = 1.02;
  const headBoard = new THREE.Mesh(new THREE.BoxGeometry(2.12, 1.02, 0.1), steelMat);
  headBoard.position.set(0, 0.62, 3.52);
  const tailGate = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.82, 0.1), steelMat);
  tailGate.position.set(0, 0.52, -0.22);
  // Cargo: stacked fly-ash brick pallets, cement bags & TMT rebar bundle
  const bricks = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.72, 1.38), brickMat);
  bricks.position.set(0, 0.52, 0.65);
  const cement = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.58, 1.35), cementBagMat);
  cement.position.set(0, 0.46, 2.35);
  const rebarBundle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.2, 8), rebarMat);
  rebarBundle.rotation.x = Math.PI / 2;
  rebarBundle.position.set(0.55, 0.96, 1.55);
  tipBed.add(bedFloor, wallL, wallR, headBoard, tailGate, bricks, cement, rebarBundle);
  g.add(tipBed);

  const wheels: THREE.Group[] = [];
  for (const [wz, isDual] of [[2.05, false], [-0.95, true], [-2.05, true]] as Array<[number, boolean]>) {
    for (const wx of [-1.02, 1.02]) {
      const wh = buildWheelMesh(0.44, 0.26, isDual);
      wh.position.set(wx, 0.44, wz);
      g.add(wh);
      wheels.push(wh);
    }
  }
  handles.truckGroup = g;
  handles.truckWheels = wheels;
  handles.truckTipBed = tipBed;
  return g;
}

export function buildEngineerSuvRig(handles?: SiteAnimationHandles): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.24, metalness: 0.32 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.62, metalness: 0.35 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#0F172A',
    roughness: 0.08,
    metalness: 0.15,
    transparent: true,
    opacity: 0.84,
  });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#16A34A', roughness: 0.38 });

  g.add(buildContactShadow(2.4, 5.0));

  const cladding = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.26, 4.24), trimMat);
  cladding.position.y = 0.46;
  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.56, 4.18), bodyMat);
  lower.position.y = 0.8;
  const hoodSlope = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.16, 1.15), bodyMat);
  hoodSlope.position.set(0, 1.08, 1.48);
  hoodSlope.rotation.x = 0.08;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.66, 2.38), glassMat);
  cabin.position.set(0, 1.38, -0.25);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.09, 2.28), bodyMat);
  roof.position.set(0, 1.72, -0.28);
  // Roof rails & rear spare wheel carrier
  for (const rx of [-0.66, 0.66]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.85), trimMat);
    rail.position.set(rx, 1.8, -0.35);
    g.add(rail);
  }
  const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14), trimMat);
  spare.rotation.x = Math.PI / 2;
  spare.position.set(0, 0.96, -2.18);
  const safetyStripe = new THREE.Mesh(new THREE.BoxGeometry(1.87, 0.12, 3.85), stripeMat);
  safetyStripe.position.y = 0.72;
  buildHeadlightsAndTail(g, 0.88, 2.1, -2.12, 0.82);

  if (handles) {
    const bar = buildSafetyBeacon(handles);
    bar.scale.set(1.8, 0.75, 0.9);
    bar.position.set(0, 1.78, 0.2);
    g.add(bar);
  } else {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.12, 0.22),
      new THREE.MeshStandardMaterial({ color: '#F59E0B', emissive: new THREE.Color('#F59E0B'), emissiveIntensity: 0.6 })
    );
    bar.position.set(0, 1.82, 0.2);
    g.add(bar);
  }
  g.add(cladding, lower, hoodSlope, cabin, roof, spare, safetyStripe);

  for (const wz of [1.34, -1.34]) {
    for (const wx of [-0.92, 0.92]) {
      const wh = buildWheelMesh(0.36, 0.24);
      wh.position.set(wx, 0.36, wz);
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

  // Excavator digging cycle with turret slew, boom/dipper articulation, and bucket curl
  if (handles.excavatorTurret && !shift.isBreak) {
    handles.excavatorTurret.rotation.y = Math.sin(elapsed * workRate * 0.42) * 0.38;
  }
  if (handles.excavatorArm) {
    handles.excavatorArm.rotation.x = Math.sin(elapsed * workRate * 0.9) * 0.22;
  }
  if (handles.excavatorDipper) {
    handles.excavatorDipper.rotation.x = Math.cos(elapsed * workRate * 0.9) * 0.36;
  }
  if (handles.excavatorBucket) {
    handles.excavatorBucket.rotation.x = Math.sin(elapsed * workRate * 0.9 + 1.1) * 0.48;
  }

  // Road roller compactor drum rolling + gentle back-and-forth pass
  if (handles.rollerDrum && !shift.isBreak) {
    handles.rollerDrum.rotation.x += dt * 1.9 * speedMult;
  }
  if (handles.rollerGroup && handles.rollerBasePos && !shift.isBreak) {
    const pass = Math.sin(elapsed * speedMult * 0.35) * 2.1;
    handles.rollerGroup.position.z = handles.rollerBasePos[2] + pass;
  }

  // Transit RMC mixer spiral drum continuous rotation
  if (handles.mixerDrum && !shift.isBreak) {
    handles.mixerDrum.rotation.z += dt * 1.85 * speedMult;
  }

  // Flashing amber rooftop warning beacons across vehicles & crane apex
  if (handles.beaconLights && handles.beaconLights.length > 0) {
    const pulse = 0.35 + (Math.sin(elapsed * 7.5) * 0.5 + 0.5) * 1.35;
    for (let i = 0; i < handles.beaconLights.length; i++) {
      handles.beaconLights[i].emissiveIntensity = pulse;
    }
  }

  // Tower crane slewing, trolley travel & hoist swing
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

  // 4D Sub-phase timing matching src/bim/siteSimulation.ts:
  //   shuttering: [0, SLAB_SHUTTERING_END_FRAC)
  //   pouring:    [SLAB_SHUTTERING_END_FRAC, SLAB_POURING_END_FRAC)
  //   curing:     [SLAB_POURING_END_FRAC, SLAB_CURING_END_FRAC)
  //   stripping:  [SLAB_CURING_END_FRAC, 1.0]
  const isShuttering = stageFrac < SLAB_SHUTTERING_END_FRAC;
  const isPouring = stageFrac >= SLAB_SHUTTERING_END_FRAC && stageFrac < SLAB_POURING_END_FRAC;
  const isCuring = stageFrac >= SLAB_POURING_END_FRAC && stageFrac < SLAB_CURING_END_FRAC;
  const isStripping = stageFrac >= SLAB_CURING_END_FRAC;

  const rawPourNorm = isShuttering
    ? 0
    : isPouring
      ? THREE.MathUtils.clamp(
          (stageFrac - SLAB_SHUTTERING_END_FRAC) /
            (SLAB_POURING_END_FRAC - SLAB_SHUTTERING_END_FRAC),
          0.03,
          1
        )
      : 1;
  const pourOsc = isPouring && !shift.isBreak ? Math.sin(elapsed * speedMult * 0.65) * 0.045 : 0;
  const pourFrac = THREE.MathUtils.clamp(rawPourNorm + pourOsc, 0.02, 1.0);

  const cureNorm = isCuring
    ? THREE.MathUtils.clamp(
        (stageFrac - SLAB_POURING_END_FRAC) /
          (SLAB_CURING_END_FRAC - SLAB_POURING_END_FRAC),
        0,
        1
      )
    : isStripping
      ? 1
      : 0;
  const stripNorm = isStripping
    ? THREE.MathUtils.clamp(
        (stageFrac - SLAB_CURING_END_FRAC) / (1 - SLAB_CURING_END_FRAC),
        0,
        1
      )
    : 0;

  const cureVisual = getConcreteCuringVisualState(cureNorm);
  const stripState = getFormworkStrippingState(stripNorm);

  // Update shared slab & column concrete hydration color + gloss-to-matte roughness
  if (handles.slabConcreteMat) {
    handles.slabConcreteMat.color.set(cureVisual.colorHex);
    handles.slabConcreteMat.roughness = cureVisual.roughness;
    handles.slabConcreteMat.metalness = cureVisual.metalness;
  }
  if (handles.colConcreteMat) {
    handles.colConcreteMat.color.set(cureVisual.colorHex);
    handles.colConcreteMat.roughness = cureVisual.roughness;
    handles.colConcreteMat.metalness = cureVisual.metalness;
  }

  // Crane bucket pour stream only active during pouring
  if (handles.cranePourStream) {
    const isPouringWave = isPouring && !shift.isBreak && Math.sin(elapsed * speedMult * 0.65) > -0.25;
    handles.cranePourStream.visible = isPouringWave;
    if (isPouringWave) {
      const pulse = 0.85 + Math.sin(elapsed * 9) * 0.15;
      handles.cranePourStream.scale.set(pulse, 1, pulse);
    }
  }

  // Material/Tipper truck road drive + wheel spin + slight unloading bed tilt
  if (handles.truckGroup && handles.truckBasePos) {
    const phase = elapsed * speedMult * 0.28;
    const drive = shift.isBreak ? 0 : Math.sin(phase) * 3.8;
    const dx = handles.truckBasePos[0] + drive - handles.truckGroup.position.x;
    handles.truckGroup.position.x = handles.truckBasePos[0] + drive;
    if (handles.truckWheels) {
      const wheelRot = dx / 0.44;
      for (let i = 0; i < handles.truckWheels.length; i++) {
        handles.truckWheels[i].rotation.x += wheelRot;
      }
    }
    if (handles.truckTipBed) {
      const pauseNearEnd = Math.max(0, Math.abs(Math.sin(phase)) - 0.78) / 0.22;
      handles.truckTipBed.rotation.x = shift.isBreak ? 0 : pauseNearEnd * 0.26;
    }
  }

  // Slab rebar mesh visible during shuttering & pouring only
  if (handles.slabRebarMeshes) {
    for (let i = 0; i < handles.slabRebarMeshes.length; i++) {
      handles.slabRebarMeshes[i].visible = isShuttering || isPouring;
    }
  }
  // Slab boom pump pipe staged during shuttering & active during pouring; removed for curing & stripping
  if (handles.slabPumpMeshes) {
    for (let i = 0; i < handles.slabPumpMeshes.length; i++) {
      handles.slabPumpMeshes[i].visible = isShuttering || isPouring;
    }
  }

  // Slab concrete layer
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

  // Staggered slab formwork stripping animation: edge boards tilt out -> centering ply/runners lower -> Acro-Props drop
  if (handles.slabFormworks) {
    for (let i = 0; i < handles.slabFormworks.length; i++) {
      const fw = handles.slabFormworks[i];
      fw.plyDeckGroup.visible = isStripping ? stripState.plyOpacity > 0.02 : true;
      fw.plyDeckGroup.position.y = isStripping ? -stripState.plyDropM : 0;
      const plyTrans = isStripping && stripState.plyOpacity < 0.99;
      fw.plyMat.transparent = plyTrans;
      fw.plyMat.opacity = isStripping ? stripState.plyOpacity : 1;
      fw.runnerMat.transparent = plyTrans;
      fw.runnerMat.opacity = isStripping ? stripState.plyOpacity : 1;

      const edgeTrans = isStripping && stripState.sideBoardOpacity < 0.99;
      fw.sideBoardMat.transparent = edgeTrans;
      fw.sideBoardMat.opacity = isStripping ? stripState.sideBoardOpacity : 1;
      for (let e = 0; e < fw.edgeBoards.length; e++) {
        const eb = fw.edgeBoards[e];
        eb.mesh.visible = isStripping ? stripState.sideBoardOpacity > 0.02 : true;
        eb.mesh.position.set(
          eb.baseX + eb.normalX * stripState.sideBoardOffsetM,
          eb.baseY - stripState.sideBoardDropM,
          eb.baseZ + eb.normalZ * stripState.sideBoardOffsetM
        );
        eb.mesh.rotation.x = eb.normalZ * stripState.sideBoardTiltRad;
        eb.mesh.rotation.z = -eb.normalX * stripState.sideBoardTiltRad;
      }
    }
  }

  if (handles.slabPropSystem) {
    const ps = handles.slabPropSystem;
    ps.group.visible = isStripping ? stripState.propOpacity > 0.02 : true;
    ps.group.position.y = isStripping ? -stripState.propDropM : 0;
    const pTrans = isStripping && stripState.propOpacity < 0.99;
    for (let m = 0; m < ps.materials.length; m++) {
      ps.materials[m].transparent = pTrans;
      ps.materials[m].opacity = isStripping ? stripState.propOpacity : 1;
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

  // Ponding water evaporation + drying burlap strips across curing phase
  if (handles.curingLayers && handles.curingLayers.length > 0) {
    for (let i = 0; i < handles.curingLayers.length; i++) {
      const cur = handles.curingLayers[i];
      cur.group.visible = isCuring;
      if (isCuring) {
        cur.waterMat.opacity = THREE.MathUtils.clamp(
          cureVisual.waterOpacity + Math.sin(elapsed * 2.4 + i) * 0.03,
          0.02,
          0.78
        );
        cur.burlapMat.color.set(cureVisual.gunnyColorHex);
        cur.bundMat.color.set(cureVisual.colorHex);
        for (let m = 0; m < cur.waterMeshes.length; m++) {
          const wm = cur.waterMeshes[m];
          wm.scale.y = Math.max(0.18, 1.15 - cureNorm * 0.85 + Math.sin(elapsed * 3.1 + m * 0.7) * 0.05);
        }
      }
    }
  }

  // Phase-driven Column Rebar, Shuttering Box, Rising Concrete Pour, Hydration Curing & De-shuttering Stripping
  if (handles.columnFormworks && handles.columnFormworks.length > 0) {
    const shutCloseFrac = isShuttering
      ? THREE.MathUtils.clamp((stageFrac - 0.1) / 0.2, 0, 1)
      : 1;
    const colPourFrac = isShuttering
      ? 0
      : isPouring
        ? THREE.MathUtils.clamp(
            (stageFrac - SLAB_SHUTTERING_END_FRAC) /
              (SLAB_POURING_END_FRAC - SLAB_SHUTTERING_END_FRAC),
            0.06,
            1
          )
        : 1;

    for (let i = 0; i < handles.columnFormworks.length; i++) {
      const cf = handles.columnFormworks[i];
      if (isShuttering) {
        cf.rebarGroup.visible = true;
        cf.columnBoxGroup.visible = true;
        cf.wetConcreteMesh.visible = false;
        cf.curingWrapGroup.visible = false;
        cf.backPly.position.z = cf.backBaseZ;
        cf.backPly.rotation.x = 0;
        cf.leftPly.position.x = cf.leftBaseX;
        cf.leftPly.rotation.z = 0;
        cf.rightPly.position.x = cf.rightBaseX;
        cf.rightPly.rotation.z = 0;
        cf.yokesGroup.position.y = 0;
        cf.propsGroup.position.y = 0;
        cf.plyPanelMat.transparent = false;
        cf.plyPanelMat.opacity = 1;
        cf.frontDoorPanel.position.z = THREE.MathUtils.lerp(
          cf.frontDoorOpenZ,
          cf.frontDoorClosedZ,
          shutCloseFrac
        );
        cf.frontDoorPanel.rotation.y = (1 - shutCloseFrac) * 0.45;
        cf.frontDoorPanel.rotation.x = 0;
        cf.frontDoorMat.transparent = false;
        cf.frontDoorMat.opacity = 1.0;
      } else if (isPouring) {
        cf.rebarGroup.visible = true;
        cf.columnBoxGroup.visible = true;
        cf.backPly.position.z = cf.backBaseZ;
        cf.backPly.rotation.x = 0;
        cf.leftPly.position.x = cf.leftBaseX;
        cf.leftPly.rotation.z = 0;
        cf.rightPly.position.x = cf.rightBaseX;
        cf.rightPly.rotation.z = 0;
        cf.yokesGroup.position.y = 0;
        cf.propsGroup.position.y = 0;
        cf.plyPanelMat.transparent = false;
        cf.plyPanelMat.opacity = 1;
        cf.frontDoorPanel.position.z = cf.frontDoorClosedZ;
        cf.frontDoorPanel.rotation.y = 0;
        cf.frontDoorPanel.rotation.x = 0;
        cf.frontDoorMat.transparent = true;
        cf.frontDoorMat.opacity = 0.34;
        cf.wetConcreteMesh.visible = true;
        const fillH = Math.max(0.08, cf.colHeight * colPourFrac);
        cf.wetConcreteMesh.scale.y = fillH;
        cf.wetConcreteMesh.position.y = fillH / 2;
        cf.curingWrapGroup.visible = false;
      } else if (isCuring) {
        // Exposed concrete column transitioning dark glossy wet -> pale matte cured RCC + drying burlap collars
        cf.rebarGroup.visible = false;
        cf.columnBoxGroup.visible = false;
        cf.wetConcreteMesh.visible = true;
        cf.wetConcreteMesh.scale.y = cf.colHeight;
        cf.wetConcreteMesh.position.y = cf.colHeight / 2;
        cf.curingWrapGroup.visible = true;
        cf.curingBurlapMat.color.set(cureVisual.gunnyColorHex);
        cf.curingBurlapMat.opacity = 1;
        cf.curingMoistureMat.opacity = THREE.MathUtils.clamp(
          cureVisual.dampRingOpacity + Math.sin(elapsed * 2.5 + i) * 0.04,
          0.03,
          0.78
        );
      } else {
        // Stripping phase: clamp yokes drop, all 4 ply panels slide/tilt outward exposing cured pale RCC column
        cf.rebarGroup.visible = false;
        cf.wetConcreteMesh.visible = true;
        cf.wetConcreteMesh.scale.y = cf.colHeight;
        cf.wetConcreteMesh.position.y = cf.colHeight / 2;

        cf.curingWrapGroup.visible = stripState.curingWrapOpacity > 0.04;
        cf.curingBurlapMat.opacity = stripState.curingWrapOpacity;
        cf.curingMoistureMat.opacity = stripState.curingWrapOpacity * 0.08;

        const showBox = stripState.colPanelOpacity > 0.02;
        cf.columnBoxGroup.visible = showBox;
        if (showBox) {
          const panelTrans = stripState.colPanelOpacity < 0.99;
          cf.plyPanelMat.transparent = panelTrans;
          cf.plyPanelMat.opacity = stripState.colPanelOpacity;
          cf.frontDoorMat.transparent = panelTrans;
          cf.frontDoorMat.opacity = stripState.colPanelOpacity;

          cf.yokesGroup.position.y = -stripState.colClampDropM;
          cf.propsGroup.position.y = -stripState.colClampDropM * 0.6;
          cf.backPly.position.z = cf.backBaseZ - stripState.colPanelOpenOffsetM;
          cf.backPly.rotation.x = -stripState.colPanelTiltRad;
          cf.frontDoorPanel.position.z = cf.frontDoorClosedZ + stripState.colPanelOpenOffsetM;
          cf.frontDoorPanel.rotation.y = 0;
          cf.frontDoorPanel.rotation.x = stripState.colPanelTiltRad;
          cf.leftPly.position.x = cf.leftBaseX - stripState.colPanelOpenOffsetM;
          cf.leftPly.rotation.z = stripState.colPanelTiltRad;
          cf.rightPly.position.x = cf.rightBaseX + stripState.colPanelOpenOffsetM;
          cf.rightPly.rotation.z = -stripState.colPanelTiltRad;
        }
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
