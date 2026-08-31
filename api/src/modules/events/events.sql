/* @name FindEvents */
/*
  Каталог подій із JOIN на майданчик.

  Два необовʼязкові фільтри в одному запиті через патерн
  «(:param IS NULL OR колонка = :param)». Він зручний, але не безкоштовний:
  планувальник будує один план на всі комбінації фільтрів. На Stage 03
  подивимось EXPLAIN і вирішимо, чи потрібні окремі запити під окремі
  сценарії — це класичне питання співбесіди про «універсальний запит».
*/
SELECT e.id,
       e.slug,
       e.title,
       e.description,
       e.status,
       e.starts_at,
       e.ends_at,
       e.published_at,
       e.created_at,
       e.updated_at,
       e.venue_id,
       v.name AS venue_name,
       v.city AS venue_city
  FROM events e
  JOIN venues v ON v.id = e.venue_id
 WHERE (:venueId::bigint IS NULL OR e.venue_id = :venueId)
   AND (:status::text IS NULL OR e.status = :status)
 ORDER BY e.starts_at, e.id
 LIMIT :limit!::int
OFFSET :offset!::int;

/* @name CountEvents */
SELECT count(*) AS total
  FROM events e
 WHERE (:venueId::bigint IS NULL OR e.venue_id = :venueId)
   AND (:status::text IS NULL OR e.status = :status);

/* @name FindEventById */
SELECT e.id,
       e.slug,
       e.title,
       e.description,
       e.status,
       e.starts_at,
       e.ends_at,
       e.published_at,
       e.created_at,
       e.updated_at,
       e.venue_id,
       v.name AS venue_name,
       v.city AS venue_city
  FROM events e
  JOIN venues v ON v.id = e.venue_id
 WHERE e.id = :id!;

/* @name InsertEvent */
/*
  Створення завжди в статусі draft: опублікувати можна лише окремою дією.
  Це не примха — так стан «опубліковано» завжди має момент публікації, і
  обмеження events_published_at_chk неможливо порушити випадково.
*/
INSERT INTO events (venue_id, slug, title, description, starts_at, ends_at)
VALUES (:venueId!, :slug!, :title!, :description, :startsAt!, :endsAt)
RETURNING id,
          slug,
          title,
          description,
          status,
          starts_at,
          ends_at,
          published_at,
          created_at,
          updated_at,
          venue_id;

/* @name UpdateEvent */
UPDATE events
   SET title       = COALESCE(:title::text, title),
       description = COALESCE(:description::text, description),
       starts_at   = COALESCE(:startsAt::timestamptz, starts_at),
       ends_at     = COALESCE(:endsAt::timestamptz, ends_at),
       updated_at  = now()
 WHERE id = :id!
RETURNING id,
          slug,
          title,
          description,
          status,
          starts_at,
          ends_at,
          published_at,
          created_at,
          updated_at,
          venue_id;

/* @name PublishEvent */
/*
  published_at виставляється лише при першому переході: COALESCE зберігає
  вихідний момент, якщо подію вже публікували раніше. Умова у WHERE робить
  запит ідемпотентним — повторний виклик просто не знайде рядка для оновлення.
*/
UPDATE events
   SET status       = 'published',
       published_at = COALESCE(published_at, now()),
       updated_at   = now()
 WHERE id = :id!
   AND status <> 'published'
RETURNING id,
          slug,
          title,
          description,
          status,
          starts_at,
          ends_at,
          published_at,
          created_at,
          updated_at,
          venue_id;

/* @name CancelEvent */
/*
  published_at НЕ обнуляємо: факт публікації стався, і база не повинна
  змушувати нас його стирати. Саме тому обмеження написане як імплікація,
  а не як еквівалентність — див. коментар у 0002_events.up.sql.
*/
UPDATE events
   SET status     = 'cancelled',
       updated_at = now()
 WHERE id = :id!
   AND status <> 'cancelled'
RETURNING id,
          slug,
          title,
          description,
          status,
          starts_at,
          ends_at,
          published_at,
          created_at,
          updated_at,
          venue_id;

/* @name DeleteEvent */
DELETE FROM events
 WHERE id = :id!
RETURNING id;
