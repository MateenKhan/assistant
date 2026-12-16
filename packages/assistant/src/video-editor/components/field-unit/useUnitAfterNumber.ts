import { useEffect, useLayoutEffect, type RefObject } from 'react';
import { textWidth } from './measure-text';
import { placeUnit, type UnitPlace } from './unit-placement';

const UNIT_SELECTOR = '[data-field-unit]';
const STATUS_SELECTOR = '.sc-status';
const UNIT_GAP_EM = 0.3;

function isUnitPlace(value: string | undefined): value is UnitPlace {
  return value === 'inline' || value === 'below' || value === 'hidden';
}

function px(value: string): number {
  const n = Number.parseFloat(value);
  return Number.isFinite(n) ? n : 0;
}

export function placeUnitIn(row: HTMLElement): void {
  const unit = row.querySelector<HTMLElement>(UNIT_SELECTOR);
  const input = row.querySelector('input');
  if (!unit || !input) return;
  const unitStyle = getComputedStyle(unit);
  const previous = unit.dataset.unitPlace;
  const inputStyle = getComputedStyle(input);
  const inputBox = input.getBoundingClientRect();
  const status = row.querySelector(STATUS_SELECTOR);
  const placement = placeUnit({
    rowLeft: row.getBoundingClientRect().left,
    inputLeft: inputBox.left,
    inputRight: inputBox.right,
    borderLeft: px(inputStyle.borderLeftWidth),
    borderRight: px(inputStyle.borderRightWidth),
    paddingLeft: px(inputStyle.paddingLeft),
    scrollLeft: input.scrollLeft,
    textWidth: textWidth(input.value, inputStyle),
    unitWidth: textWidth(unit.textContent ?? '', unitStyle),
    gap: UNIT_GAP_EM * px(unitStyle.fontSize),
    statusLeft: status ? status.getBoundingClientRect().left : null,
    editing: document.activeElement === input,
    previous: isUnitPlace(previous) ? previous : null,
  });
  unit.style.left = `${placement.left}px`;
  unit.style.right = 'auto';
  unit.dataset.unitPlace = placement.place;
}

export function useUnitAfterNumber(row: RefObject<HTMLElement>): void {
  useLayoutEffect(() => {
    if (row.current) placeUnitIn(row.current);
  });
  useEffect(() => {
    const el = row.current;
    if (!el) return undefined;
    let pending: ReturnType<typeof setTimeout> | undefined;
    const now = () => placeUnitIn(el);
    const afterReformat = () => {
      clearTimeout(pending);
      pending = setTimeout(now);
    };
    el.addEventListener('input', now);
    el.addEventListener('focusin', afterReformat);
    el.addEventListener('focusout', afterReformat);
    const resized = new ResizeObserver((entries) => {
      if (entries.some((entry) => entry.contentRect.width > 0)) now();
    });
    resized.observe(el);
    return () => {
      clearTimeout(pending);
      el.removeEventListener('input', now);
      el.removeEventListener('focusin', afterReformat);
      el.removeEventListener('focusout', afterReformat);
      resized.disconnect();
    };
  }, [row]);
}
