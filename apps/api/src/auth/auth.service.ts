import { randomBytes } from 'node:crypto';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import argon2 from 'argon2';
import type { LoginRequest, SessionUser } from 'contracts';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class AuthService {
  // Verified when the email is unknown, so both failures take the same time.
  private readonly dummyHash = argon2.hash(randomBytes(32).toString('hex'));

  constructor(private readonly prisma: PrismaService) {}

  async verifyCredentials({ email, password }: LoginRequest): Promise<SessionUser> {
    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });
    const matches = await argon2.verify(user?.passwordHash ?? (await this.dummyHash), password);
    if (!user || !matches) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return { id: user.id, email: user.email, role: user.role };
  }
}
