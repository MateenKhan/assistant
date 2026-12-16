import { addSoundPieceKind } from '../sound-piece-kinds';
import { AUDIO_KIND } from './audio-kind';
import { COMPOSED_KIND } from './composed-kind';

export function installSoundPieceKinds(): void {
  addSoundPieceKind(AUDIO_KIND);
  addSoundPieceKind(COMPOSED_KIND);
}
