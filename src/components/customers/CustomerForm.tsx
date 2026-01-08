import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, TextInput, ScrollView, Alert } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { apiService } from '../../services/api';
import { Customer } from '../../types';
import { theme } from '../../constants/theme';
import Button from '../common/Button';
import LoadingSpinner from '../common/LoadingSpinner';

interface CustomerFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (customer: Customer) => void;
}

interface CustomerFormData {
  name: string;
  phone: string;
  email: string;
}

const CustomerForm: React.FC<CustomerFormProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [formData, setFormData] = useState<CustomerFormData>({
    name: '',
    phone: '',
    email: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      resetForm();
    }
  }, [isOpen]);

  const resetForm = () => {
    setFormData({
      name: '',
      phone: '',
      email: '',
    });
    setErrors({});
  };

  const handleInputChange = (field: keyof CustomerFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Nama pelanggan wajib diisi';
    }

    // Email validation (optional but must be valid if provided)
    if (formData.email && formData.email.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(formData.email)) {
        newErrors.email = 'Format email tidak valid';
      }
    }

    // Phone validation (optional but must be valid if provided)
    if (formData.phone && formData.phone.trim()) {
      const phoneRegex = /^[\d\s\-+()]+$/;
      if (!phoneRegex.test(formData.phone) || formData.phone.replace(/\D/g, '').length < 10) {
        newErrors.phone = 'Nomor telepon harus minimal 10 digit';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      Alert.alert('Error', 'Mohon perbaiki kesalahan pada form');
      return;
    }

    setLoading(true);
    try {
      const submitData = {
        name: formData.name.trim(),
        phone: formData.phone.trim() || undefined,
        email: formData.email.trim() || undefined,
        level: 'level1', // Default level
        is_active: true,
      };

      const response = await apiService.createCustomer(submitData);

      if (response.success && response.data) {
        Alert.alert('Sukses', 'Pelanggan berhasil ditambahkan', [
          {
            text: 'OK',
            onPress: () => {
              onSuccess(response.data as Customer);
              onClose();
            },
          },
        ]);
      } else {
        Alert.alert('Error', response.message || 'Gagal menambahkan pelanggan');
      }
    } catch (error: any) {
      console.error('Error creating customer:', error);
      
      if (error.response?.data?.errors) {
        const serverErrors: Record<string, string> = {};
        Object.keys(error.response.data.errors).forEach(key => {
          serverErrors[key] = error.response.data.errors[key][0];
        });
        setErrors(serverErrors);
        Alert.alert('Error', 'Mohon perbaiki kesalahan pada form');
      } else {
        Alert.alert('Error', error.response?.data?.message || 'Gagal menambahkan pelanggan');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Tambah Pelanggan Baru</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <MaterialCommunityIcons name="close" size={24} color={theme.commonColors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Form */}
          <ScrollView style={styles.form} showsVerticalScrollIndicator={false}>
            {/* Name Field */}
            <View style={styles.field}>
              <Text style={styles.label}>
                Nama <Text style={styles.required}>*</Text>
              </Text>
              <TextInput
                style={[styles.input, errors.name && styles.inputError]}
                placeholder="Masukkan nama pelanggan"
                value={formData.name}
                onChangeText={(value) => handleInputChange('name', value)}
                autoCapitalize="words"
              />
              {errors.name && <Text style={styles.errorText}>{errors.name}</Text>}
            </View>

            {/* Phone Field */}
            <View style={styles.field}>
              <Text style={styles.label}>Telepon</Text>
              <TextInput
                style={[styles.input, errors.phone && styles.inputError]}
                placeholder="Masukkan nomor telepon"
                value={formData.phone}
                onChangeText={(value) => handleInputChange('phone', value)}
                keyboardType="phone-pad"
              />
              {errors.phone && <Text style={styles.errorText}>{errors.phone}</Text>}
            </View>

            {/* Email Field */}
            <View style={styles.field}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                style={[styles.input, errors.email && styles.inputError]}
                placeholder="Masukkan email (opsional)"
                value={formData.email}
                onChangeText={(value) => handleInputChange('email', value)}
                keyboardType="email-address"
                autoCapitalize="none"
              />
              {errors.email && <Text style={styles.errorText}>{errors.email}</Text>}
            </View>
          </ScrollView>

          {/* Actions */}
          <View style={styles.actions}>
            <Button
              title="Batal"
              onPress={onClose}
              variant="secondary"
              disabled={loading}
              style={styles.cancelButton}
            />
            <Button
              title={loading ? 'Menyimpan...' : 'Simpan'}
              onPress={handleSubmit}
              variant="primary"
              loading={loading}
              disabled={loading}
              style={styles.submitButton}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: theme.borderRadius.lg,
    borderTopRightRadius: theme.borderRadius.lg,
    maxHeight: '90%',
    paddingBottom: theme.spacing.base,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: theme.commonColors.borderLight,
  },
  title: {
    fontSize: theme.fontSizes.xl,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.textPrimary,
  },
  closeButton: {
    padding: theme.spacing.xs,
  },
  form: {
    padding: theme.spacing.base,
    maxHeight: 400,
  },
  field: {
    marginBottom: theme.spacing.base,
  },
  label: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.textSecondary,
    marginBottom: theme.spacing.xs,
  },
  required: {
    color: theme.commonColors.danger,
  },
  input: {
    borderWidth: 1,
    borderColor: theme.commonColors.borderMedium,
    borderRadius: theme.borderRadius.base,
    padding: theme.spacing.md,
    fontSize: theme.fontSizes.base,
    color: theme.commonColors.textPrimary,
    backgroundColor: '#fff',
  },
  inputError: {
    borderColor: theme.commonColors.danger,
  },
  errorText: {
    fontSize: theme.fontSizes.xs,
    color: theme.commonColors.danger,
    marginTop: theme.spacing.xs,
  },
  actions: {
    flexDirection: 'row',
    padding: theme.spacing.base,
    gap: theme.spacing.sm,
  },
  cancelButton: {
    flex: 1,
  },
  submitButton: {
    flex: 1,
  },
});

export default CustomerForm;

