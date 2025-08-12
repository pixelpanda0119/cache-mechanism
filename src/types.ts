/**
 * Core types for the caching service
 */

export interface CacheItem<T = any> {
  value: T;
  createdAt: number;
  accessedAt: number;
  ttl?: number | undefined; // Time to live in milliseconds
}

export interface CacheNode<T = any> {
  key: string;
  value: CacheItem<T>;
  prev: CacheNode<T> | null;
  next: CacheNode<T> | null;
}

export interface CacheStats {
  hits: number;
  misses: number;
  sets: number;
  deletes: number;
  evictions: number;
  size: number;
  maxSize: number;
  hitRate: number;
  memory: {
    used: number;
    available: number;
  };
}

export interface CacheConfig {
  maxSize: number;
  defaultTtl?: number | undefined;
  cleanupInterval: number;
  maxMemoryMB: number;
}

export interface SetOptions {
  ttl?: number | undefined;
  onlyIfNotExists?: boolean;
  onlyIfExists?: boolean;
}

export interface GetResult<T = any> {
  value: T;
  hit: boolean;
  ttl?: number | undefined;
  remainingTtl?: number | undefined;
}

export interface BatchSetItem {
  key: string;
  value: any;
  ttl?: number;
}

export interface BatchGetResult {
  [key: string]: GetResult | null;
}
