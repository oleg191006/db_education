import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Pool, PoolClient } from 'pg';
import { env } from '../config/env';

/**
 * Тонка обгортка над пулом node-postgres.
 *
 * Свідомо НЕ репозиторій і НЕ абстракція над SQL: запити живуть у .sql-файлах,
 * сюди вони не потрапляють. Завдання цього класу — пул, транзакції та
 * перевірка того, що ми підключені правильною роллю.
 */
@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);

  readonly pool: Pool;

  constructor() {
    this.pool = new Pool({
      connectionString: env.APP_DATABASE_URL,

      // Скільки фізичних зʼєднань тримаємо. Десять — не мало: на Stage 08 ми
      // побачимо, що Postgres від тисячі конектів стає гірше, а не краще.
      max: env.PG_POOL_MAX,

      // Видно в pg_stat_activity. Без цього в проді неможливо зрозуміти,
      // хто саме тримає важкий запит.
      application_name: 'ticketa-api',

      // Дублює налаштування ролі з bootstrap. Дублювання навмисне: захист
      // має працювати навіть якщо база розгорнута іншим способом.
      statement_timeout: env.PG_STATEMENT_TIMEOUT_MS,

      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });

    // Помилка простоюючого зʼєднання приходить сюди. Без обробника Node
    // покладе процес неперехопленим винятком.
    this.pool.on('error', (error) => {
      this.logger.error(`Помилка простоюючого зʼєднання: ${error.message}`);
    });
  }

  async onModuleInit(): Promise<void> {
    const { rows } = await this.pool.query<{
      role: string;
      superuser: boolean;
      search_path: string;
      version: string;
    }>(`
      SELECT current_user                                        AS role,
             (SELECT rolsuper FROM pg_roles
               WHERE rolname = current_user)                     AS superuser,
             current_setting('search_path')                      AS search_path,
             current_setting('server_version')                   AS version
    `);

    const info = rows[0];

    // Найдешевша страховка від найдорожчої помилки конфігурації.
    if (info.superuser) {
      throw new Error(
        `API підключився роллю ${info.role}, яка є суперюзером. ` +
          `Використовуй APP_DATABASE_URL з роллю ticketa_app.`,
      );
    }

    this.logger.log(
      `Postgres ${info.version}, роль ${info.role}, search_path=${info.search_path}`,
    );
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }

  /**
   * Транзакція з гарантованим поверненням зʼєднання в пул.
   *
   * Поки що використовується мало — справжня робота з транзакціями почнеться
   * на Stage 04, разом з рівнями ізоляції та ретраями на serialization failure.
   */
  async withTransaction<T>(handler: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await handler(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }
}
