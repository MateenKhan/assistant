import { useMemo } from 'react';
import type { Placement } from '../placement/placement';
import type { TextItem } from '../text/text-item';
import { templateItem, TITLE_TEMPLATES, type TitleTemplate } from '../text/title-templates';
import { MotionTile } from './MotionTile';
import styles from './sheets-view.module.css';

const TEMPLATE_SAMPLE_WORDS = 'Abc';

type Props = { readonly value: TextItem; readonly onTemplate: (content: TextItem, placement: Placement) => void; readonly onDone: () => void };

export function TitleTiles({ value, onTemplate, onDone }: Readonly<Props>): JSX.Element {
  const samples = useMemo(() => TITLE_TEMPLATES.map((template) => ({ ...templateItem(template, value), words: TEMPLATE_SAMPLE_WORDS, motion: { ...template.motion, when: 'in' as const } })), [value]);
  const use = (template: TitleTemplate) => {
    onTemplate(templateItem(template, value), template.placement);
    onDone();
  };
  return (
    <>
      <span className={styles.label}>Titles</span>
      <div className={styles.tiles} role="group" aria-label="Titles" data-testid="cutting-text-templates">
        {TITLE_TEMPLATES.map((template, index) => (
          <MotionTile key={template.id} item={samples[index]} name={template.name} testId={`cutting-text-template-${template.id}`} chosen={false} onChoose={() => use(template)} />
        ))}
      </div>
    </>
  );
}
