import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { performance } from 'node:perf_hooks';
import { DatabaseService } from '../../database/database.service';
import { checkDatabase } from './health.queries';

@Controller('health')
export class HealthController {
  constructor(private readonly db: DatabaseService) {}

  @Get()
  async check() {
    const started = performance.now();

    let row;
    try {
      [row] = await checkDatabase.run(undefined, this.db.pool);
    } catch (error) {
      // Health не має падати з 500: оркестратор чекає саме 503, щоб зняти
      // інстанс з балансування, а не перезапускати його наосліп.
      throw new ServiceUnavailableException({
        status: 'down',
        database: 'unreachable',
        error: error instanceof Error ? error.message : String(error),
      });
    }

    return {
      status: 'ok',
      latencyMs: Math.round((performance.now() - started) * 100) / 100,
      database: {
        role: row?.role ?? null,
        serverVersion: row?.server_version ?? null,
        startedAt: row?.started_at ?? null,
        // Версія схеми — найкорисніше поле в цій відповіді: під час деплою
        // одразу видно, чи всі інстанси працюють з однаковою схемою.
        schemaVersion: row?.schema_version ?? null,
      },
      pool: {
        total: this.db.pool.totalCount,
        idle: this.db.pool.idleCount,
        waiting: this.db.pool.waitingCount,
      },
    };
  }
}
