import { type ChangeEvent, type PointerEvent, useEffect, useRef, useState } from 'react';
import { IconButton } from '../../components/IconButton';
import { NumberField } from '../../components/NumberField';
import styles from './composer.module.css';
import { previewPadAt } from './composer-engine';
import { detectedBpm, MAX_TEMPO_BPM, MIN_TEMPO_BPM, MS_PER_SECOND, type PadSample, sampleKey } from './composer-model';
import { addCustomInstrument, freshId, keepSound, setPadSample, useComposer } from './composer-store';
import { patchComposerUi, showPads } from './composer-ui';
import { composerHost } from './host-port';
import { IconMySounds, IconRemoveClip, IconUpload } from './instrument-icons';
import { decodeBlob, loadSampleBuffer, rememberBuffer } from './sample-voices';
import { embeddedSound } from './sound-embed';

const ACCEPTED = 'audio/wav,audio/x-wav,audio/mpeg,audio/mp4,audio/x-m4a,.wav,.mp3,.m4a';
const WAVE_POINTS = 240;
const MAX_GAIN = 2;
const GAIN_STEP = 0.05;
const MIN_TRIM_MS = 20;
const DEFAULT_SAMPLE_MS = 4000;

type Edge = 'start' | 'end';

function peaksOf(buffer: AudioBuffer): number[] {
  const data = buffer.getChannelData(0);
  const step = Math.max(1, Math.floor(data.length / WAVE_POINTS));
  const out: number[] = [];
  for (let point = 0; point < WAVE_POINTS; point += 1) {
    let peak = 0;
    for (let index = point * step; index < Math.min(data.length, (point + 1) * step); index += 1)
      peak = Math.max(peak, Math.abs(data[index]));
    out.push(peak);
  }
  return out;
}

function Trim({
  sample,
  onChange,
}: Readonly<{
  sample: PadSample;
  onChange: (next: PadSample) => void;
}>): JSX.Element {
  const [buffer, setBuffer] = useState<AudioBuffer | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<Edge | null>(null);
  useEffect(() => {
    let live = true;
    void loadSampleBuffer(sample.fileId).then((loaded) => live && setBuffer(loaded));
    return () => {
      live = false;
    };
  }, [sample.fileId]);
  const totalMs = buffer ? buffer.duration * MS_PER_SECOND : sample.endMs;
  const peaks = buffer ? peaksOf(buffer) : [];
  const share = (ms: number): string => `${((ms / totalMs) * 100).toFixed(2)}%`;
  const move = (event: PointerEvent<HTMLDivElement>): void => {
    const edge = drag.current;
    const rect = box.current?.getBoundingClientRect();
    if (!edge || !rect) return;
    const ms = Math.min(totalMs, Math.max(0, ((event.clientX - rect.left) / rect.width) * totalMs));
    if (edge === 'start')
      onChange({
        ...sample,
        startMs: Math.min(ms, sample.endMs - MIN_TRIM_MS),
      });
    else
      onChange({
        ...sample,
        endMs: Math.max(ms, sample.startMs + MIN_TRIM_MS),
      });
  };
  const grab = (edge: Edge) => (event: PointerEvent<HTMLSpanElement>) => {
    event.stopPropagation();
    drag.current = edge;
    box.current?.setPointerCapture(event.pointerId);
  };
  return (
    <div
      ref={box}
      className={styles.wave}
      data-testid="composer-sample-wave"
      onPointerMove={move}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    >
      <svg viewBox={`0 0 ${WAVE_POINTS} 100`} preserveAspectRatio="none" aria-hidden="true">
        {peaks.map((peak, index) => (
          <line key={index} x1={index} x2={index} y1={50 - peak * 48} y2={50 + peak * 48} />
        ))}
      </svg>
      <span className={styles.trimShade} style={{ left: 0, width: share(sample.startMs) }} />
      <span className={styles.trimShade} style={{ left: share(sample.endMs), right: 0 }} />
      <span
        className={styles.trimEdge}
        style={{ left: share(sample.startMs) }}
        data-testid="composer-trim-start"
        onPointerDown={grab('start')}
      />
      <span className={styles.trimEdge} style={{ left: share(sample.endMs) }} data-testid="composer-trim-end" onPointerDown={grab('end')} />
    </div>
  );
}

async function uploaded(file: File): Promise<PadSample> {
  const fileId = freshId('pad-sound');
  const buffer = await decodeBlob(file);
  rememberBuffer(fileId, buffer);
  keepSound(fileId, await embeddedSound(buffer));
  await composerHost().files.put(fileId, file.name, file);
  const name = file.name.replace(/\.[^.]+$/, '');
  return {
    fileId,
    name,
    startMs: 0,
    endMs: Math.min(buffer.duration * MS_PER_SECOND, DEFAULT_SAMPLE_MS),
    gain: 1,
    bpm: null,
  };
}

export default function SamplerPanel({ instrument, pad }: Readonly<{ instrument: string; pad: number }>): JSX.Element {
  const sample = useComposer((state) => state.samples[sampleKey(instrument, pad)]);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const pick = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const made = await uploaded(file);
      setPadSample(instrument, pad, made);
      previewPadAt(instrument, pad, 0);
      const beats = await composerHost().findBeatsMs?.(made.fileId);
      const bpm = beats ? detectedBpm(beats) : null;
      if (bpm !== null) setPadSample(instrument, pad, { ...made, bpm });
    } catch {
      setBusy(false);
      return;
    }
    setBusy(false);
  };
  const change = (next: PadSample): void => setPadSample(instrument, pad, next);
  return (
    <section className={styles.sampler} data-testid="composer-sampler" aria-label={`Sound on pad ${pad + 1}`}>
      <header className={styles.samplerHead}>
        <strong>{`Pad ${pad + 1}`}</strong>
        <span className={styles.dim}>{sample ? sample.name : 'Built-in sound'}</span>
        <span className={styles.grow} />
        <IconButton
          icon={IconUpload}
          label="Put a sound file on this pad (WAV, MP3 or M4A)"
          testId="composer-upload"
          disabled={busy}
          tooltip={false}
          onClick={() => input.current?.click()}
        />
        <IconButton
          icon={IconMySounds}
          label="New instrument made of your own sounds"
          testId="composer-new-instrument"
          tooltip={false}
          onClick={() => {
            showPads(addCustomInstrument());
            patchComposerUi({ editing: true, editPad: 0 });
          }}
        />
        {sample && (
          <IconButton
            icon={IconRemoveClip}
            label="Take your sound off this pad"
            testId="composer-sample-remove"
            tone="danger"
            tooltip={false}
            onClick={() => setPadSample(instrument, pad, null)}
          />
        )}
        <input
          ref={input}
          type="file"
          accept={ACCEPTED}
          hidden
          data-testid="composer-upload-input"
          onChange={(event) => void pick(event)}
        />
      </header>
      {busy && <p className={styles.dim}>Reading the sound…</p>}
      {sample && (
        <>
          <Trim sample={sample} onChange={change} />
          <div className={styles.samplerRow}>
            <label className={styles.slider}>
              <span>Volume</span>
              <input
                type="range"
                min={0}
                max={MAX_GAIN}
                step={GAIN_STEP}
                value={sample.gain}
                data-testid="composer-sample-volume"
                onChange={(event) => change({ ...sample, gain: Number(event.target.value) })}
              />
            </label>
            <NumberField
              field="composer-sample-bpm"
              testid="composer-sample-bpm"
              label="Its tempo"
              value={sample.bpm ?? 0}
              min={0}
              max={MAX_TEMPO_BPM}
              unitless
              suffix="bpm"
              compact
              onCommit={(bpm) => change({ ...sample, bpm: bpm >= MIN_TEMPO_BPM ? bpm : null })}
            />
          </div>
        </>
      )}
    </section>
  );
}
