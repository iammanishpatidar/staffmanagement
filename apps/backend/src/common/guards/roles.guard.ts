import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { UserRole } from '@acme/database';
import type { JwtPayload } from '../interfaces/jwt-payload.interface.js';

/**
 * Roles Guard
 *
 * Role-based authorization guard that checks if the authenticated user
 * has one of the required roles specified by the @Roles() decorator.
 *
 * This guard must be used after JwtAuthGuard to ensure the user is authenticated
 * and the JWT payload is attached to the request.
 *
 * Features:
 * - Checks user role from JWT payload
 * - Supports multiple allowed roles
 * - Provides clear error messages
 * - Logs unauthorized access attempts
 *
 * @example
 * ```typescript
 * @UseGuards(JwtAuthGuard, RolesGuard)
 * @Roles(UserRole.ADMIN, UserRole.MEMBER)
 * @Post('assessments')
 * createAssessment() {
 *   // Only admin and member can access
 * }
 * ```
 */
@Injectable()
export class RolesGuard implements CanActivate {
  private readonly logger = new Logger(RolesGuard.name);

  constructor(private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Get required roles from metadata (set by @Roles() decorator)
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(
      'roles',
      [context.getHandler(), context.getClass()],
    );

    // If no roles are specified, allow access (optional guard)
    if (!requiredRoles || requiredRoles.length === 0) {
      this.logger.debug('[canActivate] No roles specified, allowing access');
      return true;
    }

    // Get request and user from JWT payload
    const request = context.switchToHttp().getRequest<Request>();
    const user = request['user'] as JwtPayload | undefined;

    // Check if user is authenticated (should be set by JwtAuthGuard)
    if (!user) {
      this.logger.warn(
        '[canActivate] User not authenticated - JwtAuthGuard should be applied first',
      );
      throw new ForbiddenException(
        'Authentication required. Please ensure JwtAuthGuard is applied before RolesGuard.',
      );
    }

    // Check if user has required role
    const userRole = user.role as UserRole;

    if (!userRole) {
      this.logger.warn(
        `[canActivate] User ${user.sub} has no role in JWT payload`,
      );
      throw new ForbiddenException(
        'User role not found in authentication token. Please contact support.',
      );
    }

    // Check if user role is in the allowed roles list
    const hasRequiredRole = requiredRoles.includes(userRole);

    if (!hasRequiredRole) {
      this.logger.warn(
        `[canActivate] User ${user.sub} (${user.email}) with role "${userRole}" attempted to access route requiring roles: ${requiredRoles.join(', ')}`,
      );
      throw new ForbiddenException(
        `Access denied. Required roles: ${requiredRoles.join(', ')}. Your role: ${userRole}`,
      );
    }

    this.logger.debug(
      `[canActivate] User ${user.sub} (${user.email}) with role "${userRole}" authorized to access route`,
    );

    return true;
  }
}
