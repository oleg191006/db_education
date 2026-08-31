/**
 * Обгортка над pgTyped.
 *
 * pgTyped потребує живого підключення до бази: він бере кожен запит із .sql,
 * питає в Postgres типи параметрів і колонок і генерує з відповіді .queries.ts.
 * Саме тому «сирий SQL без ORM» тут не означає «без типів» — типи беруться
 * зі справжньої схеми, а не з описів, які хтось забув оновити.
 *
 * Конфіг генерується на льоту з .env, щоб паролі не лежали в репозиторії.
 */
import { spawn } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const apiDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(apiDir, '..');

const envFile = path.join(repoRoot, '.env');
if (!existsSync(envFile)) {
  console.error(`\n  ✕ Не знайдено ${envFile}. Скопіюй .env.example у .env.\n`);
  process.exit(1);
}
process.loadEnvFile(envFile);

const url = process.env.APP_DATABASE_URL;
if (!url) {
  console.error('\n  ✕ APP_DATABASE_URL не заданий у .env\n');
  process.exit(1);
}

const parsed = new URL(url);

const configPath = path.join(apiDir, '.pgtyped.generated.json');
writeFileSync(
  configPath,
  JSON.stringify(
    {
      transforms: [
        {
          mode: 'sql',
          include: '**/*.sql',
          emitTemplate: '{{dir}}/{{name}}.queries.ts',
        },
      ],
      srcDir: './src/',
      failOnError: true,
      camelCaseColumnNames: false,
      db: {
        host: parsed.hostname,
        port: Number(parsed.port || 5432),
        user: decodeURIComponent(parsed.username),
        password: decodeURIComponent(parsed.password),
        dbName: parsed.pathname.replace(/^\//, ''),
      },
    },
    null,
    2,
  ),
  'utf8',
);

// @pgtyped/cli закриває підшляхи через "exports", тому require.resolve на
// lib/index.js не працює. Шукаємо бінарник за фактичним розташуванням пакета:
// npm-workspaces піднімають його в корінь, але не завжди.
const cliEntry = [
  path.join(repoRoot, 'node_modules', '@pgtyped', 'cli', 'lib', 'index.js'),
  path.join(apiDir, 'node_modules', '@pgtyped', 'cli', 'lib', 'index.js'),
].find((candidate) => existsSync(candidate));

if (!cliEntry) {
  console.error('\n  ✕ Не знайдено @pgtyped/cli. Виконай npm install у корені.\n');
  process.exit(1);
}

const args = [cliEntry, '-c', configPath, ...process.argv.slice(2)];

const child = spawn(process.execPath, args, { cwd: apiDir, stdio: 'inherit' });
child.on('exit', (code) => process.exit(code ?? 1));
