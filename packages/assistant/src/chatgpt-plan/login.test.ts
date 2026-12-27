import { createHash } from 'node:crypto';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { afterEach, expect, it, vi } from 'vitest';
import { createChatGPTPlan } from './index';
import { ISSUER, RESOURCE } from './oauth';

const ORIGIN = 'http://127.0.0.1:5300';
const LOCAL = globalThis.fetch;
const PAIR = generateKeyPair('RS256');
const CLIENT = 'oaiapp_local';
const SCOPES = 'openid profile email offline_access resource.invoke chatgpt.tokens.use.direct';

afterEach(() => vi.unstubAllGlobals());

function stream(truncated: boolean) {
  const message = { type: 'message', id: 'm1' };
  const call = { type: 'function_call', id: 'item1', call_id: 'call1', namespace: 'assistant', name: 'show_cards' };
  const args = JSON.stringify({ cards: [{ title: 'Shelf', steps: ['Open Objects'] }] });
  const events = [
    { type: 'response.output_item.added', output_index: 0, item: message },
    { type: 'response.output_text.delta', item_id: 'm1', output_index: 0, delta: 'Hello' },
    { type: 'response.output_item.done', output_index: 0, item: message },
    { type: 'response.output_item.added', output_index: 1, item: { ...call, arguments: '' } },
    { type: 'response.function_call_arguments.delta', output_index: 1, item_id: 'item1', delta: args },
    { type: 'response.output_item.done', output_index: 1, item: { ...call, status: 'completed', arguments: args } },
    { type: 'response.completed', response: { usage: { input_tokens: 8, output_tokens: 3 } } },
  ];
  if (truncated) events.pop();
  return new Response(events.map((event) => 'data: ' + JSON.stringify(event) + '\n\n').join(''), {
    headers: { 'content-type': 'text/event-stream' },
  });
}

function setup(initial?: string) {
  let record = initial;
  const store = { read: async () => record, write: async (value: string) => { record = value; } };
  const create = () => createChatGPTPlan({ enabled: true, appName: 'My local app', origin: ORIGIN, store });
  const plan = create();
  const auth = {
    clientId: CLIENT, subject: 'person', nonce: '', scope: SCOPES, denied: false, revoke: '', refreshes: 0,
    invalidRefresh: false, exchanges: 0, lifetime: 3600, limited: false, truncated: false,
  };
  let authorize: URLSearchParams;
  const calls: string[] = [];
  const requests: Record<string, unknown>[] = [];
  const browser = async (url: string) => {
    authorize = new URL(url).searchParams;
    const callback = new URL(authorize.get('redirect_uri')!);
    callback.searchParams.set('state', 'different');
    expect((await LOCAL(callback)).status).toBe(400);
    callback.searchParams.set('state', authorize.get('state')!);
    if (auth.denied) callback.searchParams.set('error', 'access_denied');
    else callback.searchParams.set('code', 'approved');
    if (auth.clientId) callback.searchParams.set('client_id', auth.clientId);
    expect((await LOCAL(callback)).status).toBe(200);
  };
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const { publicKey, privateKey } = await PAIR;
    if (url === ISSUER + '/.well-known/openid-configuration') {
      return Response.json({ issuer: ISSUER, jwks_uri: ISSUER + '/keys', revocation_endpoint: ISSUER + '/revoke' });
    }
    if (url === ISSUER + '/keys') return Response.json({ keys: [await exportJWK(publicKey)] });
    const form = init.body as URLSearchParams;
    if (url === ISSUER + '/revoke') {
      auth.revoke = form.get('token')!;
      return new Response(null);
    }
    if (url === ISSUER + '/api/accounts/oauth/token') {
      expect(form.get('client_id')).toBe(CLIENT);
      expect(form.get('resource')).toBe(RESOURCE);
      if (form.get('grant_type') === 'refresh_token') {
        auth.refreshes++;
        if (auth.invalidRefresh) return Response.json({ error: 'invalid_grant' }, { status: 400 });
        return Response.json({ access_token: 'next-access', refresh_token: 'next-refresh', expires_in: 3600 });
      }
      auth.exchanges++;
      expect(form.get('redirect_uri')).toBe(authorize.get('redirect_uri'));
      expect(createHash('sha256').update(form.get('code_verifier')!).digest('base64url')).toBe(authorize.get('code_challenge'));
      const id = await new SignJWT({ nonce: auth.nonce || authorize.get('nonce'), email: 'test@example.org' })
        .setProtectedHeader({ alg: 'RS256' }).setIssuer(ISSUER).setAudience(CLIENT).setSubject(auth.subject)
        .setExpirationTime('5m').sign(privateKey);
      return Response.json({ access_token: 'private-access', refresh_token: 'private-refresh', id_token: id, scope: auth.scope, expires_in: auth.lifetime });
    }
    calls.push(new Headers(init.headers).get('authorization')!);
    if (auth.limited) return Response.json({ error: { code: 'subscription_sharing_usage_limit_exceeded' } }, { status: 429 });
    if (url === RESOURCE + '/models') return Response.json({ models: [
      { slug: 'example', display_name: 'Example', visibility: 'list' }, { slug: 'other', visibility: 'hide' },
    ] });
    if (url !== RESOURCE + '/responses') throw new Error('Unexpected destination');
    requests.push(JSON.parse(String(init.body)));
    return stream(auth.truncated);
  });
  const login = (clientId?: string) => plan.signIn({ clientId, openBrowser: browser });
  return { auth, plan, create, login, params: () => authorize, record: () => record, calls, requests };
}

it('opens a local callback, validates identity, reuses a registration after logout and hides credentials', async () => {
  const fixture = setup();
  const account = await fixture.login();
  expect(account).toEqual({ subject: 'person', clientId: CLIENT, email: 'test@example.org', signedIn: true });
  const first = fixture.params();
  expect(first.get('agent_name_hint')).toBe('My local app');
  expect(first.get('ext_agent_host_id')).toMatch(/^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  expect(first.get('client_id')).toBe('dynamic_agent_client');
  expect(first.get('code_challenge_method')).toBe('S256');
  const again = fixture.create();
  expect(await again.accounts()).toEqual([account]);
  expect(await again.signOut(CLIENT)).toEqual({ revoked: true });
  expect(fixture.auth.revoke).toBe('private-refresh');
  expect(fixture.record()).not.toContain('private-');
  fixture.auth.clientId = '';
  await fixture.login(CLIENT);
  expect(fixture.params().get('client_id')).toBe(CLIENT);
  expect(fixture.params().has('agent_name_hint')).toBe(false);
  expect(fixture.params().get('ext_agent_host_id')).toBe(first.get('ext_agent_host_id'));
  for (const key of ['state', 'nonce', 'code_challenge']) expect(fixture.params().get(key)).not.toBe(first.get(key));
});

it('upgrades a 0.8.0 host UUID in place and reuses the URI across restarts', async () => {
  const hostId = '00842192-069b-45d6-8164-de28311d3396';
  const fixture = setup(JSON.stringify({ hostId, accounts: [] }));
  await fixture.login();
  expect(fixture.params().get('ext_agent_host_id')).toBe('urn:uuid:' + hostId);
  const restarted = setup(fixture.record());
  await restarted.login(CLIENT);
  expect(restarted.params().get('ext_agent_host_id')).toBe('urn:uuid:' + hostId);
});

it('rejects denial, wrong state, missing grants, mismatched nonce and changed accounts', async () => {
  const { auth, plan, login } = setup();
  auth.denied = true;
  await expect(login()).rejects.toThrow(/not approved/);
  auth.denied = false;
  auth.clientId = '';
  await expect(login()).rejects.toThrow(/registration/);
  expect(auth.exchanges).toBe(0);
  auth.clientId = CLIENT;
  auth.scope = 'openid';
  await expect(login()).rejects.toThrow(/not granted/);
  auth.scope = SCOPES;
  auth.nonce = 'wrong';
  await expect(login()).rejects.toThrow(/identity/);
  expect(await plan.accounts()).toEqual([]);
  auth.nonce = '';
  const account = await login();
  auth.subject = 'someone-else';
  await expect(login(CLIENT)).rejects.toThrow(/changed/);
  auth.clientId = 'other';
  await expect(login(CLIENT)).rejects.toThrow(/registration/);
  expect(await plan.accounts()).toEqual([account]);
});

it('serializes refresh and revokes the replacement', async () => {
  const { plan, login, auth, calls } = setup();
  auth.lifetime = 1;
  await login();
  const [first] = await Promise.all([plan.models(CLIENT), plan.models(CLIENT)]);
  expect(first).toEqual([{ slug: 'example', displayName: 'Example' }]);
  expect(auth.refreshes).toBe(1);
  expect(calls).toEqual(['Bearer next-access', 'Bearer next-access']);
  await plan.signOut(CLIENT);
  expect(auth.revoke).toBe('next-refresh');
});

it('requires reconnection for an invalid refresh grant and preserves the registration', async () => {
  const { auth, plan, login } = setup();
  auth.lifetime = 1;
  auth.invalidRefresh = true;
  await login();
  await expect(plan.models(CLIENT)).rejects.toThrow(/again/);
  expect(await plan.accounts()).toMatchObject([{ clientId: CLIENT, signedIn: false }]);
});

it('streams plan text and card calls through the actual chat handler with no API key', async () => {
  const { plan, login, calls, requests } = setup();
  await login();
  const handler = plan.chat({ clientId: CLIENT, model: 'example', systemPrompt: 'Answer briefly.', makeCards: true,
    authorize: async () => ({ userId: '1', planId: 'local' }) });
  const result = await handler(new Request(ORIGIN + '/chat', {
    method: 'POST', headers: { origin: ORIGIN, 'content-type': 'application/json' },
    body: JSON.stringify({ messages: [{ role: 'user', content: 'How can I add a shelf?' }] }),
  }));
  const text = await result.text();
  expect(calls).toEqual(['Bearer private-access']);
  expect(requests[0]).toMatchObject({ model: 'example', store: false, stream: true, instructions: expect.stringContaining('Answer briefly.') });
  expect(text).toContain('"delta":"Hello"');
  expect(text).toContain('"type":"cards"');
  expect(text).toContain('Open Objects');
  expect(text).toContain('"type":"done"');
  expect(text).not.toContain('private-access');
});

it('rejects truncated streams before the tool call becomes a card or action', async () => {
  const { auth, plan, login } = setup();
  auth.truncated = true;
  await login();
  const handler = plan.chat({ clientId: CLIENT, model: 'example', makeCards: true,
    authorize: async () => ({ userId: '1', planId: 'local' }) });
  const result = await handler(new Request(ORIGIN + '/chat', {
    method: 'POST', headers: { origin: ORIGIN, 'content-type': 'application/json' },
    body: JSON.stringify({ messages: [{ role: 'user', content: 'How can I add a shelf?' }] }),
  }));
  const text = await result.text();
  expect(text).toContain('"type":"error"');
  expect(text).not.toContain('"type":"cards"');
});

it('pauses after the account usage limit and resumes only on request', async () => {
  const { auth, plan, login, calls } = setup();
  await login();
  auth.limited = true;
  await expect(plan.models(CLIENT)).rejects.toThrow(/429/);
  expect(plan.usagePaused(CLIENT)).toBe(true);
  auth.limited = false;
  await expect(plan.models(CLIENT)).rejects.toThrow(/429/);
  expect(calls).toHaveLength(1);
  plan.resume(CLIENT);
  expect(await plan.models(CLIENT)).toHaveLength(1);
});
