import { useEffect, useState } from 'react';
import { IconButton } from '../components/IconButton';
import { IconDelete } from '../components/panel-icons';
import type { ListedEvent } from './event-list-model';
import { appliedTemplate, TEMPLATE_NAME_MAX, templateOf, type EventTemplate } from './event-templates';
import { IconApplyHere, IconApplyStart, IconSaveTemplate } from './event-list-icons';
import { forgetTemplate, saveTemplate, templatesIn, useEventTemplates } from './template-store';
import styles from './EventList.module.css';

const START_SECONDS = 0;
const NO_TEMPLATES: readonly EventTemplate[] = [];

type Props = {
  readonly space: string;
  readonly rows: readonly ListedEvent[];
  readonly playSeconds: number;
  readonly newId: () => string;
  readonly onAdd: (rows: readonly ListedEvent[]) => void;
};

export function EventTemplates({ space, rows, playSeconds, newId, onAdd }: Readonly<Props>): JSX.Element {
  const [name, setName] = useState('');
  const held = useEventTemplates((state) => state.bySpace[space]);
  useEffect(() => {
    if (!held) templatesIn(space);
  }, [held, space]);
  const templates = held ?? NO_TEMPLATES;
  const template = templateOf(name, rows);
  const save = (): void => {
    if (!template) return;
    saveTemplate(space, template);
    setName('');
  };
  return (
    <div className={styles.templates} data-testid="event-list-templates" data-count={String(templates.length)}>
      <span className={styles.saveRow}>
        <input
          className={styles.name}
          data-testid="event-list-template-name"
          aria-label="Template name"
          placeholder="Template name"
          maxLength={TEMPLATE_NAME_MAX}
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') save();
          }}
        />
        <IconButton icon={IconSaveTemplate} label={template ? 'Save the whole list as a template on this device' : 'Name the template to save the list'} testId="event-list-template-save" side="top" hitPad disabled={!template} onClick={save} />
      </span>
      <ul className={styles.templateList}>
        {templates.map((each, index) => (
          <li key={each.name} className={styles.template} data-testid={`event-list-template-${index}`} data-name={each.name} data-rows={String(each.rows.length)}>
            <span className={styles.templateName}>{each.name}</span>
            <IconButton icon={IconApplyHere} label={`Add “${each.name}” at the play line`} testId={`event-list-template-${index}-here`} side="top" hitPad onClick={() => onAdd(appliedTemplate(each, playSeconds, newId))} />
            <IconButton icon={IconApplyStart} label={`Add “${each.name}” from the start`} testId={`event-list-template-${index}-start`} side="top" hitPad onClick={() => onAdd(appliedTemplate(each, START_SECONDS, newId))} />
            <IconButton icon={IconDelete} label={`Forget the template “${each.name}”`} tone="danger" testId={`event-list-template-${index}-forget`} side="top" hitPad onClick={() => forgetTemplate(space, each.name)} />
          </li>
        ))}
      </ul>
    </div>
  );
}
