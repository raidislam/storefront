import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import type { Env } from '../config/env.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

// CSRF defence on top of SameSite=Lax. Browsers always send Origin on cross-origin
// writes; server-to-server callers (webhooks) send none.
@Injectable()
export class OriginGuard implements CanActivate {
  private readonly allowed: string;

  constructor(config: ConfigService<Env, true>) {
    this.allowed = config.get('WEB_ORIGIN', { infer: true });
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const origin = request.headers.origin;
    if (SAFE_METHODS.has(request.method) || !origin || origin === this.allowed) {
      return true;
    }
    throw new ForbiddenException('Origin is not allowed');
  }
}
