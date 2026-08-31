import { Global, Module } from '@nestjs/common';
import { DatabaseService } from './database.service';

// Global: пул один на застосунок, і тягати DatabaseModule у кожен модуль
// не має сенсу.
@Global()
@Module({
  providers: [DatabaseService],
  exports: [DatabaseService],
})
export class DatabaseModule {}
