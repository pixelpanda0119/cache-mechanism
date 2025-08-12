/**
 * Main entry point for the Zencastr Cache Service
 */

import { ZenCache } from "./cache";
import { CacheApiServer } from "./api";

// Configuration
const CACHE_CONFIG: Partial<import("./types").CacheConfig> = {
  maxSize: parseInt(process.env.CACHE_MAX_SIZE || "10000"),
  defaultTtl: process.env.CACHE_DEFAULT_TTL
    ? parseInt(process.env.CACHE_DEFAULT_TTL)
    : undefined,
  cleanupInterval: parseInt(process.env.CACHE_CLEANUP_INTERVAL || "60000"),
  maxMemoryMB: parseInt(process.env.CACHE_MAX_MEMORY_MB || "100"),
};

const PORT = parseInt(process.env.PORT || "3000");

async function main() {
  console.log("🚀 Starting Zencastr Cache Service...");
  console.log("📋 Configuration:", CACHE_CONFIG);

  // Create cache instance
  const cache = new ZenCache(CACHE_CONFIG);

  // Create API server
  const apiServer = new CacheApiServer(cache);

  // Handle graceful shutdown
  const shutdown = async () => {
    console.log("\n🛑 Shutting down gracefully...");

    try {
      await apiServer.stop();
      cache.shutdown();
      console.log("✅ Shutdown complete");
      process.exit(0);
    } catch (error) {
      console.error("❌ Error during shutdown:", error);
      process.exit(1);
    }
  };

  // Register shutdown handlers
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
  process.on("uncaughtException", (error) => {
    console.error("❌ Uncaught exception:", error);
    shutdown();
  });

  // Start the server
  try {
    await apiServer.start(PORT);
    console.log("✅ Cache service started successfully!");
    console.log("\n📖 API Endpoints:");
    console.log("  GET    /health              - Health check");
    console.log("  GET    /stats               - Cache statistics");
    console.log("  POST   /stats/reset         - Reset statistics");
    console.log("  GET    /cache/:key          - Get value by key");
    console.log("  PUT    /cache/:key          - Set value for key");
    console.log("  DELETE /cache/:key          - Delete key");
    console.log("  HEAD   /cache/:key          - Check if key exists");
    console.log("  POST   /cache/mget          - Get multiple keys");
    console.log("  POST   /cache/mset          - Set multiple keys");
    console.log("  GET    /cache/keys          - Get all keys");
    console.log("  DELETE /cache               - Clear all cache");
    console.log("  POST   /cache/cleanup       - Manual cleanup");
    console.log("  POST   /cache/batch         - Batch operations");
    console.log("");
  } catch (error) {
    console.error("❌ Failed to start cache service:", error);
    process.exit(1);
  }
}

// Start the application
main().catch((error) => {
  console.error("❌ Fatal error:", error);
  process.exit(1);
});
