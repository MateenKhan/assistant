import { useNotify } from '../../notify/store';
import { installShareHost, shareHostInstalled } from '../../packages/share';
import { FilmSharePopMount, filmShareHost } from './film-share-host';

const NOTICE_KEY = 'designs-link';

if (!shareHostInstalled()) installShareHost(filmShareHost((message) => useNotify.getState().notify(NOTICE_KEY, 'info', message)));

export default FilmSharePopMount;
