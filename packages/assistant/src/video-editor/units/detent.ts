import { UNITS, decimalsForValue, trim, type UnitId } from './units';

export interface DetentRequest {
  unit: UnitId;
  value: number;
  stepMm?: number;
  unitless?: boolean;
  maxDecimals?: number;
}

export interface Detent {
  step: number;
  decimals: number;
  askedStep: number;
  floored: boolean;
  wholeUnitStep: number | null;
}

function wholeUnitStepFor(unit: DetentRequest['unit'], mmPer: number, unitless: boolean): number | null {
  if (unitless) return null;
  if (mmPer <= 30) return 1;
  return unit === 'ft' ? UNITS.in.mmPer / mmPer : null;
}

function wholeMmDecimals(unit: UnitId): number {
  return unit === 'm' ? 3 : 2;
}

export function detentFor(req: DetentRequest): Detent {
  const { unit, value, stepMm, unitless = false, maxDecimals } = req;
  const spec = UNITS[unit];

  const wholeUnitStep = wholeUnitStepFor(unit, spec.mmPer, unitless);

  const askedStep =
    stepMm !== undefined && Number.isFinite(stepMm) && stepMm !== 0
      ? Math.abs(stepMm) / spec.mmPer
      : (wholeUnitStep ?? spec.step);

  const wanted = decimalsForValue(unit, value, askedStep * spec.mmPer);
  const ceiling = Math.max(1, Math.min(wanted, maxDecimals ?? wholeMmDecimals(unit)));
  const decimals = value !== 0 && trim(value / spec.mmPer, ceiling) === '0' ? wanted : ceiling;

  const visible = 10 ** -decimals;
  const step = Math.max(askedStep, visible);

  return { step, decimals, askedStep, floored: step > askedStep, wholeUnitStep };
}
