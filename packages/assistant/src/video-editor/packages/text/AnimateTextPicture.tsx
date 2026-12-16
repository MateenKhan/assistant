import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { drawFilmText, type PlacedText, placedTextsAt } from './draw-film-text';
import { type Film, textHost, textKit } from './host-port';
import { TextHitLayer } from './TextHitLayer';
import styles from './text.module.css';
import { useLiveTextPlacement } from './text-live';
import { textFilm, useAnimateText } from './text-store';

function useCanvasSize(canvas: React.RefObject<HTMLCanvasElement>): {
  readonly width: number;
  readonly height: number;
  readonly pixelRatio: number;
} {
  const [size, setSize] = useState({ width: 0, height: 0, pixelRatio: 1 });
  useLayoutEffect(() => {
    const element = canvas.current;
    if (!element) return undefined;
    const measure = (): void => {
      const ratio = window.devicePixelRatio || 1;
      setSize({
        width: Math.round(element.clientWidth * ratio),
        height: Math.round(element.clientHeight * ratio),
        pixelRatio: ratio,
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [canvas]);
  return size;
}

function useFontsLoaded(film: Film): number {
  const [loads, setLoads] = useState(0);
  useEffect(() => {
    let live = true;
    void textKit()
      .loadFilmFonts(film.textTracks)
      .then(() => {
        if (live) setLoads((count) => count + 1);
      });
    return () => {
      live = false;
    };
  }, [film.textTracks]);
  return loads;
}

export default function AnimateTextPicture(): JSX.Element | null {
  const canvas = useRef<HTMLCanvasElement>(null);
  const textTracks = useAnimateText((state) => state.textTracks);
  const eventList = useAnimateText((state) => state.eventList);
  const lengthMs = textHost().useLengthMs();
  const playMs = textHost().usePlayMs();
  const live = useLiveTextPlacement();
  const stored = useMemo(() => textKit().filmWithEvents(textFilm(textTracks, eventList, lengthMs)), [textTracks, eventList, lengthMs]);
  const film = useMemo(
    () => (live.pieceId && live.placement ? textKit().setTextPlacement(stored, live.pieceId, live.placement) : stored),
    [stored, live],
  );
  const size = useCanvasSize(canvas);
  const fonts = useFontsLoaded(stored);
  const [shown, setShown] = useState(0);
  const [placed, setPlaced] = useState<readonly PlacedText[]>([]);
  useLayoutEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d');
    if (!element || !context || size.width === 0) return;
    if (element.width !== size.width) element.width = size.width;
    if (element.height !== size.height) element.height = size.height;
    setShown(drawFilmText(context, film, playMs, size));
    setPlaced(placedTextsAt(context, film, playMs, size));
  }, [film, playMs, size, fonts]);
  return (
    <>
      <canvas ref={canvas} className={styles.layer} data-testid="animate-text-picture" data-shown={String(shown)} aria-hidden="true" />
      <TextHitLayer placed={placed} frame={size} pixelRatio={size.pixelRatio} />
    </>
  );
}
