import type { EqPoint, Equaliser } from './equaliser';
import { FX_PRESETS, type PresetFamily } from './hyperframes/fx-presets';
import { fxNode, type FxNode } from './hyperframes/fx-registry';

export type SoundFamily = 'music' | PresetFamily;

export type ReadySound = { readonly id: string; readonly family: SoundFamily; readonly name: string; readonly hint: string; readonly points: readonly EqPoint[]; readonly effects?: readonly FxNode[] };

export const SOUND_FAMILIES: readonly { readonly id: SoundFamily; readonly name: string; readonly hint: string }[] = [
  { id: 'music', name: 'Music', hint: 'bass, drums and tone for songs' },
  { id: 'voice', name: 'Voice', hint: 'clearer, fuller speech' },
  { id: 'repair', name: 'Repair', hint: 'fix rumble, boom, harshness and gaps' },
  { id: 'character', name: 'Character', hint: 'telephone, radio, megaphone and funny voices' },
  { id: 'space', name: 'Space', hint: 'rooms, halls and echoes' },
];

const PUNCH_SQUEEZE = fxNode('compressor', { threshold: -20, ratio: 4, attack: 10, release: 150, knee: 2, makeup: 2 });

const MUSIC: readonly ReadySound[] = [
  { id: 'flat', family: 'music', name: 'Flat', hint: 'the sound as it was recorded', points: [] },
  { id: 'bass', family: 'music', name: 'Bass boost', hint: 'more low end', points: [{ hz: 100, db: 6 }, { hz: 12_000, db: 0 }] },
  { id: 'drums', family: 'music', name: 'Drum punch', hint: 'kick lifted by a low shelf, peaks held level', points: [{ hz: 80, db: 5 }, { hz: 400, db: -3 }, { hz: 4000, db: 3 }, { hz: 12_000, db: 0 }], effects: [PUNCH_SQUEEZE] },
  { id: 'bright', family: 'music', name: 'Bright', hint: 'crisp top end', points: [{ hz: 100, db: 0 }, { hz: 3000, db: 2 }, { hz: 8000, db: 6 }] },
  { id: 'warm', family: 'music', name: 'Warm', hint: 'fuller lows, softer highs', points: [{ hz: 150, db: 3 }, { hz: 2500, db: -2 }, { hz: 10_000, db: -3 }] },
  { id: 'phone', family: 'music', name: 'Phone', hint: 'thin, like a phone call', points: [{ hz: 300, db: -12 }, { hz: 1500, db: 4 }, { hz: 3400, db: -12 }] },
];

export const READY_SOUNDS: readonly ReadySound[] = [...MUSIC, ...FX_PRESETS.map((preset): ReadySound => ({ id: preset.id, family: preset.family, name: preset.name, hint: preset.hint, points: [], effects: preset.nodes }))];

export const FLAT_SOUND_ID = 'flat';

export function soundOf(id: string): ReadySound | undefined {
  return READY_SOUNDS.find((row) => row.id === id);
}

export function soundsIn(family: SoundFamily): ReadySound[] {
  return READY_SOUNDS.filter((row) => row.family === family);
}

export function equaliserOf(row: ReadySound): Equaliser {
  return { points: row.points, sound: row.id, ...(row.effects ? { effects: row.effects } : {}) };
}
