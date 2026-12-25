import { describe, expect, it } from 'vitest';
import { canPress, nextPress, NOT_PRESSED } from './card-press';
import { isLowered, priceText } from './price-text';

const undo = { id: 'undo', label: 'Undo' };

describe('nextPress', () => {
  it('goes from pressed to replied, and the reply takes the place of the buttons', () => {
    const working = nextPress(NOT_PRESSED, { kind: 'pressed', action: 'confirm' });
    expect(working.working).toBe('confirm');
    expect(nextPress(working, { kind: 'replied', reply: { text: 'Done', tone: 'good', actions: [undo] } })).toEqual({
      working: null,
      failed: false,
      text: 'Done',
      tone: 'good',
      actions: [undo],
      choices: [],
    });
  });

  it('leaves the card as it was after a press with no reply', () => {
    const working = nextPress(NOT_PRESSED, { kind: 'pressed', action: 'show' });
    expect(nextPress(working, { kind: 'replied', reply: undefined })).toEqual(NOT_PRESSED);
  });

  it('keeps the buttons after a failure, so the person can press again', () => {
    const working = nextPress({ ...NOT_PRESSED, actions: [undo] }, { kind: 'pressed', action: 'undo' });
    expect(nextPress(working, { kind: 'failed' })).toMatchObject({ working: null, failed: true, actions: [undo] });
  });

  it('drops the choices once one is taken', () => {
    const asked = nextPress(NOT_PRESSED, { kind: 'replied', reply: { text: 'Which one?', choices: [undo] } });
    expect(asked.choices).toEqual([undo]);
    expect(nextPress(asked, { kind: 'replied', reply: { text: 'Opened' } }).choices).toEqual([]);
  });
});

describe('canPress', () => {
  it('offers only a button that does something', () => {
    const plain = { id: 'a', label: 'A' };
    expect(canPress(plain, {})).toBe(false);
    expect(canPress(plain, { onPress: () => undefined })).toBe(true);
    expect(canPress({ ...plain, ask: 'Why?' }, { onPress: () => undefined })).toBe(false);
    expect(canPress({ ...plain, ask: 'Why?' }, { onAsk: () => undefined })).toBe(true);
    expect(canPress({ ...plain, link: '/x' }, {})).toBe(true);
  });
});

describe('priceText', () => {
  it('writes an amount in the way of the place', () => {
    expect(priceText(125000, 'INR', 'en-IN')).toBe('₹1,25,000');
    expect(priceText(125000, 'INR', 'hi')).toBe('₹1,25,000');
    expect(priceText(99.5, 'INR', 'en-IN')).toBe('₹99.50');
    expect(priceText(1200, 'JPY', 'en-US')).toBe('¥1,200');
  });

  it('still shows the amount when the place or the currency is refused', () => {
    expect(priceText(10, 'INR', 'not a place')).toBe('INR 10');
    expect(priceText(10, 'NOPE', 'en')).toBe('NOPE 10');
  });

  it('shows an earlier price only when it was higher', () => {
    expect(isLowered({ amount: 10, was: 12 })).toBe(true);
    expect(isLowered({ amount: 10, was: 10 })).toBe(false);
    expect(isLowered({ amount: 10, was: 8 })).toBe(false);
    expect(isLowered({ amount: 10 })).toBe(false);
  });
});
