-- ─────────────────────────────────────────────────────────────────────────────
-- Доказ критерію Stage 00:
--   «Застосунок ходить у базу під роллю, яка фізично не здатна виконати
--    DROP TABLE.»
--
-- Запускати ПІД РОЛЛЮ ticketa_app:
--   npm run check:privileges
--
-- Кожна перевірка очікує, що дія ПРОВАЛИТЬСЯ з insufficient_privilege.
-- Якщо дія раптом вдалася — піднімаємо помилку, і транзакція відкочується,
-- тож нічого зламати неможливо навіть у разі провалу перевірки.
-- ─────────────────────────────────────────────────────────────────────────────

\set ON_ERROR_STOP on

BEGIN;

DO $check$
DECLARE
  -- Збираємо всі провали, щоб побачити картину цілком, а не перший збій.
  failures text[] := '{}';
BEGIN
  -- 1. app не може створювати таблиці у своїй схемі
  BEGIN
    EXECUTE 'CREATE TABLE ticketa.__should_not_exist (id int)';
    failures := failures || 'CREATE TABLE дозволено (мало бути заборонено)';
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'OK  CREATE TABLE заборонено';
  END;

  -- 2. app не може видаляти таблиці
  BEGIN
    EXECUTE 'DROP TABLE ticketa.venues';
    failures := failures || 'DROP TABLE дозволено (мало бути заборонено)';
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE NOTICE 'OK  DROP TABLE заборонено';
    WHEN undefined_table THEN
      RAISE NOTICE 'ПРОПУЩЕНО  таблиці venues ще немає — спершу застосуй міграції';
  END;

  -- 3. app не може змінювати структуру
  BEGIN
    EXECUTE 'ALTER TABLE ticketa.venues ADD COLUMN hacked boolean';
    failures := failures || 'ALTER TABLE дозволено (мало бути заборонено)';
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE NOTICE 'OK  ALTER TABLE заборонено';
    WHEN undefined_table THEN
      RAISE NOTICE 'ПРОПУЩЕНО  таблиці venues ще немає';
  END;

  -- 4. app не може підробити журнал міграцій
  BEGIN
    EXECUTE 'DELETE FROM ticketa.schema_migrations';
    failures := failures || 'DELETE зі schema_migrations дозволено (мало бути заборонено)';
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE NOTICE 'OK  запис у schema_migrations заборонено';
    WHEN undefined_table THEN
      RAISE NOTICE 'ПРОПУЩЕНО  schema_migrations ще немає';
  END;

  -- 5. …але читати журнал app мусить уміти: це потрібно для /health
  BEGIN
    PERFORM 1 FROM ticketa.schema_migrations LIMIT 1;
    RAISE NOTICE 'OK  читання schema_migrations дозволено';
  EXCEPTION
    WHEN insufficient_privilege THEN
      failures := failures || 'SELECT зі schema_migrations заборонено (мав бути дозволений)';
    WHEN undefined_table THEN
      RAISE NOTICE 'ПРОПУЩЕНО  schema_migrations ще немає';
  END;

  -- 6. app не може створювати обʼєкти в public
  BEGIN
    EXECUTE 'CREATE TABLE public.__should_not_exist (id int)';
    failures := failures || 'CREATE TABLE у public дозволено (мало бути заборонено)';
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'OK  CREATE у схемі public заборонено';
  END;

  -- 7. app не є суперюзером і не може змінювати ролі
  BEGIN
    EXECUTE 'ALTER ROLE ticketa_app SUPERUSER';
    failures := failures || 'ALTER ROLE ... SUPERUSER дозволено (мало бути заборонено)';
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'OK  підвищення привілеїв заборонено';
  END;

  IF array_length(failures, 1) IS NOT NULL THEN
    RAISE EXCEPTION E'ПЕРЕВІРКА ПРАВ ПРОВАЛЕНА:\n  - %', array_to_string(failures, E'\n  - ');
  END IF;

  RAISE NOTICE '─────────────────────────────────────────────';
  RAISE NOTICE 'Усі перевірки прав пройдені. Роль % ізольована.', current_user;
END
$check$;

-- Нічого не залишаємо по собі: перевірка не має права змінювати стан.
ROLLBACK;
