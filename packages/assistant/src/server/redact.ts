export function redactSecrets(s: string): string {
  return (s || '')
    .replace(/(https?:\/\/)[^@/\s]+@/g, '$1***@')
    .replace(/gh[posur]_[A-Za-z0-9_]{20,}/g, 'gh?_***')
    .replace(/\bAKIA[0-9A-Z]{16}\b/g, 'AKIA***')
    .replace(/\bsk-(?:ant-)?[A-Za-z0-9_-]{20,}/g, 'sk-***')
    .replace(/\b(Bearer|token|password|secret|api[_-]?key)\b(\s*[:=]\s*|\s+)\S+/gi, '$1$2***')
    .replace(/\b\d[\d -]{11,17}\d\b/g, (m) => (luhnValid(m) ? '***REDACTED_CARD***' : m));
}

function luhnValid(s: string): boolean {
  const d = (s || '').replace(/\D/g, '');
  if (d.length < 13 || d.length > 19) return false;
  let sum = 0;
  let alt = false;
  for (let i = d.length - 1; i >= 0; i--) {
    let n = d.charCodeAt(i) - 48;
    if (n < 0 || n > 9) return false;
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}
