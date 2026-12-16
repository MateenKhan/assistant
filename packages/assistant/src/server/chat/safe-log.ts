import { redactSecrets } from '../redact';

export type ChatLogger = (line: string) => void;

export const DEFAULT_LOGGER: ChatLogger = (line) => console.warn(line);

export function maskKnownValues(text: string, values: readonly string[]): string {
  return values.filter((value) => value.length > 0).reduce((out, value) => out.split(value).join('***'), text);
}

export function safeLine(text: string, secrets: readonly string[]): string {
  return redactSecrets(maskKnownValues(text, secrets));
}
