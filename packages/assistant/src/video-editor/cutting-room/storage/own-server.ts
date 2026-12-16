export type UpgradePlan = { readonly name: string; readonly priceLabel: string; readonly checkoutUrl: string };

export type ServerBody = Record<string, unknown>;

export type CloudFetch = (url: string, init: RequestInit) => Promise<Response>;

export type CloudServer = { readonly baseUrl: string; readonly fetch: CloudFetch };

export const SERVER_UNREACHABLE = 'Your saved video work could not be reached. Check the connection and try again.';
export const NO_CLOUD_WORDS = 'This editor keeps your work on this device.';

const JSON_HEADERS = { 'content-type': 'application/json' };
const FIRST_REFUSAL_STATUS = 300;

let server: CloudServer | null = null;

export function installCloudServer(next: CloudServer | null): void {
  server = next;
}

export function cloudServer(): CloudServer | null {
  return server;
}

export function hasCloudServer(): boolean {
  return server !== null;
}

export class ServerRefusal extends Error {
  readonly status: number;
  readonly code: string | null;
  readonly upgradeUrl: string | null;
  readonly upgradePlan: UpgradePlan | null;

  constructor(
    status: number,
    message: string,
    code: string | null = null,
    upgradeUrl: string | null = null,
    upgradePlan: UpgradePlan | null = null,
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.upgradeUrl = upgradeUrl;
    this.upgradePlan = upgradePlan;
  }
}

function bodyOf(value: unknown): ServerBody {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as ServerBody) : {};
}

function textOf(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

export function readUpgradePlan(value: unknown): UpgradePlan | null {
  const plan = bodyOf(value);
  const name = textOf(plan.name);
  const priceLabel = textOf(plan.priceLabel);
  const checkoutUrl = textOf(plan.checkoutUrl);
  return name && priceLabel && checkoutUrl ? { name, priceLabel, checkoutUrl } : null;
}

export function serverUrl(path: string): string | null {
  return server === null ? null : `${server.baseUrl}${path}`;
}

export async function askServer(path: string, method: string, sent?: unknown): Promise<ServerBody> {
  const current = server;
  if (current === null) throw new ServerRefusal(0, NO_CLOUD_WORDS);
  let response: Response;
  try {
    response = await current.fetch(`${current.baseUrl}${path}`, {
      method,
      cache: 'no-store',
      credentials: 'same-origin',
      ...(sent === undefined ? {} : { headers: JSON_HEADERS, body: JSON.stringify(sent) }),
    });
  } catch {
    throw new ServerRefusal(0, SERVER_UNREACHABLE);
  }
  const body = bodyOf(await response.json().catch(() => ({})));
  if (response.status >= FIRST_REFUSAL_STATUS)
    throw new ServerRefusal(
      response.status,
      textOf(body.message) ?? SERVER_UNREACHABLE,
      textOf(body.error),
      textOf(body.upgradeUrl),
      readUpgradePlan(body.upgradePlan),
    );
  return body;
}

export function itemPath(route: string, id: string): string {
  return `${route}/item?id=${encodeURIComponent(id)}`;
}
