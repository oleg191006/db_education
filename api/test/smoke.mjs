/**
 * Приймальний тест Stage 00.
 *
 * Перевіряє не «сервер відповідає», а конкретні твердження про поведінку
 * бази, які ми заклали в схему:
 *
 *   - UNIQUE-індекс, а не перевірка в коді, ловить дубль slug;
 *   - ON DELETE RESTRICT не дає видалити майданчик з подіями;
 *   - зовнішній ключ ловить неіснуючий venue_id;
 *   - публікація ідемпотентна і не змінює published_at повторно;
 *   - скасування ЗБЕРІГАЄ published_at — саме тому обмеження написане
 *     як імплікація, а не як еквівалентність;
 *   - UTF-8 проходить весь шлях без втрат.
 *
 * Запуск:  npm run test:smoke  (API має бути піднятий)
 *
 * Це ще не інтеграційні тести на Testcontainers — вони зʼявляться разом із
 * конкурентними тестами на Stage 04. Поки що це чесний димовий тест.
 */

const BASE = process.env.SMOKE_BASE_URL ?? 'http://localhost:3000/api';

let passed = 0;
const failures = [];

function check(name, condition, details = '') {
  if (condition) {
    passed += 1;
    console.log(`  ✓ ${name}`);
  } else {
    failures.push(`${name}${details ? ` — ${details}` : ''}`);
    console.log(`  ✕ ${name}${details ? ` — ${details}` : ''}`);
  }
}

async function call(method, path, body) {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json; charset=utf-8' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  return {
    status: response.status,
    body: text ? JSON.parse(text) : null,
  };
}

const stamp = Date.now();
const venueSlug = `palac-ukraina-${stamp}`;
const eventSlug = `okean-elzy-${stamp}`;
const VENUE_NAME = 'Палац «Україна»';
const VENUE_CITY = 'Київ';

console.log('\nПриймальний тест Stage 00\n');

// ── Здоровʼя ────────────────────────────────────────────────────────────────
const health = await call('GET', '/health');
check('health повертає 200', health.status === 200, `отримано ${health.status}`);
check(
  'health підключений роллю ticketa_app',
  health.body?.database?.role === 'ticketa_app',
  `роль ${health.body?.database?.role}`,
);
check(
  'health показує версію схеми',
  typeof health.body?.database?.schemaVersion === 'number',
  `значення ${health.body?.database?.schemaVersion}`,
);

// ── Майданчик ───────────────────────────────────────────────────────────────
const created = await call('POST', '/venues', {
  slug: venueSlug,
  name: VENUE_NAME,
  city: VENUE_CITY,
  address: 'вул. Велика Васильківська, 103',
  capacity: 3700,
});
check('створення майданчика → 201', created.status === 201, `отримано ${created.status}`);
check(
  'UTF-8 проходить без втрат',
  created.body?.name === VENUE_NAME && created.body?.city === VENUE_CITY,
  `повернулось "${created.body?.name}"`,
);
check(
  'id віддається рядком (bigint не влазить у number)',
  typeof created.body?.id === 'string',
  `тип ${typeof created.body?.id}`,
);
check(
  'timezone має значення за замовчуванням',
  created.body?.timezone === 'Europe/Kyiv',
  `отримано ${created.body?.timezone}`,
);

const venueId = created.body?.id;

const duplicate = await call('POST', '/venues', {
  slug: venueSlug,
  name: 'Дубль',
  city: VENUE_CITY,
  address: 'там само',
});
check('дубль slug → 409', duplicate.status === 409, `отримано ${duplicate.status}`);
check(
  'у відповіді є імʼя обмеження',
  duplicate.body?.constraint === 'venues_slug_uk',
  `отримано ${duplicate.body?.constraint}`,
);

const badSlug = await call('POST', '/venues', {
  slug: 'Погано!',
  name: 'x',
  city: VENUE_CITY,
  address: 'вул.',
});
check('невалідний slug → 400', badSlug.status === 400, `отримано ${badSlug.status}`);

const badCapacity = await call('PATCH', `/venues/${venueId}`, { capacity: -5 });
check('відʼємна місткість → 400', badCapacity.status === 400, `отримано ${badCapacity.status}`);

// ── Подія ───────────────────────────────────────────────────────────────────
const startsAt = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
const endsAt = new Date(Date.now() + 30 * 24 * 3600 * 1000 + 2 * 3600 * 1000).toISOString();

const event = await call('POST', '/events', {
  venueId,
  slug: eventSlug,
  title: 'Океан Ельзи — великий концерт',
  description: 'Тур на підтримку нового альбому',
  startsAt,
  endsAt,
});
check('створення події → 201', event.status === 201, `отримано ${event.status}`);
check('нова подія у статусі draft', event.body?.status === 'draft', `статус ${event.body?.status}`);
check('нова подія без published_at', event.body?.publishedAt === null);

const eventId = event.body?.id;

const orphan = await call('POST', '/events', {
  venueId: '999999999',
  slug: `orphan-${stamp}`,
  title: 'Подія без майданчика',
  startsAt,
});
check('подія з неіснуючим venueId → 409', orphan.status === 409, `отримано ${orphan.status}`);
check(
  'спрацював саме зовнішній ключ',
  orphan.body?.code === '23503',
  `код ${orphan.body?.code}`,
);

const badPeriod = await call('POST', '/events', {
  venueId,
  slug: `bad-period-${stamp}`,
  title: 'Кінець раніше за початок',
  startsAt: endsAt,
  endsAt: startsAt,
});
check('кінець раніше за початок → 400', badPeriod.status === 400, `отримано ${badPeriod.status}`);

// ── Життєвий цикл ───────────────────────────────────────────────────────────
const published = await call('POST', `/events/${eventId}/publish`);
check('публікація → 200', published.status === 200, `отримано ${published.status}`);
check('статус став published', published.body?.status === 'published');
check('published_at виставлено', Boolean(published.body?.publishedAt));

const republished = await call('POST', `/events/${eventId}/publish`);
check('повторна публікація ідемпотентна', republished.status === 200);
check(
  'published_at не змінився при повторі',
  republished.body?.publishedAt === published.body?.publishedAt,
  `${published.body?.publishedAt} → ${republished.body?.publishedAt}`,
);

const cancelled = await call('POST', `/events/${eventId}/cancel`);
check('скасування → 200', cancelled.status === 200);
check('статус став cancelled', cancelled.body?.status === 'cancelled');
check(
  'published_at збережений після скасування',
  cancelled.body?.publishedAt === published.body?.publishedAt,
  'імплікація в events_published_at_chk дозволяє зберегти історію',
);

// ── Цілісність звʼязків ─────────────────────────────────────────────────────
const restricted = await call('DELETE', `/venues/${venueId}`);
check(
  'видалення майданчика з подіями → 409',
  restricted.status === 409,
  `отримано ${restricted.status}`,
);
check(
  // Саме 23001 restrict_violation, а не 23503 foreign_key_violation.
  // ON DELETE RESTRICT і ON DELETE NO ACTION дають РІЗНІ коди помилок —
  // обробник, написаний лише під 23503, поверне тут 500 замість 409.
  'спрацював ON DELETE RESTRICT (код 23001)',
  restricted.body?.code === '23001',
  `код ${restricted.body?.code}`,
);

// ── Читання ─────────────────────────────────────────────────────────────────
const list = await call('GET', `/events?venueId=${venueId}&limit=10`);
check('список подій → 200', list.status === 200);
check('фільтр за майданчиком працює', list.body?.total === 1, `total ${list.body?.total}`);
check(
  'у списку є дані майданчика з JOIN',
  list.body?.items?.[0]?.venue?.name === VENUE_NAME,
  `отримано ${list.body?.items?.[0]?.venue?.name}`,
);

const missing = await call('GET', '/events/999999999');
check('неіснуюча подія → 404', missing.status === 404, `отримано ${missing.status}`);

// ── Прибирання ──────────────────────────────────────────────────────────────
await call('DELETE', `/events/${eventId}`);
const cleaned = await call('DELETE', `/venues/${venueId}`);
check('після видалення події майданчик видаляється', cleaned.status === 204);

// ── Підсумок ────────────────────────────────────────────────────────────────
console.log(`\n  Пройдено ${passed} перевірок, провалено ${failures.length}\n`);

if (failures.length > 0) {
  for (const failure of failures) {
    console.log(`  ✕ ${failure}`);
  }
  process.exit(1);
}
