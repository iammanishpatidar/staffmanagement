import { SetMetadata } from '@nestjs/common';
import { UserRole } from '@acme/database';

/**
 * Roles Decorator
 *
 * Sets the required roles for accessing a route.
 * Use in combination with RolesGuard.
 *
 * @param roles - Array of roles that can access the route
 *
 * @example
 * @Roles(UserRole.ADMIN)
 * @UseGuards(JwtAuthGuard, RolesGuard)
 * async adminOnlyRoute() { }
 *
 * @example
 * @Roles(UserRole.ADMIN, UserRole.STUDENT)
 * async multiRoleRoute() { }
 */
export const Roles = (...roles: UserRole[]) => SetMetadata('roles', roles);
