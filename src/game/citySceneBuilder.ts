import * as THREE from 'three';
import {
  CITY_LANDMARKS,
  CITY_ROAD_COORDS,
  type CityCompanyProfile,
  type CityPlot,
  type CompanyId,
} from './cityEngine';

export interface PlayerVisualRig {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
}

export interface VehicleVisualRig {
  group: THREE.Group;
  wheels: THREE.Group[];
  frontPivots: THREE.Group[];
}

export interface TrafficActor {
  group: THREE.Group;
  axis: 'x' | 'z';
  dir: 1 | -1;
  laneCoord: number;
  pos: number;
  speed: number;
  wheels: THREE.Mesh[];
}

export interface PedestrianActor {
  group: THREE.Group;
  axis: 'x' | 'z';
  dir: 1 | -1;
  laneCoord: number;
  pos: number;
  speed: number;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  phase: number;
}

export interface PlotVisualHandle {
  plotId: string;
  group: THREE.Group;
  beaconGroup: THREE.Group;
  beaconRing: THREE.Mesh;
  beaconCrystal: THREE.Mesh;
  craneGroup: THREE.Group;
  craneJib: THREE.Group;
  stageFoundation: THREE.Group;
  stageColumns: THREE.Group;
  stageSuperstructure: THREE.Group;
  stageRoofFacade: THREE.Group;
  signMesh: THREE.Mesh;
  signCanvas: HTMLCanvasElement;
  signTexture: THREE.CanvasTexture;
  bannerMat: THREE.MeshStandardMaterial;
  lastKey: string;
}

export interface BuiltCityWorld {
  traffic: TrafficActor[];
  pedestrians: PedestrianActor[];
  plotHandles: Map<string, PlotVisualHandle>;
  interactiveObjects: THREE.Object3D[];
  playerRig: PlayerVisualRig;
  suvRig: VehicleVisualRig;
  dispose: () => void;
}

function makeRadialShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.55)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.24)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRoadAsphaltTexture(maxAnisotropy: number, isNS: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Rich weathered Indian asphalt base
  ctx.fillStyle = '#30343b';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle aggregate grain
  for (let i = 0; i < 1800; i++) {
    const x = (i * 73) % 512;
    const y = (i * 137) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, 2, 2);
  }

  if (isNS) {
    // Vertical stripes along V (for N-S road)
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(250, 0, 12, 512);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(20, 0, 10, 512);
    ctx.fillRect(482, 0, 10, 512);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
    for (let y = 18; y < 512; y += 96) {
      ctx.fillRect(132, y, 8, 48);
      ctx.fillRect(372, y, 8, 48);
    }
  } else {
    // Horizontal stripes along U (for E-W road)
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 250, 512, 12);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 20, 512, 10);
    ctx.fillRect(0, 482, 512, 10);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
    for (let x = 18; x < 512; x += 96) {
      ctx.fillRect(x, 132, 48, 8);
      ctx.fillRect(x, 372, 48, 8);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeGroundSoilTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#8b996c';
  ctx.fillRect(0, 0, 512, 512);

  // Warm Tamil Nadu red-loam & olive grass patches
  for (let i = 0; i < 420; i++) {
    const x = (i * 97) % 512;
    const y = (i * 53) % 512;
    const r = 10 + (i % 24);
    ctx.fillStyle =
      i % 3 === 0
        ? 'rgba(139, 111, 78, 0.16)'
        : i % 3 === 1
          ? 'rgba(104, 132, 74, 0.2)'
          : 'rgba(163, 177, 138, 0.14)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSignboardTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.slice(0, 26), 256, 60);

  ctx.fillStyle = '#fef3c7';
  ctx.font = '600 20px system-ui, -apple-system, sans-serif';
  ctx.fillText(subtitle.slice(0, 38), 256, 112);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function drawPlotSignCanvas(
  canvas: HTMLCanvasElement,
  plot: CityPlot,
  companies: Record<CompanyId, CityCompanyProfile>
) {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  const owner = plot.ownerId ? companies[plot.ownerId] : null;
  const headerColor =
    plot.status === 'open_tender'
      ? '#b45309'
      : owner
        ? owner.accentColor
        : '#1e293b';

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = headerColor;
  ctx.fillRect(0, 0, w, 58);

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const badgeText =
    plot.status === 'open_tender'
      ? `OPEN TENDER · ${plot.district.toUpperCase()}`
      : plot.status === 'constructing'
        ? `${owner?.shortName.toUpperCase() ?? 'ACTIVE'} · BUILDING ${Math.round(plot.constructionPct)}%`
        : `${owner?.shortName.toUpperCase() ?? 'DONE'} · HANDED OVER`;
  ctx.fillText(badgeText.slice(0, 32), w / 2, 30);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(plot.name.slice(0, 28), w / 2, 96);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 18px system-ui, -apple-system, sans-serif';
  const sub =
    plot.status === 'open_tender'
      ? `Est: ₹${(plot.baseCostInr / 1_00_000).toFixed(0)}L · Press [E] or Click`
      : `${plot.buildingType} · ${plot.floors} Floors`;
  ctx.fillText(sub.slice(0, 38), w / 2, 134);
}

export function buildContractorPlayerRig(shadowTex: THREE.Texture): PlayerVisualRig {
  const group = new THREE.Group();

  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  group.add(contactShadow);

  const skinMat = new THREE.MeshStandardMaterial({ color: '#b87a56', roughness: 0.72 });
  const trouserMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85 });
  const bootMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.65 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.78 });
  const vestMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.55 });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: '#facc15',
    roughness: 0.28,
    metalness: 0.08,
  });

  const makeLeg = (xOff: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOff, 0.76, 0);
    const trouser = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.62, 0.2), trouserMat);
    trouser.position.y = -0.31;
    trouser.castShadow = true;
    legPivot.add(trouser);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.14, 0.29), bootMat);
    boot.position.set(0, -0.69, 0.04);
    boot.castShadow = true;
    legPivot.add(boot);
    return legPivot;
  };

  const leftLeg = makeLeg(-0.13);
  const rightLeg = makeLeg(0.13);
  group.add(leftLeg, rightLeg);

  // Torso + Safety Vest
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.58, 0.26), shirtMat);
  torso.position.y = 1.07;
  torso.castShadow = true;
  group.add(torso);

  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.46, 0.28), vestMat);
  vest.position.y = 1.09;
  vest.castShadow = true;
  group.add(vest);

  // Reflective stripe on vest
  const stripeMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    roughness: 0.3,
    metalness: 0.45,
  });
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.07, 0.29), stripeMat);
  stripe.position.y = 1.04;
  group.add(stripe);

  const makeArm = (xOff: number, withTablet: boolean) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xOff, 1.32, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.48, 0.16), shirtMat);
    sleeve.position.y = -0.22;
    sleeve.castShadow = true;
    armPivot.add(sleeve);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.13), skinMat);
    hand.position.y = -0.5;
    armPivot.add(hand);
    if (withTablet) {
      const tablet = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.03, 0.28),
        new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.25, metalness: 0.35 })
      );
      tablet.position.set(0, -0.52, 0.14);
      tablet.rotation.x = -0.35;
      armPivot.add(tablet);
    }
    return armPivot;
  };

  const leftArm = makeArm(-0.33, false);
  const rightArm = makeArm(0.33, true);
  group.add(leftArm, rightArm);

  // Head + Safety Helmet
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), skinMat);
  head.position.y = 1.54;
  head.castShadow = true;
  group.add(head);

  const helmetDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.195, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    helmetMat
  );
  helmetDome.position.y = 1.58;
  helmetDome.castShadow = true;
  group.add(helmetDome);

  const helmetBrim = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.14), helmetMat);
  helmetBrim.position.set(0, 1.59, 0.14);
  group.add(helmetBrim);

  return { group, leftLeg, rightLeg, leftArm, rightArm };
}

export function buildContractorSuvRig(shadowTex: THREE.Texture): VehicleVisualRig {
  const group = new THREE.Group();

  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.1, 5.4),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.75,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  group.add(contactShadow);

  const bodyPaint = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    roughness: 0.32,
    metalness: 0.22,
  });
  const stripeBlue = new THREE.MeshStandardMaterial({
    color: '#2563eb',
    roughness: 0.35,
    metalness: 0.2,
  });
  const bumperMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.78,
    metalness: 0.15,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    roughness: 0.12,
    metalness: 0.35,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    roughness: 0.22,
    metalness: 0.85,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#facc15',
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#dc2626',
    emissiveIntensity: 0.5,
    roughness: 0.25,
  });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: '#f59e0b',
    emissive: '#f59e0b',
    emissiveIntensity: 0.75,
    roughness: 0.2,
  });

  // Lower chassis + bumpers
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.62, 4.5), bodyPaint);
  chassis.position.y = 0.68;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.16, 4.3), stripeBlue);
  sideStripe.position.y = 0.66;
  group.add(sideStripe);

  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.26, 0.25), bumperMat);
  frontBumper.position.set(0, 0.44, 2.26);
  group.add(frontBumper);

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.24, 0.22), bumperMat);
  rearBumper.position.set(0, 0.44, -2.26);
  group.add(rearBumper);

  // Crew cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.76, 2.05), bodyPaint);
  cabin.position.set(0, 1.35, 0.38);
  cabin.castShadow = true;
  group.add(cabin);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.56, 2.09), glassMat);
  windshield.position.set(0, 1.37, 0.38);
  group.add(windshield);

  // Roof contractor lightbar
  const lightBar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 0.26), beaconMat);
  lightBar.position.set(0, 1.79, 0.45);
  group.add(lightBar);

  // Open pickup cargo bed rails & site supplies (blueprints + hardhats + toolbox)
  const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.08, 1.55), bumperMat);
  bedFloor.position.set(0, 1.0, -1.42);
  group.add(bedFloor);

  const toolbox = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.32, 0.45),
    new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45, metalness: 0.25 })
  );
  toolbox.position.set(0, 1.16, -0.95);
  group.add(toolbox);

  const blueprintRoll = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 1.25, 10),
    new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.7 })
  );
  blueprintRoll.rotation.z = Math.PI / 2;
  blueprintRoll.position.set(0.1, 1.12, -1.62);
  group.add(blueprintRoll);

  // Grille & Headlights/Taillights
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.32, 0.08), chromeMat);
  grille.position.set(0, 0.73, 2.26);
  group.add(grille);

  for (const sx of [-0.78, 0.78]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), headlightMat);
    hl.position.set(sx, 0.76, 2.25);
    group.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.08), tailMat);
    tl.position.set(sx, 0.78, -2.25);
    group.add(tl);
  }

  // 4 Articulated Wheels
  const tireMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.28, metalness: 0.8 });
  const wheelGeo = new THREE.CylinderGeometry(0.41, 0.41, 0.28, 16);
  const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.3, 12);

  const wheels: THREE.Group[] = [];
  const frontPivots: THREE.Group[] = [];
  const wheelCoords: Array<[number, number, boolean]> = [
    [-0.98, 1.42, true],
    [0.98, 1.42, true],
    [-0.98, -1.42, false],
    [0.98, -1.42, false],
  ];

  for (const [wx, wz, isFront] of wheelCoords) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wx, 0.41, wz);
    const wheelSpin = new THREE.Group();
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.z = Math.PI / 2;
    wheelSpin.add(tire, rim);
    steerPivot.add(wheelSpin);
    group.add(steerPivot);
    wheels.push(wheelSpin);
    if (isFront) frontPivots.push(steerPivot);
  }

  return { group, wheels, frontPivots };
}

function createAutoRickshaw(maxAnisotropy: number): { group: THREE.Group; wheels: THREE.Mesh[] } {
  const group = new THREE.Group();
  const yellow = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.4 });
  const canopy = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.8 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.9 });
  const glass = new THREE.MeshStandardMaterial({ color: '#93c5fd', roughness: 0.2, metalness: 0.2 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.68, 2.35), yellow);
  base.position.y = 0.64;
  base.castShadow = true;
  group.add(base);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.72, 1.9), canopy);
  roof.position.set(0, 1.32, -0.1);
  roof.castShadow = true;
  group.add(roof);

  const wind = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.44, 0.1), glass);
  wind.position.set(0, 1.25, 0.95);
  group.add(wind);

  const badge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.24),
    new THREE.MeshBasicMaterial({ map: createSignboardTexture('AUTO', 'TN-09', '#111827', maxAnisotropy) })
  );
  badge.position.set(0, 1.5, 0.87);
  group.add(badge);

  const wheels: THREE.Mesh[] = [];
  const wGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.18, 12);
  for (const [x, z] of [
    [0, 0.95],
    [-0.64, -0.78],
    [0.64, -0.78],
  ] as const) {
    const w = new THREE.Mesh(wGeo, tireMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.26, z);
    group.add(w);
    wheels.push(w);
  }
  return { group, wheels };
}

function createMtcBus(maxAnisotropy: number): { group: THREE.Group; wheels: THREE.Mesh[] } {
  const group = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.42 });
  const cream = new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.55 });
  const glass = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.18, metalness: 0.25 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.9 });

  const lower = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.2, 8.2), red);
  lower.position.y = 1.05;
  lower.castShadow = true;
  group.add(lower);

  const upper = new THREE.Mesh(new THREE.BoxGeometry(2.42, 1.25, 8.15), cream);
  upper.position.y = 2.25;
  upper.castShadow = true;
  group.add(upper);

  const windows = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.72, 7.6), glass);
  windows.position.y = 2.22;
  group.add(windows);

  const destBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 0.38),
    new THREE.MeshBasicMaterial({ map: createSignboardTexture('MTC 21G CHENNAI', 'TAMBARAM -> BROADWAY', '#991b1b', maxAnisotropy) })
  );
  destBoard.position.set(0, 2.7, 4.1);
  group.add(destBoard);

  const wheels: THREE.Mesh[] = [];
  const wGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.3, 14);
  for (const [x, z] of [
    [-1.16, 2.4],
    [1.16, 2.4],
    [-1.16, -2.5],
    [1.16, -2.5],
  ] as const) {
    const w = new THREE.Mesh(wGeo, tireMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.46, z);
    group.add(w);
    wheels.push(w);
  }
  return { group, wheels };
}

function createTipperLorry(): { group: THREE.Group; wheels: THREE.Mesh[] } {
  const group = new THREE.Group();
  const saffron = new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.45 });
  const blueBed = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.65 });
  const sand = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.95 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.9 });

  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.75, 1.9), saffron);
  cab.position.set(0, 1.38, 1.85);
  cab.castShadow = true;
  group.add(cab);

  const bed = new THREE.Mesh(new THREE.BoxGeometry(2.25, 1.25, 3.65), blueBed);
  bed.position.set(0, 1.22, -1.05);
  bed.castShadow = true;
  group.add(bed);

  const sandHeap = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.35, 3.3), sand);
  sandHeap.position.set(0, 1.9, -1.05);
  group.add(sandHeap);

  const wheels: THREE.Mesh[] = [];
  const wGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.3, 14);
  for (const [x, z] of [
    [-1.06, 1.75],
    [1.06, 1.75],
    [-1.06, -1.55],
    [1.06, -1.55],
  ] as const) {
    const w = new THREE.Mesh(wGeo, tireMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.45, z);
    group.add(w);
    wheels.push(w);
  }
  return { group, wheels };
}

function createSedan(colorHex: string): { group: THREE.Group; wheels: THREE.Mesh[] } {
  const group = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.3, metalness: 0.25 });
  const glass = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.14, metalness: 0.3 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.9 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.62, 4.05), body);
  base.position.y = 0.62;
  base.castShadow = true;
  group.add(base);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.56, 2.05), glass);
  cab.position.set(0, 1.18, -0.15);
  cab.castShadow = true;
  group.add(cab);

  const wheels: THREE.Mesh[] = [];
  const wGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12);
  for (const [x, z] of [
    [-0.86, 1.25],
    [0.86, 1.25],
    [-0.86, -1.25],
    [0.86, -1.25],
  ] as const) {
    const w = new THREE.Mesh(wGeo, tireMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.32, z);
    group.add(w);
    wheels.push(w);
  }
  return { group, wheels };
}

function buildLandmarkGroup(
  lm: (typeof CITY_LANDMARKS)[number],
  maxAnisotropy: number
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(lm.x, 0, lm.z);
  g.rotation.y = lm.rotationY;

  const signTex = createSignboardTexture(lm.signText, lm.signSubtext, lm.color, maxAnisotropy);
  const signMat = new THREE.MeshBasicMaterial({ map: signTex });
  const wallMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.82 });
  const plinthMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.88 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.68 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.42, metalness: 0.6 });

  if (lm.kind === 'railway_station') {
    const platform = new THREE.Mesh(new THREE.BoxGeometry(lm.width, 0.85, lm.depth), plinthMat);
    platform.position.y = 0.425;
    platform.receiveShadow = true;
    g.add(platform);

    const hall = new THREE.Mesh(new THREE.BoxGeometry(lm.width * 0.68, 4.4, lm.depth * 0.56), wallMat);
    hall.position.set(0, 3.05, -1.5);
    hall.castShadow = true;
    hall.receiveShadow = true;
    g.add(hall);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(lm.width * 0.94, 0.35, lm.depth * 0.88), roofMat);
    canopy.position.set(0, 5.4, 0.4);
    canopy.castShadow = true;
    g.add(canopy);

    for (let cx = -10; cx <= 10; cx += 5) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 4.6, 8), steelMat);
      pillar.position.set(cx, 3.1, 3.6);
      pillar.castShadow = true;
      g.add(pillar);
    }

    const sign = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 2.1), signMat);
    sign.position.set(0, 5.9, 4.8);
    g.add(sign);

    // Parallel railway track & parked EMU Suburban train behind platform
    const railMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.3, metalness: 0.85 });
    for (const rz of [-8.8, -10.4]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(38, 0.14, 0.12), railMat);
      rail.position.set(0, 0.1, rz);
      g.add(rail);
    }
    const trainCoach = new THREE.Mesh(
      new THREE.BoxGeometry(22, 3.3, 2.8),
      new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.38, metalness: 0.25 })
    );
    trainCoach.position.set(0, 1.9, -9.6);
    trainCoach.castShadow = true;
    g.add(trainCoach);

    const trainStripe = new THREE.Mesh(
      new THREE.BoxGeometry(22.1, 0.85, 2.84),
      new THREE.MeshStandardMaterial({ color: '#fef08a', roughness: 0.4 })
    );
    trainStripe.position.set(0, 2.15, -9.6);
    g.add(trainStripe);
  } else if (lm.kind === 'market_shop') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(lm.width, 4.6, lm.depth), wallMat);
    base.position.y = 2.3;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(lm.width + 0.8, 0.25, 2.4),
      new THREE.MeshStandardMaterial({ color: '#7c3aed', roughness: 0.72 })
    );
    awning.position.set(0, 3.1, lm.depth * 0.5 + 1.0);
    awning.rotation.x = 0.22;
    g.add(awning);

    const sign = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 2.0), signMat);
    sign.position.set(0, 4.4, lm.depth * 0.5 + 0.15);
    g.add(sign);
  } else if (lm.kind === 'tea_stall') {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(lm.width, 3.1, lm.depth),
      new THREE.MeshStandardMaterial({ color: '#ecfeff', roughness: 0.75 })
    );
    body.position.y = 1.55;
    body.castShadow = true;
    g.add(body);

    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(lm.width * 0.85, 1.05, 0.75),
      new THREE.MeshStandardMaterial({ color: '#0f766e', roughness: 0.5 })
    );
    counter.position.set(0, 0.525, lm.depth * 0.5 + 0.45);
    g.add(counter);

    const boiler = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.65, 12),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.2, metalness: 0.85 })
    );
    boiler.position.set(-1.1, 1.38, lm.depth * 0.5 + 0.45);
    g.add(boiler);

    const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 1.35), signMat);
    sign.position.set(0, 3.5, lm.depth * 0.5 + 0.12);
    g.add(sign);
  } else if (lm.kind === 'hardware_depot') {
    const shed = new THREE.Mesh(
      new THREE.BoxGeometry(lm.width, 4.5, lm.depth),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.6, metalness: 0.25 })
    );
    shed.position.y = 2.25;
    shed.castShadow = true;
    g.add(shed);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(lm.width + 0.8, 0.35, lm.depth + 1.2),
      new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.5 })
    );
    roof.position.y = 4.65;
    g.add(roof);

    // Stacked TMT rebar bundles outside
    const rebarStack = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.65, 1.1),
      steelMat
    );
    rebarStack.position.set(-2.2, 0.325, lm.depth * 0.5 + 0.9);
    g.add(rebarStack);

    const sign = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 1.65), signMat);
    sign.position.set(0, 4.2, lm.depth * 0.5 + 0.16);
    g.add(sign);
  } else if (lm.kind === 'village_hut') {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(lm.width, 2.8, lm.depth),
      new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.88 })
    );
    body.position.y = 1.4;
    body.castShadow = true;
    g.add(body);

    const pitched = new THREE.Mesh(
      new THREE.ConeGeometry(lm.width * 0.72, 2.2, 4),
      new THREE.MeshStandardMaterial({ color: '#c2410c', roughness: 0.8 })
    );
    pitched.rotation.y = Math.PI / 4;
    pitched.position.y = 3.8;
    pitched.castShadow = true;
    g.add(pitched);

    const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 1.4), signMat);
    sign.position.set(0, 2.5, lm.depth * 0.5 + 0.15);
    g.add(sign);
  } else {
    // Bus shelter
    const back = new THREE.Mesh(new THREE.BoxGeometry(lm.width, 2.5, 0.2), steelMat);
    back.position.set(0, 1.25, -lm.depth * 0.35);
    g.add(back);
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(lm.width + 0.4, 0.2, lm.depth),
      new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.35 })
    );
    roof.position.set(0, 2.65, 0);
    roof.castShadow = true;
    g.add(roof);
    const bench = new THREE.Mesh(
      new THREE.BoxGeometry(lm.width * 0.7, 0.48, 0.55),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.45, metalness: 0.4 })
    );
    bench.position.set(0, 0.24, -0.35);
    g.add(bench);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.05), signMat);
    sign.position.set(0, 3.2, 0.4);
    g.add(sign);
  }

  return g;
}

function createPlotVisualHandle(
  plot: CityPlot,
  companies: Record<CompanyId, CityCompanyProfile>,
  maxAnisotropy: number
): PlotVisualHandle {
  const group = new THREE.Group();
  group.position.set(plot.center[0], 0, plot.center[1]);
  const [pw, pd] = plot.size;

  // Gravel/concrete construction pad
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(pw, 0.12, pd),
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.9 })
  );
  pad.position.y = 0.06;
  pad.receiveShadow = true;
  group.add(pad);

  const bannerMat = new THREE.MeshStandardMaterial({
    color: '#d97706',
    roughness: 0.45,
  });

  // 4 corner perimeter posts
  for (const [cx, cz] of [
    [-pw / 2 + 0.3, -pd / 2 + 0.3],
    [pw / 2 - 0.3, -pd / 2 + 0.3],
    [-pw / 2 + 0.3, pd / 2 - 0.3],
    [pw / 2 - 0.3, pd / 2 - 0.3],
  ]) {
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 1.35, 8), bannerMat);
    bollard.position.set(cx, 0.675, cz);
    group.add(bollard);
  }

  // Interactive Tender Signboard at front edge of plot
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512;
  signCanvas.height = 170;
  drawPlotSignCanvas(signCanvas, plot, companies);
  const signTexture = new THREE.CanvasTexture(signCanvas);
  signTexture.colorSpace = THREE.SRGBColorSpace;
  signTexture.anisotropy = maxAnisotropy;

  const signPostL = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 3.4, 8),
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.6 })
  );
  signPostL.position.set(-2.3, 1.7, pd / 2 + 0.4);
  const signPostR = signPostL.clone();
  signPostR.position.x = 2.3;
  group.add(signPostL, signPostR);

  const signMesh = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 1.85, 0.18),
    [
      bannerMat,
      bannerMat,
      bannerMat,
      bannerMat,
      new THREE.MeshBasicMaterial({ map: signTexture }),
      new THREE.MeshBasicMaterial({ map: signTexture }),
    ]
  );
  signMesh.position.set(0, 2.75, pd / 2 + 0.4);
  signMesh.userData.plotId = plot.id;
  group.add(signMesh);

  // Holographic Open Tender Beacon
  const beaconGroup = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(2.1, 0.12, 10, 32),
    new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.85 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.24;
  beaconGroup.add(ring);

  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 1.15, 7.5, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  pillar.position.y = 3.75;
  pillar.userData.plotId = plot.id;
  beaconGroup.add(pillar);

  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.95, 0),
    new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#f59e0b',
      emissiveIntensity: 0.6,
      roughness: 0.22,
    })
  );
  crystal.position.y = 6.2;
  crystal.userData.plotId = plot.id;
  beaconGroup.add(crystal);
  group.add(beaconGroup);

  // Stage 1: Foundation Pit & Plinth (0-25%)
  const stageFoundation = new THREE.Group();
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(pw * 0.72, 0.55, pd * 0.72),
    new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.88 })
  );
  plinth.position.y = 0.28;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  stageFoundation.add(plinth);
  stageFoundation.visible = false;
  group.add(stageFoundation);

  // Stage 2: RCC Columns & Shuttering (25-55%)
  const stageColumns = new THREE.Group();
  const colMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.78 });
  const bw = pw * 0.68;
  const bd = pd * 0.68;
  const totalH = Math.max(4.5, plot.floors * 3.1);
  for (const cx of [-bw / 2 + 0.35, 0, bw / 2 - 0.35]) {
    for (const cz of [-bd / 2 + 0.35, 0, bd / 2 - 0.35]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, totalH * 0.92, 0.45), colMat);
      col.position.set(cx, totalH * 0.46 + 0.4, cz);
      col.castShadow = true;
      stageColumns.add(col);
    }
  }
  stageColumns.visible = false;
  group.add(stageColumns);

  // Stage 3: Multi-floor slabs & masonry/glass superstructure (55-85%)
  const stageSuperstructure = new THREE.Group();
  const wallHex =
    plot.buildingType === 'Hospital'
      ? '#f8fafc'
      : plot.buildingType === 'Office Building'
        ? '#0284c7'
        : plot.buildingType === 'Industrial Facility'
          ? '#64748b'
          : plot.buildingType === 'Commercial Complex'
            ? '#fde68a'
            : '#f5ebe0';
  const wallBodyMat = new THREE.MeshStandardMaterial({
    color: wallHex,
    roughness: plot.buildingType === 'Office Building' ? 0.22 : 0.76,
    metalness: plot.buildingType === 'Industrial Facility' ? 0.45 : 0.08,
  });
  const glassBandMat = new THREE.MeshStandardMaterial({
    color: '#1e3a8a',
    roughness: 0.14,
    metalness: 0.35,
  });

  const floorH = totalH / Math.max(1, plot.floors);
  for (let f = 0; f < plot.floors; f++) {
    const fBlock = new THREE.Mesh(new THREE.BoxGeometry(bw, floorH - 0.2, bd), wallBodyMat);
    fBlock.position.y = 0.55 + f * floorH + (floorH - 0.2) * 0.5;
    fBlock.castShadow = true;
    fBlock.receiveShadow = true;
    stageSuperstructure.add(fBlock);

    const winBand = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.08, floorH * 0.42, bd + 0.08), glassBandMat);
    winBand.position.y = 0.55 + f * floorH + floorH * 0.56;
    stageSuperstructure.add(winBand);
  }
  stageSuperstructure.visible = false;
  group.add(stageSuperstructure);

  // Stage 4: Parapet, Roof & Owner Company Rooftop Nameplate (85-100%)
  const stageRoofFacade = new THREE.Group();
  const roofCap = new THREE.Mesh(
    new THREE.BoxGeometry(bw + 0.6, 0.5, bd + 0.6),
    bannerMat
  );
  roofCap.position.y = 0.55 + totalH + 0.25;
  roofCap.castShadow = true;
  stageRoofFacade.add(roofCap);

  const roofCrown = new THREE.Mesh(
    new THREE.BoxGeometry(bw * 0.45, 1.2, bd * 0.35),
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.55 })
  );
  roofCrown.position.y = 0.55 + totalH + 1.05;
  stageRoofFacade.add(roofCrown);
  stageRoofFacade.visible = false;
  group.add(stageRoofFacade);

  // Active Tower Crane while constructing
  const craneGroup = new THREE.Group();
  craneGroup.position.set(bw * 0.58, 0, -bd * 0.42);
  const craneMast = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, totalH + 6.5, 0.65),
    new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.45, metalness: 0.3 })
  );
  craneMast.position.y = (totalH + 6.5) * 0.5;
  craneMast.castShadow = true;
  craneGroup.add(craneMast);

  const craneJib = new THREE.Group();
  craneJib.position.y = totalH + 6.5;
  const boom = new THREE.Mesh(
    new THREE.BoxGeometry(10.5, 0.55, 0.55),
    new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.42 })
  );
  boom.position.x = 2.6;
  craneJib.add(boom);
  const counter = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 1.1, 1.1),
    new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.8 })
  );
  counter.position.x = -2.2;
  craneJib.add(counter);
  craneGroup.add(craneJib);
  craneGroup.visible = false;
  group.add(craneGroup);

  return {
    plotId: plot.id,
    group,
    beaconGroup,
    beaconRing: ring,
    beaconCrystal: crystal,
    craneGroup,
    craneJib,
    stageFoundation,
    stageColumns,
    stageSuperstructure,
    stageRoofFacade,
    signMesh,
    signCanvas,
    signTexture,
    bannerMat,
    lastKey: '',
  };
}

export function buildTamilNaduCityWorld(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  initialPlots: CityPlot[],
  companies: Record<CompanyId, CityCompanyProfile>
): BuiltCityWorld {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const shadowTex = makeRadialShadowTexture();
  const disposables: Array<{ dispose: () => void }> = [shadowTex];

  // 1. Open Ground Terrain
  const groundTex = makeGroundSoilTexture(maxAniso);
  disposables.push(groundTex);
  const groundGeo = new THREE.PlaneGeometry(340, 340);
  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    roughness: 0.94,
    metalness: 0,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  disposables.push(groundGeo, groundMat);

  // 2. Arterial Tamil Nadu Roads + Sidewalks
  const roadW = CITY_ROAD_COORDS.roadWidthM;
  const sideW = roadW + CITY_ROAD_COORDS.sidewalkWidthM * 2;
  const span = CITY_ROAD_COORDS.worldBoundM * 2 + 28;
  const roadTexEW = makeRoadAsphaltTexture(maxAniso, false);
  roadTexEW.repeat.set(14, 1);
  const roadTexNS = makeRoadAsphaltTexture(maxAniso, true);
  roadTexNS.repeat.set(1, 14);
  disposables.push(roadTexEW, roadTexNS);

  const sidewalkMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.88 });
  const ewRoadMat = new THREE.MeshStandardMaterial({ map: roadTexEW, roughness: 0.85 });
  const nsRoadMat = new THREE.MeshStandardMaterial({ map: roadTexNS, roughness: 0.85 });
  disposables.push(sidewalkMat, ewRoadMat, nsRoadMat);

  for (const rz of CITY_ROAD_COORDS.ewRoadsZ) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(span, 0.04, sideW), sidewalkMat);
    sw.position.set(0, 0.02, rz);
    sw.receiveShadow = true;
    scene.add(sw);

    const rd = new THREE.Mesh(new THREE.PlaneGeometry(span, roadW), ewRoadMat);
    rd.rotation.x = -Math.PI / 2;
    rd.position.set(0, 0.045, rz);
    rd.receiveShadow = true;
    scene.add(rd);
  }

  for (const rx of CITY_ROAD_COORDS.nsRoadsX) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(sideW, 0.04, span), sidewalkMat);
    sw.position.set(rx, 0.02, 0);
    sw.receiveShadow = true;
    scene.add(sw);

    const rd = new THREE.Mesh(new THREE.PlaneGeometry(roadW, span), nsRoadMat);
    rd.rotation.x = -Math.PI / 2;
    rd.position.set(rx, 0.048, 0);
    rd.receiveShadow = true;
    scene.add(rd);
  }

  // Intersection junction boxes so crossing stripes look clean
  const juncMat = new THREE.MeshStandardMaterial({ color: '#30343b', roughness: 0.86 });
  disposables.push(juncMat);
  for (const rx of CITY_ROAD_COORDS.nsRoadsX) {
    for (const rz of CITY_ROAD_COORDS.ewRoadsZ) {
      const junc = new THREE.Mesh(new THREE.PlaneGeometry(roadW, roadW), juncMat);
      junc.rotation.x = -Math.PI / 2;
      junc.position.set(rx, 0.052, rz);
      junc.receiveShadow = true;
      scene.add(junc);
    }
  }

  // 3. Instanced Tamil Nadu Coconut & Neem Tree Groves (outer horizon + avenues)
  const treePositions: Array<[number, number, number]> = [];
  for (let i = 0; i < 64; i++) {
    const ang = (i / 64) * Math.PI * 2;
    const rad = 114 + (i % 5) * 9;
    treePositions.push([Math.cos(ang) * rad, Math.sin(ang) * rad, 0.85 + (i % 3) * 0.2]);
  }
  // Inner boulevard trees between roads & plots
  const avenueCoords: Array<[number, number]> = [
    [-46, -12], [-18, -28], [18, -28], [46, -12],
    [-46, 14], [46, 14], [-46, 48], [46, 48],
    [-76, 12], [-76, -12], [76, -12], [76, 12],
    [-20, -76], [22, -76], [-24, 76], [24, 76],
  ];
  for (const [tx, tz] of avenueCoords) {
    treePositions.push([tx, tz, 1.0]);
  }

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 3.6, 8);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.92 });
  const canopyGeo = new THREE.DodecahedronGeometry(1.9, 1);
  const canopyMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82 });
  disposables.push(trunkGeo, trunkMat, canopyGeo, canopyMat);

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treePositions.length);
  trunks.castShadow = true;
  canopies.castShadow = true;
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const greens = ['#15803d', '#166534', '#22c55e', '#4d7c0f'];

  treePositions.forEach(([x, z, sc], idx) => {
    dummy.position.set(x, 1.8 * sc, z);
    dummy.scale.set(sc, sc, sc);
    dummy.rotation.y = idx * 0.9;
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(x, 4.1 * sc, z);
    dummy.scale.set(sc * 1.1, sc * 0.9, sc * 1.1);
    dummy.updateMatrix();
    canopies.setMatrixAt(idx, dummy.matrix);
    tint.set(greens[idx % greens.length]);
    canopies.setColorAt(idx, tint);
  });
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  scene.add(trunks, canopies);

  // Distant Tamil Nadu Eastern Ghats hill silhouettes (soft atmospheric boundary)
  const hillGeo = new THREE.ConeGeometry(38, 22, 6);
  const hillMat = new THREE.MeshStandardMaterial({ color: '#6b7b6e', roughness: 0.96 });
  disposables.push(hillGeo, hillMat);
  for (let h = 0; h < 10; h++) {
    const a = (h / 10) * Math.PI * 2 + 0.3;
    const hill = new THREE.Mesh(hillGeo, hillMat);
    hill.position.set(Math.cos(a) * 165, 10, Math.sin(a) * 165);
    hill.scale.set(1.4, 0.8 + (h % 3) * 0.3, 1.1);
    scene.add(hill);
  }

  // 4. Composite Tamil Nadu Landmarks
  for (const lm of CITY_LANDMARKS) {
    const lmGroup = buildLandmarkGroup(lm, maxAniso);
    scene.add(lmGroup);
  }

  // 5. Interactive 6 Plot Pads
  const plotHandles = new Map<string, PlotVisualHandle>();
  const interactiveObjects: THREE.Object3D[] = [];
  for (const pl of initialPlots) {
    const handle = createPlotVisualHandle(pl, companies, maxAniso);
    scene.add(handle.group);
    plotHandles.set(pl.id, handle);
    interactiveObjects.push(handle.signMesh, ...handle.beaconGroup.children);
  }

  // 6. Player & Contractor SUV Rigs
  const playerRig = buildContractorPlayerRig(shadowTex);
  playerRig.group.position.set(-14, 0, 9.5);
  playerRig.group.rotation.y = Math.PI / 2;
  scene.add(playerRig.group);

  const suvRig = buildContractorSuvRig(shadowTex);
  suvRig.group.position.set(-10, 0, 8.2);
  suvRig.group.rotation.y = Math.PI / 2;
  scene.add(suvRig.group);

  // 7. Indian City Traffic Pool (Autos, MTC Buses, Tippers, Sedans)
  const traffic: TrafficActor[] = [];
  const spawnTraffic = (
    kind: 'auto' | 'bus' | 'lorry' | 'sedan',
    axis: 'x' | 'z',
    dir: 1 | -1,
    laneCoord: number,
    pos: number,
    speed: number,
    sedanColor = '#e2e8f0'
  ) => {
    const built =
      kind === 'auto'
        ? createAutoRickshaw(maxAniso)
        : kind === 'bus'
          ? createMtcBus(maxAniso)
          : kind === 'lorry'
            ? createTipperLorry()
            : createSedan(sedanColor);
    built.group.rotation.y =
      axis === 'x' ? (dir === 1 ? Math.PI / 2 : -Math.PI / 2) : dir === 1 ? 0 : Math.PI;
    scene.add(built.group);
    traffic.push({
      group: built.group,
      axis,
      dir,
      laneCoord,
      pos,
      speed,
      wheels: built.wheels,
    });
  };

  // Anna Salai (z = 0) & Outer arterials
  spawnTraffic('auto', 'x', 1, 2.7, -75, 11.5);
  spawnTraffic('bus', 'x', -1, -2.8, 52, 10.2);
  spawnTraffic('lorry', 'x', 1, 2.7, 22, 9.0);
  spawnTraffic('auto', 'x', -1, -64.7, -24, 12.0);
  spawnTraffic('sedan', 'x', 1, 64.7, -60, 13.4, '#38bdf8');
  spawnTraffic('lorry', 'x', -1, 59.3, 44, 9.4);

  // N-S Corridors (x = -62, x = 62)
  spawnTraffic('bus', 'z', 1, -64.7, -45, 10.4);
  spawnTraffic('auto', 'z', -1, -59.3, 38, 12.4);
  spawnTraffic('sedan', 'z', 1, 59.3, -18, 14.0, '#f43f5e');
  spawnTraffic('lorry', 'z', -1, 64.7, 68, 9.6);

  // 8. Sidewalk Pedestrians
  const pedestrians: PedestrianActor[] = [];
  const pedShirtColors = ['#0284c7', '#db2777', '#16a34a', '#d97706', '#7c3aed', '#0d9488'];
  for (let i = 0; i < 10; i++) {
    const pg = new THREE.Group();
    const shirt = new THREE.MeshStandardMaterial({
      color: pedShirtColors[i % pedShirtColors.length],
      roughness: 0.78,
    });
    const pants = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85 });
    const skin = new THREE.MeshStandardMaterial({ color: '#b87a56', roughness: 0.75 });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.24), shirt);
    torso.position.y = 1.05;
    torso.castShadow = true;
    pg.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), skin);
    head.position.y = 1.5;
    pg.add(head);

    const legGeo = new THREE.BoxGeometry(0.16, 0.68, 0.17);
    const leftLeg = new THREE.Mesh(legGeo, pants);
    leftLeg.position.set(-0.11, 0.34, 0);
    const rightLeg = new THREE.Mesh(legGeo, pants);
    rightLeg.position.set(0.11, 0.34, 0);
    pg.add(leftLeg, rightLeg);

    scene.add(pg);
    const onEW = i % 2 === 0;
    const dir: 1 | -1 = i % 4 < 2 ? 1 : -1;
    const laneCoord = onEW ? (i % 4 === 0 ? -6.8 : 6.8) : i % 4 === 1 ? -68.8 : 68.8;
    pedestrians.push({
      group: pg,
      axis: onEW ? 'x' : 'z',
      dir,
      laneCoord,
      pos: -70 + i * 16,
      speed: 1.7 + (i % 3) * 0.35,
      leftLeg,
      rightLeg,
      phase: i * 1.1,
    });
  }

  return {
    traffic,
    pedestrians,
    plotHandles,
    interactiveObjects,
    playerRig,
    suvRig,
    dispose: () => {
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material.dispose();
          }
        }
      });
      plotHandles.forEach((h) => h.signTexture.dispose());
      disposables.forEach((d) => d.dispose());
    },
  };
}

export function syncPlotVisuals(
  plotHandles: Map<string, PlotVisualHandle>,
  plots: CityPlot[],
  companies: Record<CompanyId, CityCompanyProfile>,
  elapsedSec: number
) {
  for (const plot of plots) {
    const h = plotHandles.get(plot.id);
    if (!h) continue;

    const owner = plot.ownerId ? companies[plot.ownerId] : null;
    const colorHex =
      plot.status === 'open_tender' ? '#f59e0b' : owner?.accentColor ?? '#64748b';
    h.bannerMat.color.set(colorHex);

    const isOpen = plot.status === 'open_tender';
    h.beaconGroup.visible = isOpen;
    if (isOpen) {
      h.beaconCrystal.rotation.y = elapsedSec * 1.8;
      h.beaconCrystal.position.y = 5.9 + Math.sin(elapsedSec * 2.6) * 0.45;
      const pulseScale = 1 + Math.sin(elapsedSec * 3.2) * 0.08;
      h.beaconRing.scale.set(pulseScale, pulseScale, 1);
    }

    const isConstructing = plot.status === 'constructing';
    h.craneGroup.visible = isConstructing;
    if (isConstructing) {
      h.craneJib.rotation.y = Math.sin(elapsedSec * 0.45) * 1.1;
    }

    const pct = plot.constructionPct;
    h.stageFoundation.visible = !isOpen && pct >= 2;
    h.stageColumns.visible = !isOpen && pct >= 25;
    h.stageSuperstructure.visible = !isOpen && pct >= 52;
    h.stageRoofFacade.visible = !isOpen && pct >= 85;

    if (h.stageSuperstructure.visible && pct < 85) {
      const grow = Math.max(0.25, Math.min(1, (pct - 52) / 33));
      h.stageSuperstructure.scale.y = grow;
    } else {
      h.stageSuperstructure.scale.y = 1;
    }

    const key = `${plot.status}:${plot.ownerId ?? 'none'}:${Math.floor(pct / 5)}`;
    if (key !== h.lastKey) {
      h.lastKey = key;
      drawPlotSignCanvas(h.signCanvas, plot, companies);
      h.signTexture.needsUpdate = true;
    }
  }
}

export function stepCityTrafficAndPedestrians(
  world: BuiltCityWorld,
  dt: number
) {
  const limit = 122;
  for (const t of world.traffic) {
    t.pos += t.dir * t.speed * dt;
    if (t.pos > limit) t.pos = -limit;
    if (t.pos < -limit) t.pos = limit;

    if (t.axis === 'x') {
      t.group.position.set(t.pos, 0, t.laneCoord);
    } else {
      t.group.position.set(t.laneCoord, 0, t.pos);
    }
    const spin = t.speed * dt * 2.2;
    for (const w of t.wheels) {
      w.rotation.x += spin;
    }
  }

  for (const p of world.pedestrians) {
    p.pos += p.dir * p.speed * dt;
    if (p.pos > 105) p.pos = -105;
    if (p.pos < -105) p.pos = 105;
    p.phase += p.speed * dt * 3.6;

    if (p.axis === 'x') {
      p.group.position.set(p.pos, 0, p.laneCoord);
      p.group.rotation.y = p.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
    } else {
      p.group.position.set(p.laneCoord, 0, p.pos);
      p.group.rotation.y = p.dir === 1 ? 0 : Math.PI;
    }
    const swing = Math.sin(p.phase) * 0.45;
    p.leftLeg.rotation.x = swing;
    p.rightLeg.rotation.x = -swing;
  }
}
