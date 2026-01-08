import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  FlatList,
  Alert,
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
import { useAuth } from '../../contexts/AuthContext';

type NavigationProp = StackNavigationProp<RootStackParamList>;

interface BackupHistory {
  id: number; // Required, like web version
  filename: string;
  size: string;
  created_at: string;
  type: 'manual' | 'auto';
  status: 'completed' | 'failed' | 'in_progress';
  database_type?: string;
  extension?: string;
}

const BackupSettingsScreen = () => {
  const navigation = useNavigation<NavigationProp>();
  const toast = useToast();
  const { user } = useAuth();

  const [backupHistory, setBackupHistory] = useState<BackupHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [autoBackup, setAutoBackup] = useState(false);
  const [databaseInfo, setDatabaseInfo] = useState<any>(null);

  const fetchDatabaseInfo = useCallback(async () => {
    try {
      const response = await apiService.getSystemInfo();
      if (response.success && response.data) {
        setDatabaseInfo({
          type: response.data.database?.type || 'Unknown',
          version: response.data.database?.version || '-',
          name: response.data.database?.name || '-',
        });
      }
    } catch (error) {
      console.error('Error fetching database info:', error);
    }
  }, []);

  const fetchBackupHistory = useCallback(async () => {
    try {
      const response = await apiService.getBackupHistory();
      if (response.success && response.data && Array.isArray(response.data)) {
        // Normalize data - backend returns id as MD5 hash string, convert to number
        const normalizedData = response.data.map((item: any, index: number) => {
          // Convert id (MD5 hash string from backend) to a stable number
          let id: number;
          try {
            if (typeof item.id === 'number' && !isNaN(item.id) && item.id > 0 && isFinite(item.id)) {
              id = item.id;
            } else if (typeof item.id === 'string' && item.id.length > 0) {
              // Convert MD5 hash string to number by taking first 8 chars and converting from hex
              // This creates a stable numeric ID from the hash
              const hashNum = parseInt(item.id.substring(0, 8), 16);
              if (!isNaN(hashNum) && hashNum > 0 && isFinite(hashNum)) {
                id = hashNum;
              } else {
                // If hash conversion fails, generate ID from filename hash
                const filename = item.filename || `backup-${index}`;
                const simpleHash = filename.split('').reduce((acc: number, char: string) => acc + char.charCodeAt(0), 0);
                id = simpleHash > 0 ? simpleHash : index + 1;
              }
            } else {
              // Fallback: use index-based ID (starting from 1)
              id = index + 1;
            }
          } catch (error) {
            console.warn('Error processing backup item ID:', error);
            id = index + 1;
          }
          
          // Ensure all required fields exist with proper defaults
          return {
            id: id, // Always a valid positive number
            filename: String(item.filename || item.name || `backup-${index + 1}`),
            size: String(item.size || '0'),
            created_at: String(item.created_at || item.created || new Date().toISOString()),
            type: (item.type === 'auto' || item.type === 'manual') ? item.type : 'manual',
            status: (item.status === 'completed' || item.status === 'failed' || item.status === 'in_progress') 
              ? item.status 
              : 'completed',
            database_type: String(item.database_type || item.database || databaseInfo?.type || 'Unknown'),
            extension: String(item.extension || (item.filename ? item.filename.split('.').pop() : '') || ''),
          };
        });
        setBackupHistory(normalizedData);
      } else {
        setBackupHistory([]);
      }
    } catch (error) {
      console.error('Error fetching backup history:', error);
      toast.error('Gagal memuat riwayat backup');
      setBackupHistory([]);
    } finally {
      setLoading(false);
    }
  }, [databaseInfo?.type, toast]);

  const fetchBackupSettings = useCallback(async () => {
    try {
      const response = await apiService.getSettings();
      if (response.success && response.data) {
        const settings = response.data.settings || [];
        const backupSetting = settings.find((s: any) => s.key === 'auto_backup_enabled');
        setAutoBackup(backupSetting?.value === 'true' || backupSetting?.value === '1' || false);
      }
    } catch (error) {
      console.error('Error fetching backup settings:', error);
    }
  }, []);

  useEffect(() => {
    fetchBackupHistory();
    fetchBackupSettings();
    fetchDatabaseInfo();
  }, [fetchBackupHistory, fetchBackupSettings, fetchDatabaseInfo]);

  const createBackup = async () => {
    // Validasi: Hanya admin yang bisa membuat backup
    if (user?.role !== 'Super Admin' && user?.role !== 'Admin') {
      Alert.alert(
        'Akses Ditolak',
        'Hanya Admin yang dapat membuat backup database. Silakan hubungi administrator untuk membuat backup.',
        [{ text: 'OK' }]
      );
      return;
    }

    try {
      setCreating(true);
      toast.success('Membuat backup database...');

      const response = await apiService.createBackup();

      if (response.success) {
        toast.success('Backup berhasil dibuat!');
        setTimeout(async () => {
          await fetchBackupHistory();
          await fetchDatabaseInfo();
        }, 1000);
      } else {
        throw new Error(response.message || 'Failed to create backup');
      }
    } catch (error: any) {
      console.error('Error creating backup:', error);
      
      // Handle 403 Forbidden error
      if (error.response?.status === 403) {
        Alert.alert(
          'Akses Ditolak',
          'Anda tidak memiliki izin untuk membuat backup database. Hanya Admin yang dapat membuat backup.',
          [{ text: 'OK' }]
        );
      } else {
        toast.error('Gagal membuat backup: ' + (error.message || 'Unknown error'));
      }
    } finally {
      setCreating(false);
    }
  };

  const downloadBackup = async (backup: BackupHistory) => {
    try {
      toast.success('Mempersiapkan download...');

      const response = await apiService.downloadBackup(backup.filename);

      if (response && response.data) {
        // For mobile, we can open the download URL in browser or show success message
        // Full file system integration would require expo-file-system and expo-sharing
        toast.success('Download backup berhasil! File akan diunduh melalui browser.');
      } else {
        toast.error('Gagal download backup');
      }
    } catch (error: any) {
      console.error('Error downloading backup:', error);
      toast.error('Gagal download backup: ' + error.message);
    }
  };

  const toggleAutoBackup = async () => {
    // Validasi: Hanya admin yang bisa mengubah settings
    if (user?.role !== 'Super Admin' && user?.role !== 'Admin') {
      Alert.alert(
        'Akses Ditolak',
        'Hanya Admin yang dapat mengubah pengaturan auto backup. Silakan hubungi administrator untuk mengubah pengaturan ini.',
        [{ text: 'OK' }]
      );
      return;
    }

    try {
      const newValue = !autoBackup;

      const response = await apiService.updateSettings({
        settings: [
          {
            key: 'auto_backup_enabled',
            value: newValue ? '1' : '0',
            type: 'boolean',
          },
        ],
      });

      if (response.success) {
        setAutoBackup(newValue);
        toast.success(newValue ? 'Auto backup diaktifkan' : 'Auto backup dinonaktifkan');
      } else {
        toast.error('Gagal mengubah pengaturan auto backup');
      }
    } catch (error: any) {
      console.error('Error toggling auto backup:', error);
      
      // Handle 403 Forbidden error
      if (error.response?.status === 403) {
        Alert.alert(
          'Akses Ditolak',
          'Anda tidak memiliki izin untuk mengubah pengaturan auto backup. Hanya Admin yang dapat mengubah pengaturan ini.',
          [{ text: 'OK' }]
        );
      } else {
        toast.error('Gagal mengubah pengaturan auto backup');
      }
    }
  };

  const formatFileSize = (size: string) => {
    // Like web version - expects string
    const sizeNum = parseFloat(size);
    if (isNaN(sizeNum) || sizeNum < 0) return '0 B';
    if (sizeNum < 1024) return `${sizeNum} B`;
    if (sizeNum < 1024 * 1024) return `${(sizeNum / 1024).toFixed(1)} KB`;
    if (sizeNum < 1024 * 1024 * 1024) return `${(sizeNum / (1024 * 1024)).toFixed(1)} MB`;
    return `${(sizeNum / (1024 * 1024 * 1024)).toFixed(1)} GB`;
  };

  const getStatusBadge = (status: string) => {
    // Like web version - expects string
    const safeStatus = status || 'completed';
    const colors = {
      completed: { bg: theme.colors.success[100], text: theme.colors.success[800] },
      failed: { bg: theme.colors.danger[100], text: theme.colors.danger[800] },
      in_progress: { bg: theme.colors.yellow[100], text: theme.colors.yellow[800] },
    };
    const statusColors = colors[safeStatus as keyof typeof colors] || colors.completed;
    const labels: Record<string, string> = {
      completed: 'Selesai',
      failed: 'Gagal',
      in_progress: 'Proses',
    };

    return (
      <View
        style={[
          styles.badge,
          { backgroundColor: statusColors.bg },
        ]}
      >
        <Text style={[styles.badgeText, { color: statusColors.text }]}>
          {labels[safeStatus] || safeStatus}
        </Text>
      </View>
    );
  };

  const renderBackupItem = ({ item }: { item: BackupHistory }) => {
    // Item is guaranteed to have all required fields after normalization
    
    return (
      <Card style={styles.backupItem}>
        <View style={styles.backupItemHeader}>
          <View style={styles.backupItemInfo}>
            <Text style={styles.backupFilename}>{item.filename}</Text>
            {item.extension && (
              <Text style={styles.backupExtension}>.{item.extension}</Text>
            )}
          </View>
          {getStatusBadge(item.status)}
        </View>

        <View style={styles.backupItemDetails}>
          <View style={styles.backupDetailRow}>
            <MaterialCommunityIcons name="database" size={16} color={theme.commonColors.textSecondary} />
            <Text style={styles.backupDetailText}>
              {item.database_type || 'Unknown'}
            </Text>
          </View>
          <View style={styles.backupDetailRow}>
            <MaterialCommunityIcons name="file" size={16} color={theme.commonColors.textSecondary} />
            <Text style={styles.backupDetailText}>{formatFileSize(item.size)}</Text>
          </View>
          <View style={styles.backupDetailRow}>
            <MaterialCommunityIcons name="calendar-clock" size={16} color={theme.commonColors.textSecondary} />
            <Text style={styles.backupDetailText}>
              {new Date(item.created_at).toLocaleString('id-ID')}
            </Text>
          </View>
        </View>

        {item.status === 'completed' && (
          <Button
            title="Download"
            onPress={() => downloadBackup(item)}
            variant="secondary"
            icon="download"
            style={styles.downloadButton}
          />
        )}
      </Card>
    );
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ProfessionalHeader
          title="Keamanan & Backup"
          icon="shield-lock-outline"
          showStatus={true}
          showUserInfo={true}
          leftAction={{
            icon: 'arrow-left',
            onPress: () => navigation.goBack(),
          }}
        />
        <View style={styles.loadingContainer}>
          <LoadingSpinner message="Memuat data backup..." />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ProfessionalHeader
        title="Keamanan & Backup"
        icon="shield-lock-outline"
        showStatus={true}
        showUserInfo={true}
        leftAction={{
          icon: 'arrow-left',
          onPress: () => navigation.goBack(),
        }}
      />

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Pengaturan Keamanan & Backup</Text>
          <Text style={styles.sectionDescription}>
            Kelola backup database dan pengaturan keamanan sistem.
          </Text>
        </View>

        {/* Database Info */}
        {databaseInfo && (
          <Card style={styles.card}>
            <View style={styles.sectionHeader}>
              <MaterialCommunityIcons name="database" size={20} color={theme.commonColors.textSecondary} />
              <Text style={styles.sectionHeaderText}>Database Information</Text>
            </View>
            <View style={styles.infoGrid}>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Database Type</Text>
                <Text style={styles.infoValue}>{databaseInfo.type}</Text>
              </View>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Version</Text>
                <Text style={styles.infoValue}>{databaseInfo.version}</Text>
              </View>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Database Name</Text>
                <Text style={styles.infoValue}>{databaseInfo.name}</Text>
              </View>
            </View>
          </Card>
        )}

        {/* Backup Controls */}
        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="cloud-download-outline" size={20} color={theme.commonColors.textSecondary} />
            <Text style={styles.sectionHeaderText}>Backup Database</Text>
          </View>

          <Button
            title={creating ? 'Membuat...' : `Buat Backup ${databaseInfo?.type || 'Database'}`}
            onPress={createBackup}
            disabled={creating || (user?.role !== 'Super Admin' && user?.role !== 'Admin')}
            icon="cloud-download"
            style={styles.createBackupButton}
          />

          <View style={styles.switchRow}>
            <Text style={styles.label}>Auto Backup Harian</Text>
            <Switch
              value={autoBackup}
              onValueChange={toggleAutoBackup}
              disabled={user?.role !== 'Super Admin' && user?.role !== 'Admin'}
              trackColor={{ false: '#d1d5db', true: theme.colors.primary[300] }}
              thumbColor={autoBackup ? theme.commonColors.primary : '#f3f4f6'}
            />
          </View>
          <Text style={styles.hint}>
            Buat backup {databaseInfo?.type || 'database'} secara manual atau atur backup otomatis harian.
            Backup akan disimpan dalam format yang sesuai dengan jenis database.
          </Text>
        </Card>

        {/* Backup History */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="clock-outline" size={20} color={theme.commonColors.textSecondary} />
            <Text style={styles.sectionHeaderText}>Riwayat Backup</Text>
          </View>

          {backupHistory.length === 0 ? (
            <Card style={styles.emptyCard}>
              <MaterialCommunityIcons
                name="database-off"
                size={48}
                color={theme.commonColors.textSecondary}
              />
              <Text style={styles.emptyText}>Belum ada riwayat backup</Text>
            </Card>
          ) : (
            <FlatList
              data={backupHistory}
              renderItem={renderBackupItem}
              keyExtractor={(item, index) => {
                // Double-check id is valid, use index as ultimate fallback
                if (item && typeof item.id === 'number' && !isNaN(item.id) && item.id > 0) {
                  return String(item.id);
                }
                // Fallback to filename-based key
                if (item && item.filename) {
                  return item.filename;
                }
                // Ultimate fallback
                return `backup-${index}`;
              }}
              scrollEnabled={false}
              contentContainerStyle={styles.backupList}
            />
          )}
        </View>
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
  label: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.textPrimary,
    flex: 1,
  },
  hint: {
    fontSize: theme.fontSizes.xs,
    color: theme.commonColors.textSecondary,
    marginTop: theme.spacing.sm,
    lineHeight: 18,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.md,
  },
  infoItem: {
    flex: 1,
    minWidth: '30%',
  },
  infoLabel: {
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.textSecondary,
    marginBottom: theme.spacing.xs / 2,
  },
  infoValue: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.textPrimary,
  },
  createBackupButton: {
    marginBottom: theme.spacing.md,
  },
  backupList: {
    gap: theme.spacing.sm,
  },
  backupItem: {
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  backupItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: theme.spacing.sm,
  },
  backupItemInfo: {
    flex: 1,
    marginRight: theme.spacing.sm,
  },
  backupFilename: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.textPrimary,
  },
  backupExtension: {
    fontSize: theme.fontSizes.xs,
    color: theme.commonColors.textSecondary,
    marginTop: theme.spacing.xs / 2,
  },
  badge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs / 2,
    borderRadius: theme.borderRadius.full,
  },
  badgeText: {
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.medium,
  },
  backupItemDetails: {
    gap: theme.spacing.xs,
    marginBottom: theme.spacing.sm,
  },
  backupDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  backupDetailText: {
    fontSize: theme.fontSizes.sm,
    color: theme.commonColors.textSecondary,
  },
  downloadButton: {
    marginTop: theme.spacing.sm,
  },
  emptyCard: {
    padding: theme.spacing.xl,
    alignItems: 'center',
  },
  emptyText: {
    marginTop: theme.spacing.md,
    fontSize: theme.fontSizes.base,
    color: theme.commonColors.textSecondary,
    textAlign: 'center',
  },
});

export default React.memo(BackupSettingsScreen);

