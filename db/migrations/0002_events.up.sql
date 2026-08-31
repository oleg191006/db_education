-- 0002_events.up.sql
-- Події: концерт, вистава, матч. Конкретні сеанси (shows) зʼявляться на
-- Stage 01, коли будемо моделювати зал і місця.

CREATE TABLE events (
    id           bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    -- ON DELETE RESTRICT, а не CASCADE: видалення майданчика не має тихо
    -- забирати з собою події. Якщо на майданчику є події — спершу розберись
    -- з ними. CASCADE у доменних звʼязках майже завжди помилка.
    venue_id     bigint      NOT NULL REFERENCES venues (id) ON DELETE RESTRICT,

    slug         text        NOT NULL,
    title        text        NOT NULL,
    description  text,

    -- text + CHECK, а не ENUM. Причина: додати значення в ENUM легко, а
    -- прибрати чи перейменувати — біль, і до PG12 ALTER TYPE ... ADD VALUE
    -- взагалі не працював у транзакції. На Stage 01 замінимо на lookup-таблицю
    -- зі зовнішнім ключем: так статус отримає власні атрибути (порядок,
    -- людську назву) і залишиться referentially цілісним.
    status       text        NOT NULL DEFAULT 'draft',

    -- timestamptz, а не timestamp: подія відбувається в конкретний момент
    -- часу, а не в «19:00 незрозуміло де». timestamp without time zone тут
    -- гарантує баг при першому ж переведенні годинників.
    starts_at    timestamptz NOT NULL,
    ends_at      timestamptz,
    published_at timestamptz,

    created_at   timestamptz NOT NULL DEFAULT now(),
    updated_at   timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT events_slug_format_chk
        CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    CONSTRAINT events_title_not_blank_chk
        CHECK (length(btrim(title)) > 0),

    CONSTRAINT events_status_chk
        CHECK (status IN ('draft', 'published', 'cancelled')),

    CONSTRAINT events_period_chk
        CHECK (ends_at IS NULL OR ends_at > starts_at),

    -- Імплікація, а не еквівалентність.
    --
    -- Спокуса написати:  (status = 'published') = (published_at IS NOT NULL)
    -- Виглядає елегантно і є пасткою: скасована подія, яку раніше опублікували,
    -- мусила б втратити published_at — тобто база змусила б нас стерти факт,
    -- який справді стався.
    --
    -- Правильне твердження слабше й чесніше: «якщо опубліковано, то момент
    -- публікації відомий». Скасована подія зберігає свою історію.
    CONSTRAINT events_published_at_chk
        CHECK (status <> 'published' OR published_at IS NOT NULL)
);

CREATE UNIQUE INDEX events_slug_uk ON events (slug);

-- Основний доступ з боку адмінки: «події цього майданчика, найближчі зверху».
-- Порядок колонок не випадковий: venue_id стоїть першим, бо по ньому
-- рівність, а starts_at другим, бо по ньому діапазон і сортування.
-- Правило: спершу колонки під рівність, потім — під діапазон.
CREATE INDEX events_venue_starts_idx ON events (venue_id, starts_at);

-- Основний доступ з боку каталогу: «опубліковані події, найближчі зверху».
-- Частковий індекс: у нього потрапляють лише опубліковані рядки. Чернетки й
-- скасовані події в каталозі не показуються ніколи, тож тримати їх в індексі
-- немає сенсу — це менший індекс і менше роботи для autovacuum.
CREATE INDEX events_published_starts_idx
    ON events (starts_at)
    WHERE status = 'published';

COMMENT ON TABLE  events              IS 'Події: концерти, вистави, матчі';
COMMENT ON COLUMN events.status       IS 'draft | published | cancelled; на Stage 01 стане FK на lookup-таблицю';
COMMENT ON COLUMN events.published_at IS 'Момент першої публікації; зберігається навіть після скасування';
