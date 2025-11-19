import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersProfile } from '@acme/database';

@Module({
  imports: [TypeOrmModule.forFeature([UsersProfile])],
  exports: [TypeOrmModule],
})
export class UsersModule {}
