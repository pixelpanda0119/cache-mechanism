/**
 * HTTP API server for the cache service
 */

import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import { ZenCache } from "./cache";
import { BatchSetItem } from "./types";

export interface ApiError {
  error: string;
  code: string;
  timestamp: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: ApiError;
  timestamp: string;
}

export class CacheApiServer {
  private app: express.Application;
  private cache: ZenCache;
  private server: any;

  constructor(cache: ZenCache) {
    this.app = express();
    this.cache = cache;
    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
  }

  private setupMiddleware(): void {
    this.app.use(cors());
    this.app.use(express.json({ limit: "10mb" }));
    this.app.use(express.urlencoded({ extended: true }));

    // Request logging
    this.app.use((req: Request, res: Response, next: NextFunction) => {
      console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
      next();
    });
  }

  private setupRoutes(): void {
    // Health check
    this.app.get("/health", (req: Request, res: Response) => {
      this.sendSuccess(res, {
        status: "healthy",
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        stats: this.cache.getStats(),
      });
    });

    // Get cache statistics
    this.app.get("/stats", (req: Request, res: Response) => {
      this.sendSuccess(res, this.cache.getStats());
    });

    // Reset statistics
    this.app.post("/stats/reset", (req: Request, res: Response) => {
      this.cache.resetStats();
      this.sendSuccess(res, { message: "Statistics reset successfully" });
    });

    // Get a single key
    this.app.get("/cache/:key", (req: Request, res: Response) => {
      const { key } = req.params;
      if (!key) {
        return this.sendError(
          res,
          "Key parameter is required",
          "MISSING_KEY",
          400
        );
      }
      const result = this.cache.get(key);

      if (!result) {
        return this.sendError(res, "Key not found", "KEY_NOT_FOUND", 404);
      }

      this.sendSuccess(res, result);
    });

    // Set a single key
    this.app.put("/cache/:key", (req: Request, res: Response) => {
      const { key } = req.params;
      if (!key) {
        return this.sendError(
          res,
          "Key parameter is required",
          "MISSING_KEY",
          400
        );
      }
      const { value, ttl, onlyIfNotExists, onlyIfExists } = req.body;

      if (value === undefined) {
        return this.sendError(res, "Value is required", "MISSING_VALUE", 400);
      }

      const success = this.cache.set(key, value, {
        ttl,
        onlyIfNotExists,
        onlyIfExists,
      });

      if (!success) {
        return this.sendError(
          res,
          "Set operation failed (conditional set conditions not met)",
          "SET_FAILED",
          409
        );
      }

      this.sendSuccess(res, { key, set: true });
    });

    // Delete a single key
    this.app.delete("/cache/:key", (req: Request, res: Response) => {
      const { key } = req.params;
      if (!key) {
        return this.sendError(
          res,
          "Key parameter is required",
          "MISSING_KEY",
          400
        );
      }
      const deleted = this.cache.delete(key);

      if (!deleted) {
        return this.sendError(res, "Key not found", "KEY_NOT_FOUND", 404);
      }

      this.sendSuccess(res, { key, deleted: true });
    });

    // Check if key exists
    this.app.head("/cache/:key", (req: Request, res: Response) => {
      const { key } = req.params;
      if (!key) {
        res.status(400).end();
        return;
      }
      const exists = this.cache.has(key);

      res.status(exists ? 200 : 404).end();
    });

    // Get multiple keys
    this.app.post("/cache/mget", (req: Request, res: Response) => {
      const { keys } = req.body;

      if (!Array.isArray(keys)) {
        return this.sendError(
          res,
          "Keys must be an array",
          "INVALID_KEYS",
          400
        );
      }

      const results = this.cache.mget(keys);
      this.sendSuccess(res, results);
    });

    // Set multiple keys
    this.app.post("/cache/mset", (req: Request, res: Response) => {
      const { items } = req.body;

      if (!Array.isArray(items)) {
        return this.sendError(
          res,
          "Items must be an array",
          "INVALID_ITEMS",
          400
        );
      }

      // Validate items structure
      for (const item of items) {
        if (!item.key || item.value === undefined) {
          return this.sendError(
            res,
            "Each item must have key and value properties",
            "INVALID_ITEM_STRUCTURE",
            400
          );
        }
      }

      const successCount = this.cache.mset(items as BatchSetItem[]);
      this.sendSuccess(res, {
        totalItems: items.length,
        successCount,
        failedCount: items.length - successCount,
      });
    });

    // Get all keys
    this.app.get("/cache/keys", (req: Request, res: Response) => {
      const keys = this.cache.keys();
      this.sendSuccess(res, { keys, count: keys.length });
    });

    // Clear all cache
    this.app.delete("/cache", (req: Request, res: Response) => {
      this.cache.clear();
      this.sendSuccess(res, { message: "Cache cleared successfully" });
    });

    // Manual cleanup of expired items
    this.app.post("/cache/cleanup", (req: Request, res: Response) => {
      const cleaned = this.cache.cleanup();
      this.sendSuccess(res, {
        message: "Cleanup completed",
        itemsRemoved: cleaned,
      });
    });

    // Batch operations with custom logic
    this.app.post("/cache/batch", (req: Request, res: Response) => {
      const { operations } = req.body;

      if (!Array.isArray(operations)) {
        return this.sendError(
          res,
          "Operations must be an array",
          "INVALID_OPERATIONS",
          400
        );
      }

      const results: any[] = [];

      for (const op of operations) {
        try {
          switch (op.type) {
            case "get":
              results.push({
                type: "get",
                key: op.key,
                result: this.cache.get(op.key),
              });
              break;

            case "set":
              results.push({
                type: "set",
                key: op.key,
                result: this.cache.set(op.key, op.value, op.options || {}),
              });
              break;

            case "delete":
              results.push({
                type: "delete",
                key: op.key,
                result: this.cache.delete(op.key),
              });
              break;

            default:
              results.push({
                type: op.type,
                error: "Unknown operation type",
              });
          }
        } catch (error) {
          results.push({
            type: op.type,
            key: op.key,
            error: error instanceof Error ? error.message : "Unknown error",
          });
        }
      }

      this.sendSuccess(res, { results });
    });

    // 404 handler
    this.app.use("*", (req: Request, res: Response) => {
      this.sendError(
        res,
        `Route ${req.path} not found`,
        "ROUTE_NOT_FOUND",
        404
      );
    });
  }

  private setupErrorHandling(): void {
    this.app.use(
      (error: Error, req: Request, res: Response, next: NextFunction) => {
        console.error("Unhandled error:", error);
        this.sendError(res, "Internal server error", "INTERNAL_ERROR", 500);
      }
    );
  }

  private sendSuccess<T>(res: Response, data: T): void {
    const response: ApiResponse<T> = {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
    res.json(response);
  }

  private sendError(
    res: Response,
    message: string,
    code: string,
    status = 400
  ): void {
    const response: ApiResponse = {
      success: false,
      error: {
        error: message,
        code,
        timestamp: new Date().toISOString(),
      },
      timestamp: new Date().toISOString(),
    };
    res.status(status).json(response);
  }

  public start(port = 3000): Promise<void> {
    return new Promise((resolve) => {
      this.server = this.app.listen(port, () => {
        console.log(`🚀 Cache server running on port ${port}`);
        console.log(
          `📊 Health check available at http://localhost:${port}/health`
        );
        console.log(
          `📈 Statistics available at http://localhost:${port}/stats`
        );
        resolve();
      });
    });
  }

  public stop(): Promise<void> {
    return new Promise((resolve) => {
      if (this.server) {
        this.server.close(() => {
          console.log("Cache server stopped");
          resolve();
        });
      } else {
        resolve();
      }
    });
  }
}
