import type { ReactNode } from 'react';
import type { IconProps } from '../../components/EditorIcons';
import { type SuggestOption, SuggestPicker } from '../../ui/SuggestPicker';
import styles from './section-picker.module.css';

export type Section<Id extends string> = {
  readonly id: Id;
  readonly label: string;
  readonly icon: (props: IconProps) => JSX.Element;
};

export type SectionLevel = 'parent' | 'child';

type Props<Id extends string> = {
  readonly label: string;
  readonly testId: string;
  readonly level: SectionLevel;
  readonly sections: readonly Section<Id>[];
  readonly value: Id;
  readonly onChange: (id: Id) => void;
  readonly children: ReactNode;
};

function optionOf<Id extends string>(section: Section<Id>): SuggestOption {
  const Icon = section.icon;
  return { value: section.id, label: section.label, thumbnail: { kind: 'icon', render: (props) => <Icon {...props} /> } };
}

export function SectionPicker<Id extends string>({
  label,
  testId,
  level,
  sections,
  value,
  onChange,
  children,
}: Readonly<Props<Id>>): JSX.Element {
  const pick = (next: string): void => {
    const found = sections.find((section) => section.id === next);
    if (found) onChange(found.id);
  };
  return (
    <section className={`${styles.block} ${styles[level]}`} data-testid={testId} data-section={value} aria-label={label}>
      <div className={styles.selector}>
        <SuggestPicker
          label={label}
          hideLabel
          compact
          closedShowsNameOnly
          options={sections.map(optionOf)}
          value={value}
          onChange={pick}
          testId={`${testId}-picker`}
        />
      </div>
      <hr className={styles.separator} />
      <div className={styles.details}>{children}</div>
    </section>
  );
}
