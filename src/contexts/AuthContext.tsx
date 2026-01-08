import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { User } from '../types';
import { apiService } from '../services/api';
import storage from '../services/storage';
import { Alert } from 'react-native';
import logger from '../utils/logger';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
  hasPermission: (permission: string) => boolean;
  hasRole: (roleName: string) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

const normalizeUserData = (rawUser: any): User | null => {
  if (!rawUser || typeof rawUser !== 'object') {
    return null;
  }

  const normalizedRoles = Array.isArray(rawUser.roles)
    ? rawUser.roles.map((role: any) => ({
        ...role,
        permissions: Array.isArray(role?.permissions) ? role.permissions : [],
      }))
    : [];

  const primaryRole =
    typeof rawUser.role === 'string'
      ? rawUser.role
      : normalizedRoles[0]?.name || '';

  return {
    ...rawUser,
    role: primaryRole,
    roles: normalizedRoles,
  } as User;
};

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(async () => {
    try {
      // Try to call logout API, but don't wait if it fails
      apiService.logout().catch((error) => {
        logger.error('Logout API error (ignored):', error);
      });
    } catch (error) {
      logger.error('Logout error:', error);
      // Ignore logout errors
    } finally {
      // Always clear local storage and state
      await storage.removeItem('auth_token');
      await storage.removeItem('user');
      setUser(null);
      logger.debug('[AuthContext] User logged out, state cleared');
    }
  }, []);

  useEffect(() => {
    // Set logout callback for API service to call when 401 occurs
    apiService.setLogoutCallback(logout);
    
    logger.debug('[AuthProvider] useEffect triggered');
    
    // Safety timeout: Always set loading to false after 5 seconds max
    const safetyTimeout = setTimeout(() => {
      logger.warn('[AuthProvider] Loading timeout (5s), forcing loading to false');
      setLoading(false);
    }, 5000);

    let isMounted = true;

    const initAuth = async () => {
      try {
        logger.debug('[AuthProvider] Initializing auth...');
        const token = await storage.getItem('auth_token');
        const storedUserStr = await storage.getItem('user');

        if (token && storedUserStr) {
          try {
            const storedUser = JSON.parse(storedUserStr);
            const parsedUser = normalizeUserData(storedUser);
            
            if (!parsedUser) {
              throw new Error('Invalid stored user data');
            }

            // Verify token with API (with timeout to prevent infinite loading)
            logger.debug('[AuthProvider] Verifying token with API...');
            const timeoutPromise = new Promise((_, reject) => 
              setTimeout(() => reject(new Error('Token verification timeout')), 10000)
            );
            const response = await Promise.race([
              apiService.getProfile(),
              timeoutPromise,
            ]) as any;
            const apiUser = response.success ? normalizeUserData(response.data?.user) : null;

            if (apiUser) {
              setUser(apiUser);
              await storage.setItem('user', JSON.stringify(apiUser));
              logger.debug('[AuthProvider] Token verified, user loaded');
              setLoading(false);
              clearTimeout(safetyTimeout);
              return;
            }

            setUser(parsedUser);
            logger.debug('[AuthProvider] Using stored user data');
            setLoading(false);
            clearTimeout(safetyTimeout);
            return;
          } catch (error: any) {
            logger.error('[AuthProvider] Auth verification failed:', error);
            // Don't remove token if it's just a network/timeout error
            if (error?.response?.status === 401 || error?.message?.includes('timeout')) {
              await storage.removeItem('auth_token');
              await storage.removeItem('user');
            }
            // Set user to null to show login, but don't block app loading
            setUser(null);
            setLoading(false);
            clearTimeout(safetyTimeout);
          }
        } else {
          console.log('[AuthProvider] No stored token or user, showing login');
          setUser(null);
          setLoading(false);
          clearTimeout(safetyTimeout);
        }
      } catch (error) {
        console.error('[AuthProvider] Error initializing auth:', error);
        setUser(null);
        setLoading(false);
        clearTimeout(safetyTimeout);
      }
    };

    initAuth();
    
    return () => clearTimeout(safetyTimeout);
  }, [logout]);

  const login = async (email: string, password: string): Promise<boolean> => {
    setLoading(true);
    try {
      const response = await apiService.login(email, password);
      if (response.success && response.data) {
        const { token, user: userData } = response.data;
        const normalizedUser = normalizeUserData(userData);

        if (!token || !normalizedUser) {
          throw new Error('Invalid login response');
        }

        await storage.setItem('auth_token', token);
        await storage.setItem('user', JSON.stringify(normalizedUser));
        setUser(normalizedUser);

        return true;
      }

      Alert.alert('Login Gagal', response.message || 'Email atau password salah');
      return false;
    } catch (error: any) {
      logger.error('Login API Error:', error);
      let errorMessage = 'Terjadi kesalahan saat login';

      if (error.response?.status === 401) {
        errorMessage = 'Email atau password salah';
      } else if (error.response?.status === 422) {
        errorMessage = 'Data login tidak valid';
      } else if (error.response?.status >= 500) {
        errorMessage = 'Server sedang bermasalah, coba lagi nanti';
      } else if (!error.response) {
        errorMessage = 'Tidak dapat terhubung ke server';
      } else {
        errorMessage = error.response?.data?.message || error.message || errorMessage;
      }

      Alert.alert('Error', errorMessage);
      return false;
    } finally {
      setLoading(false);
    }
  };


  const hasPermission = (permission: string): boolean => {
    if (!user) return false;
    if (user.role === 'Super Admin') return true;

    return user.roles?.some((role) =>
      role.permissions?.some((perm) => perm.name === permission)
    ) || false;
  };

  const hasRole = (roleName: string): boolean => {
    if (!user) return false;
    return user.role === roleName || user.roles?.some((role) => role.name === roleName) || false;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        logout,
        isAuthenticated: !!user,
        hasPermission,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

