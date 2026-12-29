import type { Health } from './failure';
import type { HealthStore } from './router';

type Database = {
  exec(sql: string): unknown;
  prepare(sql: string): {
    run(...params: string[]): unknown;
    get(...params: string[]): unknown;
  };
};

export function sqliteHealth(db: Database, scope: string): HealthStore {
  if (!scope.trim()) throw new Error('Choose a quota scope');
  db.exec('CREATE TABLE IF NOT EXISTS assistant_health(scope TEXT, provider TEXT, state TEXT NOT NULL, PRIMARY KEY(scope, provider))');
  const get = db.prepare('SELECT state FROM assistant_health WHERE scope=? AND provider=?');
  const put = db.prepare('INSERT OR REPLACE INTO assistant_health(scope, provider, state) VALUES(?,?,?)');
  const remove = db.prepare('DELETE FROM assistant_health WHERE scope=? AND provider=?');
  return {
    read(id) {
      const record = get.get(scope, id) as { state: string } | undefined;
      return record ? JSON.parse(record.state) as Health : undefined;
    },
    write(id, health) {
      if (health) put.run(scope, id, JSON.stringify(health));
      else remove.run(scope, id);
    },
  };
}
