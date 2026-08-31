import { existsSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

// .env живе в корені монорепо. Шукаємо його від поточного каталогу вгору,
// щоб api однаково стартував і з кореня, і з api/.
for (const candidate of [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), '..', '.env'),
  path.resolve(__dirname, '..', '..', '..', '.env'),
]) {
  if (existsSync(candidate)) {
    process.loadEnvFile(candidate);
    break;
  }
}

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().positive().default(3000),

  // Саме APP_, а не MIGRATOR_: застосунок ходить у базу роллю без права DDL.
  APP_DATABASE_URL: z.string().url(),

  PG_POOL_MAX: z.coerce.number().int().positive().default(10),
  PG_STATEMENT_TIMEOUT_MS: z.coerce.number().int().nonnegative().default(5000),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const problems = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
    .join('\n');
  // Падати на старті краще, ніж падати на першому запиті користувача.
  process.stderr.write(`\nКонфігурація невалідна:\n${problems}\n\n`);
  process.exit(1);
}

export const env = parsed.data;
export type Env = typeof env;
