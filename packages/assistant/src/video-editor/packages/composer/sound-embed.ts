import { wavBlob } from './composer-render';
import { composerHost } from './host-port';
import { forgetSampleLoad } from './sample-voices';

const EMBED_RATE = 22050;
const EMBED_MOST_SECONDS = 12;
const WAV_TYPE = 'audio/wav';

function asDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function embeddedSound(buffer: AudioBuffer): Promise<string> {
  const seconds = Math.min(buffer.duration, EMBED_MOST_SECONDS);
  const offline = new OfflineAudioContext(1, Math.max(1, Math.ceil(seconds * EMBED_RATE)), EMBED_RATE);
  const source = offline.createBufferSource();
  source.buffer = buffer;
  source.connect(offline.destination);
  source.start(0);
  const small = await offline.startRendering();
  const url = await asDataUrl(wavBlob(small));
  return url.slice(url.indexOf(',') + 1);
}

function blobOf(base64: string): Blob {
  const text = atob(base64);
  const bytes = new Uint8Array(text.length);
  for (let index = 0; index < text.length; index += 1) bytes[index] = text.charCodeAt(index);
  return new Blob([bytes], { type: WAV_TYPE });
}

export async function restoreSounds(sounds: Readonly<Record<string, string>>): Promise<void> {
  const { files } = composerHost();
  for (const [fileId, data] of Object.entries(sounds)) {
    if (await files.get(fileId)) continue;
    await files.put(fileId, fileId, blobOf(data));
    forgetSampleLoad(fileId);
  }
}
