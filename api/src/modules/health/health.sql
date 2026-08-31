/* @name CheckDatabase */
/*
  Проба живості для /api/health.

  Тут навмисно не «SELECT 1». Здоровий сервіс — це не той, що має відкрите
  зʼєднання, а той, що підключений правильною роллю до бази потрібної версії
  схеми. Саме ці три факти й повертаємо.

  max(version) зі schema_migrations читається під роллю ticketa_app —
  і це єдина операція, яку їй дозволено робити з журналом міграцій
  (перевіряється в db/checks/privileges.sql).
*/
SELECT current_user                       AS role,
       current_setting('server_version')  AS server_version,
       pg_postmaster_start_time()         AS started_at,
       (SELECT max(version) FROM schema_migrations) AS schema_version;
