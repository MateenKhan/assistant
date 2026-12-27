import { createHash, randomUUID } from 'node:crypto';
import { mkdir, open, readFile, rename, unlink } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

export type PlanStore = {
  read(): Promise<string | undefined>;
  write(record: string): Promise<void>;
  exclusive?<T>(work: () => Promise<T>): Promise<T>;
};

export function localStore(appName: string, origin: string): PlanStore {
  const dir = join(homedir(), '.jugaaadi', 'assistant', 'chatgpt');
  const name = createHash('sha256').update(JSON.stringify([appName, origin])).digest('hex');
  const file = join(dir, name + '.json');
  const lock = file + '.lock';
  return {
    async exclusive(work) {
      await mkdir(dir, { recursive: true, mode: 0o700 });
      const handle = await open(lock, 'wx', 0o600).catch(() => {
        throw new Error('ChatGPT storage is busy or unavailable');
      });
      try {
        return await work();
      } finally {
        await handle.close();
        await unlink(lock);
      }
    },
    async read() {
      try {
        return await readFile(file, 'utf8');
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
        throw error;
      }
    },
    async write(record) {
      const temporary = file + '.' + randomUUID();
      const handle = await open(temporary, 'wx', 0o600);
      try {
        try {
          await handle.writeFile(record, 'utf8');
          await handle.sync();
        } finally {
          await handle.close();
        }
        await rename(temporary, file);
      } catch (error) {
        await unlink(temporary).catch(() => undefined);
        throw error;
      }
    },
  };
}
