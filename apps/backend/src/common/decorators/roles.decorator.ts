import { SetMetadata } from '@nestjs/common';
import { UserRole } from '@acme/database';

/**
 * Roles Decorator
 *
 * Decorator to specify which roles are allowed to access a route.
 * Used in conjunction with RolesGuard to enforce role-based access control.
 *
 * @param roles - Array of allowed roles
 * @returns Decorator function
 *
 * @example
 * ```typescript
 * @Roles(UserRole.ADMIN, UserRole.MEMBER)
 * @Post('assessments')
 * createAssessment() {
 *   // Only admin and member can access
 * }
 * ```
 */
export const Roles = (...roles: UserRole[]) => SetMetadata('roles', roles);
