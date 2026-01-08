/**
 * Cache Invalidation Service
 * Centralized cache invalidation for different scenarios
 */

import cacheService, { CACHE_TTL } from './cacheService';

class CacheInvalidationService {
  /**
   * Invalidate cache after transaction is completed
   * This ensures dashboard and transaction data are refreshed
   */
  async invalidateAfterTransaction(): Promise<void> {
    // Invalidate dashboard cache (stats will change)
    await cacheService.invalidate('dashboard');
    
    // Invalidate transactions cache (new transaction added)
    await cacheService.invalidate('transactions');
    await cacheService.invalidate('transactions_list');
    
    // Also invalidate pattern to catch any related caches
    await cacheService.invalidatePattern('transaction');
  }

  /**
   * Invalidate product stock cache for specific products
   * Used when products are sold and stock decreases
   */
  async invalidateProductStock(productIds: number[]): Promise<void> {
    // Product stock is not cached (TTL = 0), but we can invalidate product list
    // to ensure fresh data when product list is fetched
    if (productIds.length > 0) {
      // Invalidate products list cache to get fresh stock data
      await cacheService.invalidate('products');
      await cacheService.invalidate('products_list');
      
      // Invalidate individual product caches if they exist
      for (const productId of productIds) {
        await cacheService.invalidate(`product_${productId}`);
      }
    }
  }

  /**
   * Invalidate all product caches
   * Used when products are added, updated, or deleted
   */
  async invalidateAllProducts(): Promise<void> {
    await cacheService.invalidate('products');
    await cacheService.invalidate('products_list');
    await cacheService.invalidatePattern('product_');
  }

  /**
   * Invalidate customer cache
   * Used when customer data changes
   */
  async invalidateCustomers(): Promise<void> {
    await cacheService.invalidate('customers');
    await cacheService.invalidatePattern('customer_');
  }

  /**
   * Invalidate settings cache
   * Used when settings are updated
   */
  async invalidateSettings(): Promise<void> {
    await cacheService.invalidate('settings');
    await cacheService.invalidatePattern('setting_');
  }

  /**
   * Invalidate outlet cache
   * Used when outlet data changes
   */
  async invalidateOutlets(): Promise<void> {
    await cacheService.invalidate('outlets');
    await cacheService.invalidatePattern('outlet_');
  }

  /**
   * Invalidate all cache (use with caution)
   */
  async invalidateAll(): Promise<void> {
    await cacheService.clear();
  }
}

// Export singleton instance
export const cacheInvalidationService = new CacheInvalidationService();
export default cacheInvalidationService;
