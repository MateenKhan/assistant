export type InstrumentTypeRow = {
  readonly id: string;
  readonly name: string;
  readonly caption: string;
  readonly padNames?: readonly string[];
};

const SHAKER_BODIES = ['Soft', 'Bright', 'Egg', 'Cabasa'] as const;
const SHAKER_STYLES = ['short', 'long', 'double', 'roll'] as const;
const TAMBOURINE_BODIES = ['Small', 'Bright', 'Dark', 'Headed'] as const;
const TAMBOURINE_STYLES = ['tap', 'shake', 'double', 'roll'] as const;

function crossedNames(bodies: readonly string[], styles: readonly string[]): readonly string[] {
  return bodies.flatMap((body) => styles.map((style) => `${body} ${style}`));
}

function typeRow(id: string, name: string, caption: string = name, padNames?: readonly string[]): InstrumentTypeRow {
  return padNames ? { id, name, caption, padNames } : { id, name, caption };
}

const TYPE_ROWS: Readonly<Record<string, readonly InstrumentTypeRow[]>> = {
  drums: [
    typeRow('acoustic', 'Acoustic kit', 'Acoustic'),
    typeRow('electronic', 'Electronic kit', 'Electronic'),
    typeRow('lofi', 'Lo-fi kit', 'Lo-fi'),
    typeRow('trap', 'Trap kit', 'Trap'),
  ],
  bass: [
    typeRow('finger', 'Finger bass', 'Finger'),
    typeRow('picked', 'Picked bass', 'Picked'),
    typeRow('synth', 'Synth bass', 'Synth'),
    typeRow('upright', 'Upright bass', 'Upright'),
  ],
  piano: [
    typeRow('grand', 'Grand piano', 'Grand'),
    typeRow('electric', 'Electric piano', 'Electric'),
    typeRow('organ', 'Organ'),
    typeRow('toy', 'Toy piano', 'Toy'),
  ],
  guitar: [
    typeRow('acoustic', 'Acoustic guitar', 'Acoustic'),
    typeRow('clean', 'Electric guitar, clean', 'Clean'),
    typeRow('distorted', 'Electric guitar, distorted', 'Distorted'),
    typeRow('nylon', 'Nylon guitar', 'Nylon'),
  ],
  synth: [
    typeRow('lead', 'Lead synth', 'Lead'),
    typeRow('pad', 'Pad synth', 'Pad'),
    typeRow('pluck', 'Pluck synth', 'Pluck'),
    typeRow('retro', 'Retro synth', 'Retro'),
  ],
  strings: [
    typeRow('ensemble', 'String ensemble', 'Ensemble'),
    typeRow('pizzicato', 'Pizzicato strings', 'Pizzicato'),
    typeRow('cello', 'Cello solo', 'Cello'),
  ],
  percussion: [
    typeRow('claps', 'Claps'),
    typeRow('shakers', 'Shakers', 'Shakers', crossedNames(SHAKER_BODIES, SHAKER_STYLES)),
    typeRow('tambourine', 'Tambourine', 'Tambourine', crossedNames(TAMBOURINE_BODIES, TAMBOURINE_STYLES)),
  ],
  booms: [
    typeRow('trailer', 'Trailer booms', 'Trailer'),
    typeRow('808', 'Hip-hop 808 booms', '808'),
    typeRow('ambient', 'Ambient booms', 'Ambient'),
    typeRow('horror', 'Horror booms', 'Horror'),
  ],
};

const NO_TYPES: readonly InstrumentTypeRow[] = [];

type PickedTrack = { readonly instrument: string; readonly type?: string };

export function heardType(instrument: string, picked: PickedTrack | null | undefined, chosen: string | undefined): string {
  return instrumentType(instrument, picked && picked.instrument === instrument ? picked.type : chosen);
}

export function typeRows(instrument: string): readonly InstrumentTypeRow[] {
  return TYPE_ROWS[instrument] ?? NO_TYPES;
}

export function instrumentType(instrument: string, type: string | undefined): string {
  const rows = typeRows(instrument);
  return (rows.find((row) => row.id === type) ?? rows[0])?.id ?? '';
}

export function isInstrumentType(instrument: string, type: string): boolean {
  return typeRows(instrument).some((row) => row.id === type);
}

export function typePadNames(instrument: string, type: string | undefined): readonly string[] | null {
  const id = instrumentType(instrument, type);
  return typeRows(instrument).find((row) => row.id === id)?.padNames ?? null;
}

export function voiceKey(instrument: string, type: string): string {
  return `${instrument}:${type}`;
}
