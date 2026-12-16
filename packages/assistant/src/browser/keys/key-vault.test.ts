import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { createKeyVault, DEFAULT_KEY_VAULT_SETTINGS } from './key-vault';

const PLANTED = 'planted-vault-value-Q7xZ';
const OTHER = 'second-planted-value-K3wM';

function freshVault(factory = new IDBFactory()) {
  return { factory, vault: createKeyVault({ indexedDB: factory, databaseName: 'vault-test' }) };
}

function bytesText(bytes: Uint8Array): string {
  return new TextDecoder('latin1').decode(bytes);
}

function everythingStored(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value instanceof ArrayBuffer) return bytesText(new Uint8Array(value));
  if (ArrayBuffer.isView(value)) return bytesText(new Uint8Array(value.buffer, value.byteOffset, value.byteLength));
  if (Array.isArray(value)) return value.map(everythingStored).join('|');
  if (value && typeof value === 'object') {
    return Object.entries(value).map(([key, inner]) => `${key}=${everythingStored(inner)}`).join('|');
  }
  return String(value);
}

function rawStore(factory: IDBFactory, store: string): Promise<unknown[]> {
  return new Promise((resolve, reject) => {
    const open = factory.open('vault-test');
    open.onsuccess = () => {
      const request = open.result.transaction(store, 'readonly').objectStore(store).getAll();
      request.onsuccess = () => {
        open.result.close();
        resolve(request.result);
      };
      request.onerror = () => reject(request.error);
    };
    open.onerror = () => reject(open.error);
  });
}

async function thrownBy(run: () => Promise<unknown>): Promise<string> {
  try {
    await run();
  } catch (error) {
    return `${String(error)} ${(error as Error).stack ?? ''} ${JSON.stringify(error)}`;
  }
  throw new Error('expected a refusal');
}

describe('key vault', () => {
  it('has a library-owned database name by default', () => {
    expect(DEFAULT_KEY_VAULT_SETTINGS.databaseName).toBe('airtajal-assistant-keys');
  });

  it('gives back exactly the key it was given, per provider', async () => {
    const { vault } = freshVault();
    await vault.setKey('anthropic', PLANTED);
    await vault.setKey('google', OTHER);
    expect(await vault.readKey('anthropic')).toBe(PLANTED);
    expect(await vault.readKey('google')).toBe(OTHER);
    expect(await vault.readKey('openai')).toBeNull();
  });

  it('reads the key back after a reload of the page', async () => {
    const { factory, vault } = freshVault();
    await vault.setKey('openai', PLANTED);
    const reloaded = createKeyVault({ indexedDB: factory, databaseName: 'vault-test' });
    expect(await reloaded.readKey('openai')).toBe(PLANTED);
  });

  it('never stores the key text or any part of its last four characters', async () => {
    const { factory, vault } = freshVault();
    await vault.setKey('deepseek', PLANTED);
    await vault.setPreferredModel('deepseek', 'deepseek-chat');
    await vault.setDefaultProvider('deepseek');
    const stored = ['secrets', 'prefs', 'meta'];
    for (const store of stored) {
      const text = everythingStored(await rawStore(factory, store));
      expect(text).not.toContain(PLANTED);
      expect(text).not.toContain(PLANTED.slice(-4));
    }
    expect(everythingStored(await rawStore(factory, 'secrets')).length).toBeGreaterThan(PLANTED.length);
  });

  it('keeps the master key unreadable to page code', async () => {
    const { factory, vault } = freshVault();
    await vault.setKey('google', PLANTED);
    const [master] = (await rawStore(factory, 'meta')) as CryptoKey[];
    expect(master?.extractable).toBe(false);
    await expect(crypto.subtle.exportKey('raw', master as CryptoKey)).rejects.toThrow();
  });

  it('replaces a key and removes it', async () => {
    const { factory, vault } = freshVault();
    await vault.setKey('anthropic', PLANTED);
    await vault.setKey('anthropic', OTHER);
    expect(await vault.readKey('anthropic')).toBe(OTHER);
    await vault.removeKey('anthropic');
    expect(await vault.readKey('anthropic')).toBeNull();
    expect(await vault.hasKey('anthropic')).toBe(false);
    expect(await rawStore(factory, 'secrets')).toEqual([]);
  });

  it('shows only the last four characters', async () => {
    const { vault } = freshVault();
    await vault.setKey('google', PLANTED);
    const masked = await vault.maskedKeys();
    expect(masked).toEqual([{ provider: 'google', lastFour: 'Q7xZ', masked: '••••Q7xZ' }]);
    expect(JSON.stringify(masked)).not.toContain(PLANTED.slice(0, -4));
  });

  it('remembers a default provider and a preferred model per provider', async () => {
    const { vault } = freshVault();
    expect(await vault.defaultProvider()).toBeNull();
    await vault.setKey('google', PLANTED);
    await vault.setKey('openai', OTHER);
    expect(await vault.defaultProvider()).toBe('google');
    await vault.setDefaultProvider('openai');
    expect(await vault.defaultProvider()).toBe('openai');
    await vault.removeKey('openai');
    expect(await vault.defaultProvider()).toBe('google');
    await vault.setPreferredModel('google', 'gemini-2.5-pro');
    expect(await vault.preferredModel('google')).toBe('gemini-2.5-pro');
    expect(await vault.preferredModel('openai')).toBeNull();
    await vault.setPreferredModel('google', null);
    expect(await vault.preferredModel('google')).toBeNull();
  });

  it('uses the database name it is given', async () => {
    const factory = new IDBFactory();
    await createKeyVault({ indexedDB: factory, databaseName: 'named-store' }).setKey('google', PLANTED);
    expect(await createKeyVault({ indexedDB: factory, databaseName: 'vault-test' }).readKey('google')).toBeNull();
    expect(await createKeyVault({ indexedDB: factory, databaseName: 'named-store' }).readKey('google')).toBe(PLANTED);
  });

  it('never names the key in a refusal', async () => {
    const { vault } = freshVault();
    const spaced = `${PLANTED} tail`;
    const short = 'Q7xZ9';
    expect(await thrownBy(() => vault.setKey('google', spaced))).not.toContain(PLANTED);
    expect(await thrownBy(() => vault.setKey('google', short))).not.toContain(short);
    expect(await thrownBy(() => vault.setKey('mystery' as 'google', PLANTED))).not.toContain(PLANTED);
    const broken = createKeyVault({ indexedDB: undefined, crypto: {} as Crypto });
    const original = globalThis.indexedDB;
    expect(original).toBeUndefined();
    expect(await thrownBy(() => broken.setKey('google', PLANTED))).not.toContain(PLANTED);
  });
});
