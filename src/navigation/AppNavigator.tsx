import React from 'react';
import { NavigationContainer, NavigationContainerRef } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useAuth } from '../contexts/AuthContext';
import { View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { apiService } from '../services/api';
import { theme } from '../constants/theme';
import LoadingSpinner from '../components/common/LoadingSpinner';
import ErrorBoundary from '../components/common/ErrorBoundary';

// Screens
import LoginScreen from '../screens/auth/LoginScreen';
import POSScreen from '../screens/pos/POSScreen';
import TransactionHistoryScreen from '../screens/transactions/TransactionHistoryScreen';
import ProductListScreen from '../screens/products/ProductListScreen';
import DashboardScreen from '../screens/dashboard/DashboardScreen';
import SettingsScreen from '../screens/settings/SettingsScreen';
import PrinterSettingsScreen from '../screens/settings/PrinterSettingsScreen';
import CompanyOutletSettingsScreen from '../screens/settings/CompanyOutletSettingsScreen';
import ApplicationSettingsScreen from '../screens/settings/ApplicationSettingsScreen';
import LoyaltySettingsScreen from '../screens/settings/LoyaltySettingsScreen';
import RefundSettingsScreen from '../screens/settings/RefundSettingsScreen';
import BackupSettingsScreen from '../screens/settings/BackupSettingsScreen';
import SystemInfoScreen from '../screens/settings/SystemInfoScreen';
import ReportsScreen from '../screens/reports/ReportsScreen';

export type RootStackParamList = {
  Login: undefined;
  Main: undefined;
  Settings: undefined;
  PrinterSettings: undefined;
  CompanyOutletSettings: undefined;
  ApplicationSettings: undefined;
  LoyaltySettings: undefined;
  RefundSettings: undefined;
  BackupSettings: undefined;
  SystemInfo: undefined;
  Reports: undefined;
};

export type MainTabParamList = {
  POS: undefined;
  Transactions: undefined;
  Products: undefined;
  Dashboard: undefined;
};

const Stack = createStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

const MainNavigator = () => {
  return (
    <ErrorBoundary>
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: theme.commonColors.primary,
          tabBarInactiveTintColor: theme.colors.gray[400],
          tabBarStyle: {
            backgroundColor: '#fff',
            borderTopWidth: 1,
            borderTopColor: theme.commonColors.borderLight,
            height: 60,
            paddingBottom: 8,
            paddingTop: 8,
          },
          tabBarLabelStyle: {
            fontSize: theme.fontSizes.xs,
            fontWeight: theme.fontWeights.medium,
          },
        }}
      >
      <Tab.Screen
        name="POS"
        component={POSScreen}
        options={{
          tabBarLabel: 'POS',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="point-of-sale" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Transactions"
        component={TransactionHistoryScreen}
        options={{
          tabBarLabel: 'Transaksi',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="history" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Products"
        component={ProductListScreen}
        options={{
          tabBarLabel: 'Produk',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="package-variant" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{
          tabBarLabel: 'Dashboard',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="view-dashboard" size={size} color={color} />
          ),
        }}
      />
      </Tab.Navigator>
    </ErrorBoundary>
  );
};

export const navigationRef = React.createRef<NavigationContainerRef<any>>();

const AppNavigator = () => {
  const { isAuthenticated, loading } = useAuth();

  React.useEffect(() => {
    // Defer navigation ref setup to ensure React context is ready
    const timer = setTimeout(() => {
      try {
        if (navigationRef.current) {
          apiService.setNavigationRef(navigationRef as React.RefObject<NavigationContainerRef<any>>);
        } else {
          // Retry if ref is not ready yet
          const retryTimer = setTimeout(() => {
            if (navigationRef.current) {
              apiService.setNavigationRef(navigationRef as React.RefObject<NavigationContainerRef<any>>);
            }
          }, 100);
          return () => clearTimeout(retryTimer);
        }
      } catch (error) {
      }
    }, 100);

    return () => clearTimeout(timer);
  }, []);

  if (loading) {
    return (
      <View style={{ 
        flex: 1, 
        justifyContent: 'center', 
        alignItems: 'center',
        backgroundColor: '#fff'
      }}>
        <LoadingSpinner message="Memuat aplikasi..." />
      </View>
    );
  }

  return (
    <NavigationContainer ref={navigationRef}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!isAuthenticated ? (
          <Stack.Screen name="Login" component={LoginScreen} />
        ) : (
          <>
            <Stack.Screen name="Main" component={MainNavigator} />
            <Stack.Screen 
              name="Settings" 
              component={SettingsScreen}
              options={{ 
                headerShown: false,
                presentation: 'card',
              }}
            />
            <Stack.Screen 
              name="PrinterSettings" 
              component={PrinterSettingsScreen}
              options={{ 
                headerShown: false,
                presentation: 'card',
              }}
            />
            <Stack.Screen 
              name="CompanyOutletSettings" 
              component={CompanyOutletSettingsScreen}
              options={{ 
                headerShown: false,
                presentation: 'card',
              }}
            />
            <Stack.Screen 
              name="ApplicationSettings" 
              component={ApplicationSettingsScreen}
              options={{ 
                headerShown: false,
                presentation: 'card',
              }}
            />
            <Stack.Screen 
              name="LoyaltySettings" 
              component={LoyaltySettingsScreen}
              options={{ 
                headerShown: false,
                presentation: 'card',
              }}
            />
            <Stack.Screen 
              name="RefundSettings" 
              component={RefundSettingsScreen}
              options={{ 
                headerShown: false,
                presentation: 'card',
              }}
            />
            <Stack.Screen 
              name="BackupSettings" 
              component={BackupSettingsScreen}
              options={{ 
                headerShown: false,
                presentation: 'card',
              }}
            />
            <Stack.Screen 
              name="SystemInfo" 
              component={SystemInfoScreen}
              options={{ 
                headerShown: false,
                presentation: 'card',
              }}
            />
            <Stack.Screen 
              name="Reports" 
              component={ReportsScreen}
              options={{ 
                headerShown: false,
                presentation: 'card',
              }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default AppNavigator;

