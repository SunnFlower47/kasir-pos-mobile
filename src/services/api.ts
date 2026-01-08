import React from 'react';
import axios, { AxiosInstance, AxiosResponse } from 'axios';
import { ApiResponse, PaginatedResponse } from '../types';
import storage from './storage';
import { NavigationContainerRef } from '@react-navigation/native';
import cacheService, { CACHE_TTL } from './cacheService';
import logger from '../utils/logger';

class ApiService {
  private api: AxiosInstance;
  private navigationRef: React.RefObject<NavigationContainerRef<any>> | null = null;
  private logoutCallback: (() => Promise<void>) | null = null;
  private isHandling401: boolean = false;
  private last401Time: number = 0;
  private networkStatusCallback: ((isOnline: boolean) => void) | null = null;

  constructor() {
    this.api = axios.create({
      baseURL: process.env.EXPO_PUBLIC_API_URL || 'https://kasir-pos-api.sunnflower.site/api/v1',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-Client-Type': 'mobile',
      },
      timeout: 30000, // 30 seconds timeout for mobile
    });

    // Request interceptor to add auth token
    this.api.interceptors.request.use(
      async (config) => {
        try {
          const token = await storage.getItem('auth_token');
          if (token) {
            config.headers = config.headers ?? {};
            config.headers.Authorization = `Bearer ${token}`;
          }
        } catch (error) {
          logger.error('[API] Error getting auth token:', error);
        }
        return config;
      },
      (error) => {
        logger.error('[API] Request Error:', error);
        return Promise.reject(error);
      }
    );

    // Response interceptor to handle errors
    this.api.interceptors.response.use(
      (response) => {
        // API call successful = device is online
        if (this.networkStatusCallback) {
          this.networkStatusCallback(true);
        }
        return response;
      },
      async (error) => {
        const status = error.response?.status;
        
        // Check for network errors (offline detection)
        if (!error.response && (error.code === 'NETWORK_ERROR' || error.message?.includes('Network Error') || error.message?.includes('timeout'))) {
          // No response = likely offline
          if (this.networkStatusCallback) {
            this.networkStatusCallback(false);
          }
        } else if (error.response) {
          // Has response = online (even if error)
          if (this.networkStatusCallback) {
            this.networkStatusCallback(true);
          }
        }

        if (status === 401) {
          // Prevent multiple 401 handling within 2 seconds (anti-loop protection)
          const now = Date.now();
          const timeSinceLast401 = now - this.last401Time;
          
          if (this.isHandling401 || timeSinceLast401 < 2000) {
            logger.debug('[API] 401 already being handled or too soon, skipping duplicate handling');
            return Promise.reject(error);
          }

          // Check if we're already on login screen
          let isOnLoginScreen = false;
          try {
            if (this.navigationRef?.current) {
              const state = this.navigationRef.current.getState();
              const currentRoute = state?.routes[state?.index || 0];
              isOnLoginScreen = currentRoute?.name === 'Login';
            }
          } catch {
            // Ignore navigation check errors
          }

          // If already on login screen, just clear token silently without triggering logout flow
          if (isOnLoginScreen) {
            logger.debug('[API] 401 on login screen, clearing token silently');
            try {
              await storage.removeToken();
              await storage.removeUser();
            } catch {
              // Ignore clear errors
            }
            return Promise.reject(error);
          }

          // Mark as handling 401 to prevent loops
          this.isHandling401 = true;
          this.last401Time = now;

          // Token expired or invalid
          logger.info('[API] 401 Unauthorized - Logging out user');
          try {
            // Clear storage first
            await storage.removeToken();
            await storage.removeUser();
            
            // Call logout callback from AuthContext to update state
            if (this.logoutCallback) {
              try {
                await this.logoutCallback();
                logger.debug('[API] Logout callback executed successfully');
              } catch (logoutError) {
                logger.error('[API] Logout callback error:', logoutError);
              }
            }
            
            // Navigate to login if navigation ref is set and ready
            if (this.navigationRef?.current) {
              try {
                // Check again if we're on login screen before navigating
                const state = this.navigationRef.current.getState();
                const currentRoute = state?.routes[state?.index || 0];
                if (currentRoute?.name === 'Login') {
                  logger.debug('[API] Already on login screen, skipping navigation');
                } else {
                  // Use setTimeout to ensure navigation happens after React context is ready
                  setTimeout(() => {
                    if (this.navigationRef?.current) {
                      try {
                        const state = this.navigationRef.current.getState();
                        const currentRoute = state?.routes[state?.index || 0];
                        if (currentRoute?.name !== 'Login') {
                          this.navigationRef.current.reset({
                            index: 0,
                            routes: [{ name: 'Login' }],
                          });
                          logger.debug('[API] Navigated to login screen');
                        }
                      } catch (navError) {
                        logger.warn('[API] Navigation error:', navError);
                      }
                    }
                  }, 100);
                }
              } catch (navError) {
                logger.warn('[API] Navigation check error:', navError);
              }
            } else {
              logger.warn('[API] Navigation ref not set, cannot navigate to login');
            }
          } catch (error) {
            logger.error('[API] Error handling 401:', error);
          } finally {
            // Reset flag after 2 seconds to allow future 401 handling if needed
            setTimeout(() => {
              this.isHandling401 = false;
            }, 2000);
          }
        }

        return Promise.reject(error);
      }
    );
  }

  setNavigationRef(ref: React.RefObject<NavigationContainerRef<any>>) {
    this.navigationRef = ref;
  }

  setLogoutCallback(callback: () => Promise<void>) {
    this.logoutCallback = callback;
  }

  setNetworkStatusCallback(callback: (isOnline: boolean) => void) {
    this.networkStatusCallback = callback;
  }

  // Generic methods with enhanced error handling
  async get<T = any>(url: string, params?: any): Promise<ApiResponse<T>> {
    try {
      const response: AxiosResponse<any> = await this.api.get(url, { params });
      return {
        success: true,
        data: response.data.data ?? response.data,
        message: response.data.message,
      };
    } catch (error: any) {
      const message = error.response?.data?.message || error.message || 'An error occurred';
      
      return {
        success: false,
        data: undefined,
        message,
      };
    }
  }

  async post<T = any>(url: string, data?: any): Promise<ApiResponse<T>> {
    try {
      const response: AxiosResponse<any> = await this.api.post(url, data);
      return {
        success: true,
        data: response.data.data ?? response.data,
        message: response.data.message || 'Success',
      };
    } catch (error: any) {
      const message = error.response?.data?.message || error.message || 'An error occurred';
      
      return {
        success: false,
        data: undefined,
        message,
      };
    }
  }

  async put<T = any>(url: string, data?: any): Promise<ApiResponse<T>> {
    try {
      const response: AxiosResponse<any> = await this.api.put(url, data);
      return {
        success: true,
        data: response.data.data ?? response.data,
        message: response.data.message || 'Success',
      };
    } catch (error: any) {
      const message = error.response?.data?.message || error.message || 'An error occurred';
      
      return {
        success: false,
        data: undefined,
        message,
      };
    }
  }

  async delete<T = any>(url: string): Promise<ApiResponse<T>> {
    try {
      const response: AxiosResponse<any> = await this.api.delete(url);
      return {
        success: true,
        data: response.data.data ?? response.data,
        message: response.data.message || 'Success',
      };
    } catch (error: any) {
      const message = error.response?.data?.message || error.message || 'An error occurred';
      
      return {
        success: false,
        data: undefined,
        message,
      };
    }
  }

  // Auth methods
  async login(email: string, password: string) {
    return this.post('/login', { email, password });
  }

  async logout() {
    return this.post('/logout');
  }

  async getProfile() {
    return this.get('/profile');
  }

  // Dashboard methods
  async getDashboard(params?: any, forceRefresh: boolean = false) {
    // Create cache key that includes outlet_id to ensure per-outlet caching
    const outletId = params?.outlet_id;
    const cacheKey = outletId ? `dashboard_${outletId}` : 'dashboard';
    
    // Check cache first (unless force refresh)
    if (!forceRefresh) {
      const cached = await cacheService.get<ApiResponse>(cacheKey);
      if (cached) {
        return cached;
      }
    }
    
    // Fetch from API
    const response = await this.get('/dashboard', params);
    
    // Store in cache if successful
    if (response.success) {
      await cacheService.set(cacheKey, response, CACHE_TTL.dashboard);
    }
    
    return response;
  }

  // Product methods
  async getProducts(params?: any, forceRefresh: boolean = false) {
    // Create cache key from params to handle pagination/filters
    // Include all filter params: page, per_page, search, category_id, is_active, outlet_id
    const paramsKey = params 
      ? JSON.stringify({ 
          page: params.page || 1, 
          per_page: params.per_page || 20, 
          search: params.search || '',
          category_id: params.category_id || null,
          is_active: params.is_active !== undefined ? params.is_active : null,
          outlet_id: params.outlet_id || null,
        })
      : 'default';
    const cacheKey = `products_list_${paramsKey}`;
    
    // Check cache first (unless force refresh)
    // Note: Products cache longer (5 min) since they don't change often
    if (!forceRefresh) {
      const cached = await cacheService.get<ApiResponse<PaginatedResponse>>(cacheKey);
      if (cached) {
        return cached;
      }
    }
    
    // Fetch from API
    const response = await this.get<PaginatedResponse>('/products', params);
    
    // Store in cache if successful
    if (response.success) {
      await cacheService.set(cacheKey, response, CACHE_TTL.products_list);
    }
    
    return response;
  }

  async getProduct(id: number) {
    return this.get(`/products/${id}`);
  }

  async getProductByBarcode(barcode: string, outletId: number) {
    if (!outletId) {
      throw new Error('Outlet ID is required to scan barcode');
    }
    return this.get('/products/barcode/scan', {
      barcode,
      outlet_id: outletId,
    });
  }

  // Transaction methods
  async getTransactions(params?: any, forceRefresh: boolean = false) {
    // Create cache key from params to handle pagination/filters
    const paramsKey = params 
      ? JSON.stringify({ page: params.page || 1, per_page: params.per_page || 20, search: params.search || '', status: params.status || '', payment_method: params.payment_method || '' })
      : 'default';
    const cacheKey = `transactions_list_${paramsKey}`;
    
    // Check cache first (unless force refresh)
    if (!forceRefresh) {
      const cached = await cacheService.get<ApiResponse<PaginatedResponse>>(cacheKey);
      if (cached) {
        return cached;
      }
    }
    
    // Fetch from API
    const response = await this.get<PaginatedResponse>('/transactions', params);
    
    // Store in cache if successful
    if (response.success) {
      await cacheService.set(cacheKey, response, CACHE_TTL.transactions_list);
    }
    
    return response;
  }

  async getTransaction(id: number) {
    return this.get(`/transactions/${id}`);
  }

  async createTransaction(data: any) {
    return this.post('/transactions', data);
  }

  // Stock methods
  async getStocks(params?: any) {
    return this.get('/stocks', params);
  }

  async getLowStockAlerts(params?: any) {
    return this.get('/stocks/low-stock-alerts', params);
  }

  // Customer methods
  async getCustomers(params?: any) {
    return this.get<PaginatedResponse>('/customers', params);
  }

  async createCustomer(data: any) {
    return this.post('/customers', data);
  }

  async updateCustomer(id: number, data: any) {
    return this.put(`/customers/${id}`, data);
  }

  async deleteCustomer(id: number) {
    return this.delete(`/customers/${id}`);
  }

  // Settings methods
  async getSettings() {
    return this.get('/settings');
  }

  async updateSettings(data: { settings: { key: string; value: string; type: string }[] }) {
    return this.put('/settings', data);
  }

  // Outlet methods
  async getOutlets(params?: any) {
    return this.get<PaginatedResponse>('/outlets', params);
  }

  async updateOutlet(id: number, data: any) {
    return this.put(`/outlets/${id}`, data);
  }

  async uploadOutletLogo(id: number, file: any) {
    const formData = new FormData();
    formData.append('logo', file);
    return this.post(`/outlets/${id}/logo`, formData);
  }

  async deleteOutletLogo(id: number) {
    return this.delete(`/outlets/${id}/logo`);
  }

  // Reports methods
  async getSalesReport(params?: any, forceRefresh: boolean = false) {
    const paramsKey = params 
      ? JSON.stringify({ 
          date_from: params.date_from || '', 
          date_to: params.date_to || '', 
          outlet_id: params.outlet_id || '' 
        })
      : 'default';
    const cacheKey = `sales_report_${paramsKey}`;
    
    // Check cache first (unless force refresh)
    if (!forceRefresh) {
      const cached = await cacheService.get<ApiResponse>(cacheKey);
      if (cached) {
        return cached;
      }
    }
    
    // Fetch from API
    const response = await this.get('/reports/sales', params);
    
    // Store in cache if successful (cache for 1 minute)
    if (response.success) {
      await cacheService.set(cacheKey, response, 60 * 1000);
    }
    
    return response;
  }

  async getEnhancedReport(params?: any, forceRefresh: boolean = false) {
    const paramsKey = params 
      ? JSON.stringify({ 
          date_from: params.date_from || '', 
          date_to: params.date_to || '', 
          outlet_id: params.outlet_id || '',
          period: params.period || ''
        })
      : 'default';
    const cacheKey = `enhanced_report_${paramsKey}`;
    
    // Check cache first (unless force refresh)
    if (!forceRefresh) {
      const cached = await cacheService.get<ApiResponse>(cacheKey);
      if (cached) {
        return cached;
      }
    }
    
    // Fetch from API
    const response = await this.get('/reports/enhanced', params);
    
    // Store in cache if successful (cache for 1 minute)
    if (response.success) {
      await cacheService.set(cacheKey, response, 60 * 1000);
    }
    
    return response;
  }

  // System info methods
  async getSystemInfo() {
    return this.get('/system/info');
  }

  // Backup methods
  async getBackupHistory() {
    // Use new endpoint
    return this.get('/system/backup/history');
  }

  async createBackup() {
    // Use new endpoint: POST /system/backup/create
    return this.post('/system/backup/create');
  }

  async downloadBackup(filename: string) {
    // Use legacy endpoint for download (more stable)
    return this.get(`/system/backups/${filename}/download`);
  }

  async deleteBackup(filename: string) {
    return this.delete(`/system/backups/${filename}`);
  }

  // Shift closing methods
  async getDailyClosing(userId?: number, outletId?: number, lastClosingAt?: string | null) {
    const params: any = {
      status: 'completed',
      per_page: 1000, // Get all transactions
    };
    
    if (userId) {
      params.user_id = userId;
    }
    
    if (outletId) {
      params.outlet_id = outletId;
    }

    // Filter transactions after last closing
    if (lastClosingAt) {
      // If there's a previous closing, only get transactions created AFTER that closing
      params.created_after = lastClosingAt;
    } else {
      // If no previous closing, get all transactions for today
      const today = new Date().toISOString().split('T')[0];
      params.date_from = today;
      params.date_to = today;
    }
    
    return this.get('/transactions', params);
  }

  async getLastClosing(userId?: number, outletId?: number) {
    const params: any = {};
    if (userId) {
      params.user_id = userId;
    }
    if (outletId) {
      params.outlet_id = outletId;
    }
    return this.get('/shift-closings/last', params);
  }

  async saveClosing(data: {
    outlet_id: number;
    cashier_name: string;
    cashier_email: string;
    total_transactions: number;
    total_revenue: number;
    revenue_by_payment: {
      method: string;
      amount: number;
      count: number;
    }[];
    notes?: string;
  }) {
    return this.post('/shift-closings', data);
  }

  async getShiftClosings(params?: any) {
    return this.get<PaginatedResponse>('/shift-closings', params);
  }
}

export const apiService = new ApiService();
export default apiService;
