/**
 * Unit tests for the ZenCache class
 */

import { ZenCache } from "../cache";

describe("ZenCache", () => {
  let cache: ZenCache;

  beforeEach(() => {
    cache = new ZenCache({ maxSize: 3, cleanupInterval: 100 });
  });

  afterEach(() => {
    cache.shutdown();
  });

  describe("Basic Operations", () => {
    test("should set and get a value", () => {
      cache.set("key1", "value1");
      const result = cache.get("key1");

      expect(result).toBeTruthy();
      expect(result?.value).toBe("value1");
      expect(result?.hit).toBe(true);
    });

    test("should return null for non-existent key", () => {
      const result = cache.get("nonexistent");
      expect(result).toBeNull();
    });

    test("should delete a key", () => {
      cache.set("key1", "value1");
      expect(cache.has("key1")).toBe(true);

      const deleted = cache.delete("key1");
      expect(deleted).toBe(true);
      expect(cache.has("key1")).toBe(false);
    });

    test("should return false when deleting non-existent key", () => {
      const deleted = cache.delete("nonexistent");
      expect(deleted).toBe(false);
    });

    test("should check if key exists", () => {
      cache.set("key1", "value1");
      expect(cache.has("key1")).toBe(true);
      expect(cache.has("nonexistent")).toBe(false);
    });
  });

  describe("LRU Eviction", () => {
    test("should evict least recently used item when at capacity", () => {
      // Fill cache to capacity
      cache.set("key1", "value1");
      cache.set("key2", "value2");
      cache.set("key3", "value3");

      // Add one more item (should evict key1)
      cache.set("key4", "value4");

      expect(cache.has("key1")).toBe(false);
      expect(cache.has("key2")).toBe(true);
      expect(cache.has("key3")).toBe(true);
      expect(cache.has("key4")).toBe(true);
    });

    test("should update LRU order on access", () => {
      cache.set("key1", "value1");
      cache.set("key2", "value2");
      cache.set("key3", "value3");

      // Access key1 to make it most recently used
      cache.get("key1");

      // Add key4 (should evict key2, not key1)
      cache.set("key4", "value4");

      expect(cache.has("key1")).toBe(true);
      expect(cache.has("key2")).toBe(false);
      expect(cache.has("key3")).toBe(true);
      expect(cache.has("key4")).toBe(true);
    });
  });

  describe("TTL Support", () => {
    test("should expire items after TTL", async () => {
      cache.set("key1", "value1", { ttl: 50 });

      expect(cache.has("key1")).toBe(true);

      // Wait for expiration
      await new Promise((resolve) => setTimeout(resolve, 60));

      expect(cache.has("key1")).toBe(false);
      expect(cache.get("key1")).toBeNull();
    });

    test("should return remaining TTL", () => {
      cache.set("key1", "value1", { ttl: 1000 });

      const result = cache.get("key1");
      expect(result?.remainingTtl).toBeLessThanOrEqual(1000);
      expect(result?.remainingTtl).toBeGreaterThan(900);
    });

    test("should not expire items without TTL", async () => {
      cache.set("key1", "value1");

      await new Promise((resolve) => setTimeout(resolve, 100));

      expect(cache.has("key1")).toBe(true);
    });
  });

  describe("Conditional Sets", () => {
    test("should set only if not exists", () => {
      cache.set("key1", "value1");

      const result1 = cache.set("key1", "value2", { onlyIfNotExists: true });
      expect(result1).toBe(false);
      expect(cache.get("key1")?.value).toBe("value1");

      const result2 = cache.set("key2", "value2", { onlyIfNotExists: true });
      expect(result2).toBe(true);
      expect(cache.get("key2")?.value).toBe("value2");
    });

    test("should set only if exists", () => {
      const result1 = cache.set("key1", "value1", { onlyIfExists: true });
      expect(result1).toBe(false);
      expect(cache.has("key1")).toBe(false);

      cache.set("key1", "value1");
      const result2 = cache.set("key1", "value2", { onlyIfExists: true });
      expect(result2).toBe(true);
      expect(cache.get("key1")?.value).toBe("value2");
    });
  });

  describe("Batch Operations", () => {
    test("should get multiple keys", () => {
      cache.set("key1", "value1");
      cache.set("key2", "value2");

      const results = cache.mget(["key1", "key2", "key3"]);

      expect(results.key1?.value).toBe("value1");
      expect(results.key2?.value).toBe("value2");
      expect(results.key3).toBeNull();
    });

    test("should set multiple keys", () => {
      const items = [
        { key: "key1", value: "value1" },
        { key: "key2", value: "value2", ttl: 1000 },
      ];

      const successCount = cache.mset(items);
      expect(successCount).toBe(2);

      expect(cache.get("key1")?.value).toBe("value1");
      expect(cache.get("key2")?.value).toBe("value2");
    });
  });

  describe("Statistics", () => {
    test("should track hit/miss statistics", () => {
      cache.set("key1", "value1");

      cache.get("key1"); // hit
      cache.get("key2"); // miss
      cache.get("key1"); // hit

      const stats = cache.getStats();
      expect(stats.hits).toBe(2);
      expect(stats.misses).toBe(1);
      expect(stats.sets).toBe(1);
      expect(stats.hitRate).toBe(66.67);
    });

    test("should reset statistics", () => {
      cache.set("key1", "value1");
      cache.get("key1");

      cache.resetStats();
      const stats = cache.getStats();

      expect(stats.hits).toBe(0);
      expect(stats.misses).toBe(0);
      expect(stats.sets).toBe(0);
    });
  });

  describe("Utility Methods", () => {
    test("should return all keys", () => {
      cache.set("key1", "value1");
      cache.set("key2", "value2");

      const keys = cache.keys();
      expect(keys).toContain("key1");
      expect(keys).toContain("key2");
      expect(keys).toHaveLength(2);
    });

    test("should clear all items", () => {
      cache.set("key1", "value1");
      cache.set("key2", "value2");

      cache.clear();

      expect(cache.keys()).toHaveLength(0);
      expect(cache.has("key1")).toBe(false);
      expect(cache.has("key2")).toBe(false);
    });

    test("should manually cleanup expired items", async () => {
      cache.set("key1", "value1", { ttl: 50 });
      cache.set("key2", "value2");

      await new Promise((resolve) => setTimeout(resolve, 60));

      const cleaned = cache.cleanup();
      expect(cleaned).toBe(1);
      expect(cache.has("key1")).toBe(false);
      expect(cache.has("key2")).toBe(true);
    });
  });

  describe("Complex Data Types", () => {
    test("should handle objects", () => {
      const obj = { name: "test", value: 42, nested: { data: true } };
      cache.set("obj", obj);

      const result = cache.get("obj");
      expect(result?.value).toEqual(obj);
    });

    test("should handle arrays", () => {
      const arr = [1, 2, 3, { test: true }];
      cache.set("arr", arr);

      const result = cache.get("arr");
      expect(result?.value).toEqual(arr);
    });
  });
});
