/**
 * High-performance in-memory cache with LRU eviction and TTL support
 */

import {
  CacheItem,
  CacheNode,
  CacheStats,
  CacheConfig,
  SetOptions,
  GetResult,
  BatchSetItem,
  BatchGetResult,
} from "./types";

export class ZenCache<T = any> {
  private readonly store = new Map<string, CacheNode<T>>();
  private head: CacheNode<T> | null = null;
  private tail: CacheNode<T> | null = null;
  private readonly config: CacheConfig;
  private cleanupTimer: NodeJS.Timeout | null = null;

  // Statistics
  private stats = {
    hits: 0,
    misses: 0,
    sets: 0,
    deletes: 0,
    evictions: 0,
  };

  constructor(config: Partial<CacheConfig> = {}) {
    this.config = {
      maxSize: config.maxSize ?? 10000,
      defaultTtl: config.defaultTtl ?? undefined,
      cleanupInterval: config.cleanupInterval ?? 60000, // 1 minute
      maxMemoryMB: config.maxMemoryMB ?? 100,
    };

    // Start cleanup timer for expired items
    this.startCleanupTimer();
  }

  /**
   * Get a value from the cache
   */
  get(key: string): GetResult<T> | null {
    const node = this.store.get(key);

    if (!node) {
      this.stats.misses++;
      return null;
    }

    // Check if item has expired
    if (this.isExpired(node.value)) {
      this.deleteNode(node);
      this.stats.misses++;
      return null;
    }

    // Move to head (most recently used)
    this.moveToHead(node);

    // Update access time
    node.value.accessedAt = Date.now();

    this.stats.hits++;

    const remainingTtl = node.value.ttl
      ? Math.max(0, node.value.ttl - (Date.now() - node.value.createdAt))
      : undefined;

    return {
      value: node.value.value,
      hit: true,
      ttl: node.value.ttl ?? undefined,
      remainingTtl: remainingTtl ?? undefined,
    };
  }

  /**
   * Set a value in the cache
   */
  set(key: string, value: T, options: SetOptions = {}): boolean {
    const existing = this.store.get(key);

    // Handle conditional sets
    if (
      options.onlyIfNotExists &&
      existing &&
      !this.isExpired(existing.value)
    ) {
      return false;
    }

    if (options.onlyIfExists && (!existing || this.isExpired(existing.value))) {
      return false;
    }

    // Remove existing node if it exists
    if (existing) {
      this.deleteNode(existing);
    }

    // Create new cache item
    const now = Date.now();
    const cacheItem: CacheItem<T> = {
      value,
      createdAt: now,
      accessedAt: now,
      ttl: options.ttl ?? this.config.defaultTtl ?? undefined,
    };

    // Create new node
    const node: CacheNode<T> = {
      key,
      value: cacheItem,
      prev: null,
      next: null,
    };

    // Add to store and move to head
    this.store.set(key, node);
    this.addToHead(node);

    this.stats.sets++;

    // Evict if over capacity
    if (this.store.size > this.config.maxSize) {
      this.evictLeastRecentlyUsed();
    }

    return true;
  }

  /**
   * Delete a key from the cache
   */
  delete(key: string): boolean {
    const node = this.store.get(key);

    if (!node) {
      return false;
    }

    this.deleteNode(node);
    this.stats.deletes++;
    return true;
  }

  /**
   * Check if a key exists in the cache
   */
  has(key: string): boolean {
    const node = this.store.get(key);
    return node != null && !this.isExpired(node.value);
  }

  /**
   * Get multiple keys at once
   */
  mget(keys: string[]): BatchGetResult {
    const result: BatchGetResult = {};

    for (const key of keys) {
      result[key] = this.get(key);
    }

    return result;
  }

  /**
   * Set multiple key-value pairs at once
   */
  mset(items: BatchSetItem[]): number {
    let successCount = 0;

    for (const item of items) {
      if (this.set(item.key, item.value, { ttl: item.ttl ?? undefined })) {
        successCount++;
      }
    }

    return successCount;
  }

  /**
   * Get all keys in the cache
   */
  keys(): string[] {
    const validKeys: string[] = [];

    for (const [key, node] of this.store) {
      if (!this.isExpired(node.value)) {
        validKeys.push(key);
      }
    }

    return validKeys;
  }

  /**
   * Clear all items from the cache
   */
  clear(): void {
    this.store.clear();
    this.head = null;
    this.tail = null;
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    const totalRequests = this.stats.hits + this.stats.misses;
    const hitRate = totalRequests > 0 ? this.stats.hits / totalRequests : 0;

    // Rough memory estimation (in MB)
    const estimatedMemory = this.store.size * 0.001; // Very rough estimate

    return {
      ...this.stats,
      size: this.store.size,
      maxSize: this.config.maxSize,
      hitRate: Math.round(hitRate * 10000) / 100, // Percentage with 2 decimal places
      memory: {
        used: estimatedMemory,
        available: this.config.maxMemoryMB - estimatedMemory,
      },
    };
  }

  /**
   * Reset statistics
   */
  resetStats(): void {
    this.stats = {
      hits: 0,
      misses: 0,
      sets: 0,
      deletes: 0,
      evictions: 0,
    };
  }

  /**
   * Cleanup expired items
   */
  cleanup(): number {
    let cleaned = 0;
    const now = Date.now();

    for (const [key, node] of this.store) {
      if (this.isExpired(node.value)) {
        this.deleteNode(node);
        cleaned++;
      }
    }

    return cleaned;
  }

  /**
   * Shutdown the cache and cleanup resources
   */
  shutdown(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    this.clear();
  }

  // Private methods

  private isExpired(item: CacheItem<T>): boolean {
    if (!item.ttl) return false;
    return Date.now() - item.createdAt > item.ttl;
  }

  private deleteNode(node: CacheNode<T>): void {
    this.store.delete(node.key);

    if (node.prev) {
      node.prev.next = node.next;
    } else {
      this.head = node.next;
    }

    if (node.next) {
      node.next.prev = node.prev;
    } else {
      this.tail = node.prev;
    }
  }

  private addToHead(node: CacheNode<T>): void {
    node.prev = null;
    node.next = this.head;

    if (this.head) {
      this.head.prev = node;
    }

    this.head = node;

    if (!this.tail) {
      this.tail = node;
    }
  }

  private moveToHead(node: CacheNode<T>): void {
    // Remove from current position
    if (node.prev) {
      node.prev.next = node.next;
    } else {
      this.head = node.next;
    }

    if (node.next) {
      node.next.prev = node.prev;
    } else {
      this.tail = node.prev;
    }

    // Add to head
    this.addToHead(node);
  }

  private evictLeastRecentlyUsed(): void {
    if (!this.tail) return;

    this.deleteNode(this.tail);
    this.stats.evictions++;
  }

  private startCleanupTimer(): void {
    this.cleanupTimer = setInterval(() => {
      this.cleanup();
    }, this.config.cleanupInterval);
  }
}
