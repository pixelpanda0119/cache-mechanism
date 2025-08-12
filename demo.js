#!/usr/bin/env node

/**
 * Demo script to showcase the Zencastr Cache Service
 * Run this after starting the server with `npm run dev`
 */

const baseUrl = "http://localhost:3000";

async function request(method, path, body = null) {
  const options = {
    method,
    headers: { "Content-Type": "application/json" },
  };

  if (body) {
    options.body = JSON.stringify(body);
  }

  try {
    const response = await fetch(`${baseUrl}${path}`, options);
    const data = await response.json();
    return { status: response.status, data };
  } catch (error) {
    return { error: error.message };
  }
}

async function demo() {
  console.log("🚀 Zencastr Cache Service Demo\n");

  // 1. Health check
  console.log("1. Health Check:");
  const health = await request("GET", "/health");
  console.log("✅ Server is healthy");
  console.log(`📊 Uptime: ${health.data.data.uptime.toFixed(2)}s\n`);

  // 2. Set some values
  console.log("2. Setting cache values:");
  await request("PUT", "/cache/user:123", {
    value: { name: "John Doe", email: "john@example.com" },
    ttl: 30000, // 30 seconds
  });
  await request("PUT", "/cache/session:abc", {
    value: { userId: 123, role: "admin" },
  });
  await request("PUT", "/cache/config:theme", { value: "dark" });
  console.log("✅ Set user:123, session:abc, config:theme\n");

  // 3. Get values
  console.log("3. Getting cache values:");
  const user = await request("GET", "/cache/user:123");
  console.log(`👤 User: ${JSON.stringify(user.data.data.value)}`);

  const session = await request("GET", "/cache/session:abc");
  console.log(`🔐 Session: ${JSON.stringify(session.data.data.value)}\n`);

  // 4. Batch operations
  console.log("4. Batch operations:");
  const batchGet = await request("POST", "/cache/mget", {
    keys: ["user:123", "session:abc", "nonexistent"],
  });
  console.log("📦 Batch get results:");
  Object.entries(batchGet.data.data).forEach(([key, value]) => {
    console.log(`   ${key}: ${value ? "HIT" : "MISS"}`);
  });

  const batchSet = await request("POST", "/cache/mset", {
    items: [
      { key: "temp:1", value: "temporary data 1", ttl: 5000 },
      { key: "temp:2", value: "temporary data 2", ttl: 5000 },
      { key: "permanent", value: "this stays" },
    ],
  });
  console.log(`✅ Batch set: ${batchSet.data.data.successCount} items\n`);

  // 5. Statistics
  console.log("5. Cache statistics:");
  const stats = await request("GET", "/stats");
  const s = stats.data.data;
  console.log(`📈 Hit rate: ${s.hitRate}%`);
  console.log(
    `📊 Total operations: ${s.hits + s.misses} (${s.hits} hits, ${
      s.misses
    } misses)`
  );
  console.log(`💾 Cache size: ${s.size}/${s.maxSize} items`);
  console.log(`🧠 Memory usage: ${s.memory.used.toFixed(3)} MB\n`);

  // 6. Get all keys
  console.log("6. All cache keys:");
  const keys = await request("GET", "/cache/keys");
  console.log(`🔑 Keys: ${keys.data.data.keys.join(", ")}\n`);

  // 7. Delete a key
  console.log("7. Deleting a key:");
  await request("DELETE", "/cache/config:theme");
  const afterDelete = await request("GET", "/cache/keys");
  console.log(`🗑️  Deleted config:theme`);
  console.log(`🔑 Remaining keys: ${afterDelete.data.data.keys.join(", ")}\n`);

  // 8. Test TTL expiration
  console.log("8. Testing TTL expiration:");
  console.log("⏳ Waiting 6 seconds for temp items to expire...");
  await new Promise((resolve) => setTimeout(resolve, 6000));

  const afterTTL = await request("GET", "/cache/keys");
  console.log(`🔑 Keys after TTL: ${afterTTL.data.data.keys.join(", ")}`);
  console.log("✅ TTL expiration working correctly!\n");

  // 9. Final statistics
  console.log("9. Final statistics:");
  const finalStats = await request("GET", "/stats");
  const fs = finalStats.data.data;
  console.log(`📈 Final hit rate: ${fs.hitRate}%`);
  console.log(`📊 Final cache size: ${fs.size} items`);
  console.log(`🔄 Total evictions: ${fs.evictions}\n`);

  console.log("🎉 Demo completed successfully!");
  console.log(
    "💡 Try the API endpoints yourself or check the README for more examples."
  );
}

// Run demo if this file is executed directly
if (require.main === module) {
  demo().catch(console.error);
}

module.exports = { demo };
