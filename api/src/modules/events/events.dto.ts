import { z } from 'zod';

const slug = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Лише малі літери, цифри та дефіси')
  .max(160);

export const createEventSchema = z
  .object({
    venueId: z.string().regex(/^\d+$/, 'venueId має бути цілим числом'),
    slug,
    title: z.string().trim().min(1).max(300),
    description: z.string().trim().max(10_000).nullable().optional(),
    startsAt: z.coerce.date(),
    endsAt: z.coerce.date().nullable().optional(),
  })
  // Те саме правило, що й events_period_chk. Тут воно дає зрозуміле 400,
  // у базі — гарантію, що суперечливий рядок не збережеться ніколи.
  .refine((value) => !value.endsAt || value.endsAt > value.startsAt, {
    message: 'Кінець події має бути пізніше за початок',
    path: ['endsAt'],
  });

export const updateEventSchema = z
  .object({
    title: z.string().trim().min(1).max(300),
    description: z.string().trim().max(10_000).nullable(),
    startsAt: z.coerce.date(),
    endsAt: z.coerce.date().nullable(),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Порожній patch: нема чого оновлювати',
  });

export const listEventsSchema = z.object({
  venueId: z.string().regex(/^\d+$/).optional(),
  status: z.enum(['draft', 'published', 'cancelled']).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const eventIdSchema = z.string().regex(/^\d+$/, 'id має бути цілим числом');

export type CreateEventDto = z.infer<typeof createEventSchema>;
export type UpdateEventDto = z.infer<typeof updateEventSchema>;
export type ListEventsQuery = z.infer<typeof listEventsSchema>;

/**
 * Спільна форма рядка події.
 *
 * Запити каталогу приєднують майданчик, а INSERT/UPDATE — ні: тягнути JOIN
 * заради двох полів у відповіді на запис було б зайвою роботою. Тому поля
 * майданчика тут необовʼязкові, і мапер додає venue лише коли вони справді є.
 */
export interface EventRow {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  status: string;
  starts_at: Date;
  ends_at: Date | null;
  published_at: Date | null;
  created_at: Date;
  updated_at: Date;
  venue_id: string;
  venue_name?: string;
  venue_city?: string;
}

export function toEventResponse(row: EventRow) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    status: row.status,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    venue:
      row.venue_name === undefined
        ? { id: row.venue_id }
        : { id: row.venue_id, name: row.venue_name, city: row.venue_city },
  };
}
