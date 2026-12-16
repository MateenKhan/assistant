import { MS_PER_SECOND } from '../model/frames';
import { drawFrame, type Context2d, type Drawable, type Surface } from './draw-plan';
import { UnsupportedHere, type Film, type FilmFormat, type FilmJob, type JobLogo } from './film-job';
import { framePlans, type FramePlan, type TextSizes } from './frame-plan';
import { takeReels, type TakeReels } from './take-reels';
import { filmBlend } from './film-blend';
import { addJobFonts } from './film-faces';

type Mediabunny = typeof import('./media-kit');
type AnyCanvas = OffscreenCanvas | HTMLCanvasElement;

export type RenderHooks = { onProgress: (share: number) => void; cancelled: () => boolean; makeCanvas: (width: number, height: number) => AnyCanvas };

const LOGO_MARGIN_SHARE = 0.03;
const PROGRESS_EVERY_FRAMES = 5;

export class FilmCancelled extends Error {}

function drawLogo(context: Context2d, logo: JobLogo | null, width: number, height: number): void {
  if (!logo) return;
  const logoWidth = width * logo.widthShare;
  const logoHeight = (logoWidth * logo.image.height) / logo.image.width;
  const margin = Math.min(width, height) * LOGO_MARGIN_SHARE;
  const x = logo.corner.endsWith('left') ? margin : width - margin - logoWidth;
  const y = logo.corner.startsWith('top') ? margin : height - margin - logoHeight;
  context.drawImage(logo.image, x, y, logoWidth, logoHeight);
}

async function chooseFormat(media: Mediabunny, width: number, height: number): Promise<{ format: FilmFormat; output: InstanceType<Mediabunny['Output']>; target: InstanceType<Mediabunny['BufferTarget']> }> {
  const { Output, BufferTarget, Mp4OutputFormat, WebMOutputFormat, canEncodeVideo, getFirstEncodableVideoCodec } = media;
  const target = new BufferTarget();
  if (await canEncodeVideo('avc', { width, height })) {
    return { format: { extension: 'mp4', mimeType: 'video/mp4', videoCodec: 'avc' }, output: new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target }), target };
  }
  const webm = await getFirstEncodableVideoCodec(['vp9', 'vp8'], { width, height });
  if (!webm) throw new UnsupportedHere('This browser can encode neither H.264 nor VP9 / VP8 video.');
  return { format: { extension: 'webm', mimeType: 'video/webm', videoCodec: webm }, output: new Output({ format: new WebMOutputFormat(), target }), target };
}

async function picturesFor(plan: FramePlan, job: FilmJob, reels: TakeReels): Promise<(Drawable | null)[]> {
  const pictures: (Drawable | null)[] = [];
  for (const step of plan.steps) {
    if (step.kind !== 'picture') continue;
    if (step.source.kind === 'take') pictures.push(await reels.next(step.pieceKey));
    else pictures.push(job.images[step.source.imageId] ?? null);
  }
  return pictures;
}

function lazySurface(makeCanvas: RenderHooks['makeCanvas'], width: number, height: number): () => Surface {
  let surface: Surface | null = null;
  return () => {
    if (surface) return surface;
    const canvas = makeCanvas(width, height);
    const context = canvas.getContext('2d', { willReadFrequently: true }) as Context2d | null;
    if (!context) throw new UnsupportedHere('This browser would not give a drawing surface for the film.');
    surface = { context, width, height };
    return surface;
  };
}

function textSizes(job: FilmJob): TextSizes {
  return Object.fromEntries(Object.entries(job.texts).map(([id, text]) => [id, { width: text.width, height: text.height }]));
}

async function addMusic(media: Mediabunny, audioSource: { add: (sample: InstanceType<Mediabunny['AudioSample']>) => Promise<void> }, music: NonNullable<FilmJob['music']>): Promise<void> {
  const { channels, sampleRate } = music;
  const frames = channels[0].length;
  const planar = new Float32Array(frames * channels.length);
  channels.forEach((channel, index) => planar.set(channel, index * frames));
  const sample = new media.AudioSample({ data: planar, format: 'f32-planar', numberOfChannels: channels.length, sampleRate, timestamp: 0 });
  await audioSource.add(sample);
  sample.close();
}

export async function renderFilm(job: FilmJob, hooks: RenderHooks): Promise<Film> {
  if (typeof VideoEncoder === 'undefined') throw new UnsupportedHere('This browser has no video encoder (WebCodecs).');
  await addJobFonts(job.fonts ?? []);
  const media = await import('./media-kit');
  const { CanvasSource, AudioSampleSource, QUALITY_HIGH, getFirstEncodableAudioCodec } = media;
  const { width, height, fps } = job;
  const frameSeconds = 1 / fps;
  const canvas = hooks.makeCanvas(width, height);
  const context = canvas.getContext('2d') as Context2d | null;
  if (!context) throw new UnsupportedHere('This browser would not give a drawing surface for the film.');
  const surface: Surface = { context, width, height };
  const { format, output, target } = await chooseFormat(media, width, height);
  const videoSource = new CanvasSource(canvas, { codec: format.videoCodec as 'avc', bitrate: QUALITY_HIGH });
  output.addVideoTrack(videoSource, { frameRate: fps });
  let audioSource: InstanceType<typeof AudioSampleSource> | null = null;
  if (job.music) {
    const audioCodec = await getFirstEncodableAudioCodec(output.format.getSupportedAudioCodecs(), { numberOfChannels: job.music.channels.length, sampleRate: job.music.sampleRate });
    if (audioCodec) {
      audioSource = new AudioSampleSource({ codec: audioCodec, bitrate: QUALITY_HIGH });
      output.addAudioTrack(audioSource);
    }
  }
  const silent = job.music !== null && audioSource === null;
  const plans = framePlans(job, fps, { width, height }, textSizes(job), job.pieceSizes);
  const reels = takeReels(media, job, plans);
  const scratch = lazySurface(hooks.makeCanvas, width, height);
  const blends = filmBlend(hooks.makeCanvas, job.accents, () => [lazySurface(hooks.makeCanvas, width, height), lazySurface(hooks.makeCanvas, width, height)]);
  try {
    await output.start();
    let done = 0;
    for (const plan of plans) {
      const pictures = await picturesFor(plan, job, reels);
      drawFrame(surface, plan.steps, { pictures, texts: job.texts, scratch, background: plan.blank ? job.background : null, ...(plan.blend ? { blend: blends.at(plan.blend) } : {}) });
      reels.endFrame();
      if (hooks.cancelled()) throw new FilmCancelled('cancelled');
      drawLogo(context, job.logo, width, height);
      await videoSource.add(plan.timeMs / MS_PER_SECOND, frameSeconds);
      done += 1;
      if (done % PROGRESS_EVERY_FRAMES === 0) hooks.onProgress(done / plans.length);
    }
    if (audioSource && job.music) await addMusic(media, audioSource, job.music);
    await output.finalize();
    hooks.onProgress(1);
    if (!target.buffer) throw new Error('The film came out empty.');
    return { bytes: target.buffer, format, silent };
  } catch (error) {
    if (output.state === 'started' || output.state === 'pending') await output.cancel().catch(() => undefined);
    throw error;
  } finally {
    reels.dispose();
    blends.dispose();
  }
}
