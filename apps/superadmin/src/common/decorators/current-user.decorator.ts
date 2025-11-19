import { createParamDecorator, ExecutionContext } from '@nestjs/common';

/**
 * Current User Decorator
 *
 * Extracts the current user from the request object.
 * Use after authentication guards.
 *
 * @param data - Optional property to extract from user object
 *
 * @example
 * async getProfile(@CurrentUser() user: any) { }
 *
 * @example
 * async getUserId(@CurrentUser('id') userId: string) { }
 */
export const CurrentUser = createParamDecorator((data: string | undefined, ctx: ExecutionContext) => {
  const request = ctx.switchToHttp().getRequest();
  const user = request.user;

  return data ? user?.[data] : user;
});
