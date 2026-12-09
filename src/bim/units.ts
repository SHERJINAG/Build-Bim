import type { UnitSystem } from './types';

export const FT_TO_M = 0.3048;
export const M_TO_FT = 1 / FT_TO_M;
export const SQM_TO_SQFT = 10.7639104;
export const CUM_TO_CUFT = 35.3146667;
export const KG_TO_LBS = 2.20462262;

export function feetToMeters(ft: number): number {
  return Number((ft * FT_TO_M).toFixed(3));
}

export function metersToFeet(m: number): number {
  return Number((m * M_TO_FT).toFixed(2));
}

export function formatLength(meters: number, unit: UnitSystem): string {
  if (unit === 'imperial') {
    return `${(meters * M_TO_FT).toFixed(2)} ft`;
  }
  return `${meters.toFixed(2)} m`;
}

export function formatArea(sqm: number, unit: UnitSystem): string {
  if (unit === 'imperial') {
    return `${(sqm * SQM_TO_SQFT).toFixed(1)} sq.ft`;
  }
  return `${sqm.toFixed(2)} m²`;
}

export function formatVolume(cum: number, unit: UnitSystem): string {
  if (unit === 'imperial') {
    return `${(cum * CUM_TO_CUFT).toFixed(1)} cu.ft`;
  }
  return `${cum.toFixed(2)} m³`;
}

export function formatMass(kg: number, unit: UnitSystem): string {
  if (unit === 'imperial') {
    return `${(kg * KG_TO_LBS).toFixed(1)} lb`;
  }
  return `${kg.toFixed(1)} kg`;
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function floorLabel(floorLevel: number): string {
  if (floorLevel === -1) return 'Foundation';
  if (floorLevel === 0) return 'Ground Floor';
  if (floorLevel === 1) return 'First Floor';
  if (floorLevel === 2) return 'Second Floor';
  if (floorLevel === 99) return 'Terrace / Roof';
  return `Floor ${floorLevel}`;
}
