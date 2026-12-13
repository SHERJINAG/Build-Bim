import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BarChart3,
  Building2,
  Car,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CITY_GAME_STORAGE_KEY,
  CITY_ROAD_COORDS,
  advanceCityWorldSimulation,
  applyAwardToCityState,
  buildCityColliders,
  createAuctionForPlot,
  createInitialCityGameState,
  enterAuctionNegotiation,
  formatInrCompact,
  getLeaderboard,
  stepAuctionWithPlayerBid,
  submitNegotiationCounterOffer,
  type ActiveAuctionState,
  type CityGameState,
  type CityPlot,
} from '../game/cityEngine';
import {
  buildTamilNaduCityWorld,
  stepCityTrafficAndPedestrians,
  syncPlotVisuals,
} from '../game/citySceneBuilder';
import { cityAudio } from '../game/cityAudio';
import { resolveWalkCollision } from '../bim/walkthrough';
import { TenderBiddingModal } from './TenderBiddingModal';
import { RivalCompaniesDashboard } from './RivalCompaniesDashboard';

interface CityGameViewportProps {
  onExitToBim: () => void;
  onOpenPlotInBim: (presetId: string, plotName: string) => void;
}

type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

function detectSoftwareGl(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|Software Rasterizer/i.test(renderer);
  } catch {
    return false;
  }
}

function loadSavedCityGame(): CityGameState | null {
  try {
    const raw = localStorage.getItem(CITY_GAME_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CityGameState;
    if (
      parsed &&
      parsed.companies?.PLAYER?.pastProjects &&
      Array.isArray(parsed.plots) &&
      parsed.plots.length === 6
    ) {
      return parsed;
    }
  } catch {
    // ignore corrupt save
  }
  return null;
}

export const CityGameViewport: React.FC<CityGameViewportProps> = ({
  onExitToBim,
  onOpenPlotInBim,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const minimapRef = useRef<HTMLCanvasElement>(null);

  const initialAutostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [gamePhase, setGamePhase] = useState<GamePhase>(() =>
    initialAutostart ? 'playing' : 'title'
  );
  const [companyNameInput, setCompanyNameInput] = useState<string>('Kaveri Builders & Infra');
  const [cityState, setCityState] = useState<CityGameState>(() => {
    if (initialAutostart) return createInitialCityGameState('Kaveri Builders & Infra');
    return loadSavedCityGame() ?? createInitialCityGameState('Kaveri Builders & Infra');
  });

  const [inVehicle, setInVehicle] = useState<boolean>(false);
  const [speedKmh, setSpeedKmh] = useState<number>(0);
  const [nearVehicle, setNearVehicle] = useState<boolean>(true);
  const [nearbyPlotId, setNearbyPlotId] = useState<string | null>(null);
  const [activeModalPlotId, setActiveModalPlotId] = useState<string | null>(null);
  const [activeAuction, setActiveAuction] = useState<ActiveAuctionState | null>(null);
  const [leaderboardOpen, setLeaderboardOpen] = useState<boolean>(false);
  const [rivalsDashboardOpen, setRivalsDashboardOpen] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);

  // Refs synced into the 60fps Three.js loop
  const gamePhaseRef = useRef<GamePhase>(gamePhase);
  gamePhaseRef.current = gamePhase;
  const cityStateRef = useRef<CityGameState>(cityState);
  cityStateRef.current = cityState;
  const modalOpenRef = useRef<boolean>(false);
  modalOpenRef.current = activeModalPlotId !== null || rivalsDashboardOpen;
  const inVehicleRef = useRef<boolean>(inVehicle);
  inVehicleRef.current = inVehicle;

  // Actor physics state (never triggers React renders at 60fps)
  const physRef = useRef({
    px: -14,
    pz: 9.5,
    pYaw: Math.PI / 2,
    sx: -10,
    sz: 8.2,
    sYaw: Math.PI / 2,
    sSpeed: 0,
    walkCycle: 0,
    camYaw: Math.PI / 2,
    camPitch: 0.34,
    camDist: 10.5,
    keys: new Set<string>(),
    touch: { up: false, down: false, left: false, right: false },
  });

  // Sync document.body.dataset.state for predictable UI/pause/gameover visibility
  useEffect(() => {
    document.body.dataset.state = gamePhase;
    return () => {
      delete document.body.dataset.state;
    };
  }, [gamePhase]);

  // Persist game state periodically
  useEffect(() => {
    try {
      localStorage.setItem(CITY_GAME_STORAGE_KEY, JSON.stringify(cityState));
    } catch {
      // ignore storage quota
    }
  }, [cityState]);

  // Trigger Game Over modal automatically when engine resolves victory or defeat
  useEffect(() => {
    if (cityState.gameOutcome !== 'ongoing' && gamePhase === 'playing') {
      setGamePhase('gameover');
      setActiveModalPlotId(null);
      setActiveAuction(null);
    }
  }, [cityState.gameOutcome, gamePhase]);

  const openPlotConsole = (plotId: string) => {
    const st = cityStateRef.current;
    const pl = st.plots.find((p) => p.id === plotId);
    if (!pl) return;
    cityAudio.playClick();
    setActiveModalPlotId(plotId);
    if (pl.status === 'open_tender') {
      setActiveAuction(createAuctionForPlot(st, plotId));
    } else {
      setActiveAuction(null);
    }
  };

  const openPlotConsoleRef = useRef(openPlotConsole);
  openPlotConsoleRef.current = openPlotConsole;

  const toggleVehicleRef = useRef<() => void>(() => {});
  toggleVehicleRef.current = () => {
    const p = physRef.current;
    if (inVehicleRef.current) {
      inVehicleRef.current = false;
      setInVehicle(false);
      // Step out safely to left side of pickup SUV
      p.px = p.sx - Math.cos(p.sYaw) * 2.3;
      p.pz = p.sz + Math.sin(p.sYaw) * 2.3;
      p.pYaw = p.sYaw;
      p.sSpeed = 0;
      setSpeedKmh(0);
      cityAudio.playVehicleDoor();
    } else {
      const distSq = (p.px - p.sx) ** 2 + (p.pz - p.sz) ** 2;
      if (distSq <= 25) {
        inVehicleRef.current = true;
        setInVehicle(true);
        p.px = p.sx;
        p.pz = p.sz;
        cityAudio.playVehicleDoor();
      }
    }
  };

  // Start / Restart helpers
  const handleStartFromTitle = () => {
    cityAudio.playClick();
    if (!loadSavedCityGame() || companyNameInput !== cityState.companies.PLAYER.name) {
      setCityState((prev) => ({
        ...prev,
        companies: {
          ...prev.companies,
          PLAYER: {
            ...prev.companies.PLAYER,
            name: companyNameInput.trim() || 'Kaveri Builders & Infra',
            shortName: (companyNameInput.trim().split(' ')[0] || 'Kaveri'),
          },
        },
      }));
    }
    setGamePhase('playing');
  };

  const handleRestartCampaign = () => {
    cityAudio.playClick();
    const fresh = createInitialCityGameState(companyNameInput.trim() || 'Kaveri Builders & Infra');
    setCityState(fresh);
    physRef.current.px = -14;
    physRef.current.pz = 9.5;
    physRef.current.pYaw = Math.PI / 2;
    physRef.current.sx = -10;
    physRef.current.sz = 8.2;
    physRef.current.sYaw = Math.PI / 2;
    physRef.current.sSpeed = 0;
    physRef.current.camYaw = Math.PI / 2;
    setInVehicle(false);
    setActiveModalPlotId(null);
    setActiveAuction(null);
    setGamePhase('playing');
  };

  // Global keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const code = e.code;
      if (gamePhaseRef.current === 'title' && (code === 'Enter' || code === 'Space')) {
        e.preventDefault();
        handleStartFromTitle();
        return;
      }

      if (code === 'Escape' || code === 'KeyP') {
        if (modalOpenRef.current) {
          setActiveModalPlotId(null);
          setActiveAuction(null);
          setRivalsDashboardOpen(false);
          return;
        }
        if (gamePhaseRef.current === 'playing') {
          setGamePhase('paused');
          physRef.current.keys.clear();
        } else if (gamePhaseRef.current === 'paused') {
          setGamePhase('playing');
        }
        return;
      }

      if (gamePhaseRef.current !== 'playing' || modalOpenRef.current) return;

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }

      physRef.current.keys.add(code);

      if (code === 'KeyF') {
        toggleVehicleRef.current();
      } else if (code === 'KeyH' && inVehicleRef.current) {
        cityAudio.playHorn();
      } else if (code === 'KeyE') {
        // Open nearest plot tender console
        const st = cityStateRef.current;
        const p = physRef.current;
        const ax = inVehicleRef.current ? p.sx : p.px;
        const az = inVehicleRef.current ? p.sz : p.pz;
        let bestId: string | null = null;
        let bestDist = 18;
        for (const pl of st.plots) {
          const d = Math.hypot(pl.center[0] - ax, pl.center[1] - az);
          if (d < bestDist) {
            bestDist = d;
            bestId = pl.id;
          }
        }
        if (bestId) openPlotConsoleRef.current(bestId);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      physRef.current.keys.delete(e.code);
    };

    const onBlur = () => {
      physRef.current.keys.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Main Three.js WebGL Engine + Physics + Minimap Loop
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    const dpr = window.devicePixelRatio || 1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(dpr, 2));
    renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#b6d6ec');
    scene.fog = new THREE.FogExp2('#c6dff0', 0.0044);

    // Environment IBL via RoomEnvironment (zero external HDR fetch)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const sun = new THREE.DirectionalLight('#fff4df', 1.85);
    sun.position.set(68, 92, 54);
    if (!isSoftwareGl) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.camera.near = 10;
      sun.shadow.camera.far = 260;
      const d = 110;
      sun.shadow.camera.left = -d;
      sun.shadow.camera.right = d;
      sun.shadow.camera.top = d;
      sun.shadow.camera.bottom = -d;
      sun.shadow.bias = -0.0005;
    }
    scene.add(sun);

    const hemi = new THREE.HemisphereLight('#c4e2fa', '#786c5c', 0.6);
    scene.add(hemi);

    const camera = new THREE.PerspectiveCamera(
      54,
      (container.clientWidth || 1280) / Math.max(1, container.clientHeight || 720),
      0.3,
      360
    );
    camera.position.set(-22.5, 5.6, 9.5);
    camera.lookAt(-14, 1.45, 9.5);

    const world = buildTamilNaduCityWorld(
      scene,
      renderer,
      cityStateRef.current.plots,
      cityStateRef.current.companies
    );

    // Pre-allocated scratch vectors (zero allocation inside render loop)
    const camTarget = new THREE.Vector3();
    const camDesired = new THREE.Vector3();
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    // Pointer drag orbit + click raycasting on plot beacons/signs
    let dragging = false;
    let dragDist = 0;
    let lastClientX = 0;
    let lastClientY = 0;

    const onPointerDown = (ev: PointerEvent) => {
      if (gamePhaseRef.current !== 'playing' || modalOpenRef.current) return;
      dragging = true;
      dragDist = 0;
      lastClientX = ev.clientX;
      lastClientY = ev.clientY;
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (!dragging) return;
      const dx = ev.clientX - lastClientX;
      const dy = ev.clientY - lastClientY;
      dragDist += Math.hypot(dx, dy);
      lastClientX = ev.clientX;
      lastClientY = ev.clientY;
      physRef.current.camYaw -= dx * 0.0055;
      physRef.current.camPitch = Math.max(
        0.16,
        Math.min(0.86, physRef.current.camPitch + dy * 0.004)
      );
    };

    const onPointerUp = (ev: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      if (dragDist < 6 && gamePhaseRef.current === 'playing' && !modalOpenRef.current) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(world.interactiveObjects, false);
        if (hits.length > 0 && hits[0].object.userData.plotId) {
          openPlotConsoleRef.current(String(hits[0].object.userData.plotId));
        }
      }
    };

    const onWheel = (ev: WheelEvent) => {
      if (gamePhaseRef.current !== 'playing' || modalOpenRef.current) return;
      physRef.current.camDist = Math.max(
        6.5,
        Math.min(22, physRef.current.camDist + ev.deltaY * 0.01)
      );
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: true });

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    // Pacing helper respecting Software WebGL
    const afterDraw = (cb: () => void) => {
      if (isSoftwareGl) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          if (sync) gl.deleteSync(sync);
        }
        return window.setTimeout(cb, 120);
      }
      return window.requestAnimationFrame(cb);
    };

    let timerHandle = 0;
    let disposed = false;
    let lastTimeMs = performance.now();
    let elapsedSec = 0;
    let simAccumSec = 0;
    let uiSyncAccumSec = 0;
    let lastSpeedHud = -1;
    let lastNearVehHud = true;
    let lastNearPlotHud: string | null = null;
    let renderedFrozenOverlay = false;
    let collidersCache: ReturnType<typeof buildCityColliders> = [];
    let collidersSig = '';

    const bounds = {
      minX: -CITY_ROAD_COORDS.worldBoundM + 4,
      maxX: CITY_ROAD_COORDS.worldBoundM - 4,
      minZ: -CITY_ROAD_COORDS.worldBoundM + 4,
      maxZ: CITY_ROAD_COORDS.worldBoundM - 4,
    };

    const drawMinimap = (
      plots: CityPlot[],
      companies: CityGameState['companies'],
      ax: number,
      az: number,
      aYaw: number
    ) => {
      const canvas = minimapRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const size = canvas.width;
      const worldSpan = CITY_ROAD_COORDS.worldBoundM * 2;
      const toPx = (v: number) => ((v + CITY_ROAD_COORDS.worldBoundM) / worldSpan) * size;

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, size, size);

      // Roads
      ctx.fillStyle = '#475569';
      for (const rz of CITY_ROAD_COORDS.ewRoadsZ) {
        ctx.fillRect(0, toPx(rz) - 3, size, 6);
      }
      for (const rx of CITY_ROAD_COORDS.nsRoadsX) {
        ctx.fillRect(toPx(rx) - 3, 0, 6, size);
      }

      // 6 Plot markers
      for (const pl of plots) {
        const px = toPx(pl.center[0]);
        const pz = toPx(pl.center[1]);
        const col =
          pl.status === 'open_tender'
            ? '#f59e0b'
            : pl.ownerId
              ? companies[pl.ownerId].accentColor
              : '#94a3b8';
        ctx.fillStyle = col;
        ctx.fillRect(px - 6, pz - 6, 12, 12);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(px - 6, pz - 6, 12, 12);
      }

      // Player/SUV directional arrow
      const cx = toPx(ax);
      const cz = toPx(az);
      ctx.save();
      ctx.translate(cx, cz);
      ctx.rotate(-aYaw + Math.PI);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(4.5, 5);
      ctx.lineTo(-4.5, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const rawDt = (now - lastTimeMs) / 1000;
      lastTimeMs = now;
      const dt = Math.min(rawDt, 0.05);
      elapsedSec += dt;

      const phase = gamePhaseRef.current;
      const st = cityStateRef.current;

      // Refresh AABB colliders only when plot construction states change
      const sig = st.plots.map((p) => `${p.status}:${p.constructionPct >= 15 ? 1 : 0}`).join('|');
      if (sig !== collidersSig) {
        collidersSig = sig;
        collidersCache = buildCityColliders(st.plots);
      }
      const boxList = collidersCache.map((c) => ({
        minX: c.minX,
        maxX: c.maxX,
        minZ: c.minZ,
        maxZ: c.maxZ,
        kind: 'wall' as const,
      }));

      const p = physRef.current;

      if (phase === 'playing' && !modalOpenRef.current) {
        // 1. Traffic & Pedestrians always animate in active city
        stepCityTrafficAndPedestrians(world, dt);

        // 2. Player / SUV controls
        const fwd =
          (p.keys.has('KeyW') || p.keys.has('ArrowUp') || p.touch.up ? 1 : 0) -
          (p.keys.has('KeyS') || p.keys.has('ArrowDown') || p.touch.down ? 1 : 0);
        const turn =
          (p.keys.has('KeyA') || p.keys.has('ArrowLeft') || p.touch.left ? 1 : 0) -
          (p.keys.has('KeyD') || p.keys.has('ArrowRight') || p.touch.right ? 1 : 0);
        const sprint = p.keys.has('ShiftLeft') || p.keys.has('ShiftRight');

        if (inVehicleRef.current) {
          const accel = fwd > 0 ? 19 : fwd < 0 ? -14 : 0;
          if (accel !== 0) {
            p.sSpeed = Math.max(-11, Math.min(20, p.sSpeed + accel * dt));
          } else {
            p.sSpeed *= Math.exp(-3.4 * dt);
            if (Math.abs(p.sSpeed) < 0.08) p.sSpeed = 0;
          }

          const steerFactor = Math.min(1, Math.abs(p.sSpeed) / 3.5);
          const steerDir = p.sSpeed >= -0.05 ? 1 : -1;
          p.sYaw += turn * 2.15 * steerFactor * steerDir * dt;

          const nx = p.sx + Math.sin(p.sYaw) * p.sSpeed * dt;
          const nz = p.sz + Math.cos(p.sYaw) * p.sSpeed * dt;
          const resolved = resolveWalkCollision(nx, nz, p.sx, p.sz, 1.45, boxList, bounds);
          p.sx = resolved.x;
          p.sz = resolved.z;
          p.px = p.sx;
          p.pz = p.sz;

          // Smooth camera auto-align behind vehicle when steering
          if (Math.abs(p.sSpeed) > 2.2) {
            const diff = Math.atan2(Math.sin(p.sYaw - p.camYaw), Math.cos(p.sYaw - p.camYaw));
            p.camYaw += diff * (1 - Math.exp(-3.2 * dt));
          }

          // Animate wheels + front axle steering
          for (const w of world.suvRig.wheels) {
            w.rotation.x += p.sSpeed * dt * 2.4;
          }
          for (const fp of world.suvRig.frontPivots) {
            fp.rotation.y = turn * 0.36;
          }
        } else {
          // On foot third-person movement relative to camera yaw
          const moveSpeed = sprint ? 7.8 : 4.6;
          const moveX = Math.sin(p.camYaw) * fwd + Math.cos(p.camYaw) * turn;
          const moveZ = Math.cos(p.camYaw) * fwd - Math.sin(p.camYaw) * turn;
          const mag = Math.hypot(moveX, moveZ);

          if (mag > 0.01) {
            const vx = (moveX / mag) * moveSpeed;
            const vz = (moveZ / mag) * moveSpeed;
            const resolved = resolveWalkCollision(
              p.px + vx * dt,
              p.pz + vz * dt,
              p.px,
              p.pz,
              0.46,
              boxList,
              bounds
            );
            p.px = resolved.x;
            p.pz = resolved.z;

            const targetYaw = Math.atan2(vx, vz);
            const diff = Math.atan2(Math.sin(targetYaw - p.pYaw), Math.cos(targetYaw - p.pYaw));
            p.pYaw += diff * (1 - Math.exp(-12 * dt));
            p.walkCycle += dt * (sprint ? 12.5 : 8.2);
          } else {
            p.walkCycle *= Math.exp(-10 * dt);
          }

          const swing = mag > 0.01 ? Math.sin(p.walkCycle) * 0.62 : 0;
          world.playerRig.leftLeg.rotation.x = swing;
          world.playerRig.rightLeg.rotation.x = -swing;
          world.playerRig.leftArm.rotation.x = -swing * 0.7;
          world.playerRig.rightArm.rotation.x = swing * 0.45;
        }

        // 3. Advance world construction & AI rival tender countdowns (committed at ~4Hz to React)
        simAccumSec += dt;
        if (simAccumSec >= 0.25) {
          const stepDt = simAccumSec;
          simAccumSec = 0;
          setCityState((prev) => advanceCityWorldSimulation(prev, stepDt));
        }

        // 4. Periodic HUD state & minimap updates (~6Hz, only updating React state on change)
        uiSyncAccumSec += dt;
        if (uiSyncAccumSec >= 0.16) {
          uiSyncAccumSec = 0;
          const ax = inVehicleRef.current ? p.sx : p.px;
          const az = inVehicleRef.current ? p.sz : p.pz;
          const nextSpeed = inVehicleRef.current ? Math.round(Math.abs(p.sSpeed) * 3.6) : 0;
          if (nextSpeed !== lastSpeedHud) {
            lastSpeedHud = nextSpeed;
            setSpeedKmh(nextSpeed);
          }
          const nextNearVeh = (p.px - p.sx) ** 2 + (p.pz - p.sz) ** 2 <= 24;
          if (nextNearVeh !== lastNearVehHud) {
            lastNearVehHud = nextNearVeh;
            setNearVehicle(nextNearVeh);
          }

          let bestPlot: string | null = null;
          let bestDist = 17.5;
          for (const pl of st.plots) {
            const d = Math.hypot(pl.center[0] - ax, pl.center[1] - az);
            if (d < bestDist) {
              bestDist = d;
              bestPlot = pl.id;
            }
          }
          if (bestPlot !== lastNearPlotHud) {
            lastNearPlotHud = bestPlot;
            setNearbyPlotId(bestPlot);
          }
          drawMinimap(st.plots, st.companies, ax, az, inVehicleRef.current ? p.sYaw : p.pYaw);
        }
      } else if (phase === 'title') {
        // Gentle scenic sweep on title screen over Anna Salai + Tambaram station
        stepCityTrafficAndPedestrians(world, dt * 0.6);
      }

      const overlayActive = phase === 'paused' || phase === 'gameover' || modalOpenRef.current;
      if (isSoftwareGl && overlayActive && renderedFrozenOverlay) {
        timerHandle = afterDraw(tick);
        return;
      }
      renderedFrozenOverlay = overlayActive;

      // Sync actor mesh transforms every frame
      world.playerRig.group.visible = !inVehicleRef.current;
      world.playerRig.group.position.set(p.px, 0, p.pz);
      world.playerRig.group.rotation.y = p.pYaw;

      world.suvRig.group.position.set(p.sx, 0, p.sz);
      world.suvRig.group.rotation.y = p.sYaw;

      syncPlotVisuals(world.plotHandles, st.plots, st.companies, elapsedSec);

      // Smooth GTA-style 3rd-person follow camera (damped)
      const focusX = inVehicleRef.current ? p.sx : p.px;
      const focusZ = inVehicleRef.current ? p.sz : p.pz;
      const focusY = inVehicleRef.current ? 1.55 : 1.45;
      const followDist = inVehicleRef.current ? Math.max(9.5, p.camDist) : Math.min(11, p.camDist * 0.72);

      if (phase === 'title') {
        const orbit = elapsedSec * 0.14 + 0.55;
        camTarget.set(-8, 2.2, 4);
        camDesired.set(-8 + Math.sin(orbit) * 34, 16, 4 + Math.cos(orbit) * 34);
      } else {
        camTarget.set(focusX, focusY, focusZ);
        const horiz = Math.cos(p.camPitch) * followDist;
        camDesired.set(
          focusX - Math.sin(p.camYaw) * horiz,
          focusY + Math.sin(p.camPitch) * followDist + 1.1,
          focusZ - Math.cos(p.camYaw) * horiz
        );
      }

      const camSmooth = 1 - Math.exp(-9 * dt);
      camera.position.lerp(camDesired, camSmooth);
      camera.lookAt(camTarget);

      renderer.render(scene, camera);
      timerHandle = afterDraw(tick);
    };

    // Draw initial minimap frame right away
    drawMinimap(
      cityStateRef.current.plots,
      cityStateRef.current.companies,
      physRef.current.px,
      physRef.current.pz,
      physRef.current.pYaw
    );
    timerHandle = afterDraw(tick);

    return () => {
      disposed = true;
      if (isSoftwareGl) window.clearTimeout(timerHandle);
      else window.cancelAnimationFrame(timerHandle);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      world.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const leaderboard = useMemo(
    () => getLeaderboard(cityState.companies, cityState.plots),
    [cityState.companies, cityState.plots]
  );
  const playerProfile = cityState.companies.PLAYER;
  const playerRank = leaderboard.find((l) => l.company.id === 'PLAYER')?.rank ?? 1;
  const nearbyPlot = useMemo(
    () => cityState.plots.find((pl) => pl.id === nearbyPlotId) ?? null,
    [cityState.plots, nearbyPlotId]
  );
  const activeModalPlot = useMemo(
    () => cityState.plots.find((pl) => pl.id === activeModalPlotId) ?? null,
    [cityState.plots, activeModalPlotId]
  );

  const setTouchDir = (dir: 'up' | 'down' | 'left' | 'right', pressed: boolean) => {
    physRef.current.touch[dir] = pressed;
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950 select-none">
      {/* Isolated WebGL Canvas Mount */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Playing Corner HUD (Zero backdrop-filter, >=85% unobstructed center) */}
      {gamePhase === 'playing' && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-3.5">
          {/* Top Perimeter Row */}
          <div className="flex items-start justify-between gap-1.5 sm:gap-2">
            {/* Top-Left: Company Treasury, Rank & Speed */}
            <div className="pointer-events-auto min-w-0 max-w-[208px] sm:max-w-sm rounded-lg border border-slate-700 bg-slate-900/92 px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs text-slate-100 shadow-lg">
              <div className="flex flex-wrap items-center gap-x-2 sm:gap-x-3 gap-y-1">
                <span className="font-bold text-white truncate">{playerProfile.shortName}</span>
                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 font-bold tabular-nums text-[10px] sm:text-xs">
                  #{playerRank}/4
                </span>
                <span className="font-mono text-slate-300 tabular-nums text-[10px] sm:text-xs">D{cityState.day}</span>
                <div className="flex items-center gap-0.5 ml-auto">
                  {([1, 2, 5] as const).map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => {
                        cityAudio.playClick();
                        setCityState((prev) => ({ ...prev, simSpeed: sp }));
                      }}
                      className={`px-1 sm:px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        cityState.simSpeed === sp
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-x-2 sm:gap-x-3 gap-y-0.5 font-mono tabular-nums text-[10px] sm:text-[11px]">
                <span>
                  <strong className={playerProfile.cashInr < 0 ? 'text-rose-400' : 'text-emerald-300'}>
                    {formatInrCompact(playerProfile.cashInr)}
                  </strong>
                </span>
                <span>
                  Rep <strong className="text-sky-300">{playerProfile.reputation}</strong>
                </span>
                <span>
                  <strong className="text-amber-300">{playerProfile.activeCount}</strong> act ·{' '}
                  <strong className="text-white">{playerProfile.completedCount}/6</strong>
                </span>
              </div>

              {cityState.eventLog[0] && (
                <div className="hidden sm:block mt-1 pt-1 border-t border-slate-800 text-[10px] text-amber-200 truncate max-w-[330px]">
                  {cityState.eventLog[0]}
                </div>
              )}
            </div>

            {/* Top-Right: Minimap + Compact Utility Controls */}
            <div className="pointer-events-auto flex flex-col items-end gap-1.5 shrink-0">
              <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/92 p-1 shadow-lg">
                <button
                  type="button"
                  data-testid="rivals-dashboard-toggle-btn"
                  onClick={() => {
                    cityAudio.playClick();
                    setRivalsDashboardOpen(true);
                    setLeaderboardOpen(false);
                  }}
                  className={`flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded text-[11px] font-semibold ${
                    rivalsDashboardOpen ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-sky-200 hover:bg-slate-700'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span className="hidden xs:inline sm:inline">AI Rivals</span>
                </button>
                <button
                  type="button"
                  data-testid="league-toggle-btn"
                  onClick={() => {
                    cityAudio.playClick();
                    setLeaderboardOpen((v) => !v);
                  }}
                  className={`flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded text-[11px] font-semibold ${
                    leaderboardOpen ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <Trophy className="w-3.5 h-3.5" />
                  <span className="hidden xs:inline sm:inline">League</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = !muted;
                    cityAudio.setMuted(next);
                    setMuted(next);
                  }}
                  aria-label="Toggle sound"
                  className="p-1.5 rounded bg-slate-800 text-slate-200 hover:bg-slate-700"
                >
                  {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => setGamePhase('paused')}
                  aria-label="Pause game"
                  className="p-1.5 rounded bg-slate-800 text-slate-200 hover:bg-slate-700"
                >
                  <Pause className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onExitToBim}
                  aria-label="Exit to BIM Studio"
                  className="flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded bg-blue-600 hover:bg-blue-500 text-[11px] font-bold text-white"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">BIM Studio</span>
                </button>
              </div>

              <div className="rounded-lg border border-slate-700 bg-slate-900/95 p-1 shadow-lg">
                <canvas
                  ref={minimapRef}
                  width={116}
                  height={116}
                  className="rounded block w-[74px] h-[74px] sm:w-[116px] sm:h-[116px]"
                />
              </div>

              {/* Optional Collapsible AI Rivals League & City Tenders Drawer */}
              {leaderboardOpen && (
                <div className="fixed inset-x-3 top-28 sm:static sm:inset-auto sm:w-76 max-h-[58vh] overflow-y-auto rounded-lg border border-slate-700 bg-slate-900/96 p-2.5 text-xs text-slate-100 shadow-xl space-y-2.5 z-20">
                  <div>
                    <div className="font-bold text-amber-300 mb-1.5 flex items-center justify-between">
                      <span>Competitive AI Builders League</span>
                      <button
                        type="button"
                        onClick={() => {
                          setLeaderboardOpen(false);
                          setRivalsDashboardOpen(true);
                        }}
                        className="text-[10px] font-semibold text-sky-300 hover:underline"
                      >
                        Full AI Telemetry →
                      </button>
                    </div>
                    <div className="space-y-1">
                      {leaderboard.map((row) => (
                        <div
                          key={row.company.id}
                          className={`flex items-center justify-between rounded px-2 py-1 ${
                            row.company.id === 'PLAYER' ? 'bg-blue-950/60 border border-blue-500/40' : 'bg-slate-800/70'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 truncate">
                            <span className="font-mono text-slate-400">#{row.rank}</span>
                            <span
                              className="w-2.5 h-2.5 rounded-sm shrink-0"
                              style={{ backgroundColor: row.company.accentColor }}
                            />
                            <span className="font-semibold truncate">{row.company.shortName}</span>
                          </div>
                          <div className="font-mono text-[11px] tabular-nums text-right">
                            <span className="text-emerald-300">{row.company.completedCount} done</span>
                            <span className="text-slate-400 ml-1.5">Rep {row.company.reputation}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-slate-800 pt-2">
                    <div className="font-bold text-sky-300 mb-1.5">City Tender Plots (Click to Bid / Negotiate)</div>
                    <div className="space-y-1">
                      {cityState.plots.map((pl) => {
                        const owner = pl.ownerId ? cityState.companies[pl.ownerId] : null;
                        const topAi = pl.status === 'open_tender' ? (pl.liveAiBids ?? []).find((b) => !b.withdrawn) : null;
                        const topAiComp = topAi ? cityState.companies[topAi.companyId] : null;
                        return (
                          <button
                            key={pl.id}
                            type="button"
                            data-testid={`plot-row-${pl.id}`}
                            onClick={() => openPlotConsole(pl.id)}
                            className="w-full text-left flex items-center justify-between rounded px-2 py-1.5 bg-slate-800/70 hover:bg-slate-700/90 border border-slate-700/70 transition-colors"
                          >
                            <div className="truncate pr-2">
                              <div className="font-semibold text-white truncate">{pl.name}</div>
                              <div className="text-[10px] text-slate-400 truncate">
                                {topAi && topAiComp
                                  ? `${pl.district} · Lead: ${topAiComp.shortName} (${formatInrCompact(topAi.bidAmountInr)})`
                                  : pl.district}
                              </div>
                            </div>
                            <span
                              className="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 tabular-nums"
                              style={{
                                backgroundColor:
                                  pl.status === 'open_tender'
                                    ? 'rgba(245, 158, 11, 0.2)'
                                    : `${owner?.accentColor ?? '#64748b'}33`,
                                color:
                                  pl.status === 'open_tender'
                                    ? '#fcd34d'
                                    : '#f8fafc',
                              }}
                            >
                              {pl.status === 'open_tender'
                                ? `Open ${Math.ceil(pl.tenderTimerSec)}s`
                                : `${owner?.shortName ?? ''} ${Math.round(pl.constructionPct)}%`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Bottom Perimeter Row: Contextual Action Prompt + Mobile Touch Controls */}
          <div className="flex items-end justify-between gap-2">
            {/* Mobile Touch D-Pad (shown on touch/narrow viewports) */}
            <div className="pointer-events-auto sm:hidden grid grid-cols-3 gap-1 w-28">
              <div />
              <button
                type="button"
                aria-label="Move forward"
                onPointerDown={() => setTouchDir('up', true)}
                onPointerUp={() => setTouchDir('up', false)}
                onPointerLeave={() => setTouchDir('up', false)}
                className="h-9 rounded bg-slate-900/85 border border-slate-600 flex items-center justify-center text-white active:bg-blue-600"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
              <div />
              <button
                type="button"
                aria-label="Turn left"
                onPointerDown={() => setTouchDir('left', true)}
                onPointerUp={() => setTouchDir('left', false)}
                onPointerLeave={() => setTouchDir('left', false)}
                className="h-9 rounded bg-slate-900/85 border border-slate-600 flex items-center justify-center text-white active:bg-blue-600"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Move backward"
                onPointerDown={() => setTouchDir('down', true)}
                onPointerUp={() => setTouchDir('down', false)}
                onPointerLeave={() => setTouchDir('down', false)}
                className="h-9 rounded bg-slate-900/85 border border-slate-600 flex items-center justify-center text-white active:bg-blue-600"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Turn right"
                onPointerDown={() => setTouchDir('right', true)}
                onPointerUp={() => setTouchDir('right', false)}
                onPointerLeave={() => setTouchDir('right', false)}
                className="h-9 rounded bg-slate-900/85 border border-slate-600 flex items-center justify-center text-white active:bg-blue-600"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* Bottom-Center Contextual Prompt Pill */}
            <div className="pointer-events-auto mx-auto flex flex-wrap items-center justify-center gap-2">
              {nearbyPlot && (
                <button
                  type="button"
                  data-testid="open-nearby-tender-btn"
                  onClick={() => openPlotConsole(nearbyPlot.id)}
                  className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-lg border border-amber-300"
                >
                  [E] {nearbyPlot.status === 'open_tender' ? `Bid Tender: ${nearbyPlot.name}` : `Inspect: ${nearbyPlot.name}`}
                </button>
              )}

              {(inVehicle || nearVehicle) && (
                <button
                  type="button"
                  data-testid="toggle-suv-btn"
                  onClick={() => toggleVehicleRef.current()}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900/92 hover:bg-slate-800 text-white font-semibold text-xs border border-slate-600 shadow-lg tabular-nums"
                >
                  <Car className="w-4 h-4 text-sky-400" />
                  {inVehicle ? `${speedKmh} km/h · [F] Exit SUV` : '[F] Drive Contractor SUV'}
                </button>
              )}
            </div>

            <div className="hidden sm:block text-[10px] font-medium text-slate-200 bg-slate-900/80 border border-slate-700 rounded px-2 py-1">
              WASD Move · F Drive SUV · E Bid Plot · Drag Orbit
            </div>
          </div>
        </div>
      )}

      {/* Title Screen Overlay */}
      {gamePhase === 'title' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/65 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl">
            <div className="flex items-center gap-3">
              {/* Custom Inline SVG Emblem Crest */}
              <svg width="54" height="54" viewBox="0 0 64 64" className="shrink-0">
                <rect x="4" y="4" width="56" height="56" rx="14" fill="#1e293b" stroke="#f59e0b" strokeWidth="3" />
                <path d="M14 48V28L32 16L50 28V48H38V34H26V48H14Z" fill="#f59e0b" />
                <path d="M24 22H40L44 12H20L24 22Z" fill="#38bdf8" />
              </svg>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
                  Tamil Nadu Open-World Enterprise Sim
                </div>
                <h1 className="text-2xl font-extrabold text-white tracking-tight">
                  Namma Infra Empire
                </h1>
              </div>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-300">
              Explore Tambaram, Pondy Bazaar, Guindy &amp; Sriperumbudur on foot or in your Contractor SUV. Outbid rival AI builders <strong className="text-amber-300">Chola Infra</strong>, <strong className="text-sky-300">Pallava Engineering</strong>, and <strong className="text-emerald-300">Kongu Works</strong> in live multi-round QCBS tenders and construct multiple buildings simultaneously.
            </p>

            <div className="mt-4">
              <label htmlFor="player-firm-input" className="block text-[11px] font-semibold text-slate-300 mb-1">
                Your Construction Company Name
              </label>
              <input
                id="player-firm-input"
                type="text"
                value={companyNameInput}
                onChange={(e) => setCompanyNameInput(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 text-[11px] text-slate-300">
              <div className="rounded-lg bg-slate-800/80 border border-slate-700 p-2">
                <strong className="text-white block">WASD / Arrows</strong>
                Walk or Drive SUV
              </div>
              <div className="rounded-lg bg-slate-800/80 border border-slate-700 p-2">
                <strong className="text-white block">F / E Keys</strong>
                Enter SUV · Bid Plot
              </div>
              <div className="rounded-lg bg-slate-800/80 border border-slate-700 p-2">
                <strong className="text-white block">3 AI Rivals</strong>
                Live Counter-Bidding
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={onExitToBim}
                className="px-3.5 py-2.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
              >
                Back to BIM Studio
              </button>
              <button
                type="button"
                data-start="true"
                onClick={handleStartFromTitle}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-sm font-extrabold text-slate-950 shadow-lg"
              >
                <Play className="w-4 h-4 fill-current" />
                Enter City
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {gamePhase === 'paused' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4">
          <div className="w-full max-w-sm rounded-xl border border-slate-700 bg-slate-900 p-5 text-slate-100 shadow-2xl text-center">
            <h2 className="text-xl font-extrabold text-white">Game Paused</h2>
            <p className="mt-1 text-xs text-slate-400">
              {playerProfile.name} · Day {cityState.day} · Cash {formatInrCompact(playerProfile.cashInr)}
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setGamePhase('playing')}
                className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-extrabold text-slate-950"
              >
                Resume City
              </button>
              <button
                type="button"
                onClick={handleRestartCampaign}
                className="w-full py-2.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restart Campaign
              </button>
              <button
                type="button"
                onClick={onExitToBim}
                className="w-full py-2.5 rounded-lg border border-blue-500/40 bg-blue-950/60 hover:bg-blue-900/70 text-xs font-semibold text-blue-200"
              >
                Return to BIM Studio
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Victory / Defeat Modal */}
      {gamePhase === 'gameover' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl">
            <div className={`inline-block px-2.5 py-1 rounded text-[11px] font-bold uppercase ${
              cityState.gameOutcome === 'victory'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
            }`}>
              {cityState.gameOutcome === 'victory' ? 'Market Dominance Achieved' : 'Enterprise Campaign Ended'}
            </div>
            <h2 className="mt-2 text-2xl font-extrabold text-white">
              {cityState.gameOutcome === 'victory' ? 'Chennai Construction Champion!' : 'Outbid in the City League'}
            </h2>
            <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
              {cityState.outcomeReason}
            </p>

            <div className="mt-4 space-y-1.5 rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs">
              {leaderboard.map((row) => (
                <div key={row.company.id} className="flex items-center justify-between">
                  <span className="font-semibold">
                    #{row.rank} {row.company.name}
                  </span>
                  <span className="font-mono tabular-nums text-amber-300">
                    {row.company.completedCount} Sites · {formatInrCompact(row.company.netProfitInr)}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onExitToBim}
                className="px-4 py-2 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
              >
                BIM Studio
              </button>
              <button
                type="button"
                onClick={handleRestartCampaign}
                className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-extrabold text-slate-950"
              >
                Play Again
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive E-Tender Bidding, Negotiation & Site Modal */}
      <TenderBiddingModal
        plot={activeModalPlot}
        companies={cityState.companies}
        auction={activeAuction}
        onClose={() => {
          setActiveModalPlotId(null);
          setActiveAuction(null);
        }}
        onStepBid={(margin, days, finalizeNow) => {
          if (!activeAuction) return;
          cityAudio.playClick();
          const next = stepAuctionWithPlayerBid(cityState, activeAuction, margin, days, finalizeNow);
          setActiveAuction(next);
          if (next.resolvedWinnerId === 'PLAYER') cityAudio.playTenderWin();
          else if (next.resolvedWinnerId) cityAudio.playAlert();
        }}
        onEnterNegotiation={() => {
          if (!activeAuction) return;
          cityAudio.playClick();
          setActiveAuction((prev) => (prev ? enterAuctionNegotiation(cityState, prev) : null));
        }}
        onSubmitNegotiation={(margin, days, concessions, finalizeNow) => {
          if (!activeAuction) return;
          cityAudio.playClick();
          const next = submitNegotiationCounterOffer(cityState, activeAuction, {
            marginPct: margin,
            proposedDays: days,
            concessions,
            finalizeNow,
          });
          setActiveAuction(next);
          if (next.resolvedWinnerId === 'PLAYER') cityAudio.playTenderWin();
          else if (next.resolvedWinnerId) cityAudio.playAlert();
        }}
        onClaimAward={() => {
          if (!activeAuction || !activeAuction.resolvedWinnerId) return;
          const winnerId = activeAuction.resolvedWinnerId;
          const winBid = activeAuction.bids.find((b) => b.companyId === winnerId);
          setCityState((prev) =>
            applyAwardToCityState(
              prev,
              activeAuction.plotId,
              winnerId,
              winBid?.bidAmountInr ?? prev.plots.find((p) => p.id === activeAuction.plotId)?.baseCostInr ?? 50_00_000,
              winBid?.proposedDays ?? 95,
              activeAuction.bids
            )
          );
          if (winnerId === 'PLAYER') cityAudio.playTenderWin();
          setActiveModalPlotId(null);
          setActiveAuction(null);
        }}
        onOpenInBim={(presetId, plotName) => {
          setActiveModalPlotId(null);
          setActiveAuction(null);
          onOpenPlotInBim(presetId, plotName);
        }}
      />

      {/* Rival AI Contractors Financial Health, Portfolio & Live Bidding Telemetry Dashboard */}
      <RivalCompaniesDashboard
        open={rivalsDashboardOpen}
        day={cityState.day}
        companies={cityState.companies}
        plots={cityState.plots}
        onClose={() => setRivalsDashboardOpen(false)}
        onInspectPlotTender={(plotId) => {
          setRivalsDashboardOpen(false);
          openPlotConsole(plotId);
        }}
      />
    </div>
  );
};
