import { createHash, randomBytes } from 'node:crypto';
import { createLocalJWKSet, jwtVerify, type JSONWebKeySet } from 'jose';

export const RESOURCE = 'https://api.openai.com/v1';
export const ISSUER = 'https://auth.openai.com';
const REGISTER = 'dynamic_agent_client';
const PLAN_SCOPE = 'chatgpt.tokens.use.direct';
const ACCOUNTS = ISSUER + '/api/accounts';
const TOKEN_ENDPOINT = ACCOUNTS + '/oauth/token';

export type Registration = { clientId: string; subject: string; email?: string };
export type Session = {
  access: string;
  refresh: string;
  idToken: string;
  expiresAt: number;
  scope: string;
};

type Grant = {
  access_token?: string;
  refresh_token?: string;
  id_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string | { code?: string };
};

export class Reconnect extends Error {}

function randomValue() {
  return randomBytes(32).toString('base64url');
}

export function authorization(appName: string, hostId: string, redirect: string, saved?: Registration) {
  const verifier = randomValue();
  const nonce = randomValue();
  const state = randomValue();
  const url = new URL(ACCOUNTS + '/authorize');
  url.search = new URLSearchParams({
    client_id: saved?.clientId ?? REGISTER,
    ...(saved ? {} : { agent_name_hint: appName }),
    ext_agent_host_id: hostId,
    redirect_uri: redirect,
    response_type: 'code',
    scope: 'openid profile email offline_access resource.invoke ' + PLAN_SCOPE,
    resource: RESOURCE,
    state, nonce,
    code_challenge_method: 'S256',
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
  }).toString();
  return { url: url.href, state, nonce, verifier, redirect, saved };
}

async function metadata(name: 'jwks_uri' | 'revocation_endpoint'): Promise<string> {
  const response = await fetch(ISSUER + '/.well-known/openid-configuration', { redirect: 'error', signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error('OpenAI discovery is unavailable');
  const data = await response.json();
  if (data.issuer !== ISSUER || typeof data[name] !== 'string' || new URL(data[name]).origin !== ISSUER) {
    throw new Error('Invalid OpenAI discovery data');
  }
  return data[name];
}

async function identity(token: string, clientId: string, nonce?: string) {
  const response = await fetch(await metadata('jwks_uri'), { redirect: 'error', signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error('OpenAI signing keys are unavailable');
  const keys = createLocalJWKSet(await response.json() as JSONWebKeySet);
  const { payload } = await jwtVerify(token, keys, {
    issuer: ISSUER, audience: clientId, algorithms: ['RS256'], requiredClaims: ['exp', 'sub'],
  });
  if (!payload.sub || (nonce !== undefined && payload.nonce !== nonce)) throw new Error('Unexpected ChatGPT identity');
  return { clientId, subject: payload.sub, email: typeof payload.email === 'string' ? payload.email : undefined };
}

async function grant(fields: Record<string, string>): Promise<Grant> {
  const response = await fetch(TOKEN_ENDPOINT, {
    method: 'POST', body: new URLSearchParams({ ...fields, resource: RESOURCE }), redirect: 'error', signal: AbortSignal.timeout(20000),
  });
  const result: Grant = await response.json();
  if (!response.ok) {
    const code = typeof result.error === 'string' ? result.error : result.error?.code;
    if (code && ['invalid_grant', 'invalid_refresh_token', 'token_expired', 'refresh_token_expired', 'refresh_token_invalidated', 'refresh_token_reused'].includes(code)) {
      throw new Reconnect('Sign in to ChatGPT again');
    }
    throw new Error('ChatGPT authorization is unavailable');
  }
  return result;
}

function session(granted: Grant, previous?: Session): Session {
  const scope = granted.scope ?? previous?.scope;
  if (!scope?.split(/\s+/).includes(PLAN_SCOPE)) throw new Reconnect('ChatGPT plan access was not granted');
  const idToken = granted.id_token ?? previous?.idToken;
  const { access_token: access, refresh_token: refresh, expires_in: lifetime } = granted;
  if (!access || !refresh || !idToken || typeof lifetime !== 'number' || !(lifetime > 0)) {
    throw new Reconnect('Incomplete ChatGPT session');
  }
  return { access, refresh, idToken, scope, expiresAt: Date.now() + lifetime * 1000 };
}

export async function exchange(attempt: ReturnType<typeof authorization>, params: URLSearchParams) {
  if (params.get('state') !== attempt.state || params.has('error')) throw new Error('ChatGPT sign-in was not approved');
  const code = params.get('code');
  const clientId = params.get('client_id') ?? attempt.saved?.clientId;
  if (!code || !clientId || clientId === REGISTER || (attempt.saved && clientId !== attempt.saved.clientId)) {
    throw new Error('Invalid ChatGPT registration');
  }
  const tokens = session(await grant({
    grant_type: 'authorization_code', client_id: clientId, code, code_verifier: attempt.verifier, redirect_uri: attempt.redirect,
  }));
  const account = await identity(tokens.idToken, clientId, attempt.nonce);
  if (attempt.saved && account.subject !== attempt.saved.subject) throw new Error('ChatGPT account changed');
  return { ...account, tokens };
}

export async function renew(account: Registration, previous: Session): Promise<Session> {
  const result = await grant({ grant_type: 'refresh_token', client_id: account.clientId, refresh_token: previous.refresh });
  const next = session(result, previous);
  if (result.id_token && (await identity(next.idToken, account.clientId)).subject !== account.subject) {
    throw new Reconnect('ChatGPT account changed');
  }
  return next;
}

export async function revoke(clientId: string, refresh: string): Promise<boolean> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(await metadata('revocation_endpoint'), {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
        body: new URLSearchParams({ client_id: clientId, token: refresh, token_type_hint: 'refresh_token' }),
      });
      if (response.status < 500) return response.status === 200;
    } catch {}
    if (!attempt) await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return false;
}
