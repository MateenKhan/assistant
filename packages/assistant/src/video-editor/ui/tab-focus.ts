let lastKeyWasTab = false;

if (typeof window !== 'undefined') {
  window.addEventListener(
    'keydown',
    (event) => {
      lastKeyWasTab = event.key === 'Tab';
    },
    true
  );
  window.addEventListener(
    'pointerdown',
    () => {
      lastKeyWasTab = false;
    },
    true
  );
}

export function focusCameFromTab(): boolean {
  return lastKeyWasTab;
}
