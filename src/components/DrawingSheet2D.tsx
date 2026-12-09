import React, { useState } from 'react';
import type { BimElement, BimProject, UnitSystem } from '../bim/types';
import { floorLabel, formatArea, formatLength } from '../bim/units';

interface DrawingSheet2DProps {
  project: BimProject;
  unitSystem: UnitSystem;
  selectedId: string | null;
  onSelectElement: (bimId: string | null) => void;
  activeFloor: number;
  onChangeFloor: (f: number) => void;
}

type SheetKind = 'plan' | 'elevation' | 'section' | 'schedules';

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
  const [showMepOverlay, setShowMepOverlay] = useState(true);
  const [showDims, setShowDims] = useState(true);

  const svgW = 860;
  const svgH = 620;
  const pxPerM = Math.min(
    28,
    (svgW - 150) / Math.max(8, project.spec.plotWidthM),
    (svgH - 145) / Math.max(10, project.spec.plotLengthM)
  );
  const cx = svgW / 2;
  const cy = svgH / 2 - 14;

  const plotW = project.spec.plotWidthM * pxPerM;
  const plotL = project.spec.plotLengthM * pxPerM;

  const floorEls = project.elements.filter((e) => e.floorLevel === activeFloor);
  const floorRooms = project.rooms.filter((r) => r.floorLevel === activeFloor);

  const toX = (m: number) => cx + m * pxPerM;
  const toY = (m: number) => cy + m * pxPerM;

  const floors = Array.from({ length: project.spec.floorsCount }, (_, i) => i);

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
      activeFloor === 0
        ? project.elements.filter(
            (e) =>
              e.category === 'septic_tank' ||
              e.category === 'borewell' ||
              e.category === 'street_light' ||
              e.category === 'tree' ||
              (e.category === 'tank' && e.floorLevel === 0) ||
              (e.category === 'backfill' && (e.name.toLowerCase().includes('lawn') || e.color === '#16A34A'))
          )
        : project.elements.filter(
            (e) =>
              e.floorLevel === activeFloor &&
              e.category === 'backfill' &&
              (e.name.toLowerCase().includes('lawn') || e.color === '#16A34A')
          );
    const mepRoutes = project.elements.filter(
      (e) =>
        (e.floorLevel === activeFloor || (activeFloor === 0 && e.floorLevel === 0)) &&
        e.routePoints &&
        e.routePoints.length >= 2
    );
    const extItems = floorEls.filter(
      (e) => e.category === 'compound_wall' || e.category === 'gate' || e.category === 'balcony'
    );

    return (
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="w-full h-full bg-[#FCFDFE] border border-slate-200 rounded"
      >
        <defs>
          <pattern id="cad-grid" width={pxPerM} height={pxPerM} patternUnits="userSpaceOnUse">
            <path d={`M ${pxPerM} 0 L 0 0 0 ${pxPerM}`} fill="none" stroke="#E2E8F0" strokeWidth="0.6" />
          </pattern>
        </defs>

        <rect width={svgW} height={svgH} fill="url(#cad-grid)" />

        {/* Plot Boundary */}
        <rect
          x={cx - plotW / 2}
          y={cy - plotL / 2}
          width={plotW}
          height={plotL}
          fill="#F8FAFC"
          stroke="#475569"
          strokeWidth="1.5"
          strokeDasharray="6 3"
        />

        {/* Room Fills & Labels (including Open-to-Below Voids) */}
        {floorRooms.map((rm, idx) => {
          const rx = toX(rm.x - rm.width / 2);
          const ry = toY(rm.z - rm.depth / 2);
          const rw = rm.width * pxPerM;
          const rd = rm.depth * pxPerM;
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
              <text
                x={toX(rm.x)}
                y={toY(rm.z) - 4}
                textAnchor="middle"
                fontSize="10"
                fontWeight="600"
                fill={rm.isVoid ? '#64748B' : '#1E293B'}
              >
                {rm.name}
              </text>
              <text
                x={toX(rm.x)}
                y={toY(rm.z) + 9}
                textAnchor="middle"
                fontSize="8.5"
                fontFamily="IBM Plex Mono, monospace"
                fill="#475569"
              >
                {formatArea(rm.width * rm.depth, unitSystem)}
              </text>
            </g>
          );
        })}

        {/* Exterior Compound, Curved Porticos & Balconies */}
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

        {/* Site Utilities, Street Lights, Sump, Septic Tank, Borewell & Trees */}
        {siteItems.map((el) => {
          const sx = toX(el.position[0]);
          const sy = toY(el.position[2]);
          const sw = Math.max(6, el.dimensions[0] * pxPerM);
          const sd = Math.max(6, el.dimensions[2] * pxPerM);
          const stroke = selectedId === el.bimId ? '#2563EB' : '#0F766E';
          if (el.category === 'backfill') {
            return (
              <g key={el.bimId} className="cursor-pointer" onClick={() => onSelectElement(el.bimId)}>
                <rect
                  x={sx - sw / 2}
                  y={sy - sd / 2}
                  width={sw}
                  height={sd}
                  fill="#DCFCE7"
                  fillOpacity={0.75}
                  stroke={selectedId === el.bimId ? '#2563EB' : '#16A34A'}
                  strokeWidth={1.1}
                  strokeDasharray="3 2"
                />
              </g>
            );
          }
          if (el.category === 'tree') {
            return (
              <g key={el.bimId} className="cursor-pointer" onClick={() => onSelectElement(el.bimId)}>
                <circle cx={sx} cy={sy} r={Math.max(8, el.dimensions[0] * pxPerM * 0.42)} fill="#DCFCE7" fillOpacity={0.8} stroke={selectedId === el.bimId ? '#2563EB' : '#15803D'} strokeWidth={1.2} />
                <circle cx={sx} cy={sy} r={2.2} fill="#78350F" />
              </g>
            );
          }
          if (el.category === 'street_light') {
            return (
              <g key={el.bimId} className="cursor-pointer" onClick={() => onSelectElement(el.bimId)}>
                <circle cx={sx} cy={sy} r={5} fill="#FEF08A" stroke={selectedId === el.bimId ? '#2563EB' : '#CA8A04'} strokeWidth={1.3} />
                <text x={sx} y={sy - 7} textAnchor="middle" fontSize="6.5" fill="#854D0E">SL</text>
              </g>
            );
          }
          if (el.category === 'borewell') {
            return (
              <g key={el.bimId} className="cursor-pointer" onClick={() => onSelectElement(el.bimId)}>
                <rect x={sx - sw / 2} y={sy - sd / 2} width={sw} height={sd} fill="#E2E8F0" stroke={stroke} strokeWidth={1.2} rx={2} />
                <circle cx={sx} cy={sy} r={4} fill="#0284C7" stroke="#0F172A" strokeWidth={1} />
                <text x={sx} y={sy + sd / 2 + 8} textAnchor="middle" fontSize="6.8" fontWeight="600" fill="#0F172A">BW</text>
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
                strokeWidth={1.2}
                strokeDasharray="3 2"
                rx={2}
              />
              <text x={sx} y={sy + 3} textAnchor="middle" fontSize="6.8" fontWeight="600" fill="#0F172A">
                {el.category === 'septic_tank' ? 'SEPTIC' : 'SUMP'}
              </text>
            </g>
          );
        })}

        {/* Interior Furniture */}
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
                      : el.category === 'tap'
                        ? 'TAP'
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
                : '#FFFFFF';
          return (
            <g
              key={el.bimId}
              className="cursor-pointer"
              onClick={() => onSelectElement(el.bimId)}
            >
              <rect
                x={toX(el.position[0] - el.dimensions[0] / 2)}
                y={toY(el.position[2] - el.dimensions[2] / 2)}
                width={fw}
                height={fd}
                fill={fillCol}
                stroke={selectedId === el.bimId ? '#2563EB' : '#64748B'}
                strokeWidth={selectedId === el.bimId ? 2 : 1}
                rx={rx}
              />
              <text
                x={toX(el.position[0])}
                y={toY(el.position[2]) + 3}
                textAnchor="middle"
                fontSize={el.category === 'tap' ? '5.5' : el.category === 'icu_equipment' ? '6' : '7'}
                fontWeight={el.category === 'xray_scanner' || el.category === 'icu_equipment' ? '700' : '400'}
                fill="#334155"
              >
                {shortLabel}
              </text>
            </g>
          );
        })}

        {/* Staircase Dual-Flight Dog-Legged Plan */}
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
            <g
              key={st.bimId}
              className="cursor-pointer"
              onClick={() => onSelectElement(st.bimId)}
            >
              <rect x={sx} y={sy} width={sw} height={sd} fill="#F8FAFC" stroke="#334155" strokeWidth="1.2" />
              {/* Mid-Landing zone (rear) */}
              <rect x={sx} y={sy} width={sw} height={landH} fill="#E2E8F0" stroke="#475569" strokeWidth="0.9" />
              {/* Central Stairwell Void Divider */}
              <rect x={sx + fW} y={sy + landH} width={gapPx} height={runH} fill="#CBD5E1" stroke="#64748B" strokeWidth="0.6" />
              {/* Flight 1 (Left) & Flight 2 (Right) Treads */}
              {treads.map((t) => {
                const ty = sy + landH + (runH * (t + 1)) / 8;
                return (
                  <g key={t}>
                    <line x1={sx} y1={ty} x2={sx + fW} y2={ty} stroke="#475569" strokeWidth="0.85" />
                    <line x1={sx + fW + gapPx} y1={ty} x2={sx + sw} y2={ty} stroke="#475569" strokeWidth="0.85" />
                  </g>
                );
              })}
              <line
                x1={sx + fW / 2}
                y1={sy + sd - 4}
                x2={sx + fW / 2}
                y2={sy + landH + 4}
                stroke="#0F172A"
                strokeWidth="1.1"
              />
              <text x={sx + fW / 2} y={sy + landH + runH * 0.55} textAnchor="middle" fontSize="6.5" fontWeight="bold" fill="#0F172A">
                UP
              </text>
              <text x={sx + sw / 2} y={sy + landH * 0.62} textAnchor="middle" fontSize="6" fill="#334155">
                LANDING
              </text>
            </g>
          );
        })}

        {/* Blockwork Masonry Walls & Curved Bay Walls */}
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

        {/* Aerocon 100mm Prefab Panels (Teal Distinct CAD Symbol) */}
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

        {/* Heavy Industrial Machinery Footprint */}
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
            <text
              x={toX(m.position[0])}
              y={toY(m.position[2]) + 3}
              textAnchor="middle"
              fontSize="8"
              fontWeight="700"
              fill="#1E3A8A"
            >
              {m.name.slice(0, 18)}
            </text>
          </g>
        ))}

        {/* RCC Columns (Square or Cylindrical) */}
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

        {/* Doors with Swing Arc */}
        {doors.map((d) => {
          const dw = d.dimensions[0] * pxPerM;
          const dd = d.dimensions[2] * pxPerM;
          const horiz = dw >= dd;
          const span = Math.max(dw, dd);
          const dx = toX(d.position[0] - d.dimensions[0] / 2);
          const dy = toY(d.position[2] - d.dimensions[2] / 2);
          return (
            <g key={d.bimId} className="cursor-pointer" onClick={() => onSelectElement(d.bimId)}>
              <rect
                x={dx}
                y={dy}
                width={Math.max(4, dw)}
                height={Math.max(4, dd)}
                fill="#FFFFFF"
                stroke="#92400E"
                strokeWidth="1.2"
              />
              {horiz ? (
                <path
                  d={`M ${dx} ${dy} A ${span} ${span} 0 0 1 ${dx + span} ${dy - span} L ${dx} ${dy}`}
                  fill="none"
                  stroke="#B45309"
                  strokeWidth="0.9"
                  strokeDasharray="2 2"
                />
              ) : (
                <path
                  d={`M ${dx} ${dy} A ${span} ${span} 0 0 1 ${dx + span} ${dy + span} L ${dx} ${dy}`}
                  fill="none"
                  stroke="#B45309"
                  strokeWidth="0.9"
                  strokeDasharray="2 2"
                />
              )}
            </g>
          );
        })}

        {/* Rolling Shutters */}
        {shutters.map((s) => (
          <rect
            key={s.bimId}
            x={toX(s.position[0] - s.dimensions[0] / 2)}
            y={toY(s.position[2] - s.dimensions[2] / 2)}
            width={Math.max(5, s.dimensions[0] * pxPerM)}
            height={Math.max(5, s.dimensions[2] * pxPerM)}
            fill="#CBD5E1"
            stroke={selectedId === s.bimId ? '#2563EB' : '#334155'}
            strokeWidth="1.4"
            strokeDasharray="3 1"
            className="cursor-pointer"
            onClick={() => onSelectElement(s.bimId)}
          />
        ))}

        {/* Windows */}
        {windows.map((win) => (
          <rect
            key={win.bimId}
            x={toX(win.position[0] - win.dimensions[0] / 2)}
            y={toY(win.position[2] - win.dimensions[2] / 2)}
            width={Math.max(4, win.dimensions[0] * pxPerM)}
            height={Math.max(4, win.dimensions[2] * pxPerM)}
            fill="#38BDF8"
            stroke="#0369A1"
            strokeWidth="1.2"
            className="cursor-pointer"
            onClick={() => onSelectElement(win.bimId)}
          />
        ))}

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
                strokeWidth={m.category === 'duct' ? 4 : 2}
                strokeDasharray={m.discipline === 'Electrical' ? '4 2' : undefined}
                className="cursor-pointer"
                onClick={() => onSelectElement(m.bimId)}
              />
            );
          })}

        {/* Dimension Chains */}
        {showDims && (
          <g stroke="#2563EB" fill="#1E40AF" fontSize="10" fontFamily="IBM Plex Mono, monospace">
            {/* Plot Width Top Dimension */}
            <line x1={cx - plotW / 2} y1={cy - plotL / 2 - 18} x2={cx + plotW / 2} y2={cy - plotL / 2 - 18} strokeWidth="1" />
            <line x1={cx - plotW / 2} y1={cy - plotL / 2 - 23} x2={cx - plotW / 2} y2={cy - plotL / 2 - 13} strokeWidth="1" />
            <line x1={cx + plotW / 2} y1={cy - plotL / 2 - 23} x2={cx + plotW / 2} y2={cy - plotL / 2 - 13} strokeWidth="1" />
            <text x={cx} y={cy - plotL / 2 - 24} textAnchor="middle" stroke="none">
              Plot Width: {formatLength(project.spec.plotWidthM, unitSystem)}
            </text>

            {/* Plot Length Right Dimension */}
            <line x1={cx + plotW / 2 + 20} y1={cy - plotL / 2} x2={cx + plotW / 2 + 20} y2={cy + plotL / 2} strokeWidth="1" />
            <line x1={cx + plotW / 2 + 15} y1={cy - plotL / 2} x2={cx + plotW / 2 + 25} y2={cy - plotL / 2} strokeWidth="1" />
            <line x1={cx + plotW / 2 + 15} y1={cy + plotL / 2} x2={cx + plotW / 2 + 25} y2={cy + plotL / 2} strokeWidth="1" />
            <text
              x={cx + plotW / 2 + 34}
              y={cy}
              textAnchor="middle"
              stroke="none"
              transform={`rotate(-90 ${cx + plotW / 2 + 34} ${cy})`}
            >
              Plot Depth: {formatLength(project.spec.plotLengthM, unitSystem)}
            </text>
          </g>
        )}

        {/* North Arrow */}
        <g transform="translate(800, 48)">
          <circle r="18" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1" />
          <polygon points="0,-13 5,6 0,2 -5,6" fill="#0F172A" />
          <text y="-22" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0F172A">N</text>
        </g>

        {/* CAD Title Block */}
        <g transform={`translate(16, ${svgH - 46})`}>
          <rect width={svgW - 32} height="34" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
          <text x="12" y="21" fontSize="11" fontWeight="700" fill="#0F172A">
            {project.spec.projectName} — {floorLabel(activeFloor)} Plan
          </text>
          <text x={svgW - 46} y="21" textAnchor="end" fontSize="10" fontFamily="IBM Plex Mono, monospace" fill="#475569">
            DWG: A-10{activeFloor + 1} · {project.spec.concreteGrade} / {project.spec.steelGrade} · {unitSystem.toUpperCase()}
          </text>
        </g>
      </svg>
    );
  };

  const renderElevationOrSection = (isSection: boolean) => {
    const totalH = 0.45 + project.spec.floorsCount * project.spec.floorHeightM;
    const groundY = svgH - 115;
    const scale = Math.min(
      28,
      (svgW - 190) / Math.max(8, project.spec.plotWidthM),
      (groundY - 85) / Math.max(6, totalH + 2.5)
    );
    const relevant = project.elements.filter((e) =>
      isSection
        ? ['footing', 'pcc', 'pedestal', 'column', 'beam', 'slab', 'wall', 'aerocon_panel', 'stair', 'tank', 'septic_tank', 'borewell', 'parapet', 'industrial_machine', 'peb_portal', 'peb_purlin'].includes(e.category)
        : ['wall', 'aerocon_panel', 'door', 'rolling_shutter', 'window', 'balcony', 'parapet', 'canopy', 'facade_louver', 'roof', 'peb_portal', 'tank', 'gate', 'compound_wall', 'street_light', 'tree', 'borewell'].includes(e.category)
    );

    return (
      <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-full bg-[#FCFDFE] border border-slate-200 rounded">
        {/* Ground datum */}
        <line x1="60" y1={groundY} x2={svgW - 60} y2={groundY} stroke="#15803D" strokeWidth="2" />
        <text x="64" y={groundY - 6} fontSize="9" fontFamily="IBM Plex Mono, monospace" fill="#15803D">
          GL ±0.00
        </text>

        {relevant.map((el) => {
          const ex = cx + (el.position[0] - el.dimensions[0] / 2) * scale;
          const ey = groundY - (el.position[1] + el.dimensions[1]) * scale;
          const ew = Math.max(2, el.dimensions[0] * scale);
          const eh = Math.max(2, el.dimensions[1] * scale);
          const stroke = selectedId === el.bimId ? '#2563EB' : '#334155';
          const sw = selectedId === el.bimId ? 2 : 0.8;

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

          return (
            <rect
              key={el.bimId}
              x={ex}
              y={ey}
              width={ew}
              height={eh}
              rx={el.shapeProfile === 'curved_arc' ? 4 : 0}
              fill={el.color}
              fillOpacity={el.category === 'window' ? 0.55 : isSection && el.category === 'wall' ? 0.3 : 0.85}
              stroke={stroke}
              strokeWidth={sw}
              className="cursor-pointer"
              onClick={() => onSelectElement(el.bimId)}
            />
          );
        })}

        {/* Floor Datum Lines & Height Dimensions */}
        {Array.from({ length: project.spec.floorsCount + 1 }, (_, idx) => {
          const hM = 0.45 + idx * project.spec.floorHeightM;
          const ly = groundY - hM * scale;
          return (
            <g key={idx}>
              <line x1="90" y1={ly} x2={svgW - 90} y2={ly} stroke="#94A3B8" strokeWidth="0.7" strokeDasharray="4 4" />
              <text x="92" y={ly - 4} fontSize="9" fontFamily="IBM Plex Mono, monospace" fill="#334155">
                {idx === project.spec.floorsCount ? 'Terrace' : `FFL +${formatLength(hM, unitSystem)}`}
              </text>
            </g>
          );
        })}

        <text x={svgW - 85} y={groundY - (totalH * scale) / 2} fontSize="10" fontFamily="IBM Plex Mono, monospace" fill="#1D4ED8">
          Total Ht: {formatLength(totalH, unitSystem)}
        </text>

        <g transform={`translate(16, ${svgH - 46})`}>
          <rect width={svgW - 32} height="34" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
          <text x="12" y="21" fontSize="11" fontWeight="700" fill="#0F172A">
            {project.spec.projectName} — {isSection ? 'Structural Cross Section A-A' : 'Front South Elevation'}
          </text>
          <text x={svgW - 46} y="21" textAnchor="end" fontSize="10" fontFamily="IBM Plex Mono, monospace" fill="#475569">
            DWG: {isSection ? 'A-301' : 'A-201'} · SCALE 1:100
          </text>
        </g>
      </svg>
    );
  };

  const renderSchedules = () => {
    const openings: BimElement[] = project.elements.filter(
      (e) => e.category === 'door' || e.category === 'window' || e.category === 'rolling_shutter'
    );
    return (
      <div className="w-full h-full overflow-auto bg-white border border-slate-200 rounded p-4 space-y-6">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 mb-2">Door & Window Schedule (Model Derived)</h3>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 text-left">
                <th className="py-2 px-3">BIM ID</th>
                <th className="py-2 px-3">Type</th>
                <th className="py-2 px-3">Name</th>
                <th className="py-2 px-3">Floor</th>
                <th className="py-2 px-3 text-right">Width</th>
                <th className="py-2 px-3 text-right">Height</th>
                <th className="py-2 px-3">Material</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {openings.map((o) => (
                <tr
                  key={o.bimId}
                  onClick={() => onSelectElement(o.bimId)}
                  className={`cursor-pointer hover:bg-blue-50 ${selectedId === o.bimId ? 'bg-blue-50 font-medium' : ''}`}
                >
                  <td className="py-1.5 px-3 font-mono text-blue-700">{o.bimId}</td>
                  <td className="py-1.5 px-3 uppercase">{o.category}</td>
                  <td className="py-1.5 px-3">{o.name}</td>
                  <td className="py-1.5 px-3">{floorLabel(o.floorLevel)}</td>
                  <td className="py-1.5 px-3 text-right font-mono">
                    {formatLength(Math.max(o.dimensions[0], o.dimensions[2]), unitSystem)}
                  </td>
                  <td className="py-1.5 px-3 text-right font-mono">
                    {formatLength(o.dimensions[1], unitSystem)}
                  </td>
                  <td className="py-1.5 px-3 text-slate-600">{o.material}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-slate-900 mb-2">Room Area Schedule</h3>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 text-left">
                <th className="py-2 px-3">Room ID</th>
                <th className="py-2 px-3">Room Name</th>
                <th className="py-2 px-3">Floor</th>
                <th className="py-2 px-3 text-right">Dimensions</th>
                <th className="py-2 px-3 text-right">Area</th>
                <th className="py-2 px-3">Floor Finish</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {project.rooms.map((rm, idx) => (
                <tr key={`${rm.id}-${idx}`}>
                  <td className="py-1.5 px-3 font-mono text-slate-600">{rm.id}</td>
                  <td className="py-1.5 px-3 font-medium text-slate-900">{rm.name}</td>
                  <td className="py-1.5 px-3">{floorLabel(rm.floorLevel)}</td>
                  <td className="py-1.5 px-3 text-right font-mono">
                    {formatLength(rm.width, unitSystem)} × {formatLength(rm.depth, unitSystem)}
                  </td>
                  <td className="py-1.5 px-3 text-right font-mono font-medium">
                    {formatArea(rm.width * rm.depth, unitSystem)}
                  </td>
                  <td className="py-1.5 px-3 text-slate-600">{rm.floorFinish}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="w-full h-full flex flex-col bg-slate-100 p-3 gap-2.5 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-3 py-2 rounded border border-slate-200 shrink-0">
        <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded">
          {(
            [
              ['plan', 'Floor Plan'],
              ['elevation', 'Front Elevation'],
              ['section', 'Section A-A'],
              ['schedules', 'Schedules'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setSheet(k)}
              className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
                sheet === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {sheet === 'plan' && (
            <>
              <select
                aria-label="Drawing floor selector"
                value={activeFloor}
                onChange={(e) => onChangeFloor(Number(e.target.value))}
                className="text-xs border border-slate-200 rounded px-2 py-1 bg-white text-slate-800"
              >
                {floors.map((f) => (
                  <option key={f} value={f}>
                    {floorLabel(f)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setShowMepOverlay((v) => !v)}
                className={`px-2.5 py-1 text-xs rounded border whitespace-nowrap shrink-0 ${
                  showMepOverlay ? 'bg-blue-50 border-blue-300 text-blue-700' : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                MEP Overlay
              </button>
              <button
                type="button"
                onClick={() => setShowDims((v) => !v)}
                className={`px-2.5 py-1 text-xs rounded border whitespace-nowrap shrink-0 ${
                  showDims ? 'bg-blue-50 border-blue-300 text-blue-700' : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                Dimensions
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0">
        {sheet === 'plan' && renderFloorPlan()}
        {sheet === 'elevation' && renderElevationOrSection(false)}
        {sheet === 'section' && renderElevationOrSection(true)}
        {sheet === 'schedules' && renderSchedules()}
      </div>
    </div>
  );
};
