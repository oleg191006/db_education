import { Module } from '@nestjs/common';
import { DatabaseModule } from './database/database.module';
import { EventsModule } from './modules/events/events.module';
import { HealthModule } from './modules/health/health.module';
import { VenuesModule } from './modules/venues/venues.module';

@Module({
  imports: [DatabaseModule, HealthModule, VenuesModule, EventsModule],
})
export class AppModule {}
