#!/usr/bin/env node
/**
 * ─────────────────────────────────────────────────────────────────────────────
 * Ticketa — власний міграційний раннер.
 *
 * Навмисно написаний руками, а не взятий з npm. Тут видно все, за що зазвичай
 * платять довірою чужій бібліотеці:
 *
 *   1. Реєстр версій        — таблиця schema_migrations.
 *   2. Advisory-лок         — два паралельні деплої не почнуть мігрувати разом.
 *   3. Транзакція на файл   — вбита посеред роботи міграція не лишає слідів.
 *   4. SET ROLE перед DDL   — обʼєкти належать owner, а не мігратору.
 *   5. Контрольні суми      — уже застосований файл не можна тихо переписати.
 *   6. lock_timeout         — DDL не встає в чергу за важким локом назавжди.
 *   7. no-transaction режим — для CREATE INDEX CONCURRENTLY (Stage 09).
 *
 * Команди:
 *   up                    застосувати всі невиконані міграції
 *   down [n]              відкотити останні n (за замовчуванням 1)
 *   status                що застосовано, що чекає
 *   verify                перевірити контрольні суми
 *   create <name>         створити пару .up.sql / .down.sql
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import pg from 'pg';

const { Client, DatabaseError } = pg;

// ── Корінь репозиторію і .env ────────────────────────────────────────────────

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..', '..');

try {
  process.loadEnvFile(path.join(repoRoot, '.env'));
} catch {
  // .env може бути відсутнім — тоді очікуємо змінні з оточення.
}

// ── Конфігурація ─────────────────────────────────────────────────────────────

const TIME_UNIT = /^\d+(ms|s|min|h)?$/;

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    fail(
      `Змінна ${name} не задана.\n` +
        `Скопіюй .env.example у .env або передай її в оточенні.`,
    );
  }
  return value;
}

function timeSetting(name: string, fallback: string): string {
  const value = process.env[name] ?? fallback;
  if (!TIME_UNIT.test(value)) {
    fail(`${name}="${value}" — очікується формат на кшталт 5s, 250ms, 0.`);
  }
  return value;
}

const config = {
  databaseUrl: requireEnv('MIGRATOR_DATABASE_URL'),
  migrationsDir: process.env.MIGRATIONS_DIR
    ? path.resolve(process.env.MIGRATIONS_DIR)
    : path.join(repoRoot, 'db', 'migrations'),
  schema: process.env.DB_SCHEMA ?? 'ticketa',
  ownerRole: process.env.DB_OWNER_ROLE ?? 'ticketa_owner',
  appRole: process.env.DB_APP_ROLE ?? 'ticketa_app',
  lockKey: process.env.MIGRATION_LOCK_KEY ?? '778899001122',
  lockTimeout: timeSetting('MIGRATION_LOCK_TIMEOUT', '5s'),
  statementTimeout: timeSetting('MIGRATION_STATEMENT_TIMEOUT', '0'),
};

// ── Дрібні утиліти ───────────────────────────────────────────────────────────

/** Квотує ідентифікатор. Єдиний спосіб безпечно підставити імʼя ролі чи схеми. */
function ident(value: string): string {
  if (!/^[A-Za-z_][A-Za-z0-9_$]*$/.test(value)) {
    fail(`Небезпечний ідентифікатор: "${value}"`);
  }
  return `"${value}"`;
}

/** LF-нормалізація: інакше та сама міграція має різну суму на Windows і Linux. */
function normalizeSql(sql: string): string {
  return sql.replace(/\r\n/g, '\n');
}

function checksumOf(sql: string): string {
  return createHash('sha256').update(normalizeSql(sql), 'utf8').digest('hex').slice(0, 32);
}

function fail(message: string): never {
  process.stderr.write(`\n  ✕ ${message}\n\n`);
  process.exit(1);
}

const log = (message = '') => process.stdout.write(`${message}\n`);

// ── Читання міграцій із диска ────────────────────────────────────────────────

const FILE_PATTERN = /^(\d{4})_([a-z0-9_]+)\.(up|down)\.sql$/;
const NO_TRANSACTION = /^--\s*migrate:no-transaction\s*$/m;

interface MigrationFile {
  version: number;
  name: string;
  upPath: string;
  downPath: string | null;
  upSql: string;
  checksum: string;
  transactional: boolean;
}

async function loadMigrations(): Promise<MigrationFile[]> {
  if (!existsSync(config.migrationsDir)) {
    fail(`Каталог міграцій не знайдено: ${config.migrationsDir}`);
  }

  const entries = await readdir(config.migrationsDir);
  const ups = new Map<number, { name: string; file: string }>();
  const downs = new Map<number, string>();

  for (const entry of entries) {
    const match = FILE_PATTERN.exec(entry);
    if (!match) {
      if (entry.endsWith('.sql')) {
        fail(
          `Файл "${entry}" не відповідає шаблону NNNN_name.(up|down).sql\n` +
            `Приклад: 0003_add_price_tiers.up.sql`,
        );
      }
      continue;
    }

    const [, rawVersion, name, direction] = match;
    const version = Number(rawVersion);

    if (direction === 'up') {
      const existing = ups.get(version);
      if (existing) {
        fail(`Версія ${rawVersion} дублюється: "${existing.file}" і "${entry}".`);
      }
      ups.set(version, { name, file: entry });
    } else {
      downs.set(version, entry);
    }
  }

  const migrations: MigrationFile[] = [];

  for (const [version, { name, file }] of [...ups].sort((a, b) => a[0] - b[0])) {
    const upPath = path.join(config.migrationsDir, file);
    const upSql = normalizeSql(await readFile(upPath, 'utf8'));
    const downFile = downs.get(version);

    migrations.push({
      version,
      name,
      upPath,
      downPath: downFile ? path.join(config.migrationsDir, downFile) : null,
      upSql,
      checksum: checksumOf(upSql),
      transactional: !NO_TRANSACTION.test(upSql),
    });
  }

  return migrations;
}

// ── Стан у базі ──────────────────────────────────────────────────────────────

interface AppliedRow {
  version: number;
  name: string;
  checksum: string;
  applied_at: Date;
  duration_ms: number;
}

const registry = () => `${ident(config.schema)}.${ident('schema_migrations')}`;

async function ensureRegistry(client: pg.Client): Promise<void> {
  const { rows } = await client.query<{ exists: boolean }>(
    'SELECT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = $1) AS exists',
    [config.schema],
  );

  if (!rows[0].exists) {
    fail(
      `Схеми "${config.schema}" не існує.\n` +
        `Її створює bootstrap-скрипт при першій ініціалізації тому.\n` +
        `Якщо том уже створений без неї — перестворіть: npm run db:reset`,
    );
  }

  await client.query('BEGIN');
  try {
    // DDL виконує owner, а не migrator: інакше таблиця дістанеться не тому
    // власнику і ALTER DEFAULT PRIVILEGES не спрацює.
    await client.query(`SET LOCAL ROLE ${ident(config.ownerRole)}`);
    await client.query(`
      CREATE TABLE IF NOT EXISTS ${registry()} (
        version     integer     PRIMARY KEY,
        name        text        NOT NULL,
        checksum    text        NOT NULL,
        applied_at  timestamptz NOT NULL DEFAULT now(),
        applied_by  text        NOT NULL DEFAULT session_user,
        duration_ms integer     NOT NULL
      )
    `);
    await client.query(
      `COMMENT ON TABLE ${registry()} IS 'Журнал застосованих міграцій. Пишеться лише міграційним раннером.'`,
    );
    // Застосунок мусить уміти читати версію схеми (для /health), але не писати:
    // інакше баг у коді зможе підробити історію міграцій.
    await client.query(
      `REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON ${registry()} FROM ${ident(config.appRole)}`,
    );
    await client.query(`GRANT SELECT ON ${registry()} TO ${ident(config.appRole)}`);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}

async function fetchApplied(client: pg.Client): Promise<AppliedRow[]> {
  const { rows } = await client.query<AppliedRow>(
    `SELECT version, name, checksum, applied_at, duration_ms
       FROM ${registry()}
      ORDER BY version`,
  );
  return rows;
}

// ── Advisory-лок ─────────────────────────────────────────────────────────────

/**
 * Session-level лок. Поки він тримається, другий запуск раннера (наприклад,
 * з паралельного деплою) чекатиме, а не поїде поверх. Це той самий механізм,
 * що ми детально розберемо на Stage 04.
 */
async function withAdvisoryLock<T>(client: pg.Client, run: () => Promise<T>): Promise<T> {
  const acquired = await client.query<{ locked: boolean }>(
    'SELECT pg_try_advisory_lock($1::bigint) AS locked',
    [config.lockKey],
  );

  if (!acquired.rows[0].locked) {
    log('  ⧗ Міграції вже виконує інший процес — чекаю на звільнення локу…');
    await client.query('SELECT pg_advisory_lock($1::bigint)', [config.lockKey]);
  }

  try {
    return await run();
  } finally {
    await client.query('SELECT pg_advisory_unlock($1::bigint)', [config.lockKey]);
  }
}

// ── Застосування однієї міграції ─────────────────────────────────────────────

async function applyUp(client: pg.Client, migration: MigrationFile): Promise<void> {
  const label = `${String(migration.version).padStart(4, '0')}_${migration.name}`;
  const started = performance.now();

  if (migration.transactional) {
    await client.query('BEGIN');
    try {
      await client.query(`SET LOCAL ROLE ${ident(config.ownerRole)}`);
      await client.query(`SET LOCAL lock_timeout = '${config.lockTimeout}'`);
      await client.query(`SET LOCAL statement_timeout = '${config.statementTimeout}'`);
      await client.query(migration.upSql);

      const durationMs = Math.round(performance.now() - started);
      await client.query(
        `INSERT INTO ${registry()} (version, name, checksum, duration_ms)
         VALUES ($1, $2, $3, $4)`,
        [migration.version, migration.name, migration.checksum, durationMs],
      );
      // Схема і запис у журнал коммітяться разом. Саме тому вбита посеред
      // виконання міграція не лишає по собі нічого.
      await client.query('COMMIT');
      log(`  ✓ up   ${label}  (${durationMs} мс)`);
    } catch (error) {
      await client.query('ROLLBACK');
      throw new MigrationFailure(label, migration.upPath, migration.upSql, error);
    }
  } else {
    // Режим без транзакції потрібен для команд, які Postgres забороняє
    // всередині транзакційного блоку: CREATE INDEX CONCURRENTLY, VACUUM,
    // ALTER TYPE ... ADD VALUE у старих версіях.
    log(`  ! ${label}: режим no-transaction — часткове застосування можливе`);
    await client.query(`SET ROLE ${ident(config.ownerRole)}`);
    try {
      await client.query(migration.upSql);
      const durationMs = Math.round(performance.now() - started);
      await client.query('RESET ROLE');
      await client.query(
        `INSERT INTO ${registry()} (version, name, checksum, duration_ms)
         VALUES ($1, $2, $3, $4)`,
        [migration.version, migration.name, migration.checksum, durationMs],
      );
      log(`  ✓ up   ${label}  (${durationMs} мс, без транзакції)`);
    } catch (error) {
      await client.query('RESET ROLE').catch(() => undefined);
      throw new MigrationFailure(label, migration.upPath, migration.upSql, error);
    }
  }
}

async function applyDown(client: pg.Client, migration: MigrationFile): Promise<void> {
  const label = `${String(migration.version).padStart(4, '0')}_${migration.name}`;

  if (!migration.downPath) {
    fail(
      `Для міграції ${label} немає файлу .down.sql — відкотити неможливо.\n` +
        `Незворотні міграції — це свідоме рішення, але воно має бути задокументоване.`,
    );
  }

  const downSql = normalizeSql(await readFile(migration.downPath, 'utf8'));
  const started = performance.now();

  await client.query('BEGIN');
  try {
    await client.query(`SET LOCAL ROLE ${ident(config.ownerRole)}`);
    await client.query(`SET LOCAL lock_timeout = '${config.lockTimeout}'`);
    await client.query(`SET LOCAL statement_timeout = '${config.statementTimeout}'`);
    await client.query(downSql);
    await client.query(`DELETE FROM ${registry()} WHERE version = $1`, [migration.version]);
    await client.query('COMMIT');
    log(`  ✓ down ${label}  (${Math.round(performance.now() - started)} мс)`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw new MigrationFailure(label, migration.downPath, downSql, error);
  }
}

class MigrationFailure extends Error {
  constructor(
    readonly label: string,
    readonly file: string,
    readonly sql: string,
    readonly cause: unknown,
  ) {
    super(`Міграція ${label} провалилася`);
  }
}

// ── Перевірка контрольних сум ────────────────────────────────────────────────

function verifyChecksums(files: MigrationFile[], applied: AppliedRow[]): string[] {
  const byVersion = new Map(files.map((file) => [file.version, file]));
  const problems: string[] = [];

  for (const row of applied) {
    const file = byVersion.get(row.version);
    if (!file) {
      problems.push(
        `Версія ${row.version} (${row.name}) застосована в базі, але файлу немає на диску.`,
      );
      continue;
    }
    if (file.checksum !== row.checksum) {
      problems.push(
        `Файл ${path.basename(file.upPath)} змінився після застосування ` +
          `(було ${row.checksum}, стало ${file.checksum}).\n` +
          `      Застосовану міграцію не правлять — створюють нову.`,
      );
    }
  }

  return problems;
}

// ── Команди ──────────────────────────────────────────────────────────────────

async function connect(): Promise<pg.Client> {
  const client = new Client({ connectionString: config.databaseUrl, application_name: 'ticketa-migrate' });
  try {
    await client.connect();
  } catch (error) {
    const hint =
      error instanceof Error && /ECONNREFUSED/.test(error.message)
        ? '\n      Схоже, Postgres не запущений. Спробуй: npm run db:up'
        : '';
    fail(`Не вдалося підключитися до бази.\n      ${(error as Error).message}${hint}`);
  }
  return client;
}

async function commandUp(allowOutOfOrder: boolean): Promise<void> {
  const client = await connect();
  try {
    await ensureRegistry(client);
    await withAdvisoryLock(client, async () => {
      const files = await loadMigrations();
      const applied = await fetchApplied(client);

      const problems = verifyChecksums(files, applied);
      if (problems.length > 0) {
        fail(`Реєстр міграцій не збігається з диском:\n      - ${problems.join('\n      - ')}`);
      }

      const appliedVersions = new Set(applied.map((row) => row.version));
      const pending = files.filter((file) => !appliedVersions.has(file.version));

      if (pending.length === 0) {
        log('  Усе застосовано, нових міграцій немає.');
        return;
      }

      const maxApplied = applied.length > 0 ? Math.max(...applied.map((r) => r.version)) : 0;
      const outOfOrder = pending.filter((file) => file.version < maxApplied);
      if (outOfOrder.length > 0 && !allowOutOfOrder) {
        fail(
          `Знайдено міграції з версією, меншою за вже застосовану ${maxApplied}:\n` +
            `      - ${outOfOrder.map((f) => path.basename(f.upPath)).join('\n      - ')}\n` +
            `      Так буває, коли дві гілки створили міграції паралельно.\n` +
            `      Перенумеруй файл або запусти з --allow-out-of-order, якщо певен.`,
        );
      }

      log(`  Застосовую ${pending.length} міграці${pending.length === 1 ? 'ю' : 'й'}:`);
      for (const migration of pending) {
        await applyUp(client, migration);
      }
    });
  } finally {
    await client.end();
  }
}

async function commandDown(steps: number): Promise<void> {
  const client = await connect();
  try {
    await ensureRegistry(client);
    await withAdvisoryLock(client, async () => {
      const files = await loadMigrations();
      const applied = await fetchApplied(client);

      if (applied.length === 0) {
        log('  Відкочувати нічого: журнал порожній.');
        return;
      }

      const target = applied.slice(-steps).reverse();
      const byVersion = new Map(files.map((file) => [file.version, file]));

      log(`  Відкочую ${target.length} міграці${target.length === 1 ? 'ю' : 'й'}:`);
      for (const row of target) {
        const file = byVersion.get(row.version);
        if (!file) {
          fail(`Версія ${row.version} є в журналі, але файлів на диску немає.`);
        }
        await applyDown(client, file);
      }
    });
  } finally {
    await client.end();
  }
}

async function commandStatus(): Promise<void> {
  const client = await connect();
  try {
    await ensureRegistry(client);
    const files = await loadMigrations();
    const applied = await fetchApplied(client);
    const appliedByVersion = new Map(applied.map((row) => [row.version, row]));

    log('');
    log('  версія  стан        назва                             застосовано');
    log('  ──────  ──────────  ────────────────────────────────  ───────────────────');

    for (const file of files) {
      const row = appliedByVersion.get(file.version);
      const version = String(file.version).padStart(4, '0');
      const name = file.name.padEnd(32).slice(0, 32);

      if (!row) {
        log(`  ${version}    очікує      ${name}  —`);
      } else if (row.checksum !== file.checksum) {
        log(`  ${version}    ЗМІНЕНО!    ${name}  ${row.applied_at.toISOString()}`);
      } else {
        log(`  ${version}    застосовано ${name}  ${row.applied_at.toISOString()}`);
      }
    }

    const orphans = applied.filter((row) => !files.some((f) => f.version === row.version));
    for (const row of orphans) {
      log(`  ${String(row.version).padStart(4, '0')}    БЕЗ ФАЙЛУ   ${row.name.padEnd(32).slice(0, 32)}  ${row.applied_at.toISOString()}`);
    }

    log('');
    log(`  схема: ${config.schema}    застосовано: ${applied.length} з ${files.length}`);
    log('');
  } finally {
    await client.end();
  }
}

async function commandVerify(): Promise<void> {
  const client = await connect();
  try {
    await ensureRegistry(client);
    const problems = verifyChecksums(await loadMigrations(), await fetchApplied(client));
    if (problems.length > 0) {
      fail(`Перевірка не пройдена:\n      - ${problems.join('\n      - ')}`);
    }
    log('  ✓ Контрольні суми збігаються.');
  } finally {
    await client.end();
  }
}

async function commandCreate(rawName: string): Promise<void> {
  const name = rawName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (!name) {
    fail('Потрібна назва міграції: npm run migrate:new -- add_price_tiers');
  }

  const files = await loadMigrations();
  const nextVersion = (files.length > 0 ? Math.max(...files.map((f) => f.version)) : 0) + 1;
  const prefix = String(nextVersion).padStart(4, '0');

  const header = (direction: string) =>
    `-- ${prefix}_${name}.${direction}.sql\n` +
    `-- ${direction === 'up' ? 'Застосування' : 'Відкат'} міграції ${prefix}_${name}\n` +
    `--\n` +
    `-- Виконується під роллю ${config.ownerRole} у транзакції.\n` +
    `-- Якщо потрібен CREATE INDEX CONCURRENTLY — додай директиву:\n` +
    `--   -- migrate:no-transaction\n\n`;

  const upPath = path.join(config.migrationsDir, `${prefix}_${name}.up.sql`);
  const downPath = path.join(config.migrationsDir, `${prefix}_${name}.down.sql`);

  await writeFile(upPath, header('up'), 'utf8');
  await writeFile(downPath, header('down'), 'utf8');

  log(`  ✓ ${path.relative(repoRoot, upPath)}`);
  log(`  ✓ ${path.relative(repoRoot, downPath)}`);
}

// ── Показ помилок Postgres ───────────────────────────────────────────────────

function reportDatabaseError(error: pg.DatabaseError, sqlFile: string, sql: string): void {
  process.stderr.write(`\n  ✕ Postgres відхилив міграцію\n\n`);
  process.stderr.write(`    файл:     ${path.relative(repoRoot, sqlFile)}\n`);
  process.stderr.write(`    код:      ${error.code}\n`);
  process.stderr.write(`    помилка:  ${error.message}\n`);
  if (error.detail) process.stderr.write(`    деталі:   ${error.detail}\n`);
  if (error.hint) process.stderr.write(`    підказка: ${error.hint}\n`);

  // error.position — зміщення в символах у надісланому тексті. Перетворюємо
  // його на рядок:колонку і показуємо контекст: інакше помилку у файлі на
  // двісті рядків доводиться шукати очима.
  if (error.position) {
    const offset = Number(error.position) - 1;
    const before = sql.slice(0, offset);
    const line = before.split('\n').length;
    const column = offset - before.lastIndexOf('\n');
    process.stderr.write(`    позиція:  рядок ${line}, колонка ${column}\n\n`);

    const lines = sql.split('\n');
    const from = Math.max(0, line - 3);
    lines.slice(from, line + 2).forEach((text, index) => {
      const number = from + index + 1;
      const marker = number === line ? '>' : ' ';
      process.stderr.write(`    ${marker} ${String(number).padStart(4)} | ${text}\n`);
    });
  }

  process.stderr.write('\n    Схема не змінилася: транзакцію відкочено.\n\n');
}

// ── Точка входу ──────────────────────────────────────────────────────────────

const USAGE = `
  Ticketa migrate

    npm run migrate:up                 застосувати всі невиконані міграції
    npm run migrate:down               відкотити останню
    npm run migrate -- down 3          відкотити три останні
    npm run migrate:status             показати стан
    npm run migrate -- verify          перевірити контрольні суми
    npm run migrate:new -- add_seats   створити нову пару файлів

  Прапорці:
    --allow-out-of-order   дозволити застосувати міграцію з меншим номером
`;

async function main(): Promise<void> {
  const argv = process.argv.slice(2).filter((arg) => arg !== '--');
  const flags = new Set(argv.filter((arg) => arg.startsWith('--')));
  const positional = argv.filter((arg) => !arg.startsWith('--'));
  const command = positional[0] ?? 'status';

  switch (command) {
    case 'up':
      await commandUp(flags.has('--allow-out-of-order'));
      break;
    case 'down': {
      const steps = positional[1] ? Number(positional[1]) : 1;
      if (!Number.isInteger(steps) || steps < 1) {
        fail(`Кількість кроків має бути цілим числом ≥ 1, отримано "${positional[1]}".`);
      }
      await commandDown(steps);
      break;
    }
    case 'status':
      await commandStatus();
      break;
    case 'verify':
      await commandVerify();
      break;
    case 'create':
      await commandCreate(positional.slice(1).join(' '));
      break;
    case 'help':
    case '--help':
      log(USAGE);
      break;
    default:
      fail(`Невідома команда "${command}".${USAGE}`);
  }
}

main().catch((error: unknown) => {
  if (error instanceof MigrationFailure) {
    if (error.cause instanceof DatabaseError) {
      reportDatabaseError(error.cause, error.file, error.sql);
    } else {
      process.stderr.write(`\n  ✕ ${error.message}: ${String(error.cause)}\n\n`);
    }
    process.exit(1);
  }

  if (error instanceof DatabaseError) {
    process.stderr.write(`\n  ✕ [${error.code}] ${error.message}\n\n`);
    process.exit(1);
  }

  process.stderr.write(`\n  ✕ ${error instanceof Error ? error.stack : String(error)}\n\n`);
  process.exit(1);
});
