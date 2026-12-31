import { BROWSER_ID, HARDWARE, headerNames, type VisitorOptions } from './visitor-options';

export type Device = { browserId: string; hardware: string; address: string; network: string };
type Headers = { get(name: string): string | null };

const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.\d{1,3}$/;
const IPV6_GROUPS = 4;

export function networkOf(address: string): string | null {
  const plain = address.replace(/^::ffff:/i, '');
  const four = IPV4.exec(plain);
  if (four) return `${four[1]}.${four[2]}.${four[3]}`;
  if (!plain.includes(':')) return null;
  const groups = plain.toLowerCase().split(':').filter(Boolean).slice(0, IPV6_GROUPS);
  return groups.length > 0 ? groups.join(':') : null;
}

export function createVisitorReader(options: VisitorOptions = {}) {
  const { browser, device } = headerNames(options);

  function browserIdOf(headers: Headers) {
    const id = options.enabled ? (headers.get(browser) ?? '').trim() : '';
    return BROWSER_ID.test(id) ? id : null;
  }

  function hardwareOf(headers: Headers) {
    const hash = options.enabled && options.fingerprint ? (headers.get(device) ?? '').trim().toLowerCase() : '';
    return HARDWARE.test(hash) ? hash : null;
  }

  function deviceTagOf(headers: Headers) {
    const id = browserIdOf(headers);
    if (!options.fingerprint) return id;
    const hash = hardwareOf(headers);
    return id && hash ? id + '~' + hash : null;
  }

  function deviceFrom(tag: string | undefined, address: string | undefined): Device | null {
    if (!options.enabled || !options.fingerprint || !tag || !address || address.length > 64) return null;
    const [browserId = '', hardware = '', extra] = tag.split('~');
    const network = networkOf(address);
    if (extra !== undefined || !BROWSER_ID.test(browserId) || !HARDWARE.test(hardware) || !network) return null;
    return { browserId, hardware, address, network };
  }

  return { browserIdOf, hardwareOf, deviceTagOf, deviceFrom };
}
