import { IconClose } from '../../components/EditorIcons';
import { useTimelineShortcuts } from '../timeline';
import { videoEditorHost, videoEditorParts } from './host-port';

const CLOSE_ICON_PX = 18;
const CLOSE_LABEL = 'Close the animation editor';

function EditorKeys(): null {
  useTimelineShortcuts();
  return null;
}

export function VideoEditor(): JSX.Element {
  const { title, close } = videoEditorHost();
  const { classes, usePhone, Desktop, Phone, History, Export, Keeper } = videoEditorParts();
  const phone = usePhone();
  return (
    <div className={classes.screen} data-testid="animate-screen" data-layout={phone ? 'phone' : 'desktop'}>
      <EditorKeys />
      <Keeper />
      {!phone && (
        <header className={classes.header}>
          {close && (
            <button type="button" className={classes.close} aria-label={CLOSE_LABEL} data-testid="animate-close" onClick={close}>
              <IconClose size={CLOSE_ICON_PX} />
            </button>
          )}
          <h1 className={classes.headerTitle}>{title}</h1>
          <History />
          <span className={classes.toolSpace} />
          <Export />
        </header>
      )}
      {phone ? <Phone /> : <Desktop />}
    </div>
  );
}
