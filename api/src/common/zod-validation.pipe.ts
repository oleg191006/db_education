import { BadRequestException, PipeTransform } from '@nestjs/common';
import { ZodError, ZodSchema } from 'zod';

/**
 * Валідація вхідних даних через zod.
 *
 * Замість class-validator узятий zod: схема — це звичайне значення, з неї
 * виводиться тип, і вона не залежить від метаданих декораторів.
 *
 * Важливо: валідація тут НЕ дублює обмеження бази, а доповнює їх. База
 * лишається останнім рубежем — саме вона гарантує, що некоректний стан
 * неможливо записати навіть в обхід API.
 */
export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodSchema<T>) {}

  transform(value: unknown): T {
    try {
      return this.schema.parse(value);
    } catch (error) {
      if (error instanceof ZodError) {
        throw new BadRequestException({
          statusCode: 400,
          error: 'Некоректні дані запиту',
          issues: error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        });
      }
      throw error;
    }
  }
}
