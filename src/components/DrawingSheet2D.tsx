import React, { useMemo, useState } from 'react';
import type { BimElement, BimProject, UnitSystem } from '../bim/types';
import {
  extractDetailedBreakdown,
  type OpeningScheduleRow,
  type StructuralGrid,
} from '../bim/drawingAndTakeoff';
import { extractBBS, extractBOQ, extractQuantities } from '../bim/quantities';
import { buildRevisionStamp } from '../bim/eliteEngineering';
import { floorLabel, formatArea, formatLength } from '../bim/units';
import {
  getCeilingStyleMeta,
  getElevationStyleMeta,
  resolveCeilingStyle,
  resolveElevationStyle,
} from '../bim/ceilingElevationEngine';

interface DrawingSheet2DProps {
  project: BimProject;
  unitSystem: UnitSystem;
  selectedId: string | null;
  onSelectElement: (bimId: string | null) => void;
  activeFloor: number;
  onChangeFloor: (f: number) => void;
}

type SheetKind =
  | 'plan'
  | 'structure'
  | 'elevation'
  | 'stair'
  | 'ceiling'
  | 'section'
  | 'schedules';

type ElevationSide = 'south' | 'north' | 'west' | 'east';

const ELEVATION_SIDE_META: Record<
  ElevationSide,
  { label: string; dwg: string; title: string }
> = {
  south: { label: 'Front (South)', dwg: 'A-201', title: 'Front South Elevation (+Z View)' },
  north: { label: 'Rear (North)', dwg: 'A-202', title: 'Rear North Elevation (-Z View)' },
  west: { label: 'Left (West)', dwg: 'A-203', title: 'Left West Side Elevation (-X View)' },
  east: { label: 'Right (East)', dwg: 'A-204', title: 'Right East Side Elevation (+X View)' },
};

function buildCurvedPlanPath(
  el: BimElement,
  toX: (m: number) => number,
  toY: (m: number) => number,
  closed = true
): string {
  const w = el.dimensions[0];
  const d = el.dimensions[2];
  const cos = Math.cos(el.rotationY || 0);
  const sin = Math.sin(el.rotationY || 0);
  const mapPt = (lx: number, lz: number) => {
    const wx = el.position[0] + lx * cos + lz * sin;
    const wz = el.position[2] - lx * sin + lz * cos;
    return `${toX(wx).toFixed(1)},${toY(wz).toFixed(1)}`;
  };
  const steps = 12;
  const frontPts: string[] = [];
  const backPts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const lx = (t - 0.5) * w;
    const bow = Math.sin(t * Math.PI);
    const outerZ = -d * 0.5 + bow * d;
    const innerZ = -d * 0.5 + bow * Math.max(0, d - 0.18);
    frontPts.push(mapPt(lx, outerZ));
    backPts.push(mapPt(lx, closed ? -d * 0.5 : innerZ));
  }
  return `M ${frontPts.join(' L ')} L ${backPts.reverse().join(' L ')} Z`;
}

export const DrawingSheet2D: React.FC<DrawingSheet2DProps> = ({
  project,
  unitSystem,
  selectedId,
  onSelectElement,
  activeFloor,
  onChangeFloor,
}) => {
  const [sheet, setSheet] = useState<SheetKind>('plan');
  const [elevationSide, setElevationSide] = useState<ElevationSide>('south');
  const [showMepOverlay, setShowMepOverlay] = useState(true);
  const [showDims, setShowDims] = useState(true);
  const [showGrid, setShowGrid] = useState(true);

  const bbs = useMemo(() => extractBBS(project), [project]);
  const revStamp = useMemo(() => {
    const qty = extractQuantities(project, 'metric');
    const boq = extractBOQ(project, qty);
    const total = boq.reduce((s, b) => s + b.amountInr, 0);
    return buildRevisionStamp(project, total);
  }, [project]);
  const breakdown = useMemo(
    () => extractDetailedBreakdown(project, unitSystem, bbs),
    [project, unitSystem, bbs]
  );
  const grid: StructuralGrid = breakdown.grid;

  const svgW = 920;
  const svgH = 660;
  const pxPerM = Math.min(
    25,
    (svgW - 240) / Math.max(8, project.spec.plotWidthM),
    (svgH - 220) / Math.max(10, project.spec.plotLengthM)
  );
  const cx = svgW / 2;
  const cy = svgH / 2 - 6;

  const plotW = project.spec.plotWidthM * pxPerM;
  const plotL = project.spec.plotLengthM * pxPerM;

  const toX = (m: number) => cx + m * pxPerM;
  const toY = (m: number) => cy + m * pxPerM;

  const effectiveFloor =
    sheet === 'structure'
      ? activeFloor
      : activeFloor < 0 || activeFloor === 99
        ? 0
        : activeFloor;

  const floorEls = project.elements.filter((e) => e.floorLevel === effectiveFloor);
  const floorRooms = project.rooms.filter((r) => r.floorLevel === effectiveFloor);

  const habitableFloors = Array.from({ length: project.spec.floorsCount }, (_, i) => i);
  const structureFloors = [-1, ...habitableFloors, ...(project.spec.includeTerrace ? [99] : [])];

  const renderPlanGridsAndDims = (showPlotBox = true) => {
    const plotLeft = cx - plotW / 2;
    const plotRight = cx + plotW / 2;
    const plotTop = cy - plotL / 2;
    const plotBot = cy + plotL / 2;
    const topGridY = plotTop - 22;
    const botGridY = plotBot + 22;
    const leftGridX = plotLeft - 24;
    const rightGridX = plotRight + 24;

    return (
      <>
        {showPlotBox && (
          <rect
            x={plotLeft}
            y={plotTop}
            width={plotW}
            height={plotL}
            fill="#F8FAFC"
            stroke="#475569"
            strokeWidth="1.3"
            strokeDasharray="6 3"
          />
        )}

        {/* Structural Axis Grid Lines & Bubbles (Auto-staggered to prevent touching) */}
        {showGrid && (
          <g aria-label="Structural grid lines and bubbles">
            {(() => {
              let lastGx = -Infinity;
              let xTier = 0;
              return grid.xLines.map((gl) => {
                const gx = toX(gl.coordM);
                if (gx - lastGx < 21) {
                  xTier = xTier === 0 ? 1 : 0;
                } else {
                  xTier = 0;
                }
                lastGx = gx;
                const topCy = topGridY - xTier * 15;
                const botCy = botGridY + xTier * 15;
                return (
                  <g key={`gx-${gl.label}`}>
                    <line
                      x1={gx}
                      y1={topGridY + 9}
                      x2={gx}
                      y2={botGridY - 9}
                      stroke="#DC2626"
                      strokeOpacity={0.38}
                      strokeWidth="0.75"
                      strokeDasharray="6 3 1.5 3"
                    />
                    {xTier > 0 && (
                      <>
                        <line x1={gx} y1={topGridY + 9} x2={gx} y2={topCy + 8.5} stroke="#DC2626" strokeOpacity={0.65} strokeWidth="0.85" />
                        <line x1={gx} y1={botGridY - 9} x2={gx} y2={botCy - 8.5} stroke="#DC2626" strokeOpacity={0.65} strokeWidth="0.85" />
                      </>
                    )}
                    <circle cx={gx} cy={topCy} r={8} fill="#FEF2F2" stroke="#DC2626" strokeWidth="1.1" />
                    <text x={gx} y={topCy + 3} textAnchor="middle" fontSize="8.2" fontWeight="700" fill="#991B1B">
                      {gl.label}
                    </text>
                    <circle cx={gx} cy={botCy} r={8} fill="#FEF2F2" stroke="#DC2626" strokeWidth="1.1" />
                    <text x={gx} y={botCy + 3} textAnchor="middle" fontSize="8.2" fontWeight="700" fill="#991B1B">
                      {gl.label}
                    </text>
                  </g>
                );
              });
            })()}

            {(() => {
              let lastGy = -Infinity;
              let zTier = 0;
              return grid.zLines.map((gl) => {
                const gy = toY(gl.coordM);
                if (gy - lastGy < 21) {
                  zTier = zTier === 0 ? 1 : 0;
                } else {
                  zTier = 0;
                }
                lastGy = gy;
                const leftCx = leftGridX - zTier * 15;
                const rightCx = rightGridX + zTier * 15;
                return (
                  <g key={`gz-${gl.label}`}>
                    <line
                      x1={leftGridX + 9}
                      y1={gy}
                      x2={rightGridX - 9}
                      y2={gy}
                      stroke="#DC2626"
                      strokeOpacity={0.38}
                      strokeWidth="0.75"
                      strokeDasharray="6 3 1.5 3"
                    />
                    {zTier > 0 && (
                      <>
                        <line x1={leftGridX + 9} y1={gy} x2={leftCx + 8.5} y2={gy} stroke="#DC2626" strokeOpacity={0.65} strokeWidth="0.85" />
                        <line x1={rightGridX - 9} y1={gy} x2={rightCx - 8.5} y2={gy} stroke="#DC2626" strokeOpacity={0.65} strokeWidth="0.85" />
                      </>
                    )}
                    <circle cx={leftCx} cy={gy} r={8} fill="#FEF2F2" stroke="#DC2626" strokeWidth="1.1" />
                    <text x={leftCx} y={gy + 3} textAnchor="middle" fontSize="8.2" fontWeight="700" fill="#991B1B">
                      {gl.label}
                    </text>
                    <circle cx={rightCx} cy={gy} r={8} fill="#FEF2F2" stroke="#DC2626" strokeWidth="1.1" />
                    <text x={rightCx} y={gy + 3} textAnchor="middle" fontSize="8.2" fontWeight="700" fill="#991B1B">
                      {gl.label}
                    </text>
                  </g>
                );
              });
            })()}
          </g>
        )}

        {/* Dimension Chains (Bay-to-Bay Grid Dimensions + Overall Plot Dimensions) */}
        {showDims && (
          <g stroke="#2563EB" fill="#1E40AF" fontSize="8.2" fontFamily="IBM Plex Mono, monospace">
            {/* Bay X dimensions (narrow bays automatically step above to stay clear of neighbors) */}
            {grid.xLines.length >= 2 &&
              grid.xLines.slice(0, -1).map((gl, i) => {
                const next = grid.xLines[i + 1];
                const x1 = toX(gl.coordM);
                const x2 = toX(next.coordM);
                const bayPx = Math.abs(x2 - x1);
                const dy = topGridY - 26;
                const isNarrow = bayPx < 42;
                const textY = isNarrow ? dy - 12 : dy - 4;
                const spanM = Math.abs(next.coordM - gl.coordM);
                return (
                  <g key={`dimx-${i}`}>
                    <line x1={x1} y1={dy} x2={x2} y2={dy} strokeWidth="0.85" />
                    <line x1={x1} y1={dy - 4} x2={x1} y2={dy + 4} strokeWidth="0.85" />
                    <line x1={x2} y1={dy - 4} x2={x2} y2={dy + 4} strokeWidth="0.85" />
                    {isNarrow && (
                      <line x1={(x1 + x2) / 2} y1={dy} x2={(x1 + x2) / 2} y2={textY + 2} stroke="#2563EB" strokeOpacity={0.55} strokeWidth="0.7" />
                    )}
                    <text
                      x={(x1 + x2) / 2}
                      y={textY}
                      textAnchor="middle"
                      stroke="#FCFDFE"
                      strokeWidth="3"
                      paintOrder="stroke"
                      fontSize={isNarrow ? '7.5' : '8.2'}
                    >
                      {formatLength(spanM, unitSystem)}
                    </text>
                  </g>
                );
              })}

            {/* Overall Plot Width */}
            <line x1={plotLeft} y1={topGridY - 50} x2={plotRight} y2={topGridY - 50} strokeWidth="1" />
            <line x1={plotLeft} y1={topGridY - 55} x2={plotLeft} y2={topGridY - 45} strokeWidth="1" />
            <line x1={plotRight} y1={topGridY - 55} x2={plotRight} y2={topGridY - 45} strokeWidth="1" />
            <text x={cx} y={topGridY - 54} textAnchor="middle" stroke="none" fontSize="9.5" fontWeight="600">
              Plot Width: {formatLength(project.spec.plotWidthM, unitSystem)}
            </text>

            {/* Bay Z dimensions */}
            {grid.zLines.length >= 2 &&
              grid.zLines.slice(0, -1).map((gl, i) => {
                const next = grid.zLines[i + 1];
                const y1 = toY(gl.coordM);
                const y2 = toY(next.coordM);
                const bayPx = Math.abs(y2 - y1);
                const dx = rightGridX + 26;
                const isNarrow = bayPx < 42;
                const labelX = isNarrow ? dx + 19 : dx + 10;
                const spanM = Math.abs(next.coordM - gl.coordM);
                return (
                  <g key={`dimz-${i}`}>
                    <line x1={dx} y1={y1} x2={dx} y2={y2} strokeWidth="0.85" />
                    <line x1={dx - 4} y1={y1} x2={dx + 4} y2={y1} strokeWidth="0.85" />
                    <line x1={dx - 4} y1={y2} x2={dx + 4} y2={y2} strokeWidth="0.85" />
                    <text
                      x={labelX}
                      y={(y1 + y2) / 2}
                      textAnchor="middle"
                      stroke="#FCFDFE"
                      strokeWidth="3"
                      paintOrder="stroke"
                      fontSize={isNarrow ? '7.5' : '8.2'}
                      transform={`rotate(-90 ${labelX} ${(y1 + y2) / 2})`}
                    >
                      {formatLength(spanM, unitSystem)}
                    </text>
                  </g>
                );
              })}

            {/* Overall Plot Depth */}
            <line x1={rightGridX + 54} y1={plotTop} x2={rightGridX + 54} y2={plotBot} strokeWidth="1" />
            <line x1={rightGridX + 49} y1={plotTop} x2={rightGridX + 59} y2={plotTop} strokeWidth="1" />
            <line x1={rightGridX + 49} y1={plotBot} x2={rightGridX + 59} y2={plotBot} strokeWidth="1" />
            <text
              x={rightGridX + 67}
              y={cy}
              textAnchor="middle"
              stroke="none"
              fontSize="9.5"
              fontWeight="600"
              transform={`rotate(-90 ${rightGridX + 67} ${cy})`}
            >
              Plot Depth: {formatLength(project.spec.plotLengthM, unitSystem)}
            </text>
          </g>
        )}

        {/* North Arrow & Scale Bar */}
        <g transform={`translate(${svgW - 44}, 42)`}>
          <circle r="16" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1" />
          <polygon points="0,-11 4.5,5 0,2 -4.5,5" fill="#0F172A" />
          <text y="-19" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#0F172A">N</text>
        </g>
      </>
    );
  };

  const renderTitleBlock = (title: string, dwgNo: string, extraMeta: string) => (
    <g transform={`translate(14, ${svgH - 42})`}>
      <rect width={svgW - 28} height="32" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
      <text x="10" y="20" fontSize="10.5" fontWeight="700" fill="#0F172A">
        {project.spec.projectName} — {title}
      </text>
      <text
        x={svgW - 38}
        y="20"
        textAnchor="end"
        fontSize="9.2"
        fontFamily="IBM Plex Mono, monospace"
        fill="#475569"
      >
        DWG: {dwgNo} · {extraMeta} · {unitSystem.toUpperCase()}
      </text>
    </g>
  );

  const renderDoorOrWindowTag = (
    el: BimElement,
    tx: number,
    ty: number,
    op?: OpeningScheduleRow
  ) => {
    if (!op) return null;
    const sizeShort =
      unitSystem === 'imperial'
        ? `${formatLength(op.widthM, 'imperial')}×${formatLength(op.heightM, 'imperial')}`
        : `${op.widthM.toFixed(1)}×${op.heightM.toFixed(1)}m`;
    const isVert = el.dimensions[2] > el.dimensions[0];
    return (
      <g pointerEvents="none">
        <text
          x={tx}
          y={ty - (isVert ? 0 : 7)}
          textAnchor="middle"
          fontSize="6.6"
          fontWeight="700"
          fill={el.category === 'door' ? '#78350F' : el.category === 'rolling_shutter' ? '#1E293B' : '#0369A1'}
          stroke="#FFFFFF"
          strokeWidth="2.2"
          paintOrder="stroke"
        >
          {op.mark} ({sizeShort})
        </text>
      </g>
    );
  };

  const renderFloorPlan = () => {
    const walls = floorEls.filter((e) => e.category === 'wall' || e.category === 'parapet');
    const aeroconWalls = floorEls.filter((e) => e.category === 'aerocon_panel');
    const cols = floorEls.filter((e) => e.category === 'column');
    const doors = floorEls.filter((e) => e.category === 'door');
    const shutters = floorEls.filter((e) => e.category === 'rolling_shutter');
    const windows = floorEls.filter((e) => e.category === 'window');
    const stairs = floorEls.filter((e) => e.category === 'stair');
    const machines = floorEls.filter((e) => e.category === 'industrial_machine');
    const furniture = floorEls.filter(
      (e) =>
        (e.discipline === 'Interior' ||
          e.category === 'toilet' ||
          e.category === 'urinal' ||
          e.category === 'shower' ||
          e.category === 'sink' ||
          e.category === 'tap') &&
        e.category !== 'ceiling_pop'
    );
    const siteItems =
      effectiveFloor === 0
        ? project.elements.filter(
            (e) =>
              e.category === 'septic_tank' ||
              e.category === 'borewell' ||
              e.category === 'eb_meter' ||
              e.category === 'electric_motor' ||
              e.category === 'street_light' ||
              e.category === 'tree' ||
              (e.category === 'tank' && e.floorLevel === 0) ||
              (e.category === 'backfill' && (e.name.toLowerCase().includes('lawn') || e.color === '#16A34A'))
          )
        : project.elements.filter(
            (e) =>
              e.floorLevel === effectiveFloor &&
              e.category === 'backfill' &&
              (e.name.toLowerCase().includes('lawn') || e.color === '#16A34A')
          );
    const mepRoutes = project.elements.filter(
      (e) =>
        (e.floorLevel === effectiveFloor || (effectiveFloor === 0 && e.floorLevel === 0)) &&
        e.routePoints &&
        e.routePoints.length >= 2
    );
    const extItems = floorEls.filter(
      (e) => e.category === 'compound_wall' || e.category === 'gate' || e.category === 'balcony'
    );
    const nameBoards =
      effectiveFloor === 0
        ? project.elements.filter((e) => e.category === 'name_board')
        : floorEls.filter((e) => e.category === 'name_board');

    return (
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        data-testid="cad-svg-floor-plan"
        className="w-full h-full bg-[#FCFDFE] border border-slate-200 rounded"
      >
        <defs>
          <pattern id="cad-grid" width={pxPerM} height={pxPerM} patternUnits="userSpaceOnUse">
            <path d={`M ${pxPerM} 0 L 0 0 0 ${pxPerM}`} fill="none" stroke="#E2E8F0" strokeWidth="0.55" />
          </pattern>
        </defs>

        <rect width={svgW} height={svgH} fill="url(#cad-grid)" />
        {renderPlanGridsAndDims(true)}

        {/* Room Fills & Labels */}
        {floorRooms.map((rm, idx) => {
          const rx = toX(rm.x - rm.width / 2);
          const ry = toY(rm.z - rm.depth / 2);
          const rw = rm.width * pxPerM;
          const rd = rm.depth * pxPerM;
          const isVerticalStrip = rd > rw * 1.35 && rw < 95;
          const labelFontSize = rw < 55 && !isVerticalStrip ? '8' : '9.5';
          return (
            <g key={`${rm.id}-${idx}`}>
              <rect
                x={rx}
                y={ry}
                width={rw}
                height={rd}
                fill={rm.fillHex}
                fillOpacity={rm.isVoid ? 0.25 : 0.55}
                stroke={rm.isVoid ? '#94A3B8' : 'none'}
                strokeWidth={rm.isVoid ? 1 : 0}
                strokeDasharray={rm.isVoid ? '4 3' : undefined}
              />
              {rm.isVoid && (
                <>
                  <line x1={rx} y1={ry} x2={rx + rw} y2={ry + rd} stroke="#CBD5E1" strokeWidth="1" strokeDasharray="5 3" />
                  <line x1={rx + rw} y1={ry} x2={rx} y2={ry + rd} stroke="#CBD5E1" strokeWidth="1" strokeDasharray="5 3" />
                </>
              )}
              <g transform={isVerticalStrip ? `rotate(-90 ${toX(rm.x)} ${toY(rm.z)})` : undefined}>
                <text
                  x={toX(rm.x)}
                  y={toY(rm.z) - 5}
                  textAnchor="middle"
                  fontSize={labelFontSize}
                  fontWeight="600"
                  fill={rm.isVoid ? '#64748B' : '#1E293B'}
                  stroke="#FFFFFF"
                  strokeWidth="2.4"
                  paintOrder="stroke"
                >
                  {rm.name}
                </text>
                <text
                  x={toX(rm.x)}
                  y={toY(rm.z) + 7}
                  textAnchor="middle"
                  fontSize="7.5"
                  fontFamily="IBM Plex Mono, monospace"
                  fill="#475569"
                  stroke="#FFFFFF"
                  strokeWidth="2.2"
                  paintOrder="stroke"
                >
                  {formatLength(rm.width, unitSystem)}×{formatLength(rm.depth, unitSystem)} ({formatArea(rm.width * rm.depth, unitSystem)})
                </text>
              </g>
            </g>
          );
        })}

        {/* Exterior Compound, Balconies */}
        {extItems.map((el) =>
          el.shapeProfile === 'curved_arc' ? (
            <path
              key={el.bimId}
              d={buildCurvedPlanPath(el, toX, toY, true)}
              fill="#E0F2FE"
              stroke={selectedId === el.bimId ? '#2563EB' : '#0284C7'}
              strokeWidth={selectedId === el.bimId ? 2 : 1.3}
              className="cursor-pointer"
              onClick={() => onSelectElement(el.bimId)}
            />
          ) : (
            <rect
              key={el.bimId}
              x={toX(el.position[0] - el.dimensions[0] / 2)}
              y={toY(el.position[2] - el.dimensions[2] / 2)}
              width={Math.max(3, el.dimensions[0] * pxPerM)}
              height={Math.max(3, el.dimensions[2] * pxPerM)}
              fill={el.category === 'gate' ? '#334155' : el.category === 'balcony' ? '#E0F2FE' : '#94A3B8'}
              stroke={selectedId === el.bimId ? '#2563EB' : '#475569'}
              strokeWidth={selectedId === el.bimId ? 2 : 1}
              className="cursor-pointer"
              onClick={() => onSelectElement(el.bimId)}
            />
          )
        )}

        {/* Building Nameplates & Directional Signboards */}
        {nameBoards.map((nb) => {
          const nbx = toX(nb.position[0] - nb.dimensions[0] / 2);
          const nby = toY(nb.position[2] - nb.dimensions[2] / 2);
          const nbw = Math.max(24, nb.dimensions[0] * pxPerM);
          const nbh = Math.max(5, nb.dimensions[2] * pxPerM);
          const signText = (nb.notes?.split('|')[0] || nb.name).trim();
          return (
            <g key={nb.bimId} className="cursor-pointer" onClick={() => onSelectElement(nb.bimId)}>
              <rect
                x={nbx}
                y={nby}
                width={nbw}
                height={nbh}
                rx={1.5}
                fill="#0F172A"
                stroke={selectedId === nb.bimId ? '#2563EB' : nb.color || '#0284C7'}
                strokeWidth={selectedId === nb.bimId ? 2 : 1.3}
              />
              <text
                x={toX(nb.position[0])}
                y={nby + nbh + 9}
                textAnchor="middle"
                fontSize="7"
                fontWeight="700"
                fill="#0F172A"
                stroke="#FFFFFF"
                strokeWidth="2.5"
                paintOrder="stroke"
              >
                SIGN: {signText.slice(0, 32)}
              </text>
            </g>
          );
        })}

        {/* Site Utilities */}
        {siteItems.map((el) => {
          const sx = toX(el.position[0]);
          const sy = toY(el.position[2]);
          const sw = Math.max(6, el.dimensions[0] * pxPerM);
          const sd = Math.max(6, el.dimensions[2] * pxPerM);
          const stroke = selectedId === el.bimId ? '#2563EB' : '#0F766E';
          if (el.category === 'backfill') {
            return (
              <rect
                key={el.bimId}
                x={sx - sw / 2}
                y={sy - sd / 2}
                width={sw}
                height={sd}
                fill="#DCFCE7"
                fillOpacity={0.75}
                stroke={selectedId === el.bimId ? '#2563EB' : '#16A34A'}
                strokeWidth={1.1}
                strokeDasharray="3 2"
                className="cursor-pointer"
                onClick={() => onSelectElement(el.bimId)}
              />
            );
          }
          if (el.category === 'tree') {
            return (
              <g key={el.bimId} className="cursor-pointer" onClick={() => onSelectElement(el.bimId)}>
                <circle
                  cx={sx}
                  cy={sy}
                  r={Math.max(7, el.dimensions[0] * pxPerM * 0.4)}
                  fill="#DCFCE7"
                  fillOpacity={0.8}
                  stroke={selectedId === el.bimId ? '#2563EB' : '#15803D'}
                  strokeWidth={1.1}
                />
                <circle cx={sx} cy={sy} r={2} fill="#78350F" />
              </g>
            );
          }
          if (el.category === 'street_light') {
            return (
              <g key={el.bimId} className="cursor-pointer" onClick={() => onSelectElement(el.bimId)}>
                <circle cx={sx} cy={sy} r={4.5} fill="#FEF08A" stroke={selectedId === el.bimId ? '#2563EB' : '#CA8A04'} strokeWidth={1.2} />
                <text x={sx} y={sy - 6} textAnchor="middle" fontSize="6" fill="#854D0E">SL</text>
              </g>
            );
          }
          if (el.category === 'borewell') {
            return (
              <g key={el.bimId} className="cursor-pointer" onClick={() => onSelectElement(el.bimId)}>
                <rect x={sx - sw / 2} y={sy - sd / 2} width={sw} height={sd} fill="#E2E8F0" stroke={stroke} strokeWidth={1.2} rx={2} />
                <circle cx={sx} cy={sy} r={3.5} fill="#0284C7" stroke="#0F172A" strokeWidth={1} />
                <text x={sx} y={sy + sd / 2 + 7} textAnchor="middle" fontSize="6.5" fontWeight="600" fill="#0F172A">BW</text>
              </g>
            );
          }
          if (el.category === 'eb_meter') {
            return (
              <g key={el.bimId} className="cursor-pointer" onClick={() => onSelectElement(el.bimId)}>
                <rect x={sx - sw / 2} y={sy - sd / 2} width={sw} height={sd} fill="#FEF3C7" stroke={selectedId === el.bimId ? '#2563EB' : '#B45309'} strokeWidth={1.3} rx={1.5} />
                <text x={sx} y={sy + 2.5} textAnchor="middle" fontSize="6" fontWeight="700" fill="#92400E">EB</text>
              </g>
            );
          }
          if (el.category === 'electric_motor') {
            return (
              <g key={el.bimId} className="cursor-pointer" onClick={() => onSelectElement(el.bimId)}>
                <rect x={sx - sw / 2} y={sy - sd / 2} width={sw} height={sd} fill="#CCFBF1" stroke={selectedId === el.bimId ? '#2563EB' : '#0F766E'} strokeWidth={1.3} rx={2} />
                <circle cx={sx} cy={sy} r={3.2} fill="#0D9488" stroke="#0F172A" strokeWidth={0.9} />
                <text x={sx} y={sy + sd / 2 + 7} textAnchor="middle" fontSize="6" fontWeight="700" fill="#0F766E">MTR</text>
              </g>
            );
          }
          return (
            <g key={el.bimId} className="cursor-pointer" onClick={() => onSelectElement(el.bimId)}>
              <rect
                x={sx - sw / 2}
                y={sy - sd / 2}
                width={sw}
                height={sd}
                fill={el.category === 'septic_tank' ? '#E2E8F0' : '#E0F2FE'}
                stroke={selectedId === el.bimId ? '#2563EB' : el.category === 'septic_tank' ? '#475569' : '#0284C7'}
                strokeWidth={1.1}
                strokeDasharray="3 2"
                rx={2}
              />
              <text x={sx} y={sy + 2.5} textAnchor="middle" fontSize="6.5" fontWeight="600" fill="#0F172A">
                {el.category === 'septic_tank' ? 'SEPTIC' : 'SUMP'}
              </text>
            </g>
          );
        })}

        {/* Interior Furniture & Wall Shelves */}
        {furniture.map((el) => {
          const fw = Math.max(4, el.dimensions[0] * pxPerM);
          const fd = Math.max(4, el.dimensions[2] * pxPerM);
          const rx = el.shapeProfile === 'rounded' ? Math.min(fw, fd) * 0.38 : 2;
          const shortLabel =
            el.category === 'xray_scanner'
              ? 'X-RAY/CT'
              : el.category === 'icu_equipment'
                ? 'ICU'
                : el.category === 'reception_desk'
                  ? 'RECPT'
                  : el.category === 'tv_showcase'
                    ? 'TV'
                    : el.category === 'pantry_counter'
                      ? 'PANTRY'
                      : el.category === 'wall_shelf'
                        ? 'SHF'
                        : el.category === 'fridge'
                          ? 'FRG'
                          : el.category === 'washing_machine'
                            ? 'W/M'
                            : el.category === 'microwave'
                              ? 'MW'
                              : el.category === 'geyser'
                                ? 'GYS'
                                : el.category === 'water_purifier'
                                  ? 'RO'
                                  : el.category === 'study_desk'
                                    ? 'DESK'
                                    : el.category === 'coffee_table'
                                      ? 'CTBL'
                                      : el.category === 'dressing_table'
                                        ? 'DRES'
                                        : el.category === 'shoe_rack'
                                          ? 'SHOE'
                                          : el.category.toUpperCase();
          const fillCol =
            el.category === 'xray_scanner'
              ? '#E0F2FE'
              : el.category === 'icu_equipment'
                ? '#DCFCE7'
                : el.category === 'wall_shelf'
                  ? '#FEF3C7'
                  : '#FFFFFF';
          return (
            <g key={el.bimId} className="cursor-pointer" onClick={() => onSelectElement(el.bimId)}>
              <rect
                x={toX(el.position[0] - el.dimensions[0] / 2)}
                y={toY(el.position[2] - el.dimensions[2] / 2)}
                width={fw}
                height={fd}
                fill={fillCol}
                stroke={selectedId === el.bimId ? '#2563EB' : '#64748B'}
                strokeWidth={selectedId === el.bimId ? 2 : 0.9}
                rx={rx}
              />
              <text
                x={toX(el.position[0])}
                y={toY(el.position[2]) + 2.5}
                textAnchor="middle"
                fontSize={el.category === 'tap' ? '5' : '6.2'}
                fontWeight={el.category === 'xray_scanner' || el.category === 'icu_equipment' ? '700' : '400'}
                fill="#334155"
              >
                {shortLabel}
              </text>
            </g>
          );
        })}

        {/* Staircase Dual-Flight Plan */}
        {stairs.map((st) => {
          const sx = toX(st.position[0] - st.dimensions[0] / 2);
          const sy = toY(st.position[2] - st.dimensions[2] / 2);
          const sw = st.dimensions[0] * pxPerM;
          const sd = st.dimensions[2] * pxPerM;
          const landingFrac = Math.min(1.05, Math.max(0.72, st.dimensions[2] * 0.34)) / st.dimensions[2];
          const landH = sd * landingFrac;
          const runH = sd - landH;
          const gapPx = Math.max(3, sw * 0.065);
          const fW = (sw - gapPx) / 2;
          const treads = Array.from({ length: 8 }, (_, i) => i);
          return (
            <g key={st.bimId} className="cursor-pointer" onClick={() => onSelectElement(st.bimId)}>
              <rect x={sx} y={sy} width={sw} height={sd} fill="#F8FAFC" stroke="#334155" strokeWidth="1.2" />
              <rect x={sx} y={sy} width={sw} height={landH} fill="#E2E8F0" stroke="#475569" strokeWidth="0.9" />
              <rect x={sx + fW} y={sy + landH} width={gapPx} height={runH} fill="#CBD5E1" stroke="#64748B" strokeWidth="0.6" />
              {treads.map((t) => {
                const ty = sy + landH + (runH * (t + 1)) / 8;
                return (
                  <g key={t}>
                    <line x1={sx} y1={ty} x2={sx + fW} y2={ty} stroke="#475569" strokeWidth="0.8" />
                    <line x1={sx + fW + gapPx} y1={ty} x2={sx + sw} y2={ty} stroke="#475569" strokeWidth="0.8" />
                  </g>
                );
              })}
              <line x1={sx + fW / 2} y1={sy + sd - 4} x2={sx + fW / 2} y2={sy + landH + 4} stroke="#0F172A" strokeWidth="1.1" />
              <text x={sx + fW / 2} y={sy + landH + runH * 0.55} textAnchor="middle" fontSize="6.5" fontWeight="bold" fill="#0F172A">
                UP
              </text>
              <text x={sx + sw / 2} y={sy + landH * 0.62} textAnchor="middle" fontSize="6" fill="#334155">
                LANDING
              </text>
            </g>
          );
        })}

        {/* Walls & Aerocon Panels */}
        {walls.map((w) =>
          w.shapeProfile === 'curved_arc' ? (
            <path
              key={w.bimId}
              d={buildCurvedPlanPath(w, toX, toY, false)}
              fill={selectedId === w.bimId ? '#2563EB' : '#0F172A'}
              stroke="#0284C7"
              strokeWidth="1.2"
              className="cursor-pointer"
              onClick={() => onSelectElement(w.bimId)}
            />
          ) : (
            <rect
              key={w.bimId}
              x={toX(w.position[0] - w.dimensions[0] / 2)}
              y={toY(w.position[2] - w.dimensions[2] / 2)}
              width={Math.max(3, w.dimensions[0] * pxPerM)}
              height={Math.max(3, w.dimensions[2] * pxPerM)}
              fill={selectedId === w.bimId ? '#2563EB' : '#1E293B'}
              className="cursor-pointer"
              onClick={() => onSelectElement(w.bimId)}
            />
          )
        )}

        {aeroconWalls.map((w) => (
          <rect
            key={w.bimId}
            x={toX(w.position[0] - w.dimensions[0] / 2)}
            y={toY(w.position[2] - w.dimensions[2] / 2)}
            width={Math.max(3, w.dimensions[0] * pxPerM)}
            height={Math.max(3, w.dimensions[2] * pxPerM)}
            fill={selectedId === w.bimId ? '#2563EB' : '#0F766E'}
            stroke="#5EEAD4"
            strokeWidth="0.8"
            className="cursor-pointer"
            onClick={() => onSelectElement(w.bimId)}
          />
        ))}

        {/* Industrial Machinery */}
        {machines.map((m) => (
          <g key={m.bimId} className="cursor-pointer" onClick={() => onSelectElement(m.bimId)}>
            <rect
              x={toX(m.position[0] - m.dimensions[0] / 2)}
              y={toY(m.position[2] - m.dimensions[2] / 2)}
              width={m.dimensions[0] * pxPerM}
              height={m.dimensions[2] * pxPerM}
              fill="#DBEAFE"
              fillOpacity="0.6"
              stroke={selectedId === m.bimId ? '#EF4444' : '#1D4ED8'}
              strokeWidth="1.5"
              strokeDasharray="4 2"
            />
            <text x={toX(m.position[0])} y={toY(m.position[2]) + 3} textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#1E3A8A">
              {m.name.slice(0, 18)}
            </text>
          </g>
        ))}

        {/* Columns */}
        {cols.map((c) =>
          c.shapeProfile === 'cylindrical' ? (
            <circle
              key={c.bimId}
              cx={toX(c.position[0])}
              cy={toY(c.position[2])}
              r={Math.max(3.5, (Math.max(c.dimensions[0], c.dimensions[2]) * pxPerM) / 2)}
              fill={selectedId === c.bimId ? '#3B82F6' : '#0F172A'}
              stroke="#EF4444"
              strokeWidth="1"
              className="cursor-pointer"
              onClick={() => onSelectElement(c.bimId)}
            />
          ) : (
            <rect
              key={c.bimId}
              x={toX(c.position[0] - c.dimensions[0] / 2)}
              y={toY(c.position[2] - c.dimensions[2] / 2)}
              width={Math.max(5, c.dimensions[0] * pxPerM)}
              height={Math.max(5, c.dimensions[2] * pxPerM)}
              fill={selectedId === c.bimId ? '#3B82F6' : '#0F172A'}
              stroke="#EF4444"
              strokeWidth="1"
              className="cursor-pointer"
              onClick={() => onSelectElement(c.bimId)}
            />
          )
        )}

        {/* Doors with Swing Arc + Size Tags */}
        {doors.map((d) => {
          const dw = d.dimensions[0] * pxPerM;
          const dd = d.dimensions[2] * pxPerM;
          const horiz = dw >= dd;
          const span = Math.max(dw, dd);
          const dx = toX(d.position[0] - d.dimensions[0] / 2);
          const dy = toY(d.position[2] - d.dimensions[2] / 2);
          const op = breakdown.openingMap.get(d.bimId);
          return (
            <g key={d.bimId} className="cursor-pointer" onClick={() => onSelectElement(d.bimId)}>
              <rect
                x={dx}
                y={dy}
                width={Math.max(4, dw)}
                height={Math.max(4, dd)}
                fill="#FFFFFF"
                stroke={selectedId === d.bimId ? '#2563EB' : '#92400E'}
                strokeWidth="1.2"
              />
              {horiz ? (
                <path
                  d={`M ${dx} ${dy} L ${dx} ${dy - span} A ${span} ${span} 0 0 1 ${dx + span} ${dy}`}
                  fill="none"
                  stroke="#B45309"
                  strokeWidth="0.9"
                  strokeDasharray="2 2"
                />
              ) : (
                <path
                  d={`M ${dx} ${dy} L ${dx + span} ${dy} A ${span} ${span} 0 0 1 ${dx} ${dy + span}`}
                  fill="none"
                  stroke="#B45309"
                  strokeWidth="0.9"
                  strokeDasharray="2 2"
                />
              )}
              {renderDoorOrWindowTag(d, toX(d.position[0]), toY(d.position[2]), op)}
            </g>
          );
        })}

        {/* Rolling Shutters + Size Tags */}
        {shutters.map((s) => {
          const op = breakdown.openingMap.get(s.bimId);
          return (
            <g key={s.bimId} className="cursor-pointer" onClick={() => onSelectElement(s.bimId)}>
              <rect
                x={toX(s.position[0] - s.dimensions[0] / 2)}
                y={toY(s.position[2] - s.dimensions[2] / 2)}
                width={Math.max(5, s.dimensions[0] * pxPerM)}
                height={Math.max(5, s.dimensions[2] * pxPerM)}
                fill="#CBD5E1"
                stroke={selectedId === s.bimId ? '#2563EB' : '#334155'}
                strokeWidth="1.4"
                strokeDasharray="3 1"
              />
              {renderDoorOrWindowTag(s, toX(s.position[0]), toY(s.position[2]), op)}
            </g>
          );
        })}

        {/* Windows + Size Tags */}
        {windows.map((win) => {
          const wx = toX(win.position[0] - win.dimensions[0] / 2);
          const wy = toY(win.position[2] - win.dimensions[2] / 2);
          const ww = Math.max(4, win.dimensions[0] * pxPerM);
          const wd = Math.max(4, win.dimensions[2] * pxPerM);
          const op = breakdown.openingMap.get(win.bimId);
          return (
            <g key={win.bimId} className="cursor-pointer" onClick={() => onSelectElement(win.bimId)}>
              <rect
                x={wx}
                y={wy}
                width={ww}
                height={wd}
                fill="#38BDF8"
                stroke={selectedId === win.bimId ? '#2563EB' : '#0369A1'}
                strokeWidth="1.2"
              />
              {ww >= wd ? (
                <line x1={wx} y1={wy + wd / 2} x2={wx + ww} y2={wy + wd / 2} stroke="#0C4A6E" strokeWidth="0.7" />
              ) : (
                <line x1={wx + ww / 2} y1={wy} x2={wx + ww / 2} y2={wy + wd} stroke="#0C4A6E" strokeWidth="0.7" />
              )}
              {renderDoorOrWindowTag(win, toX(win.position[0]), toY(win.position[2]), op)}
            </g>
          );
        })}

        {/* MEP Overlay */}
        {showMepOverlay &&
          mepRoutes.map((m) => {
            const pts = m.routePoints!.map((p) => `${toX(p[0]).toFixed(1)},${toY(p[2]).toFixed(1)}`).join(' ');
            const stroke =
              m.discipline === 'Plumbing'
                ? '#0284C7'
                : m.discipline === 'Electrical'
                  ? '#CA8A04'
                  : '#0D9488';
            return (
              <polyline
                key={m.bimId}
                points={pts}
                fill="none"
                stroke={stroke}
                strokeWidth={m.category === 'duct' ? 3.5 : 1.8}
                strokeDasharray={m.discipline === 'Electrical' ? '4 2' : undefined}
                className="cursor-pointer"
                onClick={() => onSelectElement(m.bimId)}
              />
            );
          })}

        {renderTitleBlock(
          `${floorLabel(effectiveFloor)} Architectural Plan`,
          `A-10${effectiveFloor + 1}`,
          `${project.spec.concreteGrade} / ${project.spec.steelGrade}`
        )}
      </svg>
    );
  };

  const renderStructurePlan = () => {
    const structFloor = structureFloors.includes(activeFloor) ? activeFloor : 0;
    const isFoundation = structFloor === -1;
    const fEls = project.elements.filter((e) => e.floorLevel === structFloor);
    const excavations = fEls.filter((e) => e.category === 'excavation');
    const pccs = fEls.filter((e) => e.category === 'pcc');
    const footings = fEls.filter((e) => e.category === 'footing');
    const pedestals = fEls.filter((e) => e.category === 'pedestal');
    const slabs = fEls.filter((e) => e.category === 'slab' || e.category === 'balcony');
    const beams = isFoundation
      ? project.elements.filter((e) => e.floorLevel === 0 && e.name.toLowerCase().includes('plinth beam'))
      : fEls.filter((e) => e.category === 'beam' || e.category === 'lintel');
    const cols = isFoundation
      ? project.elements.filter((e) => e.floorLevel === 0 && e.category === 'column')
      : fEls.filter((e) => e.category === 'column');
    const pebPortals = project.elements.filter((e) => e.category === 'peb_portal');
    const pebPurlins = project.elements.filter((e) => e.category === 'peb_purlin');

    return (
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        data-testid="cad-svg-structure-plan"
        className="w-full h-full bg-[#FCFDFE] border border-slate-200 rounded"
      >
        <defs>
          <pattern id="struct-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="8" stroke="#94A3B8" strokeWidth="0.65" strokeOpacity="0.45" />
          </pattern>
        </defs>

        <rect width={svgW} height={svgH} fill="#FFFFFF" />
        {renderPlanGridsAndDims(true)}

        {/* Slabs & Stairwell Cutouts */}
        {!isFoundation &&
          slabs.map((sl) => {
            const sx = toX(sl.position[0] - sl.dimensions[0] / 2);
            const sy = toY(sl.position[2] - sl.dimensions[2] / 2);
            const sw = sl.dimensions[0] * pxPerM;
            const sd = sl.dimensions[2] * pxPerM;
            return (
              <g key={sl.bimId} className="cursor-pointer" onClick={() => onSelectElement(sl.bimId)}>
                <rect
                  x={sx}
                  y={sy}
                  width={sw}
                  height={sd}
                  fill="url(#struct-hatch)"
                  stroke={selectedId === sl.bimId ? '#2563EB' : '#475569'}
                  strokeWidth="1.2"
                />
                {/* Two-way spanning lines */}
                <line x1={sx + sw * 0.35} y1={sy + sd * 0.5} x2={sx + sw * 0.65} y2={sy + sd * 0.5} stroke="#64748B" strokeWidth="0.8" />
                <line x1={sx + sw * 0.5} y1={sy + sd * 0.35} x2={sx + sw * 0.5} y2={sy + sd * 0.65} stroke="#64748B" strokeWidth="0.8" />
                <text x={sx + sw * 0.5} y={sy + sd * 0.5 - 6} textAnchor="middle" fontSize="7.5" fontWeight="600" fill="#334155">
                  RCC SLAB {Math.round(sl.dimensions[1] * 1000)}mm ({project.spec.concreteGrade})
                </text>
                {(sl.cutouts ?? []).map((ct, idx) => (
                  <g key={`cut-${idx}`}>
                    <rect
                      x={toX(ct.x - ct.width / 2)}
                      y={toY(ct.z - ct.depth / 2)}
                      width={ct.width * pxPerM}
                      height={ct.depth * pxPerM}
                      fill="#FFFFFF"
                      stroke="#DC2626"
                      strokeWidth="1"
                      strokeDasharray="3 2"
                    />
                    <line
                      x1={toX(ct.x - ct.width / 2)}
                      y1={toY(ct.z - ct.depth / 2)}
                      x2={toX(ct.x + ct.width / 2)}
                      y2={toY(ct.z + ct.depth / 2)}
                      stroke="#DC2626"
                      strokeWidth="0.7"
                    />
                    <line
                      x1={toX(ct.x + ct.width / 2)}
                      y1={toY(ct.z - ct.depth / 2)}
                      x2={toX(ct.x - ct.width / 2)}
                      y2={toY(ct.z + ct.depth / 2)}
                      stroke="#DC2626"
                      strokeWidth="0.7"
                    />
                    <text x={toX(ct.x)} y={toY(ct.z) + 3} textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#991B1B">
                      STAIR VOID
                    </text>
                  </g>
                ))}
              </g>
            );
          })}

        {/* Foundation Pits, PCC & Footing Pads */}
        {isFoundation && (
          <>
            {excavations.map((ex) => (
              <rect
                key={ex.bimId}
                x={toX(ex.position[0] - ex.dimensions[0] / 2)}
                y={toY(ex.position[2] - ex.dimensions[2] / 2)}
                width={ex.dimensions[0] * pxPerM}
                height={ex.dimensions[2] * pxPerM}
                fill="none"
                stroke="#A16207"
                strokeWidth="0.8"
                strokeDasharray="3 2"
              />
            ))}
            {pccs.map((p) => (
              <rect
                key={p.bimId}
                x={toX(p.position[0] - p.dimensions[0] / 2)}
                y={toY(p.position[2] - p.dimensions[2] / 2)}
                width={p.dimensions[0] * pxPerM}
                height={p.dimensions[2] * pxPerM}
                fill="#F1F5F9"
                stroke="#94A3B8"
                strokeWidth="0.8"
              />
            ))}
            {footings.map((ft) => {
              const fx = toX(ft.position[0] - ft.dimensions[0] / 2);
              const fy = toY(ft.position[2] - ft.dimensions[2] / 2);
              const fw = ft.dimensions[0] * pxPerM;
              const fd = ft.dimensions[2] * pxPerM;
              return (
                <g key={ft.bimId} className="cursor-pointer" onClick={() => onSelectElement(ft.bimId)}>
                  <rect
                    x={fx}
                    y={fy}
                    width={fw}
                    height={fd}
                    fill="#E2E8F0"
                    fillOpacity={0.7}
                    stroke={selectedId === ft.bimId ? '#2563EB' : '#1E293B'}
                    strokeWidth={selectedId === ft.bimId ? 2 : 1.1}
                  />
                  <line x1={fx} y1={fy} x2={fx + fw} y2={fy + fd} stroke="#64748B" strokeWidth="0.65" />
                  <line x1={fx + fw} y1={fy} x2={fx} y2={fy + fd} stroke="#64748B" strokeWidth="0.65" />
                  <text x={toX(ft.position[0])} y={fy + fd + 8} textAnchor="middle" fontSize="6" fontFamily="IBM Plex Mono, monospace" fill="#334155">
                    {ft.dimensions[0].toFixed(1)}×{ft.dimensions[2].toFixed(1)}m
                  </text>
                </g>
              );
            })}
            {pedestals.map((pd) => (
              <rect
                key={pd.bimId}
                x={toX(pd.position[0] - pd.dimensions[0] / 2)}
                y={toY(pd.position[2] - pd.dimensions[2] / 2)}
                width={Math.max(4, pd.dimensions[0] * pxPerM)}
                height={Math.max(4, pd.dimensions[2] * pxPerM)}
                fill="#475569"
              />
            ))}
          </>
        )}

        {/* Beams (Plinth or Floor) */}
        {beams.map((b) => {
          const bx = toX(b.position[0] - b.dimensions[0] / 2);
          const by = toY(b.position[2] - b.dimensions[2] / 2);
          const bw = Math.max(3, b.dimensions[0] * pxPerM);
          const bd = Math.max(3, b.dimensions[2] * pxPerM);
          return (
            <g key={b.bimId} className="cursor-pointer" onClick={() => onSelectElement(b.bimId)}>
              <rect
                x={bx}
                y={by}
                width={bw}
                height={bd}
                fill="#CBD5E1"
                fillOpacity={0.65}
                stroke={selectedId === b.bimId ? '#2563EB' : '#334155'}
                strokeWidth="0.9"
                strokeDasharray="4 2"
              />
              {Math.max(b.dimensions[0], b.dimensions[2]) > 2.2 && (
                <text
                  x={toX(b.position[0])}
                  y={toY(b.position[2]) + 2.5}
                  textAnchor="middle"
                  fontSize="6"
                  fontFamily="IBM Plex Mono, monospace"
                  fill="#0F172A"
                >
                  {Math.round(Math.min(b.dimensions[0], b.dimensions[2]) * 1000)}×{Math.round(b.dimensions[1] * 1000)}
                </text>
              )}
            </g>
          );
        })}

        {/* PEB Roof Steel Portals & Z-Purlins (Terrace / Industrial) */}
        {(structFloor === 99 || project.spec.pebStructure) && (
          <g>
            {pebPortals.map((p) => (
              <rect
                key={p.bimId}
                x={toX(p.position[0] - p.dimensions[0] / 2)}
                y={toY(p.position[2] - 0.14)}
                width={p.dimensions[0] * pxPerM}
                height={Math.max(3, 0.28 * pxPerM)}
                fill="#1D4ED8"
                fillOpacity={0.6}
                stroke="#1E3A8A"
                strokeWidth="0.8"
              />
            ))}
            {pebPurlins.map((p) => (
              <rect
                key={p.bimId}
                x={toX(p.position[0] - 0.08)}
                y={toY(p.position[2] - p.dimensions[2] / 2)}
                width={Math.max(2, 0.16 * pxPerM)}
                height={p.dimensions[2] * pxPerM}
                fill="#0284C7"
                fillOpacity={0.5}
              />
            ))}
          </g>
        )}

        {/* RCC Columns with Grid & Section Callout */}
        {cols.map((c) => {
          const meta = breakdown.elementMeta.get(c.bimId);
          return (
            <g key={c.bimId} className="cursor-pointer" onClick={() => onSelectElement(c.bimId)}>
              <rect
                x={toX(c.position[0] - c.dimensions[0] / 2)}
                y={toY(c.position[2] - c.dimensions[2] / 2)}
                width={Math.max(6, c.dimensions[0] * pxPerM)}
                height={Math.max(6, c.dimensions[2] * pxPerM)}
                fill={selectedId === c.bimId ? '#2563EB' : '#0F172A'}
                stroke="#EF4444"
                strokeWidth="1.2"
              />
              <text
                x={toX(c.position[0]) + 8}
                y={toY(c.position[2]) - 6}
                fontSize="6"
                fontWeight="700"
                fontFamily="IBM Plex Mono, monospace"
                fill="#991B1B"
              >
                C({meta?.gridRef ?? ''}) {Math.round(c.dimensions[0] * 1000)}×{Math.round(c.dimensions[2] * 1000)}
              </text>
            </g>
          );
        })}

        {/* Structural Legend Box */}
        <g transform="translate(16, 16)">
          <rect width="196" height="68" fill="#FFFFFF" fillOpacity={0.94} stroke="#CBD5E1" strokeWidth="1" rx="3" />
          <text x="8" y="15" fontSize="8" fontWeight="700" fill="#0F172A">STRUCTURAL SCHEDULE NOTES</text>
          <text x="8" y="28" fontSize="7" fontFamily="IBM Plex Mono, monospace" fill="#334155">
            Conc: {project.spec.concreteGrade} | Steel: {project.spec.steelGrade} TMT
          </text>
          <text x="8" y="40" fontSize="7" fontFamily="IBM Plex Mono, monospace" fill="#334155">
            Fdn: {project.spec.foundationType}
          </text>
          <text x="8" y="52" fontSize="7" fontFamily="IBM Plex Mono, monospace" fill="#334155">
            Cols: {cols.length} Nos | Beams: {beams.length} Nos
          </text>
          <text x="8" y="63" fontSize="6.8" fontFamily="IBM Plex Mono, monospace" fill="#B91C1C">
            Total Steel (BBS): {bbs.reduce((s, r) => s + r.totalWeightKg, 0).toFixed(0)} kg
          </text>
        </g>

        {renderTitleBlock(
          `${isFoundation ? 'Foundation & Footing Layout' : `${floorLabel(structFloor)} Column, Beam & Slab Structure Plan`}`,
          `S-10${isFoundation ? 0 : structFloor === 99 ? 9 : structFloor + 1}`,
          `GRID ${grid.xLines[0]?.label ?? 'A'}-${grid.xLines[grid.xLines.length - 1]?.label ?? 'C'} / 1-${grid.zLines.length}`
        )}
      </svg>
    );
  };

  const renderElevationOrSection = (isSection: boolean) => {
    const totalH = 0.45 + project.spec.floorsCount * project.spec.floorHeightM;
    const isXZView = isSection || elevationSide === 'south' || elevationSide === 'north';
    const viewSpanM = isXZView ? project.spec.plotWidthM : project.spec.plotLengthM;
    const groundY = svgH - 125;
    const scale = Math.min(
      26,
      (svgW - 220) / Math.max(8, viewSpanM),
      (groundY - 95) / Math.max(6, totalH + 3.0)
    );

    const allowedCats = isSection
      ? [
          'footing',
          'pcc',
          'pedestal',
          'column',
          'beam',
          'slab',
          'wall',
          'aerocon_panel',
          'stair',
          'tank',
          'septic_tank',
          'borewell',
          'eb_meter',
          'electric_motor',
          'parapet',
          'industrial_machine',
          'peb_portal',
          'peb_purlin',
          'door',
          'window',
        ]
      : [
          'wall',
          'aerocon_panel',
          'door',
          'rolling_shutter',
          'window',
          'balcony',
          'parapet',
          'canopy',
          'facade_louver',
          'roof',
          'peb_portal',
          'tank',
          'name_board',
          'gate',
          'compound_wall',
          'street_light',
          'tree',
          'borewell',
          'eb_meter',
          'electric_motor',
        ];

    const relevant = project.elements.filter((e) => {
      if (!allowedCats.includes(e.category)) return false;
      if (!isSection && (e.category === 'wall' || e.category === 'aerocon_panel')) {
        const meta = breakdown.elementMeta.get(e.bimId);
        if (meta && meta.zone === 'Internal') return false;
      }
      return true;
    });

    const projectEl = (el: BimElement) => {
      let uCenter = el.position[0];
      let uWidth = el.dimensions[0];
      let depth = el.position[2];
      if (!isSection) {
        if (elevationSide === 'north') {
          uCenter = -el.position[0];
          uWidth = el.dimensions[0];
          depth = -el.position[2];
        } else if (elevationSide === 'west') {
          uCenter = -el.position[2];
          uWidth = el.dimensions[2];
          depth = -el.position[0];
        } else if (elevationSide === 'east') {
          uCenter = el.position[2];
          uWidth = el.dimensions[2];
          depth = el.position[0];
        }
      }
      return { uCenter, uWidth, depth };
    };

    const sortedRelevant = [...relevant].sort((a, b) => projectEl(a).depth - projectEl(b).depth);
    const activeGridAxes = isXZView ? grid.xLines : grid.zLines;
    const mapAxisU = (coord: number) => {
      if (isSection || elevationSide === 'south') return coord;
      if (elevationSide === 'north') return -coord;
      if (elevationSide === 'west') return -coord;
      return coord;
    };

    return (
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        data-testid={isSection ? 'cad-svg-section' : `cad-svg-elevation-${elevationSide}`}
        className="w-full h-full bg-[#FCFDFE] border border-slate-200 rounded"
      >
        {/* Structural Grid Axis Lines & Bubbles on Elevation / Section (auto-staggered) */}
        {showGrid &&
          (() => {
            const ordered = [...activeGridAxes].sort((a, b) => mapAxisU(a.coordM) - mapAxisU(b.coordM));
            let prevUx = -Infinity;
            let tier = 0;
            return ordered.map((gl) => {
              const ux = cx + mapAxisU(gl.coordM) * scale;
              if (ux - prevUx < 21) {
                tier = tier === 0 ? 1 : 0;
              } else {
                tier = 0;
              }
              prevUx = ux;
              const bubY = 34 - tier * 15;
              return (
                <g key={`elev-g-${gl.label}`}>
                  <line
                    x1={ux}
                    y1={bubY + 8.5}
                    x2={ux}
                    y2={groundY + (isSection ? 48 : 12)}
                    stroke="#DC2626"
                    strokeOpacity={0.35}
                    strokeWidth="0.75"
                    strokeDasharray="6 3 1.5 3"
                  />
                  <circle cx={ux} cy={bubY} r={8} fill="#FEF2F2" stroke="#DC2626" strokeWidth="1.1" />
                  <text x={ux} y={bubY + 3} textAnchor="middle" fontSize="8.2" fontWeight="700" fill="#991B1B">
                    {gl.label}
                  </text>
                </g>
              );
            });
          })()}

        {/* Ground Datum */}
        <line x1="65" y1={groundY} x2={svgW - 85} y2={groundY} stroke="#15803D" strokeWidth="2" />
        <text x="68" y={groundY - 6} fontSize="8.5" fontFamily="IBM Plex Mono, monospace" fontWeight="600" fill="#15803D">
          GL ±0.00
        </text>

        {/* Plinth Line */}
        <line
          x1="75"
          y1={groundY - 0.45 * scale}
          x2={svgW - 85}
          y2={groundY - 0.45 * scale}
          stroke="#64748B"
          strokeWidth="0.8"
          strokeDasharray="4 3"
        />

        {sortedRelevant.map((el) => {
          const { uCenter, uWidth } = projectEl(el);
          const ex = cx + (uCenter - uWidth / 2) * scale;
          const ey = groundY - (el.position[1] + el.dimensions[1]) * scale;
          const ew = Math.max(2, uWidth * scale);
          const eh = Math.max(2, el.dimensions[1] * scale);
          const stroke = selectedId === el.bimId ? '#2563EB' : '#334155';
          const sw = selectedId === el.bimId ? 2 : 0.85;

          if (el.shapeProfile === 'gable_roof') {
            const base = ey + eh;
            const dGable = `M ${ex - 4} ${base} L ${ex + ew / 2} ${ey} L ${ex + ew + 4} ${base} Z`;
            return (
              <path
                key={el.bimId}
                d={dGable}
                fill={el.color}
                fillOpacity={0.88}
                stroke={stroke}
                strokeWidth={sw}
                className="cursor-pointer"
                onClick={() => onSelectElement(el.bimId)}
              />
            );
          }

          if (el.shapeProfile === 'barrel_vault' || el.shapeProfile === 'curved_crest') {
            const base = ey + eh;
            const dPath = `M ${ex} ${base} Q ${ex + ew / 2} ${ey - eh * 0.45} ${ex + ew} ${base} L ${ex + ew} ${base + 3} L ${ex} ${base + 3} Z`;
            return (
              <path
                key={el.bimId}
                d={dPath}
                fill={el.color}
                fillOpacity={0.85}
                stroke={stroke}
                strokeWidth={sw}
                className="cursor-pointer"
                onClick={() => onSelectElement(el.bimId)}
              />
            );
          }

          if (el.category === 'tank') {
            const dTank = `M ${ex} ${ey + eh} L ${ex} ${ey + eh * 0.35} Q ${ex + ew / 2} ${ey - eh * 0.15} ${ex + ew} ${ey + eh * 0.35} L ${ex + ew} ${ey + eh} Z`;
            return (
              <path
                key={el.bimId}
                d={dTank}
                fill={el.color}
                fillOpacity={0.9}
                stroke={stroke}
                strokeWidth={sw}
                className="cursor-pointer"
                onClick={() => onSelectElement(el.bimId)}
              />
            );
          }

          const op = breakdown.openingMap.get(el.bimId);
          if (el.category === 'name_board') {
            const label = (el.notes?.split('|')[0] || el.name).trim();
            return (
              <g key={el.bimId} className="cursor-pointer" onClick={() => onSelectElement(el.bimId)}>
                <rect
                  x={ex}
                  y={ey}
                  width={ew}
                  height={eh}
                  rx={1.5}
                  fill="#0F172A"
                  stroke={selectedId === el.bimId ? '#2563EB' : el.color || '#0284C7'}
                  strokeWidth={1.3}
                />
                {ew >= 18 && (
                  <text
                    x={ex + ew / 2}
                    y={ey + eh / 2 + 2.5}
                    textAnchor="middle"
                    fontSize={Math.min(7, Math.max(4.5, eh * 0.52))}
                    fontWeight="700"
                    fill="#F8FAFC"
                  >
                    {label.slice(0, 26)}
                  </text>
                )}
              </g>
            );
          }
          return (
            <g key={el.bimId} className="cursor-pointer" onClick={() => onSelectElement(el.bimId)}>
              <rect
                x={ex}
                y={ey}
                width={ew}
                height={eh}
                rx={el.shapeProfile === 'curved_arc' ? 4 : 0}
                fill={el.color}
                fillOpacity={el.category === 'window' ? 0.65 : isSection && el.category === 'wall' ? 0.25 : 0.85}
                stroke={stroke}
                strokeWidth={sw}
              />
              {op && ew >= 10 && (
                <text
                  x={ex + ew / 2}
                  y={ey + eh / 2 + 2.5}
                  textAnchor="middle"
                  fontSize="6.5"
                  fontWeight="700"
                  fill="#0F172A"
                  stroke="#FFFFFF"
                  strokeWidth="1.8"
                  paintOrder="stroke"
                >
                  {op.mark}
                </text>
              )}
            </g>
          );
        })}

        {/* Floor Datum Lines & Height Dimensions */}
        {Array.from({ length: project.spec.floorsCount + 1 }, (_, idx) => {
          const hM = 0.45 + idx * project.spec.floorHeightM;
          const ly = groundY - hM * scale;
          return (
            <g key={idx}>
              <line x1="65" y1={ly} x2={svgW - 85} y2={ly} stroke="#94A3B8" strokeWidth="0.7" strokeDasharray="4 4" />
              <text x="68" y={ly - 4} fontSize="8.5" fontFamily="IBM Plex Mono, monospace" fill="#334155">
                {idx === project.spec.floorsCount ? `Terrace +${formatLength(hM, unitSystem)}` : `${floorLabel(idx)} +${formatLength(hM, unitSystem)}`}
              </text>
            </g>
          );
        })}

        {/* Vertical Overall Height Dimension Chain */}
        <g stroke="#2563EB" fill="#1E40AF" fontSize="9" fontFamily="IBM Plex Mono, monospace">
          <line x1={svgW - 72} y1={groundY} x2={svgW - 72} y2={groundY - totalH * scale} strokeWidth="1" />
          <line x1={svgW - 77} y1={groundY} x2={svgW - 67} y2={groundY} strokeWidth="1" />
          <line x1={svgW - 77} y1={groundY - totalH * scale} x2={svgW - 67} y2={groundY - totalH * scale} strokeWidth="1" />
          <text
            x={svgW - 54}
            y={groundY - (totalH * scale) / 2}
            textAnchor="middle"
            stroke="none"
            fontWeight="600"
            transform={`rotate(-90 ${svgW - 54} ${groundY - (totalH * scale) / 2})`}
          >
            Total Ht: {formatLength(totalH, unitSystem)}
          </text>
        </g>

        {renderTitleBlock(
          isSection ? 'Structural Cross Section A-A' : ELEVATION_SIDE_META[elevationSide].title,
          isSection ? 'A-301' : ELEVATION_SIDE_META[elevationSide].dwg,
          isSection
            ? `SCALE 1:100 · ${project.spec.concreteGrade}`
            : `V2 ELEV: ${getElevationStyleMeta(resolveElevationStyle(project.spec)).shortLabel.toUpperCase()} · ${project.spec.concreteGrade}`
        )}
      </svg>
    );
  };

  const renderStairPlan = () => {
    const stairFloor = effectiveFloor;
    const stairEl =
      project.elements.find((e) => e.category === 'stair' && e.floorLevel === stairFloor) ??
      project.elements.find((e) => e.category === 'stair');

    const stW = stairEl ? stairEl.dimensions[0] : 2.1;
    const stH = stairEl ? stairEl.dimensions[1] : project.spec.floorHeightM;
    const stD = stairEl ? stairEl.dimensions[2] : 2.7;
    const gridRef = stairEl ? breakdown.elementMeta.get(stairEl.bimId)?.gridRef ?? 'B-1' : 'B-1';

    const landingD = Number(Math.min(1.05, Math.max(0.72, stD * 0.34)).toFixed(2));
    const runD = Number((stD - landingD).toFixed(2));
    const numStepsPerFlight = 8;
    const totalRisers = numStepsPerFlight * 2;
    const riserMm = Math.round((stH / totalRisers) * 1000);
    const treadMm = Math.round((runD / numStepsPerFlight) * 1000);
    const flightW = Number(((stW - 0.14) / 2).toFixed(2));

    // Left Panel Enlarged Plan (cx=230, cy=295)
    const pScale = Math.min(95, 290 / Math.max(2, stW), 330 / Math.max(2.2, stD));
    const pW = stW * pScale;
    const pD = stD * pScale;
    const pX = 225 - pW / 2;
    const pY = 290 - pD / 2;
    const pLandH = landingD * pScale;
    const pRunH = pD - pLandH;
    const pGap = Math.max(8, 0.14 * pScale);
    const pFlightW = (pW - pGap) / 2;

    // Right Panel Section View (x0=485, baseLineY=465)
    const sScale = Math.min(82, 340 / Math.max(2.4, stD), 260 / Math.max(2.6, stH));
    const secX0 = 490;
    const secBaseY = 470;
    const secRunPx = runD * sScale;
    const secLandPx = landingD * sScale;
    const secHalfH = (stH / 2) * sScale;

    return (
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        data-testid="cad-svg-stair-plan"
        className="w-full h-full bg-[#FCFDFE] border border-slate-200 rounded"
      >
        <rect width={svgW} height={svgH} fill="#FFFFFF" />
        <line x1={445} y1={24} x2={445} y2={svgH - 54} stroke="#E2E8F0" strokeWidth="1" strokeDasharray="6 4" />

        {/* LEFT PANEL: ENLARGED PLAN */}
        <text x={225} y={36} textAnchor="middle" fontSize="11" fontWeight="700" fill="#0F172A">
          ENLARGED DOG-LEGGED STAIR PLAN (SCALE 1:25)
        </text>
        <text x={225} y={51} textAnchor="middle" fontSize="8.5" fontFamily="IBM Plex Mono, monospace" fill="#475569">
          Floor: {floorLabel(stairEl?.floorLevel ?? stairFloor)} · Structural Grid: {gridRef}
        </text>

        {/* Stairwell masonry enclosing walls */}
        <rect x={pX - 10} y={pY - 10} width={pW + 20} height={pD + 20} fill="#E2E8F0" stroke="#1E293B" strokeWidth="1.2" />
        <rect x={pX} y={pY} width={pW} height={pD} fill="#FFFFFF" stroke="#334155" strokeWidth="1.2" />

        {/* Landing */}
        <rect x={pX} y={pY} width={pW} height={pLandH} fill="#F1F5F9" stroke="#475569" strokeWidth="1" />
        <text x={pX + pW / 2} y={pY + pLandH / 2 + 3} textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#334155">
          MID-LANDING (+{formatLength(stH / 2, unitSystem)})
        </text>

        {/* Central Void */}
        <rect x={pX + pFlightW} y={pY + pLandH} width={pGap} height={pRunH} fill="#CBD5E1" stroke="#64748B" strokeWidth="0.8" />

        {/* Treads & Numbering */}
        {Array.from({ length: numStepsPerFlight }, (_, i) => {
          const yBot = pY + pD - (pRunH * i) / numStepsPerFlight;
          const yTop = pY + pD - (pRunH * (i + 1)) / numStepsPerFlight;
          return (
            <g key={`step-${i}`}>
              <line x1={pX} y1={yTop} x2={pX + pFlightW} y2={yTop} stroke="#475569" strokeWidth="0.9" />
              <text x={pX + 10} y={(yBot + yTop) / 2 + 2.5} fontSize="6.5" fontFamily="IBM Plex Mono, monospace" fill="#64748B">
                {i + 1}
              </text>
              <line x1={pX + pFlightW + pGap} y1={yTop} x2={pX + pW} y2={yTop} stroke="#475569" strokeWidth="0.9" />
              <text x={pX + pW - 14} y={(yBot + yTop) / 2 + 2.5} fontSize="6.5" fontFamily="IBM Plex Mono, monospace" fill="#64748B">
                {totalRisers - i}
              </text>
            </g>
          );
        })}

        {/* Direction Arrows */}
        <circle cx={pX + pFlightW / 2} cy={pY + pD - 12} r="3.5" fill="none" stroke="#0F172A" strokeWidth="1.2" />
        <line x1={pX + pFlightW / 2} y1={pY + pD - 12} x2={pX + pFlightW / 2} y2={pY + pLandH + 10} stroke="#0F172A" strokeWidth="1.4" />
        <polygon points={`${pX + pFlightW / 2},${pY + pLandH + 6} ${pX + pFlightW / 2 - 4},${pY + pLandH + 14} ${pX + pFlightW / 2 + 4},${pY + pLandH + 14}`} fill="#0F172A" />
        <text x={pX + pFlightW / 2 + 12} y={pY + pLandH + pRunH * 0.52} fontSize="8" fontWeight="700" fill="#0F172A">UP</text>

        <line x1={pX + pW - pFlightW / 2} y1={pY + pLandH + 10} x2={pX + pW - pFlightW / 2} y2={pY + pD - 12} stroke="#0F172A" strokeWidth="1.4" />
        <polygon points={`${pX + pW - pFlightW / 2},${pY + pD - 7} ${pX + pW - pFlightW / 2 - 4},${pY + pD - 15} ${pX + pW - pFlightW / 2 + 4},${pY + pD - 15}`} fill="#0F172A" />

        {/* Plan Dimensions */}
        <g stroke="#2563EB" fill="#1E40AF" fontSize="8" fontFamily="IBM Plex Mono, monospace">
          <line x1={pX} y1={pY - 22} x2={pX + pW} y2={pY - 22} strokeWidth="1" />
          <text x={pX + pW / 2} y={pY - 27} textAnchor="middle" stroke="none">
            Stair Width: {formatLength(stW, unitSystem)} (Flight: {formatLength(flightW, unitSystem)})
          </text>
          <line x1={pX - 24} y1={pY} x2={pX - 24} y2={pY + pD} strokeWidth="1" />
          <text
            x={pX - 32}
            y={pY + pD / 2}
            textAnchor="middle"
            stroke="none"
            transform={`rotate(-90 ${pX - 32} ${pY + pD / 2})`}
          >
            Total Well Length: {formatLength(stD, unitSystem)}
          </text>
        </g>

        {/* RIGHT PANEL: SECTIONAL ELEVATION WITH WAIST SLAB & REBAR */}
        <text x={680} y={36} textAnchor="middle" fontSize="11" fontWeight="700" fill="#0F172A">
          STAIRCASE SECTION &amp; REBAR DETAIL (1:25)
        </text>
        <text x={680} y={51} textAnchor="middle" fontSize="8.5" fontFamily="IBM Plex Mono, monospace" fill="#475569">
          Riser: {riserMm}mm · Tread: {treadMm}mm · Waist Slab: 160mm ({project.spec.steelGrade})
        </text>

        {/* Lower & Upper FFL datum lines */}
        <line x1={secX0 - 20} y1={secBaseY} x2={svgW - 30} y2={secBaseY} stroke="#15803D" strokeWidth="1.2" />
        <text x={secX0 - 18} y={secBaseY + 12} fontSize="8" fontFamily="IBM Plex Mono, monospace" fill="#15803D">
          Lower FFL
        </text>
        <line x1={secX0 - 20} y1={secBaseY - 2 * secHalfH} x2={svgW - 30} y2={secBaseY - 2 * secHalfH} stroke="#64748B" strokeWidth="0.9" strokeDasharray="4 3" />
        <text x={secX0 - 18} y={secBaseY - 2 * secHalfH - 5} fontSize="8" fontFamily="IBM Plex Mono, monospace" fill="#334155">
          Upper FFL (+{formatLength(stH, unitSystem)})
        </text>

        {/* Lower Floor Slab */}
        <rect x={secX0 - 30} y={secBaseY} width={45} height={14} fill="#CBD5E1" stroke="#334155" strokeWidth="1" />
        {/* Flight 1 Sloped Waist Slab + Mid Landing */}
        <polygon
          points={`${secX0},${secBaseY} ${secX0 + secRunPx},${secBaseY - secHalfH} ${secX0 + secRunPx + secLandPx},${secBaseY - secHalfH} ${secX0 + secRunPx + secLandPx},${secBaseY - secHalfH + 15} ${secX0 + secRunPx},${secBaseY - secHalfH + 15} ${secX0},${secBaseY + 14}`}
          fill="#E2E8F0"
          stroke="#334155"
          strokeWidth="1.1"
        />
        {/* Mid-Landing Beam */}
        <rect x={secX0 + secRunPx + secLandPx - 18} y={secBaseY - secHalfH} width={18} height={26} fill="#94A3B8" stroke="#1E293B" strokeWidth="1" />
        {/* Flight 2 Returning Upper Waist */}
        <polygon
          points={`${secX0 + secRunPx},${secBaseY - secHalfH} ${secX0},${secBaseY - 2 * secHalfH} ${secX0},${secBaseY - 2 * secHalfH + 14} ${secX0 + secRunPx},${secBaseY - secHalfH + 14}`}
          fill="#CBD5E1"
          stroke="#334155"
          strokeWidth="1"
        />
        {/* Rebar line inside waist */}
        <line x1={secX0 + 4} y1={secBaseY + 9} x2={secX0 + secRunPx} y2={secBaseY - secHalfH + 9} stroke="#DC2626" strokeWidth="1.5" strokeDasharray="4 2" />
        <line x1={secX0 + secRunPx} y1={secBaseY - secHalfH + 9} x2={secX0 + secRunPx + secLandPx - 4} y2={secBaseY - secHalfH + 9} stroke="#DC2626" strokeWidth="1.5" />

        {/* Folded Steps for Flight 1 */}
        {Array.from({ length: numStepsPerFlight }, (_, i) => {
          const sx1 = secX0 + (secRunPx * i) / numStepsPerFlight;
          const sx2 = secX0 + (secRunPx * (i + 1)) / numStepsPerFlight;
          const sy1 = secBaseY - (secHalfH * i) / numStepsPerFlight;
          const sy2 = secBaseY - (secHalfH * (i + 1)) / numStepsPerFlight;
          return (
            <polyline
              key={`sec-st-${i}`}
              points={`${sx1},${sy1} ${sx1},${sy2} ${sx2},${sy2}`}
              fill="none"
              stroke="#0F172A"
              strokeWidth="1.2"
            />
          );
        })}

        {/* Handrail Slope */}
        <line x1={secX0} y1={secBaseY - 58} x2={secX0 + secRunPx} y2={secBaseY - secHalfH - 58} stroke="#B45309" strokeWidth="2" />
        <line x1={secX0 + 6} y1={secBaseY} x2={secX0 + 6} y2={secBaseY - 58} stroke="#475569" strokeWidth="1.2" />
        <line x1={secX0 + secRunPx} y1={secBaseY - secHalfH} x2={secX0 + secRunPx} y2={secBaseY - secHalfH - 58} stroke="#475569" strokeWidth="1.2" />

        {/* Engineering Specs Box on Stair Sheet */}
        <g transform={`translate(475, ${svgH - 128})`}>
          <rect width="420" height="72" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" rx="3" />
          <text x="10" y="16" fontSize="8.5" fontWeight="700" fill="#0F172A">STAIRCASE DESIGN &amp; HANDRAIL SCHEDULE</text>
          <text x="10" y="31" fontSize="7.5" fontFamily="IBM Plex Mono, monospace" fill="#334155">
            Risers: {totalRisers} Nos @ {riserMm}mm | Treads: {totalRisers - 2} Nos @ {treadMm}mm
          </text>
          <text x="10" y="45" fontSize="7.5" fontFamily="IBM Plex Mono, monospace" fill="#334155">
            Main Rebar: {project.spec.steelGrade} Ø12 @ 150 c/c | Dist: Ø8 @ 180 c/c
          </text>
          <text x="10" y="59" fontSize="7.5" fontFamily="IBM Plex Mono, monospace" fill="#1E40AF">
            Handrail: {stairEl?.material.slice(0, 56) ?? 'RCC + MS/Elite Handrail'}
          </text>
        </g>

        {renderTitleBlock(
          `${floorLabel(stairEl?.floorLevel ?? stairFloor)} Staircase Detail Plan & Section`,
          `S-30${(stairEl?.floorLevel ?? 0) + 1}`,
          `RISER ${riserMm}mm / TREAD ${treadMm}mm`
        )}
      </svg>
    );
  };

  const renderCeilingPlan = () => {
    const pops = floorEls.filter((e) => e.category === 'ceiling_pop');
    const beams = floorEls.filter((e) => e.category === 'beam');
    const walls = floorEls.filter((e) => e.category === 'wall' || e.category === 'aerocon_panel');
    const fans = floorEls.filter((e) => e.category === 'fan');
    const lights = floorEls.filter((e) => e.category === 'light_fixture');
    const tubeLights = floorEls.filter((e) => e.category === 'tube_light');
    const acUnits = floorEls.filter((e) => e.category === 'ac_unit');
    const diffusers = floorEls.filter((e) => e.category === 'diffuser');
    const exhausts = floorEls.filter((e) => e.category === 'exhaust');
    const conduits = floorEls.filter((e) => e.category === 'conduit' && e.routePoints && e.routePoints.length >= 2);

    return (
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        data-testid="cad-svg-ceiling-plan"
        className="w-full h-full bg-[#FCFDFE] border border-slate-200 rounded"
      >
        <rect width={svgW} height={svgH} fill="#FFFFFF" />
        {renderPlanGridsAndDims(true)}

        {/* Room outlines in pale slate */}
        {floorRooms.map((rm, idx) => (
          <g key={`clg-rm-${idx}`}>
            <rect
              x={toX(rm.x - rm.width / 2)}
              y={toY(rm.z - rm.depth / 2)}
              width={rm.width * pxPerM}
              height={rm.depth * pxPerM}
              fill={rm.isVoid ? '#F1F5F9' : '#F8FAFC'}
              stroke="#CBD5E1"
              strokeWidth="0.8"
            />
            <text x={toX(rm.x)} y={toY(rm.z) + 14} textAnchor="middle" fontSize="7.5" fill="#64748B">
              {rm.name} ({rm.isVoid ? 'VOID' : `CLG +${formatLength(project.spec.floorHeightM - 0.16, unitSystem)}`})
            </text>
          </g>
        ))}

        {/* Gypsum POP Cove Ceiling Trays */}
        {pops.map((p) => {
          const px = toX(p.position[0] - p.dimensions[0] / 2);
          const py = toY(p.position[2] - p.dimensions[2] / 2);
          const pw = p.dimensions[0] * pxPerM;
          const pd = p.dimensions[2] * pxPerM;
          const inset = Math.min(8, pw * 0.12, pd * 0.12);
          return (
            <g key={p.bimId} className="cursor-pointer" onClick={() => onSelectElement(p.bimId)}>
              <rect
                x={px}
                y={py}
                width={pw}
                height={pd}
                fill="#FEF9C3"
                fillOpacity={0.55}
                stroke={selectedId === p.bimId ? '#2563EB' : '#D97706'}
                strokeWidth="1.2"
              />
              {pw > 20 && pd > 20 && (
                <rect
                  x={px + inset}
                  y={py + inset}
                  width={pw - 2 * inset}
                  height={pd - 2 * inset}
                  fill="#FFFBEB"
                  stroke="#F59E0B"
                  strokeWidth="0.8"
                  strokeDasharray="3 2"
                />
              )}
              <text x={toX(p.position[0])} y={py + 10} textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#92400E">
                POP TRAY
              </text>
            </g>
          );
        })}

        {/* Beam Soffits */}
        {beams.map((b) => (
          <rect
            key={b.bimId}
            x={toX(b.position[0] - b.dimensions[0] / 2)}
            y={toY(b.position[2] - b.dimensions[2] / 2)}
            width={Math.max(2, b.dimensions[0] * pxPerM)}
            height={Math.max(2, b.dimensions[2] * pxPerM)}
            fill="none"
            stroke="#94A3B8"
            strokeWidth="0.7"
            strokeDasharray="3 3"
          />
        ))}

        {/* Wall Perimeters */}
        {walls.map((w) => (
          <rect
            key={w.bimId}
            x={toX(w.position[0] - w.dimensions[0] / 2)}
            y={toY(w.position[2] - w.dimensions[2] / 2)}
            width={Math.max(2.5, w.dimensions[0] * pxPerM)}
            height={Math.max(2.5, w.dimensions[2] * pxPerM)}
            fill="#334155"
          />
        ))}

        {/* Concealed Ceiling Conduit Loops */}
        {conduits.map((c) => (
          <polyline
            key={c.bimId}
            points={c.routePoints!.map((pt) => `${toX(pt[0]).toFixed(1)},${toY(pt[2]).toFixed(1)}`).join(' ')}
            fill="none"
            stroke="#CA8A04"
            strokeWidth="1.3"
            strokeDasharray="4 2"
          />
        ))}

        {/* Ceiling Fans (3-blade CAD symbol) */}
        {fans.map((f) => {
          const fx = toX(f.position[0]);
          const fy = toY(f.position[2]);
          const r = Math.max(7, Math.min(13, f.dimensions[0] * pxPerM * 0.42));
          return (
            <g key={f.bimId} className="cursor-pointer" onClick={() => onSelectElement(f.bimId)}>
              <circle cx={fx} cy={fy} r={r} fill="#EFF6FF" fillOpacity={0.7} stroke="#1D4ED8" strokeWidth="1" />
              <line x1={fx} y1={fy} x2={fx} y2={fy - r} stroke="#1E40AF" strokeWidth="1.3" />
              <line x1={fx} y1={fy} x2={fx + r * 0.86} y2={fy + r * 0.5} stroke="#1E40AF" strokeWidth="1.3" />
              <line x1={fx} y1={fy} x2={fx - r * 0.86} y2={fy + r * 0.5} stroke="#1E40AF" strokeWidth="1.3" />
              <circle cx={fx} cy={fy} r={2} fill="#1E3A8A" />
              <text x={fx} y={fy + r + 7} textAnchor="middle" fontSize="5.8" fontWeight="600" fill="#1E3A8A">FAN</text>
            </g>
          );
        })}

        {/* Recessed LED Light Fixtures */}
        {lights.map((l) => {
          const lx = toX(l.position[0]);
          const ly = toY(l.position[2]);
          return (
            <g key={l.bimId} className="cursor-pointer" onClick={() => onSelectElement(l.bimId)}>
              <circle cx={lx} cy={ly} r={4.5} fill="#FEF08A" stroke="#B45309" strokeWidth="1.1" />
              <line x1={lx - 3} y1={ly - 3} x2={lx + 3} y2={ly + 3} stroke="#B45309" strokeWidth="0.8" />
              <line x1={lx + 3} y1={ly - 3} x2={lx - 3} y2={ly + 3} stroke="#B45309" strokeWidth="0.8" />
            </g>
          );
        })}

        {/* Linear LED Tube Lights */}
        {tubeLights.map((t) => {
          const tx = toX(t.position[0] - t.dimensions[0] / 2);
          const ty = toY(t.position[2] - Math.max(0.08, t.dimensions[2]) / 2);
          return (
            <g key={t.bimId} className="cursor-pointer" onClick={() => onSelectElement(t.bimId)}>
              <rect
                x={tx}
                y={ty}
                width={Math.max(10, t.dimensions[0] * pxPerM)}
                height={Math.max(4, t.dimensions[2] * pxPerM)}
                fill="#FEF08A"
                stroke="#A16207"
                strokeWidth="1"
              />
            </g>
          );
        })}

        {/* Split AC Units, HVAC Diffusers & Exhausts */}
        {acUnits.map((a) => (
          <g key={a.bimId} className="cursor-pointer" onClick={() => onSelectElement(a.bimId)}>
            <rect
              x={toX(a.position[0] - a.dimensions[0] / 2)}
              y={toY(a.position[2] - a.dimensions[2] / 2)}
              width={Math.max(12, a.dimensions[0] * pxPerM)}
              height={Math.max(6, a.dimensions[2] * pxPerM)}
              fill="#E0F2FE"
              stroke="#0284C7"
              strokeWidth="1.1"
            />
            <text x={toX(a.position[0])} y={toY(a.position[2]) + 2.5} textAnchor="middle" fontSize="5.8" fontWeight="700" fill="#0369A1">AC</text>
          </g>
        ))}

        {diffusers.map((df) => (
          <rect
            key={df.bimId}
            x={toX(df.position[0]) - 5}
            y={toY(df.position[2]) - 5}
            width={10}
            height={10}
            fill="#CCFBF1"
            stroke="#0F766E"
            strokeWidth="1"
          />
        ))}

        {exhausts.map((ex) => (
          <g key={ex.bimId}>
            <circle cx={toX(ex.position[0])} cy={toY(ex.position[2])} r={5} fill="#E2E8F0" stroke="#334155" strokeWidth="1" />
            <text x={toX(ex.position[0])} y={toY(ex.position[2]) + 2} textAnchor="middle" fontSize="5.2" fontWeight="700">EX</text>
          </g>
        ))}

        {/* Reflected Ceiling Legend */}
        <g transform="translate(16, 16)">
          <rect width="190" height="82" fill="#FFFFFF" fillOpacity={0.94} stroke="#CBD5E1" strokeWidth="1" rx="3" />
          <text x="8" y="15" fontSize="8" fontWeight="700" fill="#0F172A">REFLECTED CEILING FIXTURES</text>
          <text x="8" y="28" fontSize="7" fontFamily="IBM Plex Mono, monospace" fill="#334155">
            POP Trays: {pops.length} | Fans: {fans.length}
          </text>
          <text x="8" y="40" fontSize="7" fontFamily="IBM Plex Mono, monospace" fill="#334155">
            LED Lights: {lights.length} | Tube Lights: {tubeLights.length}
          </text>
          <text x="8" y="52" fontSize="7" fontFamily="IBM Plex Mono, monospace" fill="#334155">
            AC Units: {acUnits.length} | Exhaust/Diff: {exhausts.length + diffusers.length}
          </text>
          <text x="8" y="64" fontSize="7" fontFamily="IBM Plex Mono, monospace" fill="#CA8A04">
            Conduit Loops: {conduits.length} Nos
          </text>
          <text x="8" y="76" fontSize="6.8" fontFamily="IBM Plex Mono, monospace" fill="#475569">
            Clg Ht: {formatLength(project.spec.floorHeightM - 0.16, unitSystem)}
          </text>
          <text x="8" y="88" fontSize="6.6" fontWeight="600" fontFamily="IBM Plex Mono, monospace" fill="#B45309">
            V2: {getCeilingStyleMeta(resolveCeilingStyle(project.spec)).shortLabel}
          </text>
        </g>

        {renderTitleBlock(
          `${floorLabel(effectiveFloor)} Reflected Ceiling Plan`,
          `A-40${effectiveFloor + 1}`,
          `V2 ${getCeilingStyleMeta(resolveCeilingStyle(project.spec)).shortLabel.toUpperCase()} + LIGHTING`
        )}
      </svg>
    );
  };

  const renderSchedules = () => {
    return (
      <div className="w-full h-full overflow-auto bg-white border border-slate-200 rounded p-4 space-y-6">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 mb-2">
            Door, Rolling Shutter &amp; Window Schedule — With Exact Sizes &amp; Grid Locations ({breakdown.openings.length})
          </h3>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 text-left">
                <th className="py-2 px-2.5">Mark</th>
                <th className="py-2 px-2.5">BIM ID</th>
                <th className="py-2 px-2.5">Type</th>
                <th className="py-2 px-2.5">Zone</th>
                <th className="py-2 px-2.5">Grid</th>
                <th className="py-2 px-2.5">Floor</th>
                <th className="py-2 px-2.5 text-right">Width</th>
                <th className="py-2 px-2.5 text-right">Height</th>
                <th className="py-2 px-2.5 text-right">Sill / Lintel</th>
                <th className="py-2 px-2.5">Material</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {breakdown.openings.map((o) => (
                <tr
                  key={o.bimId}
                  onClick={() => onSelectElement(o.bimId)}
                  className={`cursor-pointer hover:bg-blue-50 ${selectedId === o.bimId ? 'bg-blue-50 font-medium' : ''}`}
                >
                  <td className="py-1.5 px-2.5 font-mono font-bold text-slate-900">{o.mark}</td>
                  <td className="py-1.5 px-2.5 font-mono text-blue-700">{o.bimId}</td>
                  <td className="py-1.5 px-2.5 uppercase">{o.category}</td>
                  <td className="py-1.5 px-2.5">
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${o.zone === 'External' ? 'bg-sky-50 text-sky-800' : 'bg-amber-50 text-amber-800'}`}>
                      {o.zone}
                    </span>
                  </td>
                  <td className="py-1.5 px-2.5 font-mono">{o.gridRef}</td>
                  <td className="py-1.5 px-2.5">{o.floorName}</td>
                  <td className="py-1.5 px-2.5 text-right font-mono">{formatLength(o.widthM, unitSystem)}</td>
                  <td className="py-1.5 px-2.5 text-right font-mono">{formatLength(o.heightM, unitSystem)}</td>
                  <td className="py-1.5 px-2.5 text-right font-mono text-slate-600">
                    {formatLength(o.sillM, unitSystem)} / {formatLength(o.lintelM, unitSystem)}
                  </td>
                  <td className="py-1.5 px-2.5 text-slate-600">{o.material}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-slate-900 mb-2">
            Room-Wise Area, Wall, Ceiling &amp; Openings Schedule ({breakdown.roomWise.length})
          </h3>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 text-left">
                <th className="py-2 px-2.5">Room Name</th>
                <th className="py-2 px-2.5">Floor</th>
                <th className="py-2 px-2.5">Grid Bay</th>
                <th className="py-2 px-2.5 text-right">L × W</th>
                <th className="py-2 px-2.5 text-right">Area</th>
                <th className="py-2 px-2.5">Doors / Windows</th>
                <th className="py-2 px-2.5">Floor Finish</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {breakdown.roomWise.map((rm, idx) => (
                <tr key={`${rm.roomId}-${idx}`}>
                  <td className="py-1.5 px-2.5 font-medium text-slate-900">{rm.roomName}</td>
                  <td className="py-1.5 px-2.5">{rm.floorName}</td>
                  <td className="py-1.5 px-2.5 font-mono">{rm.gridBay}</td>
                  <td className="py-1.5 px-2.5 text-right font-mono">
                    {formatLength(rm.widthM, unitSystem)} × {formatLength(rm.lengthM, unitSystem)}
                  </td>
                  <td className="py-1.5 px-2.5 text-right font-mono font-medium">
                    {formatArea(rm.areaSqm, unitSystem)}
                  </td>
                  <td className="py-1.5 px-2.5 text-[11px] text-slate-600">
                    D: {rm.doorSizes} · W: {rm.windowSizes}
                  </td>
                  <td className="py-1.5 px-2.5 text-slate-600">{rm.floorFinish}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-slate-900 mb-2">
            Structural Grid Node Schedule ({breakdown.gridWise.length} Intersections)
          </h3>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 text-left">
                <th className="py-2 px-2.5">Grid Node</th>
                <th className="py-2 px-2.5">Role</th>
                <th className="py-2 px-2.5 text-right">Coord (X, Z)</th>
                <th className="py-2 px-2.5 text-right">Footings (m³)</th>
                <th className="py-2 px-2.5 text-right">Columns (m³)</th>
                <th className="py-2 px-2.5 text-right">Beams (m³)</th>
                <th className="py-2 px-2.5 text-right">Est. Rebar (kg)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {breakdown.gridWise.map((g) => (
                <tr key={g.gridId}>
                  <td className="py-1.5 px-2.5 font-mono font-bold text-red-700">{g.gridId}</td>
                  <td className="py-1.5 px-2.5">{g.structuralRole}</td>
                  <td className="py-1.5 px-2.5 text-right font-mono">({g.xM}m, {g.zM}m)</td>
                  <td className="py-1.5 px-2.5 text-right font-mono">{g.footingCount} ({g.footingConcreteCum})</td>
                  <td className="py-1.5 px-2.5 text-right font-mono">{g.columnCount} ({g.columnConcreteCum})</td>
                  <td className="py-1.5 px-2.5 text-right font-mono">{g.beamCount} ({g.beamConcreteCum})</td>
                  <td className="py-1.5 px-2.5 text-right font-mono font-semibold">{g.estRebarKg} kg</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const floorOptionsList = sheet === 'structure' ? structureFloors : habitableFloors;
  const floorSelectVal =
    sheet === 'structure'
      ? structureFloors.includes(activeFloor)
        ? activeFloor
        : 0
      : effectiveFloor;

  return (
    <div className="w-full h-full flex flex-col bg-slate-100 p-2.5 md:p-3 gap-2 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-2.5 py-2 rounded border border-slate-200 shrink-0">
        <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-0.5 rounded" role="tablist" aria-label="2D CAD drawing sheet tabs">
          {(
            [
              ['plan', 'Floor Plan'],
              ['structure', 'Structure Plan'],
              ['elevation', 'Elevation Plan'],
              ['stair', 'Stair Plan'],
              ['ceiling', 'Ceiling Plan'],
              ['section', 'Section A-A'],
              ['schedules', 'Schedules'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={sheet === k}
              data-testid={`sheet-tab-${k}`}
              onClick={() => setSheet(k)}
              className={`px-2 py-1 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
                sheet === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(sheet === 'plan' || sheet === 'structure' || sheet === 'stair' || sheet === 'ceiling') && (
            <select
              aria-label="Drawing floor selector"
              data-testid="drawing-floor-select"
              value={floorSelectVal}
              onChange={(e) => onChangeFloor(Number(e.target.value))}
              className="text-xs border border-slate-200 rounded px-2 py-1 bg-white text-slate-800"
            >
              {floorOptionsList.map((f) => (
                <option key={f} value={f}>
                  {floorLabel(f)}
                </option>
              ))}
            </select>
          )}

          {sheet === 'elevation' && (
            <select
              aria-label="Elevation side selector"
              data-testid="elevation-side-select"
              value={elevationSide}
              onChange={(e) => setElevationSide(e.target.value as ElevationSide)}
              className="text-xs border border-slate-200 rounded px-2 py-1 bg-white text-slate-800 font-medium"
            >
              {(Object.keys(ELEVATION_SIDE_META) as ElevationSide[]).map((side) => (
                <option key={side} value={side}>
                  {ELEVATION_SIDE_META[side].label}
                </option>
              ))}
            </select>
          )}

          {sheet !== 'schedules' && (
            <button
              type="button"
              onClick={() => setShowGrid((v) => !v)}
              className={`px-2 py-1 text-xs rounded border whitespace-nowrap shrink-0 ${
                showGrid ? 'bg-red-50 border-red-300 text-red-700' : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              Grids
            </button>
          )}

          {sheet === 'plan' && (
            <button
              type="button"
              onClick={() => setShowMepOverlay((v) => !v)}
              className={`px-2 py-1 text-xs rounded border whitespace-nowrap shrink-0 ${
                showMepOverlay ? 'bg-blue-50 border-blue-300 text-blue-700' : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              MEP Overlay
            </button>
          )}

          {(sheet === 'plan' || sheet === 'structure' || sheet === 'ceiling') && (
            <button
              type="button"
              onClick={() => setShowDims((v) => !v)}
              className={`px-2 py-1 text-xs rounded border whitespace-nowrap shrink-0 ${
                showDims ? 'bg-blue-50 border-blue-300 text-blue-700' : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              Dimensions
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 relative">
        {sheet === 'plan' && renderFloorPlan()}
        {sheet === 'structure' && renderStructurePlan()}
        {sheet === 'elevation' && renderElevationOrSection(false)}
        {sheet === 'stair' && renderStairPlan()}
        {sheet === 'ceiling' && renderCeilingPlan()}
        {sheet === 'section' && renderElevationOrSection(true)}
        {sheet === 'schedules' && renderSchedules()}

        {/* QR-Tagged Sheet Revision Stamp */}
        <div
          data-testid="cad-qr-revision-stamp"
          className="hidden sm:flex items-center gap-2 bg-white/95 border border-slate-300 shadow-sm rounded px-2 py-1.5 absolute bottom-3 left-3 pointer-events-none"
        >
          <svg
            viewBox="0 0 21 21"
            width="36"
            height="36"
            shapeRendering="crispEdges"
            aria-label={`Sheet ${revStamp.revCode} QR code`}
          >
            <rect width="21" height="21" fill="#FFFFFF" />
            {revStamp.qrMatrix.map((row, y) =>
              row.map((cell, x) =>
                cell ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#0F172A" /> : null
              )
            )}
          </svg>
          <div className="leading-tight">
            <div className="text-[10px] font-mono font-bold text-slate-900">
              {revStamp.revCode} · {sheet.toUpperCase()}
            </div>
            <div className="text-[9px] font-mono text-slate-500">
              HASH {revStamp.hash}
            </div>
            <div className="text-[9px] text-slate-500 truncate max-w-[120px]">
              {project.spec.projectName}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
