const FORBIDDEN = /[<>:"/\\|?*\u0000-\u001f\u007f]/g;
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
const MAX_LENGTH = 60;

export function safeFileName(base: string, extension: string, fallback = 'chat'): string {
  const cleaned = base
    .normalize('NFKC')
    .replace(FORBIDDEN, ' ')
    .replace(/\.+/g, '.')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/^[.\-]+|[.\-]+$/g, '');
  const short = Array.from(cleaned).slice(0, MAX_LENGTH).join('').replace(/[.\-]+$/g, '');
  const name = short === '' ? fallback : short;
  return `${RESERVED.test(name) ? `${fallback}-${name}` : name}.${extension}`;
}

export function dayStamp(at: number): string {
  return new Date(at).toISOString().slice(0, 10);
}
