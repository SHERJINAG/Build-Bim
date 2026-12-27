import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Box, Plus, RotateCw, Search, Trash2, X } from 'lucide-react';
import {
  MODEL_CATALOG_30,
  MODEL_CATALOG_CATEGORIES,
  getCatalogModelById,
  type CatalogModelMeta,
  type ModelCatalogCategory,
  type PlacedCatalogModel,
} from '../bim/modelCatalog30';
import { buildCatalogModel3D } from './modelCatalog3d';
import { formatInr } from '../bim/units';

interface ModelLibraryModalProps {
  open: boolean;
  onClose: () => void;
  placedModels: PlacedCatalogModel[];
  onPlaceModel: (meta: CatalogModelMeta) => void;
  onRotatePlacedModel: (instanceId: string) => void;
  onDeletePlacedModel: (instanceId: string) => void;
}

function ModelPreviewTurntable({ modelId }: { modelId: string }) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const w = Math.max(240, el.clientWidth || 320);
    const h = 230;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0F172A');

    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'low-power' });
    renderer.setPixelRatio(1);
    renderer.setSize(w, h);
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const hemi = new THREE.HemisphereLight('#E0F2FE', '#334155', 1.25);
    scene.add(hemi);
    const dir = new THREE.DirectionalLight('#FFFBEB', 1.5);
    dir.position.set(8, 12, 10);
    scene.add(dir);
    const fill = new THREE.DirectionalLight('#38BDF8', 0.45);
    fill.position.set(-8, 6, -8);
    scene.add(fill);

    const grid = new THREE.GridHelper(10, 10, '#334155', '#1E293B');
    scene.add(grid);

    const obj = buildCatalogModel3D(modelId);
    const box = new THREE.Box3().setFromObject(obj);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    obj.position.sub(new THREE.Vector3(center.x, box.min.y, center.z));
    scene.add(obj);

    const maxDim = Math.max(1.8, size.x, size.y, size.z);
    camera.position.set(maxDim * 1.35, maxDim * 0.95, maxDim * 1.55);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, size.y * 0.42, 0);
    controls.enableDamping = false;
    controls.update();

    const renderNow = () => renderer.render(scene, camera);
    controls.addEventListener('change', renderNow);

    let rafId = 0;
    let alive = true;
    let lastT = performance.now();
    const tick = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      obj.rotation.y += dt * 0.45;
      renderNow();
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      alive = false;
      cancelAnimationFrame(rafId);
      controls.dispose();
      renderer.dispose();
    };
  }, [modelId]);

  return (
    <div
      ref={hostRef}
      data-testid="model-library-preview-3d"
      className="w-full h-[230px] rounded-md border border-slate-700 overflow-hidden cursor-grab"
    />
  );
}

export const ModelLibraryModal: React.FC<ModelLibraryModalProps> = ({
  open,
  onClose,
  placedModels,
  onPlaceModel,
  onRotatePlacedModel,
  onDeletePlacedModel,
}) => {
  const [category, setCategory] = useState<'All' | ModelCatalogCategory>('All');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(MODEL_CATALOG_30[0].id);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return MODEL_CATALOG_30.filter((m) => {
      if (category !== 'All' && m.category !== category) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.shortDesc.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
      );
    });
  }, [category, search]);

  const selectedMeta = getCatalogModelById(selectedId) ?? MODEL_CATALOG_30[0];

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="bg-white rounded-lg shadow-2xl border border-slate-200 w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2">
            <Box className="w-4 h-4 text-indigo-600" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                30 New Unique 3D Architectural &amp; Site Models Library
              </h2>
              <p className="text-[11px] text-slate-500">
                Inspect any procedural 3D model on the live turntable and place it directly into your active 3D BIM scene.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 text-[11px] font-mono bg-indigo-100 text-indigo-800 rounded font-semibold">
              {placedModels.length} Placed in Scene
            </span>
            <button
              type="button"
              aria-label="Close 3D model library"
              onClick={onClose}
              className="p-1.5 rounded hover:bg-slate-200 text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b border-slate-200 bg-white">
          <div className="flex flex-wrap gap-1">
            {(['All', ...MODEL_CATALOG_CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors ${
                  category === cat
                    ? 'bg-indigo-600 border-indigo-600 text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {cat === 'All' ? `All (${MODEL_CATALOG_30.length})` : cat}
              </button>
            ))}
          </div>
          <div className="relative w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search 30 3D models..."
              className="w-full pl-7 pr-2 py-1 text-xs border border-slate-200 rounded bg-slate-50"
            />
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Grid of 30 Unique Models */}
          <div className="lg:col-span-8 p-3 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 content-start">
            {filtered.map((m, idx) => {
              const isSelected = m.id === selectedMeta.id;
              const countPlaced = placedModels.filter((p) => p.modelId === m.id).length;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedId(m.id)}
                  className={`text-left p-2.5 rounded-md border transition-colors flex flex-col gap-1 ${
                    isSelected
                      ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-300'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: m.accentHex }}
                    />
                    <span className="text-[10px] font-mono text-slate-400 flex-1">
                      #{String(idx + 1).padStart(2, '0')}
                    </span>
                    {countPlaced > 0 && (
                      <span className="px-1.5 py-0.2 bg-emerald-100 text-emerald-800 rounded text-[9px] font-bold">
                        {countPlaced}× Placed
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-semibold text-slate-900 leading-snug">{m.name}</div>
                  <div className="text-[10px] text-slate-500 line-clamp-2">{m.shortDesc}</div>
                  <div className="mt-auto pt-1 flex items-center justify-between text-[10px] font-mono text-slate-600">
                    <span>
                      {m.dimensionsM[0]}×{m.dimensionsM[2]}m
                    </span>
                    <span className="font-semibold text-indigo-700">{formatInr(m.estCostInr)}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Preview Turntable + Placed Items List */}
          <div className="lg:col-span-4 border-l border-slate-200 bg-slate-50 p-3 overflow-y-auto space-y-3">
            <ModelPreviewTurntable modelId={selectedMeta.id} />

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">{selectedMeta.name}</h3>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">
                  {selectedMeta.category.split(' ')[0]}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{selectedMeta.shortDesc}</p>
              <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono">
                <div className="bg-white border border-slate-200 rounded px-2 py-1">
                  <span className="text-[9px] text-slate-400 block">DIMENSIONS (W×H×D)</span>
                  {selectedMeta.dimensionsM[0]}m × {selectedMeta.dimensionsM[1]}m × {selectedMeta.dimensionsM[2]}m
                </div>
                <div className="bg-white border border-slate-200 rounded px-2 py-1">
                  <span className="text-[9px] text-slate-400 block">EST. UNIT COST</span>
                  <span className="font-bold text-indigo-700">{formatInr(selectedMeta.estCostInr)}</span>
                </div>
              </div>
              <button
                type="button"
                data-testid="place-catalog-model-btn"
                onClick={() => onPlaceModel(selectedMeta)}
                className="w-full flex items-center justify-center gap-1.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-xs font-semibold shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                Place in Active 3D Scene
              </button>
            </div>

            {placedModels.length > 0 && (
              <div className="pt-2 border-t border-slate-200 space-y-1.5">
                <div className="text-[11px] font-bold text-slate-800">
                  Placed Custom Models ({placedModels.length})
                </div>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {placedModels.map((pm) => (
                    <div
                      key={pm.instanceId}
                      className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded px-2 py-1 text-[11px]"
                    >
                      <span className="truncate font-medium text-slate-800">{pm.label}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          aria-label={`Rotate ${pm.label}`}
                          onClick={() => onRotatePlacedModel(pm.instanceId)}
                          className="p-1 text-slate-500 hover:text-indigo-700"
                        >
                          <RotateCw className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${pm.label}`}
                          onClick={() => onDeletePlacedModel(pm.instanceId)}
                          className="p-1 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
