import { useEffect, useRef, useState } from 'react';
import { IconButton } from '../../ui/IconButton';
import { useMessageSettings } from './message-list-settings';
import type { ClipboardWriter } from './message-types';

export type CopyButtonProps = {
  'aria-label': string;
  'data-testid': string;
  text: () => string;
};

function systemClipboard(): ClipboardWriter | null {
  return typeof navigator !== 'undefined' && navigator.clipboard ? navigator.clipboard : null;
}

export function CopyButton({ 'aria-label': label, 'data-testid': testId, text }: CopyButtonProps) {
  const { clipboard, copiedMs, labels } = useMessageSettings();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = (): void => {
    const writer = clipboard ?? systemClipboard();
    if (!writer) return;
    writer.writeText(text()).then(
      () => {
        setCopied(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setCopied(false), copiedMs);
      },
      () => setCopied(false),
    );
  };
  return (
    <IconButton
      icon={copied ? 'check' : 'copy'}
      size="small"
      aria-label={copied ? labels.copied : label}
      data-testid={testId}
      onPress={copy}
    />
  );
}
