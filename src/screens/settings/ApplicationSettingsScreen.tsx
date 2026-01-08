import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Switch,
  Image,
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

interface ApplicationSettingsData {
  app_name: string;
  app_logo: string | null;
  receipt_header: string;
  receipt_footer: string;
  company_name: string;
  tax_enabled: boolean;
  tax_name: string;
  tax_rate: number;
  currency_symbol: string;
  currency_position: 'before' | 'after';
  decimal_places: number;
}

const ApplicationSettingsScreen = () => {
  const navigation = useNavigation<NavigationProp>();
  const toast = useToast();
  const { user } = useAuth();

  const [settings, setSettings] = useState<ApplicationSettingsData>({
    app_name: 'Kasir POS',
    app_logo: null,
    receipt_header: '',
    receipt_footer: 'Terima kasih atas kunjungan Anda!',
    company_name: '',
    tax_enabled: false,
    tax_name: 'PPN',
    tax_rate: 11,
    currency_symbol: 'Rp',
    currency_position: 'before',
    decimal_places: 0,
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [appLogoPreview, setAppLogoPreview] = useState<string | null>(null);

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
          app_name: flatSettings.app_name || prev.app_name,
          app_logo: flatSettings.app_logo || null,
          receipt_header: flatSettings.receipt_header || prev.receipt_header,
          receipt_footer: flatSettings.receipt_footer || prev.receipt_footer,
          company_name: flatSettings.company_name || prev.company_name,
          tax_enabled: flatSettings.tax_enabled === '1' || flatSettings.tax_enabled === true || prev.tax_enabled,
          tax_name: flatSettings.tax_name || prev.tax_name,
          tax_rate: flatSettings.tax_rate ? parseFloat(flatSettings.tax_rate) : prev.tax_rate,
          currency_symbol: flatSettings.currency_symbol || prev.currency_symbol,
          currency_position: (flatSettings.currency_position as 'before' | 'after') || prev.currency_position,
          decimal_places: flatSettings.decimal_places ? parseInt(flatSettings.decimal_places) : prev.decimal_places,
        }));

        if (flatSettings.app_logo) {
          const logoPath = flatSettings.app_logo;
          if (!logoPath.startsWith('data:image/') && !logoPath.startsWith('http')) {
            const baseUrl = process.env.EXPO_PUBLIC_API_URL?.replace('/api/v1', '') || 'https://kasir-pos-api.sunnflower.site';
            setAppLogoPreview(`${baseUrl}/storage/${logoPath}`);
          } else {
            setAppLogoPreview(logoPath);
          }
        }
      }
    } catch (error: any) {
      console.error('Error fetching settings:', error);
      toast.error('Gagal memuat pengaturan aplikasi');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const handleInputChange = (key: keyof ApplicationSettingsData, value: any) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const handlePickImage = async () => {
    // Try to load ImagePicker dynamically using dynamic import
    let ImagePicker: any = null;
    try {
      // Use dynamic import to prevent Metro from statically analyzing this
      const imagePickerModule = await import('expo-image-picker');
      ImagePicker = imagePickerModule.default || imagePickerModule;
    } catch (e: any) {
      console.warn('ImagePicker not available:', e?.message || 'Unknown error');
      // Continue to show alert below
    }

    if (!ImagePicker || typeof ImagePicker?.requestMediaLibraryPermissionsAsync !== 'function') {
      Alert.alert(
        'Development Build Required',
        'Fitur upload gambar memerlukan development build. Silakan build aplikasi dengan perintah:\n\nnpm run build:dev:android\n\natau gunakan Expo Dev Client.',
        [{ text: 'OK' }]
      );
      return;
    }

    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'We need permission to access your photos');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];

        if (asset.fileSize && asset.fileSize > 2 * 1024 * 1024) {
          toast.error('Ukuran file maksimal 2MB');
          return;
        }

        setAppLogoPreview(asset.uri);

        try {
          toast.success('Mengupload logo...');

          // Note: App logo upload not yet implemented in API
          // For now, we can only display existing logo or remove it
          // TODO: Implement app logo upload endpoint in backend
          toast.error('Upload logo aplikasi belum tersedia. Fitur akan segera ditambahkan.');
          setAppLogoPreview(null);
        } catch (error: any) {
          console.error('Error uploading logo:', error);
          toast.error(error.response?.data?.message || 'Gagal mengupload logo');
          setAppLogoPreview(null);
        }
      }
    } catch (error: any) {
      console.error('Error with ImagePicker:', error);
      toast.error('Gagal membuka galeri foto. Pastikan aplikasi sudah di-build dengan development build.');
    }
  };

  const handleRemoveLogo = async () => {
    Alert.alert('Hapus Logo', 'Apakah Anda yakin ingin menghapus logo?', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          try {
            toast.success('Menghapus logo...');
            // Remove logo by setting it to empty string via updateSettings
            const response = await apiService.updateSettings({
              settings: [
                {
                  key: 'app_logo',
                  value: '',
                  type: 'string',
                },
              ],
            });
            if (response.success) {
              setAppLogoPreview(null);
              handleInputChange('app_logo', null);
              toast.success('Logo berhasil dihapus');
            } else {
              toast.error('Gagal menghapus logo');
            }
          } catch (error: any) {
            console.error('Error deleting logo:', error);
            toast.error('Gagal menghapus logo');
          }
        },
      },
    ]);
  };

  const handleSave = async () => {
    // Validasi: Hanya admin yang bisa mengubah settings
    if (user?.role !== 'Super Admin' && user?.role !== 'Admin') {
      Alert.alert(
        'Akses Ditolak',
        'Hanya Admin yang dapat mengubah pengaturan aplikasi. Silakan hubungi administrator untuk mengubah pengaturan ini.',
        [{ text: 'OK' }]
      );
      return;
    }

    setSaving(true);
    try {
      const settingsArray = [
        { key: 'app_name', value: settings.app_name, type: 'string' },
        { key: 'app_logo', value: settings.app_logo || '', type: 'string' },
        { key: 'receipt_header', value: settings.receipt_header, type: 'string' },
        { key: 'receipt_footer', value: settings.receipt_footer, type: 'string' },
        { key: 'company_name', value: settings.company_name, type: 'string' },
        { key: 'tax_enabled', value: settings.tax_enabled ? '1' : '0', type: 'boolean' },
        { key: 'tax_name', value: settings.tax_name, type: 'string' },
        { key: 'tax_rate', value: settings.tax_rate.toString(), type: 'integer' },
        { key: 'currency_symbol', value: settings.currency_symbol, type: 'string' },
        { key: 'currency_position', value: settings.currency_position, type: 'string' },
        { key: 'decimal_places', value: settings.decimal_places.toString(), type: 'integer' },
      ];

      const response = await apiService.updateSettings({ settings: settingsArray });

      if (response.success) {
        toast.success('Pengaturan aplikasi berhasil disimpan');
      } else {
        throw new Error(response.message || 'Failed to save settings');
      }
    } catch (error: any) {
      console.error('Error saving settings:', error);
      
      // Handle 403 Forbidden error
      if (error.response?.status === 403) {
        Alert.alert(
          'Akses Ditolak',
          'Anda tidak memiliki izin untuk mengubah pengaturan aplikasi. Hanya Admin yang dapat mengubah pengaturan ini.',
          [{ text: 'OK' }]
        );
      } else {
        toast.error(error.response?.data?.message || 'Gagal menyimpan pengaturan aplikasi');
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ProfessionalHeader
          title="Pengaturan Aplikasi"
          icon="cog-outline"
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
        title="Pengaturan Aplikasi"
        icon="cog-outline"
        showStatus={true}
        showUserInfo={true}
        leftAction={{
          icon: 'arrow-left',
          onPress: () => navigation.goBack(),
        }}
      />

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Pengaturan Aplikasi</Text>
          <Text style={styles.sectionDescription}>
            Kelola pengaturan aplikasi yang digunakan untuk struk, invoice, laporan, dan dokumen lainnya.
          </Text>
        </View>

        {/* Informasi Aplikasi */}
        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="calculator" size={20} color={theme.commonColors.textSecondary} />
            <Text style={styles.sectionHeaderText}>Informasi Aplikasi</Text>
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Nama Aplikasi</Text>
            <TextInput
              style={styles.input}
              value={settings.app_name}
              onChangeText={(value) => handleInputChange('app_name', value)}
              placeholder="Kasir POS"
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Logo Aplikasi</Text>
            <View style={styles.logoContainer}>
              {appLogoPreview ? (
                <View style={styles.logoPreview}>
                  <Image source={{ uri: appLogoPreview }} style={styles.logoImage} />
                  <TouchableOpacity style={styles.removeLogoButton} onPress={handleRemoveLogo}>
                    <MaterialCommunityIcons name="close" size={16} color="#fff" />
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.logoPlaceholder}>
                  <MaterialCommunityIcons name="image-outline" size={32} color={theme.commonColors.textSecondary} />
                </View>
              )}
              <TouchableOpacity style={styles.selectLogoButton} onPress={handlePickImage}>
                <MaterialCommunityIcons name="image-plus" size={20} color={theme.commonColors.primary} />
                <Text style={styles.selectLogoText}>Pilih Logo</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Card>

        {/* Nama Perusahaan untuk Struk */}
        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="store-outline" size={20} color={theme.commonColors.textSecondary} />
            <Text style={styles.sectionHeaderText}>Nama Perusahaan untuk Struk</Text>
          </View>
          <Text style={styles.hint}>
            Nama perusahaan default yang akan digunakan jika outlet tidak memiliki data.
          </Text>
          <TextInput
            style={styles.input}
            value={settings.company_name}
            onChangeText={(value) => handleInputChange('company_name', value)}
            placeholder="PT. Contoh Perusahaan"
          />
        </Card>

        {/* Pengaturan Struk */}
        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="file-document-outline" size={20} color={theme.commonColors.textSecondary} />
            <Text style={styles.sectionHeaderText}>Pengaturan Struk</Text>
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Header Struk (teks di bagian atas struk)</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={settings.receipt_header}
              onChangeText={(value) => handleInputChange('receipt_header', value)}
              placeholder="Selamat Datang di Toko Kami"
              multiline
              numberOfLines={3}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Footer Struk (teks di bagian bawah struk)</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={settings.receipt_footer}
              onChangeText={(value) => handleInputChange('receipt_footer', value)}
              placeholder="Terima kasih atas kunjungan Anda!"
              multiline
              numberOfLines={3}
            />
          </View>
        </Card>

        {/* Pengaturan Pajak */}
        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="bank-outline" size={20} color={theme.commonColors.textSecondary} />
            <Text style={styles.sectionHeaderText}>Pengaturan Pajak</Text>
          </View>

          <View style={styles.switchRow}>
            <Text style={styles.label}>Aktifkan Pajak</Text>
            <Switch
              value={settings.tax_enabled}
              onValueChange={(value) => handleInputChange('tax_enabled', value)}
              trackColor={{ false: '#d1d5db', true: theme.colors.primary[300] }}
              thumbColor={settings.tax_enabled ? theme.commonColors.primary : '#f3f4f6'}
            />
          </View>

          {settings.tax_enabled && (
            <>
              <View style={styles.formRow}>
                <View style={styles.formGroup}>
                  <Text style={styles.label}>Nama Pajak</Text>
                  <TextInput
                    style={styles.input}
                    value={settings.tax_name}
                    onChangeText={(value) => handleInputChange('tax_name', value)}
                    placeholder="PPN"
                  />
                </View>

                <View style={styles.formGroup}>
                  <Text style={styles.label}>Tarif Pajak (%)</Text>
                  <TextInput
                    style={styles.input}
                    value={settings.tax_rate.toString()}
                    onChangeText={(value) => handleInputChange('tax_rate', parseFloat(value) || 0)}
                    placeholder="11"
                    keyboardType="numeric"
                  />
                </View>
              </View>
            </>
          )}
        </Card>

        {/* Pengaturan Mata Uang */}
        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="bank-outline" size={20} color={theme.commonColors.textSecondary} />
            <Text style={styles.sectionHeaderText}>Pengaturan Mata Uang</Text>
          </View>

          <View style={styles.formRow}>
            <View style={styles.formGroup}>
              <Text style={styles.label}>Simbol Mata Uang</Text>
              <TextInput
                style={styles.input}
                value={settings.currency_symbol}
                onChangeText={(value) => handleInputChange('currency_symbol', value)}
                placeholder="Rp"
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Posisi Simbol</Text>
              <View style={styles.pickerContainer}>
                <TouchableOpacity
                  style={styles.picker}
                  onPress={() => {
                    Alert.alert(
                      'Posisi Simbol',
                      'Pilih posisi simbol mata uang',
                      [
                        {
                          text: 'Sebelum Angka',
                          onPress: () => handleInputChange('currency_position', 'before'),
                        },
                        {
                          text: 'Setelah Angka',
                          onPress: () => handleInputChange('currency_position', 'after'),
                        },
                        { text: 'Batal', style: 'cancel' },
                      ]
                    );
                  }}
                >
                  <Text style={styles.pickerText}>
                    {settings.currency_position === 'before' ? 'Sebelum Angka' : 'Setelah Angka'}
                  </Text>
                  <MaterialCommunityIcons name="chevron-down" size={20} color={theme.commonColors.textSecondary} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Jumlah Desimal</Text>
              <TextInput
                style={styles.input}
                value={settings.decimal_places.toString()}
                onChangeText={(value) => handleInputChange('decimal_places', parseInt(value) || 0)}
                placeholder="0"
                keyboardType="numeric"
              />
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
    fontSize: theme.fontSizes.sm,
    color: theme.commonColors.textSecondary,
    marginBottom: theme.spacing.sm,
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
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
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
    marginBottom: theme.spacing.md,
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  logoPreview: {
    position: 'relative',
  },
  logoImage: {
    width: 64,
    height: 64,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.commonColors.borderLight,
  },
  removeLogoButton: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: '#ef4444',
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoPlaceholder: {
    width: 64,
    height: 64,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: theme.commonColors.borderLight,
    borderRadius: theme.borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectLogoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: theme.spacing.sm,
    borderWidth: 1,
    borderColor: theme.commonColors.borderLight,
    borderRadius: theme.borderRadius.md,
    backgroundColor: '#fff',
  },
  selectLogoText: {
    marginLeft: theme.spacing.xs,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.primary,
  },
  pickerContainer: {
    marginBottom: theme.spacing.md,
  },
  picker: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: theme.commonColors.borderLight,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.sm,
    backgroundColor: '#fff',
  },
  pickerText: {
    fontSize: theme.fontSizes.base,
    color: theme.commonColors.textPrimary,
  },
  saveButton: {
    marginTop: theme.spacing.md,
  },
});

export default React.memo(ApplicationSettingsScreen);


 
