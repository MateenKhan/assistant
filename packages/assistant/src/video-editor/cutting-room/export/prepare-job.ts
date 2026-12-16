import { addDrumHits, musicCurve, voiceCurve } from '../drums/export-sound';
import { equaliserChain, needsWorklets } from '../equaliser/eq-chain';
import { type Equaliser, isFlat } from '../equaliser/equaliser';
import { ensureFxWorklets } from '../equaliser/hyperframes/fx-worklet-loader';
import { filmLengthMs } from '../model/film-length';
import { MS_PER_SECOND } from '../model/frames';
import { type Clip, type Edit, hasTake } from '../model/timeline';
import { switchedOffOf } from '../model/track-switches';
import { liveTransitions } from '../model/transitions';
import type { Size } from '../placement/placement-geometry';
import { levelledMusic } from '../plain/film-loudness';
import { shapedFrame } from '../plain/film-shapes';
import { fitOf } from '../plain/framing';
import { keptStore } from '../storage/take-store';
import type { Take } from '../storage/takes';
import { accentColours } from '../transitions/accents';
import { audioSchedule, crossFadedCurve, type MusicCue, type VoiceCue } from './audio-schedule';
import { blankCanvas } from './blank-canvas';
import { richFonts } from './film-faces';
import type { FilmJob, JobLogo, JobMusic, JobTake } from './film-job';
import { type FilmSettings, filmSize } from './film-size';
import { textImages } from './text-images';
import { layerTarget } from '../../mount/editor-root';

const DEFAULT_WIDTH_PX = 1920;
const DEFAULT_HEIGHT_PX = 1080;
const MUSIC_SAMPLE_RATE = 48_000;
const MUSIC_CHANNELS = 2;
const TITLE_TEXT_SHARE = 0.09;
const TITLE_WIDTH_SHARE = 0.84;
const TITLE_FONT_WEIGHT = 600;
const CAMERA_NOT_FILMED = 'A camera piece in the strip has not been filmed yet.';

function cssToken(name: string): string {
  return getComputedStyle(layerTarget()).getPropertyValue(name).trim();
}

function blankBackground(): string {
  return cssToken('--bg-panel') || cssToken('--bg');
}

async function titleImage(text: string, width: number, height: number): Promise<ImageBitmap> {
  const [canvas, context] = blankCanvas(width, height);
  context.fillStyle = blankBackground();
  context.fillRect(0, 0, width, height);
  const family = getComputedStyle(layerTarget()).fontFamily;
  let size = Math.round(height * TITLE_TEXT_SHARE);
  context.font = `${TITLE_FONT_WEIGHT} ${size}px ${family}`;
  const room = width * TITLE_WIDTH_SHARE;
  const measured = context.measureText(text).width;
  if (measured > room) {
    size = Math.floor((size * room) / measured);
    context.font = `${TITLE_FONT_WEIGHT} ${size}px ${family}`;
  }
  context.fillStyle = cssToken('--text');
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, width / 2, height / 2);
  return createImageBitmap(canvas);
}

async function stillImage(
  blob: Blob,
  width: number,
  height: number,
  sizes: Record<string, Size>,
  clipId: string,
  cover = false,
): Promise<ImageBitmap> {
  const picture = await createImageBitmap(blob);
  sizes[clipId] = { width: picture.width, height: picture.height };
  const [canvas, context] = blankCanvas(width, height);
  const scale = (cover ? Math.max : Math.min)(width / picture.width, height / picture.height);
  const drawnWidth = picture.width * scale;
  const drawnHeight = picture.height * scale;
  context.drawImage(picture, (width - drawnWidth) / 2, (height - drawnHeight) / 2, drawnWidth, drawnHeight);
  picture.close();
  return createImageBitmap(canvas);
}

async function decoded(context: OfflineAudioContext, blob: Blob): Promise<AudioBuffer | null> {
  try {
    return await context.decodeAudioData(await blob.arrayBuffer());
  } catch {
    return null;
  }
}

function shaped(context: OfflineAudioContext, source: AudioNode, equaliser: Equaliser | undefined): AudioNode {
  if (!equaliser || isFlat(equaliser)) return source;
  const chain = equaliserChain(context, equaliser);
  source.connect(chain.input);
  return chain.output;
}

async function addMusic(context: OfflineAudioContext, cue: MusicCue): Promise<void> {
  const { clip } = cue;
  if (clip.beatmaker) return;
  const file = await (await keptStore()).file(clip.fileId);
  if (!file) throw new Error(`The music "${clip.name}" is no longer in storage. Add it again.`);
  const buffer = await decoded(context, file.blob);
  if (!buffer) throw new Error(`The music "${clip.name}" could not be read. Try an MP3, M4A or WAV file.`);
  const source = context.createBufferSource();
  source.buffer = buffer;
  const gain = context.createGain();
  gain.gain.setValueCurveAtTime(await musicCurve(cue), cue.startSeconds, cue.playedSeconds);
  shaped(context, source, clip.equaliser).connect(gain).connect(context.destination);
  source.start(cue.startSeconds, cue.offsetSeconds, cue.playedSeconds);
}

async function addVoice(context: OfflineAudioContext, cue: VoiceCue, buffer: AudioBuffer): Promise<void> {
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = cue.rate;
  const gain = context.createGain();
  const punched = await voiceCurve(cue);
  if (punched) gain.gain.setValueCurveAtTime(crossFadedCurve(punched, cue), Math.max(0, cue.startSeconds), cue.lengthSeconds / cue.rate);
  else {
    gain.gain.value = cue.volume;
    if (cue.fadeIn) {
      gain.gain.setValueAtTime(0, cue.fadeIn.fromSeconds);
      gain.gain.linearRampToValueAtTime(cue.volume, cue.fadeIn.toSeconds);
    }
    if (cue.fadeOut) {
      gain.gain.setValueAtTime(cue.volume, cue.fadeOut.fromSeconds);
      gain.gain.linearRampToValueAtTime(0, cue.fadeOut.toSeconds);
    }
  }
  shaped(context, source, cue.equaliser).connect(gain).connect(context.destination);
  source.start(Math.max(0, cue.startSeconds), cue.offsetSeconds, cue.lengthSeconds);
}

export async function soundTrack(edit: Edit, takeById: Map<string, Take>): Promise<JobMusic | null> {
  const filmMs = filmLengthMs(edit);
  const schedule = audioSchedule(edit, (takeId) => takeById.get(takeId)?.hasAudio === true);
  if (schedule.music.length === 0 && schedule.voices.length === 0) return null;
  const length = Math.max(1, Math.ceil((filmMs / MS_PER_SECOND) * MUSIC_SAMPLE_RATE));
  const context = new OfflineAudioContext(MUSIC_CHANNELS, length, MUSIC_SAMPLE_RATE);
  if ([...schedule.music.map((cue) => cue.clip.equaliser), ...schedule.voices.map((cue) => cue.equaliser)].some(needsWorklets))
    await ensureFxWorklets(context);
  for (const cue of schedule.music) await addMusic(context, cue);
  const buffers = new Map<string, AudioBuffer | null>();
  for (const cue of schedule.voices) {
    const take = takeById.get(cue.takeId);
    if (!take) continue;
    if (!buffers.has(take.id)) buffers.set(take.id, await decoded(context, take.blob));
    const buffer = buffers.get(take.id);
    if (buffer) await addVoice(context, cue, buffer);
  }
  addDrumHits(context, schedule);
  const rendered = await context.startRendering();
  const channels = Array.from({ length: rendered.numberOfChannels }, (_, index) => rendered.getChannelData(index).slice());
  return { channels, sampleRate: rendered.sampleRate };
}

async function logoImage(edit: Edit): Promise<JobLogo | null> {
  if (!edit.logo) return null;
  const file = await (await keptStore()).file(edit.logo.fileId);
  if (!file) throw new Error(`The logo "${edit.logo.name}" is no longer in storage. Choose it again.`);
  try {
    return { image: await createImageBitmap(file.blob), corner: edit.logo.corner, widthShare: edit.logo.widthShare };
  } catch {
    throw new Error(`The logo "${edit.logo.name}" could not be read as a picture.`);
  }
}

function pictureClips(edit: Edit): Clip[] {
  return [...edit.clips, ...edit.videoLayers.flatMap((track) => track.items)];
}

export async function prepareJob(edit: Edit, takeById: Map<string, Take>, settings: FilmSettings): Promise<FilmJob> {
  if (edit.clips.length === 0) throw new Error('There is nothing in the strip to export yet.');
  const firstPicture = edit.clips.flatMap((clip) => (!hasTake(clip) ? [] : [takeById.get(clip.takeId)])).find((take) => take !== undefined);
  const shaped =
    edit.frame ??
    shapedFrame(edit.shape, { width: firstPicture?.width ?? DEFAULT_WIDTH_PX, height: firstPicture?.height ?? DEFAULT_HEIGHT_PX });
  const { width, height } = filmSize(shaped.width, shaped.height, settings);
  const fps = settings.fps;
  const takes: Record<string, JobTake> = {};
  const images: Record<string, ImageBitmap> = {};
  const pieceSizes: Record<string, Size> = {};
  for (const clip of pictureClips(edit)) {
    if (clip.kind === 'title') {
      images[clip.id] = await titleImage(clip.text, width, height);
      continue;
    }
    if (clip.kind === 'camera') throw new Error(CAMERA_NOT_FILMED);
    const take = takeById.get(clip.takeId);
    if (!take) throw new Error('A take in the strip is missing from storage.');
    if (clip.kind === 'still') {
      images[clip.id] = await stillImage(take.blob, width, height, pieceSizes, clip.id, fitOf(clip) === 'fill');
      continue;
    }
    takes[take.id] = { blob: take.blob, startMs: take.startMs };
    pieceSizes[clip.id] = { width: take.width, height: take.height };
  }
  const texts = await textImages(edit.textTracks, { width, height });
  const fonts = await richFonts(edit.textTracks);
  const lengthMs = filmLengthMs(edit);
  const background = blankBackground();
  return {
    clips: edit.clips,
    videoLayers: edit.videoLayers,
    textTracks: edit.textTracks,
    width,
    height,
    fps,
    lengthMs,
    switchedOff: switchedOffOf(edit),
    background,
    takes,
    images,
    texts,
    fonts,
    pieceSizes,
    logo: await logoImage(edit),
    music: levelledMusic(edit, await soundTrack(edit, takeById)),
    transitions: liveTransitions(edit).map(({ fromId, toId, kind, lengthMs }) => ({ fromId, toId, kind, lengthMs })),
    accents: accentColours(),
    ...(edit.eventLooks ? { eventLooks: edit.eventLooks } : {}),
    ...(edit.adjustments && edit.adjustments.length > 0 ? { adjustments: edit.adjustments } : {}),
  };
}

export function jobTransfers(job: FilmJob): Transferable[] {
  const transfers: Transferable[] = [
    ...Object.values(job.images),
    ...Object.values(job.texts).flatMap((text) => (text.image ? [text.image] : [])),
  ];
  if (job.fonts) transfers.push(...job.fonts.map((font) => font.bytes));
  if (job.logo) transfers.push(job.logo.image);
  if (job.music) transfers.push(...job.music.channels.map((channel) => channel.buffer));
  return transfers;
}
