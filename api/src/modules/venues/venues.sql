/* @name FindVenues */
/*
  Правило R2: увесь SQL проєкту живе у .sql-файлах, у коді його немає взагалі.
  pgTyped читає цей файл, питає в Postgres типи параметрів і колонок і генерує
  venues.queries.ts. Помилка в назві колонки падає на генерації, а не в проді.

  Формат коментарів не випадковий: блок з @name має містити ЛИШЕ анотацію,
  проза йде окремим блоком нижче — інакше парсер pgTyped не приймає файл.

  OFFSET тут навмисний і тимчасовий. На Stage 03 ми згенеруємо обсяг,
  подивимось, у що перетворюється OFFSET 100000, зафіксуємо план у
  docs/perf/ і замінимо це на keyset-пагінацію. Спершу доказ — потім фікс.
*/
SELECT id,
       slug,
       name,
       city,
       address,
       timezone,
       capacity,
       created_at,
       updated_at
  FROM venues
 WHERE (:city::text IS NULL OR city = :city)
 ORDER BY id
 LIMIT :limit!::int
OFFSET :offset!::int;

/* @name CountVenues */
/*
  Скільки всього рядків підпадає під фільтр — для заголовка X-Total-Count.

  Окремий COUNT — теж свідомий тимчасовий крок: на великій таблиці він коштує
  дорожче за саму сторінку. Альтернативи (оцінка з pg_class.reltuples,
  count() over(), відмова від точного числа) розберемо на Stage 03.
*/
SELECT count(*) AS total
  FROM venues
 WHERE (:city::text IS NULL OR city = :city);

/* @name FindVenueById */
SELECT id,
       slug,
       name,
       city,
       address,
       timezone,
       capacity,
       created_at,
       updated_at
  FROM venues
 WHERE id = :id!;

/* @name InsertVenue */
/*
  RETURNING замість повторного SELECT: один похід у базу замість двох, і
  жодного вікна, у якому рядок міг би змінитися між вставкою та читанням.
*/
INSERT INTO venues (slug, name, city, address, timezone, capacity)
VALUES (:slug!, :name!, :city!, :address!, :timezone!, :capacity)
RETURNING id,
          slug,
          name,
          city,
          address,
          timezone,
          capacity,
          created_at,
          updated_at;

/* @name UpdateVenue */
/*
  Часткове оновлення: NULL у параметрі означає «не чіпати це поле».

  Відоме обмеження COALESCE-патерну: цим запитом неможливо СКИНУТИ capacity
  назад у NULL, бо NULL уже зайнятий під «не чіпати». Коли компроміс стане
  тісним, перейдемо на явні прапорці або jsonb-патч.

  updated_at виставляємо тут явно. Тригер, який робив би це сам, зʼявиться на
  Stage 06 — разом із розмовою про те, коли логіка в базі виправдана.
*/
UPDATE venues
   SET name       = COALESCE(:name::text, name),
       city       = COALESCE(:city::text, city),
       address    = COALESCE(:address::text, address),
       timezone   = COALESCE(:timezone::text, timezone),
       capacity   = COALESCE(:capacity::int, capacity),
       updated_at = now()
 WHERE id = :id!
RETURNING id,
          slug,
          name,
          city,
          address,
          timezone,
          capacity,
          created_at,
          updated_at;

/* @name DeleteVenue */
/*
  Якщо на майданчику є події, спрацює ON DELETE RESTRICT і Postgres поверне
  23503 — DatabaseExceptionFilter перетворить це на 409 з іменем обмеження.
*/
DELETE FROM venues
 WHERE id = :id!
RETURNING id;
