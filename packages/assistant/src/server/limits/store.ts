export const NO_EXPIRY = 0;

export interface LimitStore {
  increment(key: string, by: number, ttlSeconds: number): Promise<number>;
  read(key: string): Promise<number>;
}
