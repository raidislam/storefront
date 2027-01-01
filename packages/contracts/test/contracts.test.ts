import { describe, expect, it } from 'vitest';

import {
  errorResponseSchema,
  loginRequestSchema,
  sessionUserSchema,
  storeAddonSchema,
  supportLogDetailSchema,
  supportLogListQuerySchema,
  updateKillSwitchRequestSchema,
} from '../src/index.js';

describe('auth', () => {
  const login = { email: 'owner@example.com', password: 'secret' };

  it('accepts a valid login', () => {
    expect(loginRequestSchema.parse(login)).toEqual(login);
  });

  it('rejects a bad email with an English message', () => {
    const result = loginRequestSchema.safeParse({ ...login, email: 'nope' });
    expect(result.error?.issues[0]?.message).toBe('Enter a valid email address');
  });

  it('rejects extra fields such as a self-assigned role', () => {
    const input = { ...login, role: 'SUPERADMIN' };
    expect(loginRequestSchema.safeParse(input).success).toBe(false);
  });

  it('strips a password hash from the session user', () => {
    const user = sessionUserSchema.parse({
      id: 'u1',
      email: 'owner@example.com',
      role: 'STORE_OWNER',
      passwordHash: 'x',
    });
    expect(user).not.toHaveProperty('passwordHash');
  });
});

describe('kill switch', () => {
  it('accepts a single toggle', () => {
    expect(updateKillSwitchRequestSchema.parse({ aiEnabled: false })).toEqual({
      aiEnabled: false,
    });
  });

  it('rejects an empty update and a string boolean', () => {
    expect(updateKillSwitchRequestSchema.safeParse({}).success).toBe(false);
    expect(
      updateKillSwitchRequestSchema.safeParse({ isActive: 'false' }).success,
    ).toBe(false);
  });
});

describe('support log', () => {
  it('requires storeId and applies the default limit', () => {
    expect(supportLogListQuerySchema.safeParse({}).success).toBe(false);
    expect(supportLogListQuerySchema.parse({ storeId: 's1' }).limit).toBe(20);
  });

  it('coerces a query-string limit and caps it', () => {
    const query = { storeId: 's1', limit: '50' };
    expect(supportLogListQuerySchema.parse(query).limit).toBe(50);
    expect(
      supportLogListQuerySchema.safeParse({ ...query, limit: '101' }).success,
    ).toBe(false);
  });

  it('parses a detail entry', () => {
    const detail = {
      id: 'l1',
      storeId: 's1',
      status: 'ESCALATED',
      summary: 'Refund request',
      createdAt: '2026-01-01T10:00:00Z',
      platform: 'SHOPIFY',
      customerMessage: 'I want a refund',
      aiReply: null,
      reason: 'Refunds need a person',
    };
    expect(supportLogDetailSchema.parse(detail)).toEqual(detail);
  });
});

describe('add-on and error', () => {
  it('rejects an unknown add-on', () => {
    const addon = { storeId: 's1', addon: 'OTHER', tier: 'PRO', isActive: true };
    expect(storeAddonSchema.safeParse(addon).success).toBe(false);
  });

  it('accepts the common error shape and rejects unknown codes', () => {
    const error = { code: 'NOT_FOUND', message: 'Store not found' };
    expect(errorResponseSchema.parse(error)).toEqual(error);
    expect(
      errorResponseSchema.safeParse({ ...error, code: 'OOPS' }).success,
    ).toBe(false);
  });
});
