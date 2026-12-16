import { type RefObject, Suspense, useEffect, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { LazySaveChooser, UploadCorner } from '../../packages/saving';
import { currentProjectId } from '../../cutting-room/projects/use-projects';
import { installDefaultSaving, onSavingNotice } from './default-saving-host';
import anchorStyles from './saving-anchor.module.css';
import { layerTarget } from '../../mount/editor-root';

installDefaultSaving();

const UNSAVED_FILM_ID = 'film';
const FILM_NAME = 'Film';

type Box = {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
};

type Props = {
  readonly open: boolean;
  readonly anchor: RefObject<HTMLElement>;
  readonly onClose: () => void;
  readonly onNotice: (message: string) => void;
};

function boxOf(element: HTMLElement | null): Box | null {
  if (!element) return null;
  const { left, top, width, height } = element.getBoundingClientRect();
  return { left, top, width, height };
}

function useAnchorBox(anchor: RefObject<HTMLElement>, open: boolean): Box | null {
  const [box, setBox] = useState<Box | null>(null);
  useLayoutEffect(() => {
    if (!open) return undefined;
    const measure = (): void => setBox(boxOf(anchor.current));
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [anchor, open]);
  return open ? box : null;
}

export default function SavingLayer({ open, anchor, onClose, onNotice }: Readonly<Props>): JSX.Element {
  useEffect(() => onSavingNotice(onNotice), [onNotice]);
  const box = useAnchorBox(anchor, open);
  return (
    <>
      <UploadCorner />
      {box &&
        createPortal(
          <div className={anchorStyles.layer} style={box}>
            <Suspense fallback={null}>
              <LazySaveChooser
                item={{
                  id: currentProjectId() ?? UNSAVED_FILM_ID,
                  name: FILM_NAME,
                }}
                onClose={onClose}
              />
            </Suspense>
          </div>,
          layerTarget(),
        )}
    </>
  );
}
