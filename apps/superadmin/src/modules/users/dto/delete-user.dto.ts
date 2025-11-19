import { ApiProperty } from '@nestjs/swagger';

/**
 * Delete User Response DTO
 *
 * Response after successfully deactivating/deleting a user account
 */
export class DeleteUserResponseDto {
  @ApiProperty({
    description: 'ID of the deleted user',
    example: '46900fa3-59a0-4dc9-8465-0c19371e7ec9',
  })
  id!: string;

  @ApiProperty({
    description: 'Email of the deleted user',
    example: 'user@example.com',
  })
  email!: string;

  @ApiProperty({
    description: 'Timestamp when the account was deleted',
    example: '2024-01-15T10:30:00Z',
  })
  deletedAt!: Date;

  @ApiProperty({
    description: 'Success message',
    example: 'User account deactivated successfully',
  })
  message!: string;

  @ApiProperty({
    description: 'Number of active sessions that were revoked',
    example: 3,
  })
  revokedSessionsCount!: number;
}
