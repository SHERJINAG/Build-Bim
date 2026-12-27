import * as THREE from 'three';

function mat(
  color: string,
  roughness = 0.6,
  metalness = 0.1,
  opts?: { emissive?: string; emissiveIntensity?: number; transparent?: boolean; opacity?: number }
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive: opts?.emissive ? new THREE.Color(opts.emissive) : new THREE.Color('#000000'),
    emissiveIntensity: opts?.emissiveIntensity ?? 0,
    transparent: opts?.transparent ?? false,
    opacity: opts?.opacity ?? 1,
  });
}

function addBox(
  g: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  m: THREE.Material,
  rx = 0,
  ry = 0,
  rz = 0
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

function addCyl(
  g: THREE.Group,
  rt: number,
  rb: number,
  h: number,
  segs: number,
  x: number,
  y: number,
  z: number,
  m: THREE.Material,
  rx = 0,
  rz = 0
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs), m);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, 0, rz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

/**
 * Builds one of 30 genuinely unique, richly detailed procedural 3D architectural,
 * landscape, interior, equipment, or MEP models. Grounded cleanly at y = 0.
 */
export function buildCatalogModel3D(modelId: string): THREE.Group {
  const g = new THREE.Group();
  g.name = `catalog-model-${modelId}`;

  const teak = mat('#8B5A2B', 0.58, 0.05);
  const darkWood = mat('#4B2E1E', 0.52, 0.06);
  const oak = mat('#B68A5B', 0.6, 0.04);
  const stone = mat('#94A3B8', 0.85, 0.02);
  const marble = mat('#F1EFEA', 0.16, 0.06);
  const slate = mat('#334155', 0.45, 0.5);
  const steel = mat('#64748B', 0.32, 0.72);
  const brass = mat('#D9A043', 0.25, 0.85);
  const glass = mat('#BAE6FD', 0.12, 0.25, { transparent: true, opacity: 0.45 });
  const leaf = mat('#15803D', 0.78, 0.02);
  const leafBright = mat('#22C55E', 0.72, 0.02);
  const yellow = mat('#EAB308', 0.38, 0.35);
  const red = mat('#DC2626', 0.36, 0.3);
  const white = mat('#F8FAFC', 0.45, 0.05);
  const dark = mat('#0F172A', 0.24, 0.3);

  switch (modelId) {
    // ── A. Exterior & Architecture (6) ──
    case 'pergola_gazebo': {
      addBox(g, 3.2, 0.18, 3.2, 0, 0.09, 0, stone);
      for (const sx of [-1.35, 1.35]) {
        for (const sz of [-1.35, 1.35]) {
          addBox(g, 0.18, 2.4, 0.18, sx, 1.38, sz, teak);
        }
      }
      addBox(g, 3.1, 0.2, 0.2, 0, 2.6, -1.35, darkWood);
      addBox(g, 3.1, 0.2, 0.2, 0, 2.6, 1.35, darkWood);
      for (let i = -5; i <= 5; i++) {
        addBox(g, 0.08, 0.12, 3.3, i * 0.27, 2.74, 0, teak);
      }
      addBox(g, 1.8, 0.42, 0.55, 0, 0.39, -0.7, oak);
      addBox(g, 1.1, 0.35, 0.65, 0, 0.35, 0.3, darkWood);
      break;
    }
    case 'fountain_lotus': {
      addCyl(g, 1.1, 1.18, 0.28, 24, 0, 0.14, 0, stone);
      addCyl(g, 0.96, 0.96, 0.08, 24, 0, 0.26, 0, mat('#0EA5E9', 0.12, 0.1, { emissive: '#0284C7', emissiveIntensity: 0.45 }));
      addCyl(g, 0.22, 0.28, 0.65, 14, 0, 0.55, 0, stone);
      addCyl(g, 0.68, 0.42, 0.16, 20, 0, 0.9, 0, marble);
      addCyl(g, 0.58, 0.58, 0.05, 20, 0, 0.98, 0, mat('#38BDF8', 0.1, 0.1, { emissive: '#0EA5E9', emissiveIntensity: 0.5 }));
      addCyl(g, 0.14, 0.18, 0.48, 12, 0, 1.2, 0, stone);
      addCyl(g, 0.36, 0.22, 0.12, 18, 0, 1.48, 0, marble);
      addCyl(g, 0.05, 0.08, 0.25, 10, 0, 1.66, 0, brass);
      const spray = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 0.28, 12),
        mat('#E0F2FE', 0.1, 0.1, { transparent: true, opacity: 0.65, emissive: '#7DD3FC', emissiveIntensity: 0.5 })
      );
      spray.position.y = 1.88;
      g.add(spray);
      break;
    }
    case 'solar_carport': {
      for (const sx of [-2.3, 2.3]) {
        addBox(g, 0.16, 2.5, 0.16, sx, 1.25, -1.0, slate);
        addBox(g, 0.55, 0.1, 0.55, sx, 0.05, -1.0, stone);
        addBox(g, 0.12, 0.14, 3.0, sx, 2.52, 0.1, steel, -0.14, 0, 0);
      }
      addBox(g, 5.2, 0.12, 0.12, 0, 2.66, -1.1, slate);
      addBox(g, 5.2, 0.12, 0.12, 0, 2.3, 1.3, slate);
      const panelMat = mat('#1E3A8A', 0.22, 0.65, { emissive: '#172554', emissiveIntensity: 0.2 });
      for (let ix = 0; ix < 4; ix++) {
        for (let iz = 0; iz < 2; iz++) {
          const px = -1.9 + ix * 1.27;
          const pz = -0.55 + iz * 1.32;
          addBox(g, 1.18, 0.05, 1.22, px, 2.64 - iz * 0.19, pz, panelMat, 0.14, 0, 0);
        }
      }
      break;
    }
    case 'spiral_stair': {
      addCyl(g, 0.12, 0.12, 3.6, 16, 0, 1.8, 0, slate);
      addCyl(g, 0.45, 0.48, 0.08, 18, 0, 0.04, 0, stone);
      const steps = 14;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const y = 0.24 + i * 0.23;
        const tread = addBox(g, 0.92, 0.06, 0.34, Math.cos(a) * 0.5, y, Math.sin(a) * 0.5, oak, 0, -a, 0);
        void tread;
        const post = addCyl(g, 0.02, 0.02, 0.95, 6, Math.cos(a) * 0.9, y + 0.48, Math.sin(a) * 0.9, slate);
        void post;
      }
      const railPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 40; i++) {
        const t = i / 40;
        const a = t * Math.PI * 2;
        railPts.push(new THREE.Vector3(Math.cos(a) * 0.9, 1.18 + t * (steps * 0.23), Math.sin(a) * 0.9));
      }
      const curve = new THREE.CatmullRomCurve3(railPts);
      const railMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.032, 8, false), brass);
      g.add(railMesh);
      break;
    }
    case 'roof_skybar': {
      addBox(g, 3.4, 0.12, 1.8, 0, 0.06, 0, teak);
      addBox(g, 2.8, 0.98, 0.72, 0, 0.61, -0.25, darkWood);
      addBox(g, 3.0, 0.08, 0.88, 0, 1.14, -0.22, marble);
      addBox(g, 2.6, 0.05, 0.15, 0, 1.1, 0.24, mat('#F59E0B', 0.2, 0.1, { emissive: '#D97706', emissiveIntensity: 0.7 }));
      for (let i = -1.5; i <= 1.5; i++) {
        const x = i * 0.68;
        addCyl(g, 0.035, 0.16, 0.72, 10, x, 0.48, 0.56, slate);
        addCyl(g, 0.19, 0.19, 0.07, 14, x, 0.86, 0.56, brass);
      }
      addBox(g, 0.1, 2.1, 0.1, -1.45, 1.1, -0.75, slate);
      addBox(g, 0.1, 2.1, 0.1, 1.45, 1.1, -0.75, slate);
      addBox(g, 3.3, 0.12, 1.4, 0, 2.2, -0.2, mat('#991B1B', 0.75, 0.05));
      break;
    }
    case 'courtyard_swing': {
      for (const sx of [-1.08, 1.08]) {
        addBox(g, 0.12, 2.25, 0.12, sx, 1.1, -0.35, darkWood, 0.2, 0, 0);
        addBox(g, 0.12, 2.25, 0.12, sx, 1.1, 0.35, darkWood, -0.2, 0, 0);
      }
      addBox(g, 2.55, 0.16, 0.16, 0, 2.22, 0, teak);
      addBox(g, 1.45, 0.09, 0.62, 0, 0.64, 0, teak);
      addBox(g, 1.45, 0.45, 0.08, 0, 0.88, -0.27, oak);
      addBox(g, 1.4, 0.1, 0.55, 0, 0.72, 0, mat('#B45339', 0.85, 0.02));
      for (const sx of [-0.66, 0.66]) {
        addCyl(g, 0.018, 0.018, 1.54, 6, sx, 1.44, -0.22, brass);
        addCyl(g, 0.018, 0.018, 1.54, 6, sx, 1.44, 0.22, brass);
      }
      break;
    }

    // ── B. Landscape & Eco-Site (6) ──
    case 'palm_grove': {
      const specs = [
        { x: 0, z: 0, h: 4.5, leanX: 0.08, leanZ: 0.04 },
        { x: -0.7, z: 0.4, h: 3.4, leanX: -0.14, leanZ: 0.08 },
        { x: 0.65, z: -0.3, h: 3.8, leanX: 0.12, leanZ: -0.06 },
      ];
      const trunkMat = mat('#785A3D', 0.88, 0.02);
      for (const s of specs) {
        addCyl(g, 0.12, 0.21, s.h, 10, s.x, s.h / 2, s.z, trunkMat, s.leanZ, -s.leanX);
        const topX = s.x + Math.sin(s.leanX) * s.h * 0.5;
        const topZ = s.z + Math.sin(s.leanZ) * s.h * 0.5;
        for (let f = 0; f < 7; f++) {
          const ang = (f / 7) * Math.PI * 2;
          addBox(
            g,
            1.45,
            0.06,
            0.34,
            topX + Math.cos(ang) * 0.62,
            s.h - 0.05,
            topZ + Math.sin(ang) * 0.62,
            f % 2 === 0 ? leaf : leafBright,
            0,
            -ang,
            -0.32
          );
        }
      }
      break;
    }
    case 'zen_rock_garden': {
      addBox(g, 3.0, 0.16, 2.4, 0, 0.08, 0, darkWood);
      addBox(g, 2.75, 0.08, 2.15, 0, 0.17, 0, mat('#E2E8F0', 0.92, 0.02));
      const rockA = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), mat('#64748B', 0.88, 0.04));
      rockA.position.set(-0.6, 0.42, -0.2);
      rockA.scale.set(1.3, 0.72, 1.0);
      g.add(rockA);
      const rockB = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), mat('#475569', 0.9, 0.04));
      rockB.position.set(-0.08, 0.34, 0.35);
      rockB.scale.set(1.1, 0.65, 1.2);
      g.add(rockB);
      // Stone lantern
      addCyl(g, 0.1, 0.14, 0.42, 6, 0.75, 0.38, -0.45, stone);
      addBox(g, 0.24, 0.22, 0.24, 0.75, 0.7, -0.45, mat('#FEF08A', 0.2, 0.1, { emissive: '#F59E0B', emissiveIntensity: 0.6 }));
      addCyl(g, 0.06, 0.32, 0.16, 6, 0.75, 0.9, -0.45, stone);
      // Bamboo culms
      for (let i = 0; i < 4; i++) {
        const bx = 0.85 + i * 0.12;
        addCyl(g, 0.032, 0.038, 1.7 + (i % 2) * 0.35, 8, bx, 0.95, 0.3 + (i % 2) * 0.18, leafBright);
      }
      break;
    }
    case 'ev_charger_kiosk': {
      addBox(g, 0.95, 0.14, 0.75, 0, 0.07, 0, stone);
      addBox(g, 0.56, 1.65, 0.32, 0, 0.96, 0, white);
      addBox(g, 0.6, 1.7, 0.08, 0, 0.98, -0.14, mat('#059669', 0.4, 0.2));
      addBox(g, 0.36, 0.28, 0.04, 0, 1.38, 0.16, mat('#0EA5E9', 0.15, 0.1, { emissive: '#38BDF8', emissiveIntensity: 0.8 }));
      addBox(g, 0.4, 0.06, 0.04, 0, 1.65, 0.16, mat('#10B981', 0.2, 0.1, { emissive: '#10B981', emissiveIntensity: 0.9 }));
      addBox(g, 0.12, 0.22, 0.12, -0.34, 1.02, 0.06, dark);
      addBox(g, 0.12, 0.22, 0.12, 0.34, 1.02, 0.06, dark);
      break;
    }
    case 'rainwater_pit': {
      // Exposed cutaway cross-section masonry pit showing 3 filter layers
      addBox(g, 1.8, 0.12, 1.8, 0, 0.06, 0, stone);
      addBox(g, 1.72, 0.36, 1.3, 0, 0.3, -0.18, mat('#475569', 0.9, 0.05)); // boulders
      addBox(g, 1.72, 0.32, 1.3, 0, 0.64, -0.18, mat('#94A3B8', 0.85, 0.05)); // gravel
      addBox(g, 1.72, 0.26, 1.3, 0, 0.93, -0.18, mat('#D6C096', 0.92, 0.02)); // sand
      addBox(g, 0.12, 1.12, 1.8, -0.84, 0.62, 0, mat('#B45339', 0.8, 0.05));
      addBox(g, 0.12, 1.12, 1.8, 0.84, 0.62, 0, mat('#B45339', 0.8, 0.05));
      addBox(g, 1.8, 1.12, 0.12, 0, 0.62, -0.84, mat('#B45339', 0.8, 0.05));
      addCyl(g, 0.07, 0.07, 1.35, 10, -0.5, 0.72, 0.1, mat('#0284C7', 0.35, 0.15));
      addBox(g, 1.84, 0.08, 0.45, 0, 1.2, -0.65, steel);
      break;
    }
    case 'biogas_digester': {
      addCyl(g, 0.92, 0.95, 0.78, 22, 0, 0.39, 0, stone);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.92, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
        mat('#047857', 0.45, 0.2)
      );
      dome.position.y = 0.76;
      g.add(dome);
      addCyl(g, 0.14, 0.09, 0.46, 12, -0.78, 1.05, 0.2, slate);
      addCyl(g, 0.04, 0.04, 0.4, 8, 0, 1.72, 0, brass);
      addBox(g, 0.26, 0.16, 0.1, 0, 1.88, 0, yellow);
      break;
    }
    case 'outdoor_amphitheater': {
      for (let i = 0; i < 3; i++) {
        const radius = 2.0 - i * 0.45;
        const arc = new THREE.Mesh(
          new THREE.CylinderGeometry(radius, radius, 0.32, 24, 1, false, Math.PI * 0.1, Math.PI * 0.8),
          i % 2 === 0 ? stone : oak
        );
        arc.position.set(0, 0.16 + i * 0.32, 0.35);
        arc.rotation.y = Math.PI * 0.5;
        g.add(arc);
      }
      addCyl(g, 0.45, 0.5, 0.28, 16, 0, 0.14, -0.65, slate);
      addCyl(g, 0.28, 0.28, 0.06, 14, 0, 0.3, -0.65, mat('#F97316', 0.2, 0.1, { emissive: '#EA580C', emissiveIntensity: 0.9 }));
      break;
    }

    // ── C. Smart Interior & Luxury (6) ──
    case 'kitchen_island': {
      addBox(g, 2.6, 0.88, 1.15, 0, 0.44, 0, oak);
      addBox(g, 2.8, 0.08, 1.28, 0, 0.92, 0, marble);
      addBox(g, 0.08, 0.96, 1.28, -1.36, 0.48, 0, marble);
      addBox(g, 0.08, 0.96, 1.28, 1.36, 0.48, 0, marble);
      addBox(g, 0.72, 0.03, 0.52, -0.35, 0.97, 0, dark);
      addBox(g, 0.55, 0.03, 0.44, 0.65, 0.96, 0, steel);
      for (let i = -1; i <= 1; i++) {
        addCyl(g, 0.015, 0.015, 0.75, 6, i * 0.75, 1.85, 0, brass);
        const lamp = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 12, 10),
          mat('#FEF3C7', 0.2, 0.1, { emissive: '#F59E0B', emissiveIntensity: 0.75 })
        );
        lamp.position.set(i * 0.75, 1.48, 0);
        g.add(lamp);
      }
      break;
    }
    case 'home_theater_pod': {
      addBox(g, 4.2, 0.08, 3.4, 0, 0.04, 0, mat('#1E293B', 0.8, 0.05));
      addBox(g, 3.8, 2.35, 0.18, 0, 1.25, -1.6, mat('#0F172A', 0.5, 0.1));
      addBox(g, 2.9, 1.55, 0.05, 0, 1.35, -1.48, mat('#1D4ED8', 0.18, 0.1, { emissive: '#1E3A8A', emissiveIntensity: 0.55 }));
      addBox(g, 3.6, 0.26, 1.15, 0, 0.2, 1.05, mat('#334155', 0.75, 0.05));
      const seatMat = mat('#7F1D1D', 0.72, 0.08);
      for (const rowZ of [0.1, 1.05]) {
        const yOff = rowZ > 0.5 ? 0.26 : 0;
        for (const sx of [-1.05, 0, 1.05]) {
          addBox(g, 0.76, 0.44, 0.78, sx, 0.3 + yOff, rowZ, seatMat);
          addBox(g, 0.76, 0.62, 0.22, sx, 0.68 + yOff, rowZ + 0.28, seatMat);
        }
      }
      break;
    }
    case 'jacuzzi_spa': {
      addBox(g, 2.6, 0.58, 2.6, 0, 0.29, 0, teak);
      addCyl(g, 0.98, 0.98, 0.62, 24, 0, 0.31, 0, white);
      addCyl(g, 0.86, 0.86, 0.08, 24, 0, 0.6, 0, mat('#06B6D4', 0.1, 0.1, { emissive: '#0891B2', emissiveIntensity: 0.65 }));
      addBox(g, 0.9, 0.22, 0.4, 0, 0.11, 1.48, teak);
      addBox(g, 0.9, 0.38, 0.35, 0, 0.19, 1.25, oak);
      break;
    }
    case 'wine_display_wall': {
      addBox(g, 2.4, 2.6, 0.56, 0, 1.3, 0, darkWood);
      addBox(g, 2.15, 2.32, 0.08, 0, 1.3, -0.2, mat('#FEF3C7', 0.35, 0.05, { emissive: '#D97706', emissiveIntensity: 0.55 }));
      for (let r = 0; r < 5; r++) {
        const y = 0.45 + r * 0.44;
        addBox(g, 2.2, 0.04, 0.42, 0, y, 0.02, oak);
        for (let b = -4; b <= 4; b++) {
          addCyl(g, 0.036, 0.038, 0.26, 8, b * 0.21, y + 0.15, 0.04, b % 2 === 0 ? mat('#14532D', 0.2, 0.3) : mat('#7F1D1D', 0.2, 0.3));
        }
      }
      addBox(g, 2.24, 2.42, 0.04, 0, 1.3, 0.28, glass);
      break;
    }
    case 'indoor_planter_wall': {
      addBox(g, 2.6, 2.45, 0.38, 0, 1.22, 0, dark);
      addBox(g, 2.42, 0.28, 0.42, 0, 0.14, 0.02, oak);
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 6; c++) {
          const px = -1.0 + c * 0.4;
          const py = 0.52 + r * 0.42;
          const sph = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.18 + ((r + c) % 2) * 0.05, 0),
            (r + c) % 3 === 0 ? leafBright : leaf
          );
          sph.position.set(px, py, 0.22);
          g.add(sph);
        }
      }
      break;
    }
    case 'grand_piano': {
      addBox(g, 1.5, 0.22, 1.65, 0, 0.85, -0.15, dark);
      addCyl(g, 0.72, 0.72, 0.22, 20, -0.08, 0.85, -0.9, dark);
      addBox(g, 1.52, 0.06, 1.75, 0, 1.28, -0.18, dark, 0, 0, 0.42);
      addBox(g, 1.38, 0.09, 0.32, 0, 0.8, 0.72, white);
      for (let k = -6; k <= 6; k++) {
        if (k % 3 === 0) continue;
        addBox(g, 0.045, 0.05, 0.16, k * 0.09, 0.86, 0.66, dark);
      }
      for (const [lx, lz] of [[-0.6, 0.55], [0.6, 0.55], [-0.15, -1.25]]) {
        addCyl(g, 0.055, 0.04, 0.78, 8, lx, 0.39, lz, dark);
      }
      addBox(g, 0.72, 0.48, 0.35, 0, 0.24, 1.22, dark);
      break;
    }

    // ── D. Construction Equipment (6) ──
    case 'tower_crane_mini': {
      addBox(g, 1.8, 0.28, 1.8, 0, 0.14, 0, stone);
      addBox(g, 0.72, 7.2, 0.72, 0, 3.8, 0, yellow);
      addBox(g, 0.88, 0.85, 1.05, 0, 7.45, 0.45, white);
      addBox(g, 0.76, 0.55, 0.55, 0, 7.45, 0.82, glass);
      addBox(g, 6.2, 0.48, 0.52, 1.5, 7.95, 0, yellow);
      addBox(g, 1.2, 0.85, 0.9, -1.9, 7.85, 0, stone);
      addCyl(g, 0.025, 0.025, 3.4, 6, 3.8, 6.1, 0, dark);
      addBox(g, 0.36, 0.36, 0.36, 3.8, 4.3, 0, red);
      break;
    }
    case 'rmc_batch_plant': {
      addCyl(g, 0.78, 0.78, 3.6, 18, -1.1, 2.8, 0, white);
      addCyl(g, 0.25, 0.78, 0.85, 18, -1.1, 0.6, 0, steel);
      addBox(g, 1.8, 1.4, 1.8, 1.0, 1.0, 0, slate);
      addBox(g, 1.65, 0.75, 1.65, 1.0, 2.0, 0, yellow);
      addBox(g, 2.2, 0.22, 0.28, -0.05, 1.7, 0, steel, 0, 0, 0.35);
      addBox(g, 0.9, 0.9, 0.9, 1.0, 0.45, 1.2, mat('#0369A1', 0.4, 0.3));
      break;
    }
    case 'scissor_lift': {
      addBox(g, 2.1, 0.32, 1.22, 0, 0.3, 0, mat('#F97316', 0.4, 0.3));
      for (const [wx, wz] of [[-0.85, -0.62], [0.85, -0.62], [-0.85, 0.62], [0.85, 0.62]]) {
        addCyl(g, 0.2, 0.2, 0.14, 12, wx, 0.2, wz, dark, Math.PI / 2, 0);
      }
      for (let i = 0; i < 3; i++) {
        const y = 0.78 + i * 0.68;
        addBox(g, 1.95, 0.08, 0.08, 0, y, -0.45, steel, 0, 0, 0.46);
        addBox(g, 1.95, 0.08, 0.08, 0, y, -0.45, steel, 0, 0, -0.46);
        addBox(g, 1.95, 0.08, 0.08, 0, y, 0.45, steel, 0, 0, 0.46);
        addBox(g, 1.95, 0.08, 0.08, 0, y, 0.45, steel, 0, 0, -0.46);
      }
      addBox(g, 2.2, 0.1, 1.3, 0, 2.55, 0, mat('#EA580C', 0.4, 0.35));
      for (const sz of [-0.62, 0.62]) {
        addBox(g, 2.2, 0.06, 0.06, 0, 3.45, sz, yellow);
        addBox(g, 0.06, 0.9, 0.06, -1.06, 3.0, sz, yellow);
        addBox(g, 0.06, 0.9, 0.06, 1.06, 3.0, sz, yellow);
      }
      break;
    }
    case 'vibratory_roller': {
      addCyl(g, 0.56, 0.56, 1.56, 20, 0.98, 0.56, 0, steel, Math.PI / 2, 0);
      addCyl(g, 0.56, 0.56, 1.56, 20, -1.02, 0.56, 0, steel, Math.PI / 2, 0);
      addBox(g, 2.4, 0.68, 1.24, -0.05, 1.08, 0, yellow);
      addBox(g, 1.05, 0.85, 1.02, -0.82, 1.48, 0, dark);
      addBox(g, 1.25, 0.09, 1.18, -0.05, 2.22, 0, yellow);
      for (const [px, pz] of [[-0.58, -0.52], [0.48, -0.52], [-0.58, 0.52], [0.48, 0.52]]) {
        addBox(g, 0.08, 0.82, 0.08, px, 1.78, pz, dark);
      }
      break;
    }
    case 'site_office_cabin': {
      addBox(g, 4.5, 2.45, 2.35, 0, 1.32, 0, white);
      addBox(g, 4.65, 0.16, 2.5, 0, 2.6, 0, mat('#1D4ED8', 0.4, 0.25));
      addBox(g, 4.6, 0.18, 2.42, 0, 0.09, 0, slate);
      addBox(g, 0.95, 1.95, 0.08, -1.1, 1.15, 1.19, mat('#0F172A', 0.3, 0.4));
      addBox(g, 1.85, 1.0, 0.08, 0.78, 1.42, 1.19, glass);
      addBox(g, 0.65, 0.48, 0.42, -1.45, 2.9, -0.45, white);
      break;
    }
    case 'material_hoist': {
      addBox(g, 2.6, 0.22, 1.6, 0, 0.11, 0, stone);
      addBox(g, 0.45, 6.2, 0.45, 0, 3.22, 0, yellow);
      addBox(g, 1.05, 2.1, 1.15, -0.82, 1.65, 0, red);
      addBox(g, 1.05, 2.1, 1.15, 0.82, 3.9, 0, red);
      addBox(g, 0.9, 1.8, 0.98, -0.82, 1.65, 0, glass);
      addBox(g, 0.9, 1.8, 0.98, 0.82, 3.9, 0, glass);
      break;
    }

    // ── E. MEP & Utility Systems (6) ──
    case 'dg_generator': {
      addBox(g, 3.3, 0.24, 1.38, 0, 0.12, 0, stone);
      addBox(g, 3.1, 1.55, 1.24, 0, 1.0, 0, mat('#0F766E', 0.42, 0.38));
      addBox(g, 0.75, 0.85, 0.06, -0.75, 1.05, 0.63, dark);
      addBox(g, 0.75, 0.85, 0.06, 0.45, 1.05, 0.63, dark);
      addBox(g, 0.45, 0.52, 0.08, 1.2, 1.15, 0.63, slate);
      addCyl(g, 0.1, 0.1, 0.68, 10, -1.0, 2.02, 0, steel);
      break;
    }
    case 'transformer_yard': {
      addBox(g, 3.2, 0.22, 2.8, 0, 0.11, 0, stone);
      addBox(g, 1.45, 1.42, 1.1, 0, 0.93, 0, slate);
      for (let i = -3; i <= 3; i++) {
        addBox(g, 0.06, 1.1, 1.38, i * 0.2, 0.9, 0, steel);
      }
      for (let b = -1; b <= 1; b++) {
        addCyl(g, 0.06, 0.1, 0.52, 10, b * 0.38, 1.88, 0, mat('#92400E', 0.22, 0.25));
      }
      // Corner fence posts & rail
      for (const [fx, fz] of [[-1.5, -1.3], [1.5, -1.3], [-1.5, 1.3], [1.5, 1.3]]) {
        addCyl(g, 0.04, 0.04, 2.1, 8, fx, 1.05, fz, steel);
      }
      addBox(g, 3.0, 0.05, 0.05, 0, 2.05, -1.3, steel);
      addBox(g, 3.0, 0.05, 0.05, 0, 2.05, 1.3, steel);
      addBox(g, 0.05, 0.05, 2.6, -1.5, 2.05, 0, steel);
      addBox(g, 0.05, 0.05, 2.6, 1.5, 2.05, 0, steel);
      break;
    }
    case 'solar_water_heater': {
      addBox(g, 2.4, 0.08, 0.08, 0, 0.08, -0.75, steel);
      addBox(g, 2.4, 0.08, 0.08, 0, 0.08, 0.75, steel);
      addBox(g, 0.08, 1.55, 0.08, -1.05, 0.85, -0.65, steel);
      addBox(g, 0.08, 1.55, 0.08, 1.05, 0.85, -0.65, steel);
      addCyl(g, 0.28, 0.28, 2.45, 20, 0, 1.55, -0.65, white, 0, Math.PI / 2);
      for (let i = 0; i < 12; i++) {
        const tx = -1.1 + i * 0.2;
        addCyl(g, 0.036, 0.036, 1.72, 8, tx, 0.86, 0.02, mat('#1E3A8A', 0.14, 0.6), 0.74, 0);
      }
      break;
    }
    case 'fire_hydrant_panel': {
      addBox(g, 2.3, 0.18, 1.15, 0, 0.09, 0, stone);
      addBox(g, 0.85, 1.35, 0.55, -0.65, 0.85, 0, red);
      addCyl(g, 0.2, 0.2, 0.62, 14, 0.35, 0.58, 0, red, 0, Math.PI / 2);
      addCyl(g, 0.16, 0.16, 0.55, 14, 0.35, 0.58, 0.42, mat('#991B1B', 0.35, 0.4), 0, Math.PI / 2);
      addBox(g, 0.48, 0.72, 0.22, 0.88, 1.25, -0.25, red);
      addCyl(g, 0.04, 0.04, 0.9, 8, 0.35, 1.1, 0, yellow);
      break;
    }
    case 'stp_compact_plant': {
      addBox(g, 4.1, 0.18, 2.0, 0, 0.09, 0, stone);
      addBox(g, 3.8, 1.9, 1.75, 0, 1.12, 0, mat('#0284C7', 0.4, 0.38));
      addBox(g, 3.85, 0.14, 1.82, 0, 2.12, 0, slate);
      addCyl(g, 0.34, 0.34, 0.26, 16, -0.9, 2.25, 0, steel);
      addCyl(g, 0.34, 0.34, 0.26, 16, 0.35, 2.25, 0, steel);
      addBox(g, 0.62, 0.75, 0.32, 1.45, 1.25, 0.92, white);
      break;
    }
    case 'cctv_mast_tower': {
      addBox(g, 0.85, 0.28, 0.85, 0, 0.14, 0, stone);
      addCyl(g, 0.06, 0.12, 5.2, 8, 0, 2.8, 0, steel);
      addBox(g, 1.15, 0.1, 0.1, 0, 5.38, 0, steel);
      addBox(g, 0.32, 0.18, 0.22, -0.45, 5.5, 0.12, mat('#FEF9C3', 0.2, 0.1, { emissive: '#FDE047', emissiveIntensity: 0.75 }));
      addBox(g, 0.32, 0.18, 0.22, 0.45, 5.5, 0.12, mat('#FEF9C3', 0.2, 0.1, { emissive: '#FDE047', emissiveIntensity: 0.75 }));
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), dark);
      dome.position.set(0, 5.22, 0.22);
      g.add(dome);
      addBox(g, 0.78, 0.04, 0.52, 0, 4.4, 0.28, mat('#1E3A8A', 0.22, 0.6), 0.55, 0, 0);
      break;
    }
    default: {
      addBox(g, 1.4, 1.4, 1.4, 0, 0.7, 0, steel);
      break;
    }
  }

  return g;
}
