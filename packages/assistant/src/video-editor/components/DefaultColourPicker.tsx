import type { CSSProperties } from 'react';
import { HexColorInput, HexColorPicker } from 'react-colorful';
import type { ColourPickerProps } from '../cutting-room/host/contract';
import { installedHost } from '../cutting-room/host/current';

const PICKER_LOOK: CSSProperties = { display: 'grid', gap: 8, justifyItems: 'stretch' };
const HEX_WORDS = 'Colour code';

type Props = ColourPickerProps & { readonly testId?: string };

export function DefaultColourPicker({ value, onChange, testId = 'colour-picker' }: Readonly<Props>): JSX.Element {
  return (
    <div style={PICKER_LOOK} data-testid={testId}>
      <HexColorPicker color={value} onChange={onChange} data-testid={`${testId}-area`} />
      <HexColorInput color={value} onChange={onChange} prefixed aria-label={HEX_WORDS} data-testid={`${testId}-hex`} />
    </div>
  );
}

export function HostColourPicker(props: Readonly<ColourPickerProps & { readonly onClose?: () => void }>): JSX.Element {
  const Picker = installedHost()?.colourPicker ?? DefaultColourPicker;
  return <Picker {...props} />;
}
