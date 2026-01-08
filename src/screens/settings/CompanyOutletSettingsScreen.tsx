import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  Image,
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

interface Outlet {
  id: number;
  name: string;
  code: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  npwp: string | null;
  logo: string | null;
  is_active: boolean;
}

const CompanyOutletSettingsScreen = () => {
  const navigation = useNavigation<NavigationProp>();
  const toast = useToast();
  const { user } = useAuth();
  
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [selectedOutlet, setSelectedOutlet] = useState<Outlet | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    address: '',
    phone: '',
    email: '',
    website: '',
    npwp: '',
  });

  const fetchOutlets = useCallback(async () => {
    setLoading(true);
    try {
      const response = await apiService.getOutlets({ per_page: 1000 });
      if (response.success && response.data) {
        const outletsList = Array.isArray(response.data.data)
          ? response.data.data
          : Array.isArray(response.data)
          ? response.data
          : [];
        setOutlets(outletsList);
        if (outletsList.length > 0 && !selectedOutlet) {
          setSelectedOutlet(outletsList[0]);
        }
      }
    } catch (error: any) {
      console.error('Error fetching outlets:', error);
      toast.error('Gagal memuat data outlet');
    } finally {
      setLoading(false);
    }
  }, [selectedOutlet, toast]);

  useEffect(() => {
    fetchOutlets();
  }, [fetchOutlets]);

  useEffect(() => {
    if (selectedOutlet) {
      setFormData({
        name: selectedOutlet.name || '',
        code: selectedOutlet.code || '',
        address: selectedOutlet.address || '',
        phone: selectedOutlet.phone || '',
        email: selectedOutlet.email || '',
        website: selectedOutlet.website || '',
        npwp: selectedOutlet.npwp || '',
      });

      if (selectedOutlet.logo) {
        const baseUrl = process.env.EXPO_PUBLIC_API_URL?.replace('/api/v1', '') || 'https://kasir-pos-api.sunnflower.site';
        const logoUrl = selectedOutlet.logo.startsWith('http')
          ? selectedOutlet.logo
          : `${baseUrl}/storage/${selectedOutlet.logo}`;
        setLogoPreview(logoUrl);
      } else {
        setLogoPreview(null);
      }
    }
  }, [selectedOutlet]);

  const handleInputChange = (key: keyof typeof formData, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const handlePickImage = async () => {
    if (!selectedOutlet) {
      toast.error('Pilih outlet terlebih dahulu');
      return;
    }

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
        
        // Validate size (max 2MB)
        if (asset.fileSize && asset.fileSize > 2 * 1024 * 1024) {
          toast.error('Ukuran file maksimal 2MB');
          return;
        }

        // Create preview
        setLogoPreview(asset.uri);

        // Upload file
        try {
          toast.success('Mengupload logo...');
          
          // Create FormData
          const formData = new FormData();
          formData.append('logo', {
            uri: asset.uri,
            type: 'image/jpeg',
            name: 'logo.jpg',
          } as any);

          const response = await apiService.uploadOutletLogo(selectedOutlet.id, formData);
          
          if (response.data?.success) {
            toast.success('Logo berhasil diupload');
            fetchOutlets();
          } else {
            throw new Error(response.data?.message || 'Failed to upload logo');
          }
        } catch (error: any) {
          console.error('Error uploading logo:', error);
          toast.error(error.response?.data?.message || 'Gagal mengupload logo');
          // Reset preview on error
          if (selectedOutlet.logo) {
            const baseUrl = process.env.EXPO_PUBLIC_API_URL?.replace('/api/v1', '') || 'https://kasir-pos-api.sunnflower.site';
            setLogoPreview(`${baseUrl}/storage/${selectedOutlet.logo}`);
          } else {
            setLogoPreview(null);
          }
        }
      }
    } catch (error: any) {
      console.error('Error with ImagePicker:', error);
      toast.error('Gagal membuka galeri foto. Pastikan aplikasi sudah di-build dengan development build.');
    }
  };

  const handleRemoveLogo = async () => {
    if (!selectedOutlet) return;

    Alert.alert(
      'Hapus Logo',
      'Apakah Anda yakin ingin menghapus logo?',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              const response = await apiService.updateOutlet(selectedOutlet.id, {
                ...formData,
                logo: null,
              });
              if (response.success) {
                setLogoPreview(null);
                toast.success('Logo berhasil dihapus');
                fetchOutlets();
              }
            } catch (error: any) {
              console.error('Error removing logo:', error);
              toast.error('Gagal menghapus logo');
            }
          },
        },
      ]
    );
  };

  const handleSave = async () => {
    // Validasi: Hanya admin yang bisa mengubah settings
    if (user?.role !== 'Super Admin' && user?.role !== 'Admin') {
      Alert.alert(
        'Akses Ditolak',
        'Hanya Admin yang dapat mengubah data perusahaan & outlet. Silakan hubungi administrator untuk mengubah data ini.',
        [{ text: 'OK' }]
      );
      return;
    }

    if (!selectedOutlet) {
      toast.error('Pilih outlet terlebih dahulu');
      return;
    }

    setSaving(true);
    try {
      const response = await apiService.updateOutlet(selectedOutlet.id, formData);

      if (response.success) {
        toast.success('Data outlet berhasil disimpan');
        fetchOutlets();
      } else {
        throw new Error(response.message || 'Failed to save outlet');
      }
    } catch (error: any) {
      console.error('Error saving outlet:', error);
      
      // Handle 403 Forbidden error
      if (error.response?.status === 403) {
        Alert.alert(
          'Akses Ditolak',
          'Anda tidak memiliki izin untuk mengubah data perusahaan & outlet. Hanya Admin yang dapat mengubah data ini.',
          [{ text: 'OK' }]
        );
      } else {
        toast.error(error.response?.data?.message || 'Gagal menyimpan data outlet');
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ProfessionalHeader
          title="Perusahaan & Outlet"
          icon="store-outline"
          showStatus={true}
          showUserInfo={true}
          leftAction={{
            icon: 'arrow-left',
            onPress: () => navigation.goBack(),
          }}
        />
        <View style={styles.loadingContainer}>
          <LoadingSpinner message="Memuat data outlet..." />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ProfessionalHeader
        title="Perusahaan & Outlet"
        icon="store-outline"
        showStatus={true}
        showUserInfo={true}
        leftAction={{
          icon: 'arrow-left',
          onPress: () => navigation.goBack(),
        }}
      />

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Data Perusahaan & Outlet</Text>
          <Text style={styles.sectionDescription}>
            Kelola informasi perusahaan dan outlet yang akan digunakan untuk struk, laporan, dan dokumen lainnya.
          </Text>
        </View>

        {/* Outlet Selection */}
        <Card style={styles.card}>
          <Text style={styles.label}>Pilih Outlet</Text>
          <TouchableOpacity
            style={styles.dropdown}
            onPress={() => setShowDropdown(!showDropdown)}
          >
            <Text style={styles.dropdownText}>
              {selectedOutlet ? selectedOutlet.name : 'Pilih outlet...'}
            </Text>
            <MaterialCommunityIcons
              name={showDropdown ? 'chevron-up' : 'chevron-down'}
              size={24}
              color={theme.commonColors.textSecondary}
            />
          </TouchableOpacity>

          {showDropdown && (
            <View style={styles.dropdownList}>
              {outlets.map((outlet) => (
                <TouchableOpacity
                  key={outlet.id}
                  style={[
                    styles.dropdownItem,
                    selectedOutlet?.id === outlet.id && styles.dropdownItemSelected,
                  ]}
                  onPress={() => {
                    setSelectedOutlet(outlet);
                    setShowDropdown(false);
                  }}
                >
                  <Text
                    style={[
                      styles.dropdownItemText,
                      selectedOutlet?.id === outlet.id && styles.dropdownItemTextSelected,
                    ]}
                  >
                    {outlet.name} ({outlet.code})
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </Card>

        {selectedOutlet && (
          <>
            {/* Informasi Outlet */}
            <Card style={styles.card}>
              <View style={styles.sectionHeader}>
                <MaterialCommunityIcons
                  name="store-outline"
                  size={20}
                  color={theme.commonColors.textSecondary}
                />
                <Text style={styles.sectionHeaderText}>Informasi Outlet</Text>
              </View>

              <View style={styles.formRow}>
                <View style={styles.formGroup}>
                  <Text style={styles.label}>Nama Outlet *</Text>
                  <TextInput
                    style={styles.input}
                    value={formData.name}
                    onChangeText={(value) => handleInputChange('name', value)}
                    placeholder="Nama Outlet"
                  />
                </View>

                <View style={styles.formGroup}>
                  <Text style={styles.label}>Kode Outlet *</Text>
                  <TextInput
                    style={styles.input}
                    value={formData.code}
                    onChangeText={(value) => handleInputChange('code', value)}
                    placeholder="OUT001"
                  />
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Alamat</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  value={formData.address}
                  onChangeText={(value) => handleInputChange('address', value)}
                  placeholder="Jl. Contoh No. 123"
                  multiline
                  numberOfLines={2}
                />
              </View>

              <View style={styles.formRow}>
                <View style={styles.formGroup}>
                  <Text style={styles.label}>Telepon</Text>
                  <TextInput
                    style={styles.input}
                    value={formData.phone}
                    onChangeText={(value) => handleInputChange('phone', value)}
                    placeholder="081234567890"
                    keyboardType="phone-pad"
                  />
                </View>

                <View style={styles.formGroup}>
                  <Text style={styles.label}>Email</Text>
                  <TextInput
                    style={styles.input}
                    value={formData.email}
                    onChangeText={(value) => handleInputChange('email', value)}
                    placeholder="info@outlet.com"
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                </View>
              </View>

              <View style={styles.formRow}>
                <View style={styles.formGroup}>
                  <Text style={styles.label}>Website</Text>
                  <TextInput
                    style={styles.input}
                    value={formData.website}
                    onChangeText={(value) => handleInputChange('website', value)}
                    placeholder="https://www.outlet.com"
                    keyboardType="url"
                    autoCapitalize="none"
                  />
                </View>

                <View style={styles.formGroup}>
                  <Text style={styles.label}>NPWP</Text>
                  <TextInput
                    style={styles.input}
                    value={formData.npwp}
                    onChangeText={(value) => handleInputChange('npwp', value)}
                    placeholder="12.345.678.9-012.345"
                  />
                </View>
              </View>
            </Card>

            {/* Logo Outlet */}
            <Card style={styles.card}>
              <View style={styles.sectionHeader}>
                <MaterialCommunityIcons
                  name="image-outline"
                  size={20}
                  color={theme.commonColors.textSecondary}
                />
                <Text style={styles.sectionHeaderText}>Logo Outlet</Text>
              </View>

              <View style={styles.logoContainer}>
                {logoPreview ? (
                  <View style={styles.logoPreview}>
                    <Image source={{ uri: logoPreview }} style={styles.logoImage} />
                    <TouchableOpacity
                      style={styles.removeLogoButton}
                      onPress={handleRemoveLogo}
                    >
                      <MaterialCommunityIcons name="close" size={16} color="#fff" />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.logoPlaceholder}>
                    <MaterialCommunityIcons
                      name="image-outline"
                      size={32}
                      color={theme.commonColors.textSecondary}
                    />
                  </View>
                )}
                <TouchableOpacity style={styles.selectLogoButton} onPress={handlePickImage}>
                  <MaterialCommunityIcons
                    name="image-plus"
                    size={20}
                    color={theme.commonColors.primary}
                  />
                  <Text style={styles.selectLogoText}>Pilih Logo</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.logoHint}>JPG, PNG maksimal 2MB</Text>
            </Card>

            {/* Save Button */}
            <Button
              title={saving ? 'Menyimpan...' : 'Simpan Perubahan'}
              onPress={handleSave}
              disabled={saving || (user?.role !== 'Super Admin' && user?.role !== 'Admin')}
              style={styles.saveButton}
            />
          </>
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
    minHeight: 60,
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
  dropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: theme.commonColors.borderLight,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.sm,
    backgroundColor: '#fff',
  },
  dropdownText: {
    fontSize: theme.fontSizes.base,
    color: theme.commonColors.textPrimary,
  },
  dropdownList: {
    marginTop: theme.spacing.xs,
    borderWidth: 1,
    borderColor: theme.commonColors.borderLight,
    borderRadius: theme.borderRadius.md,
    backgroundColor: '#fff',
    maxHeight: 200,
  },
  dropdownItem: {
    padding: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.commonColors.borderLight,
  },
  dropdownItemSelected: {
    backgroundColor: theme.colors.primary[50],
  },
  dropdownItemText: {
    fontSize: theme.fontSizes.base,
    color: theme.commonColors.textPrimary,
  },
  dropdownItemTextSelected: {
    color: theme.commonColors.primary,
    fontWeight: theme.fontWeights.semibold,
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
    width: 96,
    height: 96,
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
    width: 96,
    height: 96,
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
  logoHint: {
    marginTop: theme.spacing.xs,
    fontSize: theme.fontSizes.xs,
    color: theme.commonColors.textSecondary,
  },
  saveButton: {
    marginTop: theme.spacing.md,
  },
});

export default React.memo(CompanyOutletSettingsScreen);

