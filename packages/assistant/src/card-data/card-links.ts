const THIS_SITE = 'https://this-site.invalid';
const LINK_SCHEMES: ReadonlySet<string> = new Set(['http:', 'https:', 'mailto:', 'tel:']);
const PICTURE_SCHEMES: ReadonlySet<string> = new Set(['http:', 'https:', 'blob:']);
const PICTURE_DATA = /^data:image\/(?:png|jpeg|webp|gif|avif);base64,[a-z0-9+/=]+$/i;

function read(address: string): URL | null {
  try {
    return new URL(address, THIS_SITE);
  } catch {
    return null;
  }
}

function onThisSite(address: string, url: URL): string | null {
  return address.startsWith('/') ? `${url.pathname}${url.search}${url.hash}` : null;
}

function allowed(address: string | undefined, schemes: ReadonlySet<string>): string | null {
  if (!address) return null;
  const url = read(address);
  if (!url) return null;
  if (url.origin === THIS_SITE) return onThisSite(address, url);
  return schemes.has(url.protocol) ? url.href : null;
}

export function cardLink(address: string | undefined): string | null {
  return allowed(address, LINK_SCHEMES);
}

export function cardPicture(address: string | undefined): string | null {
  if (address && PICTURE_DATA.test(address)) return address;
  return allowed(address, PICTURE_SCHEMES);
}
