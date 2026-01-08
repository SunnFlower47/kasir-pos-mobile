import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Switch,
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
import { Alert } from 'react-native';

type NavigationProp = StackNavigationProp<RootStackParamList>;

interface RefundSettingsData {
  refund_enabled: boolean;
  refund_days_limit: number;
  refund_allow_same_day_only_for_cashier: boolean;
}

const RefundSettingsScreen = () => {
  const navigation = useNavigation<NavigationProp>();
  const toast = useToast();
  const { user } = useAuth();

  const [settings, setSettings] = useState<RefundSettingsData>({
    refund_enabled: true,
    refund_days_limit: 7,
    refund_allow_same_day_only_for_cashier: true,
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const flattenSettings = (data: any) => {
    const flattened: any = {};
    Object.values(data).forEach((group: any) => {
      if (Array.isArray(group)) {
        group.forEach((setting: any) => {
          flattened[setting.key] = setting.value;
        });
      }
    });
    return flattened;
  };

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    try {
      const response = await apiService.getSettings();
      if (response.success && response.data) {
        const flatSettings: any = flattenSettings(response.data);

        setSettings((prev) => ({
          ...prev,
          refund_enabled: flatSettings.refund_enabled === '1' || flatSettings.refund_enabled === true || prev.refund_enabled,
          refund_days_limit: flatSettings.refund_days_limit ? parseInt(flatSettings.refund_days_limit) : prev.refund_days_limit,
          refund_allow_same_day_only_for_cashier: flatSettings.refund_allow_same_day_only_for_cashier === '1' || flatSettings.refund_allow_same_day_only_for_cashier === true || prev.refund_allow_same_day_only_for_cashier,
        }));
      }
    } catch (error: any) {
      console.error('Error fetching refund settings:', error);
      toast.error('Gagal memuat pengaturan refund');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const handleInputChange = (key: keyof RefundSettingsData, value: any) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    // Validasi: Hanya admin yang bisa mengubah settings
    if (user?.role !== 'Super Admin' && user?.role !== 'Admin') {
      Alert.alert(
        'Akses Ditolak',
        'Hanya Admin yang dapat mengubah pengaturan refund. Silakan hubungi administrator untuk mengubah pengaturan ini.',
        [{ text: 'OK' }]
      );
      return;
    }

    setSaving(true);
    try {
      const settingsArray = [
        { key: 'refund_enabled', value: settings.refund_enabled ? '1' : '0', type: 'boolean' },
        { key: 'refund_days_limit', value: settings.refund_days_limit.toString(), type: 'integer' },
        { key: 'refund_allow_same_day_only_for_cashier', value: settings.refund_allow_same_day_only_for_cashier ? '1' : '0', type: 'boolean' },
      ];

      const response = await apiService.updateSettings({ settings: settingsArray });

      if (response.success) {
        toast.success('Pengaturan refund berhasil disimpan');
      } else {
        throw new Error(response.message || 'Failed to save settings');
      }
    } catch (error: any) {
      console.error('Error saving refund settings:', error);
      
      // Handle 403 Forbidden error
      if (error.response?.status === 403) {
        Alert.alert(
          'Akses Ditolak',
          'Anda tidak memiliki izin untuk mengubah pengaturan refund. Hanya Admin yang dapat mengubah pengaturan ini.',
          [{ text: 'OK' }]
        );
      } else {
        toast.error(error.response?.data?.message || 'Gagal menyimpan pengaturan refund');
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ProfessionalHeader
          title="Pengaturan Refund"
          icon="refresh"
          showStatus={true}
          showUserInfo={true}
          leftAction={{
            icon: 'arrow-left',
            onPress: () => navigation.goBack(),
          }}
        />
        <View style={styles.loadingContainer}>
          <LoadingSpinner message="Memuat pengaturan..." />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ProfessionalHeader
        title="Pengaturan Refund"
        icon="refresh"
        showStatus={true}
        showUserInfo={true}
        leftAction={{
          icon: 'arrow-left',
          onPress: () => navigation.goBack(),
        }}
      />

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Pengaturan Refund</Text>
          <Text style={styles.sectionDescription}>
            Kelola pengaturan refund transaksi, termasuk batasan waktu dan role-based access.
          </Text>
        </View>

        {/* Enable/Disable Refund */}
        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="refresh" size={20} color={theme.commonColors.textSecondary} />
            <Text style={styles.sectionHeaderText}>Aktifkan Refund</Text>
          </View>

          <View style={styles.switchRow}>
            <Text style={styles.label}>Aktifkan fitur refund transaksi</Text>
            <Switch
              value={settings.refund_enabled}
              onValueChange={(value) => handleInputChange('refund_enabled', value)}
              trackColor={{ false: '#d1d5db', true: theme.colors.primary[300] }}
              thumbColor={settings.refund_enabled ? theme.commonColors.primary : '#f3f4f6'}
            />
          </View>
          <Text style={styles.hint}>
            Jika dinonaktifkan, semua user tidak dapat melakukan refund transaksi.
          </Text>
        </Card>

        {/* Refund Time Limit for Admin/Manager */}
        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="clock-outline" size={20} color={theme.commonColors.textSecondary} />
            <Text style={styles.sectionHeaderText}>Batasan Waktu Refund (Admin/Manager)</Text>
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Batasan Hari untuk Refund</Text>
            <TextInput
              style={styles.input}
              value={settings.refund_days_limit.toString()}
              onChangeText={(value) => handleInputChange('refund_days_limit', parseInt(value) || 0)}
              placeholder="7"
              keyboardType="numeric"
            />
            <Text style={styles.hint}>
              Setel jumlah hari maksimal untuk melakukan refund setelah transaksi dibuat.
              {'\n'}0 = Tanpa batasan (Admin/Manager bisa refund kapan saja)
              {'\n'}7 = 7 hari setelah transaksi dibuat
            </Text>
          </View>
        </Card>

        {/* Cashier Restriction */}
        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="shield-lock-outline" size={20} color={theme.commonColors.textSecondary} />
            <Text style={styles.sectionHeaderText}>Batasan untuk Kasir</Text>
          </View>

          <View style={styles.switchRow}>
            <Text style={styles.label}>Kasir hanya bisa refund transaksi hari ini</Text>
            <Switch
              value={settings.refund_allow_same_day_only_for_cashier}
              onValueChange={(value) => handleInputChange('refund_allow_same_day_only_for_cashier', value)}
              trackColor={{ false: '#d1d5db', true: theme.colors.primary[300] }}
              thumbColor={settings.refund_allow_same_day_only_for_cashier ? theme.commonColors.primary : '#f3f4f6'}
            />
          </View>
          <Text style={styles.hint}>
            Jika diaktifkan, user dengan role Cashier hanya dapat melakukan refund untuk transaksi yang dibuat pada hari yang sama.
            {'\n'}Admin dan Manager tetap mengikuti batasan waktu di atas.
          </Text>
        </Card>

        {/* Information Box */}
        <Card style={styles.infoCard}>
          <MaterialCommunityIcons name="information-outline" size={20} color={theme.colors.primary[600]} />
          <View style={styles.infoContent}>
            <Text style={styles.infoTitle}>Informasi Penting:</Text>
            <Text style={styles.infoText}>• Refund akan mengembalikan stock produk ke gudang</Text>
            <Text style={styles.infoText}>• Loyalty points yang diberikan akan dikurangi otomatis</Text>
            <Text style={styles.infoText}>• Transaksi yang sudah di-refund tidak dapat di-refund lagi</Text>
            <Text style={styles.infoText}>• Batasan waktu dihitung sejak tanggal transaksi dibuat</Text>
          </View>
        </Card>

        <Button
          title={saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
          onPress={handleSave}
          disabled={saving || (user?.role !== 'Super Admin' && user?.role !== 'Admin')}
          style={styles.saveButton}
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
    marginBottom: theme.spacing.xs,
    flex: 1,
  },
  hint: {
    fontSize: theme.fontSizes.xs,
    color: theme.commonColors.textSecondary,
    marginTop: theme.spacing.xs,
    lineHeight: 18,
  },
  input: {
    borderWidth: 1,
    borderColor: theme.commonColors.borderLight,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.sm,
    fontSize: theme.fontSizes.base,
    color: theme.commonColors.textPrimary,
    backgroundColor: '#fff',
  },
  formGroup: {
    marginBottom: theme.spacing.md,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  infoCard: {
    marginBottom: theme.spacing.md,
    padding: theme.spacing.md,
    backgroundColor: theme.colors.primary[50],
    borderWidth: 1,
    borderColor: theme.colors.primary[200],
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  infoContent: {
    flex: 1,
    marginLeft: theme.spacing.sm,
  },
  infoTitle: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold,
    color: theme.colors.primary[900],
    marginBottom: theme.spacing.xs,
  },
  infoText: {
    fontSize: theme.fontSizes.sm,
    color: theme.colors.primary[800],
    marginBottom: theme.spacing.xs / 2,
  },
  saveButton: {
    marginTop: theme.spacing.md,
  },
});

export default React.memo(RefundSettingsScreen);

