import React, { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import type {
  BimProject,
  ClashIssue,
  ConstructionPlan,
  Discipline,
  InteractiveDeviceState,
  RoomWaypoint,
} from '../bim/types';
import {
  DEFAULT_DEVICE_STATE,
  SIMULATION_STAGES,
  supportsPackageTiers,
} from '../bim/types';
import {
  campusBuildingBounds,
  createDefaultIndustrialCampus,
} from '../bim/industrialCampus';
import { floorLabel } from '../bim/units';
import {
  buildActiveSiteCrew,
  getActivePouringColumnElements,
  getActivePouringSlabElements,
  getActiveSimulationStage,
  getShiftPhase,
  getSimultaneousBuildingStates,
  getSiteStations,
  getSlabSubPhaseStatus,
  getStageElementsChronological,
  getStageProgressFraction,
  getSteppedMilestoneProgress,
  getWeatherForDay,
  type ShiftPhase,
  type SimSpeed,
  type SimulatedWorker,
  type SlabSubPhase,
  type WeatherCondition,
} from '../bim/siteSimulation';
import {
  animateConstructionProps,
  animateWorkerRig,
  buildConcreteMixerRig,
  buildEngineerSuvRig,
  buildExcavatorRig,
  buildMaterialTruckRig,
  buildRainSystem,
  buildScaffoldingAndGreenNet,
  buildSiteWelfareAndStockpiles,
  buildColumnShutteringAndPourSystem,
  buildSlabShutteringAndPourSystem,
  buildTowerCraneRig,
  buildWorkerRig,
  type SiteAnimationHandles,
  type WorkerRig,
} from './constructionSite3d';
import {
  buildFloorColliders,
  buildRoomWaypoints,
  detectCurrentRoom,
  getFloorLightingPoints,
  resolveWalkCollision,
  type ColliderBox,
} from '../bim/walkthrough';
import {
  buildBimElementMesh,
  createProceduralTextures,
  createSignboardTexture,
  type FloorPortal,
  type ProceduralTextures,
  type SceneDeviceAnimHandles,
} from './bim3dFactory';

export type CameraPreset = 'iso' | 'top' | 'front' | 'side' | 'walk';

export interface Viewport3DHandle {
  exportGlb: () => void;
  focusPoint: (pt: [number, number, number]) => void;
  setCameraPreset: (preset: CameraPreset) => void;
}

interface Viewport3DProps {
  project: BimProject;
  selectedId: string | null;
  onSelectElement: (bimId: string | null) => void;
  onUpdateElementPosition: (bimId: string, pos: [number, number, number]) => void;
  onDropInteriorAsset: (category: string, pos: [number, number, number]) => void;
  visibleDisciplines: Record<Discipline, boolean>;
  floorFilter: number | 'all';
  cutawayHeightM: number;
  maxBuildingHeightM: number;
  simProgress: number; // 0..100
  constructionPlan: ConstructionPlan;
  simPlaying: boolean;
  simSpeed: SimSpeed;
  simLoop?: boolean;
  onToggleSimLoop?: () => void;
  onChangeSimSpeed?: (speed: SimSpeed) => void;
  onToggleSimPlay?: () => void;
  onChangeSimProgress?: (val: number) => void;
  xrayWalls: boolean;
  mepStructureView?: boolean;
  showClashes: boolean;
  clashes: ClashIssue[];
  cameraPreset: CameraPreset;
  walkMode: boolean;
  onExitWalk?: () => void;
  lightingMode: 'day' | 'night';
  onToggleLightingMode?: () => void;
}

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

function detectSoftwareGl(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function yawPitchFromLook(
  from: [number, number, number],
  lookAt: [number, number, number]
): { yaw: number; pitch: number } {
  const dx = lookAt[0] - from[0];
  const dy = lookAt[1] - from[1];
  const dz = lookAt[2] - from[2];
  const horiz = Math.max(0.001, Math.hypot(dx, dz));
  // Three.js default camera faces -Z when yaw=0; yaw rotates around +Y
  const yaw = Math.atan2(-dx, -dz);
  const pitch = Math.max(-0.95, Math.min(0.95, Math.atan2(dy, horiz)));
  return { yaw, pitch };
}

export const Viewport3D = React.forwardRef<Viewport3DHandle, Viewport3DProps>(
  function Viewport3D(props, ref) {
    const mountRef = useRef<HTMLDivElement>(null);
    const propsRef = useRef(props);
    propsRef.current = props;

    const [walkFloor, setWalkFloor] = useState<number>(0);
    const [walkCoords, setWalkCoords] = useState<{ x: number; z: number }>({ x: 0, z: 3 });
    const [activeWaypointIdx, setActiveWaypointIdx] = useState<number>(0);
    const [autoTour, setAutoTour] = useState<boolean>(false);
    const [stereoVr, setStereoVr] = useState<boolean>(false);
    const [vrHudHidden, setVrHudHidden] = useState<boolean>(false);
    const [vrMovePadOpen, setVrMovePadOpen] = useState<boolean>(false);
    const [selectedWorker, setSelectedWorker] = useState<SimulatedWorker | null>(null);
    const [deviceState, setDeviceState] = useState<InteractiveDeviceState>(DEFAULT_DEVICE_STATE);
    const [switchboardOpen, setSwitchboardOpen] = useState<boolean>(false);
    const [deviceNotice, setDeviceNotice] = useState<string | null>(null);
    const [simHud, setSimHud] = useState<{
      day: number;
      totalDays: number;
      timeText: string;
      phase: ShiftPhase;
      isWaterBreak: boolean;
      isLunchBreak: boolean;
      weather: WeatherCondition;
      activeStage: number;
      stageName: string;
      subPhase: SlabSubPhase | null;
      subPhaseLabel: string;
      crewCount: number;
      engineerCount: number;
      greenNetFixed: boolean;
      shutteringPourActive: boolean;
      activeBuildingsCount: number;
    }>({
      day: 1,
      totalDays: 90,
      timeText: '8:15 AM',
      phase: 'Morning Shift',
      isWaterBreak: false,
      isLunchBreak: false,
      weather: 'Sunny Clear',
      activeStage: 1,
      stageName: 'Site Prep & Excavation',
      subPhase: null,
      subPhaseLabel: 'Site Prep & Excavation',
      crewCount: 0,
      engineerCount: 0,
      greenNetFixed: false,
      shutteringPourActive: false,
      activeBuildingsCount: 1,
    });
    const smoothedStageFracRef = useRef<{ stage: number; frac: number }>({ stage: 1, frac: 0.5 });

    const deviceStateRef = useRef<InteractiveDeviceState>(deviceState);
    deviceStateRef.current = deviceState;

    const deviceAnimHandlesRef = useRef<SceneDeviceAnimHandles>({
      fanRotors: [],
      washerDrums: [],
      acVanes: [],
      stoveFlames: [],
      tvScreens: [],
    });
    const deviceAnimElapsedRef = useRef<number>(0);

    useEffect(() => {
      if (!deviceNotice) return;
      const t = window.setTimeout(() => setDeviceNotice(null), 2600);
      return () => window.clearTimeout(t);
    }, [deviceNotice]);

    const selectedWorkerIdRef = useRef<string | null>(null);
    selectedWorkerIdRef.current = selectedWorker?.id ?? null;

    const stereoVrRef = useRef(false);
    stereoVrRef.current = stereoVr;

    const roomWaypoints = useMemo(
      () => buildRoomWaypoints(props.project),
      [props.project]
    );
    const roomWaypointsRef = useRef<RoomWaypoint[]>(roomWaypoints);
    roomWaypointsRef.current = roomWaypoints;

    const collidersRef = useRef<ColliderBox[]>([]);
    useEffect(() => {
      collidersRef.current = buildFloorColliders(props.project, walkFloor);
    }, [props.project, walkFloor]);

    const walkStateRef = useRef<{
      yaw: number;
      pitch: number;
      floor: number;
      looking: boolean;
      lastX: number;
      lastY: number;
      bobPhase: number;
    }>({
      yaw: 0,
      pitch: -0.04,
      floor: 0,
      looking: false,
      lastX: 0,
      lastY: 0,
      bobPhase: 0,
    });

    const walkGlideRef = useRef<{
      active: boolean;
      pos: THREE.Vector3;
      yaw: number;
      pitch: number;
    }>({
      active: false,
      pos: new THREE.Vector3(),
      yaw: 0,
      pitch: -0.05,
    });

    const heldKeysRef = useRef<Set<string>>(new Set());

    const engineRef = useRef<{
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      renderer: THREE.WebGLRenderer;
      hemi: THREE.HemisphereLight;
      sun: THREE.DirectionalLight;
      rim: THREE.DirectionalLight;
      controls: OrbitControls;
      transformControls: TransformControls;
      buildingGroup: THREE.Group;
      siteGroup: THREE.Group;
      simSiteGroup: THREE.Group;
      clashGroup: THREE.Group;
      interiorLights: THREE.PointLight[];
      textures: ProceduralTextures;
      clipPlane: THREE.Plane;
      isSoftwareGl: boolean;
      meshMap: Map<string, THREE.Object3D>;
      workerRigs: WorkerRig[];
      simHandles: SiteAnimationHandles;
      simTimeHoursRef: { current: number };
      requestRender: () => void;
      rebuildScene: () => void;
      setSimTimePreset: (hours: number) => void;
      updateInteriorLights: (floor: number, enabled: boolean) => void;
      flyTo: (target: [number, number, number], camPos?: [number, number, number]) => void;
      applyWalkPose: (
        floor: number,
        x?: number,
        z?: number,
        resetLook?: boolean,
        lookAt?: [number, number, number],
        glide?: boolean
      ) => void;
      stepWalk: (fwd: number, strafe: number, turnYaw?: number) => void;
      requestVrPointerLock: () => void;
    } | null>(null);

    const camGoalRef = useRef<{
      active: boolean;
      pos: THREE.Vector3;
      target: THREE.Vector3;
    }>({
      active: false,
      pos: new THREE.Vector3(18, 13, 21),
      target: new THREE.Vector3(0, 2.5, 0),
    });

    const goToWaypoint = (idx: number, glide = true) => {
      const list = roomWaypointsRef.current;
      if (list.length === 0) return;
      const safeIdx = ((idx % list.length) + list.length) % list.length;
      const wp = list[safeIdx];
      setActiveWaypointIdx(safeIdx);
      setWalkFloor(wp.floorLevel);
      collidersRef.current = buildFloorColliders(propsRef.current.project, wp.floorLevel);
      engineRef.current?.updateInteriorLights(wp.floorLevel, true);
      engineRef.current?.applyWalkPose(wp.floorLevel, wp.x, wp.z, true, wp.lookAt, glide);
    };

    useImperativeHandle(ref, () => ({
      exportGlb: () => {
        const eng = engineRef.current;
        if (!eng) return;
        const exporter = new GLTFExporter();
        exporter.parse(
          eng.buildingGroup,
          (result) => {
            const blob =
              result instanceof ArrayBuffer
                ? new Blob([result], { type: 'model/gltf-binary' })
                : new Blob([JSON.stringify(result)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${propsRef.current.project.spec.projectName.replace(/\s+/g, '_')}.glb`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          },
          (err) => {
            console.error('GLB export failed:', err);
          },
          { binary: true }
        );
      },
      focusPoint: (pt: [number, number, number]) => {
        engineRef.current?.flyTo(pt, [pt[0] + 6, pt[1] + 4.5, pt[2] + 6]);
      },
      setCameraPreset: (preset: CameraPreset) => {
        const eng = engineRef.current;
        if (!eng) return;
        const h = propsRef.current.maxBuildingHeightM;
        const span = Math.max(propsRef.current.project.spec.plotWidthM, propsRef.current.project.spec.plotLengthM);
        const aspect = eng.camera.aspect || 1;
        const pScale = aspect < 1 ? Math.min(1.85, 1.05 / Math.max(0.5, aspect)) : 1;
        if (preset === 'top') {
          eng.flyTo([0, 0, 0], [0, span * 1.45 * pScale, 0.01]);
        } else if (preset === 'front') {
          eng.flyTo([0, h * 0.45, 0], [0, h * 0.5, span * 1.35 * pScale]);
        } else if (preset === 'side') {
          eng.flyTo([0, h * 0.45, 0], [span * 1.35 * pScale, h * 0.5, 0]);
        } else if (preset === 'walk') {
          goToWaypoint(0, false);
        } else {
          eng.flyTo([0, h * 0.35, 0], [span * 0.95 * pScale, h * 1.25 * pScale + 4, span * 1.05 * pScale]);
        }
      },
    }));

    // Mount Three.js engine once
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareGl();
      const width = container.clientWidth || 960;
      const height = container.clientHeight || 600;

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.localClippingEnabled = true;

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const skyHex = 0xdce7f3;
      scene.background = new THREE.Color(skyHex);
      scene.fog = new THREE.Fog(skyHex, 70, 220);

      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      pmremGenerator.dispose();

      const initAspect = width / Math.max(1, height);
      const initScale = initAspect < 1 ? Math.min(1.85, 1.05 / Math.max(0.5, initAspect)) : 1;
      const camera = new THREE.PerspectiveCamera(48, initAspect, 0.12, 520);
      camera.position.set(18 * initScale, 12.5 * initScale, 21 * initScale);

      // 3-point warm/cool outdoor daylight rig
      const hemi = new THREE.HemisphereLight(0xcbe4ff, 0x8f7e6c, 0.78);
      scene.add(hemi);

      const sun = new THREE.DirectionalLight(0xfff6e5, 1.65);
      sun.position.set(18, 28, 16);
      sun.castShadow = !isSoftwareGl;
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.camera.near = 2;
      sun.shadow.camera.far = 85;
      sun.shadow.camera.left = -22;
      sun.shadow.camera.right = 22;
      sun.shadow.camera.top = 22;
      sun.shadow.camera.bottom = -22;
      sun.shadow.bias = -0.0005;
      sun.shadow.normalBias = 0.02;
      scene.add(sun);

      const rim = new THREE.DirectionalLight(0xdbeafe, 0.5);
      rim.position.set(-16, 12, -18);
      scene.add(rim);

      // Capped <= 4 unshadowed interior point lights for warm VR room walkthroughs
      const interiorLights: THREE.PointLight[] = [];
      for (let i = 0; i < 4; i++) {
        const pl = new THREE.PointLight(0xfff1d6, 0, 10, 1.5);
        pl.castShadow = false;
        scene.add(pl);
        interiorLights.push(pl);
      }

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.07;
      controls.maxPolarAngle = Math.PI / 2 - 0.02;
      controls.minDistance = 2.5;
      controls.maxDistance = 260;
      controls.target.set(0, 2.5, 0);

      const transformControls = new TransformControls(camera, renderer.domElement);
      transformControls.setSize(0.75);
      transformControls.showY = false;
      scene.add(transformControls.getHelper());

      const textures = createProceduralTextures(renderer.capabilities.getMaxAnisotropy());
      const siteGroup = new THREE.Group();
      const simSiteGroup = new THREE.Group();
      const buildingGroup = new THREE.Group();
      const clashGroup = new THREE.Group();
      scene.add(siteGroup);
      scene.add(simSiteGroup);
      scene.add(buildingGroup);
      scene.add(clashGroup);

      const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 50);
      const meshMap = new Map<string, THREE.Object3D>();
      const workerRigs: WorkerRig[] = [];
      let simHandles: SiteAnimationHandles = { greenNetMeshes: [] };
      const simTimeHoursRef = { current: 8.25 };
      let simElapsed = 0;
      let lastHudPushMs = 0;
      let lastStaticSiteKey = '';
      let lastSimSiteKey = '';

      let frameId = 0;
      let renderBusy = false;
      let renderDirty = false;
      let disposed = false;
      let lastFrameTime = performance.now();

      function afterDraw(cb: () => void) {
        try {
          const gl = renderer.getContext() as WebGL2RenderingContext;
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) return;
            const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (state === gl.UNSIGNALED) {
              frameId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(cb, 80);
            }
          };
          frameId = window.setTimeout(poll, 5);
        } catch {
          frameId = window.setTimeout(cb, 80);
        }
      }

      const computeEyeY = (floor: number) => {
        const spec = propsRef.current.project.spec;
        if (floor === 99) {
          return 0.45 + spec.floorsCount * spec.floorHeightM + 1.66;
        }
        return 0.45 + Math.max(0, floor) * spec.floorHeightM + 1.66;
      };

      const stepWalkInternal = (fwd: number, strafe: number, turnYaw = 0) => {
        if (turnYaw !== 0) {
          walkStateRef.current.yaw += turnYaw;
          _euler.set(walkStateRef.current.pitch, walkStateRef.current.yaw, 0, 'YXZ');
          camera.quaternion.setFromEuler(_euler);
        }
        if (fwd !== 0 || strafe !== 0) {
          walkGlideRef.current.active = false;
          camera.getWorldDirection(_vec3A);
          _vec3A.y = 0;
          if (_vec3A.lengthSq() < 0.0001) _vec3A.set(0, 0, -1);
          _vec3A.normalize();
          _vec3B.crossVectors(_vec3A, camera.up).normalize();

          const prevX = camera.position.x;
          const prevZ = camera.position.z;
          const targetX = prevX + _vec3A.x * fwd + _vec3B.x * strafe;
          const targetZ = prevZ + _vec3A.z * fwd + _vec3B.z * strafe;

          const spec = propsRef.current.project.spec;
          const bounds = {
            minX: -spec.plotWidthM * 0.72,
            maxX: spec.plotWidthM * 0.72,
            minZ: -spec.plotLengthM * 0.72,
            maxZ: spec.plotLengthM * 0.72,
          };

          const resolved = resolveWalkCollision(
            targetX,
            targetZ,
            prevX,
            prevZ,
            0.27,
            collidersRef.current,
            bounds
          );

          const movedDist = Math.hypot(resolved.x - prevX, resolved.z - prevZ);
          if (movedDist > 0.005) {
            walkStateRef.current.bobPhase += movedDist * 3.2;
          }
          const bobOffset = Math.sin(walkStateRef.current.bobPhase) * 0.022;
          camera.position.set(
            resolved.x,
            computeEyeY(walkStateRef.current.floor) + bobOffset,
            resolved.z
          );
          setWalkCoords({
            x: Number(resolved.x.toFixed(2)),
            z: Number(resolved.z.toFixed(2)),
          });
        }
      };

      const renderScene = () => {
        const w = container.clientWidth || 960;
        const h = container.clientHeight || 600;

        if (propsRef.current.walkMode && stereoVrRef.current) {
          // Dual-eye stereoscopic WebVR split-screen rendering (+/- 3.2cm IOD)
          const halfW = Math.max(1, Math.floor(w / 2));
          const eyeOffset = 0.032;
          camera.aspect = halfW / Math.max(1, h);
          camera.updateProjectionMatrix();

          _vec3C.set(1, 0, 0).applyQuaternion(camera.quaternion).multiplyScalar(eyeOffset);
          const origX = camera.position.x;
          const origY = camera.position.y;
          const origZ = camera.position.z;

          renderer.setScissorTest(true);

          // Left Eye
          camera.position.set(origX - _vec3C.x, origY - _vec3C.y, origZ - _vec3C.z);
          renderer.setViewport(0, 0, halfW, h);
          renderer.setScissor(0, 0, halfW, h);
          renderer.render(scene, camera);

          // Right Eye
          camera.position.set(origX + _vec3C.x, origY + _vec3C.y, origZ + _vec3C.z);
          renderer.setViewport(halfW, 0, w - halfW, h);
          renderer.setScissor(halfW, 0, w - halfW, h);
          renderer.render(scene, camera);

          camera.position.set(origX, origY, origZ);
          renderer.setScissorTest(false);
          renderer.setViewport(0, 0, w, h);
        } else {
          const targetAspect = w / Math.max(1, h);
          if (Math.abs(camera.aspect - targetAspect) > 0.001) {
            camera.aspect = targetAspect;
            camera.updateProjectionMatrix();
          }
          renderer.setScissorTest(false);
          renderer.setViewport(0, 0, w, h);
          renderer.render(scene, camera);
        }
      };

      const requestRender = () => {
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame((now) => {
          if (disposed) return;
          const dt = Math.min(0.08, Math.max(0.008, (now - lastFrameTime) / 1000));
          lastFrameTime = now;
          renderDirty = false;

          if (!propsRef.current.walkMode) {
            if (camGoalRef.current.active) {
              const alpha = isSoftwareGl ? 0.55 : 1 - Math.exp(-8 * dt);
              camera.position.lerp(camGoalRef.current.pos, alpha);
              controls.target.lerp(camGoalRef.current.target, alpha);
              if (
                camera.position.distanceTo(camGoalRef.current.pos) < 0.08 &&
                controls.target.distanceTo(camGoalRef.current.target) < 0.08
              ) {
                camera.position.copy(camGoalRef.current.pos);
                controls.target.copy(camGoalRef.current.target);
                camGoalRef.current.active = false;
              } else {
                renderDirty = true;
              }
            }
            controls.update();
          } else {
            // Smooth VR room glide
            if (walkGlideRef.current.active) {
              const alpha = isSoftwareGl ? 0.45 : 1 - Math.exp(-6.5 * dt);
              camera.position.lerp(walkGlideRef.current.pos, alpha);
              // Shortest angular interpolation on yaw
              const diffYaw =
                Math.atan2(
                  Math.sin(walkGlideRef.current.yaw - walkStateRef.current.yaw),
                  Math.cos(walkGlideRef.current.yaw - walkStateRef.current.yaw)
                );
              walkStateRef.current.yaw += diffYaw * alpha;
              walkStateRef.current.pitch +=
                (walkGlideRef.current.pitch - walkStateRef.current.pitch) * alpha;
              _euler.set(walkStateRef.current.pitch, walkStateRef.current.yaw, 0, 'YXZ');
              camera.quaternion.setFromEuler(_euler);

              if (
                camera.position.distanceTo(walkGlideRef.current.pos) < 0.06 &&
                Math.abs(diffYaw) < 0.03
              ) {
                camera.position.copy(walkGlideRef.current.pos);
                walkStateRef.current.yaw = walkGlideRef.current.yaw;
                walkStateRef.current.pitch = walkGlideRef.current.pitch;
                _euler.set(walkStateRef.current.pitch, walkStateRef.current.yaw, 0, 'YXZ');
                camera.quaternion.setFromEuler(_euler);
                walkGlideRef.current.active = false;
                setWalkCoords({
                  x: Number(camera.position.x.toFixed(2)),
                  z: Number(camera.position.z.toFixed(2)),
                });
              } else {
                renderDirty = true;
              }
            }

            // Continuous held-key walking
            const keys = heldKeysRef.current;
            if (keys.size > 0) {
              const speed = 3.2 * dt;
              const turnSpeed = 1.9 * dt;
              let fwd = 0;
              let strafe = 0;
              let turn = 0;
              if (keys.has('w') || keys.has('arrowup')) fwd += speed;
              if (keys.has('s') || keys.has('arrowdown')) fwd -= speed;
              if (keys.has('a')) strafe -= speed;
              if (keys.has('d')) strafe += speed;
              if (keys.has('arrowleft')) turn += turnSpeed;
              if (keys.has('arrowright')) turn -= turnSpeed;
              if (fwd !== 0 || strafe !== 0 || turn !== 0) {
                stepWalkInternal(fwd, strafe, turn);
                renderDirty = true;
              }
            }
          }

          const simActive = propsRef.current.simProgress < 100 || propsRef.current.simPlaying;
          if (simActive) {
            const speedMult = propsRef.current.simSpeed || 1;
            simElapsed += dt;
            if (propsRef.current.simPlaying) {
              simTimeHoursRef.current += dt * speedMult * 0.95;
              if (simTimeHoursRef.current >= 18.25) {
                simTimeHoursRef.current = 7.5;
              }
            }

            const totalDays = Math.max(1, propsRef.current.constructionPlan.totalDurationDays);
            const currentDay = Math.max(
              1,
              Math.ceil((Math.max(1, propsRef.current.simProgress) / 100) * totalDays)
            );
            const activeStage = getActiveSimulationStage(propsRef.current.simProgress);
            const shift = getShiftPhase(simTimeHoursRef.current);
            const weather = getWeatherForDay(
              currentDay,
              simTimeHoursRef.current,
              propsRef.current.lightingMode === 'night'
            );

            // Real-world solar arc & weather lighting transitions
            scene.background = new THREE.Color(weather.skyHex);
            scene.fog = new THREE.Fog(weather.fogHex, 65, 235);
            hemi.color.setHex(weather.hemiSkyHex);
            hemi.groundColor.setHex(weather.hemiGroundHex);
            hemi.intensity = weather.hemiIntensity;
            sun.color.setHex(weather.sunHex);
            sun.intensity = weather.sunIntensity;
            const sunDist = 26;
            sun.position.set(
              Math.cos(shift.solarAngleRad) * sunDist,
              Math.max(8, Math.sin(shift.solarAngleRad) * sunDist),
              16
            );

            const stations = getSiteStations(propsRef.current.project);
            for (let i = 0; i < workerRigs.length; i++) {
              animateWorkerRig(
                workerRigs[i],
                stations,
                shift,
                simElapsed,
                dt,
                speedMult,
                selectedWorkerIdRef.current,
                i
              );
            }
            const subPhaseMeta = getSlabSubPhaseStatus(propsRef.current.simProgress);
            const targetFrac = subPhaseMeta.stageFrac;
            if (
              smoothedStageFracRef.current.stage !== activeStage ||
              !propsRef.current.simPlaying
            ) {
              smoothedStageFracRef.current.stage = activeStage;
              smoothedStageFracRef.current.frac = targetFrac;
            } else {
              smoothedStageFracRef.current.frac = THREE.MathUtils.damp(
                smoothedStageFracRef.current.frac,
                targetFrac,
                8.5,
                dt
              );
            }
            animateConstructionProps(
              simHandles,
              weather,
              shift,
              simElapsed,
              dt,
              speedMult,
              smoothedStageFracRef.current.frac
            );

            if (now - lastHudPushMs > 240) {
              lastHudPushMs = now;
              const stMetaLoop = SIMULATION_STAGES.find((s) => s.stage === activeStage);
              const engrs = workerRigs.filter((r) => r.worker.isEngineer).length;
              const loopStates = getSimultaneousBuildingStates(
                propsRef.current.project,
                propsRef.current.simProgress
              );
              const loopActiveBuildings = Math.max(
                1,
                loopStates.filter((b) => b.localProgress > 0 && b.localProgress < 100).length
              );
              setSimHud({
                day: currentDay,
                totalDays,
                timeText: shift.formattedTime,
                phase: shift.phase,
                isWaterBreak: shift.isWaterBreak,
                isLunchBreak: shift.isLunchBreak,
                weather: weather.condition,
                activeStage,
                stageName: stMetaLoop?.name ?? 'Construction',
                subPhase: subPhaseMeta.subPhase,
                subPhaseLabel: subPhaseMeta.subPhaseLabel,
                crewCount: workerRigs.length - engrs,
                engineerCount: engrs,
                greenNetFixed: activeStage >= 3 && activeStage < 8,
                shutteringPourActive: activeStage === 3 || activeStage === 4,
                activeBuildingsCount: loopActiveBuildings,
              });
            }
            renderDirty = true;
          }

          // Live interactive building electronics & fan/appliance animation loop
          const ds = deviceStateRef.current;
          const dh = deviceAnimHandlesRef.current;
          const hasLiveDevices =
            (ds.fansOn && dh.fanRotors.length > 0) ||
            (ds.washingActive && dh.washerDrums.length > 0) ||
            (ds.acOn && dh.acVanes.length > 0) ||
            (ds.kitchenActive && dh.stoveFlames.length > 0) ||
            (ds.tvOn && dh.tvScreens.length > 0);
          if (hasLiveDevices) {
            deviceAnimElapsedRef.current += dt;
            const t = deviceAnimElapsedRef.current;
            if (ds.fansOn) {
              for (let i = 0; i < dh.fanRotors.length; i++) {
                dh.fanRotors[i].rotation.y += dt * 11.5;
              }
            }
            if (ds.washingActive) {
              for (let i = 0; i < dh.washerDrums.length; i++) {
                dh.washerDrums[i].rotation.z -= dt * 7.2;
              }
            }
            if (ds.acOn) {
              for (let i = 0; i < dh.acVanes.length; i++) {
                dh.acVanes[i].rotation.x = 0.25 + Math.sin(t * 2.1 + i) * 0.35;
              }
            }
            if (ds.kitchenActive) {
              for (let i = 0; i < dh.stoveFlames.length; i++) {
                const f = dh.stoveFlames[i];
                const flicker = 0.88 + Math.sin(t * 16 + i * 2.1) * 0.16;
                f.scale.set(flicker, 0.85 + Math.cos(t * 19 + i) * 0.22, flicker);
              }
            }
            if (ds.tvOn) {
              for (let i = 0; i < dh.tvScreens.length; i++) {
                const mat = dh.tvScreens[i].material as THREE.MeshStandardMaterial;
                if (mat && mat.emissive) {
                  mat.emissive.setHSL((0.55 + Math.sin(t * 0.7 + i) * 0.12 + 1) % 1, 0.7, 0.36);
                }
              }
            }
            renderDirty = true;
          }

          renderScene();

          const done = () => {
            renderBusy = false;
            if (renderDirty) requestRender();
          };
          if (isSoftwareGl) afterDraw(done);
          else done();
        });
      };

      const updateInteriorLights = (floor: number, enabled: boolean) => {
        const isNight = propsRef.current.lightingMode === 'night';
        const lightsOn = deviceStateRef.current.lightsOn;
        if (!lightsOn || (!enabled && !isNight)) {
          interiorLights.forEach((l) => {
            l.intensity = 0;
          });
          return;
        }
        const activeFloor = enabled ? floor : 0;
        const pts = getFloorLightingPoints(
          propsRef.current.project.elements,
          activeFloor,
          propsRef.current.project.spec.floorHeightM
        );
        interiorLights.forEach((l, idx) => {
          const p = pts[idx];
          if (p) {
            l.position.set(p[0], p[1], p[2]);
            l.intensity = enabled ? (isNight ? 2.1 : 1.55) : 1.35;
          } else {
            l.intensity = 0;
          }
        });
      };

      const applyWalkPose = (
        floor: number,
        x?: number,
        z?: number,
        resetLook = false,
        lookAt?: [number, number, number],
        glide = false
      ) => {
        camGoalRef.current.active = false;
        const eyeY = computeEyeY(floor);
        const nx = x !== undefined ? x : camera.position.x;
        const nz = z !== undefined ? z : camera.position.z;

        let targetYaw = walkStateRef.current.yaw;
        let targetPitch = walkStateRef.current.pitch;
        if (lookAt) {
          const lp = yawPitchFromLook([nx, eyeY, nz], lookAt);
          targetYaw = lp.yaw;
          targetPitch = lp.pitch;
        } else if (resetLook) {
          targetYaw = 0;
          targetPitch = -0.04;
        }

        const sameFloor = walkStateRef.current.floor === floor;
        walkStateRef.current.floor = floor;

        if (glide && sameFloor && !isSoftwareGl) {
          walkGlideRef.current.pos.set(nx, eyeY, nz);
          walkGlideRef.current.yaw = targetYaw;
          walkGlideRef.current.pitch = targetPitch;
          walkGlideRef.current.active = true;
        } else {
          walkGlideRef.current.active = false;
          walkStateRef.current.yaw = targetYaw;
          walkStateRef.current.pitch = targetPitch;
          camera.position.set(nx, eyeY, nz);
          _euler.set(targetPitch, targetYaw, 0, 'YXZ');
          camera.quaternion.setFromEuler(_euler);
          setWalkCoords({ x: Number(nx.toFixed(2)), z: Number(nz.toFixed(2)) });
        }
        requestRender();
      };

      const stepWalk = (fwd: number, strafe: number, turnYaw = 0) => {
        stepWalkInternal(fwd, strafe, turnYaw);
        requestRender();
      };

      const requestVrPointerLock = () => {
        try {
          renderer.domElement.requestPointerLock?.();
        } catch {
          // Fallback to drag look if iframe disallows pointer lock
        }
      };

      const applyDefaultSkyAndSun = (isNight: boolean) => {
        const skyHex = isNight ? 0x0b1324 : 0xdce7f3;
        scene.background = new THREE.Color(skyHex);
        scene.fog = new THREE.Fog(skyHex, isNight ? 110 : 140, isNight ? 380 : 440);
        hemi.color.setHex(isNight ? 0x1e3a5f : 0xcbe4ff);
        hemi.groundColor.setHex(isNight ? 0x0f172a : 0x8f7e6c);
        hemi.intensity = isNight ? 0.45 : 0.78;
        sun.color.setHex(isNight ? 0x93c5fd : 0xfff6e5);
        sun.intensity = isNight ? 0.52 : 1.65;
        sun.position.set(18, 28, 16);
        rim.color.setHex(isNight ? 0x38bdf8 : 0xdbeafe);
        rim.intensity = isNight ? 0.3 : 0.5;
        renderer.toneMappingExposure = isNight ? 1.18 : 1.08;
      };

      const rebuildSite = () => {
        const spec = propsRef.current.project.spec;
        const isNight = propsRef.current.lightingMode === 'night';
        const simActive = propsRef.current.simProgress < 100 || propsRef.current.simPlaying;
        if (!simActive) {
          applyDefaultSkyAndSun(isNight);
        }

        const isIndCampus = spec.buildingType === 'Industrial Facility';
        const campusCount = isIndCampus
          ? Math.max(0, Math.min(20, Math.round(spec.industrialClusterCount ?? 12)))
          : 0;
        const campusList =
          isIndCampus && campusCount > 0
            ? (spec.industrialCampusBuildings && spec.industrialCampusBuildings.length >= campusCount
                ? spec.industrialCampusBuildings.slice(0, campusCount)
                : createDefaultIndustrialCampus(campusCount, spec.plotWidthM, spec.plotLengthM, spec.floorHeightM))
            : [];

        const staticKey = `${propsRef.current.project.id}:${propsRef.current.project.version}:${propsRef.current.lightingMode}:${campusList.length}:${campusList.length > 0 && simActive ? 'sim' : 'done'}`;
        if (staticKey === lastStaticSiteKey) {
          return;
        }
        lastStaticSiteKey = staticKey;

        while (siteGroup.children.length > 0) {
          const c = siteGroup.children[0];
          siteGroup.remove(c);
        }
        const pW = spec.plotWidthM;
        const pL = spec.plotLengthM;

        // Sync Day / Night sky, fog & sunlight rig
        applyDefaultSkyAndSun(isNight);

        const lawnSize = campusList.length > 0 ? 440 : 240;
        const lawn = new THREE.Mesh(
          new THREE.PlaneGeometry(lawnSize, lawnSize),
          new THREE.MeshStandardMaterial({
            map: textures.grass,
            color: isNight ? 0x64748b : 0xffffff,
            roughness: 0.95,
            metalness: 0.0,
          })
        );
        lawn.rotation.x = -Math.PI / 2;
        lawn.position.y = -0.02;
        lawn.receiveShadow = !isSoftwareGl;
        siteGroup.add(lawn);

        const plotPad = new THREE.Mesh(
          new THREE.BoxGeometry(pW, 0.04, pL),
          new THREE.MeshStandardMaterial({
            map: textures.paver,
            roughness: 0.85,
          })
        );
        plotPad.position.set(0, 0.0, 0);
        plotPad.receiveShadow = !isSoftwareGl;
        siteGroup.add(plotPad);

        const boundsList = campusList.map((b) => ({ cfg: b, bnd: campusBuildingBounds(b) }));
        const estateMinX = boundsList.length
          ? Math.min(-pW / 2 - 12, ...boundsList.map((x) => x.bnd.minX - 10))
          : -48;
        const estateMaxX = boundsList.length
          ? Math.max(pW / 2 + 12, ...boundsList.map((x) => x.bnd.maxX + 10))
          : 48;
        const estateMinZ = boundsList.length
          ? Math.min(-pL / 2 - 12, ...boundsList.map((x) => x.bnd.minZ - 10))
          : -48;
        const estateSpanX = Math.max(96, estateMaxX - estateMinX);
        const estateCenterX = (estateMinX + estateMaxX) / 2;

        const roadMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.88 });
        const dashMat = new THREE.MeshBasicMaterial({ color: '#FACC15' });
        const roadLen = campusList.length > 0 ? estateSpanX : 96;
        const roadZ = pL / 2 + 5.2;
        const road = new THREE.Mesh(new THREE.BoxGeometry(roadLen, 0.04, 8.8), roadMat);
        road.position.set(campusList.length > 0 ? estateCenterX : 0, -0.01, roadZ);
        road.receiveShadow = !isSoftwareGl;
        siteGroup.add(road);

        const dashGeo = new THREE.BoxGeometry(2.2, 0.01, 0.16);
        const dStart = campusList.length > 0 ? Math.floor(estateMinX + 4) : -40;
        const dEnd = campusList.length > 0 ? Math.ceil(estateMaxX - 4) : 40;
        for (let rx = dStart; rx <= dEnd; rx += 6) {
          const dash = new THREE.Mesh(dashGeo, dashMat);
          dash.position.set(rx, 0.015, roadZ);
          siteGroup.add(dash);
        }

        // 10-20 Industrial Campus Estate Buildings (PEB Sheds, Warehouses, Canteen & College-Style Hostels)
        if (boundsList.length > 0) {
          // Spine North-South & Cross East-West Estate Roads
          const spineRoadZLen = Math.max(80, roadZ - estateMinZ);
          for (const roadX of [-pW / 2 - 6.0, pW / 2 + 6.0]) {
            const nsRoad = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.04, spineRoadZLen), roadMat);
            nsRoad.position.set(roadX, -0.01, (roadZ + estateMinZ) / 2);
            nsRoad.receiveShadow = !isSoftwareGl;
            siteGroup.add(nsRoad);
          }

          // Cross East-West estate avenue roads aligned to unique campus row bands
          const rowAvenues = new Set<number>([Math.round(-pL / 2 - 5.5)]);
          for (const item of boundsList) {
            rowAvenues.add(Math.round(item.bnd.maxZ + 4.5));
          }
          for (const avZ of rowAvenues) {
            const ewRoad = new THREE.Mesh(new THREE.BoxGeometry(estateSpanX, 0.04, 6.4), roadMat);
            ewRoad.position.set(estateCenterX, -0.01, avZ);
            ewRoad.receiveShadow = !isSoftwareGl;
            siteGroup.add(ewRoad);
          }

          // Pooled geometries & materials for smooth mobile / WebGL performance across 10-20 buildings
          const unitBox = new THREE.BoxGeometry(1, 1, 1);
          const padMat = new THREE.MeshStandardMaterial({ map: textures.paver, roughness: 0.86 });
          const cmpMat = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.8 });
          const shutMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.4, metalness: 0.65 });
          const steelMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.32, metalness: 0.8 });
          const slabBandMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.72 });
          const railMat = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.25, metalness: 0.85 });
          const tankMat = new THREE.MeshStandardMaterial({ color: '#1D4ED8', roughness: 0.35 });
          const ventMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.22, metalness: 0.88 });
          const winMat = new THREE.MeshStandardMaterial({
            color: isNight ? '#FDE68A' : '#38BDF8',
            emissive: new THREE.Color(isNight ? '#F59E0B' : '#000000'),
            emissiveIntensity: isNight ? 0.85 : 0,
            roughness: 0.15,
          });
          const warmCanteenGlass = new THREE.MeshStandardMaterial({
            color: '#FDE68A',
            emissive: new THREE.Color('#F59E0B'),
            emissiveIntensity: isNight ? 1.1 : 0.35,
            roughness: 0.15,
          });
          const lampPoleMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.7 });
          const lampGlowMat = new THREE.MeshStandardMaterial({
            color: '#FFFBEB',
            emissive: new THREE.Color('#FDE68A'),
            emissiveIntensity: isNight ? 2.1 : 0.35,
          });
          const trunkMat = new THREE.MeshStandardMaterial({ color: '#5C4033', roughness: 0.92 });
          const leafMat = new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.85 });
          const poleGeo = new THREE.CylinderGeometry(0.06, 0.09, 4.8, 8);
          const trunkGeo = new THREE.CylinderGeometry(0.14, 0.22, 2.0, 8);
          const canopyGeo = new THREE.DodecahedronGeometry(1.1, 1);
          const tankCylGeo = new THREE.CylinderGeometry(0.65, 0.65, 1.35, 14);
          const ventGeo = new THREE.SphereGeometry(0.38, 12, 8);

          const matCache = new Map<string, THREE.MeshStandardMaterial>();
          const getCachedMat = (color: string, metalness = 0.08, roughness = 0.7) => {
            const k = `${color}:${metalness}:${roughness}`;
            let m = matCache.get(k);
            if (!m) {
              m = new THREE.MeshStandardMaterial({ color, metalness, roughness });
              matCache.set(k, m);
            }
            return m;
          };

          const addScaled = (
            parent: THREE.Group,
            mat: THREE.Material,
            sx: number,
            sy: number,
            sz: number,
            px: number,
            py: number,
            pz: number,
            cast = false
          ) => {
            const mesh = new THREE.Mesh(unitBox, mat);
            mesh.scale.set(sx, sy, sz);
            mesh.position.set(px, py, pz);
            if (cast && !isSoftwareGl) mesh.castShadow = true;
            parent.add(mesh);
            return mesh;
          };

          if (!simActive) {
            for (const { cfg: nb, bnd } of boundsList) {
              const g = new THREE.Group();
              g.position.set(bnd.cx, 0, bnd.cz);

              const w = bnd.width;
              const l = bnd.depth;
              const h = bnd.totalHeight;
              const bodyMat = getCachedMat(nb.wallColor, 0.05, 0.72);
              const roofMat = getCachedMat(nb.roofColor, 0.55, 0.42);
              const accMat = getCachedMat(nb.roofColor, 0.2, 0.55);

              // Campus Plinth & Apron
              addScaled(g, padMat, w + 3.2, 0.04, l + 3.2, 0, 0.01, 0);
              addScaled(g, slabBandMat, w + 0.3, 0.32, l + 0.3, 0, 0.16, 0);

              // Main Building Volume (exact floorsCount * floorHeightM)
              addScaled(g, bodyMat, w, h, l, 0, h / 2 + 0.32, 0, true);

              const isHostel = nb.kind === 'hostel_boys' || nb.kind === 'hostel_girls';
              const isCanteen = nb.kind === 'canteen';

              if (isHostel) {
                const flWinCols = Math.max(4, Math.min(8, Math.floor(w / 2.6)));
                for (let fl = 0; fl < bnd.floors; fl++) {
                  const flBaseY = 0.32 + fl * bnd.flH;
                  addScaled(g, slabBandMat, w + 0.24, 0.14, l + 0.24, 0, flBaseY + bnd.flH, 0);

                  for (let wc = 0; wc < flWinCols; wc++) {
                    const wx = -w * 0.4 + ((w * 0.8) * wc) / Math.max(1, flWinCols - 1);
                    addScaled(g, winMat, 1.35, 1.25, 0.14, wx, flBaseY + 1.45, l / 2 + 0.04);
                    addScaled(g, winMat, 1.35, 1.25, 0.14, wx, flBaseY + 1.45, -l / 2 - 0.04);
                  }

                  if (fl >= 1) {
                    addScaled(g, slabBandMat, w * 0.84, 0.16, 1.15, 0, flBaseY + 0.04, l / 2 + 0.55);
                    addScaled(g, railMat, w * 0.84, 0.95, 0.06, 0, flBaseY + 0.58, l / 2 + 1.08);
                  }
                }

                addScaled(g, accMat, Math.min(4.8, w * 0.3), 0.24, 2.2, 0, Math.min(3.1, bnd.flH * 0.9), l / 2 + 1.05);
                addScaled(g, steelMat, 2.2, 2.35, 2.6, -w * 0.34, h + 1.48, -l * 0.25);
                addScaled(g, accMat, w + 0.35, 0.9, 0.18, 0, h + 0.77, l / 2 + 0.12);
                for (const tx of [w * 0.25, w * 0.36]) {
                  const tank = new THREE.Mesh(tankCylGeo, tankMat);
                  tank.position.set(tx, h + 1.05, -l * 0.28);
                  g.add(tank);
                }
              } else if (isCanteen) {
                addScaled(g, warmCanteenGlass, w * 0.72, Math.min(2.6, h * 0.65), 0.18, 0, h * 0.45 + 0.32, l / 2 + 0.05);
                addScaled(g, accMat, w * 0.82, 0.22, 2.5, 0, Math.min(3.3, h * 0.78), l / 2 + 1.25);
                for (const px of [-w * 0.36, 0, w * 0.36]) {
                  addScaled(g, steelMat, 0.22, Math.min(3.2, h * 0.76), 0.22, px, Math.min(1.6, h * 0.38), l / 2 + 2.35);
                }
              } else {
                addScaled(g, accMat, w + 0.14, 0.46, l + 0.14, 0, h + 0.12, 0);
                const shutter = new THREE.Mesh(new THREE.BoxGeometry(Math.min(4.2, w * 0.24), Math.min(3.6, h * 0.72), 0.24), shutMat);
                shutter.position.set(0, Math.min(1.8, h * 0.36) + 0.32, l / 2 + 0.04);
                g.add(shutter);
                for (const wx of [-w * 0.3, w * 0.3]) {
                  addScaled(g, winMat, Math.min(2.6, w * 0.18), 1.35, 0.18, wx, Math.min(h * 0.72, 3.8), l / 2 + 0.04);
                }
              }

              if (nb.pebEnabled) {
                const bayCount = Math.max(3, Math.min(6, Math.round(l / 5.5)));
                for (let bi = 0; bi < bayCount; bi++) {
                  const bz = -l / 2 + (l * bi) / Math.max(1, bayCount - 1);
                  addScaled(g, steelMat, 0.22, h, 0.26, -w / 2 - 0.06, h / 2 + 0.32, bz);
                  addScaled(g, steelMat, 0.22, h, 0.26, w / 2 + 0.06, h / 2 + 0.32, bz);
                }
                const pebRise = Math.min(2.6, Math.max(1.3, w * 0.12));
                const gableShape = new THREE.Shape();
                gableShape.moveTo(-w / 2 - 0.25, 0);
                gableShape.lineTo(0, pebRise);
                gableShape.lineTo(w / 2 + 0.25, 0);
                gableShape.lineTo(w / 2 + 0.25, 0.16);
                gableShape.lineTo(0, pebRise + 0.16);
                gableShape.lineTo(-w / 2 - 0.25, 0.16);
                gableShape.closePath();
                const rGeo = new THREE.ExtrudeGeometry(gableShape, { depth: l + 0.35, bevelEnabled: false });
                rGeo.translate(0, h + 0.32, -(l + 0.35) / 2);
                const rMesh = new THREE.Mesh(rGeo, roofMat);
                if (!isSoftwareGl) rMesh.castShadow = true;
                g.add(rMesh);

                for (const vz of [-l * 0.26, 0, l * 0.26]) {
                  const vent = new THREE.Mesh(ventGeo, ventMat);
                  vent.scale.set(1, 0.72, 1);
                  vent.position.set(0, h + 0.32 + pebRise + 0.32, vz);
                  g.add(vent);
                }
              }

              // Illuminated Campus Building Nameplate on Front Facade / Parapet
              const signW = Math.min(4.6, Math.max(2.6, w * 0.38));
              const signH = 0.64;
              const signY = isHostel ? h + 1.05 : isCanteen ? Math.min(3.75, h * 0.88) : Math.min(h + 0.25, h * 0.88 + 0.55);
              const signZ = l / 2 + (isCanteen ? 1.32 : 0.22);
              const signSub = isHostel
                ? nb.kind === 'hostel_girls'
                  ? 'LADIES HOSTEL BLOCK'
                  : 'MENS HOSTEL BLOCK'
                : isCanteen
                  ? 'INDUSTRIAL CANTEEN & MESS'
                  : 'INDUSTRIAL ESTATE UNIT';
              const signTheme: 'hospital' | 'industrial' | 'apartment' = isHostel
                ? 'apartment'
                : isCanteen
                  ? 'hospital'
                  : 'industrial';
              const signTex = createSignboardTexture(nb.name, signSub, signTheme, textures.maxAnisotropy);
              const signFaceMat = new THREE.MeshStandardMaterial({
                map: signTex,
                emissiveMap: signTex,
                emissive: new THREE.Color('#FFFFFF'),
                emissiveIntensity: isNight ? 1.1 : 0.38,
                roughness: 0.22,
              });
              addScaled(g, steelMat, signW + 0.1, signH + 0.1, 0.14, 0, signY, signZ);
              const signFace = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), signFaceMat);
              signFace.position.set(0, signY, signZ + 0.08);
              g.add(signFace);

              const cwW = w + 3.0;
              const cwL = l + 3.0;
              addScaled(g, cmpMat, cwW, 1.35, 0.18, 0, 0.67, -cwL / 2);
              addScaled(g, cmpMat, 0.18, 1.35, cwL, -cwW / 2, 0.67, 0);
              addScaled(g, cmpMat, 0.18, 1.35, cwL, cwW / 2, 0.67, 0);

              const pole = new THREE.Mesh(poleGeo, lampPoleMat);
              pole.position.set(cwW * 0.34, 2.4, cwL / 2 + 0.8);
              const bulb = new THREE.Mesh(unitBox, lampGlowMat);
              bulb.scale.set(0.28, 0.08, 0.48);
              bulb.position.set(cwW * 0.34, 4.75, cwL / 2 + 1.0);
              const trTrunk = new THREE.Mesh(trunkGeo, trunkMat);
              trTrunk.position.set(-cwW * 0.34, 1.0, cwL / 2 + 0.8);
              const trCanopy = new THREE.Mesh(canopyGeo, leafMat);
              trCanopy.position.set(-cwW * 0.34, 2.8, cwL / 2 + 0.8);
              g.add(pole, bulb, trTrunk, trCanopy);

              siteGroup.add(g);
            }
          }
        }

        const grid = new THREE.GridHelper(Math.max(pW, pL) + 10, 24, 0x94a3b8, 0xcbd5e1);
        grid.position.y = 0.025;
        (grid.material as THREE.Material).transparent = true;
        (grid.material as THREE.Material).opacity = isNight ? 0.14 : 0.28;
        siteGroup.add(grid);
      };

      const pushSimHud = (activeStage: number) => {
        const totalDays = Math.max(1, propsRef.current.constructionPlan.totalDurationDays);
        const currentDay = Math.max(
          1,
          Math.ceil((Math.max(1, propsRef.current.simProgress) / 100) * totalDays)
        );
        const shift = getShiftPhase(simTimeHoursRef.current);
        const weather = getWeatherForDay(
          currentDay,
          simTimeHoursRef.current,
          propsRef.current.lightingMode === 'night'
        );
        const stMeta = SIMULATION_STAGES.find((s) => s.stage === activeStage);
        const subMeta = getSlabSubPhaseStatus(propsRef.current.simProgress);
        const engrs = workerRigs.filter((r) => r.worker.isEngineer).length;
        const simPct = propsRef.current.simProgress;
        const simIsActive = simPct < 100 || propsRef.current.simPlaying;
        const buildingStates = getSimultaneousBuildingStates(propsRef.current.project, simPct);
        const activeBuildingsCount = simIsActive
          ? Math.max(1, buildingStates.filter((b) => b.localProgress > 0 && b.localProgress < 100).length)
          : buildingStates.length;

        setSimHud({
          day: currentDay,
          totalDays,
          timeText: shift.formattedTime,
          phase: shift.phase,
          isWaterBreak: shift.isWaterBreak,
          isLunchBreak: shift.isLunchBreak,
          weather: weather.condition,
          activeStage,
          stageName: stMeta?.name ?? 'Construction',
          subPhase: subMeta.subPhase,
          subPhaseLabel: subMeta.subPhaseLabel,
          crewCount: workerRigs.length - engrs,
          engineerCount: engrs,
          greenNetFixed: activeStage >= 3 && activeStage < 8,
          shutteringPourActive: activeStage === 3 || activeStage === 4,
          activeBuildingsCount,
        });
      };

      const rebuildConstructionSite = (activeStage: number, simActive: boolean, stageFrac = 0.5) => {
        const { project, constructionPlan, lightingMode, simProgress, simSpeed } = propsRef.current;
        const totalDays = Math.max(1, constructionPlan.totalDurationDays);
        const currentDay = Math.max(1, Math.ceil((Math.max(1, simProgress) / 100) * totalDays));
        const shiftNow = getShiftPhase(simTimeHoursRef.current);
        const weatherNow = getWeatherForDay(currentDay, simTimeHoursRef.current, lightingMode === 'night');
        const simBucket = Math.floor(simProgress / 2) * 2;
        const isNight = lightingMode === 'night';

        const simSiteKey = simActive
          ? `${project.id}:${project.version}:${activeStage}:${simBucket}:${lightingMode}:${constructionPlan.totalDurationDays}`
          : 'inactive';
        if (simSiteKey === lastSimSiteKey) {
          if (simActive) {
            animateConstructionProps(simHandles, weatherNow, shiftNow, simElapsed, 0, simSpeed || 1, stageFrac);
            pushSimHud(activeStage);
          }
          return;
        }
        lastSimSiteKey = simSiteKey;

        while (simSiteGroup.children.length > 0) {
          simSiteGroup.remove(simSiteGroup.children[0]);
        }
        workerRigs.length = 0;
        simHandles = { greenNetMeshes: [] };

        if (!simActive) {
          setSelectedWorker(null);
          return;
        }

        const stations = getSiteStations(project);

        // 1. Site Welfare (Hydration Water Drums & Canteen Rest Tent) + Material Stockpiles
        simSiteGroup.add(buildSiteWelfareAndStockpiles(project));

        // 2. Double-Row MS Cuplock Scaffolding, Catwalk Planks, X-Bracing & Fixed Green Safety Net (Stages 3..7)
        simSiteGroup.add(buildScaffoldingAndGreenNet(project, activeStage, isSoftwareGl, simHandles));

        // 2b. Slab Shuttering Plywood, MS Acro-Props, Fe500 Rebar Mesh & Concrete Pump Pouring System (Stages 3..4)
        simSiteGroup.add(buildSlabShutteringAndPourSystem(project, activeStage, isSoftwareGl, simHandles));

        // 2c. Column Rebar Cages, Inspection Shuttering Boxes, Tremie Pour Hopper & Hessian Curing Wraps (Stages 3..4)
        simSiteGroup.add(buildColumnShutteringAndPourSystem(project, activeStage, isSoftwareGl, simHandles));

        // 3. Stage-Specific Construction Vehicles & Visiting Engineer Site SUV
        if (activeStage <= 2) {
          const jcb = buildExcavatorRig(isSoftwareGl, simHandles);
          jcb.position.set(stations.stockpileZone[0] - 1.5, 0, project.spec.plotLengthM * 0.22);
          jcb.rotation.y = -0.65;
          simSiteGroup.add(jcb);
        }
        if (activeStage >= 2 && activeStage <= 4) {
          const mixer = buildConcreteMixerRig(isSoftwareGl, simHandles);
          mixer.position.set(stations.mixerPad[0], 0, stations.mixerPad[2]);
          mixer.rotation.y = -Math.PI * 0.65;
          simSiteGroup.add(mixer);
        }
        if (activeStage >= 2 && activeStage <= 6) {
          const crane = buildTowerCraneRig(
            project.spec.floorsCount * project.spec.floorHeightM,
            isSoftwareGl,
            simHandles
          );
          crane.position.set(stations.craneBase[0], 0, stations.craneBase[2]);
          simSiteGroup.add(crane);
        }
        if (activeStage >= 4) {
          const truck = buildMaterialTruckRig(isSoftwareGl, simHandles);
          const roadZ = project.spec.plotLengthM / 2 + 3.4;
          simHandles.truckBasePos = [2.2, 0, roadZ];
          truck.position.set(2.2, 0, roadZ);
          truck.rotation.y = Math.PI / 2;
          simSiteGroup.add(truck);
        }

        const suv = buildEngineerSuvRig();
        suv.position.set(stations.suvParking[0], 0, stations.suvParking[2]);
        suv.rotation.y = 0.28;
        simSiteGroup.add(suv);

        // 4. Monsoon Rain Particle System
        simSiteGroup.add(buildRainSystem(project.spec.plotWidthM, project.spec.plotLengthM, simHandles));

        // 4b. Simultaneous Non-Linear Campus Multi-Building Progressive Construction (Industrial Estate)
        const buildingWaves = getSimultaneousBuildingStates(project, simProgress);
        const campusWaves = buildingWaves.filter((b) => b.id !== 'MAIN-BLD');
        if (campusWaves.length > 0) {
          const uBox = new THREE.BoxGeometry(1, 1, 1);
          const excMat = new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.94 });
          const concMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.78 });
          const shutPlyMat = new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.75 });
          const propSteelMat = new THREE.MeshStandardMaterial({ color: '#0369A1', roughness: 0.4, metalness: 0.65 });
          const rebarMat = new THREE.MeshStandardMaterial({ color: '#B91C1C', roughness: 0.45, metalness: 0.65 });
          const colSteelMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.36, metalness: 0.72 });
          const winGlassMat = new THREE.MeshStandardMaterial({
            color: isNight ? '#FDE68A' : '#38BDF8',
            emissive: new THREE.Color(isNight ? '#F59E0B' : '#000000'),
            emissiveIntensity: isNight ? 0.85 : 0,
            roughness: 0.15,
          });
          const addB = (
            parent: THREE.Group,
            mat: THREE.Material,
            sx: number,
            sy: number,
            sz: number,
            px: number,
            py: number,
            pz: number
          ) => {
            const m = new THREE.Mesh(uBox, mat);
            m.scale.set(sx, sy, sz);
            m.position.set(px, py, pz);
            parent.add(m);
          };

          for (const wave of campusWaves) {
            const g = new THREE.Group();
            g.position.set(wave.cx, 0, wave.cz);
            const w = wave.width;
            const l = wave.depth;
            const st = wave.activeStage;
            const totalH = wave.floors * wave.floorH;
            const isHostel = wave.kind === 'hostel_boys' || wave.kind === 'hostel_girls';
            const isCanteen = wave.kind === 'canteen';

            if (st === 0) {
              // Staked plot pad awaiting wave mobilization
              addB(g, excMat, w * 0.92, 0.04, l * 0.92, 0, 0.02, 0);
              for (const sx of [-w * 0.46, w * 0.46]) {
                for (const sz of [-l * 0.46, l * 0.46]) {
                  addB(g, shutPlyMat, 0.16, 0.85, 0.16, sx, 0.42, sz);
                }
              }
            } else {
              // Stage 1+: Soil excavation pit bed -> Stage 2+: Plinth slab & column footings
              if (st === 1) {
                addB(g, excMat, w + 1.2, 0.08, l + 1.2, 0, 0.03, 0);
                addB(g, shutPlyMat, w + 1.6, 0.12, 0.12, 0, 0.55, l / 2 + 0.8);
              }
              if (st >= 2) {
                addB(g, concMat, w + 0.3, 0.32, l + 0.3, 0, 0.16, 0);
              }

              // Stages 3..4+: Rising RCC/Steel Columns + Active Pouring Shuttering Decks + Acro-Props
              if (st >= 3) {
                const maxColFl = st === 3 ? 1 : wave.floors;
                const colRows = 3;
                const colCols = 3;
                for (let fl = 0; fl < maxColFl; fl++) {
                  const flBaseY = 0.32 + fl * wave.floorH;
                  const flDone = st > 4 || (st === 4 && fl < maxColFl - 1) || wave.stageFrac >= 0.65;
                  const flH = flDone ? wave.floorH : Math.max(0.6, wave.floorH * wave.stageFrac * 1.25);

                  for (let ci = 0; ci < colCols; ci++) {
                    for (let cj = 0; cj < colRows; cj++) {
                      const cxPos = -w * 0.44 + ((w * 0.88) * ci) / (colCols - 1);
                      const czPos = -l * 0.44 + ((l * 0.88) * cj) / (colRows - 1);
                      addB(g, colSteelMat, 0.32, flH, 0.32, cxPos, flBaseY + flH / 2, czPos);
                      if (st <= 4 && !flDone) {
                        addB(g, rebarMat, 0.24, wave.floorH * 0.96, 0.24, cxPos, flBaseY + wave.floorH * 0.48, czPos);
                      }
                    }
                  }

                  // Slab shuttering / pouring / cured deck at top of each floor
                  if (st === 3 || (st === 4 && fl === maxColFl - 1 && wave.stageFrac < 0.75)) {
                    // Shuttering plywood + slender MS Acro-Prop jacks beneath active pour
                    addB(g, shutPlyMat, w + 0.18, 0.12, l + 0.18, 0, flBaseY + wave.floorH - 0.12, 0);
                    for (const px of [-w * 0.26, 0, w * 0.26]) {
                      for (const pz of [-l * 0.26, 0, l * 0.26]) {
                        addB(g, propSteelMat, 0.06, wave.floorH - 0.14, 0.06, px, flBaseY + (wave.floorH - 0.14) / 2, pz);
                      }
                    }
                  } else {
                    addB(g, concMat, w + 0.24, 0.15, l + 0.24, 0, flBaseY + wave.floorH, 0);
                  }
                }
              }

              // Stage 5+: Masonry / Cladding Envelope Walls & PEB Gable Roof
              if (st >= 5) {
                const wallFrac = st === 5 ? Math.max(0.25, wave.stageFrac) : 1;
                const fillH = totalH * wallFrac;
                const wallMat = new THREE.MeshStandardMaterial({ color: wave.wallColor, roughness: 0.72 });
                addB(g, wallMat, w, fillH, l, 0, 0.32 + fillH / 2, 0);

                if (wave.pebEnabled && (st > 5 || wave.stageFrac >= 0.45)) {
                  const pebRise = Math.min(2.6, Math.max(1.3, w * 0.12));
                  const gableShape = new THREE.Shape();
                  gableShape.moveTo(-w / 2 - 0.25, 0);
                  gableShape.lineTo(0, pebRise);
                  gableShape.lineTo(w / 2 + 0.25, 0);
                  gableShape.lineTo(w / 2 + 0.25, 0.16);
                  gableShape.lineTo(0, pebRise + 0.16);
                  gableShape.lineTo(-w / 2 - 0.25, 0.16);
                  gableShape.closePath();
                  const rGeo = new THREE.ExtrudeGeometry(gableShape, { depth: l + 0.35, bevelEnabled: false });
                  rGeo.translate(0, totalH + 0.32, -(l + 0.35) / 2);
                  const rMesh = new THREE.Mesh(
                    rGeo,
                    new THREE.MeshStandardMaterial({ color: wave.roofColor, roughness: 0.42, metalness: 0.5 })
                  );
                  g.add(rMesh);
                }
              }

              // Stage 6..8: Windows, Shutters, Hostel Balconies & Illuminated Campus Nameplate
              if (st >= 6) {
                if (isHostel) {
                  for (let fl = 1; fl < wave.floors; fl++) {
                    const fy = 0.32 + fl * wave.floorH;
                    addB(g, concMat, w * 0.84, 0.16, 1.15, 0, fy + 0.04, l / 2 + 0.55);
                  }
                } else {
                  addB(g, winGlassMat, Math.min(2.6, w * 0.22), 1.35, 0.16, -w * 0.28, Math.min(totalH * 0.7, 3.6), l / 2 + 0.06);
                  addB(g, winGlassMat, Math.min(2.6, w * 0.22), 1.35, 0.16, w * 0.28, Math.min(totalH * 0.7, 3.6), l / 2 + 0.06);
                }
              }

              if (st >= 8) {
                const signW = Math.min(4.6, Math.max(2.6, w * 0.38));
                const signH = 0.64;
                const signY = isHostel ? totalH + 1.05 : isCanteen ? Math.min(3.75, totalH * 0.88) : Math.min(totalH + 0.25, totalH * 0.88 + 0.55);
                const signZ = l / 2 + (isCanteen ? 1.32 : 0.22);
                const signSub = isHostel
                  ? wave.kind === 'hostel_girls'
                    ? 'LADIES HOSTEL BLOCK'
                    : 'MENS HOSTEL BLOCK'
                  : isCanteen
                    ? 'INDUSTRIAL CANTEEN & MESS'
                    : 'INDUSTRIAL ESTATE UNIT';
                const signTheme: 'hospital' | 'industrial' | 'apartment' = isHostel
                  ? 'apartment'
                  : isCanteen
                    ? 'hospital'
                    : 'industrial';
                const signTex = createSignboardTexture(wave.name, signSub, signTheme, textures.maxAnisotropy);
                const signMat = new THREE.MeshStandardMaterial({
                  map: signTex,
                  emissiveMap: signTex,
                  emissive: new THREE.Color('#FFFFFF'),
                  emissiveIntensity: isNight ? 1.1 : 0.38,
                  roughness: 0.22,
                });
                addB(g, colSteelMat, signW + 0.1, signH + 0.1, 0.14, 0, signY, signZ);
                const face = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), signMat);
                face.position.set(0, signY, signZ + 0.08);
                g.add(face);
              }
            }

            simSiteGroup.add(g);
          }
        }

        // 5. Ordered Stage Crew + Regular Visiting Engineers (scaled across parallel campus sites!)
        const crewList = buildActiveSiteCrew(project, constructionPlan, activeStage, simProgress);
        crewList.forEach((w, idx) => {
          const rig = buildWorkerRig(w, w.id === selectedWorkerIdRef.current, isSoftwareGl, idx);
          workerRigs.push(rig);
          simSiteGroup.add(rig.root);
        });

        // Apply initial pour-front & nozzle alignment immediately
        animateConstructionProps(simHandles, weatherNow, shiftNow, simElapsed, 0, simSpeed || 1, stageFrac);

        // Keep selectedWorker pointing to matching active crew member if still on site
        if (selectedWorkerIdRef.current) {
          const updated = crewList.find((c) => c.id === selectedWorkerIdRef.current) ?? null;
          setSelectedWorker(updated);
        }
        pushSimHud(activeStage);
      };

      const rebuildScene = () => {
        rebuildSite();
        transformControls.detach();

        while (buildingGroup.children.length > 0) {
          const obj = buildingGroup.children[0];
          buildingGroup.remove(obj);
        }
        meshMap.clear();

        while (clashGroup.children.length > 0) {
          clashGroup.remove(clashGroup.children[0]);
        }

        const {
          project,
          selectedId,
          visibleDisciplines,
          floorFilter,
          cutawayHeightM,
          simProgress,
          simPlaying,
          xrayWalls,
          mepStructureView,
          showClashes,
          clashes,
          walkMode,
          lightingMode,
        } = propsRef.current;

        const effectiveXray = Boolean(xrayWalls || mepStructureView);

        const isNight = lightingMode === 'night';
        clipPlane.constant = walkMode ? 50 : cutawayHeightM;

        const activeStage = getActiveSimulationStage(simProgress);
        const simActive = simProgress < 100 || simPlaying;

        const orderedStageEls =
          simProgress < 100
            ? getStageElementsChronological(project.elements, activeStage)
            : [];
        const stageOrderIndex = new Map<string, number>();
        orderedStageEls.forEach((item, idx) => stageOrderIndex.set(item.bimId, idx));
        const stageFrac = getStageProgressFraction(simProgress, activeStage);
        const activeSlabElements =
          simProgress < 100 && (activeStage === 3 || activeStage === 4)
            ? getActivePouringSlabElements(project, activeStage)
            : [];
        const maxActiveSlabRank = activeSlabElements.length
          ? Math.max(...activeSlabElements.map((s) => (s.floorLevel === 99 ? 99 : s.floorLevel)))
          : -1;
        const hiddenShutteringSlabIds = new Set(
          stageFrac < 0.78
            ? activeSlabElements
                .filter((s) => (s.floorLevel === 99 ? 99 : s.floorLevel) === maxActiveSlabRank)
                .map((s) => s.bimId)
            : []
        );
        const activeColumnElements =
          simProgress < 100 && (activeStage === 3 || activeStage === 4)
            ? getActivePouringColumnElements(project, activeStage)
            : [];
        const hiddenShutteringColumnIds = new Set(
          stageFrac < 0.78 ? activeColumnElements.map((c) => c.bimId) : []
        );
        const activeSlabIdSet = new Set(activeSlabElements.map((s) => s.bimId));
        const activeColumnIdSet = new Set(activeColumnElements.map((c) => c.bimId));

        const portalsByFloor = new Map<number, FloorPortal[]>();
        for (const el of project.elements) {
          if (el.category !== 'door' && el.category !== 'window' && el.category !== 'rolling_shutter') continue;
          if (!visibleDisciplines[el.discipline]) continue;
          if (simProgress < 100 && el.constructionStage > activeStage) continue;
          const [pw, ph, pd] = el.dimensions;
          const list = portalsByFloor.get(el.floorLevel) ?? [];
          list.push({
            minX: el.position[0] - pw / 2,
            maxX: el.position[0] + pw / 2,
            minY: el.position[1],
            maxY: el.position[1] + ph,
            minZ: el.position[2] - pd / 2,
            maxZ: el.position[2] + pd / 2,
          });
          portalsByFloor.set(el.floorLevel, list);
        }

        const nextAnimHandles: SceneDeviceAnimHandles = {
          fanRotors: [],
          washerDrums: [],
          acVanes: [],
          stoveFlames: [],
          tvScreens: [],
        };

        for (const el of project.elements) {
          if (!visibleDisciplines[el.discipline]) continue;
          if (floorFilter !== 'all' && el.floorLevel !== floorFilter) continue;
          const preMasonryColumnVisible =
            el.category === 'column' && simProgress < 100 && activeStage <= 4;
          if (el.concealed && !effectiveXray && !preMasonryColumnVisible) continue;
          if (simProgress < 100 && el.constructionStage > activeStage) continue;
          if (hiddenShutteringSlabIds.has(el.bimId)) continue;
          if (hiddenShutteringColumnIds.has(el.bimId)) continue;

          let activeElScaleY = 1;
          if (simProgress < 100 && el.constructionStage === activeStage) {
            if (
              stageFrac >= 0.78 &&
              (activeSlabIdSet.has(el.bimId) || activeColumnIdSet.has(el.bimId))
            ) {
              activeElScaleY = 1;
            } else {
              const totalInStage = Math.max(1, orderedStageEls.length);
              const idx = stageOrderIndex.get(el.bimId) ?? 0;
              const itemStart = (idx / totalInStage) * 0.88;
              const itemEnd = Math.min(1, itemStart + 0.16);
              if (stageFrac < itemStart) continue;
              activeElScaleY = Math.max(0.18, Math.min(1, (stageFrac - itemStart) / Math.max(0.05, itemEnd - itemStart)));
            }
          }

          const isSelected = el.bimId === selectedId;
          const meshGroup = buildBimElementMesh(
            el,
            textures,
            isSoftwareGl,
            isSelected,
            effectiveXray,
            [clipPlane],
            walkMode,
            portalsByFloor.get(el.floorLevel) ?? [],
            isNight,
            {
              interiorTier: project.spec.interiorTier,
              exteriorTier: project.spec.exteriorTier,
              deviceState: deviceStateRef.current,
              animHandles: nextAnimHandles,
            }
          );

          if (activeElScaleY < 1) {
            meshGroup.scale.y = activeElScaleY;
          }

          buildingGroup.add(meshGroup);
          meshMap.set(el.bimId, meshGroup);

          if (isSelected && !walkMode) {
            transformControls.attach(meshGroup);
          }
        }

        deviceAnimHandlesRef.current = nextAnimHandles;
        rebuildConstructionSite(activeStage, simActive, stageFrac);

        if (showClashes && clashes.length > 0) {
          const clashMat = new THREE.MeshBasicMaterial({
            color: '#EF4444',
            wireframe: true,
          });
          const fillMat = new THREE.MeshBasicMaterial({
            color: '#EF4444',
            transparent: true,
            opacity: 0.32,
          });
          for (const c of clashes) {
            const boxGeo = new THREE.BoxGeometry(0.45, 0.45, 0.45);
            const marker = new THREE.Mesh(boxGeo, fillMat);
            marker.add(new THREE.Mesh(boxGeo, clashMat));
            marker.position.set(...c.intersectionPoint);
            clashGroup.add(marker);
          }
        }

        updateInteriorLights(walkStateRef.current.floor, walkMode);
        requestRender();
      };

      const flyTo = (target: [number, number, number], camPos?: [number, number, number]) => {
        camGoalRef.current.target.set(...target);
        if (camPos) {
          camGoalRef.current.pos.set(...camPos);
        } else {
          camGoalRef.current.pos.set(target[0] + 12, target[1] + 9, target[2] + 12);
        }
        camGoalRef.current.active = true;
        requestRender();
      };

      const setSimTimePreset = (hours: number) => {
        simTimeHoursRef.current = hours;
        pushSimHud(getActiveSimulationStage(propsRef.current.simProgress));
        requestRender();
      };

      engineRef.current = {
        scene,
        camera,
        renderer,
        hemi,
        sun,
        rim,
        controls,
        transformControls,
        buildingGroup,
        siteGroup,
        simSiteGroup,
        clashGroup,
        interiorLights,
        textures,
        clipPlane,
        isSoftwareGl,
        meshMap,
        workerRigs,
        simHandles,
        simTimeHoursRef,
        requestRender,
        rebuildScene,
        setSimTimePreset,
        updateInteriorLights,
        flyTo,
        applyWalkPose,
        stepWalk,
        requestVrPointerLock,
      };

      controls.addEventListener('start', () => {
        camGoalRef.current.active = false;
      });
      controls.addEventListener('change', requestRender);

      transformControls.addEventListener('dragging-changed', (ev) => {
        if (!propsRef.current.walkMode) {
          controls.enabled = !ev.value;
        }
        if (!ev.value) {
          const obj = transformControls.object;
          if (obj && obj.userData.bimId) {
            propsRef.current.onUpdateElementPosition(obj.userData.bimId, [
              Number(obj.position.x.toFixed(3)),
              Number(obj.position.y.toFixed(3)),
              Number(obj.position.z.toFixed(3)),
            ]);
          }
        }
      });
      transformControls.addEventListener('change', requestRender);

      const raycaster = new THREE.Raycaster();
      raycaster.layers.set(1);
      const pointer = new THREE.Vector2();
      let downX = 0;
      let downY = 0;

      const onPointerDown = (e: PointerEvent) => {
        downX = e.clientX;
        downY = e.clientY;
        if (propsRef.current.walkMode) {
          walkGlideRef.current.active = false;
          setAutoTour(false);
          walkStateRef.current.looking = true;
          walkStateRef.current.lastX = e.clientX;
          walkStateRef.current.lastY = e.clientY;
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        const locked = document.pointerLockElement === renderer.domElement;
        if (!propsRef.current.walkMode || (!walkStateRef.current.looking && !locked)) return;
        const dx = locked ? e.movementX : e.clientX - walkStateRef.current.lastX;
        const dy = locked ? e.movementY : e.clientY - walkStateRef.current.lastY;
        walkStateRef.current.lastX = e.clientX;
        walkStateRef.current.lastY = e.clientY;
        walkStateRef.current.yaw -= dx * 0.0045;
        walkStateRef.current.pitch = Math.max(
          -1.05,
          Math.min(1.05, walkStateRef.current.pitch - dy * 0.0038)
        );
        _euler.set(walkStateRef.current.pitch, walkStateRef.current.yaw, 0, 'YXZ');
        camera.quaternion.setFromEuler(_euler);
        requestRender();
      };

      const onPointerUp = (e: PointerEvent) => {
        walkStateRef.current.looking = false;
        if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);

        // Check live 3D workers & visiting engineers first
        const workerHits = raycaster.intersectObjects(simSiteGroup.children, true);
        if (workerHits.length > 0) {
          let curr: THREE.Object3D | null = workerHits[0].object;
          while (curr && !curr.userData.workerId) curr = curr.parent;
          if (curr?.userData.workerId) {
            const rig = workerRigs.find((r) => r.worker.id === curr!.userData.workerId);
            if (rig) {
              setSelectedWorker(rig.worker);
              propsRef.current.onSelectElement(null);
              requestRender();
              return;
            }
          }
        }

        const hits = raycaster.intersectObjects(buildingGroup.children, true);
        if (hits.length > 0) {
          let curr: THREE.Object3D | null = hits[0].object;
          while (curr && !curr.userData.bimId) curr = curr.parent;
          if (curr?.userData.bimId) {
            const bimId = String(curr.userData.bimId);
            const clickedEl = propsRef.current.project.elements.find((item) => item.bimId === bimId);
            if (clickedEl) {
              if (clickedEl.category === 'switch_socket') {
                setSwitchboardOpen(true);
                setDeviceNotice('Main Switchboard opened');
              } else if (clickedEl.category === 'fan') {
                setDeviceState((prev) => {
                  const next = !prev.fansOn;
                  setDeviceNotice(`Ceiling Fans: ${next ? 'ON (Rotating)' : 'OFF'}`);
                  return { ...prev, fansOn: next };
                });
              } else if (clickedEl.category === 'tv_showcase') {
                setDeviceState((prev) => {
                  const next = !prev.tvOn;
                  setDeviceNotice(`TV & Showcase: ${next ? 'ON' : 'OFF'}`);
                  return { ...prev, tvOn: next };
                });
              } else if (clickedEl.category === 'fridge') {
                setDeviceState((prev) => {
                  const next = !prev.fridgeOpen;
                  setDeviceNotice(`Refrigerator Doors: ${next ? 'OPEN' : 'CLOSED'}`);
                  return { ...prev, fridgeOpen: next };
                });
              } else if (
                clickedEl.category === 'kitchen' ||
                clickedEl.category === 'microwave' ||
                clickedEl.category === 'water_purifier'
              ) {
                setDeviceState((prev) => {
                  const next = !prev.kitchenActive;
                  setDeviceNotice(`Kitchen Hob & Appliances: ${next ? 'ON' : 'OFF'}`);
                  return { ...prev, kitchenActive: next };
                });
              } else if (clickedEl.category === 'ac_unit') {
                setDeviceState((prev) => {
                  const next = !prev.acOn;
                  setDeviceNotice(`Split AC Louvers: ${next ? 'ON' : 'OFF'}`);
                  return { ...prev, acOn: next };
                });
              } else if (clickedEl.category === 'washing_machine') {
                setDeviceState((prev) => {
                  const next = !prev.washingActive;
                  setDeviceNotice(`Washing Machine: ${next ? 'SPINNING' : 'OFF'}`);
                  return { ...prev, washingActive: next };
                });
              } else if (
                clickedEl.category === 'light_fixture' ||
                clickedEl.category === 'tube_light' ||
                clickedEl.category === 'ceiling_pop'
              ) {
                setDeviceState((prev) => {
                  const next = !prev.lightsOn;
                  setDeviceNotice(`Building Lights: ${next ? 'ON' : 'OFF'}`);
                  return { ...prev, lightsOn: next };
                });
              }
            }
            setSelectedWorker(null);
            propsRef.current.onSelectElement(bimId);
            return;
          }
        }
        setSelectedWorker(null);
        propsRef.current.onSelectElement(null);
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);

      const onKeyDown = (e: KeyboardEvent) => {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        const k = e.key.toLowerCase();
        if (propsRef.current.walkMode) {
          if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
            setAutoTour(false);
            heldKeysRef.current.add(k);
            // Apply immediate small responsive nudge for discrete key presses/automated keystrokes
            const tapStep = 0.55;
            if (k === 'w' || k === 'arrowup') stepWalkInternal(tapStep, 0);
            else if (k === 's' || k === 'arrowdown') stepWalkInternal(-tapStep, 0);
            else if (k === 'a') stepWalkInternal(0, -tapStep);
            else if (k === 'd') stepWalkInternal(0, tapStep);
            else if (k === 'arrowleft') stepWalkInternal(0, 0, 0.14);
            else if (k === 'arrowright') stepWalkInternal(0, 0, -0.14);
            requestRender();
          }
          return;
        }

        const step = 0.7;
        let fwd = 0;
        let strafe = 0;
        if (k === 'w' || k === 'arrowup') fwd = step;
        if (k === 's' || k === 'arrowdown') fwd = -step;
        if (k === 'a' || k === 'arrowleft') strafe = -step;
        if (k === 'd' || k === 'arrowright') strafe = step;

        if (fwd !== 0 || strafe !== 0) {
          camera.getWorldDirection(_vec3A);
          _vec3A.y = 0;
          _vec3A.normalize();
          _vec3B.crossVectors(_vec3A, camera.up).normalize();
          const move = new THREE.Vector3()
            .addScaledVector(_vec3A, fwd)
            .addScaledVector(_vec3B, strafe);
          camera.position.add(move);
          controls.target.add(move);
          requestRender();
        }
      };

      const onKeyUp = (e: KeyboardEvent) => {
        heldKeysRef.current.delete(e.key.toLowerCase());
      };

      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);

      const resizeObserver = new ResizeObserver(() => {
        if (!container || disposed) return;
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (w <= 0 || h <= 0) return;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        renderScene();
        requestRender();
      });
      resizeObserver.observe(container);

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      rebuildScene();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        resizeObserver.disconnect();
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        transformControls.dispose();
        controls.dispose();
        renderer.dispose();
      };
    }, []);

    // Auto VR Tour progression across room waypoints
    useEffect(() => {
      if (!props.walkMode || !autoTour || roomWaypoints.length === 0) return;
      const timer = window.setInterval(() => {
        setActiveWaypointIdx((prev) => {
          const next = (prev + 1) % roomWaypoints.length;
          const wp = roomWaypoints[next];
          setWalkFloor(wp.floorLevel);
          collidersRef.current = buildFloorColliders(propsRef.current.project, wp.floorLevel);
          engineRef.current?.updateInteriorLights(wp.floorLevel, true);
          engineRef.current?.applyWalkPose(wp.floorLevel, wp.x, wp.z, true, wp.lookAt, true);
          return next;
        });
      }, 3200);
      return () => window.clearInterval(timer);
    }, [props.walkMode, autoTour, roomWaypoints]);

    // Trigger re-render when VR stereo split view toggles
    useEffect(() => {
      engineRef.current?.requestRender();
    }, [stereoVr]);

    // Toggle OrbitControls, VR FOV & initialize eye-level pose at Front Porch looking inside
    useEffect(() => {
      const eng = engineRef.current;
      if (!eng) return;
      eng.controls.enabled = !props.walkMode;
      eng.camera.fov = props.walkMode ? 64 : 48;
      eng.camera.updateProjectionMatrix();

      if (props.walkMode) {
        setVrHudHidden(false);
        setVrMovePadOpen(false);
        goToWaypoint(0, false);
      } else {
        setAutoTour(false);
        setStereoVr(false);
        setVrHudHidden(false);
        setVrMovePadOpen(false);
        heldKeysRef.current.clear();
        if (document.pointerLockElement) {
          document.exitPointerLock?.();
        }
        eng.updateInteriorLights(0, false);
        eng.controls.target.set(0, 2.2, 0);
        eng.requestRender();
      }
    }, [props.walkMode]);

    // Synchronize scene whenever BIM project or view filters change
    useEffect(() => {
      engineRef.current?.rebuildScene();
    }, [
      props.project,
      props.constructionPlan,
      props.selectedId,
      props.visibleDisciplines,
      props.floorFilter,
      props.cutawayHeightM,
      props.simProgress,
      props.simPlaying,
      props.xrayWalls,
      props.mepStructureView,
      props.showClashes,
      props.clashes,
      props.walkMode,
      props.lightingMode,
      deviceState,
    ]);

    const currentRoomLabel = useMemo(() => {
      if (!props.walkMode) return '';
      return detectCurrentRoom(props.project, walkCoords.x, walkCoords.z, walkFloor);
    }, [props.walkMode, props.project, walkFloor, walkCoords]);

    const walkFloorList = useMemo(() => {
      const arr: number[] = [];
      for (let f = 0; f < props.project.spec.floorsCount; f++) arr.push(f);
      arr.push(99);
      return arr;
    }, [props.project.spec.floorsCount]);

    const handleDragOver = (e: React.DragEvent) => {
      if (e.dataTransfer.types.includes('application/x-bim-asset')) {
        e.preventDefault();
      }
    };

    const handleDrop = (e: React.DragEvent) => {
      const cat = e.dataTransfer.getData('application/x-bim-asset');
      if (!cat || !engineRef.current || !mountRef.current) return;
      e.preventDefault();
      const rect = mountRef.current.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(ndc, engineRef.current.camera);
      const activeFloor = props.floorFilter === 'all' || props.floorFilter < 0 || props.floorFilter === 99 ? 0 : props.floorFilter;
      const floorY = 0.45 + activeFloor * props.project.spec.floorHeightM;
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -floorY);
      const hitPt = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(plane, hitPt)) {
        props.onDropInteriorAsset(cat, [
          Number(hitPt.x.toFixed(2)),
          Number(floorY.toFixed(2)),
          Number(hitPt.z.toFixed(2)),
        ]);
      }
    };

    return (
      <div
        className="relative w-full h-full overflow-hidden select-none"
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        <div
          ref={mountRef}
          data-testid="bim-3d-canvas"
          data-mep-structure={props.mepStructureView ? 'on' : 'off'}
          className={`w-full h-full ${props.walkMode ? 'cursor-crosshair' : ''}`}
        />

        {/* Stereo VR Eye Divider Line */}
        {props.walkMode && stereoVr && (
          <div className="pointer-events-none absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-slate-950/90" />
        )}

        {/* Live 3D Construction Simulation HUD (Day, Shift, Hydration/Lunch Break, Weather, Crew & Speed) */}
        {!props.walkMode && (props.simProgress < 100 || props.simPlaying) && (
          <div
            data-testid="site-sim-hud"
            className="absolute top-2.5 left-2.5 right-2.5 flex flex-wrap items-center justify-between gap-2 pointer-events-none"
          >
            <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 bg-slate-900/95 text-white px-2.5 py-1.5 rounded-md border border-slate-700 text-xs">
              {props.onToggleSimPlay && (
                <button
                  type="button"
                  onClick={props.onToggleSimPlay}
                  className="px-2 py-0.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded"
                >
                  {props.simPlaying ? 'Pause' : 'Play'}
                </button>
              )}
              {props.onToggleSimLoop && (
                <button
                  type="button"
                  onClick={props.onToggleSimLoop}
                  aria-pressed={Boolean(props.simLoop)}
                  className={`px-2 py-0.5 text-[11px] font-semibold rounded border ${
                    props.simLoop
                      ? 'bg-emerald-600 border-emerald-400 text-white'
                      : 'bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  Loop: {props.simLoop ? 'ON' : 'OFF'}
                </button>
              )}
              {props.onChangeSimProgress && (
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    aria-label="Previous simulation milestone"
                    onClick={() =>
                      props.onChangeSimProgress?.(
                        getSteppedMilestoneProgress(
                          props.simProgress,
                          'prev',
                          Boolean(props.simLoop)
                        )
                      )
                    }
                    className="px-1.5 py-0.5 text-[11px] bg-slate-800 hover:bg-slate-700 text-slate-200 rounded border border-slate-700"
                  >
                    ◀ Prev
                  </button>
                  <button
                    type="button"
                    aria-label="Next simulation milestone"
                    onClick={() =>
                      props.onChangeSimProgress?.(
                        getSteppedMilestoneProgress(
                          props.simProgress,
                          'next',
                          Boolean(props.simLoop)
                        )
                      )
                    }
                    className="px-1.5 py-0.5 text-[11px] bg-slate-800 hover:bg-slate-700 text-slate-200 rounded border border-slate-700"
                  >
                    Next ▶
                  </button>
                </div>
              )}
              <div className="flex items-center gap-0.5 bg-slate-800 p-0.5 rounded">
                {([1, 2, 5] as SimSpeed[]).map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => props.onChangeSimSpeed?.(spd)}
                    className={`px-1.5 py-0.5 text-[11px] font-mono font-semibold rounded ${
                      props.simSpeed === spd
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
              <span className="font-mono font-semibold text-sky-300">
                Day {simHud.day}/{simHud.totalDays}
              </span>
              <span className="font-mono text-slate-300">{simHud.timeText}</span>
              {simHud.subPhase && (
                <span
                  data-testid="hud-slab-subphase"
                  className={`px-1.5 py-0.5 rounded text-[11px] font-semibold border ${
                    simHud.subPhase === 'shuttering'
                      ? 'bg-amber-600/30 border-amber-400/50 text-amber-200'
                      : simHud.subPhase === 'pouring'
                        ? 'bg-orange-600/35 border-orange-400/50 text-orange-200'
                        : 'bg-cyan-600/35 border-cyan-400/50 text-cyan-200'
                  }`}
                >
                  {simHud.subPhaseLabel}
                </span>
              )}
              <span
                className={`px-1.5 py-0.5 rounded text-[11px] font-medium ${
                  simHud.isLunchBreak
                    ? 'bg-amber-500/25 text-amber-200 border border-amber-500/40'
                    : simHud.isWaterBreak
                      ? 'bg-sky-500/25 text-sky-200 border border-sky-400/40'
                      : 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                }`}
              >
                {simHud.phase}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200 text-[11px]">
                {simHud.weather}
              </span>
              <span className="hidden sm:inline text-slate-300 text-[11px]">
                S{simHud.activeStage}: {simHud.stageName}
                {simHud.activeBuildingsCount > 1 ? ` · ${simHud.activeBuildingsCount} Bldgs Concurrent` : ''} ·{' '}
                <strong className="text-white">{simHud.crewCount} Workers</strong> +{' '}
                <strong className="text-sky-300">{simHud.engineerCount} Engr</strong>
                {simHud.greenNetFixed ? ' · Cuplock Scaffold + Green Net' : ''}
              </span>
            </div>

            <div className="pointer-events-auto flex items-center gap-1 bg-slate-900/95 text-white p-1 rounded-md border border-slate-700 text-[11px]">
              <button
                type="button"
                onClick={() => engineRef.current?.setSimTimePreset(8.5)}
                className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 rounded"
              >
                Work Shift
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.setSimTimePreset(10.45)}
                className="px-2 py-0.5 bg-sky-900/80 hover:bg-sky-800 text-sky-200 rounded"
              >
                Water Break
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.setSimTimePreset(13.35)}
                className="px-2 py-0.5 bg-amber-900/80 hover:bg-amber-800 text-amber-200 rounded"
              >
                Lunch Break
              </button>
            </div>
          </div>
        )}

        {/* Interactive Clicked Labour / Visiting Engineer Card */}
        {selectedWorker && (
          <div
            data-testid="selected-worker-card"
            className="absolute bottom-3 left-3 z-20 w-72 sm:w-80 bg-slate-900/95 text-white border border-slate-700 rounded-lg p-3 shadow-lg text-xs space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5">
                  <span
                    className="inline-block w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: selectedWorker.helmetColor }}
                  />
                  <span className="font-semibold text-sm text-white">{selectedWorker.name}</span>
                </div>
                <div className="text-[11px] text-sky-300 font-medium">
                  {selectedWorker.role} · {selectedWorker.id}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedWorker(null)}
                className="px-1.5 py-0.5 text-[11px] bg-slate-800 hover:bg-slate-700 rounded text-slate-300"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-[11px] bg-slate-800/80 p-2 rounded">
              <div>
                <span className="text-slate-400">Status: </span>
                <span
                  className={`font-semibold ${
                    simHud.isLunchBreak
                      ? 'text-amber-300'
                      : simHud.isWaterBreak
                        ? 'text-sky-300'
                        : 'text-emerald-300'
                  }`}
                >
                  {simHud.isLunchBreak
                    ? 'Lunch Break'
                    : simHud.isWaterBreak
                      ? 'Water Break'
                      : 'Active Work'}
                </span>
              </div>
              <div>
                <span className="text-slate-400">Wage: </span>
                <span className="font-mono font-semibold">₹{selectedWorker.dailyWageInr}/day</span>
              </div>
              <div className="col-span-2">
                <span className="text-slate-400">Location: </span>
                <span className="font-medium text-slate-100">{floorLabel(selectedWorker.floorLevel)}</span>
              </div>
            </div>

            <div className="text-[11px] leading-snug">
              <div className="text-slate-400 font-medium mb-0.5">Live Job Activity:</div>
              <div className="text-slate-100">
                {simHud.isLunchBreak
                  ? 'Resting under shaded site canteen tent during 1:00–2:00 PM lunch break.'
                  : simHud.isWaterBreak
                    ? 'Hydrating at RO drinking water station during scheduled hydration break.'
                    : selectedWorker.taskDescription}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-700 text-[11px]">
              <span className="text-slate-400 truncate">Tool: {selectedWorker.toolName}</span>
              <button
                type="button"
                onClick={() => {
                  const rig = engineRef.current?.workerRigs.find((r) => r.worker.id === selectedWorker.id);
                  if (rig) {
                    const p = rig.currentPos;
                    engineRef.current?.flyTo([p.x, p.y + 1.0, p.z], [p.x + 3.8, p.y + 3.2, p.z + 3.8]);
                  }
                }}
                className="px-2 py-0.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-medium shrink-0"
              >
                Focus Worker
              </button>
            </div>
          </div>
        )}

        {/* VR Building Interior Visit Minimal Top HUD */}
        {props.walkMode && vrHudHidden && (
          <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setVrHudHidden(false)}
              className="px-2.5 py-1.5 text-xs font-medium bg-slate-900/90 hover:bg-slate-800 text-white rounded-md border border-slate-700"
            >
              Show Controls
            </button>
            {props.onExitWalk && (
              <button
                type="button"
                onClick={props.onExitWalk}
                className="px-2.5 py-1.5 text-xs font-medium bg-slate-800/90 hover:bg-slate-700 text-white rounded-md border border-slate-700"
              >
                Exit VR
              </button>
            )}
          </div>
        )}

        {props.walkMode && !vrHudHidden && (
          <div className="absolute top-2.5 left-2.5 right-2.5 flex flex-wrap items-center justify-between gap-1.5 pointer-events-none">
            <div className="pointer-events-auto flex items-center gap-1.5 bg-slate-900/95 text-white px-2.5 py-1 rounded-md border border-slate-700 text-xs max-w-[240px] sm:max-w-[280px] shrink-0">
              <span className="hidden xl:inline font-semibold text-sky-400 whitespace-nowrap">
                VR
              </span>
              <span className="hidden xl:inline text-slate-500">|</span>
              <span className="font-medium text-emerald-300 truncate">
                {currentRoomLabel}
              </span>
              <span className="hidden 2xl:inline font-mono text-[11px] text-slate-400 shrink-0">
                ({walkCoords.x}m, {walkCoords.z}m)
              </span>
            </div>

            {/* Mobile Compact Top Floor & Exit Bar */}
            <div className="pointer-events-auto flex md:hidden items-center gap-1 bg-slate-900/95 text-white p-1 rounded-md border border-slate-700 shrink-0">
              <select
                aria-label="VR floor selector"
                value={walkFloor}
                onChange={(e) => {
                  const f = Number(e.target.value);
                  setAutoTour(false);
                  const wpIdx = roomWaypoints.findIndex((w) => w.floorLevel === f);
                  if (wpIdx >= 0) {
                    goToWaypoint(wpIdx, false);
                  } else {
                    setWalkFloor(f);
                    collidersRef.current = buildFloorColliders(props.project, f);
                    engineRef.current?.updateInteriorLights(f, true);
                    engineRef.current?.applyWalkPose(f);
                  }
                }}
                className="bg-slate-800 text-white border border-slate-600 rounded px-1.5 py-1 text-[11px] font-medium"
              >
                {walkFloorList.map((f) => (
                  <option key={f} value={f}>
                    {floorLabel(f)}
                  </option>
                ))}
              </select>
              {props.onToggleLightingMode && (
                <button
                  type="button"
                  onClick={props.onToggleLightingMode}
                  className="px-2 py-1 text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-amber-200 rounded"
                >
                  {props.lightingMode === 'night' ? 'Day' : 'Night'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setSwitchboardOpen((v) => !v)}
                className={`px-2 py-1 text-[11px] font-medium rounded ${
                  switchboardOpen
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 hover:bg-slate-700 text-amber-200'
                }`}
              >
                Switches
              </button>
              <button
                type="button"
                onClick={() => setVrHudHidden(true)}
                className="px-2 py-1 text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded"
              >
                Hide
              </button>
              {props.onExitWalk && (
                <button
                  type="button"
                  onClick={props.onExitWalk}
                  className="px-2 py-1 text-[11px] font-medium bg-blue-600 hover:bg-blue-700 text-white rounded"
                >
                  Exit
                </button>
              )}
            </div>

            {/* Desktop Full Floor & VR Controls */}
            <div className="pointer-events-auto hidden md:flex flex-wrap items-center justify-end gap-1 bg-slate-900/95 text-white p-1 rounded-md border border-slate-700">
              {walkFloorList.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => {
                    setAutoTour(false);
                    const wpIdx = roomWaypoints.findIndex((w) => w.floorLevel === f);
                    if (wpIdx >= 0) {
                      goToWaypoint(wpIdx, false);
                    } else {
                      setWalkFloor(f);
                      collidersRef.current = buildFloorColliders(props.project, f);
                      engineRef.current?.updateInteriorLights(f, true);
                      engineRef.current?.applyWalkPose(f);
                    }
                  }}
                  className={`px-2 py-1 text-[11px] font-medium rounded whitespace-nowrap ${
                    walkFloor === f ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {floorLabel(f)}
                </button>
              ))}
              {props.onToggleLightingMode && (
                <button
                  type="button"
                  onClick={props.onToggleLightingMode}
                  className={`ml-1 px-2 py-1 text-[11px] font-medium rounded whitespace-nowrap ${
                    props.lightingMode === 'night'
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-800 text-amber-200 hover:bg-slate-700'
                  }`}
                >
                  {props.lightingMode === 'night' ? 'Night View' : 'Day View'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setStereoVr((v) => !v)}
                className={`ml-1 px-2 py-1 text-[11px] font-medium rounded whitespace-nowrap ${
                  stereoVr ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {stereoVr ? 'Stereo VR: ON' : 'VR Stereo'}
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.requestVrPointerLock()}
                className="hidden lg:inline-block px-2 py-1 text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded whitespace-nowrap"
              >
                Lock Look
              </button>
              <button
                type="button"
                onClick={() => setSwitchboardOpen((v) => !v)}
                className={`ml-1 px-2 py-1 text-[11px] font-medium rounded whitespace-nowrap ${
                  switchboardOpen
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 hover:bg-slate-700 text-amber-200'
                }`}
              >
                Switchboard
              </button>
              <button
                type="button"
                onClick={() => setVrHudHidden(true)}
                className="px-2 py-1 text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded whitespace-nowrap"
              >
                Hide HUD
              </button>
              {props.onExitWalk && (
                <button
                  type="button"
                  onClick={props.onExitWalk}
                  className="ml-1 px-2 py-1 text-[11px] font-medium bg-slate-700 hover:bg-slate-600 text-white rounded whitespace-nowrap"
                >
                  Exit VR
                </button>
              )}
            </div>
          </div>
        )}

        {/* VR Guided Room-to-Room Tour & Movement Controls */}
        {props.walkMode && !vrHudHidden && (
          <div className="absolute bottom-2.5 left-2.5 right-2.5 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2 pointer-events-none">
            {/* Mobile Expandable Move Pad */}
            {vrMovePadOpen && (
              <div className="pointer-events-auto md:hidden self-end bg-slate-900/95 text-white p-2 rounded-lg border border-slate-700 space-y-1.5 w-60">
                <div className="grid grid-cols-3 gap-1">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.stepWalk(0, 0, 0.28)}
                    className="py-1.5 text-xs bg-slate-800 hover:bg-slate-700 rounded"
                  >
                    Turn L
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.stepWalk(0.85, 0)}
                    className="py-1.5 text-xs bg-blue-600 hover:bg-blue-700 font-medium rounded"
                  >
                    Fwd
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.stepWalk(0, 0, -0.28)}
                    className="py-1.5 text-xs bg-slate-800 hover:bg-slate-700 rounded"
                  >
                    Turn R
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.stepWalk(0, -0.75)}
                    className="py-1.5 text-xs bg-slate-800 hover:bg-slate-700 rounded"
                  >
                    Left
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.stepWalk(-0.85, 0)}
                    className="py-1.5 text-xs bg-slate-800 hover:bg-slate-700 rounded"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.stepWalk(0, 0.75)}
                    className="py-1.5 text-xs bg-slate-800 hover:bg-slate-700 rounded"
                  >
                    Right
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1 pt-1 border-t border-slate-700">
                  <button
                    type="button"
                    onClick={() => setAutoTour((v) => !v)}
                    className={`py-1 text-[11px] font-medium rounded ${
                      autoTour ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-200'
                    }`}
                  >
                    {autoTour ? 'Auto: ON' : 'Auto Tour'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStereoVr((v) => !v)}
                    className={`py-1 text-[11px] font-medium rounded ${
                      stereoVr ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-200'
                    }`}
                  >
                    {stereoVr ? 'Stereo: ON' : 'VR Stereo'}
                  </button>
                </div>
              </div>
            )}

            {/* Mobile Single-Row Room Tour Bar */}
            <div className="pointer-events-auto flex md:hidden items-center gap-1.5 bg-slate-900/95 text-white p-1.5 rounded-lg border border-slate-700 text-xs">
              <button
                type="button"
                aria-label="Previous room"
                onClick={() => {
                  setAutoTour(false);
                  goToWaypoint(activeWaypointIdx - 1, true);
                }}
                className="px-2 py-1.5 bg-slate-800 hover:bg-slate-700 rounded font-medium shrink-0"
              >
                Prev
              </button>
              <select
                aria-label="Mobile room tour selector"
                value={activeWaypointIdx}
                onChange={(e) => {
                  setAutoTour(false);
                  goToWaypoint(Number(e.target.value), true);
                }}
                className="flex-1 min-w-0 bg-slate-800 text-white border border-slate-600 rounded px-2 py-1.5 text-xs"
              >
                {roomWaypoints.map((wp, idx) => (
                  <option key={wp.id} value={idx}>
                    {floorLabel(wp.floorLevel)} — {wp.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  setAutoTour(false);
                  goToWaypoint(activeWaypointIdx + 1, true);
                }}
                className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded shrink-0"
              >
                Next
              </button>
              <button
                type="button"
                onClick={() => setVrMovePadOpen((v) => !v)}
                className={`px-2 py-1.5 font-medium rounded shrink-0 ${
                  vrMovePadOpen ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-200'
                }`}
              >
                Move
              </button>
            </div>

            {/* Desktop Movement Buttons */}
            <div className="pointer-events-auto hidden md:flex items-center gap-1.5 bg-slate-900/95 text-white p-2 rounded-lg border border-slate-700">
              <button
                type="button"
                onClick={() => engineRef.current?.stepWalk(0.85, 0)}
                className="px-2.5 py-1 text-xs bg-slate-800 hover:bg-slate-700 rounded"
              >
                Fwd
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.stepWalk(-0.85, 0)}
                className="px-2.5 py-1 text-xs bg-slate-800 hover:bg-slate-700 rounded"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.stepWalk(0, -0.75)}
                className="px-2.5 py-1 text-xs bg-slate-800 hover:bg-slate-700 rounded"
              >
                Left
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.stepWalk(0, 0.75)}
                className="px-2.5 py-1 text-xs bg-slate-800 hover:bg-slate-700 rounded"
              >
                Right
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.stepWalk(0, 0, 0.28)}
                className="px-2.5 py-1 text-xs bg-slate-800 hover:bg-slate-700 rounded"
              >
                Turn L
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.stepWalk(0, 0, -0.28)}
                className="px-2.5 py-1 text-xs bg-slate-800 hover:bg-slate-700 rounded"
              >
                Turn R
              </button>
            </div>

            {/* Desktop Guided Tour Controls */}
            <div className="pointer-events-auto hidden md:flex items-center gap-1.5 bg-slate-900/95 text-white p-2 rounded-lg border border-slate-700 text-xs">
              <label htmlFor="vr-room-select" className="text-[11px] text-slate-300 font-medium">
                Room Tour:
              </label>
              <select
                id="vr-room-select"
                value={activeWaypointIdx}
                onChange={(e) => {
                  setAutoTour(false);
                  goToWaypoint(Number(e.target.value), true);
                }}
                className="bg-slate-800 text-white border border-slate-600 rounded px-2 py-1 text-xs"
              >
                {roomWaypoints.map((wp, idx) => (
                  <option key={wp.id} value={idx}>
                    {floorLabel(wp.floorLevel)} — {wp.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  setAutoTour(false);
                  goToWaypoint(activeWaypointIdx + 1, true);
                }}
                className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded"
              >
                Next Room
              </button>
              <button
                type="button"
                onClick={() => setAutoTour((v) => !v)}
                className={`px-2.5 py-1 font-medium rounded ${
                  autoTour
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                }`}
              >
                {autoTour ? 'Auto Tour: ON' : 'Auto Tour'}
              </button>
            </div>
          </div>
        )}

        {/* Live Switch / Device Feedback Toast */}
        {deviceNotice && (
          <div
            data-testid="device-feedback-toast"
            className="pointer-events-none absolute bottom-14 left-1/2 -translate-x-1/2 z-30 bg-slate-900/95 text-amber-200 border border-amber-500/40 px-3 py-1.5 rounded-md text-xs font-medium shadow-lg"
          >
            {deviceNotice}
          </div>
        )}

        {/* Orbit Mode Switchboard Trigger & Package Tier Badge */}
        {!props.walkMode && (
          <div className="absolute bottom-3 right-3 z-20 flex items-center gap-1.5">
            {supportsPackageTiers(props.project.spec.buildingType) && (
              <span
                data-testid="viewport-package-badge"
                className="hidden sm:inline-flex items-center px-2.5 py-1.5 rounded-md bg-slate-900/90 text-slate-200 border border-slate-700 text-[11px] font-medium"
              >
                Int: {props.project.spec.interiorTier ?? 'Normal'} · Ext:{' '}
                {props.project.spec.exteriorTier ?? 'Normal'}
              </span>
            )}
            <button
              type="button"
              data-testid="switchboard-toggle-btn"
              onClick={() => setSwitchboardOpen((v) => !v)}
              className={`px-3 py-1.5 rounded-md border text-xs font-semibold shadow-md transition-colors ${
                switchboardOpen
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-slate-900/95 hover:bg-slate-800 text-white border-slate-700'
              }`}
            >
              {switchboardOpen ? 'Close Switchboard' : 'Switchboard & Appliances'}
            </button>
          </div>
        )}

        {/* Floating Interactive Building Switchboard Panel */}
        {switchboardOpen && (
          <div
            data-testid="building-switchboard-panel"
            className={`absolute right-3 z-30 w-80 sm:w-[344px] bg-slate-950/95 text-white border border-slate-700 rounded-lg p-3 shadow-2xl text-xs space-y-2.5 ${
              props.walkMode ? 'bottom-16' : 'bottom-12'
            }`}
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
              <div>
                <div className="font-semibold text-sm text-white">Building Main Switchboard</div>
                <div className="text-[11px] text-slate-400">
                  {supportsPackageTiers(props.project.spec.buildingType)
                    ? `${props.project.spec.interiorTier ?? 'Normal'} Interior · ${props.project.spec.exteriorTier ?? 'Normal'} Exterior`
                    : props.project.spec.buildingType}
                </div>
              </div>
              <button
                type="button"
                aria-label="Close building switchboard"
                onClick={() => setSwitchboardOpen(false)}
                className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[11px]"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { key: 'lightsOn', label: 'Lights & Cove', onText: 'ON', offText: 'OFF' },
                  { key: 'fansOn', label: 'Ceiling Fans', onText: 'ROAM', offText: 'OFF' },
                  { key: 'tvOn', label: 'Smart TV', onText: 'ON', offText: 'OFF' },
                  { key: 'kitchenActive', label: 'Kitchen Hob', onText: 'ON', offText: 'OFF' },
                  { key: 'fridgeOpen', label: 'Fridge Door', onText: 'OPEN', offText: 'SHUT' },
                  { key: 'acOn', label: 'Split AC', onText: 'COOL', offText: 'OFF' },
                  { key: 'washingActive', label: 'Washer Drum', onText: 'SPIN', offText: 'OFF' },
                ] as const
              ).map((item) => {
                const active = deviceState[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    data-testid={`switch-${item.key}`}
                    onClick={() =>
                      setDeviceState((prev) => ({
                        ...prev,
                        [item.key]: !prev[item.key],
                      }))
                    }
                    className={`flex items-center justify-between px-2 py-1.5 rounded border text-left transition-colors ${
                      active
                        ? 'bg-emerald-600/25 border-emerald-500/60 text-emerald-100'
                        : 'bg-slate-900 border-slate-700 text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    <span className="font-medium whitespace-nowrap mr-1">{item.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold shrink-0 ${
                        active ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {active ? item.onText : item.offText}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-800">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="switch-all-on"
                  onClick={() =>
                    setDeviceState({
                      lightsOn: true,
                      fansOn: true,
                      tvOn: true,
                      fridgeOpen: true,
                      kitchenActive: true,
                      acOn: true,
                      washingActive: true,
                    })
                  }
                  className="px-2 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white font-semibold text-[11px]"
                >
                  All ON
                </button>
                <button
                  type="button"
                  data-testid="switch-all-off"
                  onClick={() =>
                    setDeviceState({
                      lightsOn: false,
                      fansOn: false,
                      tvOn: false,
                      fridgeOpen: false,
                      kitchenActive: false,
                      acOn: false,
                      washingActive: false,
                    })
                  }
                  className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-[11px]"
                >
                  All OFF
                </button>
              </div>
              <span className="text-[10px] text-slate-400">Click 3D units too</span>
            </div>
          </div>
        )}
      </div>
    );
  }
);


