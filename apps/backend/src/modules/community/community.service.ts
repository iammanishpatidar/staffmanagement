import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import {
  CommunityGroup,
  GroupType,
  GroupStatus,
  CommunityGroupMember,
  GroupRole,
  GroupMemberStatus,
  Auth,
  Organization,
  UsersProfile,
} from '@acme/database';
import { CacheService } from '../../common/cache/cache.service.js';

export interface CreateGroupDto {
  name: string;
  description?: string;
  type: GroupType;
  maxMembers?: number;
  settings?: Record<string, any>;
  metadata?: Record<string, any>;
}

export interface UpdateGroupDto {
  name?: string;
  description?: string;
  type?: GroupType;
  maxMembers?: number;
  settings?: Record<string, any>;
  metadata?: Record<string, any>;
  isFeatured?: boolean;
}

export interface InviteMemberDto {
  email: string;
  role?: GroupRole;
  message?: string;
  expiresInHours?: number;
}

@Injectable()
export class CommunityService {
  constructor(
    @InjectRepository(CommunityGroup)
    private readonly groupRepo: Repository<CommunityGroup>,
    @InjectRepository(CommunityGroupMember)
    private readonly memberRepo: Repository<CommunityGroupMember>,
    @InjectRepository(Auth)
    private readonly authRepo: Repository<Auth>,
    @InjectRepository(Organization)
    private readonly orgRepo: Repository<Organization>,
    @InjectRepository(UsersProfile)
    private readonly userProfileRepo: Repository<UsersProfile>,
    private readonly dataSource: DataSource,
    private readonly cacheService: CacheService,
  ) {}

  // Group Management
  async createGroup(
    organizationId: string,
    userId: string,
    createGroupDto: CreateGroupDto,
  ): Promise<CommunityGroup> {
    // Verify user exists
    const user = await this.authRepo.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Verify organization exists and user has access
    const organization = await this.orgRepo.findOne({
      where: { id: organizationId },
    });

    if (!organization) {
      throw new NotFoundException('Organization not found');
    }

    // Check if user is the organization owner or has a profile linked to this organization
    const userProfile = await this.getUserProfile(userId);
    const isOwner = organization.authId === userId;
    const belongsToOrg = userProfile?.organizationId === organizationId;

    if (!isOwner && !belongsToOrg) {
      throw new ForbiddenException('User does not belong to this organization');
    }

    // Generate unique slug
    const baseSlug = this.generateSlug(createGroupDto.name);
    const slug = await this.generateUniqueSlug(organizationId, baseSlug);

    const result = await this.dataSource.transaction(async (manager) => {
      // Create group
      const group = manager.create(CommunityGroup, {
        organizationId,
        createdBy: userId,
        name: createGroupDto.name,
        slug,
        description: createGroupDto.description,
        type: createGroupDto.type,
        maxMembers: createGroupDto.maxMembers,
        settings: createGroupDto.settings || {},
        metadata: createGroupDto.metadata || {},
        memberCount: 0,
      });

      const savedGroup = await manager.save(group);

      // Add creator as admin
      const member = manager.create(CommunityGroupMember, {
        groupId: savedGroup.id,
        userId,
        role: GroupRole.ADMIN,
        status: GroupMemberStatus.ACTIVE,
        joinedAt: new Date(),
        lastActiveAt: new Date(),
      });

      await manager.save(member);

      // Update member count
      await manager.update(CommunityGroup, savedGroup.id, {
        memberCount: 1,
      });

      return savedGroup;
    });

    // Invalidate community groups cache for this organization
    await this.cacheService.delPattern(`community:${organizationId}:groups:*`);

    return result;
  }

  async updateGroup(
    groupId: string,
    userId: string,
    updateGroupDto: UpdateGroupDto,
  ): Promise<CommunityGroup> {
    const group = await this.getGroupWithMember(groupId, userId);

    if (!group.member || !group.member.canManageGroup) {
      throw new ForbiddenException('Only group admins can update group');
    }

    const updateData: Partial<CommunityGroup> = {};

    if (updateGroupDto.name !== undefined) {
      updateData.name = updateGroupDto.name;
      // Update slug if name changed
      const newSlug = this.generateSlug(updateGroupDto.name);
      updateData.slug = await this.generateUniqueSlug(
        group.group.organizationId,
        newSlug,
        groupId,
      );
    }

    if (updateGroupDto.description !== undefined) {
      updateData.description = updateGroupDto.description;
    }

    if (updateGroupDto.type !== undefined) {
      updateData.type = updateGroupDto.type;
    }

    if (updateGroupDto.maxMembers !== undefined) {
      updateData.maxMembers = updateGroupDto.maxMembers;
    }

    if (updateGroupDto.settings !== undefined) {
      updateData.settings = updateGroupDto.settings;
    }

    if (updateGroupDto.metadata !== undefined) {
      updateData.metadata = updateGroupDto.metadata;
    }

    if (updateGroupDto.isFeatured !== undefined) {
      updateData.isFeatured = updateGroupDto.isFeatured;
    }

    await this.groupRepo.update(groupId, updateData);
    return this.getGroupById(groupId);
  }

  async deleteGroup(groupId: string, userId: string): Promise<void> {
    const group = await this.getGroupWithMember(groupId, userId);

    if (!group.member || !group.member.canManageGroup) {
      throw new ForbiddenException('Only group admins can delete group');
    }

    await this.groupRepo.softDelete(groupId);
  }

  async getGroupById(groupId: string): Promise<CommunityGroup> {
    const group = await this.groupRepo.findOne({
      where: { id: groupId },
    });

    if (!group) {
      throw new NotFoundException('Group not found');
    }

    return group;
  }

  async getGroupsByOrganization(
    organizationId: string,
    userId: string,
    options: {
      type?: GroupType;
      status?: GroupStatus;
      search?: string;
      page?: number;
      limit?: number;
    } = {},
  ): Promise<{ groups: CommunityGroup[]; total: number }> {
    const {
      type,
      status = GroupStatus.ACTIVE,
      search,
      page = 1,
      limit = 20,
    } = options;

    // Create cache key based on parameters
    const cacheKey = `community:${organizationId}:groups:${JSON.stringify({
      type: type || 'all',
      status,
      search: search || 'none',
      page,
      limit,
    })}`;

    // Try to get from cache first
    const cachedResult = await this.cacheService.get<{
      groups: CommunityGroup[];
      total: number;
    }>(cacheKey);

    if (cachedResult) {
      return cachedResult;
    }

    // Cache miss - fetch from database
    const queryBuilder = this.groupRepo
      .createQueryBuilder('group')
      .where('group.organization_id = :organizationId', { organizationId })
      .andWhere('group.status = :status', { status })
      .andWhere('group.deleted_at IS NULL');

    if (type) {
      queryBuilder.andWhere('group.type = :type', { type });
    }

    if (search) {
      queryBuilder.andWhere(
        '(LOWER(group.name) LIKE LOWER(:search) OR LOWER(group.description) LIKE LOWER(:search))',
        { search: `%${search}%` },
      );
    }

    const [groups, total] = await queryBuilder
      .orderBy('group.is_featured', 'DESC')
      .addOrderBy('group.created_at', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    const result = { groups, total };

    // Cache for 10 minutes
    await this.cacheService.set(cacheKey, result, 600);

    return result;
  }

  // Member Management
  async joinGroup(
    groupId: string,
    userId: string,
  ): Promise<CommunityGroupMember> {
    const group = await this.getGroupById(groupId);

    if (!group.canJoin()) {
      throw new BadRequestException('Cannot join this group');
    }

    // Check if user is already a member
    const existingMember = await this.memberRepo.findOne({
      where: { groupId, userId },
    });

    if (existingMember) {
      if (existingMember.isActive) {
        throw new ConflictException('User is already a member of this group');
      }
      if (existingMember.hasLeft) {
        throw new BadRequestException(
          'User has left this group and cannot rejoin',
        );
      }
    }

    const result = await this.dataSource.transaction(async (manager) => {
      let member: CommunityGroupMember;

      if (existingMember) {
        // Reactivate existing member
        member = await manager.save(CommunityGroupMember, {
          ...existingMember,
          status: GroupMemberStatus.ACTIVE,
          role: GroupRole.MEMBER,
          joinedAt: new Date(),
          lastActiveAt: new Date(),
          leftAt: null,
        });
      } else {
        // Create new member
        member = manager.create(CommunityGroupMember, {
          groupId,
          userId,
          role: GroupRole.MEMBER,
          status: GroupMemberStatus.ACTIVE,
          joinedAt: new Date(),
          lastActiveAt: new Date(),
        });

        await manager.save(member);
      }

      return member;
    });

    return result;
  }

  async leaveGroup(groupId: string, userId: string): Promise<void> {
    const member = await this.memberRepo.findOne({
      where: { groupId, userId },
    });

    if (!member) {
      throw new NotFoundException('User is not a member of this group');
    }

    if (member.isAdmin) {
      // Check if there are other admins
      const adminCount = await this.memberRepo.count({
        where: {
          groupId,
          role: GroupRole.ADMIN,
          status: GroupMemberStatus.ACTIVE,
        },
      });

      if (adminCount <= 1) {
        throw new BadRequestException('Cannot leave group as the only admin');
      }
    }

    member.leave();
    await this.memberRepo.save(member);
  }

  async getGroupMembers(
    groupId: string,
    userId: string,
    options: {
      role?: GroupRole;
      status?: GroupMemberStatus;
      search?: string;
      page?: number;
      limit?: number;
    } = {},
  ): Promise<{ members: CommunityGroupMember[]; total: number }> {
    // Verify user is a member
    await this.getGroupWithMember(groupId, userId);

    const {
      role,
      status = GroupMemberStatus.ACTIVE,
      page = 1,
      limit = 20,
    } = options;

    const queryBuilder = this.memberRepo
      .createQueryBuilder('member')
      .where('member.group_id = :groupId', { groupId })
      .andWhere('member.status = :status', { status });

    if (role) {
      queryBuilder.andWhere('member.role = :role', { role });
    }

    // Note: Search functionality temporarily disabled due to relation issues
    // if (search) {
    //   queryBuilder.andWhere(
    //     '(LOWER(user.email) LIKE LOWER(:search) OR LOWER(profile.first_name) LIKE LOWER(:search) OR LOWER(profile.last_name) LIKE LOWER(:search))',
    //     { search: `%${search}%` },
    //   );
    // }

    const [members, total] = await queryBuilder
      .orderBy('member.role', 'ASC')
      .addOrderBy('member.joined_at', 'ASC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return { members, total };
  }

  async updateMemberRole(
    groupId: string,
    targetUserId: string,
    newRole: GroupRole,
    adminUserId: string,
  ): Promise<CommunityGroupMember> {
    const adminMember = await this.getGroupWithMember(groupId, adminUserId);

    if (!adminMember.member || !adminMember.member.canManageMembers) {
      throw new ForbiddenException(
        'Only admins and moderators can manage members',
      );
    }

    const targetMember = await this.memberRepo.findOne({
      where: { groupId, userId: targetUserId },
    });

    if (!targetMember) {
      throw new NotFoundException('Member not found');
    }

    if (targetMember.role === newRole) {
      throw new BadRequestException('Member already has this role');
    }

    // Prevent demoting the last admin
    if (targetMember.isAdmin && newRole !== GroupRole.ADMIN) {
      const adminCount = await this.memberRepo.count({
        where: {
          groupId,
          role: GroupRole.ADMIN,
          status: GroupMemberStatus.ACTIVE,
        },
      });

      if (adminCount <= 1) {
        throw new BadRequestException('Cannot demote the only admin');
      }
    }

    targetMember.role = newRole;
    await this.memberRepo.save(targetMember);

    return targetMember;
  }

  // Member Management - Direct Add
  async addMember(
    groupId: string,
    adderUserId: string,
    targetUserId: string,
    role: GroupRole = GroupRole.MEMBER,
  ): Promise<CommunityGroupMember> {
    const group = await this.getGroupWithMember(groupId, adderUserId);

    if (!group.member || !group.member.canInviteMembers) {
      throw new ForbiddenException(
        'Only admins and moderators can add members',
      );
    }

    // Verify target user exists and belongs to same organization
    const targetUser = await this.authRepo.findOne({
      where: { id: targetUserId },
    });

    if (!targetUser) {
      throw new NotFoundException('User not found');
    }

    // Get target user profile to verify organization
    const targetUserProfile = await this.getUserProfile(targetUserId);

    if (
      !targetUserProfile ||
      targetUserProfile.organizationId !== group.group.organizationId
    ) {
      throw new ForbiddenException(
        'Can only add users from the same organization',
      );
    }

    // Check if user is already a member
    const existingMember = await this.memberRepo.findOne({
      where: { groupId, userId: targetUserId },
    });

    if (existingMember) {
      if (existingMember.isActive) {
        throw new ConflictException('User is already a member of this group');
      }
      if (existingMember.hasLeft) {
        throw new BadRequestException(
          'User has left this group and cannot be re-added',
        );
      }
    }

    // Check if group has reached max members
    if (group.group.hasReachedMaxMembers) {
      throw new BadRequestException('Group has reached maximum member limit');
    }

    const result = await this.dataSource.transaction(async (manager) => {
      let member: CommunityGroupMember;

      if (existingMember) {
        // Reactivate existing member
        member = await manager.save(CommunityGroupMember, {
          ...existingMember,
          status: GroupMemberStatus.ACTIVE,
          role: role,
          joinedAt: new Date(),
          lastActiveAt: new Date(),
          leftAt: null,
          invitedBy: adderUserId,
        });
      } else {
        // Create new member
        member = manager.create(CommunityGroupMember, {
          groupId,
          userId: targetUserId,
          role: role,
          status: GroupMemberStatus.ACTIVE,
          joinedAt: new Date(),
          lastActiveAt: new Date(),
          invitedBy: adderUserId,
        });

        await manager.save(member);
      }

      return member;
    });

    return result;
  }

  // Helper Methods
  async getUserProfile(userId: string): Promise<UsersProfile | null> {
    return this.userProfileRepo.findOne({
      where: { authId: userId },
    });
  }

  private async getGroupWithMember(
    groupId: string,
    userId: string,
  ): Promise<{ group: CommunityGroup; member: CommunityGroupMember | null }> {
    const group = await this.getGroupById(groupId);

    const member = await this.memberRepo.findOne({
      where: { groupId, userId, status: GroupMemberStatus.ACTIVE },
    });

    return { group, member };
  }

  private generateSlug(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .trim();
  }

  private async generateUniqueSlug(
    organizationId: string,
    baseSlug: string,
    excludeGroupId?: string,
  ): Promise<string> {
    let slug = baseSlug;
    let counter = 1;

    while (true) {
      const queryBuilder = this.groupRepo
        .createQueryBuilder('group')
        .where('group.organization_id = :organizationId', { organizationId })
        .andWhere('group.slug = :slug', { slug })
        .andWhere('group.deleted_at IS NULL');

      if (excludeGroupId) {
        queryBuilder.andWhere('group.id != :excludeGroupId', {
          excludeGroupId,
        });
      }

      const existing = await queryBuilder.getOne();

      if (!existing) {
        return slug;
      }

      slug = `${baseSlug}-${counter}`;
      counter++;
    }
  }
}
