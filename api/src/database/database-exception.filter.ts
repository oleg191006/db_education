import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { DatabaseError } from 'pg';

/**
 * Перетворює помилки Postgres на осмислені HTTP-відповіді.
 *
 * Це не косметика. Обмеження в схемі — частина бізнес-логіки, і клієнт має
 * отримати не «500 Internal Server Error», а конкретику: яке саме правило
 * порушено. Імʼя обмеження ми навмисно віддаємо назовні — фронтенд за ним
 * підсвічує потрібне поле.
 *
 * Перелік кодів: https://www.postgresql.org/docs/current/errcodes-appendix.html
 */
@Catch(DatabaseError)
export class DatabaseExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(DatabaseExceptionFilter.name);

  catch(error: DatabaseError, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const { status, message } = translate(error);

    if (status >= 500) {
      this.logger.error(`[${error.code}] ${error.message}`, error.stack);
    } else {
      this.logger.warn(`[${error.code}] ${error.message}`);
    }

    response.status(status).json({
      statusCode: status,
      error: message,
      // Клієнту потрібне саме імʼя обмеження: events_published_at_chk
      // однозначно вказує, що саме перевіряти у формі.
      constraint: error.constraint ?? null,
      detail: error.detail ?? null,
      code: error.code ?? null,
    });
  }
}

function translate(error: DatabaseError): { status: number; message: string } {
  switch (error.code) {
    // Порушення унікальності: slug уже зайнятий.
    case '23505':
      return { status: HttpStatus.CONFLICT, message: 'Значення вже існує' };

    // Зовнішній ключ: посилаємось на неіснуючий рядок.
    case '23503':
      return {
        status: HttpStatus.CONFLICT,
        message: 'Порушено звʼязок з іншою сутністю',
      };

    // restrict_violation — окремий код, і це не дрібниця.
    //
    // ON DELETE RESTRICT кидає 23001, а ON DELETE NO ACTION — 23503, хоча
    // поводяться вони майже однаково (різниця в тому, що NO ACTION можна
    // відкласти до кінця транзакції через DEFERRABLE, а RESTRICT — ні).
    // Обробник, написаний лише під 23503, віддає 500 замість 409 рівно там,
    // де спрацювало найважливіше захисне обмеження схеми.
    case '23001':
      return {
        status: HttpStatus.CONFLICT,
        message: 'Не можна видалити: на цей запис посилаються інші',
      };

    // CHECK: дані не пройшли доменне правило.
    case '23514':
      return {
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        message: 'Дані порушують правило цілісності',
      };

    case '23502':
      return {
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        message: 'Обовʼязкове поле не заповнене',
      };

    // Некоректний літерал: 'abc' у місці, де очікується число.
    case '22P02':
    case '22003':
      return { status: HttpStatus.BAD_REQUEST, message: 'Некоректне значення' };

    // Конкурентність. Серйозно за них візьмемось на Stage 04, але правильний
    // код відповіді потрібен уже зараз: 409 означає «спробуй ще раз».
    case '40001':
      return {
        status: HttpStatus.CONFLICT,
        message: 'Конфлікт паралельних транзакцій, повтори запит',
      };
    case '40P01':
      return {
        status: HttpStatus.CONFLICT,
        message: 'Взаємне блокування, повтори запит',
      };
    case '55P03':
      return {
        status: HttpStatus.CONFLICT,
        message: 'Ресурс заблоковано іншою операцією',
      };

    // statement_timeout спрацював: запит їхав довше дозволеного.
    case '57014':
      return {
        status: HttpStatus.SERVICE_UNAVAILABLE,
        message: 'Запит перевищив ліміт часу',
      };

    // Немає вільних зʼєднань / база недоступна.
    case '53300':
    case '08006':
    case '08003':
      return {
        status: HttpStatus.SERVICE_UNAVAILABLE,
        message: 'База даних тимчасово недоступна',
      };

    // Права. Якщо це сталося — у схемі або в ролі щось налаштовано не так.
    case '42501':
      return {
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        message: 'Недостатньо прав у бази даних',
      };

    default:
      return {
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        message: 'Помилка бази даних',
      };
  }
}
