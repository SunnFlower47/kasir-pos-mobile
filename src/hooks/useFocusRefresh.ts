/**
 * useFocusRefresh Hook
 * Auto-refresh data when screen comes into focus
 * Includes debounce and cache validity checking
 */

import { useEffect, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback } from 'react';
import cacheService from '../services/cacheService';

interface UseFocusRefreshOptions {
  debounceMs?: number; // Minimum time between refreshes (default: 30000ms = 30s)
  skipIfCacheValid?: boolean; // Skip refresh if cache is still valid (default: true)
  enabled?: boolean; // Enable/disable the hook (default: true)
}

/**
 * Hook to auto-refresh data when screen comes into focus
 * 
 * @param refreshFn - Function to call for refreshing data
 * @param cacheKey - Cache key to check validity (optional)
 * @param options - Configuration options
 * 
 * @example
 * useFocusRefresh(() => {
 *   fetchDashboardData();
 * }, 'dashboard', { debounceMs: 30000 });
 */
export function useFocusRefresh(
  refreshFn: () => void | Promise<void>,
  cacheKey?: string,
  options: UseFocusRefreshOptions = {}
): void {
  const {
    debounceMs = 30000, // 30 seconds default
    skipIfCacheValid = true,
    enabled = true,
  } = options;

  const lastRefreshTimeRef = useRef<number>(0);
  const isRefreshingRef = useRef<boolean>(false);

  useFocusEffect(
    useCallback(() => {
      // Don't refresh if disabled
      if (!enabled) {
        return;
      }

      const handleRefresh = async () => {
        // Prevent multiple simultaneous refreshes
        if (isRefreshingRef.current) {
          return;
        }

        const now = Date.now();
        const timeSinceLastRefresh = now - lastRefreshTimeRef.current;

        // Debounce: Skip if refreshed recently
        if (timeSinceLastRefresh < debounceMs) {
          return;
        }

        // Check cache validity if cacheKey provided and skipIfCacheValid is true
        if (cacheKey && skipIfCacheValid) {
          const isValid = await cacheService.isValidCache(cacheKey);
          if (isValid) {
            // Cache still valid, skip refresh
            return;
          }
        }

        // Perform refresh
        isRefreshingRef.current = true;
        lastRefreshTimeRef.current = now;

        try {
          await refreshFn();
        } catch (error) {
          console.error('[useFocusRefresh] Error during refresh:', error);
        } finally {
          isRefreshingRef.current = false;
        }
      };

      handleRefresh();
    }, [refreshFn, cacheKey, debounceMs, skipIfCacheValid, enabled])
  );
}

export default useFocusRefresh;
