import { Injectable, NotFoundException } from '@nestjs/common';
import { VenuesRepository } from './venues.repository';
import {
  toVenueResponse,
  type CreateVenueDto,
  type ListVenuesQuery,
  type UpdateVenueDto,
} from './venues.dto';

@Injectable()
export class VenuesService {
  constructor(private readonly repository: VenuesRepository) {}

  async list(query: ListVenuesQuery) {
    const filter = { city: query.city ?? null };

    // Два послідовні запити, а не Promise.all: вони йдуть у різні зʼєднання
    // пулу і можуть побачити різні знімки даних. На Stage 04 стане зрозуміло,
    // чому це має значення; поки що просто не створюємо собі проблему.
    const items = await this.repository.findMany({
      ...filter,
      limit: query.limit,
      offset: query.offset,
    });
    const total = await this.repository.count(filter);

    return {
      items: items.map(toVenueResponse),
      total,
      limit: query.limit,
      offset: query.offset,
    };
  }

  async getById(id: string) {
    const row = await this.repository.findById(id);
    if (!row) {
      throw new NotFoundException(`Майданчик ${id} не знайдено`);
    }
    return toVenueResponse(row);
  }

  async create(dto: CreateVenueDto) {
    // Порушення унікальності slug не перевіряємо заздалегідь через SELECT:
    // між перевіркою та вставкою завжди є вікно, у яке встигне інший запит.
    // Правильна відповідь — покластися на UNIQUE-індекс і обробити 23505.
    const row = await this.repository.insert({
      slug: dto.slug,
      name: dto.name,
      city: dto.city,
      address: dto.address,
      timezone: dto.timezone,
      capacity: dto.capacity ?? null,
    });
    return toVenueResponse(row);
  }

  async update(id: string, dto: UpdateVenueDto) {
    const row = await this.repository.update({
      id,
      name: dto.name ?? null,
      city: dto.city ?? null,
      address: dto.address ?? null,
      timezone: dto.timezone ?? null,
      capacity: dto.capacity ?? null,
    });
    if (!row) {
      throw new NotFoundException(`Майданчик ${id} не знайдено`);
    }
    return toVenueResponse(row);
  }

  async remove(id: string) {
    const deleted = await this.repository.delete(id);
    if (!deleted) {
      throw new NotFoundException(`Майданчик ${id} не знайдено`);
    }
  }
}
