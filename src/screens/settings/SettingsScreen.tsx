import React, { useMemo, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useAuth } from '../../contexts/AuthContext';
import { theme } from '../../constants/theme';
import ProfessionalHeader from '../../components/layout/ProfessionalHeader';
import Card from '../../components/common/Card';
import { RootStackParamList } from '../../navigation/AppNavigator';

type NavigationProp = StackNavigationProp<RootStackParamList>;

interface SettingsMenuItem {
  id: string;
  title: string;
  description: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  permission?: string;
  onPress: () => void;
}

const SettingsScreen = () => {
  const navigation = useNavigation<NavigationProp>();
  const { user, hasPermission } = useAuth();

  const handleMenuItemPress = useCallback((menuId: string, title: string) => {
    switch (menuId) {
      case 'printer':
        navigation.navigate('PrinterSettings');
        break;
      case 'company-outlet':
        navigation.navigate('CompanyOutletSettings');
        break;
      case 'application':
        navigation.navigate('ApplicationSettings');
        break;
      case 'loyalty':
        navigation.navigate('LoyaltySettings');
        break;
      case 'refund':
        navigation.navigate('RefundSettings');
        break;
      case 'security':
        navigation.navigate('BackupSettings');
        break;
      case 'system':
        navigation.navigate('SystemInfo');
        break;
      default:
        Alert.alert(title, `Halaman ${title} akan segera tersedia.`);
    }
  }, [navigation]);

  // Memoize menuItems to prevent recreation on every render
  const menuItems = useMemo<SettingsMenuItem[]>(() => [
    {
      id: 'printer',
      title: 'Printer',
      description: 'Pengaturan template dan konfigurasi printer',
      icon: 'printer-outline',
      permission: 'settings.view',
      onPress: () => handleMenuItemPress('printer', 'Printer'),
    },
    {
      id: 'company-outlet',
      title: 'Perusahaan & Outlet',
      description: 'Data perusahaan dan outlet',
      icon: 'store-outline',
      permission: 'settings.view',
      onPress: () => handleMenuItemPress('company-outlet', 'Perusahaan & Outlet'),
    },
    {
      id: 'application',
      title: 'Pengaturan Aplikasi',
      description: 'Pengaturan aplikasi untuk struk dan invoice',
      icon: 'cog-outline',
      permission: 'settings.view',
      onPress: () => handleMenuItemPress('application', 'Pengaturan Aplikasi'),
    },
    {
      id: 'loyalty',
      title: 'Loyalty Points',
      description: 'Pengaturan sistem loyalty points dan level pelanggan',
      icon: 'star-outline',
      permission: 'settings.view',
      onPress: () => handleMenuItemPress('loyalty', 'Loyalty Points'),
    },
    {
      id: 'refund',
      title: 'Refund',
      description: 'Pengaturan refund transaksi dan batasan waktu',
      icon: 'refresh',
      permission: 'settings.view',
      onPress: () => handleMenuItemPress('refund', 'Refund'),
    },
    {
      id: 'security',
      title: 'Keamanan',
      description: 'Backup database dan pengaturan keamanan',
      icon: 'shield-lock-outline',
      permission: 'settings.view',
      onPress: () => handleMenuItemPress('security', 'Keamanan'),
    },
    {
      id: 'system',
      title: 'Info System',
      description: 'Informasi sistem dan versi aplikasi',
      icon: 'information-outline',
      permission: 'settings.view',
      onPress: () => handleMenuItemPress('system', 'Info System'),
    },
  ], [handleMenuItemPress]);

  // Filter menu items based on permissions - memoized to prevent unnecessary recalculations
  const filteredMenuItems = useMemo(() => {
    return menuItems.filter((item) => {
      if (!item.permission) return true;
      // Super Admin has access to everything
      if (user?.role === 'Super Admin') return true;
      return hasPermission(item.permission);
    });
  }, [menuItems, user?.role, hasPermission]);

  return (
    <View style={styles.container}>
      <ProfessionalHeader
        title="Pengaturan"
        icon="cog"
        showStatus={true}
        showUserInfo={true}
        leftAction={{
          icon: 'arrow-left',
          onPress: () => navigation.goBack(),
        }}
      />

      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Pengaturan Sistem</Text>
          <Text style={styles.sectionDescription}>
            Kelola pengaturan aplikasi dan sistem
          </Text>
        </View>

        <View style={styles.menuContainer}>
          {filteredMenuItems.map((item) => (
            <TouchableOpacity
              key={item.id}
              onPress={item.onPress}
              activeOpacity={0.7}
            >
              <Card style={styles.menuItem}>
                <View style={styles.menuItemIconContainer}>
                  <MaterialCommunityIcons
                    name={item.icon}
                    size={24}
                    color={theme.commonColors.primary}
                  />
                </View>
                <View style={styles.menuItemContent}>
                  <Text style={styles.menuItemTitle}>{item.title}</Text>
                  <Text style={styles.menuItemDescription}>
                    {item.description}
                  </Text>
                </View>
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={24}
                  color={theme.commonColors.textSecondary}
                />
              </Card>
            </TouchableOpacity>
          ))}
        </View>

        {filteredMenuItems.length === 0 && (
          <Card style={styles.emptyCard}>
            <MaterialCommunityIcons
              name="lock-outline"
              size={48}
              color={theme.commonColors.textSecondary}
              style={styles.emptyIcon}
            />
            <Text style={styles.emptyText}>
              Anda tidak memiliki akses ke pengaturan sistem
            </Text>
          </Card>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: theme.spacing.base,
    paddingBottom: theme.spacing.xl,
  },
  section: {
    marginBottom: theme.spacing.base,
  },
  sectionTitle: {
    fontSize: theme.fontSizes.xl,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.textPrimary,
    marginBottom: theme.spacing.xs,
  },
  sectionDescription: {
    fontSize: theme.fontSizes.sm,
    color: theme.commonColors.textSecondary,
  },
  menuContainer: {
    gap: theme.spacing.sm,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  menuItemIconContainer: {
    width: 48,
    height: 48,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primary[50],
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: theme.spacing.md,
  },
  menuItemContent: {
    flex: 1,
  },
  menuItemTitle: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.textPrimary,
    marginBottom: theme.spacing.xs / 2,
  },
  menuItemDescription: {
    fontSize: theme.fontSizes.sm,
    color: theme.commonColors.textSecondary,
    lineHeight: 18,
  },
  emptyCard: {
    padding: theme.spacing.xl,
    alignItems: 'center',
    marginTop: theme.spacing.xl,
  },
  emptyIcon: {
    marginBottom: theme.spacing.md,
  },
  emptyText: {
    fontSize: theme.fontSizes.base,
    color: theme.commonColors.textSecondary,
    textAlign: 'center',
  },
});

export default React.memo(SettingsScreen);

