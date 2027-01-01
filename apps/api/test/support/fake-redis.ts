// In-memory stand-in for the few ioredis calls RedisService makes.
export class FakeRedis {
  private readonly data = new Map<string, { value: string; expiresAt: number }>();

  on() {}
  disconnect() {}

  async get(key: string) {
    const entry = this.data.get(key);
    if (!entry || entry.expiresAt <= Date.now()) return null;
    return entry.value;
  }

  async set(key: string, value: string, _ex: 'EX', ttlSeconds: number, nx?: 'NX') {
    if (nx && (await this.get(key)) !== null) return null;
    this.data.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
    return 'OK';
  }

  async del(key: string) {
    return this.data.delete(key) ? 1 : 0;
  }

  // Mirrors the compare-and-delete release script.
  async eval(_script: string, _keys: number, key: string, owner: string) {
    return (await this.get(key)) === owner ? this.del(key) : 0;
  }

  keys() {
    return [...this.data.keys()];
  }
}
