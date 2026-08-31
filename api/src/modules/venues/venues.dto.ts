import { z } from 'zod';
import type { IFindVenuesResult } from './venues.queries';

// Той самий формат, що й у обмеженні venues_slug_format_chk. Дублювання
// навмисне: застосунок відповідає зрозумілою помилкою 400, база лишається
// останнім рубежем і не дасть записати сміття навіть в обхід API.
const slug = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Лише малі літери, цифри та дефіси')
  .max(120);

export const createVenueSchema = z.object({
  slug,
  name: z.string().trim().min(1).max(200),
  city: z.string().trim().min(1).max(120),
  address: z.string().trim().min(1).max(400),
  timezone: z.string().trim().min(1).max(64).default('Europe/Kyiv'),
  capacity: z.number().int().positive().nullable().optional(),
});

export const updateVenueSchema = createVenueSchema
  .omit({ slug: true })
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Порожній patch: нема чого оновлювати',
  });

export const listVenuesSchema = z.object({
  city: z.string().trim().min(1).optional(),
  // Стеля на limit — не формальність: без неї один запит здатен вигребти
  // всю таблицю в память процесу.
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const venueIdSchema = z.string().regex(/^\d+$/, 'id має бути цілим числом');

export type CreateVenueDto = z.infer<typeof createVenueSchema>;
export type UpdateVenueDto = z.infer<typeof updateVenueSchema>;
export type ListVenuesQuery = z.infer<typeof listVenuesSchema>;

/**
 * Межа двох конвенцій: у базі snake_case, у HTTP-відповіді camelCase.
 * Перекладаємо тут, в одному місці, а не розмазуємо ALIAS-и по всіх запитах.
 *
 * id залишається рядком. Це не недогляд: bigint не вміщується в number без
 * втрати точності, і мовчазне округлення id — одна з найнеприємніших помилок,
 * які взагалі бувають.
 */
export function toVenueResponse(row: IFindVenuesResult) {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    city: row.city,
    address: row.address,
    timezone: row.timezone,
    capacity: row.capacity,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
