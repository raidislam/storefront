import { validateEnv } from './env.js';

const valid = {
  DATABASE_URL: 'postgresql://localhost/db',
  REDIS_URL: 'redis://localhost:6379',
  ENCRYPTION_KEY: Buffer.alloc(32).toString('base64'),
};

describe('validateEnv', () => {
  it('normalises the web origin', () => {
    expect(validateEnv({ ...valid, WEB_ORIGIN: 'https://app.example.com/' }).WEB_ORIGIN).toBe(
      'https://app.example.com',
    );
  });

  it('refuses a weak key without printing it', () => {
    const run = () => validateEnv({ ...valid, ENCRYPTION_KEY: 'c2hvcnQta2V5' });
    expect(run).toThrow('ENCRYPTION_KEY must be 32 bytes');
    expect(run).not.toThrow(/c2hvcnQta2V5/);
  });
});
