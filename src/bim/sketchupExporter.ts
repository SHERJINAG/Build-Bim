import * as THREE from 'three';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function sanitizeId(raw: string, fallback: string): string {
  const cleaned = (raw || fallback).replace(/[^a-zA-Z0-9_]/g, '_');
  return /^[0-9]/.test(cleaned) ? `N_${cleaned}` : cleaned || fallback;
}

function xmlEscape(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

interface ExtractedMeshData {
  name: string;
  matKey: string;
  color: [number, number, number];
  opacity: number;
  positions: number[];
  normals: number[];
  indices: number[];
}

function extractExportMeshes(root: THREE.Object3D): {
  meshes: ExtractedMeshData[];
  materials: Map<string, { color: [number, number, number]; opacity: number }>;
} {
  root.updateMatrixWorld(true);
  const meshes: ExtractedMeshData[] = [];
  const materials = new Map<string, { color: [number, number, number]; opacity: number }>();

  const _v = new THREE.Vector3();
  const _n = new THREE.Vector3();
  const _normalMat = new THREE.Matrix3();
  let meshSeq = 0;

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.visible) return;
    if (mesh.userData?.excludeFromExport) return;
    const geom = mesh.geometry as THREE.BufferGeometry | undefined;
    const posAttr = geom?.attributes?.position;
    if (!geom || !posAttr || posAttr.count < 3) return;

    const rawMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const stdMat = rawMat as THREE.MeshStandardMaterial | undefined;
    const c = stdMat?.color ? stdMat.color : new THREE.Color('#CBD5E1');
    const r = Number(c.r.toFixed(4));
    const g = Number(c.g.toFixed(4));
    const b = Number(c.b.toFixed(4));
    const opacity =
      stdMat && stdMat.transparent && typeof stdMat.opacity === 'number'
        ? Number(stdMat.opacity.toFixed(3))
        : 1;

    const hexTag = `${Math.round(r * 255).toString(16).padStart(2, '0')}${Math.round(g * 255)
      .toString(16)
      .padStart(2, '0')}${Math.round(b * 255).toString(16).padStart(2, '0')}_${Math.round(
      opacity * 100
    )}`;
    const matKey = `Mat_${hexTag}`;
    if (!materials.has(matKey)) {
      materials.set(matKey, { color: [r, g, b], opacity });
    }

    const normAttr = geom.attributes.normal;
    _normalMat.getNormalMatrix(mesh.matrixWorld);

    const positions: number[] = [];
    const normals: number[] = [];
    for (let i = 0; i < posAttr.count; i++) {
      _v.fromBufferAttribute(posAttr, i).applyMatrix4(mesh.matrixWorld);
      positions.push(Number(_v.x.toFixed(4)), Number(_v.y.toFixed(4)), Number(_v.z.toFixed(4)));
      if (normAttr) {
        _n.fromBufferAttribute(normAttr, i).applyMatrix3(_normalMat).normalize();
        normals.push(Number(_n.x.toFixed(4)), Number(_n.y.toFixed(4)), Number(_n.z.toFixed(4)));
      } else {
        normals.push(0, 1, 0);
      }
    }

    const indices: number[] = [];
    if (geom.index) {
      for (let i = 0; i < geom.index.count; i++) {
        indices.push(geom.index.getX(i));
      }
    } else {
      for (let i = 0; i < posAttr.count; i++) {
        indices.push(i);
      }
    }

    const parentBimId = (mesh.parent?.userData?.bimId as string | undefined) || mesh.name;
    meshSeq += 1;
    meshes.push({
      name: sanitizeId(`${parentBimId}_${meshSeq}`, `Mesh_${meshSeq}`),
      matKey,
      color: [r, g, b],
      opacity,
      positions,
      normals,
      indices,
    });
  });

  return { meshes, materials };
}

/**
 * Generates a SketchUp-native COLLADA 1.4.1 (.dae) file with meter units,
 * Y-up orientation, grouped component nodes, and Phong RGB materials.
 */
export function generateColladaDae(root: THREE.Object3D, projectName: string): string {
  const { meshes, materials } = extractExportMeshes(root);
  const safeProj = xmlEscape(projectName || 'BuildBIM_Project');
  const nowIso = new Date().toISOString();

  const effectsXml: string[] = [];
  const matsXml: string[] = [];
  for (const [matKey, info] of materials.entries()) {
    const [r, g, b] = info.color;
    effectsXml.push(
      `    <effect id="${matKey}_fx">`,
      `      <profile_COMMON>`,
      `        <technique sid="common">`,
      `          <phong>`,
      `            <diffuse><color>${r} ${g} ${b} ${info.opacity}</color></diffuse>`,
      `            <specular><color>0.18 0.18 0.18 1</color></specular>`,
      `            <shininess><float>28</float></shininess>`,
      ...(info.opacity < 0.99
        ? [`            <transparency><float>${info.opacity}</float></transparency>`]
        : []),
      `          </phong>`,
      `        </technique>`,
      `      </profile_COMMON>`,
      `    </effect>`
    );
    matsXml.push(
      `    <material id="${matKey}" name="${matKey}">`,
      `      <instance_effect url="#${matKey}_fx"/>`,
      `    </material>`
    );
  }

  const geomsXml: string[] = [];
  const nodesXml: string[] = [];
  for (const m of meshes) {
    const gid = `${m.name}_geom`;
    const triCount = Math.floor(m.indices.length / 3);
    if (triCount <= 0) continue;
    const pIdx: string[] = [];
    for (let i = 0; i < triCount * 3; i++) {
      pIdx.push(`${m.indices[i]} ${m.indices[i]}`);
    }
    geomsXml.push(
      `    <geometry id="${gid}" name="${m.name}">`,
      `      <mesh>`,
      `        <source id="${gid}_pos">`,
      `          <float_array id="${gid}_pos_arr" count="${m.positions.length}">${m.positions.join(' ')}</float_array>`,
      `          <technique_common>`,
      `            <accessor source="#${gid}_pos_arr" count="${m.positions.length / 3}" stride="3">`,
      `              <param name="X" type="float"/><param name="Y" type="float"/><param name="Z" type="float"/>`,
      `            </accessor>`,
      `          </technique_common>`,
      `        </source>`,
      `        <source id="${gid}_nrm">`,
      `          <float_array id="${gid}_nrm_arr" count="${m.normals.length}">${m.normals.join(' ')}</float_array>`,
      `          <technique_common>`,
      `            <accessor source="#${gid}_nrm_arr" count="${m.normals.length / 3}" stride="3">`,
      `              <param name="X" type="float"/><param name="Y" type="float"/><param name="Z" type="float"/>`,
      `            </accessor>`,
      `          </technique_common>`,
      `        </source>`,
      `        <vertices id="${gid}_vtx"><input semantic="POSITION" source="#${gid}_pos"/></vertices>`,
      `        <triangles material="${m.matKey}" count="${triCount}">`,
      `          <input semantic="VERTEX" source="#${gid}_vtx" offset="0"/>`,
      `          <input semantic="NORMAL" source="#${gid}_nrm" offset="1"/>`,
      `          <p>${pIdx.join(' ')}</p>`,
      `        </triangles>`,
      `      </mesh>`,
      `    </geometry>`
    );

    nodesXml.push(
      `      <node id="${m.name}" name="${m.name}" type="NODE">`,
      `        <instance_geometry url="#${gid}">`,
      `          <bind_material>`,
      `            <technique_common>`,
      `              <instance_material symbol="${m.matKey}" target="#${m.matKey}"/>`,
      `            </technique_common>`,
      `          </bind_material>`,
      `        </instance_geometry>`,
      `      </node>`
    );
  }

  return [
    `<?xml version="1.0" encoding="utf-8"?>`,
    `<COLLADA xmlns="http://www.collada.org/2005/11/COLLADASchema" version="1.4.1">`,
    `  <asset>`,
    `    <contributor><authoring_tool>BuildBIM AI SketchUp-Compatible Exporter</authoring_tool></contributor>`,
    `    <created>${nowIso}</created>`,
    `    <modified>${nowIso}</modified>`,
    `    <unit name="meter" meter="1.0"/>`,
    `    <up_axis>Y_UP</up_axis>`,
    `  </asset>`,
    `  <library_effects>`,
    ...effectsXml,
    `  </library_effects>`,
    `  <library_materials>`,
    ...matsXml,
    `  </library_materials>`,
    `  <library_geometries>`,
    ...geomsXml,
    `  </library_geometries>`,
    `  <library_visual_scenes>`,
    `    <visual_scene id="Scene" name="${safeProj}">`,
    ...nodesXml,
    `    </visual_scene>`,
    `  </library_visual_scenes>`,
    `  <scene><instance_visual_scene url="#Scene"/></scene>`,
    `</COLLADA>`,
  ].join('\n');
}

/**
 * Generates paired Wavefront .obj + .mtl files compatible with SketchUp Pro,
 * Blender, Rhino, 3ds Max, and Twinmotion.
 */
export function generateObjAndMtl(
  root: THREE.Object3D,
  projectName: string
): { obj: string; mtl: string } {
  const { meshes, materials } = extractExportMeshes(root);
  const safeBase = projectName.replace(/\s+/g, '_');

  const mtlLines: string[] = [`# BuildBIM AI Material Library — ${projectName}`];
  for (const [matKey, info] of materials.entries()) {
    const [r, g, b] = info.color;
    mtlLines.push(
      `newmtl ${matKey}`,
      `Ka ${Number((r * 0.2).toFixed(4))} ${Number((g * 0.2).toFixed(4))} ${Number((b * 0.2).toFixed(4))}`,
      `Kd ${r} ${g} ${b}`,
      `Ks 0.20 0.20 0.20`,
      `Ns 32`,
      `d ${info.opacity}`,
      `illum 2`,
      ``
    );
  }

  const objLines: string[] = [
    `# BuildBIM AI SketchUp/CAD Wavefront Export — ${projectName}`,
    `mtllib ${safeBase}.mtl`,
    ``,
  ];

  let vOffset = 1;
  for (const m of meshes) {
    const triCount = Math.floor(m.indices.length / 3);
    if (triCount <= 0) continue;
    objLines.push(`o ${m.name}`, `usemtl ${m.matKey}`);
    const vCount = m.positions.length / 3;
    for (let i = 0; i < vCount; i++) {
      objLines.push(`v ${m.positions[i * 3]} ${m.positions[i * 3 + 1]} ${m.positions[i * 3 + 2]}`);
    }
    for (let i = 0; i < vCount; i++) {
      objLines.push(`vn ${m.normals[i * 3]} ${m.normals[i * 3 + 1]} ${m.normals[i * 3 + 2]}`);
    }
    for (let i = 0; i < triCount * 3; i += 3) {
      const a = m.indices[i] + vOffset;
      const b = m.indices[i + 1] + vOffset;
      const c = m.indices[i + 2] + vOffset;
      objLines.push(`f ${a}//${a} ${b}//${b} ${c}//${c}`);
    }
    vOffset += vCount;
    objLines.push(``);
  }

  return {
    obj: objLines.join('\n'),
    mtl: mtlLines.join('\n'),
  };
}

export function exportSketchUpCollada(root: THREE.Object3D, projectName: string) {
  const dae = generateColladaDae(root, projectName);
  const safeBase = projectName.replace(/\s+/g, '_');
  triggerDownload(new Blob([dae], { type: 'model/vnd.collada+xml' }), `${safeBase}_SketchUp.dae`);
}

export function exportWavefrontObjMtl(root: THREE.Object3D, projectName: string) {
  const { obj, mtl } = generateObjAndMtl(root, projectName);
  const safeBase = projectName.replace(/\s+/g, '_');
  triggerDownload(new Blob([mtl], { type: 'text/plain' }), `${safeBase}.mtl`);
  setTimeout(() => {
    triggerDownload(new Blob([obj], { type: 'text/plain' }), `${safeBase}.obj`);
  }, 180);
}

export function exportStlModel(root: THREE.Object3D, projectName: string) {
  const exporter = new STLExporter();
  const res = exporter.parse(root, { binary: true });
  const safeBase = projectName.replace(/\s+/g, '_');
  triggerDownload(new Blob([res], { type: 'application/octet-stream' }), `${safeBase}.stl`);
}
