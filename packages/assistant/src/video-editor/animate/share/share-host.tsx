import { onEditorHost } from '../../cutting-room/host/current';
import { useNotify } from '../../notify/store';
import { installShareHost, shareHostInstalled } from '../../packages/share';
import { FilmSharePopMount, filmShareHost } from './film-share-host';

const NOTICE_KEY = 'designs-link';

const notice = (message: string): void => useNotify.getState().notify(NOTICE_KEY, 'info', message);

onEditorHost((host) => {
  if (host.share && !shareHostInstalled()) installShareHost(filmShareHost(notice));
});

export default FilmSharePopMount;
