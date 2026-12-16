import { Fragment } from 'react';
import type { MatchRange } from './rank';
import { segmentsOf } from './segments';

export function Highlight({
  text,
  ranges,
  field,
  markClass,
}: Readonly<{
  text: string;
  ranges: readonly MatchRange[];
  field: number;
  markClass: string;
}>): JSX.Element {
  return (
    <>
      {segmentsOf(text, ranges, field).map((seg, i) =>
        seg.hit ? (
          <mark className={markClass} key={i}>
            {seg.text}
          </mark>
        ) : (
          <Fragment key={i}>{seg.text}</Fragment>
        ),
      )}
    </>
  );
}
