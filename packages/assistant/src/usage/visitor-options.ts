export type VisitorOptions = {
  enabled?: boolean;
  fingerprint?: boolean;
  browserHeader?: string;
  deviceHeader?: string;
  storageKey?: string;
};

export const BROWSER_ID = /^[A-Za-z0-9_-]{16,100}$/;
export const HARDWARE = /^[a-f0-9]{64}$/;

export function headerNames(options: VisitorOptions) {
  const browser = (options.browserHeader ?? 'x-assistant-browser').toLowerCase();
  const device = (options.deviceHeader ?? 'x-assistant-device').toLowerCase();
  if (browser === device || ![browser, device].every(name => /^x-[a-z0-9-]+$/.test(name))) throw new Error('Use distinct custom headers');
  return { browser, device };
}
