import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, FindOptionsWhere, ILike, IsNull } from 'typeorm';
import { DeviceInfo, Session } from '@acme/database';
import {
  GetDevicesQueryDto,
  GetDevicesResponseDto,
  DeviceResponseDto,
  PaginationMetaDto,
  DeviceSortField,
  UpdateDeviceTrustDto,
} from './device.dto.js';

/**
 * DeviceService
 *
 * Handles business logic for device management including:
 * - Fetching paginated device lists
 * - Filtering by device type, OS, trust status
 * - Searching by device label
 * - Sorting by various fields
 * - Updating device trust status
 * - Deleting devices and revoking associated sessions
 */
@Injectable()
export class DeviceService {
  constructor(
    @InjectRepository(DeviceInfo)
    private readonly deviceRepo: Repository<DeviceInfo>,
    @InjectRepository(Session)
    private readonly sessionRepo: Repository<Session>,
  ) {}

  /**
   * Get all devices for a specific user with pagination, filtering, and sorting
   *
   * @param authId - The authenticated user's ID
   * @param query - Query parameters for pagination, filtering, and sorting
   * @param currentDeviceId - Optional ID of the current device to mark it in response
   * @returns Paginated list of devices with metadata
   */
  async getDevices(
    authId: string,
    query: GetDevicesQueryDto,
    currentDeviceId?: string,
  ): Promise<GetDevicesResponseDto> {
    // Extract query parameters with defaults
    const {
      page = 1,
      limit = 10,
      sortBy = DeviceSortField.LAST_ACTIVE,
      sortOrder = 'DESC',
      deviceType,
      os,
      isTrusted,
      search,
    } = query;

    // Build where clause for filtering
    const where: FindOptionsWhere<DeviceInfo> = {
      authId,
    };

    // Apply filters
    if (deviceType) {
      where.deviceType = deviceType;
    }

    if (os) {
      where.os = os;
    }

    if (typeof isTrusted === 'boolean') {
      where.isTrusted = isTrusted;
    }

    // Handle search by device label
    if (search) {
      where.deviceLabel = ILike(`%${search}%`);
    }

    // Calculate pagination
    const skip = (page - 1) * limit;

    // Execute query with pagination and sorting
    const [devices, totalItems] = await this.deviceRepo.findAndCount({
      where,
      order: {
        [sortBy]: sortOrder,
      },
      skip,
      take: limit,
    });

    // Check if no devices found
    if (totalItems === 0) {
      throw new NotFoundException('No devices found for this account');
    }

    // Transform entities to response DTOs
    const deviceDtos: DeviceResponseDto[] = devices.map((device) =>
      this.transformToDto(device, currentDeviceId),
    );

    // Calculate pagination metadata
    const totalPages = Math.ceil(totalItems / limit);
    const hasNextPage = page < totalPages;
    const hasPreviousPage = page > 1;

    const meta = new PaginationMetaDto({
      currentPage: page,
      perPage: limit,
      totalItems,
      totalPages,
      hasNextPage,
      hasPreviousPage,
    });

    return new GetDevicesResponseDto({
      data: deviceDtos,
      meta,
    });
  }

  /**
   * Get a single device by ID for a specific user
   *
   * @param authId - The authenticated user's ID
   * @param deviceId - The device ID to fetch
   * @returns Device details
   */
  async getDeviceById(
    authId: string,
    deviceId: string,
  ): Promise<DeviceResponseDto> {
    const device = await this.deviceRepo.findOne({
      where: {
        id: deviceId,
        authId,
      },
    });

    if (!device) {
      throw new NotFoundException('Device not found');
    }

    return this.transformToDto(device);
  }

  /**
   * Transform DeviceInfo entity to DeviceResponseDto
   *
   * @param device - The device entity
   * @param currentDeviceId - Optional current device ID to mark
   * @returns Device response DTO
   */
  private transformToDto(
    device: DeviceInfo,
    currentDeviceId?: string,
  ): DeviceResponseDto {
    return new DeviceResponseDto({
      id: device.id,
      userAgent: device.userAgent,
      ipAddress: device.ipAddress,
      deviceType: device.deviceType,
      os: device.os,
      appVersion: device.appVersion,
      deviceLabel: device.deviceLabel,
      isTrusted: device.isTrusted,
      registeredAt: device.registeredAt,
      lastActive: device.lastActive,
      isCurrentDevice: currentDeviceId ? device.id === currentDeviceId : false,
    });
  }

  /**
   * Update device last active timestamp
   *
   * @param deviceId - Device ID to update
   */
  async updateLastActive(deviceId: string): Promise<void> {
    await this.deviceRepo.update({ id: deviceId }, { lastActive: new Date() });
  }

  /**
   * Get total device count for a user
   *
   * @param authId - The authenticated user's ID
   * @returns Total number of devices
   */
  async getDeviceCount(authId: string): Promise<number> {
    return this.deviceRepo.count({
      where: { authId },
    });
  }

  /**
   * Update device trust status
   *
   * @param authId - The authenticated user's ID
   * @param deviceId - The device ID to update
   * @param updateDto - Trust status update DTO
   * @returns Updated device information
   */
  async updateDeviceTrust(
    authId: string,
    deviceId: string,
    updateDto: UpdateDeviceTrustDto,
  ): Promise<DeviceResponseDto> {
    // Find the device
    const device = await this.deviceRepo.findOne({
      where: {
        id: deviceId,
        authId,
      },
    });

    if (!device) {
      throw new NotFoundException('Device not found');
    }

    // Check if trust status is actually changing
    if (device.isTrusted === updateDto.isTrusted) {
      return this.transformToDto(device);
    }

    // Update trust status
    device.isTrusted = updateDto.isTrusted;
    const updatedDevice = await this.deviceRepo.save(device);

    return this.transformToDto(updatedDevice);
  }

  /**
   * Delete a device and revoke all associated sessions
   *
   * @param authId - The authenticated user's ID
   * @param deviceId - The device ID to delete
   * @param currentDeviceId - Optional ID of current device to prevent self-deletion
   * @returns Deletion result with revoked session count
   */
  async deleteDevice(
    authId: string,
    deviceId: string,
    currentDeviceId?: string,
  ): Promise<{ message: string; revokedSessions: number }> {
    // Prevent users from deleting their current device
    if (currentDeviceId && deviceId === currentDeviceId) {
      throw new BadRequestException(
        'Cannot delete the device you are currently using. Please use a different device to remove this one.',
      );
    }

    // Find the device first to ensure it exists and belongs to the user
    const device = await this.deviceRepo.findOne({
      where: {
        id: deviceId,
        authId,
      },
    });

    if (!device) {
      throw new NotFoundException('Device not found');
    }

    // Find and revoke all active sessions associated with this device
    const activeSessions = await this.sessionRepo.find({
      where: {
        deviceId,
        authId,
        revokedAt: IsNull(),
      },
    });

    // Revoke all active sessions
    const now = new Date();
    let revokedCount = 0;

    if (activeSessions.length > 0) {
      activeSessions.forEach((session) => {
        session.revoke(now);
      });
      await this.sessionRepo.save(activeSessions);
      revokedCount = activeSessions.length;
    }

    // Delete the device
    await this.deviceRepo.remove(device);

    return {
      message: `Device deleted successfully. ${revokedCount} session(s) revoked.`,
      revokedSessions: revokedCount,
    };
  }

  /**
   * Update device label
   *
   * @param authId - The authenticated user's ID
   * @param deviceId - The device ID to update
   * @param label - New device label
   * @returns Updated device information
   */
  async updateDeviceLabel(
    authId: string,
    deviceId: string,
    label: string,
  ): Promise<DeviceResponseDto> {
    const device = await this.deviceRepo.findOne({
      where: {
        id: deviceId,
        authId,
      },
    });

    if (!device) {
      throw new NotFoundException('Device not found');
    }

    device.deviceLabel = label;
    const updatedDevice = await this.deviceRepo.save(device);

    return this.transformToDto(updatedDevice);
  }
}
