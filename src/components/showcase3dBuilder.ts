import * as THREE from 'three';
import type { BimElement, RoomZone } from '../bim/types';
import {
  classifyRoomTileKind,
  parsePhotoTheme,
  parseShowcaseFeature,
  parseUnderStairIdea,
  type ShowcaseFeatureTag,
} from '../bim/showcaseHouseEngine';
import type { ShowcaseTexturesBundle } from '../bim/textures3d';

function addBox(
  group: THREE.Group,
  bw: number,
  bh: number,
  bd: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  cast = true
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  group.add(m);
  return m;
}

function addCyl(
  group: THREE.Group,
  rt: number,
  rb: number,
  ch: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  segs = 14
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, ch, segs), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  group.add(m);
  return m;
}

function buildUnderStairGroup(
  el: BimElement,
  group: THREE.Group,
  clippingPlanes: THREE.Plane[]
): void {
  const [w, h, d] = el.dimensions;
  const idea = parseUnderStairIdea(el) ?? 'reading_nook';

  const mk = (
    color: string,
    opts: Partial<THREE.MeshStandardMaterialParameters> = {}
  ) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness: 0.52,
      metalness: 0.05,
      clippingPlanes,
      ...opts,
    });

  const oakMat = mk('#92400E', { roughness: 0.45 });
  const darkWood = mk('#451A03', { roughness: 0.42 });
  const creamMat = mk('#F8FAFC', { roughness: 0.7 });
  const cushionMat = mk('#D97706', { roughness: 0.88 });
  const brassMat = mk('#D4AF37', { roughness: 0.22, metalness: 0.86 });
  const glassMat = mk('#BAE6FD', {
    roughness: 0.08,
    metalness: 0.2,
    transparent: true,
    opacity: 0.42,
  });
  const ledMat = mk('#FEF3C7', {
    emissive: '#FDE68A',
    emissiveIntensity: 1.25,
    roughness: 0.2,
  });

  switch (idea) {
    case 'reading_nook': {
      addBox(group, w, 0.44, d * 0.82, 0, 0.22, 0.04, oakMat);
      addBox(group, w * 0.94, 0.09, d * 0.74, 0, 0.48, 0.05, cushionMat);
      addBox(group, w * 0.26, h * 0.92, d * 0.65, -w * 0.37, h * 0.46, -0.06, oakMat);
      for (const sy of [0.35, 0.72, 1.08]) {
        addBox(group, w * 0.22, 0.03, d * 0.58, -w * 0.37, sy, -0.05, creamMat);
      }
      // Throw pillows & warm wall sconce
      addBox(group, 0.24, 0.24, 0.08, w * 0.28, 0.64, -d * 0.22, mk('#0F766E', { roughness: 0.9 }));
      addBox(group, 0.22, 0.22, 0.08, w * 0.08, 0.63, -d * 0.22, mk('#F59E0B', { roughness: 0.9 }));
      addBox(group, 0.08, 0.14, 0.08, w * 0.32, 1.15, -d * 0.32, ledMat, false);
      break;
    }
    case 'home_bar_pantry': {
      addBox(group, w, 0.88, d * 0.72, 0, 0.44, -0.06, darkWood);
      addBox(group, w + 0.04, 0.05, d * 0.78, 0, 0.9, -0.04, creamMat);
      // Espresso machine + glowing shelf
      addBox(group, 0.28, 0.3, 0.24, -w * 0.22, 1.07, -0.08, mk('#1E293B', { metalness: 0.6, roughness: 0.3 }));
      addBox(group, w * 0.7, 0.03, 0.24, 0.06, 1.32, -d * 0.22, oakMat);
      addBox(group, w * 0.62, 0.02, 0.04, 0.06, 1.29, -d * 0.28, ledMat, false);
      // Twin bar stools
      for (const sx of [-w * 0.2, w * 0.22]) {
        addCyl(group, 0.15, 0.15, 0.05, sx, 0.62, d * 0.38, mk('#92400E', { roughness: 0.45 }));
        addCyl(group, 0.025, 0.03, 0.6, sx, 0.3, d * 0.38, mk('#0F172A', { metalness: 0.8, roughness: 0.25 }));
      }
      break;
    }
    case 'pullout_storage': {
      const cols = 4;
      const bw = w / cols;
      for (let i = 0; i < cols; i++) {
        const ch = h * (0.48 + (i / (cols - 1)) * 0.52);
        const cx = -w / 2 + bw * (i + 0.5);
        addBox(group, bw - 0.03, ch, d * 0.85, cx, ch / 2, 0, i % 2 === 0 ? mk('#E2E8F0', { roughness: 0.35 }) : mk('#CBD5E1', { roughness: 0.38 }));
        addBox(group, 0.025, 0.24, 0.03, cx + bw * 0.25, ch * 0.58, d * 0.44, brassMat);
      }
      break;
    }
    case 'zen_pebble_garden': {
      addBox(group, w, 0.14, d * 0.88, 0, 0.07, 0, darkWood);
      addBox(group, w - 0.12, 0.06, d * 0.76, 0, 0.15, 0, mk('#E7E5E4', { roughness: 0.92 }));
      // Stepping stones
      for (let i = -1; i <= 1; i++) {
        addBox(group, 0.34, 0.05, 0.24, i * 0.42, 0.18, 0.08, mk('#64748B', { roughness: 0.8 }));
      }
      // Sculptural planters + warm uplight
      for (const px of [-w * 0.3, w * 0.26]) {
        addCyl(group, 0.16, 0.12, 0.28, px, 0.3, -0.14, mk('#D6D3D1', { roughness: 0.75 }));
        const leaf = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.22, 0),
          mk('#15803D', { roughness: 0.82 })
        );
        leaf.position.set(px, 0.62, -0.14);
        leaf.castShadow = true;
        group.add(leaf);
      }
      addCyl(group, 0.06, 0.06, 0.04, 0, 0.2, -0.12, ledMat);
      break;
    }
    case 'study_wfh_desk': {
      addBox(group, w * 0.96, 0.055, d * 0.66, 0, 0.74, -0.08, oakMat);
      addBox(group, 0.06, 0.74, d * 0.6, -w * 0.44, 0.37, -0.08, darkWood);
      addBox(group, 0.34, 0.74, d * 0.6, w * 0.3, 0.37, -0.08, mk('#F1F5F9', { roughness: 0.4 }));
      // Monitor & keyboard + study chair
      addBox(group, 0.56, 0.34, 0.03, -0.08, 1.05, -0.18, mk('#0F172A', { roughness: 0.25 }));
      addBox(group, 0.06, 0.16, 0.06, -0.08, 0.82, -0.18, mk('#334155', { metalness: 0.75 }));
      addBox(group, 0.42, 0.06, 0.4, -0.1, 0.46, 0.28, mk('#1D4ED8', { roughness: 0.8 }));
      addBox(group, 0.4, 0.38, 0.06, -0.1, 0.66, 0.45, mk('#1D4ED8', { roughness: 0.8 }));
      addBox(group, w * 0.6, 0.03, 0.22, -0.1, 1.32, -d * 0.28, oakMat);
      break;
    }
    case 'puja_alcove': {
      addBox(group, w * 0.92, 0.52, d * 0.68, 0, 0.26, -0.04, mk('#F8FAFC', { roughness: 0.28 }));
      addBox(group, w * 0.98, 0.06, d * 0.74, 0, 0.54, -0.03, mk('#FEF9E7', { roughness: 0.2 }));
      // Backlit carved jaali screen
      addBox(group, w * 0.88, h * 0.66, 0.04, 0, 0.9, -d * 0.32, ledMat, false);
      for (let i = -3; i <= 3; i++) {
        addBox(group, 0.035, h * 0.66, 0.055, i * (w * 0.12), 0.9, -d * 0.29, oakMat);
      }
      addCyl(group, 0.06, 0.09, 0.22, 0, 0.68, -0.05, brassMat);
      addCyl(group, 0.04, 0.05, 0.12, -0.24, 0.63, 0.06, brassMat);
      addCyl(group, 0.04, 0.05, 0.12, 0.24, 0.63, 0.06, brassMat);
      break;
    }
    case 'wine_crockery_display': {
      addBox(group, w, 0.48, d * 0.72, 0, 0.24, -0.02, darkWood);
      addBox(group, w, h * 0.7, d * 0.58, 0, 0.48 + h * 0.35, -0.08, mk('#18181B', { roughness: 0.35 }));
      addBox(group, w * 0.9, h * 0.6, 0.03, 0, 0.48 + h * 0.35, 0.22, glassMat, false);
      for (const sy of [0.76, 1.04, 1.32]) {
        addBox(group, w * 0.88, 0.025, 0.04, 0, sy, -0.24, ledMat, false);
        for (let b = -2; b <= 2; b++) {
          addCyl(group, 0.03, 0.034, 0.18, b * (w * 0.15), sy + 0.1, -0.08, mk(b % 2 === 0 ? '#15803D' : '#92400E', { roughness: 0.22 }));
        }
      }
      break;
    }
    case 'kids_cubby_bench': {
      addBox(group, w, 0.42, d * 0.78, 0, 0.21, 0.02, mk('#FDE68A', { roughness: 0.55 }));
      const binColors = ['#38BDF8', '#FB7185', '#4ADE80', '#FBBF24'];
      const bw = (w - 0.16) / 4;
      for (let i = 0; i < 4; i++) {
        addBox(group, bw - 0.04, 0.28, d * 0.66, -w / 2 + 0.08 + bw * (i + 0.5), 0.19, 0.06, mk(binColors[i], { roughness: 0.5 }));
      }
      addBox(group, w * 0.96, 0.07, d * 0.7, 0, 0.45, 0.02, mk('#0EA5E9', { roughness: 0.85 }));
      addBox(group, w * 0.92, 0.68, 0.04, 0, 0.88, -d * 0.34, mk('#1E293B', { roughness: 0.75 }));
      break;
    }
    case 'mudroom_bike_rack': {
      addBox(group, w, 0.44, d * 0.65, 0, 0.22, 0, mk('#334155', { roughness: 0.55 }));
      addBox(group, w * 0.96, 0.06, d * 0.62, 0, 0.47, 0, oakMat);
      for (let i = -4; i <= 4; i++) {
        addBox(group, 0.04, h * 0.7, 0.03, i * (w * 0.1), 0.88, -d * 0.28, oakMat);
      }
      for (const hx of [-w * 0.28, 0, w * 0.28]) {
        addBox(group, 0.04, 0.04, 0.1, hx, 1.15, -d * 0.22, brassMat);
      }
      break;
    }
    case 'powder_vanity_niche': {
      addBox(group, w * 0.82, 0.78, d * 0.56, 0, 0.39, -0.08, mk('#475569', { roughness: 0.45 }));
      addBox(group, w * 0.86, 0.05, d * 0.6, 0, 0.8, -0.07, creamMat);
      addCyl(group, 0.19, 0.16, 0.11, 0, 0.88, -0.04, creamMat);
      addCyl(group, 0.02, 0.02, 0.18, 0.12, 0.94, -0.2, brassMat);
      // Backlit round mirror
      const mirror = addCyl(group, 0.28, 0.28, 0.03, 0, 1.24, -d * 0.32, mk('#E0F2FE', { roughness: 0.06, metalness: 0.5, emissive: '#FEF3C7', emissiveIntensity: 0.55 }), 24);
      mirror.rotation.x = Math.PI / 2;
      break;
    }
  }
}

export function buildShowcaseFeatureGroup(
  el: BimElement,
  group: THREE.Group,
  showcaseTextures: ShowcaseTexturesBundle,
  clippingPlanes: THREE.Plane[]
): boolean {
  const feat: ShowcaseFeatureTag | null = parseShowcaseFeature(el);
  if (!feat || feat === 'wall_unit') return false;

  const [w, h, d] = el.dimensions;
  const mk = (
    color: string,
    opts: Partial<THREE.MeshStandardMaterialParameters> = {}
  ) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness: 0.62,
      metalness: 0.05,
      clippingPlanes,
      ...opts,
    });

  if (feat === 'under_stair') {
    buildUnderStairGroup(el, group, clippingPlanes);
    return true;
  }

  if (feat === 'sit_out_slab') {
    const paverTex = showcaseTextures.floorTiles.sit_out_paver.clone();
    paverTex.needsUpdate = true;
    paverTex.repeat.set(Math.max(1, w / 1.4), Math.max(1, d / 1.4));
    const slabMat = mk('#57534E', { roughness: 0.78 });
    const topMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: paverTex,
      roughness: 0.68,
      metalness: 0.05,
      clippingPlanes,
    });
    const noseMat = mk('#292524', { roughness: 0.35, metalness: 0.12 });
    addBox(group, w, h - 0.04, d, 0, (h - 0.04) / 2, 0, slabMat);
    addBox(group, w + 0.06, 0.045, d + 0.06, 0, h - 0.02, 0, topMat);
    addBox(group, w + 0.1, 0.03, 0.08, 0, h - 0.015, d / 2 + 0.02, noseMat);
    // Twin granite approach steps at front center
    const stepW = Math.min(1.6, w * 0.46);
    addBox(group, stepW, h * 0.62, 0.32, 0, h * 0.31, d / 2 + 0.18, noseMat);
    addBox(group, stepW + 0.14, h * 0.32, 0.32, 0, h * 0.16, d / 2 + 0.48, topMat);
    return true;
  }

  if (feat === 'sit_out_grill') {
    const ironMat = mk(el.color || '#1E293B', { roughness: 0.32, metalness: 0.78 });
    const teakCap = mk('#7C2D12', { roughness: 0.45 });
    const lampMat = mk('#FEF3C7', {
      emissive: '#FDE68A',
      emissiveIntensity: 1.15,
      roughness: 0.2,
    });
    const postH = h;
    // 4 main corner posts + 2 gate flank posts
    const entryHalf = Math.min(0.68, w * 0.22);
    const posts: Array<[number, number]> = [
      [-w / 2 + 0.06, -d / 2 + 0.06],
      [w / 2 - 0.06, -d / 2 + 0.06],
      [-w / 2 + 0.06, d / 2 - 0.06],
      [w / 2 - 0.06, d / 2 - 0.06],
      [-entryHalf, d / 2 - 0.06],
      [entryHalf, d / 2 - 0.06],
    ];
    for (const [px, pz] of posts) {
      addBox(group, 0.08, postH, 0.08, px, postH / 2, pz, ironMat);
      if (Math.abs(pz - (d / 2 - 0.06)) < 0.05 && Math.abs(px) > entryHalf + 0.05) {
        addBox(group, 0.14, 0.12, 0.14, px, postH + 0.06, pz, lampMat, false);
      }
    }
    // Left & Right side grill rails + vertical bars
    for (const side of [-1, 1]) {
      const sx = side * (w / 2 - 0.06);
      addBox(group, 0.07, 0.06, d - 0.12, sx, postH - 0.04, 0, teakCap);
      addBox(group, 0.04, 0.04, d - 0.12, sx, 0.12, 0, ironMat);
      const count = Math.max(5, Math.floor(d / 0.22));
      for (let i = 1; i < count; i++) {
        const bz = -d / 2 + 0.08 + (i / count) * (d - 0.16);
        addBox(group, 0.025, postH - 0.16, 0.025, sx, postH / 2, bz, ironMat);
      }
    }
    // Front split wings leaving clear entry opening at center
    for (const side of [-1, 1]) {
      const span = w / 2 - entryHalf - 0.06;
      if (span <= 0.2) continue;
      const cx = side * (entryHalf + span / 2);
      addBox(group, span, 0.06, 0.07, cx, postH - 0.04, d / 2 - 0.06, teakCap);
      addBox(group, span, 0.04, 0.04, cx, 0.12, d / 2 - 0.06, ironMat);
      const count = Math.max(2, Math.floor(span / 0.22));
      for (let i = 1; i < count; i++) {
        const bx = cx - span / 2 + (i / count) * span;
        addBox(group, 0.025, postH - 0.16, 0.025, bx, postH / 2, d / 2 - 0.06, ironMat);
      }
    }
    return true;
  }

  if (feat === 'sit_out_bench') {
    const wood = mk('#92400E', { roughness: 0.48 });
    const steel = mk('#1E293B', { roughness: 0.32, metalness: 0.78 });
    const pad = mk('#F5EFE6', { roughness: 0.9 });
    // Legs
    for (const lx of [-w * 0.42, w * 0.42]) {
      addBox(group, 0.05, 0.42, d * 0.82, lx, 0.21, 0, steel);
    }
    addBox(group, w, 0.05, d * 0.88, 0, 0.44, 0, wood);
    addBox(group, w * 0.92, 0.07, d * 0.76, 0, 0.5, 0.02, pad);
    addBox(group, w, 0.3, 0.05, 0, 0.64, -d * 0.4, wood);
    // Flanking ceramic planter pot
    addCyl(group, 0.16, 0.12, 0.34, w * 0.64, 0.17, 0.05, mk('#B45339', { roughness: 0.72 }));
    const bush = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.22, 0),
      mk('#16A34A', { roughness: 0.84 })
    );
    bush.position.set(w * 0.64, 0.48, 0.05);
    group.add(bush);
    return true;
  }

  if (feat === 'roof_waterproofing') {
    const wpTex = showcaseTextures.roofWaterproof.clone();
    wpTex.needsUpdate = true;
    wpTex.repeat.set(Math.max(1, w / 2.2), Math.max(1, d / 2.2));
    const wpMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: wpTex,
      roughness: 0.48,
      metalness: 0.05,
      clippingPlanes,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const coveMat = mk('#7DD3FC', { roughness: 0.55 });
    addBox(group, w, h, d, 0, h / 2, 0, wpMat, false);
    // 150mm perimeter vatta cove fillet bands
    addBox(group, w, 0.1, 0.1, 0, 0.05, d / 2 - 0.05, coveMat, false);
    addBox(group, w, 0.1, 0.1, 0, 0.05, -d / 2 + 0.05, coveMat, false);
    addBox(group, 0.1, 0.1, d, -w / 2 + 0.05, 0.05, 0, coveMat, false);
    addBox(group, 0.1, 0.1, d, w / 2 - 0.05, 0.05, 0, coveMat, false);
    // Corner rainwaterkhurra drain grilles
    const drainMat = mk('#1E293B', { metalness: 0.85, roughness: 0.25 });
    for (const [dx, dz] of [
      [-w / 2 + 0.35, -d / 2 + 0.35],
      [w / 2 - 0.35, -d / 2 + 0.35],
    ]) {
      addBox(group, 0.24, 0.06, 0.24, dx, h + 0.01, dz, drainMat, false);
    }
    return true;
  }

  if (feat === 'toilet_waterproofing') {
    // Translucent cyan waterproofing membrane indicator on sunken wet-area slab
    const memMat = new THREE.MeshStandardMaterial({
      color: '#0EA5E9',
      transparent: true,
      opacity: 0.28,
      roughness: 0.4,
      depthWrite: false,
      clippingPlanes,
    });
    addBox(group, w, 0.016, d, 0, 0.008, 0, memMat, false);
    addBox(group, w, 0.24, 0.02, 0, 0.12, -d / 2 + 0.01, memMat, false);
    addBox(group, 0.02, 0.24, d, -w / 2 + 0.01, 0.12, 0, memMat, false);
    return true;
  }

  if (feat === 'toilet_wall_tile') {
    const dadoTex = showcaseTextures.toiletWallDado.clone();
    dadoTex.needsUpdate = true;
    dadoTex.repeat.set(Math.max(1, w / 1.15), Math.max(1, h / 1.15));
    const tileMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: dadoTex,
      roughness: 0.22,
      metalness: 0.06,
      clippingPlanes,
    });
    addBox(group, w, h, d, 0, h / 2, 0, tileMat, false);
    // Chrome top tile-edge bead trim
    addBox(group, w + 0.01, 0.028, d + 0.01, 0, h + 0.014, 0, mk('#CBD5E1', { metalness: 0.88, roughness: 0.18 }), false);
    return true;
  }

  if (feat === 'wall_photo') {
    const theme = parsePhotoTheme(el);
    const frameMat = mk('#1E293B', { roughness: 0.32, metalness: 0.2 });
    const artMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: showcaseTextures.photoFrames[theme],
      roughness: 0.42,
      metalness: 0.0,
      clippingPlanes,
    });
    addBox(group, w, h, d, 0, h / 2, 0, frameMat, false);
    addBox(group, w - 0.07, h - 0.07, 0.015, 0, h / 2, d / 2 + 0.005, artMat, false);
    return true;
  }

  return false;
}

/**
 * Generates realistic room-by-room tiled floor overlay meshes cleanly offset
 * above the structural RCC slab (+0.024m) to guarantee zero Z-fighting.
 */
export function buildRoomTileFloorsGroup(
  rooms: RoomZone[],
  plinthH: number,
  floorH: number,
  showcaseTextures: ShowcaseTexturesBundle,
  visibleFloors: (floorLevel: number) => boolean,
  clippingPlanes: THREE.Plane[]
): THREE.Group {
  const tileGroup = new THREE.Group();
  tileGroup.name = 'RoomTileFloors';

  for (const rm of rooms) {
    if (rm.isVoid || !visibleFloors(rm.floorLevel)) continue;
    const kind = classifyRoomTileKind(rm);
    const tileW = Math.max(0.8, rm.width - 0.16);
    const tileD = Math.max(0.8, rm.depth - 0.16);
    const y = plinthH + Math.max(0, rm.floorLevel) * floorH + 0.024;

    const baseTex = showcaseTextures.floorTiles[kind];
    const tex = baseTex.clone();
    tex.needsUpdate = true;
    const tileScale =
      kind === 'toilet_mosaic'
        ? 0.9
        : kind === 'kitchen_stone'
          ? 1.15
          : kind === 'wood_bedroom'
            ? 1.45
            : kind === 'marble_living'
              ? 1.6
              : 1.35;
    tex.repeat.set(Math.max(1, tileW / tileScale), Math.max(1, tileD / tileScale));

    const bumpKey =
      kind === 'wood_bedroom'
        ? 'wood'
        : kind === 'toilet_mosaic'
          ? 'mosaic'
          : kind === 'marble_living'
            ? 'marble'
            : 'grid';
    const bump = showcaseTextures.floorBumps[bumpKey].clone();
    bump.needsUpdate = true;
    bump.repeat.copy(tex.repeat);

    const roughness =
      kind === 'marble_living'
        ? 0.18
        : kind === 'corridor_vitrified'
          ? 0.24
          : kind === 'wood_bedroom'
            ? 0.48
            : kind === 'toilet_mosaic'
              ? 0.62
              : 0.72;

    const mat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: tex,
      bumpMap: bump,
      bumpScale: kind === 'marble_living' ? 0.008 : 0.018,
      roughness,
      metalness: kind === 'marble_living' ? 0.08 : 0.02,
      clippingPlanes,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const plane = new THREE.Mesh(new THREE.PlaneGeometry(tileW, tileD), mat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(rm.x, y, rm.z);
    plane.receiveShadow = true;
    plane.userData = { excludeFromRay: true, bimId: `TILE_${rm.id}` };
    tileGroup.add(plane);
  }

  return tileGroup;
}
