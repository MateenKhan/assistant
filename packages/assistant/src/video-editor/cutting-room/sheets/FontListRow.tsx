import { useEffect, useRef } from 'react';
import type { FontRow } from '../text/font-catalogue';
import { loadFont } from '../text/font-loader';
import { fontStack } from '../text/font-stack';
import styles from './sheets-view.module.css';

type Props = { readonly row: FontRow; readonly chosen: boolean; readonly onChoose: () => void };

export function FontListRow({ row, chosen, onChoose }: Readonly<Props>): JSX.Element {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === 'undefined') return undefined;
    const watcher = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      watcher.disconnect();
      void loadFont(row.id);
    });
    watcher.observe(element);
    return () => watcher.disconnect();
  }, [row.id]);
  return (
    <button
      ref={ref}
      type="button"
      role="option"
      aria-selected={chosen}
      className={styles.font}
      data-testid={`cutting-text-font-${row.id}`}
      data-kind={row.kind}
      style={{ fontFamily: fontStack(row) }}
      onClick={onChoose}
    >
      {row.name}
    </button>
  );
}
