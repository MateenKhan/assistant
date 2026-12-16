import { forgetTakeAddresses } from '../animate/media/clip-history';
import { emptyBin } from '../animate/media/media-store';
import { forgetOpenedFilm } from '../animate/project/animate-projects';
import { forgetAudioLinks } from '../animate/rows/audio-playback';
import { freeAllMediaLinks } from '../cutting-room/storage/media-links';
import { forgetTakes } from '../cutting-room/storage/takes';

export function freeMediaLinks(): void {
  forgetOpenedFilm();
  forgetAudioLinks();
  forgetTakeAddresses();
  emptyBin();
  forgetTakes();
  freeAllMediaLinks();
}
