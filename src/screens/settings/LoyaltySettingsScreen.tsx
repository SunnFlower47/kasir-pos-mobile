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

interface LoyaltySettingsData {
  loyalty_enabled: boolean;
  loyalty_points_per_rupiah: number;
  loyalty_redeem_rate: number;
  loyalty_level1_name: string;
  loyalty_level2_name: string;
  loyalty_level3_name: string;
  loyalty_level4_name: string;
  loyalty_level1_max: number;
  loyalty_level2_min: number;
  loyalty_level2_max: number;
  loyalty_level3_min: number;
  loyalty_level3_max: number;
  loyalty_level4_min: number;
}

const LoyaltySettingsScreen = () => {
  const navigation = useNavigation<NavigationProp>();
  const toast = useToast();
  const { user } = useAuth();

  const [settings, setSettings] = useState<LoyaltySettingsData>({
    loyalty_enabled: true,
    loyalty_points_per_rupiah: 200,
    loyalty_redeem_rate: 1000,
    loyalty_level1_name: 'Bronze',
    loyalty_level2_name: 'Silver',
    loyalty_level3_name: 'Gold',
    loyalty_level4_name: 'Platinum',
    loyalty_level1_max: 4999,
    loyalty_level2_min: 5000,
    loyalty_level2_max: 24999,
    loyalty_level3_min: 25000,
    loyalty_level3_max: 99999,
    loyalty_level4_min: 100000,
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});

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
          loyalty_enabled: flatSettings.loyalty_enabled === '1' || flatSettings.loyalty_enabled === true || prev.loyalty_enabled,
          loyalty_points_per_rupiah: flatSettings.loyalty_points_per_rupiah ? parseInt(flatSettings.loyalty_points_per_rupiah) : prev.loyalty_points_per_rupiah,
          loyalty_redeem_rate: flatSettings.loyalty_redeem_rate ? parseInt(flatSettings.loyalty_redeem_rate) : prev.loyalty_redeem_rate,
          loyalty_level1_name: flatSettings.loyalty_level1_name || prev.loyalty_level1_name,
          loyalty_level2_name: flatSettings.loyalty_level2_name || prev.loyalty_level2_name,
          loyalty_level3_name: flatSettings.loyalty_level3_name || prev.loyalty_level3_name,
          loyalty_level4_name: flatSettings.loyalty_level4_name || prev.loyalty_level4_name,
          loyalty_level1_max: flatSettings.loyalty_level1_max ? parseInt(flatSettings.loyalty_level1_max) : prev.loyalty_level1_max,
          loyalty_level2_min: flatSettings.loyalty_level2_min ? parseInt(flatSettings.loyalty_level2_min) : prev.loyalty_level2_min,
          loyalty_level2_max: flatSettings.loyalty_level2_max ? parseInt(flatSettings.loyalty_level2_max) : prev.loyalty_level2_max,
          loyalty_level3_min: flatSettings.loyalty_level3_min ? parseInt(flatSettings.loyalty_level3_min) : prev.loyalty_level3_min,
          loyalty_level3_max: flatSettings.loyalty_level3_max ? parseInt(flatSettings.loyalty_level3_max) : prev.loyalty_level3_max,
          loyalty_level4_min: flatSettings.loyalty_level4_min ? parseInt(flatSettings.loyalty_level4_min) : prev.loyalty_level4_min,
        }));
      }
    } catch (error: any) {
      console.error('Error fetching loyalty settings:', error);
      toast.error('Gagal memuat pengaturan loyalty points');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const validateSettings = (): boolean => {
    const errors: Record<string, string> = {};

    if (settings.loyalty_points_per_rupiah <= 0) {
      errors.loyalty_points_per_rupiah = 'Harus lebih besar dari 0';
    }

    if (!settings.loyalty_level1_name.trim()) errors.loyalty_level1_name = 'Nama level tidak boleh kosong';
    if (!settings.loyalty_level2_name.trim()) errors.loyalty_level2_name = 'Nama level tidak boleh kosong';
    if (!settings.loyalty_level3_name.trim()) errors.loyalty_level3_name = 'Nama level tidak boleh kosong';
    if (!settings.loyalty_level4_name.trim()) errors.loyalty_level4_name = 'Nama level tidak boleh kosong';

    if (settings.loyalty_level2_min <= settings.loyalty_level1_max) {
      errors.loyalty_level2_min = `Harus lebih besar dari Level 1 Max (${settings.loyalty_level1_max})`;
    }
    if (settings.loyalty_level2_max <= settings.loyalty_level2_min) {
      errors.loyalty_level2_max = `Harus lebih besar dari Level 2 Min (${settings.loyalty_level2_min})`;
    }
    if (settings.loyalty_level3_min <= settings.loyalty_level2_max) {
      errors.loyalty_level3_min = `Harus lebih besar dari Level 2 Max (${settings.loyalty_level2_max})`;
    }
    if (settings.loyalty_level3_max <= settings.loyalty_level3_min) {
      errors.loyalty_level3_max = `Harus lebih besar dari Level 3 Min (${settings.loyalty_level3_min})`;
    }
    if (settings.loyalty_level4_min <= settings.loyalty_level3_max) {
      errors.loyalty_level4_min = `Harus lebih besar dari Level 3 Max (${settings.loyalty_level3_max})`;
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleInputChange = (key: keyof LoyaltySettingsData, value: any) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    if (validationErrors[key]) {
      setValidationErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[key];
        return newErrors;
      });
    }
  };

  const calculateExamplePoints = (amount: number): number => {
    if (settings.loyalty_points_per_rupiah <= 0) return 0;
    return Math.floor(amount / settings.loyalty_points_per_rupiah);
  };

  const handleSave = async () => {
    // Validasi: Hanya admin yang bisa mengubah settings
    if (user?.role !== 'Super Admin' && user?.role !== 'Admin') {
      Alert.alert(
        'Akses Ditolak',
        'Hanya Admin yang dapat mengubah pengaturan loyalty points. Silakan hubungi administrator untuk mengubah pengaturan ini.',
        [{ text: 'OK' }]
      );
      return;
    }

    if (!validateSettings()) {
      toast.error('Terdapat kesalahan validasi. Silakan periksa form Anda.');
      return;
    }

    setSaving(true);
    try {
      const settingsArray = [
        { key: 'loyalty_enabled', value: settings.loyalty_enabled ? '1' : '0', type: 'boolean' },
        { key: 'loyalty_points_per_rupiah', value: settings.loyalty_points_per_rupiah.toString(), type: 'integer' },
        { key: 'loyalty_redeem_rate', value: settings.loyalty_redeem_rate.toString(), type: 'integer' },
        { key: 'loyalty_level1_name', value: settings.loyalty_level1_name, type: 'string' },
        { key: 'loyalty_level2_name', value: settings.loyalty_level2_name, type: 'string' },
        { key: 'loyalty_level3_name', value: settings.loyalty_level3_name, type: 'string' },
        { key: 'loyalty_level4_name', value: settings.loyalty_level4_name, type: 'string' },
        { key: 'loyalty_level1_max', value: settings.loyalty_level1_max.toString(), type: 'integer' },
        { key: 'loyalty_level2_min', value: settings.loyalty_level2_min.toString(), type: 'integer' },
        { key: 'loyalty_level2_max', value: settings.loyalty_level2_max.toString(), type: 'integer' },
        { key: 'loyalty_level3_min', value: settings.loyalty_level3_min.toString(), type: 'integer' },
        { key: 'loyalty_level3_max', value: settings.loyalty_level3_max.toString(), type: 'integer' },
        { key: 'loyalty_level4_min', value: settings.loyalty_level4_min.toString(), type: 'integer' },
      ];

      const response = await apiService.updateSettings({ settings: settingsArray });

      if (response.success) {
        toast.success('Pengaturan loyalty points berhasil disimpan');
      } else {
        throw new Error(response.message || 'Failed to save settings');
      }
    } catch (error: any) {
      console.error('Error saving loyalty settings:', error);
      
      // Handle 403 Forbidden error
      if (error.response?.status === 403) {
        Alert.alert(
          'Akses Ditolak',
          'Anda tidak memiliki izin untuk mengubah pengaturan loyalty points. Hanya Admin yang dapat mengubah pengaturan ini.',
          [{ text: 'OK' }]
        );
      } else {
        toast.error(error.response?.data?.message || 'Gagal menyimpan pengaturan loyalty points');
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ProfessionalHeader
          title="Loyalty Points"
          icon="star-outline"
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
        title="Loyalty Points"
        icon="star-outline"
        showStatus={true}
        showUserInfo={true}
        leftAction={{
          icon: 'arrow-left',
          onPress: () => navigation.goBack(),
        }}
      />

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Pengaturan Loyalty Points</Text>
          <Text style={styles.sectionDescription}>
            Kelola sistem loyalty points, tingkat level, dan perhitungan points untuk pelanggan.
          </Text>
        </View>

        {/* Enable/Disable Loyalty */}
        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="star" size={20} color={theme.commonColors.textSecondary} />
            <Text style={styles.sectionHeaderText}>Status Sistem</Text>
          </View>

          <View style={styles.switchRow}>
            <Text style={styles.label}>Aktifkan sistem loyalty points</Text>
            <Switch
              value={settings.loyalty_enabled}
              onValueChange={(value) => handleInputChange('loyalty_enabled', value)}
              trackColor={{ false: '#d1d5db', true: theme.colors.primary[300] }}
              thumbColor={settings.loyalty_enabled ? theme.commonColors.primary : '#f3f4f6'}
            />
          </View>
        </Card>

        {/* Points Rate */}
        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="calculator" size={20} color={theme.commonColors.textSecondary} />
            <Text style={styles.sectionHeaderText}>Rate Points</Text>
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Rupiah per 1 Point</Text>
            <TextInput
              style={[
                styles.input,
                validationErrors.loyalty_points_per_rupiah && styles.inputError,
              ]}
              value={settings.loyalty_points_per_rupiah.toString()}
              onChangeText={(value) => handleInputChange('loyalty_points_per_rupiah', parseInt(value) || 200)}
              placeholder="200"
              keyboardType="numeric"
            />
            <Text style={styles.hint}>
              Berapa rupiah harus dibelanjakan untuk mendapatkan 1 point. Contoh: 200 berarti setiap Rp 200 = 1 point.
            </Text>
            {validationErrors.loyalty_points_per_rupiah && (
              <Text style={styles.errorText}>{validationErrors.loyalty_points_per_rupiah}</Text>
            )}
          </View>

          {/* Preview */}
          <Card style={styles.previewCard}>
            <Text style={styles.previewTitle}>Preview Perhitungan Points:</Text>
            <Text style={styles.previewText}>
              Transaksi Rp 10,000 = {calculateExamplePoints(10000).toLocaleString('id-ID')} points
            </Text>
            <Text style={styles.previewText}>
              Transaksi Rp 50,000 = {calculateExamplePoints(50000).toLocaleString('id-ID')} points
            </Text>
            <Text style={styles.previewText}>
              Transaksi Rp 100,000 = {calculateExamplePoints(100000).toLocaleString('id-ID')} points
            </Text>
          </Card>
        </Card>

        {/* Custom Level Names */}
        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="star-outline" size={20} color={theme.commonColors.textSecondary} />
            <Text style={styles.sectionHeaderText}>Nama Level (Customizable)</Text>
          </View>

          <View style={styles.formRow}>
            <View style={styles.formGroup}>
              <Text style={styles.label}>Level 1 (Terendah)</Text>
              <TextInput
                style={[
                  styles.input,
                  validationErrors.loyalty_level1_name && styles.inputError,
                ]}
                value={settings.loyalty_level1_name}
                onChangeText={(value) => handleInputChange('loyalty_level1_name', value)}
                placeholder="Bronze"
              />
              {validationErrors.loyalty_level1_name && (
                <Text style={styles.errorText}>{validationErrors.loyalty_level1_name}</Text>
              )}
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Level 2</Text>
              <TextInput
                style={[
                  styles.input,
                  validationErrors.loyalty_level2_name && styles.inputError,
                ]}
                value={settings.loyalty_level2_name}
                onChangeText={(value) => handleInputChange('loyalty_level2_name', value)}
                placeholder="Silver"
              />
              {validationErrors.loyalty_level2_name && (
                <Text style={styles.errorText}>{validationErrors.loyalty_level2_name}</Text>
              )}
            </View>
          </View>

          <View style={styles.formRow}>
            <View style={styles.formGroup}>
              <Text style={styles.label}>Level 3</Text>
              <TextInput
                style={[
                  styles.input,
                  validationErrors.loyalty_level3_name && styles.inputError,
                ]}
                value={settings.loyalty_level3_name}
                onChangeText={(value) => handleInputChange('loyalty_level3_name', value)}
                placeholder="Gold"
              />
              {validationErrors.loyalty_level3_name && (
                <Text style={styles.errorText}>{validationErrors.loyalty_level3_name}</Text>
              )}
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Level 4 (Tertinggi)</Text>
              <TextInput
                style={[
                  styles.input,
                  validationErrors.loyalty_level4_name && styles.inputError,
                ]}
                value={settings.loyalty_level4_name}
                onChangeText={(value) => handleInputChange('loyalty_level4_name', value)}
                placeholder="Platinum"
              />
              {validationErrors.loyalty_level4_name && (
                <Text style={styles.errorText}>{validationErrors.loyalty_level4_name}</Text>
              )}
            </View>
          </View>
        </Card>

        {/* Range Points per Level */}
        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="calculator" size={20} color={theme.commonColors.textSecondary} />
            <Text style={styles.sectionHeaderText}>Range Points per Level</Text>
          </View>

          {/* Level 1 */}
          <View style={styles.levelCard}>
            <Text style={styles.levelTitle}>
              {settings.loyalty_level1_name} (Level 1)
            </Text>
            <View style={styles.formRow}>
              <View style={styles.formGroup}>
                <Text style={styles.label}>Points Maximum</Text>
                <TextInput
                  style={[
                    styles.input,
                    validationErrors.loyalty_level1_max && styles.inputError,
                  ]}
                  value={settings.loyalty_level1_max.toString()}
                  onChangeText={(value) => handleInputChange('loyalty_level1_max', parseInt(value) || 0)}
                  keyboardType="numeric"
                />
                <Text style={styles.hint}>Level 1 selalu dimulai dari 0</Text>
                {validationErrors.loyalty_level1_max && (
                  <Text style={styles.errorText}>{validationErrors.loyalty_level1_max}</Text>
                )}
              </View>
            </View>
          </View>

          {/* Level 2 */}
          <View style={styles.levelCard}>
            <Text style={styles.levelTitle}>
              {settings.loyalty_level2_name} (Level 2)
            </Text>
            <View style={styles.formRow}>
              <View style={styles.formGroup}>
                <Text style={styles.label}>Points Minimum</Text>
                <TextInput
                  style={[
                    styles.input,
                    validationErrors.loyalty_level2_min && styles.inputError,
                  ]}
                  value={settings.loyalty_level2_min.toString()}
                  onChangeText={(value) => handleInputChange('loyalty_level2_min', parseInt(value) || 0)}
                  keyboardType="numeric"
                />
                {validationErrors.loyalty_level2_min && (
                  <Text style={styles.errorText}>{validationErrors.loyalty_level2_min}</Text>
                )}
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Points Maximum</Text>
                <TextInput
                  style={[
                    styles.input,
                    validationErrors.loyalty_level2_max && styles.inputError,
                  ]}
                  value={settings.loyalty_level2_max.toString()}
                  onChangeText={(value) => handleInputChange('loyalty_level2_max', parseInt(value) || 0)}
                  keyboardType="numeric"
                />
                {validationErrors.loyalty_level2_max && (
                  <Text style={styles.errorText}>{validationErrors.loyalty_level2_max}</Text>
                )}
              </View>
            </View>
          </View>

          {/* Level 3 */}
          <View style={styles.levelCard}>
            <Text style={styles.levelTitle}>
              {settings.loyalty_level3_name} (Level 3)
            </Text>
            <View style={styles.formRow}>
              <View style={styles.formGroup}>
                <Text style={styles.label}>Points Minimum</Text>
                <TextInput
                  style={[
                    styles.input,
                    validationErrors.loyalty_level3_min && styles.inputError,
                  ]}
                  value={settings.loyalty_level3_min.toString()}
                  onChangeText={(value) => handleInputChange('loyalty_level3_min', parseInt(value) || 0)}
                  keyboardType="numeric"
                />
                {validationErrors.loyalty_level3_min && (
                  <Text style={styles.errorText}>{validationErrors.loyalty_level3_min}</Text>
                )}
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Points Maximum</Text>
                <TextInput
                  style={[
                    styles.input,
                    validationErrors.loyalty_level3_max && styles.inputError,
                  ]}
                  value={settings.loyalty_level3_max.toString()}
                  onChangeText={(value) => handleInputChange('loyalty_level3_max', parseInt(value) || 0)}
                  keyboardType="numeric"
                />
                {validationErrors.loyalty_level3_max && (
                  <Text style={styles.errorText}>{validationErrors.loyalty_level3_max}</Text>
                )}
              </View>
            </View>
          </View>

          {/* Level 4 */}
          <View style={styles.levelCard}>
            <Text style={styles.levelTitle}>
              {settings.loyalty_level4_name} (Level 4)
            </Text>
            <View style={styles.formRow}>
              <View style={styles.formGroup}>
                <Text style={styles.label}>Points Minimum</Text>
                <TextInput
                  style={[
                    styles.input,
                    validationErrors.loyalty_level4_min && styles.inputError,
                  ]}
                  value={settings.loyalty_level4_min.toString()}
                  onChangeText={(value) => handleInputChange('loyalty_level4_min', parseInt(value) || 0)}
                  keyboardType="numeric"
                />
                <Text style={styles.hint}>Level 4 tidak memiliki batas maksimum</Text>
                {validationErrors.loyalty_level4_min && (
                  <Text style={styles.errorText}>{validationErrors.loyalty_level4_min}</Text>
                )}
              </View>
            </View>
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
  inputError: {
    borderColor: '#ef4444',
  },
  errorText: {
    fontSize: theme.fontSizes.xs,
    color: '#ef4444',
    marginTop: theme.spacing.xs / 2,
  },
  formRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  formGroup: {
    flex: 1,
    marginBottom: theme.spacing.md,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  previewCard: {
    marginTop: theme.spacing.md,
    padding: theme.spacing.md,
    backgroundColor: theme.colors.primary[50],
    borderWidth: 1,
    borderColor: theme.colors.primary[200],
  },
  previewTitle: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.medium,
    color: theme.colors.primary[900],
    marginBottom: theme.spacing.sm,
  },
  previewText: {
    fontSize: theme.fontSizes.sm,
    color: theme.colors.primary[800],
    marginBottom: theme.spacing.xs / 2,
  },
  levelCard: {
    marginBottom: theme.spacing.md,
    padding: theme.spacing.md,
    backgroundColor: '#f9fafb',
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.commonColors.borderLight,
  },
  levelTitle: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.textPrimary,
    marginBottom: theme.spacing.sm,
  },
  saveButton: {
    marginTop: theme.spacing.md,
  },
});

export default React.memo(LoyaltySettingsScreen);


 