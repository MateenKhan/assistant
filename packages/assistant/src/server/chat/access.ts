import { parseChatBody, type ChatBody } from './body';
import { jsonResponse } from './responses';

export type ChatIdentity = {
  userId: string;
  planId: string;
  deviceId?: string;
  ipPrefix?: string;
};

export type ChatAccess = 'everyone' | 'signed-in' | 'nobody';

export type Authorize = (request: Request) => ChatIdentity | null | Promise<ChatIdentity | null>;

export type AccessSettings = {
  chatAccess: ChatAccess;
  authorize?: Authorize;
  maxTurns: number;
};

export type Admission = { kind: 'admitted'; identity: ChatIdentity | null; body: ChatBody } | { kind: 'refused'; response: Response };

type AccessRule = { asksIdentity: boolean; refuse: (identity: ChatIdentity | null) => Response | null };

const ACCESS_RULES: Readonly<Record<ChatAccess, AccessRule>> = {
  everyone: { asksIdentity: true, refuse: () => null },
  'signed-in': {
    asksIdentity: true,
    refuse: (identity) => (identity ? null : jsonResponse(401, { code: 'not_signed_in' })),
  },
  nobody: { asksIdentity: false, refuse: () => jsonResponse(403, { code: 'chat_disabled' }) },
};

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export async function admitChatRequest(settings: AccessSettings, request: Request): Promise<Admission> {
  if (request.method !== 'POST') return { kind: 'refused', response: jsonResponse(405, { code: 'method_not_allowed' }) };
  const access = ACCESS_RULES[settings.chatAccess];
  const identity = access.asksIdentity && settings.authorize ? await settings.authorize(request) : null;
  const refusal = access.refuse(identity);
  if (refusal) return { kind: 'refused', response: refusal };
  const body = parseChatBody(await readJson(request), settings.maxTurns);
  if (!body) return { kind: 'refused', response: jsonResponse(400, { code: 'bad_request' }) };
  return { kind: 'admitted', identity, body };
}
