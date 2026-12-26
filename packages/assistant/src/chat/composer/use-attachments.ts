import { useCallback, useRef, useState } from 'react';
import { COMPOSER_DEFAULTS, type Attachment, type ComposerSettings } from './composer-settings';
import { mediaKindOf } from '../media/media-kind';
import { checkFile, kindsTaken } from './file-check';
import { shrinkPicture } from './shrink-picture';

export type AttachmentsApi = {
  attachments: readonly Attachment[];
  refusals: readonly string[];
  add: (files: Iterable<File>) => void;
  remove: (id: string) => void;
  clear: () => void;
};

export type AttachmentSettings = Pick<ComposerSettings, 'acceptedKinds' | 'acceptedLabel' | 'maxFileBytes'> &
  Partial<Pick<ComposerSettings, 'maxFiles' | 'allowVideos' | 'maxVideoBytes' | 'shrinkPicturesToPx' | 'shrinkQuality' | 'tooManyFiles' | 'wrongKind' | 'tooLarge' | 'pastedPicture'>>;

let counter = 0;

function preview(file: File): string | undefined {
  return typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : undefined;
}

function forget(item: Attachment): void {
  if (item.previewUrl && typeof URL !== 'undefined') URL.revokeObjectURL?.(item.previewUrl);
}

export function useAttachments(settings: AttachmentSettings): AttachmentsApi {
  const [attachments, setAttachments] = useState<readonly Attachment[]>([]);
  const [refusals, setRefusals] = useState<readonly string[]>([]);
  const held = useRef(0);
  const { acceptedKinds: listedKinds, allowVideos = false, acceptedLabel, maxFileBytes, maxVideoBytes = COMPOSER_DEFAULTS.maxVideoBytes, maxFiles = 0, shrinkPicturesToPx = 0, shrinkQuality = 0.85 } = settings;
  const { tooManyFiles, wrongKind = COMPOSER_DEFAULTS.wrongKind, tooLarge = COMPOSER_DEFAULTS.tooLarge, pastedPicture = COMPOSER_DEFAULTS.pastedPicture } = settings;

  const add = useCallback(
    (files: Iterable<File>) => {
      const acceptedKinds = kindsTaken({ acceptedKinds: listedKinds, allowVideos });
      const mostBytes = (file: File): number => (mediaKindOf(file.type) === 'video' ? maxVideoBytes : maxFileBytes);
      const accepted: File[] = [];
      const refused: string[] = [];
      let tooMany = false;
      for (const file of files) {
        const shrinks = shrinkPicturesToPx > 0 && file.type.startsWith('image/');
        const verdict = checkFile(file, { acceptedKinds, acceptedLabel, maxFileBytes: shrinks ? Number.POSITIVE_INFINITY : mostBytes(file), wrongKind, tooLarge });
        if (!verdict.ok) {
          refused.push(verdict.reason);
        } else if (maxFiles > 0 && held.current + accepted.length >= maxFiles) {
          tooMany = true;
        } else {
          accepted.push(file);
        }
      }
      if (tooMany && tooManyFiles) refused.push(tooManyFiles(maxFiles));
      setRefusals(refused);
      held.current += accepted.length;
      for (const file of accepted) {
        counter += 1;
        const id = `a${counter}`;
        const kind = mediaKindOf(file.type);
        const picture = kind === 'picture';
        const name = file.name || pastedPicture;
        const keep = (ready: File): void => {
          const verdict = checkFile(ready, { acceptedKinds, acceptedLabel, maxFileBytes: mostBytes(ready), wrongKind, tooLarge });
          if (!verdict.ok) {
            held.current = Math.max(0, held.current - 1);
            setRefusals((current) => [...current, verdict.reason]);
            return;
          }
          setAttachments((current) => [
            ...current,
            { id, name, file: ready, picture, type: ready.type, size: ready.size, ...(kind === 'video' ? { video: true } : {}), ...(kind ? { previewUrl: preview(ready) } : {}) },
          ]);
        };
        if (picture && shrinkPicturesToPx > 0) void shrinkPicture(file, shrinkPicturesToPx, shrinkQuality).then(keep);
        else keep(file);
      }
    },
    [listedKinds, allowVideos, acceptedLabel, maxFileBytes, maxVideoBytes, maxFiles, shrinkPicturesToPx, shrinkQuality, tooManyFiles, wrongKind, tooLarge, pastedPicture],
  );

  const remove = useCallback((id: string) => {
    setAttachments((current) => {
      const gone = current.find((item) => item.id === id);
      if (!gone) return current;
      forget(gone);
      held.current = Math.max(0, held.current - 1);
      return current.filter((item) => item.id !== id);
    });
  }, []);
  const clear = useCallback(() => {
    held.current = 0;
    setAttachments([]);
    setRefusals([]);
  }, []);

  return { attachments, refusals, add, remove, clear };
}
