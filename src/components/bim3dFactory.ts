import * as THREE from 'three';
import {
  DEFAULT_DEVICE_STATE,
  type BimElement,
  type DesignPackageTier,
  type InteractiveDeviceState,
} from '../bim/types';
import {
  parseCeilingStyleFromElement,
  parseElevationStyleFromElement,
} from '../bim/ceilingElevationEngine';
import type { ShowcaseTexturesBundle } from '../bim/textures3d';
import { buildShowcaseFeatureGroup } from './showcase3dBuilder';

export interface SceneDeviceAnimHandles {
  fanRotors: THREE.Object3D[];
  washerDrums: THREE.Object3D[];
  acVanes: THREE.Object3D[];
  stoveFlames: THREE.Object3D[];
  tvScreens: THREE.Mesh[];
}

export interface ProceduralTextures {
  grass: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  brick: THREE.CanvasTexture;
  plasterBump: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  concreteRough: THREE.CanvasTexture;
  paver: THREE.CanvasTexture;
  paverBump: THREE.CanvasTexture;
  asphalt: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  wood: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  contactAo: THREE.CanvasTexture;
  maxAnisotropy: number;
}

function hash2d(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const aniso = Math.max(1, maxAnisotropy);

  // 1. Rich Multi-Tone Grass / Landscape Texture + linear bump
  const grassCanvas = document.createElement('canvas');
  grassCanvas.width = 512;
  grassCanvas.height = 512;
  const gctx = grassCanvas.getContext('2d')!;
  const grassBumpCanvas = document.createElement('canvas');
  grassBumpCanvas.width = 512;
  grassBumpCanvas.height = 512;
  const gbctx = grassBumpCanvas.getContext('2d')!;
  gctx.fillStyle = '#5f7f49';
  gctx.fillRect(0, 0, 512, 512);
  gbctx.fillStyle = '#787878';
  gbctx.fillRect(0, 0, 512, 512);

  // Soft soil/moss variation patches
  for (let i = 0; i < 64; i++) {
    const px = hash2d(i, 1, 11) * 512;
    const py = hash2d(i, 2, 11) * 512;
    const r = 24 + hash2d(i, 3, 11) * 58;
    const grad = gctx.createRadialGradient(px, py, 2, px, py, r);
    const tone = i % 3 === 0 ? 'rgba(79, 108, 59, 0.28)' : i % 3 === 1 ? 'rgba(116, 143, 84, 0.22)' : 'rgba(99, 110, 72, 0.18)';
    grad.addColorStop(0, tone);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    gctx.fillStyle = grad;
    gctx.fillRect(px - r, py - r, r * 2, r * 2);
  }
  // Fine blades
  for (let i = 0; i < 9500; i++) {
    const x = Math.floor(hash2d(i, 4, 23) * 512);
    const y = Math.floor(hash2d(i, 5, 23) * 512);
    const b = hash2d(i, 6, 23);
    gctx.fillStyle = b < 0.35 ? '#4f6e3c' : b < 0.7 ? '#698d4f' : '#81a461';
    gctx.fillRect(x, y, 2, 4);
    const bv = Math.floor(105 + b * 75);
    gbctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    gbctx.fillRect(x, y, 2, 3);
  }
  const grass = new THREE.CanvasTexture(grassCanvas);
  grass.colorSpace = THREE.SRGBColorSpace;
  grass.wrapS = grass.wrapT = THREE.RepeatWrapping;
  grass.repeat.set(22, 22);
  grass.anisotropy = aniso;

  const grassBump = new THREE.CanvasTexture(grassBumpCanvas);
  grassBump.wrapS = grassBump.wrapT = THREE.RepeatWrapping;
  grassBump.repeat.set(22, 22);
  grassBump.anisotropy = aniso;

  // 2. Architectural Concrete Bump + Roughness Maps (linear)
  const concCanvas = document.createElement('canvas');
  concCanvas.width = 256;
  concCanvas.height = 256;
  const cctx = concCanvas.getContext('2d')!;
  const concRoughCanvas = document.createElement('canvas');
  concRoughCanvas.width = 256;
  concRoughCanvas.height = 256;
  const crctx = concRoughCanvas.getContext('2d')!;
  cctx.fillStyle = '#808080';
  cctx.fillRect(0, 0, 256, 256);
  crctx.fillStyle = '#c8c8c8';
  crctx.fillRect(0, 0, 256, 256);

  // Subtle formwork panel seams
  cctx.strokeStyle = '#6c6c6c';
  cctx.lineWidth = 1.5;
  for (let y = 0; y <= 256; y += 64) {
    cctx.beginPath();
    cctx.moveTo(0, y);
    cctx.lineTo(256, y);
    cctx.stroke();
  }
  for (let x = 0; x <= 256; x += 128) {
    cctx.beginPath();
    cctx.moveTo(x, 0);
    cctx.lineTo(x, 256);
    cctx.stroke();
  }
  // Fine aggregate pores & variation
  for (let i = 0; i < 4200; i++) {
    const x = Math.floor(hash2d(i, 1, 31) * 256);
    const y = Math.floor(hash2d(i, 2, 31) * 256);
    const n = hash2d(i, 3, 31);
    const v = Math.floor(104 + n * 52);
    cctx.fillStyle = `rgb(${v},${v},${v})`;
    cctx.fillRect(x, y, 2, 2);
    const rv = Math.floor(175 + n * 65);
    crctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    crctx.fillRect(x, y, 3, 3);
  }
  const concreteBump = new THREE.CanvasTexture(concCanvas);
  concreteBump.wrapS = concreteBump.wrapT = THREE.RepeatWrapping;
  concreteBump.repeat.set(3, 3);
  concreteBump.anisotropy = aniso;

  const concreteRough = new THREE.CanvasTexture(concRoughCanvas);
  concreteRough.wrapS = concreteRough.wrapT = THREE.RepeatWrapping;
  concreteRough.repeat.set(3, 3);
  concreteRough.anisotropy = aniso;

  // 3. Stucco / Plaster Wall Micro-Relief (linear)
  const plasterCanvas = document.createElement('canvas');
  plasterCanvas.width = 256;
  plasterCanvas.height = 256;
  const plctx = plasterCanvas.getContext('2d')!;
  plctx.fillStyle = '#828282';
  plctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5500; i++) {
    const x = Math.floor(hash2d(i, 1, 47) * 256);
    const y = Math.floor(hash2d(i, 2, 47) * 256);
    const v = Math.floor(114 + hash2d(i, 3, 47) * 34);
    plctx.fillStyle = `rgb(${v},${v},${v})`;
    plctx.fillRect(x, y, 2, 2);
  }
  const plasterBump = new THREE.CanvasTexture(plasterCanvas);
  plasterBump.wrapS = plasterBump.wrapT = THREE.RepeatWrapping;
  plasterBump.repeat.set(4, 3);
  plasterBump.anisotropy = aniso;

  // 4. Coursed Masonry / Brick Relief (linear)
  const brickCanvas = document.createElement('canvas');
  brickCanvas.width = 256;
  brickCanvas.height = 256;
  const bctx = brickCanvas.getContext('2d')!;
  bctx.fillStyle = '#8c8c8c';
  bctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 24) {
    const off = (y / 24) % 2 === 0 ? 0 : 24;
    for (let x = -24; x < 280; x += 48) {
      const shade = Math.floor(126 + hash2d(x, y, 59) * 36);
      bctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      bctx.fillRect(x + off + 2, y + 2, 44, 20);
    }
    bctx.fillStyle = '#5c5c5c';
    bctx.fillRect(0, y, 256, 2);
  }
  const brick = new THREE.CanvasTexture(brickCanvas);
  brick.wrapS = brick.wrapT = THREE.RepeatWrapping;
  brick.repeat.set(3, 2);
  brick.anisotropy = aniso;

  // 5. Ashlar Stone / Interlock Courtyard Paver + linear bump
  const paverCanvas = document.createElement('canvas');
  paverCanvas.width = 256;
  paverCanvas.height = 256;
  const pctx = paverCanvas.getContext('2d')!;
  const paverBumpCanvas = document.createElement('canvas');
  paverBumpCanvas.width = 256;
  paverBumpCanvas.height = 256;
  const pbctx = paverBumpCanvas.getContext('2d')!;
  pctx.fillStyle = '#8f98a3';
  pctx.fillRect(0, 0, 256, 256);
  pbctx.fillStyle = '#404040';
  pbctx.fillRect(0, 0, 256, 256);
  const block = 32;
  for (let row = 0; row < 256 / block; row++) {
    const stagger = row % 2 === 0 ? 0 : block / 2;
    for (let col = -1; col <= 256 / block; col++) {
      const x = col * block + stagger;
      const y = row * block;
      const tone = hash2d(col, row, 71);
      const r = Math.floor(148 + tone * 26);
      const g = Math.floor(153 + tone * 24);
      const b = Math.floor(158 + tone * 22);
      pctx.fillStyle = `rgb(${r},${g},${b})`;
      pctx.fillRect(x + 2, y + 2, block - 4, block - 4);
      pbctx.fillStyle = `rgb(${Math.floor(165 + tone * 30)},${Math.floor(165 + tone * 30)},${Math.floor(165 + tone * 30)})`;
      pbctx.fillRect(x + 2, y + 2, block - 4, block - 4);
    }
  }
  const paver = new THREE.CanvasTexture(paverCanvas);
  paver.colorSpace = THREE.SRGBColorSpace;
  paver.wrapS = paver.wrapT = THREE.RepeatWrapping;
  paver.repeat.set(6, 5);
  paver.anisotropy = aniso;

  const paverBump = new THREE.CanvasTexture(paverBumpCanvas);
  paverBump.wrapS = paverBump.wrapT = THREE.RepeatWrapping;
  paverBump.repeat.set(6, 5);
  paverBump.anisotropy = aniso;

  // 6. Realistic Brushed Asphalt Texture + linear bump
  const aspCanvas = document.createElement('canvas');
  aspCanvas.width = 256;
  aspCanvas.height = 256;
  const actx = aspCanvas.getContext('2d')!;
  const aspBumpCanvas = document.createElement('canvas');
  aspBumpCanvas.width = 256;
  aspBumpCanvas.height = 256;
  const abctx = aspBumpCanvas.getContext('2d')!;
  actx.fillStyle = '#363b42';
  actx.fillRect(0, 0, 256, 256);
  abctx.fillStyle = '#787878';
  abctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6500; i++) {
    const x = Math.floor(hash2d(i, 1, 89) * 256);
    const y = Math.floor(hash2d(i, 2, 89) * 256);
    const n = hash2d(i, 3, 89);
    const shade = Math.floor(38 + n * 38);
    actx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
    actx.fillRect(x, y, 2, 2);
    const bv = Math.floor(85 + n * 95);
    abctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    abctx.fillRect(x, y, 2, 2);
  }
  const asphalt = new THREE.CanvasTexture(aspCanvas);
  asphalt.colorSpace = THREE.SRGBColorSpace;
  asphalt.wrapS = asphalt.wrapT = THREE.RepeatWrapping;
  asphalt.repeat.set(16, 2);
  asphalt.anisotropy = aniso;

  const asphaltBump = new THREE.CanvasTexture(aspBumpCanvas);
  asphaltBump.wrapS = asphaltBump.wrapT = THREE.RepeatWrapping;
  asphaltBump.repeat.set(16, 2);
  asphaltBump.anisotropy = aniso;

  // 7. Teak / Architectural Timber Plank Texture + linear grain bump
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 256;
  woodCanvas.height = 256;
  const wctx = woodCanvas.getContext('2d')!;
  const woodBumpCanvas = document.createElement('canvas');
  woodBumpCanvas.width = 256;
  woodBumpCanvas.height = 256;
  const wbctx = woodBumpCanvas.getContext('2d')!;
  wctx.fillStyle = '#8b4a1d';
  wctx.fillRect(0, 0, 256, 256);
  wbctx.fillStyle = '#808080';
  wbctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const wave = Math.sin(y * 0.22) * 8 + hash2d(y, 1, 97) * 14;
    const r = Math.min(255, Math.max(0, Math.floor(132 + wave)));
    const g = Math.min(255, Math.max(0, Math.floor(72 + wave * 0.6)));
    const b = Math.min(255, Math.max(0, Math.floor(32 + wave * 0.35)));
    wctx.fillStyle = `rgb(${r},${g},${b})`;
    wctx.fillRect(0, y, 256, 2);
    const bv = Math.floor(120 + wave * 1.6);
    wbctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    wbctx.fillRect(0, y, 256, 2);
  }
  // Subtle plank seams
  wctx.fillStyle = '#4e270c';
  wbctx.fillStyle = '#383838';
  for (let py = 0; py < 256; py += 64) {
    wctx.fillRect(0, py, 256, 2);
    wbctx.fillRect(0, py, 256, 2);
  }
  const wood = new THREE.CanvasTexture(woodCanvas);
  wood.colorSpace = THREE.SRGBColorSpace;
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
  wood.anisotropy = aniso;

  const woodBump = new THREE.CanvasTexture(woodBumpCanvas);
  woodBump.wrapS = woodBump.wrapT = THREE.RepeatWrapping;
  woodBump.anisotropy = aniso;

  // 8. Soft Radial Contact Shadow / AO Skirt Texture (for building & tree grounding)
  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = 256;
  aoCanvas.height = 256;
  const aoctx = aoCanvas.getContext('2d')!;
  const aoGrad = aoctx.createRadialGradient(128, 128, 22, 128, 128, 124);
  aoGrad.addColorStop(0, 'rgba(12, 16, 24, 0.56)');
  aoGrad.addColorStop(0.55, 'rgba(12, 16, 24, 0.28)');
  aoGrad.addColorStop(1, 'rgba(12, 16, 24, 0)');
  aoctx.fillStyle = aoGrad;
  aoctx.fillRect(0, 0, 256, 256);
  const contactAo = new THREE.CanvasTexture(aoCanvas);
  contactAo.colorSpace = THREE.SRGBColorSpace;

  return {
    grass,
    grassBump,
    brick,
    plasterBump,
    concreteBump,
    concreteRough,
    paver,
    paverBump,
    asphalt,
    asphaltBump,
    wood,
    woodBump,
    contactAo,
    maxAnisotropy: aniso,
  };
}

export function createSignboardTexture(
  title: string,
  subtitle: string,
  theme: 'hospital' | 'industrial' | 'apartment' = 'industrial',
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const palette =
    theme === 'hospital'
      ? { bg: '#0F172A', accent: '#14B8A6', badge: '#0D9488', text: '#F8FAFC', sub: '#99F6E4' }
      : theme === 'apartment'
        ? { bg: '#1E1B4B', accent: '#F59E0B', badge: '#D97706', text: '#FFFFFF', sub: '#FDE68A' }
        : { bg: '#0B132B', accent: '#38BDF8', badge: '#0284C7', text: '#F8FAFC', sub: '#BAE6FD' };

  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, 512, 128);

  // Outer trim & subtle brushed border
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 5;
  ctx.strokeRect(5, 5, 502, 118);

  // Left crest badge
  ctx.fillStyle = palette.badge;
  ctx.fillRect(16, 18, 76, 92);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 22, 68, 84);

  ctx.fillStyle = '#FFFFFF';
  if (theme === 'hospital') {
    // Medical cross emblem
    ctx.fillRect(46, 36, 16, 56);
    ctx.fillRect(26, 56, 56, 16);
  } else if (theme === 'apartment') {
    // Stylized residential skyline
    ctx.fillRect(30, 52, 14, 42);
    ctx.fillRect(47, 36, 16, 58);
    ctx.fillRect(66, 48, 12, 46);
  } else {
    // Industrial sawtooth plant crest
    ctx.beginPath();
    ctx.moveTo(26, 92);
    ctx.lineTo(26, 44);
    ctx.lineTo(44, 58);
    ctx.lineTo(44, 44);
    ctx.lineTo(62, 58);
    ctx.lineTo(62, 44);
    ctx.lineTo(80, 58);
    ctx.lineTo(80, 92);
    ctx.closePath();
    ctx.fill();
  }

  const cleanTitle = (title || 'BUILDBIM PROJECT').toUpperCase().slice(0, 34);
  const cleanSub = (subtitle || 'COMMERCIAL CAMPUS').toUpperCase().slice(0, 44);

  ctx.fillStyle = palette.text;
  ctx.textBaseline = 'middle';
  ctx.font = cleanTitle.length > 22 ? '700 24px sans-serif' : '700 30px sans-serif';
  ctx.fillText(cleanTitle, 110, 48);

  ctx.fillStyle = palette.sub;
  ctx.font = '600 16px sans-serif';
  ctx.fillText(cleanSub, 110, 88);

  // Bottom illumination strip
  ctx.fillStyle = palette.accent;
  ctx.fillRect(110, 108, 384, 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  return tex;
}

function tagBimTree(root: THREE.Object3D, bimId: string) {
  root.userData.bimId = bimId;
  root.traverse((obj) => {
    obj.userData.bimId = bimId;
    if ((obj as THREE.Mesh).isMesh) {
      obj.layers.enable(1); // Raycast layer 1
    }
  });
}

export interface FloorPortal {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

interface WallPiece {
  sCenter: number;
  sLen: number;
  yCenter: number;
  yLen: number;
  atBottom: boolean;
  atTop: boolean;
}

function computeWallPieces(
  el: BimElement,
  portals: FloorPortal[]
): { spanX: boolean; thick: number; wallLen: number; pieces: WallPiece[] } {
  const [w, h, d] = el.dimensions;
  const spanX = w >= d;
  const wallLen = spanX ? w : d;
  const thick = spanX ? d : w;
  const cx = el.position[0];
  const wy0 = el.position[1];
  const wy1 = wy0 + h;
  const cz = el.position[2];

  const sCenterWorld = spanX ? cx : cz;
  const pCenterWorld = spanX ? cz : cx;
  const sMin = sCenterWorld - wallLen / 2;
  const sMax = sCenterWorld + wallLen / 2;

  const rects: Array<{ a: number; b: number; yA: number; yB: number }> = [];
  for (const p of portals) {
    // Only carve openings along nearly axis-aligned wall planes
    const pMinPerp = spanX ? p.minZ : p.minX;
    const pMaxPerp = spanX ? p.maxZ : p.maxX;
    if (pMaxPerp < pCenterWorld - thick / 2 - 0.38 || pMinPerp > pCenterWorld + thick / 2 + 0.38) {
      continue;
    }
    const rawA = spanX ? p.minX : p.minZ;
    const rawB = spanX ? p.maxX : p.maxZ;
    // Leave 2cm frame seat inside wall opening so door/window jambs meet masonry seamlessly
    const insetA = rawA + 0.02;
    const insetB = rawB - 0.02;
    if (insetB <= insetA + 0.08) continue;
    const a = Math.max(sMin, insetA);
    const b = Math.min(sMax, insetB);
    if (b - a < 0.08) continue;

    const yA = Math.max(wy0, p.minY + 0.02);
    const yB = Math.min(wy1, p.maxY - 0.02);
    if (yB - yA < 0.08) continue;

    rects.push({ a, b, yA, yB });
  }

  if (rects.length === 0) {
    return {
      spanX,
      thick,
      wallLen,
      pieces: [
        {
          sCenter: 0,
          sLen: wallLen,
          yCenter: h / 2,
          yLen: h,
          atBottom: true,
          atTop: true,
        },
      ],
    };
  }

  const cutsSet = new Set<number>([sMin, sMax]);
  for (const r of rects) {
    cutsSet.add(Number(r.a.toFixed(4)));
    cutsSet.add(Number(r.b.toFixed(4)));
  }
  const cuts = Array.from(cutsSet).sort((x, y) => x - y);

  const pieces: WallPiece[] = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const segA = cuts[i];
    const segB = cuts[i + 1];
    if (segB - segA < 0.04) continue;
    const midS = (segA + segB) / 2;

    let ySpans: Array<[number, number]> = [[wy0, wy1]];
    for (const r of rects) {
      if (midS >= r.a && midS <= r.b) {
        const next: Array<[number, number]> = [];
        for (const [ya, yb] of ySpans) {
          if (r.yB <= ya || r.yA >= yb) {
            next.push([ya, yb]);
          } else {
            if (r.yA > ya + 0.03) next.push([ya, r.yA]);
            if (r.yB < yb - 0.03) next.push([r.yB, yb]);
          }
        }
        ySpans = next;
      }
    }

    for (const [ya, yb] of ySpans) {
      if (yb - ya < 0.03) continue;
      pieces.push({
        sCenter: midS - sCenterWorld,
        sLen: segB - segA,
        yCenter: (ya + yb) / 2 - wy0,
        yLen: yb - ya,
        atBottom: ya <= wy0 + 0.03,
        atTop: yb >= wy1 - 0.03,
      });
    }
  }

  return { spanX, thick, wallLen, pieces };
}

export function buildBimElementMesh(
  el: BimElement,
  textures: ProceduralTextures,
  isSoftwareGl: boolean,
  isSelected: boolean,
  xrayStructural: boolean,
  clippingPlanes: THREE.Plane[],
  walkMode = false,
  floorPortals: FloorPortal[] = [],
  nightMode = false,
  options: {
    interiorTier?: DesignPackageTier;
    exteriorTier?: DesignPackageTier;
    deviceState?: InteractiveDeviceState;
    animHandles?: SceneDeviceAnimHandles;
    windowEmissiveIntensity?: number;
    showcaseTextures?: ShowcaseTexturesBundle;
  } = {}
): THREE.Group {
  const group = new THREE.Group();
  const [w, h, d] = el.dimensions;
  const interiorTier: DesignPackageTier = options.interiorTier ?? 'Normal';
  const exteriorTier: DesignPackageTier = options.exteriorTier ?? 'Normal';
  const dev = options.deviceState ?? DEFAULT_DEVICE_STATE;
  const handles = options.animHandles;
  const litIntensity = (nightVal: number, dayVal: number) =>
    dev.lightsOn ? (nightMode ? nightVal : dayVal) : 0;
  const glassMatFromTier = (
    tier: DesignPackageTier,
    planes: THREE.Plane[],
    _softGl: boolean
  ) =>
    new THREE.MeshPhysicalMaterial({
      color: tier === 'Ultra' ? '#BAE6FD' : '#E0F2FE',
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: 0.48,
      clippingPlanes: planes,
    });

  const windowEmissive = options.windowEmissiveIntensity ?? (nightMode ? 0.92 : 0);
  const makeMat = (
    color: string,
    opts: {
      roughness?: number;
      metalness?: number;
      transparent?: boolean;
      opacity?: number;
      depthWrite?: boolean;
      bumpMap?: THREE.Texture;
      bumpScale?: number;
      roughnessMap?: THREE.Texture;
      map?: THREE.Texture;
      emissive?: string;
      emissiveIntensity?: number;
      envMapIntensity?: number;
    } = {}
  ) => {
    const params: THREE.MeshStandardMaterialParameters = {
      color: opts.map ? 0xffffff : new THREE.Color(color),
      roughness: opts.roughness ?? 0.72,
      metalness: opts.metalness ?? 0.05,
      transparent: opts.transparent ?? false,
      opacity: opts.opacity ?? 1.0,
      envMapIntensity: opts.envMapIntensity ?? 0.85,
      ...(opts.depthWrite !== undefined ? { depthWrite: opts.depthWrite } : {}),
      emissive: isSelected
        ? new THREE.Color('#2563EB')
        : opts.emissive
          ? new THREE.Color(opts.emissive)
          : new THREE.Color(0x000000),
      emissiveIntensity: isSelected ? 0.28 : opts.emissive ? (opts.emissiveIntensity ?? 0.35) : 0,
      clippingPlanes,
      clipShadows: !isSoftwareGl,
    };
    if (opts.bumpMap) {
      params.bumpMap = opts.bumpMap;
      params.bumpScale = opts.bumpScale ?? 0.015;
    }
    if (opts.roughnessMap) {
      params.roughnessMap = opts.roughnessMap;
    }
    if (opts.map) {
      params.map = opts.map;
    }
    return new THREE.MeshStandardMaterial(params);
  };

  const addBox = (
    bw: number,
    bh: number,
    bd: number,
    px: number,
    py: number,
    pz: number,
    mat: THREE.Material,
    castShadow = true
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
    mesh.position.set(px, py, pz);
    mesh.castShadow = !isSoftwareGl && castShadow;
    mesh.receiveShadow = !isSoftwareGl;
    group.add(mesh);
    return mesh;
  };

  // Helper: creates a vertical curved wall/glass ribbon extruded along a 2D curve in XZ
  const buildCurvedRibbonGeo = (
    curvePts: THREE.Vector3[],
    yBottom: number,
    yTop: number,
    thickness: number
  ): THREE.BufferGeometry => {
    const n = curvePts.length;
    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];
    const halfT = thickness / 2;

    const pushVert = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
      positions.push(x, y, z);
      normals.push(nx, ny, nz);
    };

    for (let i = 0; i < n; i++) {
      const p = curvePts[i];
      const prev = curvePts[Math.max(0, i - 1)];
      const next = curvePts[Math.min(n - 1, i + 1)];
      const tx = next.x - prev.x;
      const tz = next.z - prev.z;
      const len = Math.max(0.0001, Math.hypot(tx, tz));
      // Outward normal perpendicular to tangent in XZ
      const nx = tz / len;
      const nz = -tx / len;

      // 0: outer bottom, 1: outer top, 2: inner bottom, 3: inner top
      pushVert(p.x + nx * halfT, yBottom, p.z + nz * halfT, nx, 0, nz);
      pushVert(p.x + nx * halfT, yTop, p.z + nz * halfT, nx, 0, nz);
      pushVert(p.x - nx * halfT, yBottom, p.z - nz * halfT, -nx, 0, -nz);
      pushVert(p.x - nx * halfT, yTop, p.z - nz * halfT, -nx, 0, -nz);
    }

    for (let i = 0; i < n - 1; i++) {
      const a = i * 4;
      const b = (i + 1) * 4;
      // Outer face
      indices.push(a + 0, a + 1, b + 1, a + 0, b + 1, b + 0);
      // Inner face
      indices.push(a + 2, b + 3, a + 3, a + 2, b + 2, b + 3);
      // Top cap
      indices.push(a + 1, a + 3, b + 3, a + 1, b + 3, b + 1);
      // Bottom cap
      indices.push(a + 2, a + 0, b + 0, a + 2, b + 0, b + 2);
    }

    // End caps
    const last = (n - 1) * 4;
    indices.push(0, 2, 3, 0, 3, 1);
    indices.push(last + 2, last + 0, last + 1, last + 2, last + 1, last + 3);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  // Helper: rounded-rectangle / stadium 2D shape extruded upward along Y
  const buildRoundedExtrudeY = (bw: number, bh: number, bd: number, radius: number, bevel = 0.015) => {
    const r = Math.min(radius, bw * 0.48, bd * 0.48);
    const hw = bw / 2;
    const hd = bd / 2;
    const s = new THREE.Shape();
    s.moveTo(-hw + r, -hd);
    s.lineTo(hw - r, -hd);
    s.quadraticCurveTo(hw, -hd, hw, -hd + r);
    s.lineTo(hw, hd - r);
    s.quadraticCurveTo(hw, hd, hw - r, hd);
    s.lineTo(-hw + r, hd);
    s.quadraticCurveTo(-hw, hd, -hw, hd - r);
    s.lineTo(-hw, -hd + r);
    s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: Math.max(0.02, bh - bevel * 2),
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      curveSegments: 14,
    });
    geo.rotateX(Math.PI / 2);
    geo.translate(0, bh - bevel, 0);
    return geo;
  };

  // Route-based MEP geometry (Pipes, Conduits, Ducts)
  if (el.routePoints && el.routePoints.length >= 2) {
    const pts = el.routePoints.map(
      ([rx, ry, rz]) => new THREE.Vector3(rx - el.position[0], ry - el.position[1], rz - el.position[2])
    );
    const isDuct = el.category === 'duct';
    const radius = isDuct ? 0.12 : Math.max(0.02, (el.diameterMm ?? 40) / 1400);
    const mat = makeMat(el.color, {
      roughness: isDuct ? 0.32 : 0.4,
      metalness: isDuct ? 0.78 : 0.15,
    });

    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const segVec = new THREE.Vector3().subVectors(b, a);
      const len = segVec.length();
      if (len < 0.01) continue;
      const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);

      if (isDuct) {
        const geo = new THREE.BoxGeometry(0.32, 0.2, len + 0.16);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(mid);
        mesh.lookAt(b.clone().add(new THREE.Vector3(0, 0.0001, 0)));
        mesh.castShadow = !isSoftwareGl;
        group.add(mesh);
      } else {
        const geo = new THREE.CylinderGeometry(radius, radius, len, 10);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(mid);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), segVec.clone().normalize());
        mesh.castShadow = !isSoftwareGl;
        group.add(mesh);
      }

      // Elbow / Tee Junction Coupling Collar
      const joint = new THREE.Mesh(
        isDuct ? new THREE.BoxGeometry(0.34, 0.22, 0.34) : new THREE.SphereGeometry(radius * 1.45, 10, 10),
        mat
      );
      joint.position.copy(a);
      group.add(joint);

      if (!isDuct && i > 1) {
        const collarMat = makeMat(el.category === 'pipe_supply' ? '#D97706' : el.category === 'conduit' ? '#475569' : '#CBD5E1', {
          roughness: 0.28,
          metalness: 0.72,
        });
        const collar = new THREE.Mesh(
          new THREE.CylinderGeometry(radius * 1.42, radius * 1.42, radius * 2.8, 10),
          collarMat
        );
        collar.position.copy(a);
        collar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), segVec.clone().normalize());
        group.add(collar);
      }
    }
    group.position.set(el.position[0], el.position[1], el.position[2]);
    tagBimTree(group, el.bimId);
    return group;
  }

  // Dispatch v3 Showcase assemblies (under-stair ideas, sit-out/grill, waterproofing, photo frames, play area)
  if (
    options.showcaseTextures &&
    buildShowcaseFeatureGroup(el, group, options.showcaseTextures, clippingPlanes)
  ) {
    group.position.set(el.position[0], el.position[1], el.position[2]);
    group.rotation.y = el.rotationY;
    tagBimTree(group, el.bimId);
    return group;
  }

  // Category-specific Multi-part Procedural BIM Geometry
  switch (el.category) {
    case 'excavation': {
      const mat = makeMat(el.color, { roughness: 0.95, transparent: true, opacity: 0.38 });
      addBox(w, h, d, 0, h / 2, 0, mat, false);
      break;
    }

    case 'rebar_cage': {
      const steelMat = makeMat('#DC2626', { roughness: 0.35, metalness: 0.85 });
      const barR = 0.012;
      if (el.shapeProfile === 'cylindrical') {
        const cageR = Math.max(0.08, Math.min(w, d) / 2 - 0.01);
        const nBars = el.rebarSpec?.mainBarCount ?? 6;
        for (let b = 0; b < nBars; b++) {
          const ang = (b / nBars) * Math.PI * 2;
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(barR, barR, h, 6), steelMat);
          bar.position.set(Math.cos(ang) * cageR, h / 2, Math.sin(ang) * cageR);
          group.add(bar);
        }
        const ringMat = new THREE.MeshStandardMaterial({
          color: '#B91C1C',
          roughness: 0.38,
          metalness: 0.78,
          clippingPlanes,
        });
        const tieCount = Math.max(6, Math.min(28, Math.floor(h / 0.22)));
        for (let t = 0; t < tieCount; t++) {
          const ty = (h * (t + 0.5)) / tieCount;
          const ring = new THREE.Mesh(new THREE.TorusGeometry(cageR + 0.012, 0.008, 6, 18), ringMat);
          ring.rotation.x = Math.PI / 2;
          ring.position.set(0, ty, 0);
          group.add(ring);
        }
        break;
      }
      // 4 corner longitudinal bars + 2 intermediate
      const offsets = [
        [-w / 2 + 0.02, -d / 2 + 0.02],
        [w / 2 - 0.02, -d / 2 + 0.02],
        [-w / 2 + 0.02, d / 2 - 0.02],
        [w / 2 - 0.02, d / 2 - 0.02],
      ];
      if (w >= h && w >= d) {
        // Horizontal beam rebar cage
        for (const [oy, oz] of [
          [-h / 2 + 0.02, -d / 2 + 0.02],
          [h / 2 - 0.02, -d / 2 + 0.02],
          [-h / 2 + 0.02, d / 2 - 0.02],
          [h / 2 - 0.02, d / 2 - 0.02],
        ]) {
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(barR, barR, w, 6), steelMat);
          bar.rotation.z = Math.PI / 2;
          bar.position.set(0, h / 2 + oy, oz);
          group.add(bar);
        }
        const stCount = Math.max(4, Math.min(18, Math.floor(w / 0.3)));
        for (let s = 0; s < stCount; s++) {
          const sx = -w / 2 + (w * (s + 0.5)) / stCount;
          const st = new THREE.Mesh(
            new THREE.BoxGeometry(0.014, h * 0.9, d * 0.9),
            new THREE.MeshBasicMaterial({ color: '#B91C1C', wireframe: true })
          );
          st.position.set(sx, h / 2, 0);
          group.add(st);
        }
      } else {
        // Vertical column / footing rebar cage
        for (const [ox, oz] of offsets) {
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(barR, barR, h, 6), steelMat);
          bar.position.set(ox, h / 2, oz);
          group.add(bar);
        }
        const tieCount = Math.max(3, Math.min(16, Math.floor(h / 0.25)));
        for (let t = 0; t < tieCount; t++) {
          const ty = (h * (t + 0.5)) / tieCount;
          const tie = new THREE.Mesh(
            new THREE.BoxGeometry(w * 0.92, 0.012, d * 0.92),
            new THREE.MeshBasicMaterial({ color: '#B91C1C', wireframe: true })
          );
          tie.position.set(0, ty, 0);
          group.add(tie);
        }
      }
      break;
    }

    case 'door': {
      const spanX = w >= d;
      const leafW = spanX ? w : d;
      const thick = spanX ? d : w;
      const frameMat = makeMat('#451A03', { roughness: 0.42, map: textures.wood, bumpMap: textures.woodBump, bumpScale: 0.012 });
      const leafMat = makeMat(el.color, { roughness: 0.36, map: textures.wood, bumpMap: textures.woodBump, bumpScale: 0.015 });
      const brassMat = makeMat('#F59E0B', { roughness: 0.18, metalness: 0.92, envMapIntensity: 1.35 });
      const swingAngle = walkMode ? Math.PI * 0.42 : 0;

      if (spanX) {
        addBox(0.08, h, thick + 0.04, -leafW / 2 + 0.04, h / 2, 0, frameMat);
        addBox(0.08, h, thick + 0.04, leafW / 2 - 0.04, h / 2, 0, frameMat);
        addBox(leafW, 0.08, thick + 0.04, 0, h - 0.04, 0, frameMat);

        const pivot = new THREE.Group();
        pivot.position.set(-leafW / 2 + 0.08, 0, 0);
        pivot.rotation.y = swingAngle;
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW - 0.14, h - 0.08, 0.05), leafMat);
        leaf.position.set((leafW - 0.14) / 2, h / 2 - 0.04, 0);
        leaf.castShadow = !isSoftwareGl;
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.1), brassMat);
        handle.position.set(leafW - 0.24, 1.0, 0);
        pivot.add(leaf, handle);
        group.add(pivot);
      } else {
        addBox(thick + 0.04, h, 0.08, 0, h / 2, -leafW / 2 + 0.04, frameMat);
        addBox(thick + 0.04, h, 0.08, 0, h / 2, leafW / 2 - 0.04, frameMat);
        addBox(thick + 0.04, 0.08, leafW, 0, h - 0.04, 0, frameMat);

        const pivot = new THREE.Group();
        pivot.position.set(0, 0, -leafW / 2 + 0.08);
        pivot.rotation.y = -swingAngle;
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.05, h - 0.08, leafW - 0.14), leafMat);
        leaf.position.set(0, h / 2 - 0.04, (leafW - 0.14) / 2);
        leaf.castShadow = !isSoftwareGl;
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.04), brassMat);
        handle.position.set(0, 1.0, leafW - 0.24);
        pivot.add(leaf, handle);
        group.add(pivot);
      }
      break;
    }

    case 'window': {
      const spanX = w >= d;
      const winW = spanX ? w : d;
      const thick = spanX ? d : w;
      const frameMat = makeMat(el.secondaryColor || '#E2E8F0', { roughness: 0.28, metalness: 0.35, envMapIntensity: 1.15 });
      const warmGlow = windowEmissive > 0.05;
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: warmGlow ? '#FDE68A' : '#8AD3F5',
        roughness: 0.05,
        metalness: 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        reflectivity: 0.95,
        envMapIntensity: 1.55,
        transparent: true,
        opacity: isSoftwareGl ? 0.58 : 0.46,
        transmission: isSoftwareGl ? 0 : 0.58,
        emissive: new THREE.Color(warmGlow ? '#F59E0B' : '#000000'),
        emissiveIntensity: warmGlow ? windowEmissive : 0,
        clippingPlanes,
      });
      if (spanX) {
        addBox(winW, 0.06, thick + 0.04, 0, 0.03, 0, frameMat);
        addBox(winW, 0.06, thick + 0.04, 0, h - 0.03, 0, frameMat);
        addBox(0.06, h, thick + 0.04, -winW / 2 + 0.03, h / 2, 0, frameMat);
        addBox(0.06, h, thick + 0.04, winW / 2 - 0.03, h / 2, 0, frameMat);
        addBox(0.04, h - 0.1, thick * 0.7, 0, h / 2, 0, frameMat);
        addBox(winW - 0.1, h - 0.1, 0.02, 0, h / 2, 0, glassMat, false);
      } else {
        addBox(thick + 0.04, 0.06, winW, 0, 0.03, 0, frameMat);
        addBox(thick + 0.04, 0.06, winW, 0, h - 0.03, 0, frameMat);
        addBox(thick + 0.04, h, 0.06, 0, h / 2, -winW / 2 + 0.03, frameMat);
        addBox(thick + 0.04, h, 0.06, 0, h / 2, winW / 2 - 0.03, frameMat);
        addBox(thick * 0.7, h - 0.1, 0.04, 0, h / 2, 0, frameMat);
        addBox(0.02, h - 0.1, winW - 0.1, 0, h / 2, 0, glassMat, false);
      }
      break;
    }

    case 'stair': {
      const concreteMat = makeMat(el.color, { roughness: 0.48, bumpMap: textures.concreteBump });
      const treadCapMat = makeMat(
        interiorTier === 'Ultra' ? '#0F172A' : interiorTier === 'Premium' ? '#1E293B' : '#334155',
        { roughness: interiorTier === 'Normal' ? 0.42 : 0.24, metalness: interiorTier === 'Ultra' ? 0.22 : 0.14 }
      );
      const isElite = interiorTier === 'Premium' || interiorTier === 'Ultra';
      const railPostMat = makeMat(
        interiorTier === 'Ultra' ? '#D4AF37' : interiorTier === 'Premium' ? '#E2E8F0' : '#334155',
        { roughness: interiorTier === 'Normal' ? 0.35 : 0.16, metalness: interiorTier === 'Normal' ? 0.72 : 0.92 }
      );
      const topCapMat = makeMat(
        interiorTier === 'Ultra' ? '#450A0A' : interiorTier === 'Premium' ? '#7C2D12' : '#334155',
        {
          roughness: interiorTier === 'Normal' ? 0.35 : 0.32,
          metalness: interiorTier === 'Normal' ? 0.72 : 0.08,
          map: interiorTier === 'Normal' ? undefined : textures.wood,
        }
      );
      const stairGlassMat = new THREE.MeshPhysicalMaterial({
        color: interiorTier === 'Ultra' ? '#475569' : '#BAE6FD',
        roughness: 0.08,
        metalness: 0.08,
        transparent: true,
        opacity: interiorTier === 'Ultra' ? 0.46 : 0.36,
        side: THREE.DoubleSide,
        clippingPlanes,
      });
      const stairLedMat = makeMat('#FDE68A', {
        roughness: 0.18,
        emissive: '#FDE68A',
        emissiveIntensity: litIntensity(1.8, 1.1),
      });

      // Dog-legged two-flight monolithic RCC staircase with inclined waist slabs underneath every step
      const gapW = Math.min(0.16, Math.max(0.1, w * 0.065));
      const flightW = Math.max(0.55, (w - gapW) / 2);
      const landingD = Math.min(1.05, Math.max(0.72, d * 0.34));
      const runD = Math.max(0.6, d - landingD);
      const zStart = d / 2;
      const zEnd = -d / 2 + landingD;
      const nSteps = 8;
      const halfH = h * 0.5;
      const riser = halfH / nSteps;
      const tread = runD / nSteps;
      const waistT = 0.16;
      const alpha1 = Math.atan2(halfH, runD);
      const vertT = Math.min(riser * 1.9, waistT / Math.max(0.45, Math.cos(alpha1)));
      const landingThick = Math.max(0.16, Math.min(0.22, vertT));

      const f1X = -w / 2 + flightW / 2;
      const f2X = w / 2 - flightW / 2;

      const buildFlightMesh = (shape: THREE.Shape, xPos: number) => {
        const geo = new THREE.ExtrudeGeometry(shape, { depth: flightW, bevelEnabled: false });
        geo.translate(0, 0, -flightW / 2);
        geo.rotateY(-Math.PI / 2);
        const mesh = new THREE.Mesh(geo, concreteMat);
        mesh.position.set(xPos, 0, 0);
        mesh.castShadow = !isSoftwareGl;
        mesh.receiveShadow = !isSoftwareGl;
        group.add(mesh);
      };

      const f1Shape = new THREE.Shape();
      f1Shape.moveTo(zStart, 0);
      for (let s = 0; s < nSteps; s++) {
        const zCurr = zStart - s * tread;
        const zNext = zStart - (s + 1) * tread;
        const yTop = (s + 1) * riser;
        f1Shape.lineTo(zCurr, yTop);
        f1Shape.lineTo(zNext, yTop);
      }
      const zToe = zStart - Math.min(runD * 0.45, (vertT * runD) / Math.max(0.2, halfH));
      f1Shape.lineTo(zEnd, Math.max(0.05, halfH - vertT));
      f1Shape.lineTo(zToe, 0);
      f1Shape.closePath();
      buildFlightMesh(f1Shape, f1X);

      for (let s = 0; s < nSteps; s++) {
        const zCenter = zStart - (s + 0.5) * tread - 0.008;
        const yCap = (s + 1) * riser + 0.012;
        addBox(flightW + 0.015, 0.024, tread + 0.02, f1X, yCap, zCenter, treadCapMat, false);
        if (interiorTier === 'Ultra') {
          addBox(flightW * 0.92, 0.008, 0.02, f1X, yCap - 0.012, zCenter + tread * 0.44, stairLedMat, false);
        } else if (interiorTier === 'Premium') {
          addBox(flightW * 0.95, 0.008, 0.015, f1X, yCap + 0.012, zCenter + tread * 0.44, railPostMat, false);
        }
      }

      const landCenterZ = (-d / 2 + zEnd) / 2;
      if (el.shapeProfile === 'rounded') {
        const landGeo = buildRoundedExtrudeY(w, landingThick, landingD, 0.28, 0.01);
        const landMesh = new THREE.Mesh(landGeo, concreteMat);
        landMesh.position.set(0, halfH - landingThick, landCenterZ);
        landMesh.castShadow = !isSoftwareGl;
        landMesh.receiveShadow = !isSoftwareGl;
        group.add(landMesh);
      } else {
        addBox(w, landingThick, landingD, 0, halfH - landingThick / 2, landCenterZ, concreteMat);
      }
      addBox(w, 0.022, landingD, 0, halfH + 0.011, landCenterZ, treadCapMat, false);
      addBox(w + 0.04, 0.22, 0.22, 0, halfH - landingThick - 0.11, zEnd + 0.05, concreteMat);

      const f2Shape = new THREE.Shape();
      f2Shape.moveTo(zEnd, halfH);
      for (let s = 0; s < nSteps; s++) {
        const zCurr = zEnd + s * tread;
        const zNext = zEnd + (s + 1) * tread;
        const yTop = halfH + (s + 1) * riser;
        f2Shape.lineTo(zCurr, yTop);
        f2Shape.lineTo(zNext, yTop);
      }
      f2Shape.lineTo(zStart, Math.max(halfH, h - vertT));
      f2Shape.lineTo(zEnd, Math.max(0.05, halfH - vertT));
      f2Shape.closePath();
      buildFlightMesh(f2Shape, f2X);

      for (let s = 0; s < nSteps; s++) {
        const zCenter = zEnd + (s + 0.5) * tread + 0.008;
        const yTop = halfH + (s + 1) * riser;
        const capH = s === nSteps - 1 ? 0.008 : 0.024;
        const yCap = s === nSteps - 1 ? h + 0.004 : yTop + 0.012;
        addBox(flightW + 0.015, capH, tread + 0.02, f2X, yCap, zCenter, treadCapMat, false);
        if (interiorTier === 'Ultra' && s < nSteps - 1) {
          addBox(flightW * 0.92, 0.008, 0.02, f2X, yCap - 0.012, zCenter - tread * 0.44, stairLedMat, false);
        }
      }

      // Architectural Balusters, Toughened Glass Panels (Premium/Ultra) & Sculpted Handrails
      const railH = 0.9;
      const inner1X = f1X + flightW / 2 - 0.03;
      const inner2X = f2X - flightW / 2 + 0.03;
      const postSamples = [0, 2, 4, 6, 8];
      for (const idx of postSamples) {
        const frac = idx / nSteps;
        const pz1 = zStart - frac * runD;
        const py1 = frac * halfH;
        const postGeo1 = isElite
          ? new THREE.CylinderGeometry(0.018, 0.02, railH, 10)
          : new THREE.BoxGeometry(0.032, railH, 0.032);
        const post1 = new THREE.Mesh(postGeo1, railPostMat);
        post1.position.set(inner1X, py1 + railH / 2, pz1);
        group.add(post1);

        const pz2 = zEnd + frac * runD;
        const py2 = halfH + frac * halfH;
        const post2 = new THREE.Mesh(postGeo1, railPostMat);
        post2.position.set(inner2X, py2 + railH / 2, pz2);
        group.add(post2);
      }

      const addRailSegment = (p1: THREE.Vector3, p2: THREE.Vector3, radius: number, useCapMat = true) => {
        const dir = new THREE.Vector3().subVectors(p2, p1);
        const len = dir.length();
        if (len < 0.02) return;
        const barMat = useCapMat ? topCapMat : railPostMat;
        const barGeo = useCapMat && isElite
          ? new THREE.BoxGeometry(radius * 2.4, radius * 1.4, len)
          : new THREE.CylinderGeometry(radius, radius, len, 10);
        const bar = new THREE.Mesh(barGeo, barMat);
        bar.position.addVectors(p1, p2).multiplyScalar(0.5);
        if (useCapMat && isElite) {
          bar.lookAt(p2);
        } else {
          bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
        }
        group.add(bar);
        if (!isElite || !useCapMat) {
          const joint = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.18, 8, 8), barMat);
          joint.position.copy(p2);
          group.add(joint);
        }
        if (interiorTier === 'Ultra' && useCapMat) {
          const ledBar = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, len, 6), stairLedMat);
          ledBar.position.addVectors(p1, p2).multiplyScalar(0.5);
          ledBar.position.y -= 0.024;
          ledBar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
          group.add(ledBar);
        }
      };

      const addSlopedGlassQuad = (p1: THREE.Vector3, p2: THREE.Vector3, heightDown: number) => {
        const verts = new Float32Array([
          p1.x, p1.y - heightDown, p1.z,
          p2.x, p2.y - heightDown, p2.z,
          p2.x, p2.y - 0.04, p2.z,
          p1.x, p1.y - heightDown, p1.z,
          p2.x, p2.y - 0.04, p2.z,
          p1.x, p1.y - 0.04, p1.z,
        ]);
        const gGeo = new THREE.BufferGeometry();
        gGeo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
        gGeo.computeVertexNormals();
        group.add(new THREE.Mesh(gGeo, stairGlassMat));
      };

      const innerRailPts = [
        new THREE.Vector3(inner1X, 0.14 + railH, zStart - 0.06),
        new THREE.Vector3(inner1X, halfH + railH, zEnd),
        new THREE.Vector3(inner2X, halfH + railH, zEnd),
        new THREE.Vector3(inner2X, h + railH, zStart - 0.06),
      ];
      for (let i = 0; i < innerRailPts.length - 1; i++) {
        addRailSegment(innerRailPts[i], innerRailPts[i + 1], isElite ? 0.03 : 0.025, true);
        if (isElite) {
          addSlopedGlassQuad(innerRailPts[i], innerRailPts[i + 1], railH - 0.12);
        } else {
          // Mid stainless/steel bar for Normal
          addRailSegment(
            innerRailPts[i].clone().add(new THREE.Vector3(0, -0.38, 0)),
            innerRailPts[i + 1].clone().add(new THREE.Vector3(0, -0.38, 0)),
            0.012,
            false
          );
        }
      }

      if (interiorTier === 'Ultra') {
        for (const np of [innerRailPts[0], innerRailPts[3]]) {
          const finial = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), railPostMat);
          finial.position.set(np.x, np.y + 0.035, np.z);
          group.add(finial);
        }
      }

      const outerRailPts = [
        new THREE.Vector3(-w / 2 + 0.05, 0.14 + railH, zStart - 0.06),
        new THREE.Vector3(-w / 2 + 0.05, halfH + railH, zEnd),
        new THREE.Vector3(-w / 2 + 0.05, halfH + railH, -d / 2 + 0.08),
        new THREE.Vector3(w / 2 - 0.05, halfH + railH, -d / 2 + 0.08),
        new THREE.Vector3(w / 2 - 0.05, halfH + railH, zEnd),
        new THREE.Vector3(w / 2 - 0.05, h + railH, zStart - 0.06),
      ];
      for (let i = 0; i < outerRailPts.length - 1; i++) {
        addRailSegment(outerRailPts[i], outerRailPts[i + 1], isElite ? 0.026 : 0.02, true);
        if (isElite) {
          addSlopedGlassQuad(outerRailPts[i], outerRailPts[i + 1], railH - 0.14);
        }
      }
      break;
    }

    case 'balcony': {
      const slabMat = makeMat(el.color, { roughness: 0.75, bumpMap: textures.concreteBump });
      const isExtElite = exteriorTier === 'Premium' || exteriorTier === 'Ultra';
      const postMat = makeMat(
        exteriorTier === 'Ultra' ? '#D4AF37' : exteriorTier === 'Premium' ? '#E2E8F0' : '#1E293B',
        { roughness: exteriorTier === 'Normal' ? 0.35 : 0.16, metalness: exteriorTier === 'Normal' ? 0.75 : 0.92 }
      );
      const topRailMat = makeMat(
        exteriorTier === 'Ultra' ? '#450A0A' : exteriorTier === 'Premium' ? '#7C2D12' : '#1E293B',
        {
          roughness: exteriorTier === 'Normal' ? 0.25 : 0.32,
          metalness: exteriorTier === 'Normal' ? 0.85 : 0.08,
          map: exteriorTier === 'Normal' ? undefined : textures.wood,
        }
      );
      const glassMat = makeMat(exteriorTier === 'Ultra' ? '#475569' : '#93C5FD', {
        roughness: 0.1,
        transparent: true,
        opacity: exteriorTier === 'Ultra' ? 0.48 : 0.38,
      });
      const balLedMat = makeMat('#FDE68A', {
        roughness: 0.2,
        emissive: '#FDE68A',
        emissiveIntensity: litIntensity(1.6, 0.9),
      });

      if (el.shapeProfile === 'curved_arc') {
        const balShape = new THREE.Shape();
        balShape.moveTo(-w / 2, -d / 2);
        balShape.lineTo(-w / 2, -d * 0.06);
        balShape.bezierCurveTo(-w * 0.34, d * 0.64, w * 0.34, d * 0.64, w / 2, -d * 0.06);
        balShape.lineTo(w / 2, -d / 2);
        balShape.closePath();

        const slabGeo = new THREE.ExtrudeGeometry(balShape, {
          depth: h,
          bevelEnabled: true,
          bevelThickness: 0.015,
          bevelSize: 0.015,
          bevelSegments: 2,
          curveSegments: 24,
        });
        slabGeo.rotateX(Math.PI / 2);
        slabGeo.translate(0, h, 0);
        const slabMesh = new THREE.Mesh(slabGeo, slabMat);
        slabMesh.castShadow = !isSoftwareGl;
        slabMesh.receiveShadow = !isSoftwareGl;
        group.add(slabMesh);

        const railCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-w / 2 + 0.04, h + 0.94, -d / 2 + 0.04),
          new THREE.Vector3(-w / 2 + 0.04, h + 0.94, -d * 0.04),
          new THREE.Vector3(-w * 0.28, h + 0.94, d * 0.36),
          new THREE.Vector3(0, h + 0.94, d * 0.46),
          new THREE.Vector3(w * 0.28, h + 0.94, d * 0.36),
          new THREE.Vector3(w / 2 - 0.04, h + 0.94, -d * 0.04),
          new THREE.Vector3(w / 2 - 0.04, h + 0.94, -d / 2 + 0.04),
        ]);
        const railMesh = new THREE.Mesh(
          new THREE.TubeGeometry(railCurve, 32, isExtElite ? 0.038 : 0.028, 8, false),
          topRailMat
        );
        railMesh.castShadow = !isSoftwareGl;
        group.add(railMesh);

        if (isExtElite) {
          const curvePts = railCurve.getPoints(26).map((p) => new THREE.Vector3(p.x, 0, p.z));
          const glassMesh = new THREE.Mesh(buildCurvedRibbonGeo(curvePts, h + 0.03, h + 0.9, 0.026), glassMat);
          group.add(glassMesh);
          if (exteriorTier === 'Ultra') {
            const ledCurve = new THREE.CatmullRomCurve3(
              railCurve.getPoints(16).map((p) => new THREE.Vector3(p.x, p.y - 0.045, p.z))
            );
            group.add(new THREE.Mesh(new THREE.TubeGeometry(ledCurve, 28, 0.01, 6, false), balLedMat));
          }
        } else {
          // Normal MS painted horizontal rails
          for (const ry of [h + 0.32, h + 0.62]) {
            const midCurve = new THREE.CatmullRomCurve3(
              railCurve.getPoints(12).map((p) => new THREE.Vector3(p.x, ry, p.z))
            );
            group.add(new THREE.Mesh(new THREE.TubeGeometry(midCurve, 24, 0.015, 6, false), postMat));
          }
        }

        const stepT = isExtElite ? 0.2 : 0.166;
        for (let t = 0; t <= 1.001; t += stepT) {
          const pt = railCurve.getPoint(Math.min(1, t));
          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(isExtElite ? 0.022 : 0.02, isExtElite ? 0.024 : 0.02, 0.94, 10),
            postMat
          );
          post.position.set(pt.x, h + 0.47, pt.z);
          group.add(post);
        }
      } else {
        addBox(w, h, d, 0, h / 2, 0, slabMat);
        if (isExtElite) {
          addBox(w, 0.86, 0.03, 0, h + 0.46, d / 2 - 0.04, glassMat, false);
          addBox(0.03, 0.86, d, -w / 2 + 0.04, h + 0.46, 0, glassMat, false);
          addBox(0.03, 0.86, d, w / 2 - 0.04, h + 0.46, 0, glassMat, false);
        } else {
          for (const ry of [h + 0.32, h + 0.62]) {
            addBox(w, 0.025, 0.025, 0, ry, d / 2 - 0.04, postMat, false);
            addBox(0.025, 0.025, d, -w / 2 + 0.04, ry, 0, postMat, false);
            addBox(0.025, 0.025, d, w / 2 - 0.04, ry, 0, postMat, false);
          }
        }
        addBox(w, 0.055, 0.07, 0, h + 0.93, d / 2 - 0.04, topRailMat);
        addBox(0.07, 0.055, d, -w / 2 + 0.04, h + 0.93, 0, topRailMat);
        addBox(0.07, 0.055, d, w / 2 - 0.04, h + 0.93, 0, topRailMat);
        for (const px of [-w / 2 + 0.04, 0, w / 2 - 0.04]) {
          addBox(0.045, 0.93, 0.045, px, h + 0.465, d / 2 - 0.04, postMat);
        }
        if (exteriorTier === 'Ultra') {
          addBox(w - 0.06, 0.015, 0.018, 0, h + 0.885, d / 2 - 0.04, balLedMat, false);
        }
      }
      break;
    }

    case 'sofa': {
      const fabMat = makeMat(el.color, { roughness: 0.88 });
      if (el.shapeProfile === 'rounded') {
        const seatMesh = new THREE.Mesh(buildRoundedExtrudeY(w, h * 0.42, d * 0.78, 0.16, 0.025), fabMat);
        seatMesh.position.set(0, 0.04, -d * 0.08);
        seatMesh.castShadow = !isSoftwareGl;
        const backMesh = new THREE.Mesh(buildRoundedExtrudeY(w, h * 0.56, 0.22, 0.1, 0.02), fabMat);
        backMesh.position.set(0, h * 0.28, -d * 0.38);
        const chaiseMesh = new THREE.Mesh(buildRoundedExtrudeY(w * 0.36, h * 0.42, d * 0.34, 0.14, 0.025), fabMat);
        chaiseMesh.position.set(-w * 0.32, 0.04, d * 0.34);
        group.add(seatMesh, backMesh, chaiseMesh);
      } else {
        addBox(w, h * 0.42, d * 0.78, 0, h * 0.28, -d * 0.08, fabMat);
        addBox(w, h * 0.55, 0.22, 0, h * 0.55, -d * 0.38, fabMat);
        addBox(0.18, h * 0.45, d * 0.78, -w / 2 + 0.09, h * 0.45, -d * 0.08, fabMat);
        addBox(0.18, h * 0.45, d * 0.78, w / 2 - 0.09, h * 0.45, -d * 0.08, fabMat);
        addBox(w * 0.36, h * 0.42, d * 0.32, -w * 0.32, h * 0.28, d * 0.34, fabMat);
      }
      break;
    }

    case 'bed': {
      const woodMat = makeMat(el.color, { roughness: 0.55, map: textures.wood });
      const mattMat = makeMat('#F8FAFC', { roughness: 0.85 });
      const pillowMat = makeMat('#CBD5E1', { roughness: 0.8 });
      addBox(w, 0.28, d, 0, 0.16, 0, woodMat);
      addBox(w, h, 0.1, 0, h / 2, -d / 2 + 0.05, woodMat);
      addBox(w - 0.08, 0.22, d - 0.14, 0, 0.38, 0.04, mattMat);
      addBox(w * 0.36, 0.12, 0.38, -w * 0.24, 0.52, -d / 2 + 0.32, pillowMat);
      addBox(w * 0.36, 0.12, 0.38, w * 0.24, 0.52, -d / 2 + 0.32, pillowMat);
      break;
    }

    case 'dining': {
      const topMat = makeMat('#F1F5F9', { roughness: 0.22, metalness: 0.05 });
      const legMat = makeMat(el.color, { roughness: 0.5 });
      if (el.shapeProfile === 'rounded') {
        const topGeo = buildRoundedExtrudeY(w, 0.06, d, d * 0.44, 0.012);
        const topMesh = new THREE.Mesh(topGeo, topMat);
        topMesh.position.set(0, h - 0.06, 0);
        topMesh.castShadow = !isSoftwareGl;
        group.add(topMesh);
        for (const px of [-w * 0.26, w * 0.26]) {
          const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, h - 0.06, 16), legMat);
          ped.position.set(px, (h - 0.06) / 2, 0);
          group.add(ped);
        }
      } else {
        addBox(w, 0.06, d, 0, h - 0.03, 0, topMat);
        for (const [lx, lz] of [
          [-w / 2 + 0.1, -d / 2 + 0.1],
          [w / 2 - 0.1, -d / 2 + 0.1],
          [-w / 2 + 0.1, d / 2 - 0.1],
          [w / 2 - 0.1, d / 2 - 0.1],
        ]) {
          addBox(0.07, h - 0.05, 0.07, lx, (h - 0.05) / 2, lz, legMat);
        }
      }
      for (const cx of [-w * 0.28, w * 0.28]) {
        const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.44, 14), legMat);
        c1.position.set(cx, 0.22, -d / 2 - 0.26);
        const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.44, 14), legMat);
        c2.position.set(cx, 0.22, d / 2 + 0.26);
        group.add(c1, c2);
      }
      break;
    }

    case 'kitchen': {
      // Dedicated standalone Refrigerator is modeled via INT-FRG; keep kitchen counter focused on sink/hob/hood
      const hasFridge = false;
      const fridgeW = 0;
      const cabW = Math.max(1.2, w - fridgeW);
      const cabCenterX = 0;

      const baseMat = makeMat(
        interiorTier === 'Ultra' ? '#3B0764' : interiorTier === 'Premium' ? '#78350F' : '#334155',
        { roughness: 0.42, map: interiorTier !== 'Normal' ? textures.wood : undefined }
      );
      const doorPanelMat = makeMat(
        interiorTier === 'Ultra' ? '#1E1B4B' : interiorTier === 'Premium' ? '#92400E' : '#475569',
        { roughness: 0.32, map: interiorTier !== 'Normal' ? textures.wood : undefined }
      );
      const graniteMat = makeMat(interiorTier === 'Premium' ? '#F8FAFC' : '#0F172A', {
        roughness: 0.16,
        metalness: 0.22,
      });
      const upperMat = makeMat(interiorTier === 'Ultra' ? '#E2E8F0' : '#F1F5F9', { roughness: 0.35 });
      const steelMat = makeMat(interiorTier === 'Ultra' ? '#D4AF37' : '#CBD5E1', {
        roughness: 0.22,
        metalness: 0.88,
      });
      const hobGlassMat = makeMat('#09090B', { roughness: 0.12, metalness: 0.2 });
      const hoodLightMat = makeMat('#FEF08A', {
        roughness: 0.15,
        emissive: '#FEF08A',
        emissiveIntensity: dev.kitchenActive || dev.lightsOn ? (nightMode ? 1.85 : 1.15) : 0,
      });

      // Lower modular carcass + drawer fronts + granite/quartz countertop
      addBox(cabW, 0.84, d, cabCenterX, 0.42, 0, baseMat);
      addBox(cabW - 0.06, 0.72, 0.03, cabCenterX, 0.42, d / 2 + 0.01, doorPanelMat, false);
      addBox(cabW + 0.04, 0.05, d + 0.04, cabCenterX, 0.865, 0, graniteMat);
      if (interiorTier === 'Ultra') {
        addBox(cabW - 0.06, 0.04, 0.035, cabCenterX, 0.03, d / 2 + 0.015, steelMat, false);
      }

      // SS sink bowl + swan-neck faucet on left side of counter
      const sinkX = cabCenterX - cabW * 0.26;
      addBox(0.56, 0.03, d * 0.68, sinkX, 0.895, 0, steelMat, false);
      addBox(0.03, 0.22, 0.03, sinkX, 1.0, -d * 0.24, steelMat, false);
      addBox(0.03, 0.03, 0.16, sinkX, 1.11, -d * 0.16, steelMat, false);

      // 4-burner glass hob + SS range hood chimney + interactive live gas flames when kitchenActive
      const hobX = cabCenterX + cabW * 0.22;
      addBox(0.68, 0.035, d * 0.66, hobX, 0.905, 0.02, hobGlassMat, false);
      const burnerMat = makeMat('#1E293B', { roughness: 0.4, metalness: 0.7 });
      const flameBlueMat = makeMat('#38BDF8', {
        roughness: 0.1,
        emissive: '#0EA5E9',
        emissiveIntensity: 2.2,
      });
      const flameTipMat = makeMat('#FBBF24', {
        roughness: 0.15,
        emissive: '#F59E0B',
        emissiveIntensity: 1.9,
      });
      const flameGroup = new THREE.Group();
      for (const [bx, bz] of [
        [hobX - 0.16, -0.09],
        [hobX + 0.16, -0.09],
        [hobX - 0.16, 0.12],
        [hobX + 0.16, 0.12],
      ]) {
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.07, 0.018, 12), burnerMat);
        ring.position.set(bx, 0.928, bz);
        group.add(ring);
        if (dev.kitchenActive) {
          const fRing = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 8, 14), flameBlueMat);
          fRing.rotation.x = Math.PI / 2;
          fRing.position.set(bx, 0.942, bz);
          const fCone = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.048, 8), flameTipMat);
          fCone.position.set(bx, 0.958, bz);
          flameGroup.add(fRing, fCone);
        }
      }
      if (dev.kitchenActive) {
        group.add(flameGroup);
        handles?.stoveFlames.push(flameGroup);
      }

      addBox(0.72, 0.12, d * 0.72, hobX, 1.56, -d * 0.08, steelMat);
      addBox(0.26, 0.62, 0.24, hobX, 1.92, -d * 0.2, steelMat);
      addBox(0.62, 0.02, 0.08, hobX, 1.495, -d * 0.08, hoodLightMat, false);

      // Overhead modular wall cabinets
      addBox(cabW * 0.56, 0.64, d * 0.54, cabCenterX - cabW * 0.2, 1.82, -d * 0.22, upperMat);

      // Interactive Double-door brushed stainless refrigerator (swings open when dev.fridgeOpen)
      if (hasFridge) {
        const fridgeX = w / 2 - fridgeW / 2;
        const frCavityMat = makeMat('#F8FAFC', { roughness: 0.25 });
        const frLedMat = makeMat('#E0F2FE', { roughness: 0.12, emissive: '#BAE6FD', emissiveIntensity: 1.6 });
        addBox(fridgeW - 0.04, 1.98, d * 0.84, fridgeX, 0.99, -d * 0.08, steelMat);
        addBox(fridgeW - 0.1, 1.86, d * 0.72, fridgeX, 0.99, -d * 0.02, frCavityMat, false);
        addBox(fridgeW - 0.14, 0.04, 0.03, fridgeX, 1.85, -d * 0.05, frLedMat, false);
        for (const sy of [0.55, 1.05, 1.45]) {
          addBox(fridgeW - 0.12, 0.02, d * 0.62, fridgeX, sy, 0, glassMatFromTier(interiorTier, clippingPlanes, isSoftwareGl), false);
        }
        const doorPivot = new THREE.Group();
        doorPivot.position.set(fridgeX + (fridgeW - 0.04) / 2, 0, d * 0.36);
        doorPivot.rotation.y = dev.fridgeOpen ? Math.PI * 0.44 : 0;
        const doorBody = new THREE.Mesh(new THREE.BoxGeometry(fridgeW - 0.05, 1.96, 0.04), steelMat);
        doorBody.position.set(-(fridgeW - 0.05) / 2, 0.99, 0);
        const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.6, 0.04), baseMat);
        h1.position.set(-(fridgeW - 0.18), 1.38, 0.035);
        const h2 = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.45, 0.04), baseMat);
        h2.position.set(-(fridgeW - 0.18), 0.56, 0.035);
        doorPivot.add(doorBody, h1, h2);
        group.add(doorPivot);
      }
      break;
    }

    case 'wardrobe': {
      const carcassMat = makeMat(interiorTier === 'Ultra' ? '#3E2723' : '#475569', {
        roughness: 0.52,
      });
      const doorMat = makeMat(el.color, {
        roughness: 0.38,
        map: interiorTier === 'Ultra' ? textures.wood : undefined,
      });
      const loftMat = makeMat(interiorTier === 'Ultra' ? '#F5EFE6' : '#F1F5F9', {
        roughness: 0.32,
      });
      const mirrorMat = makeMat('#E0F2FE', {
        roughness: 0.05,
        metalness: 0.55,
      });
      const handleMat = makeMat(interiorTier === 'Ultra' ? '#D4AF37' : '#1E293B', {
        roughness: 0.22,
        metalness: 0.88,
      });
      const plinthH = 0.09;
      const loftH = Math.min(0.46, h * 0.2);
      const mainH = h - plinthH - loftH;
      // Recessed toe-kick plinth + main carcass
      addBox(w * 0.9, plinthH, d * 0.96, 0.02, plinthH / 2, 0, carcassMat);
      addBox(w * 0.96, mainH + loftH, d, 0.01, plinthH + (mainH + loftH) / 2, 0, carcassMat);
      // Dual-door hinged/sliding shutters on front (-X face)
      addBox(0.03, mainH - 0.03, d * 0.48, -w / 2 + 0.01, plinthH + mainH / 2, -d * 0.245, doorMat);
      addBox(0.03, mainH - 0.03, d * 0.48, -w / 2 + 0.01, plinthH + mainH / 2, d * 0.245, doorMat);
      // Full-height vertical tinted mirror strip
      addBox(0.016, mainH * 0.82, d * 0.22, -w / 2 - 0.01, plinthH + mainH * 0.5, d * 0.245, mirrorMat, false);
      // Overhead loft shutter doors
      addBox(0.03, loftH - 0.025, d * 0.48, -w / 2 + 0.01, plinthH + mainH + loftH / 2, -d * 0.245, loftMat);
      addBox(0.03, loftH - 0.025, d * 0.48, -w / 2 + 0.01, plinthH + mainH + loftH / 2, d * 0.245, loftMat);
      // Sleek long vertical bar handles
      addBox(0.028, Math.min(0.75, mainH * 0.42), 0.025, -w / 2 - 0.02, plinthH + mainH * 0.48, -d * 0.04, handleMat);
      addBox(0.028, Math.min(0.75, mainH * 0.42), 0.025, -w / 2 - 0.02, plinthH + mainH * 0.48, d * 0.04, handleMat);
      break;
    }

    case 'toilet': {
      const cerMat = makeMat('#FFFFFF', { roughness: 0.18 });
      addBox(w, h * 0.52, d * 0.65, 0, h * 0.26, d * 0.12, cerMat);
      addBox(w, h * 0.85, d * 0.28, 0, h * 0.425, -d * 0.32, cerMat);
      break;
    }

    case 'sink': {
      const cabMat = makeMat(interiorTier === 'Ultra' ? '#451A03' : '#475569', {
        roughness: 0.45,
        map: interiorTier === 'Normal' ? undefined : textures.wood,
      });
      const cerMat = makeMat('#FFFFFF', { roughness: 0.14 });
      const chromeMat = makeMat(interiorTier === 'Ultra' ? '#D4AF37' : '#E2E8F0', {
        roughness: 0.16,
        metalness: 0.92,
      });
      const mirrorMat = makeMat('#BAE6FD', {
        roughness: 0.06,
        metalness: 0.45,
        emissive: dev.lightsOn ? '#FEF9C3' : '#000000',
        emissiveIntensity: litIntensity(0.55, 0.22),
      });
      const backGlowMat = makeMat('#FEF9C3', {
        roughness: 0.2,
        emissive: '#FEF08A',
        emissiveIntensity: litIntensity(1.35, 0.85),
      });
      addBox(w * 0.92, h * 0.86, d * 0.88, 0, h * 0.43, 0, cabMat);
      addBox(w, 0.05, d, 0, h * 0.88, 0, cerMat);
      const basinCount = w > 0.9 ? 2 : 1;
      for (let b = 0; b < basinCount; b++) {
        const bx = basinCount === 2 ? (b === 0 ? -w * 0.24 : w * 0.24) : 0;
        const bowl = new THREE.Mesh(
          new THREE.CylinderGeometry(Math.min(0.22, w * 0.32), Math.min(0.16, w * 0.24), 0.12, 16),
          cerMat
        );
        bowl.position.set(bx, h * 0.94, d * 0.04);
        group.add(bowl);
        addBox(0.035, 0.18, 0.035, bx, h + 0.05, -d * 0.28, chromeMat);
        addBox(0.035, 0.03, 0.13, bx, h + 0.13, -d * 0.22, chromeMat);
      }
      addBox(w * 0.92, 0.72, 0.03, 0, h + 0.48, -d * 0.44, backGlowMat, false);
      addBox(w * 0.86, 0.66, 0.025, 0, h + 0.48, -d * 0.41, mirrorMat, false);
      break;
    }

    case 'tap': {
      const chromeMat = makeMat(el.color, { roughness: 0.16, metalness: 0.92 });
      addBox(0.07, 0.07, 0.03, 0, h * 0.3, -d * 0.38, chromeMat, false);
      const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, h * 0.75, 10), chromeMat);
      riser.position.set(0, h * 0.55, -d * 0.15);
      group.add(riser);
      const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, d * 0.65, 10), chromeMat);
      spout.rotation.x = Math.PI / 2;
      spout.position.set(0, h * 0.82, d * 0.1);
      group.add(spout);
      addBox(0.09, 0.022, 0.025, 0, h * 0.94, -d * 0.15, chromeMat, false);
      break;
    }

    case 'tube_light': {
      const bodyMat = makeMat('#E2E8F0', { roughness: 0.35, metalness: 0.6 });
      const glowMat = makeMat(dev.lightsOn ? '#FFFBEB' : '#94A3B8', {
        roughness: 0.12,
        emissive: '#FFFBEB',
        emissiveIntensity: litIntensity(1.95, 1.25),
      });
      addBox(w, 0.03, d * 0.85, 0, 0.04, 0, bodyMat, false);
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, w - 0.06, 10), glowMat);
      tube.rotation.z = Math.PI / 2;
      tube.position.set(0, 0.015, 0);
      group.add(tube);
      if (d > 0.12) {
        const tube2 = tube.clone();
        tube2.position.set(0, 0.015, d * 0.25);
        tube.position.set(0, 0.015, -d * 0.25);
        group.add(tube2);
      }
      break;
    }

    case 'ceiling_pop': {
      const cStyle = parseCeilingStyleFromElement(el);
      const gypsumMat = makeMat(el.color || '#F8FAFC', { roughness: 0.62 });
      const darkFeltMat = makeMat('#1E293B', { roughness: 0.92, metalness: 0.02 });
      const teakMat = makeMat('#8C4A22', { roughness: 0.44, map: textures.wood });
      const walnutMat = makeMat('#5C2D12', { roughness: 0.4, map: textures.wood });
      const brassMat = makeMat(
        interiorTier === 'Ultra' ? '#D4AF37' : interiorTier === 'Premium' ? '#B45309' : '#94A3B8',
        { roughness: 0.24, metalness: interiorTier === 'Normal' ? 0.45 : 0.88 }
      );
      const coveWarmMat = makeMat('#FDE68A', {
        roughness: 0.18,
        emissive: '#FDE68A',
        emissiveIntensity: litIntensity(1.6, 1.0),
      });
      const coveCoolMat = makeMat('#BAE6FD', {
        roughness: 0.18,
        emissive: '#7DD3FC',
        emissiveIntensity: litIntensity(1.35, 0.72),
      });
      const spotMat = makeMat('#FFFBEB', {
        roughness: 0.15,
        emissive: '#FFFBEB',
        emissiveIntensity: litIntensity(1.8, 1.1),
      });
      const railMat = makeMat('#0F172A', { roughness: 0.3, metalness: 0.72 });
      const minSpan = Math.min(w, d);

      const addPuck = (px: number, py: number, pz: number, r = 0.065) => {
        const puck = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.022, 12), spotMat);
        puck.position.set(px, py, pz);
        group.add(puck);
      };

      if (cStyle === 'coffered_grid') {
        const rimW = Math.min(0.28, minSpan * 0.14);
        const ribW = 0.1;
        // Outer perimeter bulkhead
        addBox(w, h, rimW, 0, h / 2, -d / 2 + rimW / 2, gypsumMat, false);
        addBox(w, h, rimW, 0, h / 2, d / 2 - rimW / 2, gypsumMat, false);
        addBox(rimW, h, d - rimW * 2, -w / 2 + rimW / 2, h / 2, 0, gypsumMat, false);
        addBox(rimW, h, d - rimW * 2, w / 2 - rimW / 2, h / 2, 0, gypsumMat, false);
        // Deep recessed coffer backing
        addBox(w - rimW * 1.9, 0.024, d - rimW * 1.9, 0, h - 0.015, 0, makeMat('#EFECE6', { roughness: 0.7 }), false);
        // Coffer cross beams (2x2 or 3x2 grid)
        const innerW = w - rimW * 2;
        const innerD = d - rimW * 2;
        const xDivs = w >= 2.6 ? [-innerW / 6, innerW / 6] : [0];
        for (const bx of xDivs) {
          addBox(ribW, h * 0.82, innerD, bx, h * 0.52, 0, gypsumMat, false);
          addBox(ribW + 0.016, 0.02, innerD, bx, h * 0.11, 0, brassMat, false);
        }
        addBox(innerW, h * 0.82, ribW, 0, h * 0.52, 0, gypsumMat, false);
        addBox(innerW, 0.02, ribW + 0.016, 0, h * 0.11, 0, brassMat, false);
        // Warm linear cove strips around inner lip
        addBox(innerW, 0.022, 0.035, 0, h * 0.78, -innerD / 2 + 0.03, coveWarmMat, false);
        addBox(innerW, 0.022, 0.035, 0, h * 0.78, innerD / 2 - 0.03, coveWarmMat, false);
        addBox(0.035, 0.022, innerD, -innerW / 2 + 0.03, h * 0.78, 0, coveWarmMat, false);
        addBox(0.035, 0.022, innerD, innerW / 2 - 0.03, h * 0.78, 0, coveWarmMat, false);
        // Central suspended halo ring chandelier
        const haloR = Math.min(0.42, minSpan * 0.17);
        const halo = new THREE.Mesh(new THREE.TorusGeometry(haloR, 0.024, 10, 28), brassMat);
        halo.rotation.x = Math.PI / 2;
        halo.position.set(0, -0.18, 0);
        const haloGlow = new THREE.Mesh(new THREE.TorusGeometry(haloR, 0.014, 8, 28), spotMat);
        haloGlow.rotation.x = Math.PI / 2;
        haloGlow.position.set(0, -0.205, 0);
        group.add(halo, haloGlow);
        for (const [sx, sz] of [[-w * 0.34, -d * 0.34], [w * 0.34, -d * 0.34], [-w * 0.34, d * 0.34], [w * 0.34, d * 0.34]]) {
          addPuck(sx, 0.0, sz);
        }
      } else if (cStyle === 'slat_baffle') {
        // Acoustic matte charcoal backing panel
        addBox(w, 0.028, d, 0, h - 0.016, 0, darkFeltMat, false);
        // Outer slim metal edge trim
        addBox(w, h * 0.5, 0.04, 0, h * 0.75, -d / 2 + 0.02, railMat, false);
        addBox(w, h * 0.5, 0.04, 0, h * 0.75, d / 2 - 0.02, railMat, false);
        // Parallel Burma teak linear wood slats
        const slatCount = Math.max(7, Math.min(14, Math.floor(w / 0.22)));
        const slatW = Math.min(0.08, (w / slatCount) * 0.42);
        for (let i = 0; i < slatCount; i++) {
          const sx = -w / 2 + (w * (i + 0.5)) / slatCount;
          addBox(slatW, h * 0.78, d - 0.08, sx, h * 0.42, 0, teakMat, false);
        }
        // Two recessed black magnetic LED track rails running perpendicular
        for (const tz of [-d * 0.24, d * 0.24]) {
          addBox(w - 0.14, 0.045, 0.075, 0, h * 0.08, tz, railMat, false);
          for (let j = -1; j <= 1; j++) {
            addBox(0.18, 0.018, 0.045, j * w * 0.26, h * 0.05, tz, coveWarmMat, false);
          }
        }
      } else if (cStyle === 'curved_wave') {
        // Recessed upper soffit deck
        addBox(w, 0.025, d, 0, h - 0.014, 0, makeMat('#E2E8F0', { roughness: 0.7 }), false);
        // Sculpted layered wave ribbons sweeping across X
        const ribbons = 5;
        for (let r = 0; r < ribbons; r++) {
          const rz = -d / 2 + (d * (r + 0.5)) / ribbons;
          const ribShape = new THREE.Shape();
          ribShape.moveTo(-w / 2, 0.08);
          ribShape.quadraticCurveTo(-w * 0.22, -0.02 + (r % 2) * 0.05, 0, 0.03);
          ribShape.quadraticCurveTo(w * 0.22, 0.08 - (r % 2) * 0.04, w / 2, 0.02);
          ribShape.lineTo(w / 2, h);
          ribShape.lineTo(-w / 2, h);
          ribShape.closePath();
          const ribGeo = new THREE.ExtrudeGeometry(ribShape, {
            depth: Math.max(0.14, d / (ribbons * 1.45)),
            bevelEnabled: false,
            curveSegments: 16,
          });
          ribGeo.translate(0, 0, -d / (ribbons * 2.9));
          const ribMesh = new THREE.Mesh(ribGeo, gypsumMat);
          ribMesh.position.z = rz;
          group.add(ribMesh);
          // Backlit contour glow strip between ribbons
          addBox(w * 0.92, 0.02, 0.025, 0, h * 0.58, rz + d / (ribbons * 2.4), r % 2 === 0 ? coveCoolMat : coveWarmMat, false);
        }
        // Floating center oval medallion
        const med = new THREE.Mesh(new THREE.CylinderGeometry(minSpan * 0.19, minSpan * 0.17, 0.04, 24), gypsumMat);
        med.position.set(0, -0.015, 0);
        const medGlow = new THREE.Mesh(new THREE.TorusGeometry(minSpan * 0.185, 0.014, 8, 24), coveWarmMat);
        medGlow.rotation.x = Math.PI / 2;
        medGlow.position.set(0, 0.005, 0);
        group.add(med, medGlow);
      } else if (cStyle === 'floating_tray') {
        // Dark crisp shadow-gap reveal plate
        addBox(w, 0.022, d, 0, h - 0.012, 0, railMat, false);
        // Suspended floating gypsum island (smaller than opening for dramatic shadow gap)
        const islandW = w * 0.84;
        const islandD = d * 0.84;
        addBox(islandW, h * 0.56, islandD, 0, h * 0.34, 0, gypsumMat, false);
        // Inner stepped thin chamfer lip
        addBox(islandW * 0.72, 0.026, islandD * 0.72, 0, h * 0.04, 0, makeMat('#FFFFFF', { roughness: 0.45 }), false);
        // Glowing 360° perimeter halo strip hidden behind the floating lip
        addBox(islandW + 0.06, 0.022, 0.045, 0, h * 0.65, -islandD / 2, coveWarmMat, false);
        addBox(islandW + 0.06, 0.022, 0.045, 0, h * 0.65, islandD / 2, coveWarmMat, false);
        addBox(0.045, 0.022, islandD + 0.06, -islandW / 2, h * 0.65, 0, coveWarmMat, false);
        addBox(0.045, 0.022, islandD + 0.06, islandW / 2, h * 0.65, 0, coveWarmMat, false);
        // 6 minimalist starlight pin spots
        for (const sx of [-islandW * 0.32, 0, islandW * 0.32]) {
          addPuck(sx, h * 0.03, -islandD * 0.28, 0.048);
          addPuck(sx, h * 0.03, islandD * 0.28, 0.048);
        }
      } else if (cStyle === 'vaulted_rafter') {
        // Whitewashed timber tongue-and-groove deck
        addBox(w, 0.028, d, 0, h - 0.015, 0, makeMat('#FAF5EC', { roughness: 0.75 }), false);
        // Center heavy ridge beam
        addBox(0.14, h * 0.9, d - 0.04, 0, h * 0.46, 0, walnutMat, false);
        // Exposed parallel Burma teak rafters across width
        const rafters = Math.max(5, Math.min(8, Math.floor(d / 0.42)));
        for (let i = 0; i < rafters; i++) {
          const rz = -d / 2 + (d * (i + 0.5)) / rafters;
          addBox(w - 0.06, h * 0.72, 0.09, 0, h * 0.5, rz, teakMat, false);
        }
        // Brass linear warm washes + dual globe pendants
        addBox(0.04, 0.018, d - 0.16, -0.09, h * 0.85, 0, coveWarmMat, false);
        addBox(0.04, 0.018, d - 0.16, 0.09, h * 0.85, 0, coveWarmMat, false);
        for (const pz of [-d * 0.22, d * 0.22]) {
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8), brassMat);
          stem.position.set(0, -0.1, pz);
          const globe = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), spotMat);
          globe.position.set(0, -0.22, pz);
          group.add(stem, globe);
        }
      } else {
        // acoustic_baffle: suspended baffle grid + 2x2 recessed LED diffusers + HVAC slot vents
        addBox(w, 0.024, d, 0, h - 0.013, 0, makeMat('#E2E8F0', { roughness: 0.65 }), false);
        const baffles = Math.max(6, Math.min(11, Math.floor(d / 0.26)));
        for (let i = 0; i < baffles; i++) {
          const bz = -d / 2 + (d * (i + 0.5)) / baffles;
          addBox(w - 0.08, h * 0.62, 0.036, 0, h * 0.38, bz, makeMat(i % 2 === 0 ? '#475569' : '#64748B', { roughness: 0.85 }), false);
        }
        // 2x2 crisp recessed LED flat panels
        for (const [px, pz] of [[-w * 0.24, -d * 0.22], [w * 0.24, -d * 0.22], [-w * 0.24, d * 0.22], [w * 0.24, d * 0.22]]) {
          addBox(Math.min(0.56, w * 0.26), 0.026, Math.min(0.56, d * 0.26), px, h * 0.14, pz, coveCoolMat, false);
        }
        // Dark linear HVAC slot strips at outer sides
        addBox(w - 0.18, 0.03, 0.055, 0, h * 0.06, -d * 0.42, railMat, false);
        addBox(w - 0.18, 0.03, 0.055, 0, h * 0.06, d * 0.42, railMat, false);
      }
      break;
    }

    case 'tv_showcase': {
      const woodMat = makeMat(
        interiorTier === 'Ultra' ? '#451A03' : interiorTier === 'Premium' ? '#78350F' : el.color,
        { roughness: 0.42, map: textures.wood }
      );
      const backMat = makeMat(interiorTier === 'Ultra' ? '#F8FAFC' : '#1E293B', {
        roughness: interiorTier === 'Ultra' ? 0.18 : 0.65,
      });
      const drawerMat = makeMat(interiorTier === 'Ultra' ? '#D4AF37' : '#F8FAFC', {
        roughness: 0.25,
        metalness: interiorTier === 'Ultra' ? 0.82 : 0.05,
      });
      const screenMat = makeMat(dev.tvOn ? '#38BDF8' : '#09090B', {
        roughness: 0.08,
        metalness: 0.25,
        emissive: dev.tvOn ? '#2563EB' : '#000000',
        emissiveIntensity: dev.tvOn ? 1.35 : 0.02,
      });
      const stripMat = makeMat('#FDE68A', {
        roughness: 0.2,
        emissive: '#FDE68A',
        emissiveIntensity: dev.lightsOn || dev.tvOn ? (nightMode ? 1.4 : 0.95) : 0,
      });

      addBox(w, 0.44, d, 0, 0.22, 0, woodMat);
      addBox(w * 0.9, 0.28, 0.03, 0, 0.24, d / 2 + 0.01, drawerMat, false);
      addBox(w * 0.72, h * 0.74, 0.06, -w * 0.08, 0.44 + h * 0.37, -d * 0.34, interiorTier === 'Ultra' ? backMat : woodMat);
      addBox(w * 0.62, h * 0.42, 0.045, -w * 0.08, 0.44 + h * 0.38, -d * 0.22, makeMat('#0F172A', { roughness: 0.3 }));
      const screenMesh = addBox(w * 0.58, h * 0.38, 0.02, -w * 0.08, 0.44 + h * 0.38, -d * 0.19, screenMat, false);
      if (dev.tvOn) {
        handles?.tvScreens.push(screenMesh);
      }
      addBox(w * 0.42, 0.07, 0.09, -w * 0.08, 0.5, -d * 0.14, makeMat('#0F172A', { roughness: 0.35 }), false);
      if (dev.tvOn) {
        const sbLed = makeMat('#22C55E', { roughness: 0.2, emissive: '#22C55E', emissiveIntensity: 1.5 });
        addBox(0.08, 0.016, 0.02, -w * 0.08, 0.5, -d * 0.09, sbLed, false);
      }
      const towerX = w * 0.36;
      addBox(w * 0.24, h * 0.78, d * 0.85, towerX, 0.44 + h * 0.39, -d * 0.06, woodMat);
      const decorMatA = makeMat('#0F766E', { roughness: 0.28, metalness: 0.15 });
      const decorMatB = makeMat('#D4AF37', { roughness: 0.22, metalness: 0.82 });
      for (const sy of [0.85, 1.3, 1.72]) {
        addBox(w * 0.2, 0.025, d * 0.72, towerX, sy, -d * 0.02, stripMat, false);
        // Curated decor vase / books inside illuminated showcase bay
        const vase = new THREE.Mesh(
          new THREE.CylinderGeometry(0.032, 0.045, 0.16, 10),
          sy > 1.2 ? decorMatB : decorMatA
        );
        vase.position.set(towerX - w * 0.04, sy + 0.09, -d * 0.02);
        group.add(vase);
      }
      break;
    }

    case 'chair': {
      const legMat = makeMat('#334155', { roughness: 0.35, metalness: 0.7 });
      const seatMat = makeMat(el.color, { roughness: 0.78 });
      const seatY = h * 0.48;
      // 4 tapered legs
      for (const [lx, lz] of [
        [-w * 0.36, -d * 0.36],
        [w * 0.36, -d * 0.36],
        [-w * 0.36, d * 0.36],
        [w * 0.36, d * 0.36],
      ]) {
        addBox(0.05, seatY, 0.05, lx, seatY / 2, lz, legMat);
      }
      // Seat cushion, backrest, and armrests
      addBox(w * 0.86, 0.09, d * 0.84, 0, seatY, 0, seatMat);
      addBox(w * 0.84, h * 0.48, 0.09, 0, seatY + h * 0.24, -d * 0.36, seatMat);
      addBox(0.07, h * 0.24, d * 0.72, -w * 0.42, seatY + h * 0.12, -d * 0.03, seatMat);
      addBox(0.07, h * 0.24, d * 0.72, w * 0.42, seatY + h * 0.12, -d * 0.03, seatMat);
      break;
    }

    case 'street_light': {
      const poleMat = makeMat(el.color, { roughness: 0.38, metalness: 0.75 });
      const lensMat = makeMat('#FFFBEB', {
        roughness: 0.12,
        emissive: '#FDE68A',
        emissiveIntensity: nightMode ? 2.2 : 0.35,
      });
      // Base flange + tapered GI pole
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.35, 10), poleMat);
      base.position.set(0, 0.175, 0);
      group.add(base);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.09, h - 0.3, 10), poleMat);
      pole.position.set(0, h / 2 + 0.15, 0);
      pole.castShadow = !isSoftwareGl;
      group.add(pole);
      // Outreach arm + LED cob street head facing street (+Z)
      addBox(0.08, 0.08, 0.95, 0, h - 0.1, 0.42, poleMat);
      addBox(0.28, 0.1, 0.56, 0, h - 0.08, 0.92, poleMat);
      addBox(0.22, 0.03, 0.42, 0, h - 0.135, 0.92, lensMat, false);

      // Soft warm ground light pool in Night Mode (zero extra PointLights for mobile FPS)
      if (nightMode) {
        const poolGeo = new THREE.CircleGeometry(3.2, 20);
        poolGeo.rotateX(-Math.PI / 2);
        const poolMat = new THREE.MeshBasicMaterial({
          color: '#FDE68A',
          transparent: true,
          opacity: 0.22,
          depthWrite: false,
        });
        const pool = new THREE.Mesh(poolGeo, poolMat);
        pool.position.set(0, 0.04, 1.0);
        group.add(pool);
      }
      break;
    }

    case 'septic_tank': {
      const concMat = makeMat(el.color, { roughness: 0.85, bumpMap: textures.concreteBump });
      const ciMat = makeMat('#1E293B', { roughness: 0.45, metalness: 0.72 });
      const ventMat = makeMat('#E2E8F0', { roughness: 0.4 });
      // RCC 3-chamber top slab + raised kerb
      addBox(w, h * 0.7, d, 0, h * 0.35, 0, concMat);
      addBox(w * 0.92, h * 0.25, d * 0.88, 0, h * 0.8, 0, concMat);
      // 2 circular cast-iron inspection manhole covers
      for (const mx of [-w * 0.26, w * 0.26]) {
        const mh = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.08, 16), ciMat);
        mh.position.set(mx, h * 0.96, 0);
        group.add(mh);
      }
      // Vertical UPVC foul vent stack + mushroom cowl
      const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.45, 10), ventMat);
      vent.position.set(w * 0.4, h * 0.7 + 0.72, -d * 0.32);
      const cowl = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.09, 12), ventMat);
      cowl.position.set(w * 0.4, h * 0.7 + 1.46, -d * 0.32);
      group.add(vent, cowl);
      break;
    }

    case 'borewell': {
      const concMat = makeMat('#94A3B8', { roughness: 0.88, bumpMap: textures.concreteBump });
      const pipeMat = makeMat(el.color, { roughness: 0.32 });
      const brassMat = makeMat('#D97706', { roughness: 0.3, metalness: 0.8 });
      const steelMat = makeMat('#CBD5E1', { roughness: 0.28, metalness: 0.85 });
      const panelMat = makeMat('#065F46', { roughness: 0.45, metalness: 0.4 });
      // Concrete apron pad
      addBox(w, 0.14, d, 0, 0.07, 0, concMat);
      // 150mm blue PVC casing pipe + brass flange cap
      const casing = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.62, 16), pipeMat);
      casing.position.set(-w * 0.12, 0.44, 0);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 16), brassMat);
      cap.position.set(-w * 0.12, 0.77, 0);
      group.add(casing, cap);
      // GI delivery elbow + pressure gauge
      addBox(0.32, 0.06, 0.06, 0.04, 0.64, 0, steelMat);
      // Submersible pump starter control panel post
      addBox(0.06, 1.05, 0.06, w * 0.3, 0.56, -d * 0.18, steelMat);
      addBox(0.28, 0.36, 0.14, w * 0.3, 0.92, -d * 0.12, panelMat);
      break;
    }

    case 'eb_meter': {
      const concMat = makeMat('#64748B', { roughness: 0.85, bumpMap: textures.concreteBump });
      const pillarMat = makeMat('#CBD5E1', { roughness: 0.35, metalness: 0.45 });
      const cabMat = makeMat('#334155', { roughness: 0.32, metalness: 0.65 });
      const doorMat = makeMat('#475569', { roughness: 0.38, metalness: 0.55 });
      const lcdMat = makeMat('#0F172A', {
        roughness: 0.14,
        emissive: '#38BDF8',
        emissiveIntensity: dev.lightsOn ? 1.15 : 0.25,
      });
      const ledGreen = makeMat('#22C55E', {
        roughness: 0.18,
        emissive: '#22C55E',
        emissiveIntensity: 1.6,
      });
      const cableMat = makeMat('#111827', { roughness: 0.72 });
      const redMat = makeMat('#DC2626', { roughness: 0.35, metalness: 0.3 });

      // Concrete foundation plinth + GI mounting pedestal post
      addBox(w * 1.15, 0.12, d * 1.25, 0, 0.06, 0, concMat);
      addBox(0.08, Math.max(0.65, h - 0.55), 0.08, 0, (h - 0.45) / 2, -d * 0.15, pillarMat);
      // IP65 Powder-Coated EB Service Meter Enclosure
      const boxH = Math.min(0.62, h * 0.42);
      const boxY = Math.max(0.65, h - boxH / 2);
      addBox(w * 0.86, boxH, d * 0.78, 0, boxY, 0.02, cabMat);
      // Weather canopy rain-hood + front hinged window frame
      addBox(w * 0.94, 0.035, d * 0.92, 0, boxY + boxH / 2 + 0.015, 0.05, pillarMat, false);
      addBox(w * 0.74, boxH * 0.82, 0.025, 0, boxY, d * 0.41, doorMat, false);
      // Digital 3-Phase kWh Meter LCD Window & Pulse LED + Main Cutout Fuse/MCB Handle
      addBox(w * 0.36, boxH * 0.26, 0.02, -w * 0.12, boxY + boxH * 0.16, d * 0.43, lcdMat, false);
      addBox(0.028, 0.028, 0.02, w * 0.18, boxY + boxH * 0.22, d * 0.43, ledGreen, false);
      addBox(w * 0.16, boxH * 0.18, 0.04, w * 0.16, boxY - boxH * 0.16, d * 0.44, redMat, false);
      // Incoming armoured UG service cable & outgoing main feeder pipe
      const ugPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, boxY, 10), cableMat);
      ugPipe.position.set(-w * 0.18, boxY / 2, -d * 0.05);
      const outPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, boxY, 10), pillarMat);
      outPipe.position.set(w * 0.18, boxY / 2, -d * 0.05);
      group.add(ugPipe, outPipe);
      break;
    }

    case 'electric_motor': {
      const concMat = makeMat('#94A3B8', { roughness: 0.86, bumpMap: textures.concreteBump });
      const motorMat = makeMat(el.color || '#0F766E', { roughness: 0.34, metalness: 0.62 });
      const castIronMat = makeMat('#1E293B', { roughness: 0.46, metalness: 0.72 });
      const brassMat = makeMat('#D97706', { roughness: 0.28, metalness: 0.85 });
      const pipeMat = makeMat('#CBD5E1', { roughness: 0.3, metalness: 0.84 });
      const starterMat = makeMat('#334155', { roughness: 0.36, metalness: 0.55 });
      const greenBtn = makeMat('#22C55E', { roughness: 0.2, emissive: '#16A34A', emissiveIntensity: 1.4 });
      const redBtn = makeMat('#EF4444', { roughness: 0.2, emissive: '#DC2626', emissiveIntensity: 0.8 });

      // Vibration-damped RCC Plinth Pad
      const padH = 0.12;
      addBox(w * 0.96, padH, d * 0.96, 0, padH / 2, 0, concMat);
      // Heavy MS Baseframe Skid
      addBox(w * 0.68, 0.04, d * 0.46, -w * 0.06, padH + 0.02, 0.04, castIronMat);

      // Induction Motor Stator Cylinder + Cooling Fins + Fan Cowl
      const motorCyl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.115, 0.115, w * 0.34, 16),
        motorMat
      );
      motorCyl.rotation.z = Math.PI / 2;
      motorCyl.position.set(-w * 0.14, padH + 0.17, 0.04);
      const fanCowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.105, w * 0.11, 16),
        castIronMat
      );
      fanCowl.rotation.z = Math.PI / 2;
      fanCowl.position.set(-w * 0.34, padH + 0.17, 0.04);
      // Terminal Box on top of stator
      addBox(0.09, 0.07, 0.09, -w * 0.12, padH + 0.3, 0.04, castIronMat);
      // Centrifugal Volute Pump Casing + Brass NRV Valve + Vertical Delivery Stub
      const volute = new THREE.Mesh(
        new THREE.CylinderGeometry(0.135, 0.135, 0.095, 18),
        castIronMat
      );
      volute.rotation.z = Math.PI / 2;
      volute.position.set(w * 0.12, padH + 0.18, 0.04);
      const nrvValve = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.1, 12), brassMat);
      nrvValve.position.set(w * 0.12, padH + 0.36, 0.04);
      const delPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.35, 12), pipeMat);
      delPipe.position.set(w * 0.12, padH + 0.56, 0.04);
      group.add(motorCyl, fanCowl, volute, nrvValve, delPipe);

      // Post-Mounted DOL Motor Starter & Overload Trip Panel
      const postH = Math.max(0.75, h * 0.92);
      addBox(0.05, postH, 0.05, w * 0.34, padH + postH / 2, -d * 0.24, pipeMat);
      addBox(0.24, 0.32, 0.12, w * 0.34, padH + postH - 0.16, -d * 0.18, starterMat);
      addBox(0.036, 0.036, 0.02, w * 0.28, padH + postH - 0.14, -d * 0.11, greenBtn, false);
      addBox(0.036, 0.036, 0.02, w * 0.39, padH + postH - 0.14, -d * 0.11, redBtn, false);
      break;
    }

    case 'tank': {
      if (el.floorLevel === 0) {
        // Underground RCC Water Sump Tank
        const concMat = makeMat(el.color, { roughness: 0.82, bumpMap: textures.concreteBump });
        const lidMat = makeMat('#1E293B', { roughness: 0.38, metalness: 0.78 });
        const pipeMat = makeMat('#CBD5E1', { roughness: 0.3, metalness: 0.82 });
        addBox(w, h, d, 0, h / 2, 0, concMat);
        addBox(0.65, 0.14, 0.65, 0, h + 0.07, 0, concMat);
        addBox(0.56, 0.05, 0.56, 0, h + 0.16, 0, lidMat);
        const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.45, 10), pipeMat);
        vent.position.set(w * 0.35, h + 0.22, -d * 0.3);
        group.add(vent);
        break;
      }

      const tankMat = makeMat(el.color, { roughness: 0.35 });
      const standMat = makeMat('#475569', { roughness: 0.7 });
      const standH = Math.min(0.55, h * 0.28);
      const cylH = Math.max(0.6, h - standH);
      // 4 RCC/Steel Stand Legs grounded at y=0
      for (const [lx, lz] of [
        [-w * 0.36, -d * 0.36],
        [w * 0.36, -d * 0.36],
        [-w * 0.36, d * 0.36],
        [w * 0.36, d * 0.36],
      ]) {
        addBox(0.14, standH, 0.14, lx, standH / 2, lz, standMat);
      }
      addBox(w * 0.92, 0.1, d * 0.92, 0, standH, 0, standMat);
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(w * 0.46, w * 0.46, cylH, 18),
        tankMat
      );
      cyl.position.set(0, standH + 0.05 + cylH / 2, 0);
      cyl.castShadow = !isSoftwareGl;
      group.add(cyl);
      if (el.shapeProfile === 'rounded') {
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(w * 0.46, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.45),
          tankMat
        );
        dome.scale.set(1, 0.35, 1);
        dome.position.set(0, standH + 0.05 + cylH, 0);
        group.add(dome);
      }
      break;
    }

    case 'fan': {
      const metalMat = makeMat(
        interiorTier === 'Ultra' ? '#D4AF37' : interiorTier === 'Premium' ? '#1E293B' : el.color,
        { roughness: 0.24, metalness: 0.85 }
      );
      const bladeMat = makeMat(
        interiorTier === 'Ultra' ? '#450A0A' : interiorTier === 'Premium' ? '#78350F' : el.color,
        {
          roughness: 0.3,
          metalness: interiorTier === 'Normal' ? 0.78 : 0.12,
          map: interiorTier === 'Normal' ? undefined : textures.wood,
        }
      );
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 8), metalMat);
      rod.position.set(0, 0.16, 0);
      group.add(rod);
      const rotor = new THREE.Group();
      rotor.position.set(0, 0.04, 0);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 14), metalMat);
      rotor.add(hub);
      const bladeCount = interiorTier === 'Normal' ? 3 : 4;
      for (let b = 0; b < bladeCount; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(w * 0.46, 0.015, 0.115), bladeMat);
        const angle = (b * Math.PI * 2) / bladeCount;
        blade.position.set(Math.cos(angle) * (w * 0.24), 0, Math.sin(angle) * (w * 0.24));
        blade.rotation.y = -angle;
        blade.rotation.x = 0.08;
        rotor.add(blade);
      }
      group.add(rotor);
      if (dev.fansOn) {
        handles?.fanRotors.push(rotor);
      }
      break;
    }

    case 'canopy': {
      const mat = makeMat(el.color, { roughness: 0.58 });
      const postMat = makeMat('#334155', { roughness: 0.35, metalness: 0.78 });
      const shellMat = makeMat(el.color === '#B91C1C' ? '#B91C1C' : '#93C5FD', {
        roughness: 0.25,
        metalness: el.color === '#B91C1C' ? 0.1 : 0.2,
        transparent: el.color !== '#B91C1C',
        opacity: el.color === '#B91C1C' ? 1.0 : 0.42,
      });

      if (el.shapeProfile === 'barrel_vault') {
        const isPortico = el.name.toLowerCase().includes('portico');
        const eaveY = isPortico ? h - 0.32 : Math.max(0.55, h - 0.52);
        const archRise = isPortico ? 0.48 : 0.58;

        // Cylindrical steel posts for Terrace / free-standing canopies (Portico uses cylindrical RCC columns)
        if (!isPortico) {
          for (const [px, pz] of [
            [-w / 2 + 0.12, -d / 2 + 0.12],
            [w / 2 - 0.12, -d / 2 + 0.12],
            [-w / 2 + 0.12, d / 2 - 0.12],
            [w / 2 - 0.12, d / 2 - 0.12],
          ]) {
            const pMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, eaveY, 14), postMat);
            pMesh.position.set(px, eaveY / 2, pz);
            pMesh.castShadow = !isSoftwareGl;
            group.add(pMesh);
          }
        }

        // Curved arch ribs spanning X
        const ribShape = new THREE.Shape();
        ribShape.moveTo(-w / 2, 0);
        ribShape.quadraticCurveTo(0, archRise * 1.9, w / 2, 0);
        ribShape.lineTo(w / 2, 0.09);
        ribShape.quadraticCurveTo(0, archRise * 1.9 + 0.09, -w / 2, 0.09);
        ribShape.closePath();

        const ribGeo = new THREE.ExtrudeGeometry(ribShape, {
          depth: 0.08,
          bevelEnabled: false,
          curveSegments: 20,
        });
        ribGeo.translate(0, eaveY, -0.04);
        const ribCount = 6;
        for (let r = 0; r < ribCount; r++) {
          const rz = -d / 2 + (d * r) / (ribCount - 1);
          const rib = new THREE.Mesh(ribGeo, mat);
          rib.position.z = rz;
          rib.castShadow = !isSoftwareGl;
          group.add(rib);
        }

        // Continuous curved barrel-vault roof shell
        const vaultGeo = new THREE.ExtrudeGeometry(ribShape, {
          depth: d,
          bevelEnabled: false,
          curveSegments: 22,
        });
        vaultGeo.translate(0, eaveY + 0.06, -d / 2);
        const vault = new THREE.Mesh(vaultGeo, shellMat);
        vault.castShadow = !isSoftwareGl;
        group.add(vault);
      } else if (el.shapeProfile === 'gable_roof') {
        // Sloped lean-to verandah canopy
        const leanShape = new THREE.Shape();
        leanShape.moveTo(-d / 2, h + 0.36);
        leanShape.lineTo(d / 2, 0);
        leanShape.lineTo(d / 2, 0.14);
        leanShape.lineTo(-d / 2, h + 0.5);
        leanShape.closePath();
        const leanGeo = new THREE.ExtrudeGeometry(leanShape, { depth: w, bevelEnabled: false });
        leanGeo.rotateY(Math.PI / 2);
        leanGeo.translate(-w / 2, 0, 0);
        const leanMesh = new THREE.Mesh(leanGeo, mat);
        leanMesh.castShadow = !isSoftwareGl;
        leanMesh.receiveShadow = !isSoftwareGl;
        group.add(leanMesh);
      } else if (el.notes?.includes('elev_v2:') || el.name.includes('V2 Elevation Cornice')) {
        // Sleek cantilevered architectural eyebrow cornice band with timber soffit & warm LED wash strip
        const eStyle = parseElevationStyleFromElement(el);
        const fasciaMat = makeMat(el.color || '#1E293B', { roughness: 0.38, metalness: eStyle === 'diagonal_kinetic_fins' || eStyle === 'curtain_diagrid_glass' ? 0.55 : 0.15 });
        const soffitMat = makeMat(
          eStyle === 'heritage_jaali_arch' || eStyle === 'tropical_breezeblock' ? '#9A3412' : '#78350F',
          { roughness: 0.48, map: textures.wood }
        );
        const ledMat = makeMat('#FDE68A', {
          roughness: 0.18,
          emissive: '#FDE68A',
          emissiveIntensity: litIntensity(1.9, 0.55),
        });
        // Main cantilevered fascia slab
        addBox(w, h * 0.68, d, 0, h * 0.66, 0, fasciaMat);
        // Warm recessed wood soffit
        addBox(w - 0.1, h * 0.24, d - 0.08, 0, h * 0.2, 0, soffitMat);
        // Continuous recessed architectural LED graze ribbon on underside front
        addBox(w - 0.22, 0.032, 0.055, 0, 0.04, d / 2 - 0.12, ledMat, false);
        // Optional subtle glass accent lip for curtain diagrid style
        if (eStyle === 'curtain_diagrid_glass') {
          addBox(w, 0.035, 0.12, 0, h * 0.92, d / 2 + 0.02, glassMatFromTier(exteriorTier, clippingPlanes, isSoftwareGl), false);
        }
      } else {
        const topY = Math.max(0.4, h - 0.12);
        for (const [px, pz] of [
          [-w / 2 + 0.1, -d / 2 + 0.1],
          [w / 2 - 0.1, -d / 2 + 0.1],
          [-w / 2 + 0.1, d / 2 - 0.1],
          [w / 2 - 0.1, d / 2 - 0.1],
        ]) {
          addBox(0.12, topY, 0.12, px, topY / 2, pz, postMat);
        }
        const slats = 8;
        for (let i = 0; i < slats; i++) {
          const sz = -d / 2 + (d * (i + 0.5)) / slats;
          addBox(w, 0.12, 0.12, 0, topY + 0.06, sz, mat);
        }
        addBox(0.14, 0.16, d, -w / 2 + 0.1, topY + 0.02, 0, postMat);
        addBox(0.14, 0.16, d, w / 2 - 0.1, topY + 0.02, 0, postMat);
      }
      break;
    }

    case 'facade_louver': {
      const eStyle = parseElevationStyleFromElement(el);
      const frameMat = makeMat('#1E293B', { roughness: 0.36, metalness: 0.58 });
      const woodMat = makeMat(el.color || '#92400E', { roughness: 0.48, map: textures.wood });
      const terraMat = makeMat(el.color || '#B45339', { roughness: 0.72, bumpMap: textures.concreteBump });
      const ledMat = makeMat('#FDE68A', {
        roughness: 0.18,
        emissive: '#FDE68A',
        emissiveIntensity: litIntensity(1.85, 0.48),
      });

      if (eStyle === 'fluted_brise_soleil') {
        // Deep top & bottom cantilevered trim headers + fluted vertical timber blades + warm LED wash
        addBox(w + 0.06, 0.14, d + 0.08, 0, h - 0.07, 0.02, frameMat);
        addBox(w + 0.06, 0.12, d + 0.06, 0, 0.06, 0.02, frameMat);
        const blades = Math.max(7, Math.min(12, Math.floor(w / 0.14)));
        for (let i = 0; i < blades; i++) {
          const lx = -w / 2 + (w * (i + 0.5)) / blades;
          addBox(0.055, h - 0.26, d, lx, h / 2, 0, woodMat);
        }
        addBox(w - 0.1, 0.03, 0.04, 0, h - 0.15, d / 2 - 0.02, ledMat, false);
      } else if (eStyle === 'floating_frame_portal') {
        // Monolithic bold C-frame architectural surround + inset louver privacy screen + bottom LED glow
        const thick = Math.max(0.14, Math.min(0.22, w * 0.12));
        const portalMat = makeMat(el.color || '#334155', { roughness: 0.52, bumpMap: textures.concreteBump });
        addBox(w, thick, d, 0, h - thick / 2, 0, portalMat);
        addBox(w, thick, d, 0, thick / 2, 0, portalMat);
        addBox(thick, h - thick * 2, d, -w / 2 + thick / 2, h / 2, 0, portalMat);
        addBox(thick, h - thick * 2, d, w / 2 - thick / 2, h / 2, 0, portalMat);
        // Inset vertical teak louver screen
        const insetCount = Math.max(5, Math.floor((w - thick * 2) / 0.18));
        for (let i = 0; i < insetCount; i++) {
          const lx = -(w - thick * 2) / 2 + ((w - thick * 2) * (i + 0.5)) / insetCount;
          addBox(0.048, h - thick * 2, d * 0.45, lx, h / 2, -d * 0.16, makeMat('#92400E', { roughness: 0.46, map: textures.wood }));
        }
        addBox(w - thick * 2, 0.03, 0.04, 0, h - thick - 0.02, d * 0.18, ledMat, false);
      } else if (eStyle === 'heritage_jaali_arch') {
        // Carved sandstone/terracotta geometric CNC jaali lattice + cornice cap & flanking pilasters
        addBox(w + 0.14, 0.16, d + 0.12, 0, h - 0.08, 0.03, makeMat('#78350F', { roughness: 0.6 }));
        addBox(w + 0.1, 0.12, d + 0.08, 0, 0.06, 0.02, makeMat('#78350F', { roughness: 0.6 }));
        addBox(0.11, h - 0.24, d + 0.04, -w / 2 + 0.055, h / 2, 0, terraMat);
        addBox(0.11, h - 0.24, d + 0.04, w / 2 - 0.055, h / 2, 0, terraMat);
        // Subtle warm backlit glow plane behind the jaali
        addBox(w - 0.22, h - 0.3, 0.02, 0, h / 2, -d * 0.35, makeMat('#FDE68A', { roughness: 0.5, emissive: '#F59E0B', emissiveIntensity: litIntensity(0.95, 0.18) }), false);
        const cols = Math.max(4, Math.floor((w - 0.22) / 0.26));
        const rows = Math.max(5, Math.floor((h - 0.28) / 0.34));
        for (let i = 0; i <= cols; i++) {
          const lx = -(w - 0.22) / 2 + ((w - 0.22) * i) / cols;
          addBox(0.035, h - 0.28, d * 0.6, lx, h / 2, 0, terraMat);
        }
        for (let j = 0; j <= rows; j++) {
          const ly = 0.14 + ((h - 0.28) * j) / rows;
          addBox(w - 0.22, 0.035, d * 0.6, 0, ly, 0, terraMat);
        }
        // Decorative diamond motif inside alternating cells
        for (let i = 0; i < cols; i++) {
          for (let j = 0; j < rows; j++) {
            if ((i + j) % 2 !== 0) continue;
            const cx = -(w - 0.22) / 2 + ((w - 0.22) * (i + 0.5)) / cols;
            const cy = 0.14 + ((h - 0.28) * (j + 0.5)) / rows;
            const dm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, d * 0.52), terraMat);
            dm.position.set(cx, cy, 0);
            dm.rotation.z = Math.PI / 4;
            group.add(dm);
          }
        }
      } else if (eStyle === 'diagonal_kinetic_fins') {
        // Anodized outer frame + rotated diagonal metallic fins + thin glowing accent edge
        const finMat = makeMat(el.color || '#1E293B', { roughness: 0.28, metalness: 0.72 });
        const accLedMat = makeMat('#38BDF8', {
          roughness: 0.18,
          emissive: '#38BDF8',
          emissiveIntensity: litIntensity(1.65, 0.4),
        });
        addBox(w, 0.09, d, 0, h - 0.045, 0, frameMat);
        addBox(w, 0.09, d, 0, 0.045, 0, frameMat);
        addBox(0.08, h, d, -w / 2 + 0.04, h / 2, 0, frameMat);
        addBox(0.08, h, d, w / 2 - 0.04, h / 2, 0, frameMat);
        const finCount = Math.max(6, Math.min(10, Math.floor(w / 0.18)));
        for (let i = 0; i < finCount; i++) {
          const lx = -w / 2 + 0.1 + ((w - 0.2) * (i + 0.5)) / finCount;
          const fin = new THREE.Mesh(new THREE.BoxGeometry(0.045, h - 0.2, d * 0.88), finMat);
          fin.position.set(lx, h / 2, 0);
          fin.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.52;
          fin.castShadow = !isSoftwareGl;
          group.add(fin);
        }
        addBox(0.028, h - 0.18, 0.028, w / 2 - 0.02, h / 2, d / 2, accLedMat, false);
      } else if (eStyle === 'curtain_diagrid_glass') {
        // Structural anodized mullion-transom grid + tinted reflective glass pane + diagonal braces
        const glassMat = glassMatFromTier(exteriorTier, clippingPlanes, isSoftwareGl);
        const blueLedMat = makeMat('#BAE6FD', {
          roughness: 0.18,
          emissive: '#38BDF8',
          emissiveIntensity: litIntensity(1.25, 0.3),
        });
        addBox(w - 0.06, h - 0.06, 0.035, 0, h / 2, -0.02, glassMat, false);
        const mCols = Math.max(2, Math.floor(w / 0.52));
        const mRows = Math.max(2, Math.floor(h / 0.85));
        for (let i = 0; i <= mCols; i++) {
          const lx = -w / 2 + (w * i) / mCols;
          addBox(0.055, h, d * 0.85, lx, h / 2, 0, frameMat);
        }
        for (let j = 0; j <= mRows; j++) {
          const ly = (h * j) / mRows;
          addBox(w, 0.055, d * 0.72, 0, ly, 0, frameMat);
        }
        // Subtle diagonal architectural fin accent
        const diagLen = Math.hypot(w * 0.88, h * 0.45);
        const diag = new THREE.Mesh(new THREE.BoxGeometry(diagLen, 0.045, d * 0.92), makeMat('#0284C7', { roughness: 0.25, metalness: 0.65 }));
        diag.position.set(0, h * 0.5, 0.01);
        diag.rotation.z = Math.atan2(h * 0.45, w * 0.88);
        group.add(diag);
        addBox(w - 0.06, 0.026, 0.03, 0, 0.05, d / 2 - 0.02, blueLedMat, false);
      } else {
        // tropical_breezeblock: checkerboard terracotta breeze-blocks + integrated green planter trough!
        const planterMat = makeMat('#475569', { roughness: 0.68, bumpMap: textures.concreteBump });
        const leafMat = makeMat('#15803D', { roughness: 0.78 });
        // Bottom integrated concrete planter box with greenery
        const troughH = Math.min(0.32, h * 0.14);
        addBox(w + 0.08, troughH, d + 0.14, 0, troughH / 2, 0.04, planterMat);
        const shrubCount = Math.max(4, Math.floor(w / 0.34));
        for (let i = 0; i < shrubCount; i++) {
          const sx = -w / 2 + (w * (i + 0.5)) / shrubCount;
          const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14 + (i % 2) * 0.03, 0), leafMat);
          bush.position.set(sx, troughH + 0.09, 0.06);
          group.add(bush);
        }
        // Top timber cap
        addBox(w + 0.06, 0.09, d + 0.06, 0, h - 0.045, 0, woodMat);
        // Perforated checkerboard breeze-block grid
        const bCols = Math.max(4, Math.floor(w / 0.24));
        const usableH = Math.max(0.6, h - troughH - 0.12);
        const bRows = Math.max(4, Math.floor(usableH / 0.24));
        const cellW = w / bCols;
        const cellH = usableH / bRows;
        for (let r = 0; r < bRows; r++) {
          for (let c = 0; c < bCols; c++) {
            const bx = -w / 2 + (c + 0.5) * cellW;
            const by = troughH + (r + 0.5) * cellH;
            if ((r + c) % 2 === 0) {
              // Solid hollow frame block with center aperture feel
              addBox(cellW * 0.92, cellH * 0.24, d, bx, by + cellH * 0.34, 0, terraMat);
              addBox(cellW * 0.92, cellH * 0.24, d, bx, by - cellH * 0.34, 0, terraMat);
              addBox(cellW * 0.22, cellH * 0.92, d, bx - cellW * 0.34, by, 0, terraMat);
              addBox(cellW * 0.22, cellH * 0.92, d, bx + cellW * 0.34, by, 0, terraMat);
            } else {
              // Subtle terracotta spacer block
              addBox(cellW * 0.88, cellH * 0.88, d * 0.42, bx, by, -d * 0.16, terraMat);
            }
          }
        }
      }
      break;
    }

    case 'gate': {
      const frameMat = makeMat(
        exteriorTier === 'Ultra' ? '#D4AF37' : exteriorTier === 'Premium' ? '#0F172A' : el.color,
        { roughness: exteriorTier === 'Normal' ? 0.35 : 0.2, metalness: exteriorTier === 'Normal' ? 0.75 : 0.9 }
      );
      const woodMat = makeMat(exteriorTier === 'Ultra' ? '#450A0A' : '#78350F', {
        roughness: 0.45,
        map: textures.wood,
      });
      const pillarMat = makeMat(
        exteriorTier === 'Ultra' ? '#1E293B' : exteriorTier === 'Premium' ? '#334155' : '#475569',
        { roughness: exteriorTier === 'Normal' ? 0.72 : 0.35, bumpMap: textures.concreteBump }
      );
      const capMat = makeMat(exteriorTier === 'Ultra' ? '#D4AF37' : '#1E293B', {
        roughness: 0.3,
        metalness: exteriorTier === 'Ultra' ? 0.85 : 0.2,
      });
      const globeMat = makeMat('#FFFBEB', {
        roughness: 0.15,
        emissive: '#FDE68A',
        emissiveIntensity: litIntensity(1.9, 0.45),
      });

      const pillarH = h + 0.3;
      for (const px of [-w / 2 + 0.16, w / 2 - 0.16]) {
        addBox(0.4, pillarH, 0.44, px, pillarH / 2, 0, pillarMat);
        addBox(0.48, 0.08, 0.52, px, pillarH + 0.04, 0, capMat);
        if (exteriorTier === 'Ultra') {
          addBox(0.42, 0.04, 0.46, px, pillarH - 0.18, 0, globeMat, false);
        }
        const globe = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), globeMat);
        globe.position.set(px, pillarH + 0.18, 0);
        group.add(globe);
      }

      const innerW = Math.max(1.2, w - 0.7);
      addBox(innerW, 0.08, d, 0, h - 0.04, 0, frameMat);
      addBox(innerW, 0.08, d, 0, 0.06, 0, frameMat);
      const bars = exteriorTier === 'Normal' ? 10 : 12;
      for (let i = 0; i < bars; i++) {
        const bx = -innerW / 2 + (innerW * (i + 0.5)) / bars;
        addBox(0.14, h - 0.16, d * 0.7, bx, h / 2, 0, i % 2 === 0 ? woodMat : frameMat);
      }
      break;
    }

    case 'car_parking': {
      const bodyMat = makeMat(el.color, { roughness: 0.2, metalness: 0.65 });
      const glassMat = makeMat('#0F172A', { roughness: 0.1, metalness: 0.4 });
      const tireMat = makeMat('#111827', { roughness: 0.9 });
      addBox(w, h * 0.42, d, 0, h * 0.35, 0, bodyMat);
      addBox(w * 0.84, h * 0.36, d * 0.56, 0, h * 0.72, -d * 0.06, glassMat);
      for (const [wx, wz] of [
        [-w / 2 + 0.06, -d * 0.32],
        [w / 2 - 0.06, -d * 0.32],
        [-w / 2 + 0.06, d * 0.32],
        [w / 2 - 0.06, d * 0.32],
      ]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14), tireMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.32, wz);
        wheel.castShadow = !isSoftwareGl;
        group.add(wheel);
      }
      break;
    }

    case 'tree': {
      const trunkMat = makeMat('#5C4033', { roughness: 0.92 });
      const leafMat1 = makeMat(el.color || '#15803D', { roughness: 0.85 });
      const leafMat2 = makeMat('#16A34A', { roughness: 0.82 });
      const leafMat3 = makeMat('#22C55E', { roughness: 0.82 });
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, h * 0.46, 10), trunkMat);
      trunk.position.set(0, h * 0.23, 0);
      trunk.castShadow = !isSoftwareGl;
      group.add(trunk);
      const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(w * 0.48, 1), leafMat1);
      c1.position.set(0, h * 0.62, 0);
      c1.castShadow = !isSoftwareGl;
      group.add(c1);
      const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(w * 0.34, 1), leafMat2);
      c2.position.set(w * 0.16, h * 0.78, 0.1);
      c2.castShadow = !isSoftwareGl;
      group.add(c2);
      const c3 = new THREE.Mesh(new THREE.DodecahedronGeometry(w * 0.3, 1), leafMat3);
      c3.position.set(-w * 0.18, h * 0.72, -0.12);
      c3.castShadow = !isSoftwareGl;
      group.add(c3);
      break;
    }

    case 'aerocon_panel': {
      const mat = makeMat(el.color, {
        roughness: 0.62,
        metalness: 0.06,
        transparent: xrayStructural,
        opacity: xrayStructural ? 0.22 : 1.0,
        depthWrite: !xrayStructural,
      });
      const seamMat = makeMat('#475569', {
        roughness: 0.4,
        metalness: 0.7,
        transparent: xrayStructural,
        opacity: xrayStructural ? 0.22 : 1.0,
        depthWrite: !xrayStructural,
      });
      const canCarve = Math.abs(el.rotationY) < 0.05 && floorPortals.length > 0;
      const { spanX, thick, wallLen, pieces } = canCarve
        ? computeWallPieces(el, floorPortals)
        : {
            spanX: w >= d,
            thick: w >= d ? d : w,
            wallLen: w >= d ? w : d,
            pieces: [
              { sCenter: 0, sLen: w >= d ? w : d, yCenter: h / 2, yLen: h, atBottom: true, atTop: true },
            ],
          };

      for (const pc of pieces) {
        if (spanX) {
          addBox(pc.sLen, pc.yLen, thick, pc.sCenter, pc.yCenter, 0, mat);
          if (pc.atBottom) {
            addBox(pc.sLen, 0.045, thick + 0.015, pc.sCenter, 0.0225, 0, seamMat);
          }
          if (pc.atTop) {
            addBox(pc.sLen, 0.045, thick + 0.015, pc.sCenter, h - 0.0225, 0, seamMat);
          }
        } else {
          addBox(thick, pc.yLen, pc.sLen, 0, pc.yCenter, pc.sCenter, mat);
          if (pc.atBottom) {
            addBox(thick + 0.015, 0.045, pc.sLen, 0, 0.0225, pc.sCenter, seamMat);
          }
          if (pc.atTop) {
            addBox(thick + 0.015, 0.045, pc.sLen, 0, h - 0.0225, pc.sCenter, seamMat);
          }
        }
      }

      // 0.6m vertical module H-channel grooves clipped strictly to wall piers
      const panelCount = Math.max(2, Math.min(24, Math.floor(wallLen / 0.65)));
      for (let i = 1; i < panelCount; i++) {
        const offset = -wallLen / 2 + (wallLen * i) / panelCount;
        for (const pc of pieces) {
          if (offset > pc.sCenter - pc.sLen / 2 + 0.05 && offset < pc.sCenter + pc.sLen / 2 - 0.05) {
            const grooveH = Math.max(0.08, pc.yLen - 0.06);
            if (spanX) {
              addBox(0.022, grooveH, thick + 0.014, offset, pc.yCenter, 0, seamMat, false);
            } else {
              addBox(thick + 0.014, grooveH, 0.022, 0, pc.yCenter, offset, seamMat, false);
            }
          }
        }
      }
      break;
    }

    case 'urinal': {
      const cerMat = makeMat('#FFFFFF', { roughness: 0.16 });
      const chromeMat = makeMat('#CBD5E1', { roughness: 0.2, metalness: 0.9 });
      addBox(w * 0.9, h * 0.88, d * 0.25, 0, h * 0.44, -d * 0.34, cerMat);
      addBox(w, h * 0.42, d * 0.68, 0, h * 0.24, d * 0.06, cerMat);
      addBox(0.06, 0.16, 0.06, 0, h + 0.06, -d * 0.26, chromeMat);
      break;
    }

    case 'shower': {
      const chromeMat = makeMat('#CBD5E1', { roughness: 0.18, metalness: 0.92 });
      const glassMat = makeMat('#BAE6FD', { roughness: 0.08, transparent: true, opacity: 0.42 });
      // Vertical riser pipe & mixer
      addBox(0.035, h * 0.65, 0.035, 0, h * 0.52, -d * 0.42, chromeMat);
      addBox(0.18, 0.07, 0.08, 0, h * 0.35, -d * 0.38, chromeMat);
      // Overhead rain shower arm + head
      addBox(0.035, 0.035, d * 0.38, 0, h * 0.84, -d * 0.24, chromeMat);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.025, 14), chromeMat);
      head.position.set(0, h * 0.82, -d * 0.06);
      group.add(head);
      // Toughened glass shower screen
      addBox(0.02, h * 0.88, d * 0.95, -w * 0.46, h * 0.44, 0, glassMat, false);
      break;
    }

    case 'rolling_shutter': {
      const spanX = w >= d;
      const shutW = spanX ? w : d;
      const thick = spanX ? d : w;
      const hoodMat = makeMat('#334155', { roughness: 0.4, metalness: 0.72 });
      const slatMat = makeMat(el.color, { roughness: 0.42, metalness: 0.65 });
      const slats = walkMode ? 2 : 10;
      const bottomMinY = walkMode ? h - 0.78 : 0.12;
      const slatSpan = walkMode ? 0.36 : h - 0.46;
      if (spanX) {
        addBox(shutW + 0.08, 0.36, thick + 0.18, 0, h - 0.18, 0, hoodMat);
        addBox(0.07, h, thick + 0.06, -shutW / 2 + 0.035, h / 2, 0, hoodMat);
        addBox(0.07, h, thick + 0.06, shutW / 2 - 0.035, h / 2, 0, hoodMat);
        for (let s = 0; s < slats; s++) {
          const sy = bottomMinY + (slatSpan * s) / slats;
          addBox(shutW - 0.12, Math.max(0.08, slatSpan / slats - 0.015), 0.045, 0, sy, 0, slatMat);
        }
      } else {
        addBox(thick + 0.18, 0.36, shutW + 0.08, 0, h - 0.18, 0, hoodMat);
        addBox(thick + 0.06, h, 0.07, 0, h / 2, -shutW / 2 + 0.035, hoodMat);
        addBox(thick + 0.06, h, 0.07, 0, h / 2, shutW / 2 - 0.035, hoodMat);
        for (let s = 0; s < slats; s++) {
          const sy = bottomMinY + (slatSpan * s) / slats;
          addBox(0.045, Math.max(0.08, slatSpan / slats - 0.015), shutW - 0.12, 0, sy, 0, slatMat);
        }
      }
      break;
    }

    case 'pantry_counter': {
      const bodyMat = makeMat('#475569', { roughness: 0.5 });
      const topMat = makeMat('#0F172A', { roughness: 0.22, metalness: 0.2 });
      const steelMat = makeMat('#CBD5E1', { roughness: 0.25, metalness: 0.85 });
      const upperMat = makeMat('#E2E8F0', { roughness: 0.4 });
      addBox(w, 0.82, d, 0, 0.41, 0, bodyMat);
      addBox(w + 0.04, 0.05, d + 0.04, 0, 0.845, 0, topMat);
      addBox(Math.min(0.65, w * 0.28), 0.03, d * 0.65, w * 0.2, 0.875, 0, steelMat);
      addBox(0.04, 0.26, 0.04, w * 0.2, 1.0, -d * 0.25, steelMat);
      addBox(w, 0.55, d * 0.52, 0, 1.85, -d * 0.22, upperMat);
      break;
    }

    case 'industrial_machine': {
      const plinthMat = makeMat('#F59E0B', { roughness: 0.6 });
      const frameMat = makeMat(el.color, { roughness: 0.35, metalness: 0.65 });
      const steelMat = makeMat('#94A3B8', { roughness: 0.25, metalness: 0.85 });
      const darkMat = makeMat('#1E293B', { roughness: 0.4, metalness: 0.5 });
      const screenMat = makeMat('#0EA5E9', { roughness: 0.15, emissive: '#0284C7' });
      // Safety plinth & workbed
      addBox(w, 0.22, d, 0, 0.11, 0, plinthMat);
      addBox(w * 0.86, 0.65, d * 0.84, 0, 0.54, 0, darkMat);
      addBox(w * 0.68, 0.16, d * 0.72, 0, 0.94, 0, steelMat);
      // Twin vertical gantry columns
      const colW = Math.min(0.45, w * 0.14);
      addBox(colW, h - 0.35, d * 0.34, -w * 0.38, (h - 0.15) / 2, 0, frameMat);
      addBox(colW, h - 0.35, d * 0.34, w * 0.38, (h - 0.15) / 2, 0, frameMat);
      // Overhead cross gantry beam
      addBox(w * 0.92, Math.min(0.55, h * 0.14), d * 0.4, 0, h - Math.min(0.32, h * 0.08), 0, frameMat);
      // Central hydraulic spindle ram
      const ram = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.14, h * 0.38, 14),
        steelMat
      );
      ram.position.set(0, h * 0.62, 0);
      ram.castShadow = !isSoftwareGl;
      group.add(ram);
      // CNC operator control cabinet + glowing HMI screen
      addBox(0.55, 1.45, 0.45, w * 0.42, 0.82, d * 0.38, darkMat);
      addBox(0.36, 0.28, 0.04, w * 0.42, 1.32, d * 0.61, screenMat, false);
      break;
    }

    case 'xray_scanner': {
      const shellMat = makeMat(el.color || '#F8FAFC', { roughness: 0.22, metalness: 0.08 });
      const baseMat = makeMat('#CBD5E1', { roughness: 0.35, metalness: 0.55 });
      const trimMat = makeMat('#0284C7', { roughness: 0.25, metalness: 0.3 });
      const boreMat = makeMat('#0F172A', { roughness: 0.45, metalness: 0.2 });
      const padMat = makeMat('#E0F2FE', { roughness: 0.55 });
      const laserMat = makeMat('#38BDF8', {
        roughness: 0.12,
        emissive: '#38BDF8',
        emissiveIntensity: dev.lightsOn ? 1.65 : 0.45,
      });
      const warnMat = makeMat('#F59E0B', {
        roughness: 0.2,
        emissive: '#F59E0B',
        emissiveIntensity: dev.lightsOn ? 1.4 : 0.25,
      });
      const tableZ = d * 0.22;
      const gantryZ = -d * 0.22;
      // Floor mounting plate
      addBox(w * 0.94, 0.06, d * 0.92, 0, 0.03, 0, baseMat);
      // Gantry pedestal & outer ring housing
      const gantryR = Math.min(w * 0.44, h * 0.42);
      const boreR = gantryR * 0.46;
      const gantryY = Math.max(gantryR + 0.12, h * 0.54);
      addBox(w * 0.88, 0.46, d * 0.34, 0, 0.26, gantryZ, baseMat);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(gantryR * 0.74, gantryR * 0.26, 16, 28),
        shellMat
      );
      ring.position.set(0, gantryY, gantryZ);
      ring.castShadow = !isSoftwareGl;
      group.add(ring);
      // Blue diagnostic trim & glowing bore alignment ring
      const accentRing = new THREE.Mesh(
        new THREE.TorusGeometry(gantryR * 0.88, 0.032, 10, 28),
        trimMat
      );
      accentRing.position.set(0, gantryY, gantryZ + d * 0.1);
      group.add(accentRing);
      const boreGlow = new THREE.Mesh(
        new THREE.TorusGeometry(boreR, 0.02, 8, 24),
        laserMat
      );
      boreGlow.position.set(0, gantryY, gantryZ + 0.05);
      group.add(boreGlow);
      // Amber radiation active beacon on crown
      const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.09, 12), warnMat);
      beacon.position.set(0, gantryY + gantryR + 0.05, gantryZ);
      group.add(beacon);
      // Motorized cantilevered scan table + patient cradle pad
      addBox(0.56, 0.66, d * 0.42, 0, 0.36, tableZ + 0.14, baseMat);
      addBox(0.68, 0.08, d * 0.78, 0, 0.72, tableZ - 0.12, boreMat);
      addBox(0.6, 0.06, d * 0.74, 0, 0.79, tableZ - 0.12, padMat);
      break;
    }

    case 'icu_equipment': {
      const alumMat = makeMat('#CBD5E1', { roughness: 0.28, metalness: 0.82 });
      const bodyMat = makeMat('#F8FAFC', { roughness: 0.25, metalness: 0.1 });
      const trimMat = makeMat(el.color || '#0284C7', { roughness: 0.3, metalness: 0.4 });
      const bezelMat = makeMat('#0F172A', { roughness: 0.35 });
      const screenMat = makeMat('#10B981', {
        roughness: 0.15,
        emissive: '#10B981',
        emissiveIntensity: dev.lightsOn ? 1.45 : 0.4,
      });
      const o2Mat = makeMat('#0284C7', { roughness: 0.3, metalness: 0.5 });
      // Wheeled star base & central mast
      addBox(w * 0.9, 0.06, d * 0.88, 0, 0.05, 0, alumMat);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, h * 0.92, 12), alumMat);
      mast.position.set(0, h * 0.46, -d * 0.1);
      mast.castShadow = !isSoftwareGl;
      group.add(mast);
      // Ventilator turbine module + medical gas cylinders at lower rack
      addBox(w * 0.72, 0.34, d * 0.58, 0, 0.56, 0.04, bodyMat);
      addBox(w * 0.74, 0.05, d * 0.6, 0, 0.74, 0.04, trimMat);
      for (const cx of [-w * 0.2, w * 0.2]) {
        const cyl = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.055, 0.42, 12),
          cx < 0 ? o2Mat : bodyMat
        );
        cyl.position.set(cx, 0.28, -d * 0.18);
        group.add(cyl);
      }
      // Dual infusion syringe pumps mid-height
      addBox(w * 0.56, 0.12, d * 0.32, 0, 1.02, 0.06, bodyMat);
      addBox(w * 0.56, 0.12, d * 0.32, 0, 1.18, 0.06, bodyMat);
      // Multiparameter vital signs monitor + glowing ECG display
      addBox(w * 0.78, 0.34, 0.14, 0, Math.min(h - 0.18, 1.48), 0.08, bezelMat);
      addBox(w * 0.68, 0.25, 0.025, 0, Math.min(h - 0.18, 1.48), 0.16, screenMat, false);
      break;
    }

    case 'roof': {
      if (el.shapeProfile === 'barrel_vault') {
        const sheetMat = makeMat(el.color, { roughness: 0.38, metalness: 0.62 });
        const trussMat = makeMat('#1E293B', { roughness: 0.35, metalness: 0.82 });
        const skyMat = makeMat('#BAE6FD', { roughness: 0.15, transparent: true, opacity: 0.52 });

        // Curved galvalume barrel-vault roof shell
        const archShape = new THREE.Shape();
        archShape.moveTo(-w / 2, 0);
        archShape.quadraticCurveTo(0, h * 1.95, w / 2, 0);
        archShape.lineTo(w / 2, 0.14);
        archShape.quadraticCurveTo(0, h * 1.95 + 0.14, -w / 2, 0.14);
        archShape.closePath();

        const shellGeo = new THREE.ExtrudeGeometry(archShape, {
          depth: d,
          bevelEnabled: false,
          curveSegments: 26,
        });
        shellGeo.translate(0, 0, -d / 2);
        const shellMesh = new THREE.Mesh(shellGeo, sheetMat);
        shellMesh.castShadow = !isSoftwareGl;
        shellMesh.receiveShadow = !isSoftwareGl;
        group.add(shellMesh);

        // Bowstring structural steel ribs underneath
        const trussGeo = new THREE.ExtrudeGeometry(archShape, {
          depth: 0.16,
          bevelEnabled: false,
          curveSegments: 22,
        });
        trussGeo.translate(0, -0.14, -0.08);
        const bayCount = 5;
        for (let b = 0; b < bayCount; b++) {
          const tz = -d / 2 + 0.25 + ((d - 0.5) * b) / (bayCount - 1);
          const rib = new THREE.Mesh(trussGeo, trussMat);
          rib.position.z = tz;
          group.add(rib);
          // Bottom tie chord
          addBox(w - 0.2, 0.12, 0.12, 0, 0.06, tz, trussMat, false);
        }

        // Curved polycarbonate translucent ridge skylight strip
        const skyCurve = new THREE.Shape();
        skyCurve.moveTo(-w * 0.18, h * 0.88);
        skyCurve.quadraticCurveTo(0, h * 1.07, w * 0.18, h * 0.88);
        skyCurve.lineTo(w * 0.18, h * 0.94);
        skyCurve.quadraticCurveTo(0, h * 1.13, -w * 0.18, h * 0.94);
        skyCurve.closePath();
        const skyGeo = new THREE.ExtrudeGeometry(skyCurve, {
          depth: d * 0.86,
          bevelEnabled: false,
          curveSegments: 14,
        });
        skyGeo.translate(0, 0, -d * 0.43);
        group.add(new THREE.Mesh(skyGeo, skyMat));
      } else if (el.shapeProfile === 'gable_roof') {
        const tileMat = makeMat(el.color, { roughness: 0.62, bumpMap: textures.concreteBump });
        const trimMat = makeMat(el.secondaryColor || '#451A03', { roughness: 0.48, map: textures.wood });
        const wallGableMat = makeMat('#F8FAFC', { roughness: 0.72 });

        // Double-sloped Mangalore/Slate Pitched Roof slopes (extruded along Z)
        const roofThick = 0.14;
        const gableShape = new THREE.Shape();
        gableShape.moveTo(-w / 2, 0);
        gableShape.lineTo(0, h);
        gableShape.lineTo(w / 2, 0);
        gableShape.lineTo(w / 2, roofThick);
        gableShape.lineTo(0, h + roofThick);
        gableShape.lineTo(-w / 2, roofThick);
        gableShape.closePath();

        const slopeGeo = new THREE.ExtrudeGeometry(gableShape, { depth: d, bevelEnabled: false });
        slopeGeo.translate(0, 0, -d / 2);
        const slopeMesh = new THREE.Mesh(slopeGeo, tileMat);
        slopeMesh.castShadow = !isSoftwareGl;
        slopeMesh.receiveShadow = !isSoftwareGl;
        group.add(slopeMesh);

        // Front & Rear solid triangular gable infill walls
        const triShape = new THREE.Shape();
        triShape.moveTo(-w / 2 + 0.35, 0);
        triShape.lineTo(0, h - 0.02);
        triShape.lineTo(w / 2 - 0.35, 0);
        triShape.closePath();
        const triGeo = new THREE.ExtrudeGeometry(triShape, { depth: d - 0.55, bevelEnabled: false });
        triGeo.translate(0, 0, -(d - 0.55) / 2);
        const triMesh = new THREE.Mesh(triGeo, wallGableMat);
        triMesh.castShadow = !isSoftwareGl;
        group.add(triMesh);

        // Ridge cap beam & overhanging fascia trim
        addBox(0.24, 0.14, d + 0.08, 0, h + roofThick + 0.02, 0, trimMat);
        addBox(0.12, 0.16, d + 0.06, -w / 2, 0.02, 0, trimMat);
        addBox(0.12, 0.16, d + 0.06, w / 2, 0.02, 0, trimMat);
      } else {
        const mat = makeMat(el.color, {
          roughness: 0.72,
          bumpMap: textures.concreteBump,
          transparent: xrayStructural,
          opacity: xrayStructural ? 0.28 : 1.0,
          depthWrite: !xrayStructural,
        });
        addBox(w, h, d, 0, h / 2, 0, mat, true);
      }
      break;
    }

    case 'fridge': {
      const steelMat = makeMat(interiorTier === 'Ultra' ? '#1E293B' : el.color || '#CBD5E1', {
        roughness: 0.22,
        metalness: 0.82,
      });
      const trimMat = makeMat(interiorTier === 'Ultra' ? '#D4AF37' : '#334155', {
        roughness: 0.35,
        metalness: 0.72,
      });
      const dispMat = makeMat('#0F172A', {
        roughness: 0.15,
        emissive: '#0284C7',
        emissiveIntensity: dev.lightsOn || dev.fridgeOpen ? 1.15 : 0.25,
      });
      const interiorMat = makeMat('#F8FAFC', { roughness: 0.22 });
      const chillLightMat = makeMat('#E0F2FE', {
        roughness: 0.1,
        emissive: '#7DD3FC',
        emissiveIntensity: dev.fridgeOpen ? 1.85 : 0.15,
      });
      const shelfMat = glassMatFromTier(interiorTier, clippingPlanes, isSoftwareGl);

      // Outer cabinet shell + recessed illuminated chill interior
      addBox(w, h, d * 0.82, 0, h / 2, -d * 0.08, steelMat);
      addBox(w * 0.88, h * 0.9, d * 0.72, 0, h * 0.5, -d * 0.01, interiorMat, false);
      addBox(w * 0.75, 0.04, 0.03, 0, h * 0.92, -d * 0.05, chillLightMat, false);
      for (const sy of [h * 0.28, h * 0.48, h * 0.68, h * 0.82]) {
        addBox(w * 0.84, 0.018, d * 0.64, 0, sy, -d * 0.01, shelfMat, false);
      }
      // Chilled beverage bottles inside fridge
      const btlColors = ['#22C55E', '#F97316', '#0284C7'];
      btlColors.forEach((col, bi) => {
        const btl = new THREE.Mesh(
          new THREE.CylinderGeometry(0.035, 0.038, 0.18, 10),
          makeMat(col, { roughness: 0.2 })
        );
        btl.position.set(-w * 0.24 + bi * (w * 0.24), h * 0.58, d * 0.05);
        group.add(btl);
      });

      // Hinged French doors (swing open when dev.fridgeOpen === true)
      const swingRad = dev.fridgeOpen ? Math.PI * 0.42 : 0;
      const leftPivot = new THREE.Group();
      leftPivot.position.set(-w * 0.48, 0, d * 0.38);
      leftPivot.rotation.y = -swingRad;
      const lDoor = new THREE.Mesh(new THREE.BoxGeometry(w * 0.47, h * 0.95, 0.04), steelMat);
      lDoor.position.set(w * 0.24, h * 0.5, 0);
      const lHandle = new THREE.Mesh(new THREE.BoxGeometry(0.025, h * 0.44, 0.04), trimMat);
      lHandle.position.set(w * 0.43, h * 0.6, 0.035);
      const disp = new THREE.Mesh(new THREE.BoxGeometry(w * 0.22, 0.22, 0.02), dispMat);
      disp.position.set(w * 0.2, h * 0.68, 0.025);
      leftPivot.add(lDoor, lHandle, disp);

      const rightPivot = new THREE.Group();
      rightPivot.position.set(w * 0.48, 0, d * 0.38);
      rightPivot.rotation.y = swingRad;
      const rDoor = new THREE.Mesh(new THREE.BoxGeometry(w * 0.47, h * 0.95, 0.04), steelMat);
      rDoor.position.set(-w * 0.24, h * 0.5, 0);
      const rHandle = new THREE.Mesh(new THREE.BoxGeometry(0.025, h * 0.44, 0.04), trimMat);
      rHandle.position.set(-w * 0.43, h * 0.6, 0.035);
      rightPivot.add(rDoor, rHandle);

      group.add(leftPivot, rightPivot);
      break;
    }

    case 'washing_machine': {
      const bodyMat = makeMat(el.color || '#F1F5F9', { roughness: 0.32, metalness: 0.2 });
      const darkMat = makeMat('#0F172A', { roughness: 0.22, metalness: 0.55 });
      const chromeMat = makeMat('#CBD5E1', { roughness: 0.2, metalness: 0.88 });
      const ledMat = makeMat(dev.washingActive ? '#22C55E' : '#38BDF8', {
        roughness: 0.15,
        emissive: dev.washingActive ? '#22C55E' : '#38BDF8',
        emissiveIntensity: dev.washingActive ? 1.8 : 0.35,
      });
      addBox(w, h - 0.04, d * 0.92, 0, (h - 0.04) / 2 + 0.04, -d * 0.02, bodyMat);
      addBox(w * 0.96, 0.04, d * 0.9, 0, 0.02, 0, darkMat);
      addBox(w * 0.34, 0.11, 0.025, -w * 0.26, h - 0.11, d * 0.45, bodyMat, false);
      addBox(w * 0.48, 0.09, 0.025, w * 0.2, h - 0.11, d * 0.45, ledMat, false);

      // Chrome porthole bezel + rotating inner stainless wash drum
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.31, w * 0.31, 0.05, 20), chromeMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, h * 0.46, d * 0.45);
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: '#93C5FD',
        roughness: 0.08,
        transparent: true,
        opacity: 0.38,
        clippingPlanes,
      });
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.24, w * 0.24, 0.03, 18), glassMat);
      glass.rotation.x = Math.PI / 2;
      glass.position.set(0, h * 0.46, d * 0.47);
      group.add(ring, glass);

      const drumPivot = new THREE.Group();
      drumPivot.position.set(0, h * 0.46, d * 0.43);
      const drumBack = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.22, w * 0.22, 0.03, 16), chromeMat);
      drumBack.rotation.x = Math.PI / 2;
      drumPivot.add(drumBack);
      const clothColors = ['#EF4444', '#3B82F6', '#F59E0B'];
      clothColors.forEach((c, idx) => {
        const ang = (idx * Math.PI * 2) / 3;
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.03), makeMat(c, { roughness: 0.8 }));
        pad.position.set(Math.cos(ang) * w * 0.11, Math.sin(ang) * w * 0.11, 0.01);
        drumPivot.add(pad);
      });
      group.add(drumPivot);
      if (dev.washingActive) {
        handles?.washerDrums.push(drumPivot);
      }
      break;
    }

    case 'microwave': {
      const bodyMat = makeMat(el.color || '#1E293B', { roughness: 0.28, metalness: 0.65 });
      const glassMat = makeMat(dev.kitchenActive ? '#FB923C' : '#09090B', {
        roughness: 0.1,
        metalness: 0.3,
        emissive: dev.kitchenActive ? '#EA580C' : '#000000',
        emissiveIntensity: dev.kitchenActive ? 1.45 : 0,
      });
      const steelMat = makeMat('#CBD5E1', { roughness: 0.22, metalness: 0.85 });
      const ledMat = makeMat('#22C55E', {
        roughness: 0.2,
        emissive: '#22C55E',
        emissiveIntensity: dev.kitchenActive ? 1.6 : 0.4,
      });
      addBox(w, h, d, 0, h / 2, 0, bodyMat);
      addBox(w * 0.66, h * 0.78, 0.025, -w * 0.11, h * 0.5, d / 2 + 0.008, glassMat, false);
      addBox(0.025, h * 0.62, 0.035, w * 0.16, h * 0.5, d / 2 + 0.03, steelMat, false);
      addBox(w * 0.18, h * 0.24, 0.02, w * 0.36, h * 0.72, d / 2 + 0.01, ledMat, false);
      break;
    }

    case 'geyser': {
      const tankMat = makeMat(el.color || '#F8FAFC', { roughness: 0.26, metalness: 0.15 });
      const capMat = makeMat('#1E293B', { roughness: 0.38, metalness: 0.4 });
      const ledMat = makeMat('#EF4444', {
        roughness: 0.2,
        emissive: '#EF4444',
        emissiveIntensity: dev.lightsOn ? 1.1 : 0.2,
      });
      const hoseMat = makeMat('#CBD5E1', { roughness: 0.25, metalness: 0.8 });
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.46, w * 0.46, h * 0.78, 16), tankMat);
      cyl.position.set(0, h * 0.52, 0);
      cyl.castShadow = !isSoftwareGl;
      const topCap = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.47, w * 0.47, h * 0.08, 16), capMat);
      topCap.position.set(0, h * 0.94, 0);
      const botCap = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.47, w * 0.47, h * 0.08, 16), capMat);
      botCap.position.set(0, h * 0.12, 0);
      group.add(cyl, topCap, botCap);
      addBox(0.08, 0.04, 0.02, 0, h * 0.24, d * 0.46, ledMat, false);
      addBox(0.03, h * 0.18, 0.03, -w * 0.18, 0.04, 0, hoseMat, false);
      addBox(0.03, h * 0.18, 0.03, w * 0.18, 0.04, 0, hoseMat, false);
      break;
    }

    case 'water_purifier': {
      const bodyMat = makeMat(el.color || '#F8FAFC', { roughness: 0.22 });
      const winMat = makeMat('#0284C7', {
        roughness: 0.12,
        transparent: true,
        opacity: 0.76,
        emissive: dev.kitchenActive || dev.lightsOn ? '#0EA5E9' : '#000000',
        emissiveIntensity: dev.kitchenActive ? 1.2 : dev.lightsOn ? 0.4 : 0,
      });
      const chromeMat = makeMat('#CBD5E1', { roughness: 0.2, metalness: 0.9 });
      addBox(w, h, d, 0, h / 2, 0, bodyMat);
      addBox(w * 0.72, h * 0.46, 0.025, 0, h * 0.52, d / 2 + 0.01, winMat, false);
      addBox(0.03, 0.09, 0.08, 0, h * 0.14, d / 2 + 0.045, chromeMat, false);
      break;
    }

    case 'study_desk': {
      const woodMat = makeMat(el.color || '#92400E', { roughness: 0.48, map: textures.wood });
      const legMat = makeMat('#1E293B', { roughness: 0.35, metalness: 0.75 });
      const screenMat = makeMat('#0F172A', {
        roughness: 0.12,
        emissive: '#3B82F6',
        emissiveIntensity: dev.lightsOn ? 0.85 : 0.15,
      });
      const lampMat = makeMat('#FDE68A', {
        roughness: 0.2,
        emissive: '#FDE68A',
        emissiveIntensity: litIntensity(1.4, 0.7),
      });
      addBox(w, 0.045, d, 0, h - 0.025, 0, woodMat);
      addBox(w * 0.28, h - 0.05, d * 0.92, w * 0.34, (h - 0.05) / 2, 0, woodMat);
      addBox(0.05, h - 0.05, 0.05, -w * 0.45, (h - 0.05) / 2, -d * 0.42, legMat);
      addBox(0.05, h - 0.05, 0.05, -w * 0.45, (h - 0.05) / 2, d * 0.42, legMat);
      addBox(0.06, 0.16, 0.06, -w * 0.05, h + 0.08, -d * 0.25, legMat);
      addBox(0.56, 0.34, 0.03, -w * 0.05, h + 0.28, -d * 0.22, screenMat);
      addBox(0.04, 0.32, 0.04, -w * 0.36, h + 0.16, -d * 0.25, legMat);
      addBox(0.14, 0.06, 0.14, -w * 0.36, h + 0.34, -d * 0.22, lampMat, false);
      break;
    }

    case 'coffee_table': {
      const woodMat = makeMat(el.color || '#78350F', { roughness: 0.45, map: textures.wood });
      const glassMat = makeMat('#BAE6FD', { roughness: 0.08, transparent: true, opacity: 0.65 });
      addBox(w, 0.04, d, 0, h - 0.02, 0, glassMat);
      addBox(w * 0.86, 0.035, d * 0.78, 0, h * 0.36, 0, woodMat);
      for (const [lx, lz] of [
        [-w * 0.42, -d * 0.4],
        [w * 0.42, -d * 0.4],
        [-w * 0.42, d * 0.4],
        [w * 0.42, d * 0.4],
      ]) {
        addBox(0.05, h - 0.04, 0.05, lx, (h - 0.04) / 2, lz, woodMat);
      }
      break;
    }

    case 'dressing_table': {
      const woodMat = makeMat(el.color || '#92400E', { roughness: 0.48, map: textures.wood });
      const mirrorMat = makeMat('#BAE6FD', {
        roughness: 0.06,
        metalness: 0.55,
        emissive: '#FEF08A',
        emissiveIntensity: litIntensity(0.75, 0.3),
      });
      const stoolMat = makeMat('#475569', { roughness: 0.7 });
      addBox(w, 0.74, d, 0, 0.37, 0, woodMat);
      addBox(w * 0.68, h - 0.78, 0.04, 0, 0.74 + (h - 0.78) / 2, -d * 0.42, woodMat);
      addBox(w * 0.58, h - 0.88, 0.025, 0, 0.74 + (h - 0.78) / 2, -d * 0.39, mirrorMat, false);
      addBox(0.42, 0.42, 0.36, 0, 0.21, d * 0.72, stoolMat);
      break;
    }

    case 'shoe_rack': {
      const woodMat = makeMat(el.color || '#78350F', { roughness: 0.5, map: textures.wood });
      const handleMat = makeMat('#CBD5E1', { roughness: 0.25, metalness: 0.85 });
      addBox(w, h, d, 0, h / 2, 0, woodMat);
      for (const sx of [-w * 0.24, w * 0.24]) {
        addBox(w * 0.42, h * 0.82, 0.025, sx, h * 0.48, d / 2 + 0.01, woodMat, false);
        addBox(0.14, 0.025, 0.03, sx, h * 0.8, d / 2 + 0.03, handleMat, false);
      }
      break;
    }

    case 'wall_shelf': {
      const matLower = `${el.material} ${el.roomLabel ?? ''} ${el.name}`.toLowerCase();
      const isMedical =
        matLower.includes('hospital') ||
        matLower.includes('ward') ||
        matLower.includes('icu') ||
        matLower.includes('doctor') ||
        matLower.includes('sterile') ||
        matLower.includes('ss 304');
      const isIndustrial =
        matLower.includes('industrial') ||
        matLower.includes('qc') ||
        matLower.includes('tool') ||
        matLower.includes('store') ||
        matLower.includes('archive') ||
        matLower.includes('office') ||
        matLower.includes('commercial');

      const plankMat = isMedical
        ? makeMat('#E2E8F0', { roughness: 0.24, metalness: 0.82 })
        : isIndustrial
          ? makeMat(el.color || '#334155', { roughness: 0.42, metalness: 0.58 })
          : makeMat(
              interiorTier === 'Ultra' ? '#451A03' : el.color || '#78350F',
              { roughness: 0.45, map: textures.wood }
            );
      const backMat = isMedical
        ? makeMat('#BAE6FD', { roughness: 0.3 })
        : makeMat('#1E293B', { roughness: 0.55, metalness: 0.3 });
      const bracketMat = makeMat(interiorTier === 'Ultra' && !isMedical && !isIndustrial ? '#D4AF37' : '#475569', {
        roughness: 0.28,
        metalness: 0.82,
      });

      // Wall-mounted back cleat rail + 2 vertical uprights
      addBox(w, h * 0.96, 0.024, 0, h * 0.48, -d / 2 + 0.012, backMat, false);
      for (const ux of [-w * 0.36, w * 0.36]) {
        addBox(0.032, h * 0.94, 0.035, ux, h * 0.47, -d / 2 + 0.03, bracketMat, false);
      }

      // 3 Horizontal cantilevered shelf tiers with support L-brackets
      const levels = [h * 0.14, h * 0.52, h * 0.88];
      levels.forEach((ly, idx) => {
        addBox(w, 0.03, d, 0, ly, 0, plankMat);
        for (const ux of [-w * 0.36, w * 0.36]) {
          addBox(0.028, 0.065, d * 0.72, ux, ly - 0.045, -d * 0.08, bracketMat, false);
        }
        // Items placed cleanly on shelves
        if (isMedical) {
          addBox(w * 0.24, 0.11, d * 0.55, -w * 0.26, ly + 0.07, 0.01, makeMat('#F8FAFC', { roughness: 0.3 }), false);
          addBox(w * 0.22, 0.12, d * 0.5, 0.04, ly + 0.075, 0.01, makeMat(idx === 1 ? '#0284C7' : '#10B981', { roughness: 0.35 }), false);
          const bottle = new THREE.Mesh(
            new THREE.CylinderGeometry(0.035, 0.035, 0.13, 8),
            makeMat('#38BDF8', { roughness: 0.2, transparent: true, opacity: 0.85 })
          );
          bottle.position.set(w * 0.3, ly + 0.08, 0.01);
          group.add(bottle);
        } else if (isIndustrial) {
          addBox(w * 0.24, 0.13, d * 0.65, -w * 0.28, ly + 0.08, 0.02, makeMat('#1D4ED8', { roughness: 0.5 }), false);
          addBox(w * 0.24, 0.13, d * 0.65, 0, ly + 0.08, 0.02, makeMat('#D97706', { roughness: 0.5 }), false);
          addBox(w * 0.22, 0.15, d * 0.6, w * 0.28, ly + 0.09, 0.02, makeMat('#0F766E', { roughness: 0.45 }), false);
        } else {
          // Home decorative books, storage baskets & spice/planter jars
          addBox(0.04, 0.15, d * 0.62, -w * 0.32, ly + 0.09, 0, makeMat('#DC2626', { roughness: 0.6 }), false);
          addBox(0.04, 0.17, d * 0.62, -w * 0.27, ly + 0.1, 0, makeMat('#2563EB', { roughness: 0.6 }), false);
          addBox(0.04, 0.14, d * 0.62, -w * 0.22, ly + 0.085, 0, makeMat('#D97706', { roughness: 0.6 }), false);
          const jar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.045, 0.042, 0.13, 10),
            makeMat(idx === 2 ? '#16A34A' : '#F8FAFC', { roughness: 0.35 })
          );
          jar.position.set(w * 0.24, ly + 0.08, 0);
          group.add(jar);
        }
      });
      break;
    }

    case 'reception_desk': {
      const bodyMat = makeMat(
        interiorTier === 'Ultra' ? '#450A0A' : interiorTier === 'Premium' ? '#78350F' : el.color || '#334155',
        { roughness: 0.4, map: interiorTier === 'Normal' ? undefined : textures.wood }
      );
      const topMat = makeMat(interiorTier === 'Ultra' ? '#FEF3C7' : '#F8FAFC', {
        roughness: 0.16,
        metalness: 0.12,
      });
      const fasciaMat = makeMat(
        interiorTier === 'Ultra' ? '#FEF08A' : interiorTier === 'Premium' ? '#D4AF37' : '#CBD5E1',
        {
          roughness: 0.2,
          metalness: interiorTier === 'Ultra' ? 0.15 : 0.75,
          emissive: interiorTier === 'Ultra' ? '#FDE68A' : '#000000',
          emissiveIntensity: interiorTier === 'Ultra' ? litIntensity(1.3, 0.85) : 0,
        }
      );
      const screenMat = makeMat('#0F172A', {
        roughness: 0.12,
        emissive: '#38BDF8',
        emissiveIntensity: dev.lightsOn ? 0.85 : 0.2,
      });
      // Main desk body + raised visitor transaction counter + front architectural fascia
      addBox(w, 0.78, d * 0.84, 0, 0.39, -d * 0.04, bodyMat);
      addBox(w * 0.96, 0.3, 0.32, 0, 0.93, d * 0.26, bodyMat);
      addBox(w * 1.02, 0.045, 0.38, 0, 1.09, d * 0.26, topMat);
      addBox(w * 0.94, 0.66, 0.04, 0, 0.42, d * 0.42, fasciaMat, false);
      if (interiorTier === 'Ultra') {
        addBox(w * 0.98, 0.04, 0.04, 0, 0.04, d * 0.43, makeMat('#D4AF37', { roughness: 0.2, metalness: 0.92 }), false);
      }
      // Dual workstation monitor facing staff side
      addBox(0.56, 0.34, 0.035, -w * 0.14, 0.98, -d * 0.04, screenMat);
      addBox(0.08, 0.16, 0.08, -w * 0.14, 0.84, -d * 0.04, makeMat('#1E293B', { roughness: 0.4 }));
      break;
    }

    case 'switch_socket': {
      const bezelMat = makeMat(interiorTier === 'Ultra' ? '#D4AF37' : '#94A3B8', {
        roughness: 0.24,
        metalness: 0.78,
      });
      if (options.showcaseTextures) {
        const plateMat = new THREE.MeshStandardMaterial({
          color: '#FFFFFF',
          map: options.showcaseTextures.switchboardFace,
          roughness: 0.22,
          metalness: 0.08,
          clippingPlanes,
        });
        addBox(w + 0.02, h + 0.02, d * 0.55, 0, h / 2, 0, bezelMat, false);
        addBox(w, h, d * 0.65, 0, h / 2, d * 0.28, plateMat, false);
      } else {
        const plateMat = makeMat(
          interiorTier === 'Ultra' ? '#D4AF37' : interiorTier === 'Premium' ? '#0F172A' : '#F8FAFC',
          { roughness: 0.18, metalness: interiorTier === 'Ultra' ? 0.88 : interiorTier === 'Premium' ? 0.35 : 0.08 }
        );
        addBox(w + 0.02, h + 0.02, d * 0.55, 0, h / 2, 0, bezelMat, false);
        addBox(w, h, d, 0, h / 2, d * 0.25, plateMat, false);
        const states = [
          dev.lightsOn,
          dev.fansOn,
          dev.tvOn,
          dev.kitchenActive,
          dev.acOn,
          dev.washingActive,
        ];
        for (let i = 0; i < states.length; i++) {
          const sx = -w * 0.34 + (i * w * 0.68) / 5;
          const on = states[i];
          const swMat = makeMat(interiorTier === 'Premium' ? '#334155' : '#E2E8F0', { roughness: 0.3 });
          addBox(w * 0.11, h * 0.46, 0.015, sx, h * 0.52, d * 0.78, swMat, false);
          const led = makeMat(on ? '#22C55E' : '#EF4444', {
            roughness: 0.15,
            emissive: on ? '#22C55E' : '#991B1B',
            emissiveIntensity: on ? 1.8 : 0.25,
          });
          addBox(0.014, 0.014, 0.01, sx, h * 0.82, d * 0.82, led, false);
        }
      }
      break;
    }

    case 'ac_unit': {
      const bodyMat = makeMat(
        interiorTier === 'Ultra' ? '#1E293B' : el.color || '#F1F5F9',
        { roughness: 0.22, metalness: interiorTier === 'Ultra' ? 0.45 : 0.12 }
      );
      const trimMat = makeMat(interiorTier === 'Ultra' ? '#D4AF37' : '#94A3B8', {
        roughness: 0.25,
        metalness: 0.75,
      });
      const ledMat = makeMat(dev.acOn ? '#38BDF8' : '#334155', {
        roughness: 0.12,
        emissive: dev.acOn ? '#0EA5E9' : '#000000',
        emissiveIntensity: dev.acOn ? 1.75 : 0,
      });
      addBox(w, h, d, 0, h / 2, 0, bodyMat);
      addBox(w * 0.94, 0.018, 0.02, 0, h * 0.42, d / 2 + 0.006, trimMat, false);
      addBox(0.14, 0.05, 0.015, w * 0.3, h * 0.52, d / 2 + 0.008, ledMat, false);
      // Oscillating lower airflow vane
      const vaneGroup = new THREE.Group();
      vaneGroup.position.set(0, 0.04, d / 2);
      const vane = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.018, 0.045), trimMat);
      vane.position.set(0, 0, 0.018);
      vaneGroup.rotation.x = dev.acOn ? 0.35 : 0;
      vaneGroup.add(vane);
      group.add(vaneGroup);
      if (dev.acOn) {
        handles?.acVanes.push(vaneGroup);
      }
      break;
    }

    case 'peb_portal': {
      const steelMat = makeMat(el.color || '#334155', { roughness: 0.34, metalness: 0.78 });
      const flangeMat = makeMat('#1E293B', { roughness: 0.28, metalness: 0.85 });
      const halfSpan = w / 2;
      const rafterLen = Math.hypot(halfSpan, h);
      const slopeAng = Math.atan2(h, halfSpan);

      // Left & Right Pitched Built-Up Tapered Rafters (Web + Top/Bottom Flanges)
      for (const side of [-1, 1]) {
        const rafterGrp = new THREE.Group();
        rafterGrp.position.set(side * (halfSpan / 2), h / 2, 0);
        rafterGrp.rotation.z = -side * slopeAng;
        const web = new THREE.Mesh(new THREE.BoxGeometry(rafterLen, 0.26, Math.max(0.08, d * 0.28)), steelMat);
        const topF = new THREE.Mesh(new THREE.BoxGeometry(rafterLen, 0.04, Math.min(0.24, d * 0.68)), flangeMat);
        topF.position.y = 0.14;
        const botF = new THREE.Mesh(new THREE.BoxGeometry(rafterLen, 0.04, Math.min(0.24, d * 0.68)), flangeMat);
        botF.position.y = -0.14;
        rafterGrp.add(web, topF, botF);
        group.add(rafterGrp);

        // Eave Haunch Gusset Bracket
        addBox(0.58, 0.36, Math.min(0.22, d * 0.6), side * (halfSpan - 0.32), 0.14, 0, flangeMat);
      }
      // Ridge Crown Tie Gusset + Tension Sag Tie Bar
      addBox(0.62, 0.34, Math.min(0.24, d * 0.65), 0, h - 0.08, 0, flangeMat);
      addBox(w * 0.94, 0.045, 0.045, 0, 0.08, 0, flangeMat);
      break;
    }

    case 'peb_purlin': {
      const purMat = makeMat(el.color || '#CBD5E1', { roughness: 0.28, metalness: 0.82 });
      addBox(0.05, h, d, 0, h / 2, 0, purMat);
      addBox(w, 0.035, d, w * 0.35, h - 0.018, 0, purMat, false);
      addBox(w, 0.035, d, -w * 0.35, 0.018, 0, purMat, false);
      break;
    }

    case 'exhaust': {
      if (el.floorLevel === 99) {
        const ssMat = makeMat(el.color || '#E2E8F0', { roughness: 0.2, metalness: 0.88 });
        const darkMat = makeMat('#334155', { roughness: 0.38, metalness: 0.7 });
        const curb = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.42, w * 0.48, h * 0.32, 16), darkMat);
        curb.position.y = h * 0.16;
        const globe = new THREE.Mesh(new THREE.SphereGeometry(w * 0.42, 16, 12), ssMat);
        globe.scale.set(1, 0.72, 1);
        globe.position.y = h * 0.58;
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.24, w * 0.34, 0.06, 16), darkMat);
        cap.position.y = h * 0.9;
        group.add(curb, globe, cap);
      } else {
        const louverMat = makeMat(el.color || '#64748B', { roughness: 0.4, metalness: 0.45 });
        const bladeMat = makeMat('#1E293B', { roughness: 0.4 });
        addBox(w, h, d, 0, h / 2, 0, louverMat);
        addBox(w * 0.72, h * 0.72, d + 0.02, 0, h / 2, 0, bladeMat, false);
      }
      break;
    }

    case 'name_board': {
      const acpMat = makeMat('#1E293B', { roughness: 0.28, metalness: 0.78 });
      const trimColor = el.color || '#0284C7';
      const trimMat = makeMat(trimColor, { roughness: 0.25, metalness: 0.55 });
      const lowerNote = `${el.name} ${el.notes ?? ''}`.toLowerCase();
      const theme: 'hospital' | 'industrial' | 'apartment' =
        lowerNote.includes('hospital') || lowerNote.includes('canteen')
          ? 'hospital'
          : lowerNote.includes('apartment') || lowerNote.includes('residen')
            ? 'apartment'
            : 'industrial';
      const rawParts = (el.notes || el.name).split('|');
      const boardTitle = (rawParts[0] || el.name).replace(/Front Facade Nameplate/i, '').trim();
      const boardSub =
        rawParts[1]?.trim() ||
        (theme === 'hospital'
          ? 'MULTI-SPECIALITY HOSPITAL'
          : theme === 'apartment'
            ? 'RESIDENCES & APARTMENTS'
            : 'INDUSTRIAL FACILITY');
      const faceTex = createSignboardTexture(boardTitle, boardSub, theme, textures.maxAnisotropy);
      const faceMat = new THREE.MeshStandardMaterial({
        map: faceTex,
        emissiveMap: faceTex,
        emissive: new THREE.Color('#FFFFFF'),
        emissiveIntensity: dev.lightsOn ? (nightMode ? 1.15 : 0.42) : 0,
        roughness: 0.22,
        metalness: 0.12,
        clippingPlanes,
      });

      // Anodized ACP cassette box + top/bottom LED trim & side mounting cleats
      addBox(w + 0.08, h + 0.08, d, 0, h / 2, 0, acpMat);
      addBox(w + 0.1, 0.04, d + 0.02, 0, h + 0.03, 0, trimMat, false);
      addBox(w + 0.1, 0.04, d + 0.02, 0, -0.02, 0, trimMat, false);
      // Support brackets anchoring rear to parapet/wall
      addBox(0.08, h * 0.55, 0.2, -w * 0.36, h / 2, -d / 2 - 0.08, acpMat, false);
      addBox(0.08, h * 0.55, 0.2, w * 0.36, h / 2, -d / 2 - 0.08, acpMat, false);

      const frontFace = new THREE.Mesh(new THREE.PlaneGeometry(w, h), faceMat);
      frontFace.position.set(0, h / 2, d / 2 + 0.01);
      group.add(frontFace);
      const backFace = new THREE.Mesh(new THREE.PlaneGeometry(w, h), faceMat);
      backFace.position.set(0, h / 2, -d / 2 - 0.01);
      backFace.rotation.y = Math.PI;
      group.add(backFace);
      break;
    }

    case 'light_fixture': {
      const isLit = dev.lightsOn;
      const lowerName = `${el.name} ${el.notes ?? ''}`.toLowerCase();
      const bodyMat = makeMat('#1E293B', { roughness: 0.35, metalness: 0.8 });
      const glowMat = makeMat(isLit ? (nightMode ? '#FEF08A' : '#FFFBEB') : '#94A3B8', {
        roughness: 0.15,
        emissive: isLit ? (nightMode ? '#FEF08A' : '#FFFBEB') : '#000000',
        emissiveIntensity: isLit ? (nightMode ? 2.4 : 1.25) : 0,
        envMapIntensity: 1.0,
      });

      if (lowerName.includes('sconce') || lowerName.includes('facade_updown')) {
        // Architectural Cylinder Bi-Directional Up-Down Sconce
        const sconceBody = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 16), bodyMat);
        sconceBody.castShadow = !isSoftwareGl;
        addBox(0.09, 0.12, 0.035, 0, 0, -0.04, bodyMat, false);
        const topLens = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.015, 16), glowMat);
        topLens.position.y = 0.11;
        const btmLens = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.015, 16), glowMat);
        btmLens.position.y = -0.11;
        group.add(sconceBody, topLens, btmLens);

        if (isLit) {
          const washMat = new THREE.MeshBasicMaterial({
            color: new THREE.Color(nightMode ? '#FDE047' : '#FEF08A'),
            transparent: true,
            opacity: nightMode ? 0.38 : 0.22,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
          });
          const upCone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.52, 16, 1, true), washMat);
          upCone.position.set(0, 0.36, -0.01);
          upCone.rotation.x = Math.PI;
          const downCone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.52, 16, 1, true), washMat);
          downCone.position.set(0, -0.36, -0.01);
          group.add(upCone, downCone);
        }
      } else if (lowerName.includes('soffit') || lowerName.includes('top_soffit')) {
        // Recessed Soffit Puck Downlight
        const trimRing = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 16), bodyMat);
        const puckLens = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.016, 16), glowMat);
        puckLens.position.y = -0.005;
        group.add(trimRing, puckLens);

        if (isLit) {
          const washMat = new THREE.MeshBasicMaterial({
            color: new THREE.Color(nightMode ? '#FFFBEB' : '#FEF08A'),
            transparent: true,
            opacity: nightMode ? 0.34 : 0.18,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
          });
          const downCone = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.72, 16, 1, true), washMat);
          downCone.position.set(0, -0.36, 0);
          group.add(downCone);
        }
      } else if (lowerName.includes('fascia') || lowerName.includes('strip')) {
        // Continuous Warm LED Fascia Glow Strip
        addBox(w, 0.035, 0.035, 0, 0, 0, bodyMat, false);
        addBox(w, 0.024, 0.024, 0, -0.008, 0.01, glowMat, false);
        if (isLit) {
          const stripHaloMat = new THREE.MeshBasicMaterial({
            color: new THREE.Color(nightMode ? '#FDE047' : '#FEF08A'),
            transparent: true,
            opacity: nightMode ? 0.28 : 0.14,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
          });
          const haloCurtain = new THREE.Mesh(new THREE.PlaneGeometry(w, nightMode ? 0.56 : 0.34), stripHaloMat);
          haloCurtain.position.set(0, nightMode ? -0.28 : -0.17, 0.018);
          group.add(haloCurtain);
        }
      } else if (lowerName.includes('lantern') || lowerName.includes('pier')) {
        // Compound Gate Pier Cube Lantern
        addBox(0.24, 0.03, 0.24, 0, 0.015, 0, bodyMat, false);
        addBox(0.18, 0.22, 0.18, 0, 0.14, 0, glowMat, false);
        addBox(0.02, 0.22, 0.02, -0.09, 0.14, -0.09, bodyMat, false);
        addBox(0.02, 0.22, 0.02, 0.09, 0.14, -0.09, bodyMat, false);
        addBox(0.02, 0.22, 0.02, -0.09, 0.14, 0.09, bodyMat, false);
        addBox(0.02, 0.22, 0.02, 0.09, 0.14, 0.09, bodyMat, false);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.08, 4), bodyMat);
        cap.position.set(0, 0.28, 0);
        cap.rotation.y = Math.PI / 4;
        group.add(cap);
        if (isLit) {
          const lanternAuraMat = new THREE.MeshBasicMaterial({
            color: new THREE.Color(nightMode ? '#FDE047' : '#FEF08A'),
            transparent: true,
            opacity: nightMode ? 0.26 : 0.12,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          });
          const aura = new THREE.Mesh(new THREE.SphereGeometry(nightMode ? 0.34 : 0.24, 14, 12), lanternAuraMat);
          aura.position.set(0, 0.14, 0);
          group.add(aura);
        }
      } else if (lowerName.includes('uplighter')) {
        // Ground Inset Brass Well Uplighter
        const brassBezel = makeMat('#B45309', { roughness: 0.22, metalness: 0.85 });
        const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.025, 16), brassBezel);
        const uplens = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.024, 16), glowMat);
        uplens.position.y = 0.004;
        group.add(bezel, uplens);

        if (isLit) {
          const washMat = new THREE.MeshBasicMaterial({
            color: new THREE.Color(nightMode ? '#FDE047' : '#FEF08A'),
            transparent: true,
            opacity: nightMode ? 0.35 : 0.2,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
          });
          const upCone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.62, 16, 1, true), washMat);
          upCone.position.set(0, 0.32, 0);
          upCone.rotation.x = Math.PI;
          group.add(upCone);
        }
      } else {
        // Standard room ceiling panel light / high bay
        addBox(w, h, d, 0, h / 2, 0, glowMat);
        addBox(w + 0.04, 0.02, d + 0.04, 0, h / 2, 0, bodyMat, false);
      }
      break;
    }

    default: {
      // Standard or Curved structural, masonry, slab, or equipment geometry
      const isStruct = el.discipline === 'Structural' || el.discipline === 'Foundation';
      const isWall = el.category === 'wall' || el.category === 'parapet';
      const isUpperSlab = el.category === 'slab' && (el.floorLevel >= 1 || el.floorLevel === 99);
      const isTranslucentXray = xrayStructural && (isWall || isUpperSlab);
      const isMatteWall = isWall && !el.name.toLowerCase().includes('curtain');
      const mat = makeMat(el.color, {
        roughness: isStruct ? 0.88 : isMatteWall ? 0.9 : 0.72,
        metalness: el.category === 'db_panel' ? 0.65 : el.category === 'column' ? 0.04 : 0.03,
        bumpMap: isWall ? textures.plasterBump : isStruct ? textures.concreteBump : undefined,
        bumpScale: isWall ? 0.012 : 0.02,
        roughnessMap: isStruct ? textures.concreteRough : undefined,
        envMapIntensity: isStruct || isMatteWall ? 0.45 : 0.72,
        transparent: isTranslucentXray,
        opacity: xrayStructural && isWall ? 0.22 : xrayStructural && isUpperSlab ? 0.34 : 1.0,
        depthWrite: !isTranslucentXray,
      });

      if (el.category === 'footing' && el.shapeProfile === 'cylindrical') {
        const r = Math.max(0.14, Math.min(w, d) / 2);
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.96, h, 20), mat);
        shaft.position.set(0, h / 2, 0);
        shaft.castShadow = !isSoftwareGl;
        shaft.receiveShadow = !isSoftwareGl;
        const collarMat = makeMat('#64748B', { roughness: 0.72, bumpMap: textures.concreteBump });
        const topCollar = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.12, r, 0.18, 20), collarMat);
        topCollar.position.set(0, h - 0.09, 0);
        const toeBell = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.96, r * 1.24, 0.28, 20), collarMat);
        toeBell.position.set(0, 0.14, 0);
        group.add(shaft, topCollar, toeBell);
        break;
      }

      if (el.category === 'column' && el.shapeProfile === 'cylindrical') {
        const r = Math.max(0.08, Math.min(w, d) / 2);
        const colCyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24), mat);
        colCyl.position.set(0, h / 2, 0);
        colCyl.castShadow = !isSoftwareGl;
        colCyl.receiveShadow = !isSoftwareGl;
        const capMat = makeMat('#CBD5E1', { roughness: 0.6, metalness: 0.15 });
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.32, r, 0.14, 24), capMat);
        cap.position.set(0, h - 0.07, 0);
        const base = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.28, 0.14, 24), capMat);
        base.position.set(0, 0.07, 0);
        group.add(colCyl, cap, base);
        break;
      }

      if (el.category === 'parapet' && el.shapeProfile === 'curved_crest') {
        const crestShape = new THREE.Shape();
        crestShape.moveTo(-w / 2, 0);
        crestShape.lineTo(-w / 2, h * 0.56);
        crestShape.quadraticCurveTo(0, h * 1.42, w / 2, h * 0.56);
        crestShape.lineTo(w / 2, 0);
        crestShape.closePath();
        const crestGeo = new THREE.ExtrudeGeometry(crestShape, {
          depth: d,
          bevelEnabled: true,
          bevelThickness: 0.015,
          bevelSize: 0.015,
          bevelSegments: 2,
          curveSegments: 28,
        });
        crestGeo.translate(0, 0, -d / 2);
        const crestMesh = new THREE.Mesh(crestGeo, mat);
        crestMesh.castShadow = !isSoftwareGl;
        crestMesh.receiveShadow = !isSoftwareGl;
        group.add(crestMesh);

        // Swept metallic coping rail crowning the arch crest
        const copingMat = makeMat('#334155', { roughness: 0.3, metalness: 0.8 });
        const copingCurve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(-w / 2, h * 0.58, 0),
          new THREE.Vector3(0, h * 1.44, 0),
          new THREE.Vector3(w / 2, h * 0.58, 0)
        );
        const copingTube = new THREE.Mesh(new THREE.TubeGeometry(copingCurve, 28, d * 0.42, 8, false), copingMat);
        group.add(copingTube);
        break;
      }

      if (el.shapeProfile === 'curved_arc' && (el.category === 'wall' || el.category === 'slab')) {
        if (el.category === 'slab') {
          const bayShape = new THREE.Shape();
          bayShape.moveTo(-w / 2, -d / 2);
          bayShape.bezierCurveTo(-w * 0.42, d * 0.95, w * 0.42, d * 0.95, w / 2, -d / 2);
          bayShape.closePath();
          const baySlabGeo = new THREE.ExtrudeGeometry(bayShape, {
            depth: h,
            bevelEnabled: true,
            bevelThickness: 0.015,
            bevelSize: 0.015,
            bevelSegments: 2,
            curveSegments: 26,
          });
          baySlabGeo.rotateX(Math.PI / 2);
          baySlabGeo.translate(0, h, 0);
          const mesh = new THREE.Mesh(baySlabGeo, mat);
          mesh.castShadow = !isSoftwareGl;
          mesh.receiveShadow = !isSoftwareGl;
          group.add(mesh);
          break;
        }

        // Curved bay wall: solid lower curved apron + panoramic curved glass ribbon + upper lintel curve
        const curve3 = new THREE.CubicBezierCurve3(
          new THREE.Vector3(-w / 2, 0, -d / 2),
          new THREE.Vector3(-w * 0.38, 0, d * 0.65),
          new THREE.Vector3(w * 0.38, 0, d * 0.65),
          new THREE.Vector3(w / 2, 0, -d / 2)
        );
        const pts = curve3.getPoints(24);
        const sillH = Math.min(0.85, h * 0.3);
        const lintelY = Math.max(sillH + 0.8, h - 0.55);

        const lowerApron = new THREE.Mesh(buildCurvedRibbonGeo(pts, 0, sillH, 0.2), mat);
        lowerApron.castShadow = !isSoftwareGl;
        lowerApron.receiveShadow = !isSoftwareGl;
        const upperLintel = new THREE.Mesh(buildCurvedRibbonGeo(pts, lintelY, h, 0.2), mat);
        upperLintel.castShadow = !isSoftwareGl;
        group.add(lowerApron, upperLintel);

        const curvedWarm = windowEmissive > 0.05;
        const glassMat = new THREE.MeshPhysicalMaterial({
          color: curvedWarm ? '#FDE68A' : '#8AD3F5',
          roughness: 0.05,
          metalness: 0.12,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          reflectivity: 0.95,
          envMapIntensity: 1.55,
          transparent: true,
          opacity: isSoftwareGl ? 0.56 : 0.46,
          transmission: isSoftwareGl ? 0 : 0.54,
          emissive: new THREE.Color(curvedWarm ? '#F59E0B' : '#000000'),
          emissiveIntensity: curvedWarm ? windowEmissive : 0,
          clippingPlanes,
        });
        const curvedGlass = new THREE.Mesh(buildCurvedRibbonGeo(pts, sillH, lintelY, 0.04), glassMat);
        group.add(curvedGlass);

        // Mullions along curve
        const mullionMat = makeMat('#334155', { roughness: 0.3, metalness: 0.75 });
        for (let m = 0; m <= 1; m += 0.25) {
          const mp = curve3.getPoint(m);
          const mul = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, lintelY - sillH, 8), mullionMat);
          mul.position.set(mp.x, (sillH + lintelY) / 2, mp.z);
          group.add(mul);
        }
        break;
      }

      if (el.category === 'slab' && el.cutouts && el.cutouts.length > 0 && el.shapeProfile !== 'curved_arc') {
        const slabShape = new THREE.Shape();
        slabShape.moveTo(-w / 2, -d / 2);
        slabShape.lineTo(w / 2, -d / 2);
        slabShape.lineTo(w / 2, d / 2);
        slabShape.lineTo(-w / 2, d / 2);
        slabShape.closePath();

        for (const cut of el.cutouts) {
          const lx = cut.x - el.position[0];
          const lz = cut.z - el.position[2];
          const hx1 = Math.max(-w / 2 + 0.08, lx - cut.width / 2);
          const hx2 = Math.min(w / 2 - 0.08, lx + cut.width / 2);
          const hz1 = Math.max(-d / 2 + 0.08, lz - cut.depth / 2);
          const hz2 = Math.min(d / 2 - 0.08, lz + cut.depth / 2);
          if (hx2 - hx1 > 0.25 && hz2 - hz1 > 0.25) {
            const hole = new THREE.Path();
            // Clockwise winding opposite CCW outer slab boundary
            hole.moveTo(hx1, hz1);
            hole.lineTo(hx1, hz2);
            hole.lineTo(hx2, hz2);
            hole.lineTo(hx2, hz1);
            hole.closePath();
            slabShape.holes.push(hole);
          }
        }

        const cutSlabGeo = new THREE.ExtrudeGeometry(slabShape, { depth: h, bevelEnabled: false });
        cutSlabGeo.rotateX(Math.PI / 2);
        cutSlabGeo.translate(0, h, 0);
        const cutMesh = new THREE.Mesh(cutSlabGeo, mat);
        cutMesh.castShadow = !isSoftwareGl;
        cutMesh.receiveShadow = !isSoftwareGl;
        group.add(cutMesh);
        break;
      }

      const shouldCarve =
        el.category === 'wall' &&
        Math.abs(el.rotationY) < 0.05 &&
        floorPortals.length > 0 &&
        !el.name.toLowerCase().includes('compound');

      if (shouldCarve) {
        const { spanX, thick, pieces } = computeWallPieces(el, floorPortals);
        for (const pc of pieces) {
          if (spanX) {
            addBox(pc.sLen, pc.yLen, thick, pc.sCenter, pc.yCenter, 0, mat, true);
          } else {
            addBox(thick, pc.yLen, pc.sLen, 0, pc.yCenter, pc.sCenter, mat, true);
          }
        }
      } else {
        addBox(w, h, d, 0, h / 2, 0, mat, el.category !== 'backfill');
      }
      break;
    }
  }

  group.position.set(el.position[0], el.position[1], el.position[2]);
  group.rotation.y = el.rotationY;
  tagBimTree(group, el.bimId);
  return group;
}
