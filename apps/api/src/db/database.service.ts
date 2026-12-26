import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema.js';

const { Pool } = pg;

export type DatabaseStatus = 'ready' | 'unavailable';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly pool: pg.Pool;
  public readonly db: NodePgDatabase<typeof schema>;
  private readonly healthTimeoutMs: number;

  constructor(connectionString: string, healthTimeoutMs = 2000) {
    this.healthTimeoutMs = healthTimeoutMs;
    this.pool = new Pool({
      connectionString,
      max: 15,
      connectionTimeoutMillis: healthTimeoutMs,
      idleTimeoutMillis: 60_000,
      statement_timeout: 10_000,
    });
    this.db = drizzle(this.pool, { schema });
  }

  /**
   * Executes a minimal read-only readiness probe under the configured role.
   * Never throws or exposes connection strings, credentials, or raw driver errors.
   */
  async checkReadiness(): Promise<DatabaseStatus> {
    let client: pg.PoolClient | undefined;
    try {
      client = await Promise.race([
        this.pool.connect(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('DB health probe timeout')), this.healthTimeoutMs),
        ),
      ]);
      await client.query('SELECT 1 AS ok');
      return 'ready';
    } catch {
      return 'unavailable';
    } finally {
      client?.release();
    }
  }

  /**
   * Executes a callback inside a PostgreSQL transaction scoped to a single verified userId
   * using parameterized `set_config('app.current_user_id', $1, true)` (transaction-local / SET LOCAL).
   * Prevents cross-user leakage across pooled connections.
   */
  async withUserContext<T>(
    userId: string,
    fn: (tx: NodePgDatabase<typeof schema>) => Promise<T>,
  ): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('app.current_user_id', $1, true)", [userId]);
      const txDb = drizzle(client, { schema });
      const result = await fn(txDb);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
