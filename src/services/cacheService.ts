/**
 * Cache Service with TTL (Time To Live) support
 * Provides in-memory and persistent cache using AsyncStorage
 */

import storage from './storage';

export interface CacheEntry<T = any> {
  data: T;
  timestamp: number;
  ttl: number; // Time to live in milliseconds
}

// TTL Configuration for different cache types
export const CACHE_TTL = {
  dashboard: 30 * 1000,          // 30 detik
  transactions: 60 * 1000,       // 1 menit
  transactions_list: 60 * 1000,  // 1 menit
  products: 5 * 60 * 1000,       // 5 menit
  products_list: 5 * 60 * 1000,  // 5 menit
  product_stock: 0,              // No cache (always fresh)
  settings: 10 * 60 * 1000,      // 10 menit
  customers: 5 * 60 * 1000,      // 5 menit
  outlets: 10 * 60 * 1000,       // 10 menit
} as const;

const CACHE_PREFIX = 'cache_';
const MAX_CACHE_ENTRIES = 50;

class CacheService {
  private memoryCache: Map<string, CacheEntry> = new Map();

  /**
   * Generate cache key with prefix
   */
  private getCacheKey(key: string): string {
    return `${CACHE_PREFIX}${key}`;
  }

  /**
   * Check if cache entry is still valid
   */
  private isValid(entry: CacheEntry): boolean {
    if (!entry || !entry.timestamp || !entry.ttl) {
      return false;
    }

    // TTL 0 means no cache (always invalid)
    if (entry.ttl === 0) {
      return false;
    }

    const now = Date.now();
    const age = now - entry.timestamp;
    return age < entry.ttl;
  }

  /**
   * Store data in cache (both memory and AsyncStorage)
   */
  async set<T>(key: string, data: T, ttl?: number): Promise<void> {
    const cacheKey = this.getCacheKey(key);
    
    // Use provided TTL or get from CACHE_TTL config
    const cacheTTL = ttl ?? (CACHE_TTL[key as keyof typeof CACHE_TTL] ?? 60 * 1000);

    const entry: CacheEntry<T> = {
      data,
      timestamp: Date.now(),
      ttl: cacheTTL,
    };

    // Store in memory cache
    this.memoryCache.set(key, entry);

    // Store in AsyncStorage for persistence
    try {
      await storage.setItem(cacheKey, JSON.stringify(entry));
    } catch (error) {
      console.warn(`[CacheService] Failed to persist cache for key: ${key}`, error);
      // Continue even if persistence fails
    }
  }

  /**
   * Get data from cache if still valid
   */
  async get<T = any>(key: string): Promise<T | null> {
    // Check memory cache first
    const memoryEntry = this.memoryCache.get(key);
    if (memoryEntry && this.isValid(memoryEntry)) {
      return memoryEntry.data as T;
    }

    // Check AsyncStorage
    try {
      const cacheKey = this.getCacheKey(key);
      const cachedString = await storage.getItem(cacheKey);
      
      if (cachedString) {
        const entry: CacheEntry<T> = JSON.parse(cachedString);
        
        if (this.isValid(entry)) {
          // Restore to memory cache
          this.memoryCache.set(key, entry);
          return entry.data;
        } else {
          // Cache expired, remove it
          await this.invalidate(key);
        }
      }
    } catch (error) {
      console.warn(`[CacheService] Failed to read cache for key: ${key}`, error);
    }

    return null;
  }

  /**
   * Check if cache is valid without returning data
   */
  async isValidCache(key: string): Promise<boolean> {
    // Check memory cache
    const memoryEntry = this.memoryCache.get(key);
    if (memoryEntry) {
      return this.isValid(memoryEntry);
    }

    // Check AsyncStorage
    try {
      const cacheKey = this.getCacheKey(key);
      const cachedString = await storage.getItem(cacheKey);
      
      if (cachedString) {
        const entry: CacheEntry = JSON.parse(cachedString);
        const valid = this.isValid(entry);
        
        if (!valid) {
          await this.invalidate(key);
        }
        
        return valid;
      }
    } catch (error) {
      console.warn(`[CacheService] Failed to check cache validity for key: ${key}`, error);
    }

    return false;
  }

  /**
   * Invalidate specific cache entry
   */
  async invalidate(key: string): Promise<void> {
    // Remove from memory
    this.memoryCache.delete(key);

    // Remove from AsyncStorage
    try {
      const cacheKey = this.getCacheKey(key);
      await storage.removeItem(cacheKey);
    } catch (error) {
      console.warn(`[CacheService] Failed to invalidate cache for key: ${key}`, error);
    }
  }

  /**
   * Invalidate multiple cache entries matching pattern
   */
  async invalidatePattern(pattern: string): Promise<void> {
    const keysToInvalidate: string[] = [];

    // Check memory cache
    for (const key of this.memoryCache.keys()) {
      if (key.includes(pattern)) {
        keysToInvalidate.push(key);
      }
    }

    // Check AsyncStorage
    try {
      const allKeys = await storage.getAllKeys();
      for (const key of allKeys) {
        if (key.startsWith(CACHE_PREFIX)) {
          const cacheKey = key.replace(CACHE_PREFIX, '');
          if (cacheKey.includes(pattern)) {
            keysToInvalidate.push(cacheKey);
          }
        }
      }
    } catch (error) {
      console.warn(`[CacheService] Failed to get keys for pattern: ${pattern}`, error);
    }

    // Invalidate all matching keys
    for (const key of keysToInvalidate) {
      await this.invalidate(key);
    }
  }

  /**
   * Clear all cache
   */
  async clear(): Promise<void> {
    // Clear memory cache
    this.memoryCache.clear();

    // Clear AsyncStorage cache
    try {
      const allKeys = await storage.getAllKeys();
      const cacheKeys = allKeys.filter(key => key.startsWith(CACHE_PREFIX));
      
      for (const key of cacheKeys) {
        await storage.removeItem(key);
      }
    } catch (error) {
      console.warn('[CacheService] Failed to clear cache', error);
    }
  }

  /**
   * Cleanup expired cache entries
   */
  async cleanup(): Promise<void> {
    const keysToRemove: string[] = [];

    // Check memory cache
    for (const [key, entry] of this.memoryCache.entries()) {
      if (!this.isValid(entry)) {
        keysToRemove.push(key);
      }
    }

    // Check AsyncStorage
    try {
      const allKeys = await storage.getAllKeys();
      const cacheKeys = allKeys.filter(key => key.startsWith(CACHE_PREFIX));
      
      for (const key of cacheKeys) {
        const cachedString = await storage.getItem(key);
        if (cachedString) {
          try {
            const entry: CacheEntry = JSON.parse(cachedString);
            if (!this.isValid(entry)) {
              const cacheKey = key.replace(CACHE_PREFIX, '');
              keysToRemove.push(cacheKey);
            }
          } catch (e) {
            // Invalid JSON, remove it
            await storage.removeItem(key);
          }
        }
      }
    } catch (error) {
      console.warn('[CacheService] Failed to cleanup cache', error);
    }

    // Remove expired entries
    for (const key of keysToRemove) {
      await this.invalidate(key);
    }
  }

  /**
   * Get cache statistics (for debugging)
   */
  getStats(): { memoryEntries: number; totalSize: number } {
    return {
      memoryEntries: this.memoryCache.size,
      totalSize: this.memoryCache.size,
    };
  }
}

// Export singleton instance
const cacheService = new CacheService();

// Auto-cleanup on app start (optional, can be called from App.tsx)
// cacheService.cleanup();

export default cacheService;
