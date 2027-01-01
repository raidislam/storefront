import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { SessionUser } from 'contracts';
import type { Request } from 'express';

export type AuthenticatedRequest = Request & { user?: SessionUser };

export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
