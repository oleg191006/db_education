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
  createVenueSchema,
  listVenuesSchema,
  updateVenueSchema,
  venueIdSchema,
  type CreateVenueDto,
  type ListVenuesQuery,
  type UpdateVenueDto,
} from './venues.dto';
import { VenuesService } from './venues.service';

@Controller('venues')
export class VenuesController {
  constructor(private readonly service: VenuesService) {}

  @Get()
  list(@Query(new ZodValidationPipe(listVenuesSchema)) query: ListVenuesQuery) {
    return this.service.list(query);
  }

  @Get(':id')
  getById(@Param('id', new ZodValidationPipe(venueIdSchema)) id: string) {
    return this.service.getById(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body(new ZodValidationPipe(createVenueSchema)) dto: CreateVenueDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  update(
    @Param('id', new ZodValidationPipe(venueIdSchema)) id: string,
    @Body(new ZodValidationPipe(updateVenueSchema)) dto: UpdateVenueDto,
  ) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', new ZodValidationPipe(venueIdSchema)) id: string) {
    return this.service.remove(id);
  }
}
