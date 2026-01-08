/**
 * Logger utility for the mobile application
 * Automatically disables debug/info logs in production builds
 * 
 * Usage:
 *   import logger from '../utils/logger';
 *   logger.debug('Debug message');
 *   logger.info('Info message');
 *   logger.warn('Warning message');
 *   logger.error('Error message');
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface Logger {
  debug: (...args: any[]) => void;
  info: (...args: any[]) => void;
  warn: (...args: any[]) => void;
  error: (...args: any[]) => void;
}

/**
 * Check if we're in development mode
 * __DEV__ is automatically set by React Native/Expo
 */
const isDev = typeof __DEV__ !== 'undefined' ? __DEV__ : false;

/**
 * Logger implementation
 * - debug/info: Only logged in development mode
 * - warn/error: Always logged (important for production debugging)
 */
const logger: Logger = {
  /**
   * Debug logs - only in development
   * Use for detailed debugging information
   */
  debug: (...args: any[]) => {
    if (isDev) {
      console.log('[DEBUG]', ...args);
    }
  },

  /**
   * Info logs - only in development
   * Use for general information messages
   */
  info: (...args: any[]) => {
    if (isDev) {
      console.log('[INFO]', ...args);
    }
  },

  /**
   * Warning logs - always logged
   * Use for warnings that should be visible in production
   */
  warn: (...args: any[]) => {
    console.warn('[WARN]', ...args);
  },

  /**
   * Error logs - always logged
   * Use for errors that need to be tracked in production
   */
  error: (...args: any[]) => {
    console.error('[ERROR]', ...args);
  },
};

export default logger;

