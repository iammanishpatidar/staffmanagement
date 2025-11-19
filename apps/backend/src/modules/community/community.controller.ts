import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  Version,
  UsePipes,
  ValidationPipe,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { ResponseHandler } from '../../common/dto/response.handler.js';
import { CommunityService } from './community.service.js';
import {
  CreateGroupDto,
  UpdateGroupDto,
  GetGroupsQueryDto,
  GetMembersQueryDto,
  UpdateMemberRoleDto,
  AddMemberDto,
  GroupResponseDto,
  MemberResponseDto,
} from './dto/community.dto.js';
import { Auth } from '@acme/database';

@Controller('community')
@ApiTags('Community Groups')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
export class CommunityController {
  constructor(private readonly communityService: CommunityService) {}

  // Group Management
  @Post('groups')
  @Version('1')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new community group' })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Group created successfully',
    type: GroupResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid group data',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'User does not belong to the organization',
  })
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async createGroup(
    @Body() createGroupDto: CreateGroupDto,
    @CurrentUser() user: any,
  ) {
    // Get organizationId from JWT token payload (which includes organizationId)
    const organizationId = user.organizationId || user.organization_id;

    if (!organizationId) {
      throw new BadRequestException(
        'User must belong to an organization to create groups',
      );
    }

    const group = await this.communityService.createGroup(
      organizationId,
      user.sub || user.id,
      createGroupDto,
    );

    return ResponseHandler.success(group, {
      message: 'Group created successfully',
    });
  }

  @Get('groups')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Get groups for the user's organization" })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Groups retrieved successfully',
    schema: {
      type: 'object',
      properties: {
        groups: {
          type: 'array',
          items: { $ref: '#/components/schemas/GroupResponseDto' },
        },
        total: { type: 'number' },
      },
    },
  })
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async getGroups(@Query() query: GetGroupsQueryDto, @CurrentUser() user: any) {
    // Get organizationId from JWT token payload
    const organizationId = user.organizationId || user.organization_id;

    if (!organizationId) {
      throw new BadRequestException(
        'User must belong to an organization to view groups',
      );
    }

    const result = await this.communityService.getGroupsByOrganization(
      organizationId,
      user.sub || user.id,
      query,
    );

    return ResponseHandler.success(result, {
      message: 'Groups retrieved successfully',
    });
  }

  @Get('groups/:groupId')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get a specific group by ID' })
  @ApiParam({ name: 'groupId', description: 'Group ID', type: 'string' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Group retrieved successfully',
    type: GroupResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Group not found',
  })
  async getGroup(@Param('groupId') groupId: string) {
    const group = await this.communityService.getGroupById(groupId);
    return ResponseHandler.success(group, {
      message: 'Group retrieved successfully',
    });
  }

  @Put('groups/:groupId')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a group' })
  @ApiParam({ name: 'groupId', description: 'Group ID', type: 'string' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Group updated successfully',
    type: GroupResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Group not found',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Only group admins can update group',
  })
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async updateGroup(
    @Param('groupId') groupId: string,
    @Body() updateGroupDto: UpdateGroupDto,
    @CurrentUser() user: Auth,
  ) {
    const group = await this.communityService.updateGroup(
      groupId,
      user.id,
      updateGroupDto,
    );

    return ResponseHandler.success(group, {
      message: 'Group updated successfully',
    });
  }

  @Delete('groups/:groupId')
  @Version('1')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a group' })
  @ApiParam({ name: 'groupId', description: 'Group ID', type: 'string' })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Group deleted successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Group not found',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Only group admins can delete group',
  })
  async deleteGroup(
    @Param('groupId') groupId: string,
    @CurrentUser() user: Auth,
  ) {
    await this.communityService.deleteGroup(groupId, user.id);
    return ResponseHandler.success(null, {
      message: 'Group deleted successfully',
    });
  }

  // Member Management
  @Post('groups/:groupId/join')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Join a group' })
  @ApiParam({ name: 'groupId', description: 'Group ID', type: 'string' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Successfully joined the group',
    type: MemberResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Cannot join this group',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'User is already a member of this group',
  })
  async joinGroup(
    @Param('groupId') groupId: string,
    @CurrentUser() user: Auth,
  ) {
    const member = await this.communityService.joinGroup(groupId, user.id);
    return ResponseHandler.success(member, {
      message: 'Successfully joined the group',
    });
  }

  @Post('groups/:groupId/leave')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Leave a group' })
  @ApiParam({ name: 'groupId', description: 'Group ID', type: 'string' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Successfully left the group',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'User is not a member of this group',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Cannot leave group as the only admin',
  })
  async leaveGroup(
    @Param('groupId') groupId: string,
    @CurrentUser() user: Auth,
  ) {
    await this.communityService.leaveGroup(groupId, user.id);
    return ResponseHandler.success(null, {
      message: 'Successfully left the group',
    });
  }

  @Get('groups/:groupId/members')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get group members' })
  @ApiParam({ name: 'groupId', description: 'Group ID', type: 'string' })
  @ApiQuery({
    name: 'role',
    required: false,
    enum: ['admin', 'moderator', 'member'],
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['active', 'pending', 'suspended', 'left'],
  })
  @ApiQuery({ name: 'search', required: false, type: 'string' })
  @ApiQuery({ name: 'page', required: false, type: 'number' })
  @ApiQuery({ name: 'limit', required: false, type: 'number' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Group members retrieved successfully',
    schema: {
      type: 'object',
      properties: {
        members: {
          type: 'array',
          items: { $ref: '#/components/schemas/MemberResponseDto' },
        },
        total: { type: 'number' },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Group not found or user is not a member',
  })
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async getGroupMembers(
    @Param('groupId') groupId: string,
    @Query() query: GetMembersQueryDto,
    @CurrentUser() user: Auth,
  ) {
    const result = await this.communityService.getGroupMembers(
      groupId,
      user.id,
      query,
    );

    return ResponseHandler.success(result, {
      message: 'Group members retrieved successfully',
    });
  }

  @Put('groups/:groupId/members/:userId/role')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update member role' })
  @ApiParam({ name: 'groupId', description: 'Group ID', type: 'string' })
  @ApiParam({ name: 'userId', description: 'User ID', type: 'string' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Member role updated successfully',
    type: MemberResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Group or member not found',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Only admins and moderators can manage members',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Cannot demote the only admin',
  })
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async updateMemberRole(
    @Param('groupId') groupId: string,
    @Param('userId') userId: string,
    @Body() updateRoleDto: UpdateMemberRoleDto,
    @CurrentUser() user: Auth,
  ) {
    const member = await this.communityService.updateMemberRole(
      groupId,
      userId,
      updateRoleDto.role,
      user.id,
    );

    return ResponseHandler.success(member, {
      message: 'Member role updated successfully',
    });
  }

  // Member Management - Direct Add
  @Post('groups/:groupId/members')
  @Version('1')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add a user to the group directly' })
  @ApiParam({ name: 'groupId', description: 'Group ID', type: 'string' })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Member added successfully',
    type: MemberResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Group or user not found',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Only admins and moderators can add members, or user not in same organization',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'User is already a member of this group',
  })
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async addMember(
    @Param('groupId') groupId: string,
    @Body() addMemberDto: AddMemberDto,
    @CurrentUser() user: any,
  ) {
    const member = await this.communityService.addMember(
      groupId,
      user.sub || user.id,
      addMemberDto.userId,
      addMemberDto.role,
    );

    return ResponseHandler.success(member, {
      message: 'Member added successfully',
    });
  }

}
