#!/bin/bash
# ─────────────────────────────────────────────────────────────────────────────
# Bootstrap кластера. Виконується ОДИН раз — коли том порожній.
#
# Чому це не міграція:
#   ролі, розширення та власник схеми — це властивості кластера, а не схеми.
#   Міграції мають бути відтворюваними на будь-якому кластері, де ці ролі вже
#   існують (у проді їх створює DBA або Terraform, а не застосунок).
#
# Виконується під суперюзером postgres. Це єдине місце, де він потрібен.
# ─────────────────────────────────────────────────────────────────────────────
set -Eeuo pipefail

: "${TICKETA_MIGRATOR_PASSWORD:?TICKETA_MIGRATOR_PASSWORD не заданий}"
: "${TICKETA_APP_PASSWORD:?TICKETA_APP_PASSWORD не заданий}"

psql -v ON_ERROR_STOP=1 \
     --username "$POSTGRES_USER" \
     --dbname "$POSTGRES_DB" \
     -v migrator_password="$TICKETA_MIGRATOR_PASSWORD" \
     -v app_password="$TICKETA_APP_PASSWORD" \
     -v db_name="$POSTGRES_DB" <<-'EOSQL'

-- Паролі не мають потрапити в лог. log_statement=ddl інакше запише CREATE ROLE
-- разом із паролем у відкритому вигляді.
SET log_statement = 'none';
SET log_min_duration_statement = -1;

-- ── Розширення ──────────────────────────────────────────────────────────────
-- Ставимо в public: вони спільні для всієї БД і не належать доменній схемі.
CREATE EXTENSION IF NOT EXISTS citext;      -- регістронезалежний текст (email)
CREATE EXTENSION IF NOT EXISTS btree_gist;  -- знадобиться для EXCLUDE на Stage 01
CREATE EXTENSION IF NOT EXISTS pg_trgm;     -- нечіткий пошук, Stage 03

-- pg_stat_statements вимагає shared_preload_libraries. Якщо контейнер підняли
-- без нього — не валимо весь bootstrap, лише попереджаємо.
DO $bootstrap$
BEGIN
  EXECUTE 'CREATE EXTENSION IF NOT EXISTS pg_stat_statements';
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'pg_stat_statements не встановлено: %', SQLERRM;
END
$bootstrap$;

-- ── Ролі ────────────────────────────────────────────────────────────────────
-- ticketa_owner   — власник усіх обʼєктів схеми. NOLOGIN: під ним не ходять.
-- ticketa_migrator— логіниться, член owner, робить SET ROLE перед DDL.
-- ticketa_app     — застосунок. Ніякого DDL, тільки DML.
CREATE ROLE ticketa_owner NOLOGIN;
CREATE ROLE ticketa_migrator LOGIN PASSWORD :'migrator_password' IN ROLE ticketa_owner;
CREATE ROLE ticketa_app LOGIN PASSWORD :'app_password';

-- ── Прибираємо дефолтну відкритість Postgres ────────────────────────────────
-- За замовчуванням PUBLIC (тобто будь-яка роль) може підключатися до БД.
REVOKE ALL ON DATABASE :"db_name" FROM PUBLIC;
-- І створювати обʼєкти в public. У PG15+ це вже прибрано, але робимо явно.
REVOKE CREATE ON SCHEMA public FROM PUBLIC;

GRANT CONNECT ON DATABASE :"db_name" TO ticketa_owner, ticketa_migrator, ticketa_app;
GRANT USAGE   ON SCHEMA public       TO ticketa_owner, ticketa_migrator, ticketa_app;

-- ── Робоча схема ────────────────────────────────────────────────────────────
-- Не public: доменні обʼєкти мають жити у своєму просторі імен, щоб права
-- на них можна було видавати одним рухом.
CREATE SCHEMA ticketa AUTHORIZATION ticketa_owner;

-- app бачить схему, але не може в ній нічого створити: CREATE не видано.
GRANT USAGE ON SCHEMA ticketa TO ticketa_app;

-- ── Права за замовчуванням ──────────────────────────────────────────────────
-- Ключовий момент: правило спрацьовує для обʼєктів, які створить САМЕ owner.
-- Тому міграційний раннер зобовʼязаний робити SET ROLE ticketa_owner перед DDL,
-- інакше таблиці належатимуть ticketa_migrator і app їх не побачить.
ALTER DEFAULT PRIVILEGES FOR ROLE ticketa_owner IN SCHEMA ticketa
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ticketa_app;
ALTER DEFAULT PRIVILEGES FOR ROLE ticketa_owner IN SCHEMA ticketa
  GRANT USAGE, SELECT ON SEQUENCES TO ticketa_app;
ALTER DEFAULT PRIVILEGES FOR ROLE ticketa_owner IN SCHEMA ticketa
  GRANT EXECUTE ON FUNCTIONS TO ticketa_app;

-- ── search_path ─────────────────────────────────────────────────────────────
-- Задається на рівні ролі в межах БД, тож будь-яке підключення бачить схему
-- без явної кваліфікації. public в кінці — заради розширень.
ALTER ROLE ticketa_owner    IN DATABASE :"db_name" SET search_path = ticketa, public;
ALTER ROLE ticketa_migrator IN DATABASE :"db_name" SET search_path = ticketa, public;
ALTER ROLE ticketa_app      IN DATABASE :"db_name" SET search_path = ticketa, public;

-- ── Захисні дефолти для застосунку ──────────────────────────────────────────
-- Жоден запит застосунку не має права їхати довше 5 секунд, чекати лок довше
-- 2 секунд або тримати відкриту транзакцію без роботи довше 10 секунд.
-- Це те, що в проді рятує базу від одного поганого запиту.
ALTER ROLE ticketa_app IN DATABASE :"db_name" SET statement_timeout = '5s';
ALTER ROLE ticketa_app IN DATABASE :"db_name" SET lock_timeout = '2s';
ALTER ROLE ticketa_app IN DATABASE :"db_name" SET idle_in_transaction_session_timeout = '10s';

-- Мігратору навпаки: довгий DDL — це нормально, але лок він чекає недовго.
ALTER ROLE ticketa_migrator IN DATABASE :"db_name" SET statement_timeout = '0';
ALTER ROLE ticketa_migrator IN DATABASE :"db_name" SET lock_timeout = '5s';

EOSQL

echo "bootstrap: ролі ticketa_owner / ticketa_migrator / ticketa_app і схема ticketa створені"
