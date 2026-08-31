import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import {
  createEventSchema,
  eventIdSchema,
  listEventsSchema,
  updateEventSchema,
  type CreateEventDto,
  type ListEventsQuery,
  type UpdateEventDto,
} from './events.dto';
import { EventsService } from './events.service';

@Controller('events')
export class EventsController {
  constructor(private readonly service: EventsService) {}

  @Get()
  list(@Query(new ZodValidationPipe(listEventsSchema)) query: ListEventsQuery) {
    return this.service.list(query);
  }

  @Get(':id')
  getById(@Param('id', new ZodValidationPipe(eventIdSchema)) id: string) {
    return this.service.getById(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body(new ZodValidationPipe(createEventSchema)) dto: CreateEventDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  update(
    @Param('id', new ZodValidationPipe(eventIdSchema)) id: string,
    @Body(new ZodValidationPipe(updateEventSchema)) dto: UpdateEventDto,
  ) {
    return this.service.update(id, dto);
  }

  // Перехід стану — окремий ресурс, а не поле в PATCH. Так у API видно, що
  // це дія з правилами, а не просто присвоєння значення колонці.
  // 200, а не дефолтний для POST 201: нічого не створюється, змінюється стан
  // наявного ресурсу. Разом з ідемпотентністю запиту це дає передбачувану
  // семантику при повторі — важливо для будь-якого клієнта з ретраями.
  @Post(':id/publish')
  @HttpCode(HttpStatus.OK)
  publish(@Param('id', new ZodValidationPipe(eventIdSchema)) id: string) {
    return this.service.publish(id);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  cancel(@Param('id', new ZodValidationPipe(eventIdSchema)) id: string) {
    return this.service.cancel(id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', new ZodValidationPipe(eventIdSchema)) id: string) {
    return this.service.remove(id);
  }
}
