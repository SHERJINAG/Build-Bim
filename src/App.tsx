import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Compass,
  Scissors,
  Footprints,
  Eye,
  AlertTriangle,
  Save,
  Menu,
  X,
  Sliders,
  Sun,
  Moon,
  Building2,
  PenTool,
  LayoutGrid,
  LogIn,
  LogOut,
  Cloud,
  Wrench,
  ImagePlus,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  deleteUserProject,
  loadUserProjects,
  saveUserProject,
  signInWithGoogle,
  signOutUser,
  subscribeAuth,
  syncUserProfile,
} from './firebase';
import {
  createDefaultFloorConfigs,
  generateProjectFromSpec,
  getDefaultProjectSpec,
} from './bim/generator';
import { extractBBS, extractBOQ, extractQuantities } from './bim/quantities';
import { extractConstructionPlan } from './bim/constructionPlan';
import { detectClashes } from './bim/clashDetection';
import {
  exportDxf,
  exportExcelWorkbook,
  exportIfc,
  exportPdfReport,
  exportProjectJson,
} from './bim/exporters';
import {
  supportsPackageTiers,
  type BimElement,
  type BimProject,
  type ClashIssue,
  type DesignPackageTier,
  type Discipline,
  type DisciplineViewMode,
  type ModuleId,
  type ProjectSpec,
  type UnitSystem,
  type WalkTourFocus,
} from './bim/types';
import {
  advanceSimulationProgress,
  type SimSpeed,
} from './bim/siteSimulation';
import { feetToMeters, floorLabel, formatLength } from './bim/units';
import {
  Viewport3D,
  type CameraPreset,
  type Viewport3DHandle,
} from './components/Viewport3D';
import { DrawingSheet2D } from './components/DrawingSheet2D';
import { LeftSidebar } from './components/LeftSidebar';
import { RightInspector } from './components/RightInspector';
import {
  BottomEngineeringPanel,
  type AiProposal,
  type BottomTab,
} from './components/BottomEngineeringPanel';
import {
  BuildingStudioModal,
  type StudioTab,
} from './components/BuildingStudioModal';
import { CompareSplitModal } from './components/CompareSplitModal';
import { ClientPresentationModal } from './components/ClientPresentationModal';
import { IfcComplianceModal } from './components/IfcComplianceModal';
import {
  exportIfcCompliancePdf,
  runIfcComplianceCheck,
} from './bim/ifcComplianceChecker';
import { ModelLibraryModal } from './components/ModelLibraryModal';
import { ALL_BUILDING_PRESETS } from './bim/presets';
import {
  loadPlacedCatalogModels,
  savePlacedCatalogModels,
  type CatalogModelMeta,
  type PlacedCatalogModel,
} from './bim/modelCatalog30';
import {
  applyClashResolution,
  computeDesignComparison,
  loadSnagPins,
  saveSnagPins,
  type DesignVariantId,
  type PbrFinishId,
  type SnagPin,
  type SnagStatus,
  type SolarSeason,
} from './bim/eliteEngineering';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';

const ALL_DISCIPLINES_ON: Record<Discipline, boolean> = {
  Architectural: true,
  Foundation: true,
  Structural: true,
  Reinforcement: false,
  Interior: true,
  Exterior: true,
  Plumbing: true,
  Electrical: true,
  HVAC: true,
};

const LOCAL_STORAGE_KEY = 'buildbim_saved_projects_v1';

export default function App() {
  const [project, setProject] = useState<BimProject>(() =>
    generateProjectFromSpec(getDefaultProjectSpec())
  );
  const [savedProjects, setSavedProjects] = useState<BimProject[]>([]);
  const [activeModule, setActiveModule] = useState<ModuleId>(2);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [unitSystem, setUnitSystem] = useState<UnitSystem>('imperial');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [visibleDisciplines, setVisibleDisciplines] =
    useState<Record<Discipline, boolean>>(ALL_DISCIPLINES_ON);
  const [floorFilter, setFloorFilter] = useState<number | 'all'>('all');
  const [active2DFloor, setActive2DFloor] = useState<number>(0);

  const maxBuildingHeightM = useMemo(
    () => 0.45 + project.spec.floorsCount * project.spec.floorHeightM + 3.2,
    [project.spec.floorsCount, project.spec.floorHeightM]
  );

  const [cutawayHeightM, setCutawayHeightM] = useState<number>(20);
  const [xrayWalls, setXrayWalls] = useState(false);
  const [mepStructureView, setMepStructureView] = useState(false);
  const [disciplineView, setDisciplineView] = useState<DisciplineViewMode>('all');
  const [walkFocus, setWalkFocus] = useState<WalkTourFocus>('rooms');
  const [showClashes, setShowClashes] = useState(true);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('iso');
  const [walkMode, setWalkMode] = useState(false);
  const [lightingMode, setLightingMode] = useState<'day' | 'night'>('day');

  const [bottomTab, setBottomTab] = useState<BottomTab>('quantities');
  const [bottomCollapsed, setBottomCollapsed] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  const [simProgress, setSimProgress] = useState<number>(100);
  const [simPlaying, setSimPlaying] = useState<boolean>(false);
  const [simSpeed, setSimSpeed] = useState<SimSpeed>(1);
  const [simLoop, setSimLoop] = useState<boolean>(true);
  const simProgressRef = useRef<number>(simProgress);
  simProgressRef.current = simProgress;
  const simLoopRef = useRef<boolean>(simLoop);
  simLoopRef.current = simLoop;

  const [mobileLeftOpen, setMobileLeftOpen] = useState(false);
  const [mobileRightOpen, setMobileRightOpen] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [studioOpen, setStudioOpen] = useState(false);
  const [studioTab, setStudioTab] = useState<StudioTab>('general');
  const [studioSeedSpec, setStudioSeedSpec] = useState<ProjectSpec | null>(null);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(false);

  // Elite Engineering 3D & Field-to-Office State
  const [rebarXray, setRebarXray] = useState(false);
  const [loadHeatmap, setLoadHeatmap] = useState(false);
  const [explodePct, setExplodePct] = useState(0);
  const [sectionX, setSectionX] = useState<number | null>(null);
  const [sectionZ, setSectionZ] = useState<number | null>(null);
  const [pbrFinish, setPbrFinish] = useState<PbrFinishId>('default');
  const [solarStudyOn, setSolarStudyOn] = useState(false);
  const [solarSeason, setSolarSeason] = useState<SolarSeason>('equinox');
  const [solarLatitude, setSolarLatitude] = useState<number>(13.08);
  const [solarOverlayOn, setSolarOverlayOn] = useState(false);
  const [highlightedElementIds, setHighlightedElementIds] = useState<string[]>([]);
  const [snagPinMode, setSnagPinMode] = useState(false);
  const [snagPins, setSnagPins] = useState<SnagPin[]>(() => loadSnagPins(project.id));
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareVariantId, setCompareVariantId] = useState<DesignVariantId>('premium_finish');
  const [clientPresentationOpen, setClientPresentationOpen] = useState(false);
  const [complianceOpen, setComplianceOpen] = useState(false);
  const [modelLibraryOpen, setModelLibraryOpen] = useState(false);
  const [placedModels, setPlacedModels] = useState<PlacedCatalogModel[]>(() =>
    loadPlacedCatalogModels(project.id)
  );

  const viewportRef = useRef<Viewport3DHandle>(null);

  // Load/save snag pins & placed 3D catalog models per project
  useEffect(() => {
    setSnagPins(loadSnagPins(project.id));
    setPlacedModels(loadPlacedCatalogModels(project.id));
  }, [project.id]);

  useEffect(() => {
    saveSnagPins(project.id, snagPins);
  }, [project.id, snagPins]);

  useEffect(() => {
    savePlacedCatalogModels(project.id, placedModels);
  }, [project.id, placedModels]);

  // Reset cutaway height when building height grows
  useEffect(() => {
    setCutawayHeightM(Number((maxBuildingHeightM + 1).toFixed(1)));
  }, [maxBuildingHeightM]);

  const loadLocalProjects = useCallback(async () => {
    try {
      const res = await fetch('/api/projects');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.projects)) {
          setSavedProjects(data.projects);
          return;
        }
      }
    } catch {
      // Fallback to localStorage
    }
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setSavedProjects(parsed);
      }
    } catch {
      // ignore
    }
  }, []);

  // Subscribe to Firebase Auth state & sync cloud vs local projects
  useEffect(() => {
    const unsub = subscribeAuth(async (user) => {
      setAuthUser(user);
      if (user) {
        try {
          await syncUserProfile(user);
          const cloudProjects = await loadUserProjects(user.uid);
          setSavedProjects(cloudProjects);
        } catch (err) {
          console.error('Failed loading cloud projects:', err);
          setSaveFeedback('Cloud sync error');
          setTimeout(() => setSaveFeedback(null), 2600);
        }
      } else {
        await loadLocalProjects();
      }
    });
    return () => unsub();
  }, [loadLocalProjects]);

  // 4D Construction Simulation Smooth Playback & Looping (1x / 2x / 5x)
  useEffect(() => {
    if (!simPlaying) return;
    let rafId = 0;
    let lastTickMs = performance.now();
    let lastCommitMs = lastTickMs;
    let accumProgress = simProgressRef.current >= 100 ? 1 : simProgressRef.current;
    if (simProgressRef.current >= 100) {
      setSimProgress(1);
    }

    const step = (now: number) => {
      const dtSec = Math.min(0.12, Math.max(0.001, (now - lastTickMs) / 1000));
      lastTickMs = now;
      const res = advanceSimulationProgress(
        accumProgress,
        dtSec,
        simSpeed,
        simLoopRef.current
      );
      accumProgress = res.progress;

      if (!res.shouldContinue) {
        setSimProgress(100);
        setSimPlaying(false);
        return;
      }

      if (res.wrapped || now - lastCommitMs >= 110) {
        lastCommitMs = now;
        setSimProgress(accumProgress);
      }
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [simPlaying, simSpeed]);

  // Derived BIM Calculations (strictly synchronized to live geometry)
  const quantities = useMemo(
    () => extractQuantities(project, unitSystem),
    [project, unitSystem]
  );
  const bbs = useMemo(() => extractBBS(project), [project]);
  const boq = useMemo(() => extractBOQ(project, quantities), [project, quantities]);
  const constructionPlan = useMemo(
    () => extractConstructionPlan(project, quantities, bbs, boq),
    [project, quantities, bbs, boq]
  );
  const clashes = useMemo(() => detectClashes(project.elements), [project.elements]);
  const complianceReport = useMemo(
    () => runIfcComplianceCheck(project, clashes),
    [project, clashes]
  );
  const designComparison = useMemo(
    () => computeDesignComparison(project, quantities, boq, constructionPlan, compareVariantId),
    [project, quantities, boq, constructionPlan, compareVariantId]
  );

  const selectedElement = useMemo(
    () => project.elements.find((e) => e.bimId === selectedId) ?? null,
    [project.elements, selectedId]
  );

  const handleToggleDiscipline = useCallback((d: Discipline) => {
    setVisibleDisciplines((prev) => ({ ...prev, [d]: !prev[d] }));
  }, []);

  // Module switching orchestrates viewport, discipline layers, and bottom panel
  const handleSelectModule = (id: ModuleId) => {
    setActiveModule(id);
    setMobileLeftOpen(false);
    setSelectedId(null);

    if (id === 1) {
      setViewMode('3d');
      setStudioTab('general');
      setStudioOpen(true);
    } else if (id === 2) {
      setViewMode('3d');
      setXrayWalls(false);
      setMepStructureView(false);
      setDisciplineView('all');
    } else if (id === 3) {
      setViewMode('2d');
    } else if (id === 4) {
      setViewMode('3d');
      setDisciplineView('all');
      setVisibleDisciplines((p) => ({ ...p, Foundation: true }));
      setFloorFilter(-1);
    } else if (id === 5) {
      setViewMode('3d');
      setDisciplineView('all');
      setFloorFilter('all');
      setXrayWalls(true);
      setMepStructureView(true);
      setVisibleDisciplines((p) => ({ ...p, Structural: true, Reinforcement: false }));
    } else if (id === 6) {
      setViewMode('3d');
      setDisciplineView('all');
      setFloorFilter('all');
      setXrayWalls(true);
      setMepStructureView(true);
      setVisibleDisciplines((p) => ({ ...p, Reinforcement: true, Structural: true }));
      setBottomTab('bbs');
      setBottomCollapsed(false);
    } else if (id === 7) {
      setViewMode('3d');
      setDisciplineView('all');
      setXrayWalls(false);
      setMepStructureView(false);
      setVisibleDisciplines((p) => ({ ...p, Interior: true }));
      setCutawayHeightM(project.spec.floorHeightM + 0.3);
    } else if (id === 8) {
      setViewMode('3d');
      setDisciplineView('all');
      setXrayWalls(false);
      setMepStructureView(false);
      setFloorFilter('all');
      setCutawayHeightM(maxBuildingHeightM + 1);
      setVisibleDisciplines((p) => ({ ...p, Exterior: true }));
    } else if (id === 9 || id === 10 || id === 11) {
      setViewMode('3d');
      setFloorFilter('all');
      setXrayWalls(true);
      setMepStructureView(true);
      setDisciplineView(id === 9 ? 'plumbing' : id === 10 ? 'electrical' : 'mechanical');
      setVisibleDisciplines((p) => ({
        ...p,
        Plumbing: id === 9 ? true : p.Plumbing,
        Electrical: id === 10 ? true : p.Electrical,
        HVAC: id === 11 ? true : p.HVAC,
      }));
    } else if (id === 12) {
      setViewMode('3d');
      setDisciplineView('all');
      setXrayWalls(true);
      setMepStructureView(true);
      setShowClashes(true);
      setBottomTab('clashes');
      setBottomCollapsed(false);
    } else if (id === 13) {
      setBottomTab('quantities');
      setBottomCollapsed(false);
    } else if (id === 14) {
      setBottomTab('boq');
      setBottomCollapsed(false);
    } else if (id === 15) {
      setViewMode('3d');
      setWalkMode(false);
      setXrayWalls(false);
      setMepStructureView(false);
      setFloorFilter('all');
      setCutawayHeightM(maxBuildingHeightM + 1);
      setBottomTab('simulation');
      setBottomCollapsed(false);
      if (simProgress >= 100) setSimProgress(1);
      setSimPlaying(true);
    } else if (id === 16) {
      setBottomTab('ai_docs');
      setBottomCollapsed(false);
    }
  };

  const handleRegenerateProject = (newSpec: ProjectSpec, note: string) => {
    const next = generateProjectFromSpec(
      newSpec,
      project.id,
      project.version,
      project.history,
      note
    );
    setProject(next);
    setSelectedId(null);
    setFloorFilter('all');
    setSimProgress(100);
    setSimPlaying(false);
    window.setTimeout(() => {
      viewportRef.current?.setCameraPreset(walkMode ? 'walk' : 'iso');
    }, 40);
  };

  const handleApplyPaintOnly = (
    extColor: string,
    intColor: string,
    accColor: string,
    extra?: {
      roofPaintColor?: string;
      trimDoorColor?: string;
      compoundWallColor?: string;
      windowFrameColor?: string;
    }
  ) => {
    setProject((prev) => {
      const nextRoof = extra?.roofPaintColor ?? prev.spec.roofPaintColor ?? '#451A03';
      const nextTrim = extra?.trimDoorColor ?? prev.spec.trimDoorColor ?? '#7C2D12';
      const nextCmp = extra?.compoundWallColor ?? prev.spec.compoundWallColor ?? accColor;
      const nextWinFrame = extra?.windowFrameColor ?? prev.spec.windowFrameColor ?? '#E2E8F0';
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        spec: {
          ...prev.spec,
          exteriorPaintColor: extColor,
          interiorPaintColor: intColor,
          accentPaintColor: accColor,
          roofPaintColor: nextRoof,
          trimDoorColor: nextTrim,
          compoundWallColor: nextCmp,
          windowFrameColor: nextWinFrame,
        },
        elements: prev.elements.map((el) => {
          const lname = el.name.toLowerCase();
          if (el.category === 'wall' || el.category === 'aerocon_panel' || el.category === 'parapet') {
            const isInterior =
              lname.includes('partition') ||
              lname.includes('divider') ||
              lname.includes('office') ||
              lname.includes('pantry') ||
              lname.includes('toilet');
            const isAccent =
              !isInterior &&
              (lname.includes('facade') || lname.includes('parapet') || lname.includes('feature'));
            const nextColor = isInterior ? intColor : isAccent ? accColor : extColor;
            const nextMat = el.material.replace(/Paint \([^)]+\)/, `Paint (${nextColor})`);
            return { ...el, color: nextColor, material: nextMat };
          }
          if (el.category === 'roof') {
            return { ...el, color: nextRoof, secondaryColor: nextTrim };
          }
          if (el.category === 'canopy') {
            return {
              ...el,
              color: el.shapeProfile === 'gable_roof' ? nextRoof : accColor,
              secondaryColor: nextTrim,
            };
          }
          if (el.category === 'door') {
            return { ...el, color: nextTrim };
          }
          if (el.category === 'window') {
            return { ...el, secondaryColor: nextWinFrame };
          }
          if (el.category === 'compound_wall') {
            return {
              ...el,
              color: lname.includes('pier') || lname.includes('front') ? nextCmp : extColor,
            };
          }
          if (el.category === 'facade_louver') {
            return { ...el, color: nextTrim };
          }
          return el;
        }),
      };
    });
  };

  const handleUpdatePackageTiers = (patch: {
    interiorTier?: DesignPackageTier;
    exteriorTier?: DesignPackageTier;
  }) => {
    setProject((prev) => {
      if (!supportsPackageTiers(prev.spec.buildingType)) return prev;
      const nextInt = patch.interiorTier ?? prev.spec.interiorTier ?? 'Normal';
      const nextExt = patch.exteriorTier ?? prev.spec.exteriorTier ?? 'Normal';
      const stairHandrailMat =
        nextInt === 'Ultra'
          ? 'Elite PVD Champagne Gold + Smoked Fluted Glass + Rosewood & LED Handrail'
          : nextInt === 'Premium'
            ? 'Elite SS-304 + 12mm Toughened Glass + Burma Teak Top Handrail'
            : 'RCC Waist Slab + Painted MS Tubular Handrail';
      const balcHandrailMat =
        nextInt === 'Ultra'
          ? 'RCC Cantilever + PVD Gold + Smoked Glass & LED Handrail'
          : nextInt === 'Premium'
            ? 'RCC Cantilever + SS-304 Toughened Glass & Teak Handrail'
            : 'RCC Cantilever + MS Pipe Railing';
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        spec: {
          ...prev.spec,
          interiorTier: nextInt,
          exteriorTier: nextExt,
        },
        elements: prev.elements.map((el) => {
          if (el.category === 'stair') {
            return { ...el, material: stairHandrailMat };
          }
          if (el.category === 'balcony') {
            return { ...el, material: balcHandrailMat };
          }
          return el;
        }),
      };
    });
  };

  const handleUpdateElement = (bimId: string, patch: Partial<BimElement>) => {
    setProject((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      elements: prev.elements.map((e) => (e.bimId === bimId ? { ...e, ...patch } : e)),
    }));
  };

  const handleUpdateElementPosition = useCallback(
    (bimId: string, pos: [number, number, number]) => {
      setProject((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        elements: prev.elements.map((e) => (e.bimId === bimId ? { ...e, position: pos } : e)),
      }));
    },
    []
  );

  const handleDeleteElement = (bimId: string) => {
    setProject((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      elements: prev.elements.filter((e) => e.bimId !== bimId),
    }));
    if (selectedId === bimId) setSelectedId(null);
  };

  const handleAddElement = (el: Omit<BimElement, 'bimId'>) => {
    const newId = `USR-${Date.now().toString(36).slice(-4).toUpperCase()}`;
    const fullEl: BimElement = { bimId: newId, ...el };
    setProject((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      elements: [...prev.elements, fullEl],
    }));
    setSelectedId(newId);
  };

  const handleDropInteriorAsset = useCallback(
    (category: string, pos: [number, number, number]) => {
      const defaults: Record<
        string,
        { name: string; dims: [number, number, number]; material: string; color: string; disc: Discipline }
      > = {
        sofa: { name: 'Dropped Sofa', dims: [2.2, 0.85, 1.4], material: 'Linen & Teak', color: '#D97706', disc: 'Interior' },
        reception_desk: { name: 'Dropped Reception Counter', dims: [2.4, 1.08, 0.72], material: 'Quartz Top & Fluted Wood Front Desk', color: '#1E293B', disc: 'Interior' },
        xray_scanner: { name: 'CT / Digital X-Ray Scanner', dims: [2.1, 2.05, 2.35], material: 'CT / Digital X-Ray Gantry + Motorized Bed', color: '#F8FAFC', disc: 'Interior' },
        icu_equipment: { name: 'ICU Monitor & Ventilator', dims: [0.68, 1.65, 0.56], material: 'Multiparameter ICU Vital Monitor + Ventilator', color: '#0F172A', disc: 'Interior' },
        tv_showcase: { name: 'Dropped TV Showcase', dims: [2.1, 2.05, 0.42], material: 'Walnut Veneer + 65" LED', color: '#78350F', disc: 'Interior' },
        chair: { name: 'Dropped Lounge Chair', dims: [0.76, 0.86, 0.76], material: 'Teak + Linen Cushion', color: '#B45309', disc: 'Interior' },
        bed: { name: 'Dropped King Bed', dims: [1.95, 0.95, 2.1], material: 'Sheesham Wood', color: '#7C2D12', disc: 'Interior' },
        dining: { name: 'Dropped Dining Set', dims: [1.85, 0.78, 1.05], material: 'Teak & Marble', color: '#78350F', disc: 'Interior' },
        wardrobe: { name: 'Dropped Wardrobe', dims: [0.65, 2.35, 1.8], material: 'HDHMR Laminate', color: '#CBD5E1', disc: 'Interior' },
        kitchen: { name: 'Dropped Full Kitchen Set', dims: [2.15, 2.15, 0.68], material: 'Marine Ply + Granite + Chimney', color: '#1E293B', disc: 'Interior' },
        fridge: { name: 'Dropped Double-Door Fridge', dims: [0.88, 1.82, 0.74], material: 'Frost-Free Brushed Steel Refrigerator', color: '#CBD5E1', disc: 'Interior' },
        washing_machine: { name: 'Dropped Washing Machine', dims: [0.62, 0.86, 0.62], material: 'Front-Load Automatic Washer', color: '#F8FAFC', disc: 'Interior' },
        microwave: { name: 'Dropped Microwave Oven', dims: [0.54, 0.34, 0.42], material: 'Convection Microwave Oven', color: '#1E293B', disc: 'Interior' },
        geyser: { name: 'Dropped Storage Geyser 25L', dims: [0.38, 0.58, 0.38], material: '25L 5-Star Vertical Water Heater', color: '#F8FAFC', disc: 'Interior' },
        water_purifier: { name: 'Dropped RO Water Purifier', dims: [0.36, 0.5, 0.24], material: 'Wall-Mounted RO+UV Purifier', color: '#F8FAFC', disc: 'Interior' },
        study_desk: { name: 'Dropped Study Desk & PC', dims: [1.35, 0.76, 0.68], material: 'Engineered Teak + Monitor Chair', color: '#78350F', disc: 'Interior' },
        coffee_table: { name: 'Dropped Coffee Table', dims: [1.05, 0.44, 0.62], material: 'Tempered Glass + Walnut Frame', color: '#78350F', disc: 'Interior' },
        dressing_table: { name: 'Dropped Dressing Table', dims: [1.0, 1.75, 0.46], material: 'Laminate + Full-Length Mirror', color: '#92400E', disc: 'Interior' },
        shoe_rack: { name: 'Dropped Shoe Rack', dims: [0.95, 1.05, 0.36], material: 'Ventilated Teak Laminate Cabinet', color: '#78350F', disc: 'Interior' },
        wall_shelf: { name: 'Dropped Wall Shelf', dims: [1.2, 0.78, 0.28], material: 'Teak Laminate + Powder-Coated Brackets', color: '#78350F', disc: 'Interior' },
        pantry_counter: { name: 'Dropped Pantry Counter', dims: [2.2, 2.1, 0.65], material: 'SS Sink + Granite', color: '#475569', disc: 'Interior' },
        ac_unit: { name: 'Dropped Split AC', dims: [0.95, 0.3, 0.24], material: 'Inverter Split AC', color: '#F1F5F9', disc: 'HVAC' },
        fan: { name: 'Dropped Ceiling Fan', dims: [1.2, 0.3, 1.2], material: 'BLDC Aluminum', color: '#475569', disc: 'Electrical' },
        tube_light: { name: 'Dropped LED Tube Light', dims: [1.22, 0.06, 0.08], material: '20W 4ft LED Batten', color: '#FFFFFF', disc: 'Electrical' },
        street_light: { name: 'Dropped Street Light', dims: [0.65, 5.2, 0.65], material: '5.2m GI Pole + 60W LED', color: '#334155', disc: 'Exterior' },
        toilet: { name: 'Dropped Western WC', dims: [0.42, 0.78, 0.68], material: 'Vitreous Ceramic', color: '#FFFFFF', disc: 'Plumbing' },
        sink: { name: 'Dropped Vanity Sink', dims: [0.9, 0.86, 0.48], material: 'Ceramic Basin + Mirror', color: '#FFFFFF', disc: 'Plumbing' },
        tap: { name: 'Dropped Brass Tap', dims: [0.16, 0.22, 0.18], material: 'Chrome Brass Bib Cock', color: '#CBD5E1', disc: 'Plumbing' },
        urinal: { name: 'Dropped Urinal Bowl', dims: [0.35, 0.6, 0.34], material: 'Ceramic + Flush Valve', color: '#FFFFFF', disc: 'Plumbing' },
        shower: { name: 'Dropped Rain Shower', dims: [0.9, 2.1, 0.9], material: 'Chrome + Toughened Glass', color: '#BAE6FD', disc: 'Plumbing' },
        septic_tank: { name: 'Dropped Septic Tank', dims: [2.1, 0.42, 1.1], material: 'RCC 3-Chamber Septic Tank', color: '#94A3B8', disc: 'Plumbing' },
        borewell: { name: 'Dropped Borewell', dims: [1.05, 1.15, 1.05], material: '150mm Bore + Submersible', color: '#0284C7', disc: 'Plumbing' },
        eb_meter: { name: 'Dropped EB Service Meter Board', dims: [0.56, 1.55, 0.34], material: 'IP65 CRCA EB Service Meter', color: '#334155', disc: 'Electrical' },
        electric_motor: { name: 'Dropped Electric Water Motor', dims: [0.68, 0.92, 0.52], material: '1.5HP TEFC Motor + DOL Starter', color: '#0F766E', disc: 'Electrical' },
        aerocon_panel: { name: 'Dropped Aerocon Panel', dims: [2.4, 3.0, 0.1], material: 'Aerocon 100mm Panel', color: '#E2E8F0', disc: 'Architectural' },
        rolling_shutter: { name: 'Dropped Rolling Shutter', dims: [3.2, 3.2, 0.22], material: 'Galvanized Shutter', color: '#94A3B8', disc: 'Architectural' },
      };
      const meta = defaults[category] ?? defaults.sofa;
      const newId = `DRP-${Date.now().toString(36).slice(-4).toUpperCase()}`;
      const fl = floorFilter === 'all' || floorFilter < 0 || floorFilter === 99 ? 0 : floorFilter;
      const placedY =
        category === 'ac_unit'
          ? pos[1] + 2.2
          : category === 'fan' || category === 'tube_light'
            ? pos[1] + 2.7
            : category === 'geyser'
              ? pos[1] + 1.92
              : category === 'water_purifier'
                ? pos[1] + 1.48
                : category === 'wall_shelf'
                  ? pos[1] + 1.45
                  : category === 'microwave'
                    ? pos[1] + 0.92
                    : category === 'street_light' || category === 'septic_tank' || category === 'borewell' || category === 'eb_meter' || category === 'electric_motor'
                      ? 0
                      : pos[1];
      setProject((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        elements: [
          ...prev.elements,
          {
            bimId: newId,
            name: meta.name,
            discipline: meta.disc,
            category: category as BimElement['category'],
            floorLevel: fl,
            constructionStage: 7,
            position: [pos[0], placedY, pos[2]],
            dimensions: meta.dims,
            rotationY: 0,
            material: meta.material,
            color: meta.color,
          },
        ],
      }));
      setSelectedId(newId);
    },
    [floorFilter]
  );

  const persistProject = async (proj: BimProject) => {
    if (authUser) {
      try {
        const saved = await saveUserProject(authUser.uid, proj);
        setSavedProjects((prev) => {
          const idx = prev.findIndex((p) => p.id === saved.id);
          return idx >= 0 ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev];
        });
        setSaveFeedback(`Saved Cloud v${saved.version}`);
        setTimeout(() => setSaveFeedback(null), 2400);
        return;
      } catch (err) {
        console.error('Cloud save failed:', err);
        setSaveFeedback('Cloud save failed');
        setTimeout(() => setSaveFeedback(null), 2600);
      }
    }

    setSavedProjects((prev) => {
      const idx = prev.findIndex((p) => p.id === proj.id);
      const next = idx >= 0 ? prev.map((p) => (p.id === proj.id ? proj : p)) : [proj, ...prev];
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota
      }
      return next;
    });
    try {
      await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project: proj }),
      });
    } catch {
      // localStorage already updated
    }
    setSaveFeedback(`Saved Local v${proj.version}`);
    setTimeout(() => setSaveFeedback(null), 2200);
  };

  const handleDeleteSavedProject = async (projectId: string) => {
    if (authUser) {
      try {
        await deleteUserProject(authUser.uid, projectId);
      } catch (err) {
        console.error('Failed to delete cloud project:', err);
        setSaveFeedback('Delete failed');
        setTimeout(() => setSaveFeedback(null), 2200);
        return;
      }
    }
    setSavedProjects((prev) => {
      const next = prev.filter((p) => p.id !== projectId);
      if (!authUser) {
        try {
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
      }
      return next;
    });
    setSaveFeedback('Project deleted');
    setTimeout(() => setSaveFeedback(null), 1800);
  };

  const handleSignIn = async () => {
    setAuthLoading(true);
    try {
      await signInWithGoogle();
      setSaveFeedback('Signed in');
      setTimeout(() => setSaveFeedback(null), 2000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        console.error('Sign-in failed:', err);
        setSaveFeedback('Sign-in blocked or cancelled');
        setTimeout(() => setSaveFeedback(null), 2600);
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
      setSaveFeedback('Signed out');
      setTimeout(() => setSaveFeedback(null), 1800);
    } catch (err) {
      console.error('Sign-out failed:', err);
    }
  };

  const handleSaveProject = () => {
    const bumped: BimProject = {
      ...project,
      version: project.version + 1,
      updatedAt: new Date().toISOString(),
      history: [
        ...project.history,
        {
          version: project.version + 1,
          savedAt: new Date().toISOString(),
          note: `Manual save (${project.elements.length} objects)`,
          spec: project.spec,
          elementCount: project.elements.length,
        },
      ].slice(-15),
    };
    setProject(bumped);
    persistProject(bumped);
  };

  const handleDuplicateProject = () => {
    const copy: BimProject = {
      ...project,
      id: `PRJ-${Date.now().toString(36).toUpperCase()}`,
      version: 1,
      updatedAt: new Date().toISOString(),
      spec: {
        ...project.spec,
        projectName: `${project.spec.projectName} (Copy)`,
      },
    };
    setProject(copy);
    persistProject(copy);
  };

  const handleSimulateSampleClash = () => {
    const col = project.elements.find((e) => e.category === 'column');
    if (!col) return;
    const clashId = `MEP-DCT-TST-${Date.now().toString(36).slice(-3).toUpperCase()}`;
    setProject((prev) => ({
      ...prev,
      elements: [
        ...prev.elements,
        {
          bimId: clashId,
          name: 'Conflicting Branch GI Duct',
          discipline: 'HVAC',
          category: 'duct',
          floorLevel: col.floorLevel,
          constructionStage: 6,
          position: [col.position[0], col.position[1] + 1.1, col.position[2]],
          dimensions: [0.35, 0.22, 2.2],
          rotationY: 0,
          material: '24G GI Duct',
          color: '#38BDF8',
          routePoints: [
            [col.position[0] - 1.2, col.position[1] + 1.1, col.position[2]],
            [col.position[0] + 1.2, col.position[1] + 1.1, col.position[2]],
          ],
        },
      ],
    }));
    setShowClashes(true);
    setXrayWalls(true);
  };

  const handleAutoResolveClash = (clash: ClashIssue) => {
    setProject((prev) => {
      const res = applyClashResolution(prev.elements, clash);
      if (res.fix) {
        setSaveFeedback(res.fix.note.slice(0, 44));
        setTimeout(() => setSaveFeedback(null), 2600);
      }
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        elements: res.elements,
      };
    });
  };

  const handleAutoResolveAllClashes = () => {
    setProject((prev) => {
      let nextElements = prev.elements;
      let resolvedCount = 0;
      for (let pass = 0; pass < 3; pass++) {
        const currentClashes = detectClashes(nextElements);
        if (currentClashes.length === 0) break;
        for (const c of currentClashes) {
          const res = applyClashResolution(nextElements, c);
          if (res.fix) {
            nextElements = res.elements;
            resolvedCount += 1;
          }
        }
      }
      setSaveFeedback(`Resolved ${resolvedCount} clash step(s)`);
      setTimeout(() => setSaveFeedback(null), 2600);
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        elements: nextElements,
      };
    });
  };

  const handleAddSnagPin = (pin: Omit<SnagPin, 'id' | 'number' | 'createdAt'>) => {
    setSnagPins((prev) => [
      ...prev,
      {
        ...pin,
        id: `SN-${Date.now().toString(36).toUpperCase()}`,
        number: prev.length > 0 ? Math.max(...prev.map((p) => p.number)) + 1 : 1,
        createdAt: new Date().toISOString(),
      },
    ]);
  };

  const handleDropSnagPinFrom3D = useCallback((pos: [number, number, number], floorLevel: number) => {
    setSnagPins((prev) => {
      const nextNum = prev.length > 0 ? Math.max(...prev.map((p) => p.number)) + 1 : 1;
      return [
        ...prev,
        {
          id: `SN-${Date.now().toString(36).toUpperCase()}`,
          number: nextNum,
          title: `Field Snag #${nextNum} (${floorLabel(floorLevel)})`,
          discipline: 'Structural',
          floorLevel,
          position: pos,
          status: 'open',
          assignee: 'Site Engineer',
          createdAt: new Date().toISOString(),
        },
      ];
    });
    setSnagPinMode(false);
    setBottomTab('elite');
    setBottomCollapsed(false);
    setSaveFeedback('Dropped 3D Snag Pin');
    setTimeout(() => setSaveFeedback(null), 2200);
  }, []);

  const handleUpdateSnagStatus = (id: string, status: SnagStatus) => {
    setSnagPins((prev) => prev.map((p) => (p.id === id ? { ...p, status } : p)));
  };

  const handleUpdateSnagPhoto = (id: string, photoDataUrl: string) => {
    setSnagPins((prev) => prev.map((p) => (p.id === id ? { ...p, photoDataUrl } : p)));
  };

  const handleDeleteSnagPin = (id: string) => {
    setSnagPins((prev) => prev.filter((p) => p.id !== id));
  };

  const handlePlaceCatalogModel = (meta: CatalogModelMeta) => {
    const idx = placedModels.length;
    const offsetX = meta.defaultOffset[0] + (idx % 4) * 1.6;
    const offsetZ = meta.defaultOffset[2] + Math.floor(idx / 4) * 1.6;
    const halfW = project.spec.plotWidthM / 2;
    const halfL = project.spec.plotLengthM / 2;
    const nextItem: PlacedCatalogModel = {
      instanceId: `CM-${Date.now().toString(36).toUpperCase()}-${idx}`,
      modelId: meta.id,
      label: meta.name,
      position: [halfW * 0.65 + offsetX * 0.5, 0, halfL * 0.5 + offsetZ * 0.4],
      rotationY: 0,
      scale: 1,
    };
    setPlacedModels((prev) => [...prev, nextItem]);
    setViewMode('3d');
    setSaveFeedback(`Placed ${meta.name}`);
    setTimeout(() => setSaveFeedback(null), 2200);
  };

  const handleRotateCatalogModel = (instanceId: string) => {
    setPlacedModels((prev) =>
      prev.map((m) =>
        m.instanceId === instanceId ? { ...m, rotationY: m.rotationY + Math.PI / 4 } : m
      )
    );
  };

  const handleDeleteCatalogModel = (instanceId: string) => {
    setPlacedModels((prev) => prev.filter((m) => m.instanceId !== instanceId));
  };

  const handleApplyAiProposal = (proposal: AiProposal) => {
    if (proposal.action === 'regenerate_project' && proposal.updatedSpec) {
      const u = proposal.updatedSpec;
      const merged: ProjectSpec = {
        ...project.spec,
        projectName: typeof u.projectName === 'string' ? u.projectName : project.spec.projectName,
        location: typeof u.location === 'string' ? u.location : project.spec.location,
        buildingType: (u.buildingType as ProjectSpec['buildingType']) || project.spec.buildingType,
        plotWidthM: typeof u.plotWidthFt === 'number' ? feetToMeters(u.plotWidthFt) : project.spec.plotWidthM,
        plotLengthM: typeof u.plotLengthFt === 'number' ? feetToMeters(u.plotLengthFt) : project.spec.plotLengthM,
        floorsCount: typeof u.floorsCount === 'number' ? Math.max(1, Math.min(8, u.floorsCount)) : project.spec.floorsCount,
        floorHeightM: typeof u.floorHeightM === 'number' ? u.floorHeightM : project.spec.floorHeightM,
        concreteGrade: (u.concreteGrade as ProjectSpec['concreteGrade']) || project.spec.concreteGrade,
        steelGrade: (u.steelGrade as ProjectSpec['steelGrade']) || project.spec.steelGrade,
        wallMaterial: (u.wallMaterial as ProjectSpec['wallMaterial']) || project.spec.wallMaterial,
        foundationType: (u.foundationType as ProjectSpec['foundationType']) || project.spec.foundationType,
        roofStyle: (u.roofStyle as ProjectSpec['roofStyle']) || project.spec.roofStyle,
        bedrooms: typeof u.bedrooms === 'number' ? u.bedrooms : project.spec.bedrooms,
        bathrooms: typeof u.bathrooms === 'number' ? u.bathrooms : project.spec.bathrooms,
        includeParking: typeof u.includeParking === 'boolean' ? u.includeParking : project.spec.includeParking,
        includeBalcony: typeof u.includeBalcony === 'boolean' ? u.includeBalcony : project.spec.includeBalcony,
        includeTerrace: typeof u.includeTerrace === 'boolean' ? u.includeTerrace : project.spec.includeTerrace,
        includeInteriors: typeof u.includeInteriors === 'boolean' ? u.includeInteriors : project.spec.includeInteriors,
        includePlumbing: typeof u.includePlumbing === 'boolean' ? u.includePlumbing : project.spec.includePlumbing,
        includeElectrical: typeof u.includeElectrical === 'boolean' ? u.includeElectrical : project.spec.includeElectrical,
        includeHvac: typeof u.includeHvac === 'boolean' ? u.includeHvac : project.spec.includeHvac,
        includeExterior: typeof u.includeExterior === 'boolean' ? u.includeExterior : project.spec.includeExterior,
      };
      handleRegenerateProject(merged, `AI Generated: ${proposal.summary.slice(0, 60)}`);
      return;
    }

    if (proposal.elementsToAdd && proposal.elementsToAdd.length > 0) {
      const additions: BimElement[] = proposal.elementsToAdd.map((item, idx) => {
        const fl = Number.isFinite(item.floorLevel) ? item.floorLevel : 0;
        const baseY = fl === 99 ? 0.45 + project.spec.floorsCount * project.spec.floorHeightM : 0.45 + Math.max(0, fl) * project.spec.floorHeightM;
        return {
          bimId: `AI-${Date.now().toString(36).slice(-3).toUpperCase()}-${idx + 1}`,
          name: item.name || 'AI Added Element',
          discipline: (item.discipline as Discipline) || 'Interior',
          category: (item.category as BimElement['category']) || 'sofa',
          floorLevel: fl,
          constructionStage: 7,
          position: [item.x ?? 0, baseY, item.z ?? 0],
          dimensions: [item.width || 1.2, item.height || 0.8, item.depth || 1.0],
          rotationY: 0,
          material: item.material || 'Standard Finish',
          color: item.color || '#2563EB',
        };
      });
      setProject((prev) => ({
        ...prev,
        version: prev.version + 1,
        updatedAt: new Date().toISOString(),
        elements: [...prev.elements, ...additions],
      }));
    }
  };

  const floorOptions = useMemo(() => {
    const arr: number[] = [-1];
    for (let f = 0; f < project.spec.floorsCount; f++) arr.push(f);
    arr.push(99);
    return arr;
  }, [project.spec.floorsCount]);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#F4F6F9] text-slate-900 overflow-hidden">
      {/* Top Bar (3-zone layout) */}
      <header className="h-12 bg-white border-b border-slate-200 px-2 lg:px-3.5 flex items-center justify-between gap-1 lg:gap-2 shrink-0 z-30 overflow-hidden">
        <div className="flex items-center gap-1.5 min-w-0 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileLeftOpen((v) => !v);
              setMobileRightOpen(false);
              setMobileToolsOpen(false);
            }}
            aria-label="Toggle module navigation"
            className="lg:hidden p-1.5 rounded border border-slate-200 text-slate-700 shrink-0"
          >
            {mobileLeftOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
          <a
            href="#top"
            onClick={(e) => e.preventDefault()}
            className="text-xs sm:text-sm lg:text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            BuildBIM AI
          </a>
        </div>

        <nav className="hidden xl:flex items-center gap-2.5 2xl:gap-4 text-xs font-medium text-slate-600">
          <button
            type="button"
            onClick={() => setViewMode('3d')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
              viewMode === '3d'
                ? 'border-blue-600 text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            3D
          </button>
          <button
            type="button"
            onClick={() => setViewMode('2d')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
              viewMode === '2d'
                ? 'border-blue-600 text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            2D
          </button>
          <button
            type="button"
            onClick={() => {
              setBottomTab('quantities');
              setBottomCollapsed(false);
            }}
            className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-slate-900 transition-colors"
          >
            Quantities
          </button>
          <button
            type="button"
            onClick={() => {
              setBottomTab('boq');
              setBottomCollapsed(false);
            }}
            className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-slate-900 transition-colors"
          >
            BOQ
          </button>
          <button
            type="button"
            onClick={() => {
              setBottomTab('concealed_mep');
              setBottomCollapsed(false);
            }}
            className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-slate-900 transition-colors"
          >
            MEP &amp; Pipes
          </button>
          <button
            type="button"
            onClick={() => {
              setBottomTab('sequence');
              setBottomCollapsed(false);
            }}
            className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-slate-900 transition-colors"
          >
            Sequence
          </button>
          <button
            type="button"
            onClick={() => {
              setBottomTab('ai_docs');
              setBottomCollapsed(false);
            }}
            className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-slate-900 transition-colors"
          >
            Exports
          </button>
        </nav>

        <div className="flex items-center gap-1 lg:gap-1.5 shrink-0">
          {saveFeedback && (
            <span className="text-xs font-medium text-emerald-700 whitespace-nowrap">
              {saveFeedback}
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              setStudioTab('models');
              setStudioOpen(true);
            }}
            className="hidden md:flex items-center gap-1 px-2 py-1.5 text-xs font-medium border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 rounded-md whitespace-nowrap shrink-0 transition-colors"
          >
            <Building2 className="w-3.5 h-3.5 text-blue-600" />
            <span>{ALL_BUILDING_PRESETS.length} Models</span>
          </button>
          <button
            type="button"
            data-testid="open-custom-builder-btn"
            onClick={() => {
              setStudioTab('custom_builder');
              setStudioOpen(true);
            }}
            className="hidden md:flex items-center gap-1 px-2 py-1.5 text-xs font-medium border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 rounded-md whitespace-nowrap shrink-0 transition-colors"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-indigo-600" />
            <span>Build My Own</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setStudioTab('sketcher');
              setStudioOpen(true);
            }}
            className="hidden md:flex items-center gap-1 px-2 py-1.5 text-xs font-medium border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-md whitespace-nowrap shrink-0 transition-colors"
          >
            <PenTool className="w-3.5 h-3.5 text-emerald-600" />
            <span className="hidden 2xl:inline">Draw 2D -&gt; 3D</span>
            <span className="2xl:hidden">2D -&gt; 3D</span>
          </button>
          <button
            type="button"
            data-testid="open-elevation-to-house-btn"
            onClick={() => {
              setStudioTab('elevation_to_house');
              setStudioOpen(true);
            }}
            className="hidden md:flex items-center gap-1 px-2 py-1.5 text-xs font-medium border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 rounded-md whitespace-nowrap shrink-0 transition-colors"
          >
            <ImagePlus className="w-3.5 h-3.5 text-sky-600" />
            <span className="hidden 2xl:inline">Elevation -&gt; 3D</span>
            <span className="2xl:hidden">Img -&gt; 3D</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setStudioTab(
                project.spec.buildingType === 'Industrial Facility' ? 'industrial' : 'paint'
              );
              setStudioOpen(true);
            }}
            className="hidden sm:flex items-center gap-1 px-2 py-1.5 text-xs font-medium border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 rounded-md whitespace-nowrap shrink-0 transition-colors"
          >
            <Sliders className="w-3.5 h-3.5 text-blue-600" />
            <span className="hidden 2xl:inline">Layout &amp; Paint</span>
            <span className="2xl:hidden">Studio</span>
          </button>
          <PWAInstallButton />
          <button
            type="button"
            onClick={handleSaveProject}
            className="flex items-center gap-1 px-2 lg:px-2.5 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-md whitespace-nowrap shrink-0 transition-colors"
          >
            {authUser ? <Cloud className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
            <span className="hidden 2xl:inline">{authUser ? 'Save Cloud' : 'Save Project'}</span>
            <span className="2xl:hidden">Save</span>
          </button>
          {authUser ? (
            <div className="flex items-center gap-1 pl-1 border-l border-slate-200 shrink-0">
              {authUser.photoURL ? (
                <img
                  src={authUser.photoURL}
                  alt={authUser.displayName ?? 'User'}
                  title={`${authUser.displayName ?? authUser.email ?? 'Signed in'}`}
                  className="w-6 h-6 rounded-full border border-slate-300 shrink-0"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                  {(authUser.displayName ?? authUser.email ?? 'U')[0].toUpperCase()}
                </span>
              )}
              <button
                type="button"
                onClick={handleSignOut}
                title="Sign out"
                aria-label="Sign out"
                className="hidden sm:flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3 h-3" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={authLoading}
              onClick={handleSignIn}
              aria-label="Sign in with Google"
              className="flex items-center gap-1 px-2 md:px-2.5 py-1.5 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white rounded-md whitespace-nowrap shrink-0 disabled:opacity-50 transition-colors"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{authLoading ? 'Signing in...' : 'Sign In'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setMobileRightOpen((v) => !v);
              setMobileLeftOpen(false);
              setMobileToolsOpen(false);
            }}
            aria-label="Toggle properties inspector"
            className={`lg:hidden px-2 py-1.5 rounded border text-xs font-medium whitespace-nowrap shrink-0 ${
              mobileRightOpen
                ? 'bg-blue-50 border-blue-300 text-blue-700'
                : 'border-slate-200 text-slate-700 bg-white'
            }`}
          >
            {mobileRightOpen ? 'Close' : 'Edit'}
          </button>
        </div>
      </header>

      {/* 3-Column Engineering Workspace */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        {(mobileLeftOpen || mobileRightOpen) && (
          <div
            className="fixed top-12 bottom-0 inset-x-0 bg-slate-900/40 z-30 lg:hidden"
            onClick={() => {
              setMobileLeftOpen(false);
              setMobileRightOpen(false);
            }}
          />
        )}
        {/* Mobile Left Drawer */}
        <div
          className={`${
            mobileLeftOpen ? 'fixed top-12 bottom-0 left-0 z-40 flex shadow-2xl max-w-[85vw]' : 'hidden lg:flex h-full'
          }`}
        >
          <LeftSidebar
            activeModule={activeModule}
            onSelectModule={handleSelectModule}
            project={project}
            savedProjects={savedProjects}
            selectedId={selectedId}
            onSelectElement={(id) => {
              setSelectedId(id);
              const el = project.elements.find((e) => e.bimId === id);
              if (el && viewMode === '3d') viewportRef.current?.focusPoint(el.position);
              setMobileLeftOpen(false);
            }}
            visibleDisciplines={visibleDisciplines}
            onToggleDiscipline={handleToggleDiscipline}
            onSaveProject={handleSaveProject}
            onDuplicateProject={handleDuplicateProject}
            onLoadProject={(p) => {
              setProject(p);
              setSelectedId(null);
              setMobileLeftOpen(false);
            }}
            onDeleteProject={handleDeleteSavedProject}
            authUser={
              authUser
                ? {
                    uid: authUser.uid,
                    displayName: authUser.displayName,
                    email: authUser.email,
                    photoURL: authUser.photoURL,
                  }
                : null
            }
            authLoading={authLoading}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
          />
        </div>

        {/* Center Viewport + Bottom Drawer */}
        <main className="flex-1 min-w-0 flex flex-col overflow-hidden">
          {/* Viewport Engineering Toolbar */}
          <div className="min-h-10 px-2 md:px-3 py-1 bg-white border-b border-slate-200 flex flex-nowrap md:flex-wrap items-center justify-between gap-1.5 overflow-x-auto shrink-0">
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="flex items-center bg-slate-100 p-0.5 rounded">
                <button
                  type="button"
                  onClick={() => setViewMode('3d')}
                  className={`flex items-center gap-1 px-2 py-1 text-xs font-medium rounded whitespace-nowrap shrink-0 ${
                    viewMode === '3d' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  <Box className="w-3.5 h-3.5" />
                  3D
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('2d')}
                  className={`flex items-center gap-1 px-2 py-1 text-xs font-medium rounded whitespace-nowrap shrink-0 ${
                    viewMode === '2d' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5" />
                  2D
                </button>
              </div>

              <select
                aria-label="Unit system"
                value={unitSystem}
                onChange={(e) => setUnitSystem(e.target.value as UnitSystem)}
                className="hidden md:inline-block text-xs border border-slate-200 rounded px-1.5 py-1 bg-white text-slate-800"
              >
                <option value="imperial">Imperial (ft)</option>
                <option value="metric">Metric (m)</option>
              </select>

              <select
                aria-label="Floor visibility filter"
                value={floorFilter === 'all' ? 'all' : String(floorFilter)}
                onChange={(e) =>
                  setFloorFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
                }
                className="hidden md:inline-block text-xs border border-slate-200 rounded px-1.5 py-1 bg-white text-slate-800"
              >
                <option value="all">All Floors</option>
                {floorOptions.map((f) => (
                  <option key={f} value={f}>
                    {floorLabel(f)}
                  </option>
                ))}
              </select>
            </div>

            {/* Mobile Compact Right Controls */}
            <div className="flex md:hidden items-center gap-1.5">
              {viewMode === '3d' && (
                <>
                  <select
                    aria-label="Camera angle"
                    value={walkMode ? 'iso' : cameraPreset}
                    onChange={(e) => {
                      const p = e.target.value as 'iso' | 'top' | 'front' | 'side';
                      setCameraPreset(p);
                      setWalkMode(false);
                      viewportRef.current?.setCameraPreset(p);
                    }}
                    className="text-xs border border-slate-200 rounded px-1.5 py-1 bg-white text-slate-800 font-medium"
                  >
                    <option value="iso">ISO</option>
                    <option value="top">Top</option>
                    <option value="front">Front</option>
                    <option value="side">Side</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !walkMode;
                      setWalkMode(next);
                      if (next) {
                        setCameraPreset('walk');
                        setBottomCollapsed(true);
                        setMobileToolsOpen(false);
                        viewportRef.current?.setCameraPreset('walk');
                      }
                    }}
                    className={`flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border whitespace-nowrap shrink-0 ${
                      walkMode
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-800'
                    }`}
                  >
                    <Footprints className="w-3.5 h-3.5" />
                    Walk
                  </button>
                  <button
                    type="button"
                    aria-label="Toggle Day or Night lighting"
                    onClick={() => setLightingMode((m) => (m === 'day' ? 'night' : 'day'))}
                    className={`flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border whitespace-nowrap shrink-0 ${
                      lightingMode === 'night'
                        ? 'bg-slate-900 border-slate-800 text-amber-300'
                        : 'bg-amber-50 border-amber-200 text-amber-700'
                    }`}
                  >
                    {lightingMode === 'night' ? (
                      <Moon className="w-3.5 h-3.5" />
                    ) : (
                      <Sun className="w-3.5 h-3.5" />
                    )}
                    {lightingMode === 'night' ? 'Night' : 'Day'}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileToolsOpen((v) => !v);
                  setMobileLeftOpen(false);
                  setMobileRightOpen(false);
                }}
                className={`flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border whitespace-nowrap shrink-0 ${
                  mobileToolsOpen
                    ? 'bg-blue-50 border-blue-300 text-blue-700'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                Tools
              </button>
            </div>

            {/* Desktop Full Viewport Controls */}
            {viewMode === '3d' && (
              <div className="hidden md:flex flex-wrap items-center gap-1.5">
                <div className="hidden xl:flex items-center gap-1 text-xs text-slate-600">
                  <Scissors className="w-3.5 h-3.5 text-slate-500" />
                  <input
                    type="range"
                    aria-label="Building cutaway height"
                    title="Cutaway Height"
                    min={0.5}
                    max={Math.ceil(maxBuildingHeightM + 1)}
                    step={0.3}
                    value={cutawayHeightM}
                    onChange={(e) => setCutawayHeightM(Number(e.target.value))}
                    className="w-16 accent-blue-600"
                  />
                  <span className="text-[10px] font-mono text-slate-500 whitespace-nowrap">
                    {formatLength(cutawayHeightM, unitSystem)}
                  </span>
                </div>

                <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded">
                  {(['iso', 'top', 'front', 'side'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        setCameraPreset(p);
                        setWalkMode(false);
                        viewportRef.current?.setCameraPreset(p);
                      }}
                      className={`px-1.5 py-1 text-[11px] font-medium uppercase rounded whitespace-nowrap shrink-0 ${
                        cameraPreset === p && !walkMode
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      const next = !walkMode;
                      setWalkMode(next);
                      if (next) {
                        setCameraPreset('walk');
                        viewportRef.current?.setCameraPreset('walk');
                      }
                    }}
                    className={`flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded whitespace-nowrap shrink-0 ${
                      walkMode ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Footprints className="w-3 h-3" />
                    Walk
                  </button>
                </div>

                <button
                  type="button"
                  aria-label="Toggle Day or Night lighting"
                  onClick={() => setLightingMode((m) => (m === 'day' ? 'night' : 'day'))}
                  className={`flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border whitespace-nowrap shrink-0 transition-colors ${
                    lightingMode === 'night'
                      ? 'bg-slate-900 border-slate-800 text-amber-300'
                      : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                  }`}
                >
                  {lightingMode === 'night' ? (
                    <Moon className="w-3.5 h-3.5" />
                  ) : (
                    <Sun className="w-3.5 h-3.5" />
                  )}
                  <span>{lightingMode === 'night' ? 'Night' : 'Day'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setXrayWalls((v) => !v)}
                  className={`flex items-center gap-1 px-2 py-1 text-xs rounded border whitespace-nowrap shrink-0 ${
                    xrayWalls
                      ? 'bg-blue-50 border-blue-300 text-blue-700'
                      : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  X-Ray
                </button>

                <button
                  type="button"
                  data-testid="mep-structure-toggle"
                  title="Reveal concealed in-wall structural columns, pipes & electrical conduits"
                  onClick={() => setMepStructureView((v) => !v)}
                  className={`flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border whitespace-nowrap shrink-0 ${
                    mepStructureView
                      ? 'bg-indigo-600 border-indigo-600 text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Wrench className="w-3.5 h-3.5" />
                  MEP &amp; Structure
                </button>

                <div
                  className="flex items-center bg-slate-100 p-0.5 rounded border border-slate-200 shrink-0"
                  role="group"
                  aria-label="Isolated MEP 3D Views"
                >
                  {(
                    [
                      { id: 'all', label: 'All 3D' },
                      { id: 'plumbing', label: 'Plumbing' },
                      { id: 'electrical', label: 'Electrical' },
                      { id: 'mechanical', label: 'Mechanical' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`disc-view-${item.id}`}
                      onClick={() => {
                        setDisciplineView(item.id);
                        setWalkMode(false);
                        if (item.id !== 'all') {
                          setFloorFilter('all');
                        }
                      }}
                      className={`px-1.5 py-0.5 text-[11px] font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
                        disciplineView === item.id
                          ? 'bg-slate-900 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-0.5 bg-blue-50/80 p-0.5 rounded border border-blue-200 shrink-0">
                  <span className="hidden xl:inline text-[10px] font-semibold text-blue-800 px-1 whitespace-nowrap">
                    Walk:
                  </span>
                  {(
                    [
                      { id: 'plumbing', label: 'Plumbing' },
                      { id: 'electrical', label: 'Electrical' },
                      { id: 'mechanical', label: 'Mechanical' },
                    ] as const
                  ).map((tour) => (
                    <button
                      key={tour.id}
                      type="button"
                      data-testid={`quick-walk-${tour.id}`}
                      onClick={() => {
                        setViewMode('3d');
                        setWalkFocus(tour.id);
                        setDisciplineView(tour.id);
                        setWalkMode(true);
                        setCameraPreset('walk');
                        viewportRef.current?.setCameraPreset('walk');
                      }}
                      className={`px-1.5 py-0.5 text-[10.5px] font-semibold rounded whitespace-nowrap shrink-0 ${
                        walkMode && walkFocus === tour.id
                          ? 'bg-blue-600 text-white'
                          : 'text-blue-700 hover:bg-blue-100'
                      }`}
                    >
                      {tour.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  data-testid="desktop-solar-overlay-btn"
                  title="Toggle 3D rooftop solar PV panel overlay & energy estimator"
                  onClick={() => setSolarOverlayOn((v) => !v)}
                  className={`flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border whitespace-nowrap shrink-0 ${
                    solarOverlayOn
                      ? 'bg-amber-400 border-amber-500 text-slate-950'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-amber-50'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  Solar
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowClashes((v) => !v);
                    setBottomTab('clashes');
                    setBottomCollapsed(false);
                  }}
                  className={`flex items-center gap-1 px-2 py-1 text-xs rounded border whitespace-nowrap shrink-0 ${
                    clashes.length > 0
                      ? 'bg-red-50 border-red-300 text-red-700 font-medium'
                      : showClashes
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {clashes.length} Clashes
                </button>
              </div>
            )}
          </div>

          {/* Mobile Expandable Tools Shelf */}
          {mobileToolsOpen && (
            <div className="md:hidden px-2.5 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-2 text-xs shrink-0">
              <button
                type="button"
                onClick={() => {
                  setStudioTab('models');
                  setStudioOpen(true);
                  setMobileToolsOpen(false);
                }}
                className="flex items-center gap-1 px-2 py-1 text-xs font-medium border border-blue-200 bg-blue-50 text-blue-800 rounded"
              >
                <Building2 className="w-3.5 h-3.5 text-blue-600" />
                {ALL_BUILDING_PRESETS.length} Models
              </button>
              <button
                type="button"
                onClick={() => {
                  setStudioTab('custom_builder');
                  setStudioOpen(true);
                  setMobileToolsOpen(false);
                }}
                className="flex items-center gap-1 px-2 py-1 text-xs font-medium border border-indigo-200 bg-indigo-50 text-indigo-800 rounded"
              >
                <LayoutGrid className="w-3.5 h-3.5 text-indigo-600" />
                Build My Own
              </button>
              <button
                type="button"
                onClick={() => {
                  setStudioTab('sketcher');
                  setStudioOpen(true);
                  setMobileToolsOpen(false);
                }}
                className="flex items-center gap-1 px-2 py-1 text-xs font-medium border border-emerald-200 bg-emerald-50 text-emerald-800 rounded"
              >
                <PenTool className="w-3.5 h-3.5 text-emerald-600" />
                Draw 2D -&gt; 3D
              </button>
              <select
                aria-label="Mobile unit system"
                value={unitSystem}
                onChange={(e) => setUnitSystem(e.target.value as UnitSystem)}
                className="text-xs border border-slate-200 rounded px-2 py-1 bg-white text-slate-800"
              >
                <option value="imperial">Imperial (ft)</option>
                <option value="metric">Metric (m)</option>
              </select>

              <select
                aria-label="Mobile floor filter"
                value={floorFilter === 'all' ? 'all' : String(floorFilter)}
                onChange={(e) =>
                  setFloorFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
                }
                className="text-xs border border-slate-200 rounded px-2 py-1 bg-white text-slate-800"
              >
                <option value="all">All Floors</option>
                {floorOptions.map((f) => (
                  <option key={f} value={f}>
                    {floorLabel(f)}
                  </option>
                ))}
              </select>

              {viewMode === '3d' && (
                <>
                  <button
                    type="button"
                    onClick={() => setXrayWalls((v) => !v)}
                    className={`flex items-center gap-1 px-2 py-1 text-xs rounded border ${
                      xrayWalls
                        ? 'bg-blue-50 border-blue-300 text-blue-700'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    X-Ray
                  </button>
                  <button
                    type="button"
                    onClick={() => setMepStructureView((v) => !v)}
                    className={`flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border ${
                      mepStructureView
                        ? 'bg-indigo-600 border-indigo-600 text-white'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    MEP &amp; Structure
                  </button>
                  <button
                    type="button"
                    data-testid="mobile-solar-overlay-btn"
                    onClick={() => {
                      setSolarOverlayOn((v) => !v);
                      setMobileToolsOpen(false);
                    }}
                    className={`flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border ${
                      solarOverlayOn
                        ? 'bg-amber-400 border-amber-500 text-slate-950'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                    Solar Panels
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowClashes((v) => !v);
                      setBottomTab('clashes');
                      setBottomCollapsed(false);
                      setMobileToolsOpen(false);
                    }}
                    className={`flex items-center gap-1 px-2 py-1 text-xs rounded border ${
                      clashes.length > 0
                        ? 'bg-red-50 border-red-300 text-red-700 font-medium'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    {clashes.length} Clashes
                  </button>
                  <button
                    type="button"
                    data-testid="mobile-elevation-to-house-btn"
                    onClick={() => {
                      setStudioTab('elevation_to_house');
                      setStudioOpen(true);
                      setMobileToolsOpen(false);
                    }}
                    className="flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border bg-sky-50 border-sky-200 text-sky-800"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    Elevation -&gt; 3D
                  </button>
                  <div className="flex flex-wrap items-center gap-1 w-full pt-0.5">
                    <span className="text-[11px] font-semibold text-slate-500 mr-1">3D View:</span>
                    {(
                      [
                        { id: 'all', label: 'All 3D' },
                        { id: 'plumbing', label: 'Plumbing' },
                        { id: 'electrical', label: 'Electrical' },
                        { id: 'mechanical', label: 'Mechanical' },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`mobile-disc-view-${item.id}`}
                        onClick={() => {
                          setDisciplineView(item.id);
                          setWalkMode(false);
                          setMobileToolsOpen(false);
                        }}
                        className={`px-2 py-1 text-xs font-medium rounded border ${
                          disciplineView === item.id
                            ? 'bg-slate-900 border-slate-900 text-white'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-1 w-full">
                    <span className="text-[11px] font-semibold text-blue-700 mr-1">Walk Tour:</span>
                    {(
                      [
                        { id: 'rooms', label: 'Rooms' },
                        { id: 'plumbing', label: 'Plumbing' },
                        { id: 'electrical', label: 'Electrical' },
                        { id: 'mechanical', label: 'Mechanical' },
                      ] as const
                    ).map((tour) => (
                      <button
                        key={tour.id}
                        type="button"
                        data-testid={`mobile-walk-${tour.id}`}
                        onClick={() => {
                          setViewMode('3d');
                          setWalkFocus(tour.id);
                          setDisciplineView(tour.id === 'rooms' ? 'all' : tour.id);
                          setWalkMode(true);
                          setCameraPreset('walk');
                          setBottomCollapsed(true);
                          setMobileToolsOpen(false);
                          viewportRef.current?.setCameraPreset('walk');
                        }}
                        className={`px-2 py-1 text-xs font-medium rounded border ${
                          walkMode && walkFocus === tour.id
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'bg-blue-50 border-blue-200 text-blue-800'
                        }`}
                      >
                        {tour.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5 w-full pt-0.5">
                    <Scissors className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span className="text-[11px] text-slate-600 whitespace-nowrap">Cutaway</span>
                    <input
                      type="range"
                      aria-label="Mobile cutaway height"
                      min={0.5}
                      max={Math.ceil(maxBuildingHeightM + 1)}
                      step={0.3}
                      value={cutawayHeightM}
                      onChange={(e) => setCutawayHeightM(Number(e.target.value))}
                      className="flex-1 accent-blue-600"
                    />
                    <span className="text-[10px] font-mono text-slate-600 whitespace-nowrap">
                      {formatLength(cutawayHeightM, unitSystem)}
                    </span>
                  </div>
                </>
              )}
            </div>
          )}

          {/* 3D / 2D Canvas Area */}
          <div className="flex-1 min-h-0 relative">
            {viewMode === '3d' ? (
              <Viewport3D
                ref={viewportRef}
                project={project}
                selectedId={selectedId}
                onSelectElement={setSelectedId}
                onUpdateElementPosition={handleUpdateElementPosition}
                onDropInteriorAsset={handleDropInteriorAsset}
                visibleDisciplines={visibleDisciplines}
                floorFilter={floorFilter}
                cutawayHeightM={cutawayHeightM}
                maxBuildingHeightM={maxBuildingHeightM}
                simProgress={simProgress}
                constructionPlan={constructionPlan}
                simPlaying={simPlaying}
                simSpeed={simSpeed}
                simLoop={simLoop}
                onToggleSimLoop={() => setSimLoop((v) => !v)}
                onChangeSimSpeed={setSimSpeed}
                onChangeSimProgress={(v) => {
                  setSimPlaying(false);
                  setSimProgress(v);
                }}
                onToggleSimPlay={() => {
                  if (simProgress >= 100) setSimProgress(1);
                  setSimPlaying((p) => !p);
                }}
                xrayWalls={xrayWalls}
                mepStructureView={mepStructureView}
                showClashes={showClashes}
                clashes={clashes}
                cameraPreset={cameraPreset}
                walkMode={walkMode}
                lightingMode={lightingMode}
                onToggleLightingMode={() =>
                  setLightingMode((m) => (m === 'day' ? 'night' : 'day'))
                }
                onExitWalk={() => {
                  setWalkMode(false);
                  setWalkFocus('rooms');
                  setCameraPreset('iso');
                  viewportRef.current?.setCameraPreset('iso');
                }}
                disciplineView={disciplineView}
                onChangeDisciplineView={setDisciplineView}
                walkFocus={walkFocus}
                onChangeWalkFocus={(focus) => {
                  setWalkFocus(focus);
                  if (focus === 'rooms') setDisciplineView('all');
                  else setDisciplineView(focus);
                }}
                onStartWalkFocus={(focus) => {
                  setViewMode('3d');
                  setWalkFocus(focus);
                  setDisciplineView(focus === 'rooms' ? 'all' : focus);
                  setWalkMode(true);
                  setCameraPreset('walk');
                  setBottomCollapsed(true);
                  viewportRef.current?.setCameraPreset('walk');
                }}
                rebarXray={rebarXray}
                onToggleRebarXray={() => {
                  setRebarXray((v) => !v);
                  setLoadHeatmap(false);
                }}
                loadHeatmap={loadHeatmap}
                onToggleLoadHeatmap={() => {
                  setLoadHeatmap((v) => !v);
                  setRebarXray(false);
                }}
                explodePct={explodePct}
                onChangeExplodePct={setExplodePct}
                sectionX={sectionX}
                onChangeSectionX={setSectionX}
                sectionZ={sectionZ}
                onChangeSectionZ={setSectionZ}
                pbrFinish={pbrFinish}
                onChangePbrFinish={setPbrFinish}
                solarStudyOn={solarStudyOn}
                onToggleSolarStudy={() => setSolarStudyOn((v) => !v)}
                solarSeason={solarSeason}
                onChangeSolarSeason={setSolarSeason}
                solarLatitude={solarLatitude}
                onChangeSolarLatitude={setSolarLatitude}
                solarOverlayOn={solarOverlayOn}
                onToggleSolarOverlay={() => setSolarOverlayOn((v) => !v)}
                highlightedElementIds={highlightedElementIds}
                snagPins={snagPins}
                snagPinMode={snagPinMode}
                onToggleSnagPinMode={() => setSnagPinMode((v) => !v)}
                onDropSnagPin={handleDropSnagPinFrom3D}
                onOpenCompareModal={() => setCompareOpen(true)}
                placedModels={placedModels}
                onOpenModelLibrary={() => setModelLibraryOpen(true)}
              />
            ) : (
              <DrawingSheet2D
                project={project}
                unitSystem={unitSystem}
                selectedId={selectedId}
                onSelectElement={setSelectedId}
                activeFloor={active2DFloor}
                onChangeFloor={setActive2DFloor}
              />
            )}
          </div>

          {/* Bottom Engineering Panel */}
          <BottomEngineeringPanel
            activeTab={bottomTab}
            onChangeTab={setBottomTab}
            collapsed={bottomCollapsed}
            onToggleCollapse={() => setBottomCollapsed((v) => !v)}
            project={project}
            unitSystem={unitSystem}
            quantities={quantities}
            bbs={bbs}
            boq={boq}
            constructionPlan={constructionPlan}
            clashes={clashes}
            onRunClashCheck={() => {
              setShowClashes(true);
              setBottomTab('clashes');
              setBottomCollapsed(false);
            }}
            onSimulateSampleClash={handleSimulateSampleClash}
            onFocusClash={(pt) => {
              setViewMode('3d');
              setXrayWalls(true);
              viewportRef.current?.focusPoint(pt);
            }}
            onAutoResolveClash={handleAutoResolveClash}
            onAutoResolveAllClashes={handleAutoResolveAllClashes}
            simProgress={simProgress}
            onChangeSimProgress={(v) => {
              setSimPlaying(false);
              setSimProgress(v);
            }}
            simPlaying={simPlaying}
            onToggleSimPlay={() => {
              if (simProgress >= 100) setSimProgress(1);
              setSimPlaying((p) => !p);
            }}
            simSpeed={simSpeed}
            onChangeSimSpeed={setSimSpeed}
            simLoop={simLoop}
            onToggleSimLoop={() => setSimLoop((v) => !v)}
            onExportJson={() => exportProjectJson(project)}
            onExportIfc={() => exportIfc(project)}
            onExportDxf={() => exportDxf(project, active2DFloor)}
            onExportExcel={() =>
              exportExcelWorkbook(project, quantities, bbs, boq, clashes, constructionPlan, unitSystem)
            }
            onExportPdf={() =>
              exportPdfReport(project, quantities, boq, bbs, clashes, constructionPlan, unitSystem)
            }
            onExportGlb={() => viewportRef.current?.exportGlb()}
            onExportDae={() => viewportRef.current?.exportDae()}
            onExportObj={() => viewportRef.current?.exportObjMtl()}
            onExportStl={() => viewportRef.current?.exportStl()}
            onOpenComplianceReport={() => setComplianceOpen(true)}
            onExportCompliancePdf={() => exportIfcCompliancePdf(complianceReport, unitSystem)}
            onApplyAiProposal={handleApplyAiProposal}
            onUpdatePackageTiers={handleUpdatePackageTiers}
            mepStructureView={mepStructureView}
            onToggleMepStructureView={(val) =>
              setMepStructureView((v) => (typeof val === 'boolean' ? val : !v))
            }
            onFocusConcealedElement={(bimId, pos) => {
              setViewMode('3d');
              setMepStructureView(true);
              setSelectedId(bimId);
              viewportRef.current?.focusPoint(pos);
            }}
            highlightedElementIds={highlightedElementIds}
            onHighlightElements={(ids) => {
              setHighlightedElementIds(ids);
              if (ids.length > 0) setViewMode('3d');
            }}
            snagPins={snagPins}
            snagPinMode={snagPinMode}
            onToggleSnagPinMode={() => {
              setViewMode('3d');
              setSnagPinMode((v) => !v);
            }}
            onAddSnagPin={handleAddSnagPin}
            onUpdateSnagStatus={handleUpdateSnagStatus}
            onUpdateSnagPhoto={handleUpdateSnagPhoto}
            onDeleteSnagPin={handleDeleteSnagPin}
            compareVariantId={compareVariantId}
            onChangeCompareVariant={setCompareVariantId}
            designComparison={designComparison}
            onOpenCompareModal={() => setCompareOpen(true)}
            onOpenClientPresentation={() => setClientPresentationOpen(true)}
            onApplySpec={handleRegenerateProject}
          />
        </main>

        {/* Right Inspector Sidebar */}
        <div
          className={`${
            mobileRightOpen ? 'fixed top-12 bottom-0 right-0 z-40 flex shadow-2xl max-w-[85vw]' : 'hidden lg:flex h-full'
          }`}
        >
          <RightInspector
            activeModule={activeModule}
            spec={project.spec}
            onRegenerateProject={handleRegenerateProject}
            onApplyPaintOnly={handleApplyPaintOnly}
            onUpdatePackageTiers={handleUpdatePackageTiers}
            onOpenStudio={(t = 'general', pendingSpec) => {
              setStudioSeedSpec(pendingSpec ?? null);
              setStudioTab(t);
              setStudioOpen(true);
              setMobileRightOpen(false);
            }}
            selectedElement={selectedElement}
            onUpdateElement={handleUpdateElement}
            onDeleteElement={handleDeleteElement}
            onAddElement={handleAddElement}
            unitSystem={unitSystem}
            visibleDisciplines={visibleDisciplines}
            onToggleDiscipline={handleToggleDiscipline}
          />
        </div>
      </div>

      <BuildingStudioModal
        open={studioOpen}
        initialTab={studioTab}
        spec={studioSeedSpec ?? project.spec}
        unitSystem={unitSystem}
        onClose={() => {
          setStudioOpen(false);
          setStudioSeedSpec(null);
        }}
        onApplyPaintOnly={handleApplyPaintOnly}
        onRegenerate={handleRegenerateProject}
      />
      <CompareSplitModal
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        baseProject={project}
        comparison={designComparison}
        variantId={compareVariantId}
        onChangeVariant={setCompareVariantId}
        onApplyOptionB={handleRegenerateProject}
      />
      <ClientPresentationModal
        open={clientPresentationOpen}
        onClose={() => setClientPresentationOpen(false)}
        project={project}
        boq={boq}
        constructionPlan={constructionPlan}
        pbrFinish={pbrFinish}
      />
      <IfcComplianceModal
        open={complianceOpen}
        onClose={() => setComplianceOpen(false)}
        report={complianceReport}
        onExportPdf={() => exportIfcCompliancePdf(complianceReport, unitSystem)}
        onExportIfc={() => exportIfc(project)}
        onHighlightElements={(ids) => {
          setHighlightedElementIds(ids);
          if (ids.length > 0) setViewMode('3d');
        }}
      />
      <ModelLibraryModal
        open={modelLibraryOpen}
        onClose={() => setModelLibraryOpen(false)}
        placedModels={placedModels}
        onPlaceModel={handlePlaceCatalogModel}
        onRotatePlacedModel={handleRotateCatalogModel}
        onDeletePlacedModel={handleDeleteCatalogModel}
      />
      <OfflineIndicator />
    </div>
  );
}
