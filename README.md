# Zencastr Cache Service

A high-performance, production-ready in-memory caching service similar to Redis or Memcached, built with TypeScript and Node.js.

## 🚀 Features

- **High Performance**: Hash map-based storage with O(1) average case operations
- **LRU Eviction**: Automatic eviction of least recently used items when cache reaches capacity
- **TTL Support**: Time-to-live functionality for automatic expiration
- **REST API**: Simple HTTP interface for all operations
- **Batch Operations**: Efficient multi-key get/set operations
- **Statistics**: Real-time cache performance metrics
- **Memory Management**: Configurable size limits and memory monitoring
- **Type Safety**: Full TypeScript support with comprehensive type definitions
- **Production Ready**: Graceful shutdown, error handling, and extensive testing

## 📋 Quick Start

### Installation

```bash
git clone <your-repo-url>
cd zencastr-cache-service
npm install
```

### Development

```bash
# Start in development mode with hot reload
npm run dev

# Build the project
npm run build

# Start production server
npm start

# Run tests
npm test

# Run tests in watch mode
npm run test:watch
```

### Configuration

Configure the cache service using environment variables:

```bash
# Cache configuration
CACHE_MAX_SIZE=10000           # Maximum number of items (default: 10000)
CACHE_DEFAULT_TTL=3600000      # Default TTL in milliseconds (optional)
CACHE_CLEANUP_INTERVAL=60000   # Cleanup interval in ms (default: 60000)
CACHE_MAX_MEMORY_MB=100        # Max memory usage in MB (default: 100)

# Server configuration
PORT=3000                      # Server port (default: 3000)
```

## 🔧 API Reference

### Base URL

```
http://localhost:3000
```

### Response Format

All API responses follow a consistent format:

**Success Response:**

```json
{
  "success": true,
  "data": { ... },
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

**Error Response:**

```json
{
  "success": false,
  "error": {
    "error": "Error message",
    "code": "ERROR_CODE",
    "timestamp": "2024-01-01T12:00:00.000Z"
  },
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

### Endpoints

#### Health Check

```http
GET /health
```

Returns server health status and basic statistics.

#### Cache Operations

##### Get a Value

```http
GET /cache/:key
```

Retrieves a value by key.

**Response:**

```json
{
  "success": true,
  "data": {
    "value": "cached_value",
    "hit": true,
    "ttl": 3600000,
    "remainingTtl": 3456789
  }
}
```

##### Set a Value

```http
PUT /cache/:key
```

**Request Body:**

```json
{
  "value": "any_value",
  "ttl": 3600000,
  "onlyIfNotExists": false,
  "onlyIfExists": false
}
```

**Response:**

```json
{
  "success": true,
  "data": {
    "key": "my_key",
    "set": true
  }
}
```

##### Delete a Value

```http
DELETE /cache/:key
```

##### Check if Key Exists

```http
HEAD /cache/:key
```

Returns 200 if key exists, 404 if not.

#### Batch Operations

##### Get Multiple Keys

```http
POST /cache/mget
```

**Request Body:**

```json
{
  "keys": ["key1", "key2", "key3"]
}
```

**Response:**

```json
{
  "success": true,
  "data": {
    "key1": { "value": "value1", "hit": true },
    "key2": { "value": "value2", "hit": true },
    "key3": null
  }
}
```

##### Set Multiple Keys

```http
POST /cache/mset
```

**Request Body:**

```json
{
  "items": [
    { "key": "key1", "value": "value1" },
    { "key": "key2", "value": "value2", "ttl": 1000 }
  ]
}
```

##### Batch Operations

```http
POST /cache/batch
```

**Request Body:**

```json
{
  "operations": [
    { "type": "set", "key": "key1", "value": "value1" },
    { "type": "get", "key": "key2" },
    { "type": "delete", "key": "key3" }
  ]
}
```

#### Utility Operations

##### Get All Keys

```http
GET /cache/keys
```

##### Clear All Cache

```http
DELETE /cache
```

##### Manual Cleanup

```http
POST /cache/cleanup
```

##### Get Statistics

```http
GET /stats
```

**Response:**

```json
{
  "success": true,
  "data": {
    "hits": 1250,
    "misses": 150,
    "sets": 800,
    "deletes": 50,
    "evictions": 25,
    "size": 750,
    "maxSize": 10000,
    "hitRate": 89.29,
    "memory": {
      "used": 2.5,
      "available": 97.5
    }
  }
}
```

##### Reset Statistics

```http
POST /stats/reset
```

## 🧪 Usage Examples

### Basic Cache Operations

```javascript
// Set a value
await fetch("http://localhost:3000/cache/user:123", {
  method: "PUT",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    value: { name: "John Doe", email: "john@example.com" },
    ttl: 3600000, // 1 hour
  }),
});

// Get a value
const response = await fetch("http://localhost:3000/cache/user:123");
const data = await response.json();
console.log(data.data.value); // { name: 'John Doe', email: 'john@example.com' }

// Delete a value
await fetch("http://localhost:3000/cache/user:123", { method: "DELETE" });
```

### Batch Operations

```javascript
// Set multiple values
await fetch("http://localhost:3000/cache/mset", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    items: [
      { key: "session:abc", value: { userId: 123 }, ttl: 1800000 },
      { key: "config:theme", value: "dark" },
      { key: "temp:data", value: [1, 2, 3], ttl: 300000 },
    ],
  }),
});

// Get multiple values
const response = await fetch("http://localhost:3000/cache/mget", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    keys: ["session:abc", "config:theme", "temp:data"],
  }),
});
```

### Using as a Client Library

```typescript
import { ZenCache } from "./src/cache";

// Create cache instance
const cache = new ZenCache({
  maxSize: 1000,
  defaultTtl: 3600000, // 1 hour
  cleanupInterval: 300000, // 5 minutes
});

// Basic operations
cache.set("key1", "value1");
const result = cache.get("key1");
console.log(result?.value); // 'value1'

// With TTL
cache.set("session", { userId: 123 }, { ttl: 1800000 });

// Conditional sets
cache.set("counter", 1, { onlyIfNotExists: true });
cache.set("config", newConfig, { onlyIfExists: true });

// Batch operations
const results = cache.mget(["key1", "key2", "key3"]);
const successCount = cache.mset([
  { key: "a", value: 1 },
  { key: "b", value: 2 },
]);

// Statistics
const stats = cache.getStats();
console.log(`Hit rate: ${stats.hitRate}%`);

// Cleanup
cache.shutdown();
```

## 🏗️ Architecture

### Core Components

1. **ZenCache Class**: The main cache engine implementing:

   - Hash map storage for O(1) operations
   - Doubly linked list for LRU tracking
   - TTL management with automatic cleanup
   - Comprehensive statistics tracking

2. **CacheApiServer Class**: HTTP API layer providing:

   - RESTful endpoints for all cache operations
   - Request/response middleware
   - Error handling and validation
   - CORS support

3. **Type System**: Complete TypeScript definitions for:
   - Cache items and nodes
   - Configuration options
   - API request/response formats
   - Statistics and metrics

### Data Structures

- **HashMap**: Primary storage using JavaScript's native Map for O(1) lookups
- **Doubly Linked List**: LRU tracking with efficient head/tail operations
- **TTL Management**: Timestamp-based expiration with periodic cleanup

### Memory Management

- **Size-based Eviction**: Automatic LRU eviction when maxSize is reached
- **TTL-based Expiration**: Automatic cleanup of expired items
- **Memory Monitoring**: Rough memory usage estimation and limits

## 🧪 Testing

The project includes comprehensive test coverage:

```bash
# Run all tests
npm test

# Run with coverage
npm test -- --coverage

# Run specific test file
npm test cache.test.ts

# Run in watch mode
npm run test:watch
```

### Test Coverage

- ✅ Core cache operations (get, set, delete)
- ✅ LRU eviction policy
- ✅ TTL functionality
- ✅ Conditional sets
- ✅ Batch operations
- ✅ Statistics tracking
- ✅ HTTP API endpoints
- ✅ Error handling
- ✅ Edge cases and complex data types

## 🚀 Performance Characteristics

### Time Complexity

- **Get**: O(1) average case
- **Set**: O(1) average case
- **Delete**: O(1) average case
- **LRU Update**: O(1)

### Space Complexity

- **Storage**: O(n) where n is the number of cached items
- **LRU Tracking**: O(n) for doubly linked list

### Benchmarks

The cache is designed for high throughput with minimal overhead:

- Hash map operations for fast key lookups
- Efficient LRU implementation with minimal pointer manipulation
- Minimal memory overhead per cached item
- Periodic cleanup to prevent memory leaks

## 🛡️ Production Considerations

### Security

- Input validation on all API endpoints
- CORS configuration for cross-origin requests
- Error handling to prevent information leakage

### Monitoring

- Comprehensive statistics for cache performance
- Health check endpoint for service monitoring
- Memory usage tracking

### Scalability

- Configurable cache size limits
- Efficient eviction policies
- Batch operations for bulk data handling

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Add tests for new functionality
4. Ensure all tests pass
5. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details.

---

Built with ❤️ for the Zencastr team
