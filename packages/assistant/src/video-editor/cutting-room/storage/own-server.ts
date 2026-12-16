import { readUpgradePlan, type UpgradePlan } from '../../account/upgrade-plan';

export type { UpgradePlan };

export type ServerBody = Record<string, unknown>;

export const SERVER_UNREACHABLE = 'Your saved video work could not be reached. Check the connection and try again.';

const JSON_HEADERS = { 'content-type': 'application/json' };
const FIRST_REFUSAL_STATUS = 300;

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

export async function askServer(path: string, method: string, sent?: unknown): Promise<ServerBody> {
  let response: Response;
  try {
    response = await fetch(path, {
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
