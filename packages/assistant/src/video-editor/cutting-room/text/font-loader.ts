import { fontRow, type FontRow } from './font-catalogue';

export type FontFailureReporter = (row: FontRow, reason: unknown) => void;

const loads = new Map<string, Promise<boolean>>();
const ready = new Set<string>();

let reportFailure: FontFailureReporter = (row, reason) => {
  console.warn(`Font ${row.name} could not load; its fallback stays in use.`, reason);
};

export function setFontFailureReporter(reporter: FontFailureReporter): void {
  reportFailure = reporter;
}

export function isFontReady(id: string): boolean {
  return ready.has(id);
}

async function loadRow(row: FontRow): Promise<boolean> {
  try {
    const address = (await row.fileAddress()).default;
    const face = new FontFace(row.family, `url(${address})`);
    await face.load();
    document.fonts.add(face);
    ready.add(row.id);
    return true;
  } catch (reason) {
    reportFailure(row, reason);
    return false;
  }
}

export function loadFont(id: string): Promise<boolean> {
  const row = fontRow(id);
  if (!row) return Promise.resolve(false);
  let load = loads.get(id);
  if (!load) {
    load = loadRow(row);
    loads.set(id, load);
  }
  return load;
}
