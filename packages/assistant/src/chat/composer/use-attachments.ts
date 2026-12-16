import { useCallback, useState } from 'react';
import type { Attachment, ComposerSettings } from './composer-settings';
import { checkFile } from './file-check';

export type AttachmentsApi = {
  attachments: readonly Attachment[];
  refusals: readonly string[];
  add: (files: Iterable<File>) => void;
  remove: (id: string) => void;
  clear: () => void;
};

let counter = 0;

export function useAttachments(settings: Pick<ComposerSettings, 'acceptedKinds' | 'acceptedLabel' | 'maxFileBytes'>): AttachmentsApi {
  const [attachments, setAttachments] = useState<readonly Attachment[]>([]);
  const [refusals, setRefusals] = useState<readonly string[]>([]);
  const { acceptedKinds, acceptedLabel, maxFileBytes } = settings;

  const add = useCallback(
    (files: Iterable<File>) => {
      const added: Attachment[] = [];
      const refused: string[] = [];
      for (const file of files) {
        const verdict = checkFile(file, { acceptedKinds, acceptedLabel, maxFileBytes });
        if (!verdict.ok) {
          refused.push(verdict.reason);
          continue;
        }
        counter += 1;
        added.push({ id: `a${counter}`, name: file.name || 'Pasted picture', file, picture: file.type.startsWith('image/') });
      }
      if (added.length) setAttachments((current) => [...current, ...added]);
      setRefusals(refused);
    },
    [acceptedKinds, acceptedLabel, maxFileBytes],
  );

  const remove = useCallback((id: string) => setAttachments((current) => current.filter((item) => item.id !== id)), []);
  const clear = useCallback(() => {
    setAttachments([]);
    setRefusals([]);
  }, []);

  return { attachments, refusals, add, remove, clear };
}
