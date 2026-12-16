import probeFontUrl from '@fontsource/satisfy/files/satisfy-latin-400-normal.woff2?url';

export const BUILD_PROBE_FONT_FAMILY = 'Build Probe Satisfy';
export const BUILD_PROBE_WORKLET_LEVEL = 0.25;

const WOFF2_SIGNATURE = 'wOF2';
const WORKER_QUESTION = 21;
const SAMPLE_RATE = 8000;
const RENDER_FRAMES = 256;

export type ProbeCheck = { ok: true; detail: string } | { ok: false; detail: string };

export type BuildProbeResult = {
  font: ProbeCheck;
  worker: ProbeCheck;
  worklet: ProbeCheck;
};

function failed(error: unknown): ProbeCheck {
  return { ok: false, detail: error instanceof Error ? error.message : String(error) };
}

export async function probeFont(): Promise<ProbeCheck> {
  try {
    const response = await fetch(probeFontUrl);
    const signature = new TextDecoder().decode(new Uint8Array(await response.arrayBuffer()).slice(0, 4));
    if (!response.ok || signature !== WOFF2_SIGNATURE) {
      return { ok: false, detail: `${probeFontUrl} answered ${response.status} with "${signature}"` };
    }
    const face = new FontFace(BUILD_PROBE_FONT_FAMILY, `url(${JSON.stringify(probeFontUrl)})`);
    await face.load();
    document.fonts.add(face);
    return { ok: true, detail: face.status };
  } catch (error) {
    return failed(error);
  }
}

export async function probeWorker(): Promise<ProbeCheck> {
  try {
    const worker = new Worker(new URL('./probe-worker.ts', import.meta.url), { type: 'module' });
    const answer = await new Promise<number>((resolve, reject) => {
      worker.onmessage = (event: MessageEvent<number>) => resolve(event.data);
      worker.onerror = (event) => reject(new Error(event.message || 'the worker failed to start'));
      worker.postMessage(WORKER_QUESTION);
    }).finally(() => worker.terminate());
    return answer === WORKER_QUESTION * 2 ? { ok: true, detail: String(answer) } : { ok: false, detail: String(answer) };
  } catch (error) {
    return failed(error);
  }
}

export async function probeWorklet(): Promise<ProbeCheck> {
  try {
    const context = new OfflineAudioContext(1, RENDER_FRAMES, SAMPLE_RATE);
    await context.audioWorklet.addModule(new URL('./probe-worklet.js', import.meta.url));
    new AudioWorkletNode(context, 'build-probe').connect(context.destination);
    const rendered = await context.startRendering();
    const level = rendered.getChannelData(0)[RENDER_FRAMES - 1];
    return level === BUILD_PROBE_WORKLET_LEVEL ? { ok: true, detail: String(level) } : { ok: false, detail: String(level) };
  } catch (error) {
    return failed(error);
  }
}

export async function runBuildProbe(): Promise<BuildProbeResult> {
  const [font, worker, worklet] = await Promise.all([probeFont(), probeWorker(), probeWorklet()]);
  return { font, worker, worklet };
}
