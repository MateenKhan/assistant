import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export type SlotHolder = { pid: number; cwd: string; started: string; command: string };

export function slotLockPath(cwd: string = process.cwd()): string {
  const fromEnv = process.env.TEST_SLOT_LOCK;
  if (fromEnv && fromEnv.trim() !== '') return path.resolve(fromEnv);
  const common = execSync('git rev-parse --git-common-dir', { cwd, encoding: 'utf8' }).trim();
  return path.join(path.resolve(cwd, common), 'test-slot.lock');
}

export function processAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}

function readHolder(lock: string): SlotHolder | null {
  try {
    const holder = JSON.parse(fs.readFileSync(lock, 'utf8')) as SlotHolder;
    return typeof holder.pid === 'number' ? holder : null;
  } catch {
    return null;
  }
}

function describeHolder(holder: SlotHolder): string {
  return `process ${holder.pid}, started ${holder.started} in ${holder.cwd}: ${holder.command}`;
}

export function acquireTestSlot(lock: string, me: SlotHolder, alive: (pid: number) => boolean = processAlive): void {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      fs.writeFileSync(lock, JSON.stringify(me), { flag: 'wx' });
      return;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    }
    const holder = readHolder(lock);
    if (holder && holder.pid !== me.pid && alive(holder.pid)) {
      throw new Error(
        `The test slot is taken: only one browser test run may exist on this machine at a time. ` +
          `Held by ${describeHolder(holder)}. Wait for it to finish.`,
      );
    }
    fs.rmSync(lock, { force: true });
  }
  throw new Error(`The test slot lock ${lock} could not be taken after clearing a stale holder.`);
}

export function releaseTestSlot(lock: string, pid: number): void {
  if (readHolder(lock)?.pid === pid) fs.rmSync(lock, { force: true });
}

export default function testSlotSetup(): () => void {
  const lock = slotLockPath();
  const me: SlotHolder = {
    pid: process.pid,
    cwd: process.cwd(),
    started: new Date().toISOString(),
    command: process.argv.slice(1).join(' '),
  };
  acquireTestSlot(lock, me);
  const release = (): void => releaseTestSlot(lock, me.pid);
  process.once('exit', release);
  return release;
}
