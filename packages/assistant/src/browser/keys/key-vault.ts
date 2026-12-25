import { chatWords } from '../../chat-language/chat-language';
import { createIdbStore, type IdbStore } from './idb';
import { assertProviderId, PROVIDER_IDS, type ProviderId } from './providers';

export type KeyVaultSettings = {
  databaseName?: string;
  minimumKeyLength?: number;
  indexedDB?: IDBFactory;
  crypto?: Crypto;
};

export type MaskedKey = {
  provider: ProviderId;
  lastFour: string;
  masked: string;
};

export type KeyVault = {
  setKey(provider: ProviderId, apiKey: string): Promise<void>;
  removeKey(provider: ProviderId): Promise<void>;
  removeAll(): Promise<void>;
  hasKey(provider: ProviderId): Promise<boolean>;
  readKey(provider: ProviderId): Promise<string | null>;
  savedProviders(): Promise<ProviderId[]>;
  maskedKeys(): Promise<MaskedKey[]>;
  defaultProvider(): Promise<ProviderId | null>;
  setDefaultProvider(provider: ProviderId): Promise<void>;
  preferredModel(provider: ProviderId): Promise<string | null>;
  setPreferredModel(provider: ProviderId, model: string | null): Promise<void>;
};

type SealedKey = {
  iv: Uint8Array<ArrayBuffer>;
  sealed: ArrayBuffer;
};

export const DEFAULT_KEY_VAULT_SETTINGS = {
  databaseName: 'airtajal-assistant-keys',
  minimumKeyLength: 8,
} as const;

export type KeyProblem = 'empty' | 'spaces' | 'short' | 'insecure';

export class KeyProblemError extends Error {
  readonly problem: KeyProblem;

  constructor(problem: KeyProblem) {
    super(chatWords().say(`ai.key-problem.${problem}`));
    this.name = 'KeyProblemError';
    this.problem = problem;
  }
}

const MASTER_KEY = 'master';
const DEFAULT_PROVIDER = 'defaultProvider';
const MASK = '••••';
const IV_BYTES = 12;

function modelPref(provider: ProviderId): string {
  return `model:${provider}`;
}

function cleanKey(apiKey: string, minimumLength: number): string {
  const trimmed = typeof apiKey === 'string' ? apiKey.trim() : '';
  if (trimmed === '') throw new KeyProblemError('empty');
  if (/\s/.test(trimmed)) throw new KeyProblemError('spaces');
  if (trimmed.length < minimumLength) throw new KeyProblemError('short');
  return trimmed;
}

function requireEnvironment(settings: KeyVaultSettings): { factory: IDBFactory; crypto: Crypto } {
  const factory = settings.indexedDB ?? globalThis.indexedDB;
  const webCrypto = settings.crypto ?? globalThis.crypto;
  if (!factory || !webCrypto?.subtle) {
    throw new KeyProblemError('insecure');
  }
  return { factory, crypto: webCrypto };
}

export function createKeyVault(settings: KeyVaultSettings = {}): KeyVault {
  const databaseName = settings.databaseName ?? DEFAULT_KEY_VAULT_SETTINGS.databaseName;
  const minimumLength = settings.minimumKeyLength ?? DEFAULT_KEY_VAULT_SETTINGS.minimumKeyLength;
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  let store: IdbStore | null = null;
  let webCrypto: Crypto | null = null;
  let masterKey: Promise<CryptoKey> | null = null;

  function environment(): { store: IdbStore; crypto: Crypto } {
    if (!store || !webCrypto) {
      const found = requireEnvironment(settings);
      store = createIdbStore(found.factory, databaseName);
      webCrypto = found.crypto;
    }
    return { store, crypto: webCrypto };
  }

  function master(): Promise<CryptoKey> {
    if (!masterKey) {
      const { store: db, crypto } = environment();
      masterKey = (async () => {
        const existing = await db.get<CryptoKey>('meta', MASTER_KEY);
        if (existing) return existing;
        const fresh = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
        await db.set('meta', MASTER_KEY, fresh);
        return fresh;
      })().catch((error: unknown) => {
        masterKey = null;
        throw error;
      });
    }
    return masterKey;
  }

  async function seal(provider: ProviderId, plain: string): Promise<SealedKey> {
    const { crypto } = environment();
    const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
    const sealed = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: encoder.encode(provider) },
      await master(),
      encoder.encode(plain),
    );
    return { iv, sealed };
  }

  async function unseal(provider: ProviderId, record: SealedKey): Promise<string | null> {
    const { crypto } = environment();
    try {
      const plain = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: record.iv, additionalData: encoder.encode(provider) },
        await master(),
        record.sealed,
      );
      return decoder.decode(plain);
    } catch {
      return null;
    }
  }

  async function readKey(provider: ProviderId): Promise<string | null> {
    const checked = assertProviderId(provider);
    const record = await environment().store.get<SealedKey>('secrets', checked);
    return record ? unseal(checked, record) : null;
  }

  async function savedProviders(): Promise<ProviderId[]> {
    const saved = new Set(await environment().store.keys('secrets'));
    return PROVIDER_IDS.filter((provider) => saved.has(provider));
  }

  return {
    async setKey(provider, apiKey) {
      const checked = assertProviderId(provider);
      const clean = cleanKey(apiKey, minimumLength);
      await environment().store.set('secrets', checked, await seal(checked, clean));
    },
    async removeKey(provider) {
      await environment().store.remove('secrets', assertProviderId(provider));
    },
    async removeAll() {
      const { store: db } = environment();
      for (const name of ['secrets', 'prefs', 'meta'] as const) {
        for (const key of await db.keys(name)) await db.remove(name, key);
      }
      masterKey = null;
    },
    async hasKey(provider) {
      return (await environment().store.get('secrets', assertProviderId(provider))) !== undefined;
    },
    readKey,
    savedProviders,
    async maskedKeys() {
      const masked: MaskedKey[] = [];
      for (const provider of await savedProviders()) {
        const key = await readKey(provider);
        if (key === null) continue;
        const lastFour = key.slice(-4);
        masked.push({ provider, lastFour, masked: `${MASK}${lastFour}` });
      }
      return masked;
    },
    async defaultProvider() {
      const saved = await savedProviders();
      const chosen = await environment().store.get<string>('prefs', DEFAULT_PROVIDER);
      const match = saved.find((provider) => provider === chosen);
      return match ?? saved[0] ?? null;
    },
    async setDefaultProvider(provider) {
      await environment().store.set('prefs', DEFAULT_PROVIDER, assertProviderId(provider));
    },
    async preferredModel(provider) {
      return (await environment().store.get<string>('prefs', modelPref(assertProviderId(provider)))) ?? null;
    },
    async setPreferredModel(provider, model) {
      const key = modelPref(assertProviderId(provider));
      const clean = model?.trim() ?? '';
      if (clean === '') await environment().store.remove('prefs', key);
      else await environment().store.set('prefs', key, clean);
    },
  };
}
