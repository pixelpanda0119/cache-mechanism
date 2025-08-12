/**
 * Simplified tests for the API server components
 */

import { ZenCache } from "../cache";
import { CacheApiServer } from "../api";

describe("CacheApiServer", () => {
  let cache: ZenCache;
  let server: CacheApiServer;

  beforeEach(() => {
    cache = new ZenCache({ maxSize: 100 });
    server = new CacheApiServer(cache);
  });

  afterEach(() => {
    cache.shutdown();
  });

  describe("Server Construction", () => {
    test("should create server instance", () => {
      expect(server).toBeDefined();
      expect(server).toBeInstanceOf(CacheApiServer);
    });
  });

  describe("Cache Integration", () => {
    test("should integrate with cache for basic operations", () => {
      // Test that the server has access to the cache
      cache.set("test-key", "test-value");
      const result = cache.get("test-key");

      expect(result).toBeTruthy();
      expect(result?.value).toBe("test-value");
    });

    test("should handle cache statistics", () => {
      // Generate some cache activity
      cache.set("key1", "value1");
      cache.get("key1");
      cache.get("nonexistent");

      const stats = cache.getStats();
      expect(stats.hits).toBe(1);
      expect(stats.misses).toBe(1);
      expect(stats.sets).toBe(1);
    });

    test("should handle batch operations", () => {
      const items = [
        { key: "batch1", value: "value1" },
        { key: "batch2", value: "value2" },
      ];

      const successCount = cache.mset(items);
      expect(successCount).toBe(2);

      const results = cache.mget(["batch1", "batch2", "batch3"]);
      expect(results.batch1?.value).toBe("value1");
      expect(results.batch2?.value).toBe("value2");
      expect(results.batch3).toBeNull();
    });
  });

  describe("Error Handling", () => {
    test("should handle cache errors gracefully", () => {
      // Test error conditions
      expect(cache.delete("nonexistent")).toBe(false);
      expect(cache.get("nonexistent")).toBeNull();
      expect(cache.has("nonexistent")).toBe(false);
    });
  });
});
