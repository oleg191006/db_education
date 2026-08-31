import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import {
  countVenues,
  deleteVenue,
  findVenueById,
  findVenues,
  insertVenue,
  updateVenue,
  type ICountVenuesParams,
  type IFindVenuesParams,
  type IFindVenuesResult,
  type IInsertVenueParams,
  type IUpdateVenueParams,
} from './venues.queries';

/**
 * Репозиторій навмисно тонкий: параметри всередину, рядки назовні.
 *
 * Тут немає ані бізнес-логіки, ані складання SQL із шматків — саме це
 * відрізняє «сирий SQL» від «саморобного ORM». Уся логіка запиту лишається
 * у venues.sql, де її видно цілком і де її можна прогнати через EXPLAIN.
 */
@Injectable()
export class VenuesRepository {
  constructor(private readonly db: DatabaseService) {}

  findMany(params: IFindVenuesParams): Promise<IFindVenuesResult[]> {
    return findVenues.run(params, this.db.pool);
  }

  async count(params: ICountVenuesParams): Promise<number> {
    const [row] = await countVenues.run(params, this.db.pool);
    // count(*) повертає int8, а node-postgres віддає його рядком —
    // саме щоб не втратити точність. Тут число завідомо мале, тож Number
    // безпечний.
    return Number(row?.total ?? 0);
  }

  async findById(id: string): Promise<IFindVenuesResult | null> {
    const [row] = await findVenueById.run({ id }, this.db.pool);
    return row ?? null;
  }

  async insert(params: IInsertVenueParams): Promise<IFindVenuesResult> {
    const [row] = await insertVenue.run(params, this.db.pool);
    // RETURNING без рядка неможливий: INSERT або вставив, або кинув помилку.
    return row!;
  }

  async update(params: IUpdateVenueParams): Promise<IFindVenuesResult | null> {
    const [row] = await updateVenue.run(params, this.db.pool);
    return row ?? null;
  }

  async delete(id: string): Promise<boolean> {
    const rows = await deleteVenue.run({ id }, this.db.pool);
    return rows.length > 0;
  }
}
