/**
 * JWT Payload Interface
 *
 * Defines the structure of the JWT token payload used throughout the application.
 * This interface ensures type safety when working with authenticated user data.
 */
export interface JwtPayload {
  /**
   * User ID (subject)
   */
  sub: string;

  /**
   * User email address
   */
  email: string;

  /**
   * User role (admin, student, teacher, etc.)
   */
  role: string;

  /**
   * Session ID associated with this token
   */
  sessionId: string;

  /**
   * Organization ID (optional, for organization-scoped users)
   */
  organizationId?: string;

  /**
   * Token issued at timestamp (seconds since epoch)
   */
  iat?: number;

  /**
   * Token expiration timestamp (seconds since epoch)
   */
  exp?: number;
}
