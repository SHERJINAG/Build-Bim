import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { X, Check, ArrowRight, Link2 } from 'lucide-react';
import {
  DESIGN_VARIANT_PRESETS,
  type DesignComparisonResult,
  type DesignVariantId,
} from '../bim/eliteEngineering';
import type { BimProject, ProjectSpec } from '../bim/types';
import { formatInr } from '../bim/units';

interface CompareSplitModalProps {
  open: boolean;
  onClose: () => void;
  baseProject: BimProject;
  comparison: DesignComparisonResult;
  variantId: DesignVariantId;
  onChangeVariant: (id: DesignVariantId) => void;
  onApplyOptionB: (spec: ProjectSpec, note: string) => void;
}

function buildMiniProjectGroup(project: BimProject): THREE.Group {
  const root = new THREE.Group();
  const { plotWidthM, plotLengthM } = project.spec;

  // Ground pad
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(plotWidthM + 2.4, 0.14, plotLengthM + 2.4),
    new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.9, metalness: 0.02 })
  );
  pad.position.y = -0.07;
  root.add(pad);

  const visibleCats = new Set([
    'slab',
    'wall',
    'parapet',
    'aerocon_panel',
    'column',
    'balcony',
    'roof',
    'canopy',
    'window',
    'door',
    'car_parking',
    'compound_wall',
  ]);

  for (const el of project.elements) {
    if (el.concealed || el.floorLevel < 0 || !visibleCats.has(el.category)) continue;
    const [w, h, d] = el.dimensions;
    const [x, y, z] = el.position;
    if (w <= 0 || h <= 0 || d <= 0) continue;

    const isWindow = el.category === 'window';
    const isWall = el.category === 'wall' || el.category === 'parapet' || el.category === 'aerocon_panel';
    const colHex =
      isWindow
        ? '#7DD3FC'
        : isWall
          ? el.color || project.spec.exteriorPaintColor || '#F4EDE4'
          : el.color || '#94A3B8';

    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({
        color: colHex,
        roughness: isWindow ? 0.18 : 0.72,
        metalness: isWindow ? 0.35 : 0.06,
        transparent: isWindow,
        opacity: isWindow ? 0.7 : 1,
      })
    );
    mesh.position.set(x, y + h / 2, z);
    mesh.rotation.y = el.rotationY || 0;
    root.add(mesh);
  }

  return root;
}

interface SharedCameraState {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  version: number;
  source: string;
}

function SyncedMiniCanvas3D({
  project,
  sideId,
  sharedRef,
  listenersRef,
}: {
  project: BimProject;
  sideId: 'a' | 'b';
  sharedRef: React.MutableRefObject<SharedCameraState>;
  listenersRef: React.MutableRefObject<Record<string, () => void>>;
}) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const w = Math.max(240, el.clientWidth || 360);
    const h = 210;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(sideId === 'a' ? '#F1F5F9' : '#EEF2FF');

    const camera = new THREE.PerspectiveCamera(42, w / h, 0.2, 220);
    const span = Math.max(project.spec.plotWidthM, project.spec.plotLengthM, 12);
    const height = Math.max(5, project.spec.floorsCount * project.spec.floorHeightM);
    camera.position.copy(sharedRef.current.pos.lengthSq() > 1 ? sharedRef.current.pos : new THREE.Vector3(span * 1.1, height * 1.15 + 5, span * 1.25));

    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'low-power' });
    renderer.setPixelRatio(1);
    renderer.setSize(w, h);
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const hemi = new THREE.HemisphereLight('#FFFFFF', '#94A3B8', 1.15);
    scene.add(hemi);
    const dir = new THREE.DirectionalLight('#FFFBEB', 1.25);
    dir.position.set(14, 24, 16);
    scene.add(dir);

    const model = buildMiniProjectGroup(project);
    scene.add(model);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = false;
    controls.target.copy(sharedRef.current.target);
    controls.update();

    let syncing = false;
    const renderNow = () => renderer.render(scene, camera);

    const applyRemote = () => {
      if (sharedRef.current.source === sideId) return;
      syncing = true;
      camera.position.copy(sharedRef.current.pos);
      controls.target.copy(sharedRef.current.target);
      controls.update();
      syncing = false;
      renderNow();
    };
    listenersRef.current[sideId] = applyRemote;

    controls.addEventListener('change', () => {
      if (syncing) return;
      sharedRef.current.pos.copy(camera.position);
      sharedRef.current.target.copy(controls.target);
      sharedRef.current.source = sideId;
      sharedRef.current.version += 1;
      renderNow();
      const other = sideId === 'a' ? 'b' : 'a';
      listenersRef.current[other]?.();
    });

    renderNow();

    const ro = new ResizeObserver(() => {
      const nw = Math.max(200, el.clientWidth || 360);
      camera.aspect = nw / h;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, h);
      renderNow();
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      delete listenersRef.current[sideId];
      controls.dispose();
      renderer.dispose();
    };
  }, [project, sideId, sharedRef, listenersRef]);

  return (
    <div
      ref={hostRef}
      data-testid={`compare-3d-${sideId}`}
      className="w-full h-[210px] rounded border border-slate-200 overflow-hidden cursor-grab active:cursor-grabbing"
    />
  );
}

export const CompareSplitModal: React.FC<CompareSplitModalProps> = ({
  open,
  onClose,
  baseProject,
  comparison,
  variantId,
  onChangeVariant,
  onApplyOptionB,
}) => {
  const span = Math.max(baseProject.spec.plotWidthM, baseProject.spec.plotLengthM, 12);
  const height = Math.max(5, baseProject.spec.floorsCount * baseProject.spec.floorHeightM);
  const sharedRef = useRef<SharedCameraState>({
    pos: new THREE.Vector3(span * 1.15, height * 1.15 + 5.5, span * 1.3),
    target: new THREE.Vector3(0, height * 0.42, 0),
    version: 0,
    source: 'init',
  });
  const listenersRef = useRef<Record<string, () => void>>({});

  if (!open) return null;

  const metricRows = [
    {
      label: 'Total BOQ Estimate',
      a: formatInr(comparison.baseStats.costInr),
      b: formatInr(comparison.variantStats.costInr),
      delta: `${comparison.deltas.costInr >= 0 ? '+' : ''}${formatInr(comparison.deltas.costInr)} (${comparison.deltas.costPct >= 0 ? '+' : ''}${comparison.deltas.costPct}%)`,
      posGood: false,
      deltaNum: comparison.deltas.costInr,
    },
    {
      label: 'Construction Duration',
      a: `${comparison.baseStats.durationDays} days`,
      b: `${comparison.variantStats.durationDays} days`,
      delta: `${comparison.deltas.durationDays >= 0 ? '+' : ''}${comparison.deltas.durationDays} days`,
      posGood: false,
      deltaNum: comparison.deltas.durationDays,
    },
    {
      label: 'TMT Steel Weight',
      a: `${comparison.baseStats.steelMt.toFixed(2)} MT`,
      b: `${comparison.variantStats.steelMt.toFixed(2)} MT`,
      delta: `${comparison.deltas.steelMt >= 0 ? '+' : ''}${comparison.deltas.steelMt.toFixed(2)} MT`,
      posGood: false,
      deltaNum: comparison.deltas.steelMt,
    },
    {
      label: 'Habitable Slab Area',
      a: `${comparison.baseStats.slabAreaM2.toFixed(1)} m²`,
      b: `${comparison.variantStats.slabAreaM2.toFixed(1)} m²`,
      delta: `${comparison.deltas.slabAreaM2 >= 0 ? '+' : ''}${comparison.deltas.slabAreaM2.toFixed(1)} m²`,
      posGood: true,
      deltaNum: comparison.deltas.slabAreaM2,
    },
    {
      label: 'Floors / Masonry',
      a: `${comparison.baseStats.floorsCount}F · ${baseProject.spec.wallMaterial}`,
      b: `${comparison.variantStats.floorsCount}F · ${comparison.variantSpec.wallMaterial}`,
      delta: `${comparison.deltas.floorsCount >= 0 ? '+' : ''}${comparison.deltas.floorsCount}F`,
      posGood: true,
      deltaNum: comparison.deltas.floorsCount,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4">
      <div className="bg-white rounded-lg shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                Multi-Option Design Comparison (Synchronized 3D Split-Screen)
              </h2>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold bg-indigo-100 text-indigo-800 rounded">
                <Link2 className="w-3 h-3" />
                Camera Orbit Synced
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              Drag or scroll either 3D building to orbit both Option A &amp; Option B simultaneously with live BOQ and duration deltas.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison modal"
            className="p-1.5 rounded hover:bg-slate-200 text-slate-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {DESIGN_VARIANT_PRESETS.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => onChangeVariant(v.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors ${
                  variantId === v.id
                    ? 'bg-indigo-600 border-indigo-600 text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {v.label.replace('Option B: ', '')}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="border border-slate-200 rounded-md p-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">Option A (Live Project)</span>
                <span className="text-[10px] font-mono bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                  {baseProject.spec.concreteGrade} / {baseProject.spec.steelGrade} · {baseProject.spec.wallMaterial}
                </span>
              </div>
              <SyncedMiniCanvas3D
                project={baseProject}
                sideId="a"
                sharedRef={sharedRef}
                listenersRef={listenersRef}
              />
              <div className="text-[11px] text-slate-600">
                Tier: {baseProject.spec.interiorTier ?? 'Normal'} Int ·{' '}
                {baseProject.spec.exteriorTier ?? 'Normal'} Ext · {baseProject.spec.floorsCount}F
              </div>
            </div>

            <div className="border-2 border-indigo-300 bg-indigo-50/20 rounded-md p-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-indigo-900">{comparison.variantLabel}</span>
                <span className="text-[10px] font-mono bg-indigo-100 text-indigo-800 px-1.5 py-0.5 rounded">
                  {comparison.variantSpec.concreteGrade} / {comparison.variantSpec.steelGrade} · {comparison.variantSpec.wallMaterial}
                </span>
              </div>
              <SyncedMiniCanvas3D
                project={comparison.variantProject}
                sideId="b"
                sharedRef={sharedRef}
                listenersRef={listenersRef}
              />
              <div className="text-[11px] text-indigo-900">{comparison.tagline}</div>
            </div>
          </div>

          <div className="border border-slate-200 rounded-md overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-slate-100 text-slate-700">
                <tr>
                  <th className="text-left px-3 py-2">Metric</th>
                  <th className="text-right px-3 py-2">Option A</th>
                  <th className="text-center px-2 py-2 w-8" />
                  <th className="text-right px-3 py-2">Option B</th>
                  <th className="text-right px-3 py-2">Delta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {metricRows.map((m) => {
                  const good = m.posGood ? m.deltaNum > 0 : m.deltaNum < 0;
                  const neutral = m.deltaNum === 0;
                  return (
                    <tr key={m.label}>
                      <td className="px-3 py-2 font-sans font-medium text-slate-800">{m.label}</td>
                      <td className="px-3 py-2 text-right text-slate-600">{m.a}</td>
                      <td className="px-2 py-2 text-center text-slate-400">
                        <ArrowRight className="w-3.5 h-3.5 inline" />
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-slate-900">{m.b}</td>
                      <td
                        className={`px-3 py-2 text-right font-semibold ${
                          neutral
                            ? 'text-slate-500'
                            : good
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {m.delta}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-medium border border-slate-300 bg-white rounded hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onApplyOptionB(comparison.variantSpec, `Applied ${comparison.variantLabel}`);
              onClose();
            }}
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded"
          >
            <Check className="w-3.5 h-3.5" />
            Apply Option B to Live 3D
          </button>
        </div>
      </div>
    </div>
  );
};
