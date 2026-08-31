import { Injectable, NotFoundException } from '@nestjs/common';
import { EventsRepository } from './events.repository';
import {
  toEventResponse,
  type CreateEventDto,
  type ListEventsQuery,
  type UpdateEventDto,
} from './events.dto';

@Injectable()
export class EventsService {
  constructor(private readonly repository: EventsRepository) {}

  async list(query: ListEventsQuery) {
    const filter = {
      venueId: query.venueId ?? null,
      status: query.status ?? null,
    };

    const items = await this.repository.findMany({
      ...filter,
      limit: query.limit,
      offset: query.offset,
    });
    const total = await this.repository.count(filter);

    return {
      items: items.map(toEventResponse),
      total,
      limit: query.limit,
      offset: query.offset,
    };
  }

  async getById(id: string) {
    const row = await this.repository.findById(id);
    if (!row) {
      throw new NotFoundException(`Подію ${id} не знайдено`);
    }
    return toEventResponse(row);
  }

  async create(dto: CreateEventDto) {
    // Неіснуючий venueId не перевіряємо окремим SELECT: за це відповідає
    // зовнішній ключ. Postgres поверне 23503, фільтр — 409 з іменем
    // обмеження. Один похід у базу замість двох і жодних гонок між ними.
    const row = await this.repository.insert({
      venueId: dto.venueId,
      slug: dto.slug,
      title: dto.title,
      description: dto.description ?? null,
      startsAt: dto.startsAt,
      endsAt: dto.endsAt ?? null,
    });
    return toEventResponse(row);
  }

  async update(id: string, dto: UpdateEventDto) {
    const row = await this.repository.update({
      id,
      title: dto.title ?? null,
      description: dto.description ?? null,
      startsAt: dto.startsAt ?? null,
      endsAt: dto.endsAt ?? null,
    });
    if (!row) {
      throw new NotFoundException(`Подію ${id} не знайдено`);
    }
    return toEventResponse(row);
  }

  /**
   * Публікація ідемпотентна: повторний виклик повертає 200 і поточний стан,
   * а не помилку. Запит оновлення нічого не змінив — значить подія вже
   * опублікована або її взагалі немає; розрізняємо ці випадки одним SELECT.
   */
  async publish(id: string) {
    const updated = await this.repository.publish(id);
    if (updated) {
      return toEventResponse(updated);
    }
    return this.getById(id);
  }

  async cancel(id: string) {
    const updated = await this.repository.cancel(id);
    if (updated) {
      return toEventResponse(updated);
    }
    return this.getById(id);
  }

  async remove(id: string) {
    const deleted = await this.repository.delete(id);
    if (!deleted) {
      throw new NotFoundException(`Подію ${id} не знайдено`);
    }
  }
}
