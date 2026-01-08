import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useToast } from '../../contexts/ToastContext';
import { theme } from '../../constants/theme';
import ProfessionalHeader from '../../components/layout/ProfessionalHeader';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { RootStackParamList } from '../../navigation/AppNavigator';
import { apiService } from '../../services/api';
import Constants from 'expo-constants';

type NavigationProp = StackNavigationProp<RootStackParamList>;

interface SystemInfoData {
  app_name: string;
  app_version: string;
  laravel_version: string;
  php_version: string;
  database_type: string;
  database_version: string;
  database_name: string;
  database_size: string;
  server_os: string;
  server_software: string;
  server_memory: string;
  server_memory_usage: string;
  disk_space_total: string;
  disk_space_free: string;
  disk_space_used: string;
  cpu_cores: string | number;
  environment: string;
  timezone: string;
  locale: string;
  debug_mode: boolean;
  cache_driver: string;
  session_driver: string;
  queue_driver: string;
  total_users: number;
  total_products: number;
  total_transactions: number;
  memory_limit: string;
  max_execution_time: string;
  upload_max_filesize: string;
  post_max_size: string;
}

const SystemInfoScreen = () => {
  const navigation = useNavigation<NavigationProp>();
  const toast = useToast();

  const [systemInfo, setSystemInfo] = useState<SystemInfoData | null>(null);
  const [loading, setLoading] = useState(true);

  const safeToString = (value: any, defaultValue: string = '-'): string => {
    if (value === null || value === undefined) return defaultValue;
    if (typeof value === 'string') return value;
    if (typeof value === 'number') return String(value);
    if (typeof value === 'boolean') return String(value);
    return defaultValue;
  };

  const safeToNumber = (value: any, defaultValue: number = 0): number => {
    if (typeof value === 'number') return value;
    if (typeof value === 'string') {
      const parsed = parseInt(value, 10);
      return isNaN(parsed) ? defaultValue : parsed;
    }
    return defaultValue;
  };

  const fetchSystemInfo = useCallback(async () => {
    try {
      setLoading(true);
      const response = await apiService.getSystemInfo();

      if (response.success && response.data) {
        const data = response.data as any;
        const app = data.app ?? {};
        const database = data.database ?? {};
        const server = data.server ?? {};
        const storage = data.storage ?? {};
        const stats = data.statistics ?? {};
        const env = data.environment ?? {};
        const resources = data.resources ?? {};

        setSystemInfo({
          app_name: safeToString(app.name, 'Kasir POS System'),
          app_version: safeToString(app.version, '-'),
          laravel_version: safeToString(app.laravel_version || server.laravel_version, '-'),
          php_version: safeToString(app.php_version || server.php_version, '-'),
          database_type: safeToString(database.type, 'SQLite'),
          database_version: safeToString(database.version, '-'),
          database_name: safeToString(database.name, '-'),
          database_size: safeToString(database.size || storage?.database_size, '-'),
          server_os: safeToString(server.os, '-'),
          server_software: safeToString(server.software, '-'),
          server_memory: safeToString(server.memory, '-'),
          server_memory_usage: safeToString(server.memory_usage, '-'),
          disk_space_total: safeToString(storage.disk_total || server.disk_space_total, '-'),
          disk_space_free: safeToString(storage.disk_free || server.disk_space_free, '-'),
          disk_space_used: safeToString(storage.disk_used || server.disk_space_used, '-'),
          cpu_cores: safeToString(server.cpu_cores, '-'),
          environment: safeToString(app.environment || env.environment, '-'),
          timezone: safeToString(app.timezone || env.timezone, '-'),
          locale: safeToString(app.locale || env.locale, '-'),
          debug_mode: app.debug_mode ?? env.debug_mode ?? false,
          cache_driver: safeToString(env.cache_driver, 'file'),
          session_driver: safeToString(env.session_driver, 'file'),
          queue_driver: safeToString(env.queue_driver, 'sync'),
          total_users: safeToNumber(stats.total_users, 0),
          total_products: safeToNumber(stats.total_products, 0),
          total_transactions: safeToNumber(stats.total_transactions, 0),
          memory_limit: safeToString(resources.memory_limit, '-'),
          max_execution_time: safeToString(resources.max_execution_time, '-'),
          upload_max_filesize: safeToString(resources.upload_max_filesize, '-'),
          post_max_size: safeToString(resources.post_max_size, '-'),
        });
      } else {
        toast.error('Gagal memuat informasi sistem');
      }
    } catch (error) {
      console.error('Error fetching system info:', error);
      toast.error('Gagal memuat informasi sistem');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchSystemInfo();
  }, [fetchSystemInfo]);

  if (loading) {
    return (
      <View style={styles.container}>
        <ProfessionalHeader
          title="Info System"
          icon="information-outline"
          showStatus={true}
          showUserInfo={true}
          leftAction={{
            icon: 'arrow-left',
            onPress: () => navigation.goBack(),
          }}
        />
        <View style={styles.loadingContainer}>
          <LoadingSpinner message="Memuat informasi sistem..." />
        </View>
      </View>
    );
  }

  if (!systemInfo) {
    return (
      <View style={styles.container}>
        <ProfessionalHeader
          title="Info System"
          icon="information-outline"
          showStatus={true}
          showUserInfo={true}
          leftAction={{
            icon: 'arrow-left',
            onPress: () => navigation.goBack(),
          }}
        />
        <View style={styles.errorContainer}>
          <MaterialCommunityIcons
            name="alert-circle-outline"
            size={48}
            color={theme.colors.danger[500]}
          />
          <Text style={styles.errorText}>Gagal memuat informasi sistem</Text>
          <Button
            title="Coba Lagi"
            onPress={fetchSystemInfo}
            style={styles.retryButton}
          />
        </View>
      </View>
    );
  }

  const InfoRow = ({ label, value }: { label: string; value: string | number | boolean }) => (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>
        {typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value)}
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <ProfessionalHeader
        title="Info System"
        icon="information-outline"
        showStatus={true}
        showUserInfo={true}
        leftAction={{
          icon: 'arrow-left',
          onPress: () => navigation.goBack(),
        }}
      />

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Informasi System</Text>
          <Text style={styles.sectionDescription}>
            Informasi tentang sistem aplikasi, server, dan database.
          </Text>
        </View>

        {/* Application Info */}
        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="cpu-64-bit" size={20} color={theme.commonColors.textSecondary} />
            <Text style={styles.sectionHeaderText}>Informasi Aplikasi</Text>
          </View>
          <View style={styles.infoGrid}>
            <InfoRow label="Nama Aplikasi" value={systemInfo.app_name} />
            <InfoRow label="Versi Aplikasi" value={systemInfo.app_version} />
            <InfoRow label="Laravel Version" value={systemInfo.laravel_version} />
            <InfoRow label="PHP Version" value={systemInfo.php_version} />
            <InfoRow label="Environment" value={systemInfo.environment} />
            <InfoRow label="Timezone" value={systemInfo.timezone} />
            <InfoRow label="Locale" value={systemInfo.locale} />
            <InfoRow label="Debug Mode" value={systemInfo.debug_mode} />
          </View>
        </Card>

        {/* Server Info */}
        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="server" size={20} color={theme.commonColors.textSecondary} />
            <Text style={styles.sectionHeaderText}>Informasi Server</Text>
          </View>
          <View style={styles.infoGrid}>
            <InfoRow label="Server OS" value={systemInfo.server_os} />
            <InfoRow label="Server Software" value={systemInfo.server_software} />
            <InfoRow label="Memory Usage" value={`${systemInfo.server_memory_usage} / ${systemInfo.server_memory}`} />
            <InfoRow label="Disk Space" value={`${systemInfo.disk_space_used} / ${systemInfo.disk_space_total}`} />
            <InfoRow label="Free Space" value={systemInfo.disk_space_free} />
            <InfoRow label="CPU Cores" value={systemInfo.cpu_cores} />
          </View>
        </Card>

        {/* Database Info */}
        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="database" size={20} color={theme.commonColors.textSecondary} />
            <Text style={styles.sectionHeaderText}>Informasi Database</Text>
          </View>
          <View style={styles.infoGrid}>
            <InfoRow label="Database Type" value={systemInfo.database_type} />
            <InfoRow label="Version" value={systemInfo.database_version} />
            <InfoRow label="Database Name" value={systemInfo.database_name} />
            <InfoRow label="Database Size" value={systemInfo.database_size} />
          </View>
        </Card>

        {/* Statistics */}
        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="chart-line" size={20} color={theme.commonColors.textSecondary} />
            <Text style={styles.sectionHeaderText}>Statistik</Text>
          </View>
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{systemInfo.total_users.toLocaleString('id-ID')}</Text>
              <Text style={styles.statLabel}>Total Users</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: theme.colors.success[50] }]}>
              <Text style={[styles.statValue, { color: theme.colors.success[600] }]}>
                {systemInfo.total_products.toLocaleString('id-ID')}
              </Text>
              <Text style={styles.statLabel}>Total Products</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: theme.colors.purple[50] }]}>
              <Text style={[styles.statValue, { color: theme.colors.purple[600] }]}>
                {systemInfo.total_transactions.toLocaleString('id-ID')}
              </Text>
              <Text style={styles.statLabel}>Total Transactions</Text>
            </View>
          </View>
        </Card>

        {/* System Resources */}
        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="cpu-64-bit" size={20} color={theme.commonColors.textSecondary} />
            <Text style={styles.sectionHeaderText}>System Resources</Text>
          </View>
          <View style={styles.infoGrid}>
            <InfoRow label="Memory Limit" value={systemInfo.memory_limit} />
            <InfoRow label="Max Execution Time" value={`${systemInfo.max_execution_time}s`} />
            <InfoRow label="Upload Max Filesize" value={systemInfo.upload_max_filesize} />
            <InfoRow label="Post Max Size" value={systemInfo.post_max_size} />
            <InfoRow label="Cache Driver" value={systemInfo.cache_driver} />
            <InfoRow label="Session Driver" value={systemInfo.session_driver} />
            <InfoRow label="Queue Driver" value={systemInfo.queue_driver} />
          </View>
        </Card>

        {/* Mobile App Info */}
        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="cellphone" size={20} color={theme.commonColors.textSecondary} />
            <Text style={styles.sectionHeaderText}>Mobile App Info</Text>
          </View>
          <View style={styles.infoGrid}>
            <InfoRow label="App Version" value={Constants.expoConfig?.version || '1.0.0'} />
            <InfoRow label="Platform" value={Constants.platform?.ios ? 'iOS' : 'Android'} />
            <InfoRow label="Device Name" value={Constants.deviceName || '-'} />
          </View>
        </Card>

        <Button
          title="Refresh Data"
          onPress={fetchSystemInfo}
          icon="refresh"
          variant="secondary"
          style={styles.refreshButton}
        />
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: theme.spacing.md,
    fontSize: theme.fontSizes.sm,
    color: theme.commonColors.textSecondary,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.xl,
  },
  errorText: {
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.lg,
    fontSize: theme.fontSizes.base,
    color: theme.commonColors.textSecondary,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: theme.spacing.md,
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
  card: {
    marginBottom: theme.spacing.md,
    padding: theme.spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  sectionHeaderText: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.textPrimary,
    marginLeft: theme.spacing.sm,
  },
  infoGrid: {
    gap: theme.spacing.sm,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: theme.spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: theme.commonColors.borderLight,
  },
  infoLabel: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.textSecondary,
    flex: 1,
  },
  infoValue: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.textPrimary,
    textAlign: 'right',
    flex: 1,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
  },
  statCard: {
    flex: 1,
    padding: theme.spacing.md,
    backgroundColor: theme.colors.primary[50],
    borderRadius: theme.borderRadius.md,
    alignItems: 'center',
  },
  statValue: {
    fontSize: theme.fontSizes['2xl'],
    fontWeight: theme.fontWeights.bold,
    color: theme.colors.primary[600],
    marginBottom: theme.spacing.xs,
  },
  statLabel: {
    fontSize: theme.fontSizes.xs,
    color: theme.commonColors.textSecondary,
    textAlign: 'center',
  },
  refreshButton: {
    marginTop: theme.spacing.md,
  },
});

export default React.memo(SystemInfoScreen);

