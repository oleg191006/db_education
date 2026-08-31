-- 0001_venues.up.sql
-- Майданчики: зали, театри, стадіони.
--
-- Виконується під роллю ticketa_owner, у транзакції, з lock_timeout.

CREATE TABLE venues (
    -- GENERATED ALWAYS AS IDENTITY, а не bigserial:
    --   * це стандарт SQL, а не розширення Postgres;
    --   * ALWAYS забороняє випадково вставити власний id — саме те, що треба
    --     для сурогатного ключа;
    --   * послідовність належить колонці й зникає разом з таблицею.
    -- bigint, а не int: 2 млрд рядків здаються далекими рівно доти, доки не
    -- настають. Міграція int → bigint на живій таблиці коштує дуже дорого.
    id          bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    -- Публічний ідентифікатор для URL. Окремо від id, бо id — деталь
    -- реалізації, яку не варто світити назовні.
    slug        text        NOT NULL,

    name        text        NOT NULL,
    city        text        NOT NULL,
    address     text        NOT NULL,

    -- Часовий пояс майданчика. Час події зберігаємо в timestamptz (UTC
    -- всередині), але щоб показати «19:00 за місцевим часом», потрібно знати,
    -- за яким саме. Формат перевіряє застосунок; на Stage 06 перенесемо
    -- перевірку в базу тригером, бо звіряння з pg_timezone_names у CHECK
    -- неможливе — там заборонені підзапити.
    timezone    text        NOT NULL DEFAULT 'Europe/Kyiv',

    -- NULL = місткість ще не заведена. Нуль тут не має сенсу, тому NULL
    -- чесніший за 0: «невідомо» і «нуль місць» — різні твердження.
    capacity    integer,

    created_at  timestamptz NOT NULL DEFAULT now(),
    -- Оновлюється явно в UPDATE-запитах застосунку. Тригер, що робить це
    -- автоматично, зʼявиться на Stage 06 — разом з розмовою про те, коли
    -- логіка в базі виправдана.
    updated_at  timestamptz NOT NULL DEFAULT now(),

    -- ── Обмеження ───────────────────────────────────────────────────────────
    -- Іменовані явно: імʼя обмеження потрапляє в текст помилки, і застосунок
    -- за ним визначає, яке саме поле показати користувачеві.

    CONSTRAINT venues_slug_format_chk
        CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),

    -- NOT NULL не рятує від рядка з самих пробілів.
    CONSTRAINT venues_name_not_blank_chk
        CHECK (length(btrim(name)) > 0),
    CONSTRAINT venues_city_not_blank_chk
        CHECK (length(btrim(city)) > 0),
    CONSTRAINT venues_address_not_blank_chk
        CHECK (length(btrim(address)) > 0),

    CONSTRAINT venues_timezone_not_blank_chk
        CHECK (length(btrim(timezone)) > 0),

    CONSTRAINT venues_capacity_positive_chk
        CHECK (capacity IS NULL OR capacity > 0)
);

-- Унікальність slug — окремим індексом, а не UNIQUE-обмеженням у таблиці.
-- Різниця важлива на Stage 09: індекс можна перебудувати CONCURRENTLY, тобто
-- без блокування записів, а обмеження — ні.
CREATE UNIQUE INDEX venues_slug_uk ON venues (slug);

-- Індексу на city тут навмисно НЕМАЄ.
-- Правило проєкту: індекс додається за доказом, а не за передчуттям. На Stage
-- 03 ми згенеруємо обсяг, подивимось EXPLAIN на реальних запитах каталогу —
-- і додамо саме ті індекси, які план справді використає.

COMMENT ON TABLE  venues            IS 'Майданчики: зали, театри, стадіони';
COMMENT ON COLUMN venues.slug       IS 'Ідентифікатор для URL, унікальний';
COMMENT ON COLUMN venues.timezone   IS 'IANA-назва поясу майданчика, напр. Europe/Kyiv';
COMMENT ON COLUMN venues.capacity   IS 'Загальна місткість; NULL — ще не заведена';
