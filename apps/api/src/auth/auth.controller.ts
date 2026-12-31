import { Body, Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import { type LoginRequest, loginRequestSchema, type SessionUser } from 'contracts';
import type { Request, Response } from 'express';
import type { Env } from '../config/env.js';
import { AuthService } from './auth.service.js';
import { CurrentUser } from './current-user.decorator.js';
import { Public } from './public.decorator.js';
import {
  readSessionToken,
  sessionCookieName,
  sessionCookieOptions,
} from './session-cookie.js';
import { SessionService } from './session.service.js';

@Controller('auth')
export class AuthController {
  private readonly production: boolean;

  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    config: ConfigService<Env, true>,
  ) {
    this.production = config.get('NODE_ENV', { infer: true }) === 'production';
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('login')
  @HttpCode(200)
  async login(
    @Body({ schema: loginRequestSchema }) body: LoginRequest,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<SessionUser> {
    const user = await this.auth.verifyCredentials(body);
    // Never reuse a session that existed before sign-in.
    const previous = readSessionToken(request, this.production);
    if (previous) await this.sessions.destroy(previous);

    response.cookie(sessionCookieName(this.production), await this.sessions.create(user.id), {
      ...sessionCookieOptions(this.production),
      maxAge: this.sessions.ttlSeconds * 1000,
    });
    response.setHeader('Cache-Control', 'no-store');
    return user;
  }

  // Public so that an expired session can still clear its cookie.
  @Public()
  @Post('logout')
  @HttpCode(204)
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const token = readSessionToken(request, this.production);
    if (token) await this.sessions.destroy(token);
    response.clearCookie(sessionCookieName(this.production), sessionCookieOptions(this.production));
  }

  @Get('me')
  me(@CurrentUser() user: SessionUser, @Res({ passthrough: true }) response: Response): SessionUser {
    response.setHeader('Cache-Control', 'no-store');
    return user;
  }
}
