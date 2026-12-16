import { create } from 'zustand';
import { addHistoryPart } from '../history-parts';
import { makePieceEffect, type PieceEffect } from '../legacy/cutting-room/effects/piece-effects';
import { clampLook, LOOK_KEYS, type Look, NEUTRAL_LOOK } from '../legacy/cutting-room/look/look';
import { readPieceEffects } from '../legacy/cutting-room/model/piece-effects';

/**
 * Adjustment layers, as in Premiere: a clip with no picture of its own whose colour and effects change everything on
 * screen while it lasts (the video clips and the 3D view). Several can overlap; their settings add up.
 */

export type AdjustmentLayer = {
  readonly key: number;
  readonly startS: number;
  readonly seconds: number;
  readonly look: Look;
  readonly effects: readonly PieceEffect[];
};

type AdjustmentState = { readonly layers: readonly AdjustmentLayer[] };

export const useAdjustments = create<AdjustmentState>(() => ({ layers: [] }));

export const ADJUSTMENT_LANE = 'adjustment' as const;
const NEW_LAYER_SECONDS = 5;
const SHORTEST_SECONDS = 0.1;

function nextKey(layers: readonly AdjustmentLayer[]): number {
  return layers.reduce((most, layer) => Math.max(most, layer.key), 0) + 1;
}

export function addAdjustment(atS: number): number {
  const { layers } = useAdjustments.getState();
  const key = nextKey(layers);
  useAdjustments.setState({
    layers: [...layers, { key, startS: Math.max(0, atS), seconds: NEW_LAYER_SECONDS, look: NEUTRAL_LOOK, effects: [] }],
  });
  return key;
}

export function removeAdjustment(key: number): void {
  useAdjustments.setState((state) => ({ layers: state.layers.filter((layer) => layer.key !== key) }));
}

export function adjustmentOf(key: number): AdjustmentLayer | undefined {
  return useAdjustments.getState().layers.find((layer) => layer.key === key);
}

function patch(key: number, change: (layer: AdjustmentLayer) => AdjustmentLayer): void {
  useAdjustments.setState((state) => ({ layers: state.layers.map((layer) => (layer.key === key ? change(layer) : layer)) }));
}

/** Moving a whole layer, or trimming its start or end, by a number of seconds (the timeline block's drag). */
export function shiftAdjustment(key: number, mode: 'move' | 'start' | 'end', bySeconds: number): void {
  patch(key, (layer) => {
    if (mode === 'move') return { ...layer, startS: Math.max(0, layer.startS + bySeconds) };
    if (mode === 'end') return { ...layer, seconds: Math.max(SHORTEST_SECONDS, layer.seconds + bySeconds) };
    const startS = Math.min(layer.startS + layer.seconds - SHORTEST_SECONDS, Math.max(0, layer.startS + bySeconds));
    return { ...layer, startS, seconds: layer.seconds - (startS - layer.startS) };
  });
}

export function setAdjustmentLook(key: number, look: Look): void {
  patch(key, (layer) => ({ ...layer, look: clampLook(look) }));
}

export function setAdjustmentEffect(key: number, effectId: string, strength: number): void {
  patch(key, (layer) => {
    const others = layer.effects.filter((effect) => effect.id !== effectId);
    const made = strength > 0 ? makePieceEffect(effectId, strength) : undefined;
    return { ...layer, effects: made ? [...others, made] : others };
  });
}

/** What every adjustment layer at this moment does together: looks add up, effects stack. Null when none is on. */
export function adjustmentAt(
  layers: readonly AdjustmentLayer[],
  seconds: number,
): { readonly look: Look; readonly effects: readonly PieceEffect[] } | null {
  const on = layers.filter((layer) => seconds >= layer.startS && seconds < layer.startS + layer.seconds);
  if (on.length === 0) return null;
  const look = clampLook(Object.fromEntries(LOOK_KEYS.map((name) => [name, on.reduce((sum, layer) => sum + layer.look[name], 0)])) as Look);
  return { look, effects: on.flatMap((layer) => layer.effects) };
}

/** For saving: the layers, or nothing when there are none. */
export function savedAdjustments(): readonly AdjustmentLayer[] | undefined {
  const { layers } = useAdjustments.getState();
  return layers.length > 0 ? layers : undefined;
}

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function restoreAdjustments(saved: unknown): void {
  const layers = (Array.isArray(saved) ? saved : []).flatMap((raw): AdjustmentLayer[] => {
    if (typeof raw !== 'object' || raw === null) return [];
    const record = raw as Record<string, unknown>;
    if (!finite(record.key) || !finite(record.startS) || !finite(record.seconds)) return [];
    const look = typeof record.look === 'object' && record.look !== null ? (record.look as Record<string, unknown>) : {};
    return [
      {
        key: record.key,
        startS: Math.max(0, record.startS),
        seconds: Math.max(SHORTEST_SECONDS, record.seconds),
        look: clampLook(Object.fromEntries(LOOK_KEYS.map((name) => [name, finite(look[name]) ? look[name] : 0])) as Look),
        effects: readPieceEffects(record.effects),
      },
    ];
  });
  useAdjustments.setState({ layers });
}

addHistoryPart({
  name: 'adjustments',
  kept: true,
  read: () => useAdjustments.getState().layers,
  write: (value) => useAdjustments.setState({ layers: value as readonly AdjustmentLayer[] }),
  subscribe: (listener) => useAdjustments.subscribe(listener),
});
