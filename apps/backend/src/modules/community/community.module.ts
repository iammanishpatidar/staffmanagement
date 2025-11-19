import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CommunityController } from './community.controller.js';
import { CommunityService } from './community.service.js';
import { AuthModule } from '../auth/auth.module.js';
import {
  CommunityGroup,
  CommunityGroupMember,
  Auth,
  Organization,
  UsersProfile,
} from '@acme/database';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CommunityGroup,
      CommunityGroupMember,
      Auth,
      Organization,
      UsersProfile,
    ]),
    AuthModule, // Import AuthModule to get JwtModule configuration
  ],
  controllers: [CommunityController],
  providers: [CommunityService],
  exports: [CommunityService],
})
export class CommunityModule {}
