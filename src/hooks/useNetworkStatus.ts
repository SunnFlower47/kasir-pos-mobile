import { useState, useEffect, useRef } from 'react';
import logger from '../utils/logger';
import { apiService } from '../services/api';

/**
 * Hook untuk check network status
 * 
 * Menggunakan HYBRID approach:
 * 1. Primary: Deteksi dari API error handling (tidak perlu library tambahan)
 * 2. Optional: Native module NetInfo jika tersedia (perlu rebuild)
 * 
 * Keuntungan:
 * - Bekerja di Expo Go tanpa library tambahan
 * - Deteksi offline dari network errors (NETWORK_ERROR, timeout)
 * - Jika NetInfo tersedia, akan lebih akurat (deteksi sebelum API call)
 * 
 * @returns {boolean} true jika online, false jika offline
 * 
 * @example
 * const isOnline = useNetworkStatus();
 * if (!isOnline) {
 *   Alert.alert('Tidak Ada Koneksi', 'Periksa koneksi internet Anda');
 * }
 */
export const useNetworkStatus = () => {
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const callbackRegistered = useRef(false);

  useEffect(() => {
    // Register callback untuk menerima network status dari API service
    if (!callbackRegistered.current) {
      apiService.setNetworkStatusCallback((isOnlineStatus: boolean) => {
        setIsOnline(isOnlineStatus);
        if (!isOnlineStatus) {
          logger.warn('[NetworkStatus] Device offline detected from API error');
        } else {
          logger.debug('[NetworkStatus] Device online confirmed from API');
        }
      });
      callbackRegistered.current = true;
    }

    // Optional: Try to use NetInfo jika tersedia (native module)
    // Ini akan lebih akurat karena detect sebelum API call
    let netInfoUnsubscribe: (() => void) | null = null;
    
    try {
      // Dynamic require untuk handle jika NetInfo tidak tersedia
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const NetInfoModule = require('@react-native-community/netinfo');
      const NetInfo = NetInfoModule.default || NetInfoModule;
      
      if (NetInfo && typeof NetInfo.fetch === 'function') {
        // Get initial network state
        NetInfo.fetch()
          .then((state: any) => {
            const connected = state.isConnected ?? false;
            setIsOnline(connected);
            logger.debug('[NetworkStatus] NetInfo initial state:', connected ? 'online' : 'offline');
          })
          .catch(() => {
            logger.debug('[NetworkStatus] NetInfo fetch error, using API-based detection');
          });

        // Subscribe to network state changes
        netInfoUnsubscribe = NetInfo.addEventListener((state: any) => {
          const connected = state.isConnected ?? false;
          setIsOnline(connected);
          logger.debug('[NetworkStatus] NetInfo state changed:', connected ? 'online' : 'offline');
          
          if (!connected) {
            logger.warn('[NetworkStatus] Device is now offline (NetInfo)');
          } else {
            logger.info('[NetworkStatus] Device is now online (NetInfo)');
          }
        });
        
        logger.debug('[NetworkStatus] Using NetInfo for network detection');
      }
    } catch {
      // NetInfo tidak tersedia (normal di Expo Go)
      logger.debug('[NetworkStatus] NetInfo not available, using API-based detection');
    }
    
    // Cleanup
    return () => {
      if (netInfoUnsubscribe && typeof netInfoUnsubscribe === 'function') {
        netInfoUnsubscribe();
      }
    };
  }, []);

  return isOnline;
};

