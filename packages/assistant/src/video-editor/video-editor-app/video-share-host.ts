import { filmShareHost } from '../animate/share/film-share-host';
import { keyOf } from '../cutting-room/storage/storage-keys';
import { useNotify } from '../notify/store';
import { installShareHost } from '../packages/share';

const NOTICE_KEY = 'video-editor-share';

export function installVideoShareHost(): void {
  installShareHost(filmShareHost((message) => useNotify.getState().notify(keyOf(NOTICE_KEY), 'info', message)));
}
