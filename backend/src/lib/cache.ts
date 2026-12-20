import { LRUCache } from 'lru-cache';

export type CacheStatus = 'HIT' | 'MISS' | 'STALE';
type CacheResult<V> = { value: V; status: CacheStatus; coalesced?: true };
type Lifetime = number | { ttlMs: number; staleTtlMs: number };
type LifetimeFor<V> = Lifetime | ((value: V) => Lifetime);
type CacheStats = {
  hits: number;
  misses: number;
  staleHits: number;
  coalesced: number;
  size: number;
};

export interface Cache<V> {
  get(key: string, options?: { allowStale?: boolean }): Promise<CacheResult<V> | undefined>;
  set(key: string, value: V, lifetime: Lifetime): Promise<void>;
  has(key: string): Promise<boolean>;
  delete(key: string): Promise<void>;
  clear(): Promise<void>;
  stats(): Promise<CacheStats>;
  getOrSet(
    key: string,
    lifetime: LifetimeFor<V>,
    loader: () => Promise<V>,
    options?: { staleIfError?: boolean; reportCoalesced?: boolean },
  ): Promise<CacheResult<V>>;
}

type Entry<V> = { value: V; freshUntil: number; expiresAt: number };

export class LruTtlCache<V> implements Cache<V> {
  private readonly entries: LRUCache<string, Entry<V>>;
  private readonly inFlight = new Map<string, Promise<CacheResult<V>>>();
  private hits = 0;
  private misses = 0;
  private staleHits = 0;
  private coalesced = 0;

  constructor(
    maxEntries: number,
    private readonly staleTtlMs = 0,
  ) {
    this.entries = new LRUCache({ max: maxEntries, ttlResolution: 0 });
  }

  private read(key: string, allowStale: boolean): CacheResult<V> | undefined {
    const entry = this.entries.peek(key);
    if (!entry) return;
    const now = Date.now();
    if (entry.expiresAt <= now) {
      this.entries.delete(key);
      return;
    }
    const stale = entry.freshUntil <= now;
    if (stale && !allowStale) return;
    this.entries.get(key);
    return { value: entry.value, status: stale ? 'STALE' : 'HIT' };
  }

  async get(key: string, { allowStale = false } = {}) {
    const match = this.read(key, allowStale);
    if (match?.status === 'HIT') this.hits++;
    else if (match?.status === 'STALE') this.staleHits++;
    else this.misses++;
    return match;
  }

  private write(key: string, value: V, lifetime: Lifetime) {
    const { ttlMs, staleTtlMs } =
      typeof lifetime === 'number' ? { ttlMs: lifetime, staleTtlMs: this.staleTtlMs } : lifetime;
    if (ttlMs <= 0) {
      this.entries.delete(key);
      return;
    }
    const now = Date.now();
    const ttl = ttlMs + staleTtlMs;
    this.entries.set(key, { value, freshUntil: now + ttlMs, expiresAt: now + ttl }, { ttl });
  }

  async set(key: string, value: V, lifetime: Lifetime) {
    this.inFlight.delete(key);
    this.write(key, value, lifetime);
  }

  async has(key: string) {
    return Boolean(this.read(key, false));
  }

  async delete(key: string) {
    this.inFlight.delete(key);
    this.entries.delete(key);
  }

  async clear() {
    this.inFlight.clear();
    this.entries.clear();
  }

  async stats(): Promise<CacheStats> {
    this.entries.purgeStale();
    return {
      hits: this.hits,
      misses: this.misses,
      staleHits: this.staleHits,
      coalesced: this.coalesced,
      size: this.entries.size,
    };
  }

  async getOrSet(
    key: string,
    lifetime: LifetimeFor<V>,
    loader: () => Promise<V>,
    { staleIfError = false, reportCoalesced = false } = {},
  ): Promise<CacheResult<V>> {
    const cached = this.read(key, false);
    if (cached) {
      this.hits++;
      return cached;
    }
    this.misses++;
    const inProgress = this.inFlight.get(key);
    if (inProgress) {
      this.coalesced++;
      return reportCoalesced
        ? inProgress.then((result) => ({ ...result, coalesced: true }))
        : inProgress;
    }

    const pending = Promise.resolve()
      .then(loader)
      .then((value): CacheResult<V> => {
        if (this.inFlight.get(key) === pending) {
          this.write(key, value, typeof lifetime === 'function' ? lifetime(value) : lifetime);
        }
        return { value, status: 'MISS' };
      })
      .catch((error: unknown) => {
        const stale = staleIfError ? this.read(key, true) : undefined;
        if (stale?.status === 'STALE') {
          this.staleHits++;
          return stale;
        }
        throw error;
      })
      .finally(() => {
        if (this.inFlight.get(key) === pending) this.inFlight.delete(key);
      });

    this.inFlight.set(key, pending);
    return pending;
  }
}
