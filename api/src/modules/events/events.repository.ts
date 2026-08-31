import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import {
  cancelEvent,
  countEvents,
  deleteEvent,
  findEventById,
  findEvents,
  insertEvent,
  publishEvent,
  updateEvent,
  type ICountEventsParams,
  type IFindEventsParams,
  type IFindEventsResult,
  type IInsertEventParams,
  type IUpdateEventParams,
} from './events.queries';
import type { EventRow } from './events.dto';

@Injectable()
export class EventsRepository {
  constructor(private readonly db: DatabaseService) {}

  findMany(params: IFindEventsParams): Promise<IFindEventsResult[]> {
    return findEvents.run(params, this.db.pool);
  }

  async count(params: ICountEventsParams): Promise<number> {
    const [row] = await countEvents.run(params, this.db.pool);
    return Number(row?.total ?? 0);
  }

  async findById(id: string): Promise<IFindEventsResult | null> {
    const [row] = await findEventById.run({ id }, this.db.pool);
    return row ?? null;
  }

  async insert(params: IInsertEventParams): Promise<EventRow> {
    const [row] = await insertEvent.run(params, this.db.pool);
    return row!;
  }

  async update(params: IUpdateEventParams): Promise<EventRow | null> {
    const [row] = await updateEvent.run(params, this.db.pool);
    return row ?? null;
  }

  /** Повертає null, якщо подія вже опублікована — запит ідемпотентний. */
  async publish(id: string): Promise<EventRow | null> {
    const [row] = await publishEvent.run({ id }, this.db.pool);
    return row ?? null;
  }

  /** Повертає null, якщо подія вже скасована. */
  async cancel(id: string): Promise<EventRow | null> {
    const [row] = await cancelEvent.run({ id }, this.db.pool);
    return row ?? null;
  }

  async delete(id: string): Promise<boolean> {
    const rows = await deleteEvent.run({ id }, this.db.pool);
    return rows.length > 0;
  }
}
