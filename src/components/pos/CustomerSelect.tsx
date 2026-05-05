import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, FlatList, Modal, Dimensions } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Customer } from '../../types';
import { apiService } from '../../services/api';
import CustomerForm from '../customers/CustomerForm';
import { theme } from '../../constants/theme';
import LoadingSpinner from '../common/LoadingSpinner';

interface CustomerSelectProps {
  selectedCustomer: Customer | null;
  onCustomerSelect: (customer: Customer | null) => void;
}

const CustomerSelect: React.FC<CustomerSelectProps> = ({
  selectedCustomer,
  onCustomerSelect
}) => {
  const insets = useSafeAreaInsets();
  const screenHeight = Dimensions.get('window').height;
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(false);
  const [showAddCustomerModal, setShowAddCustomerModal] = useState(false);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const response = await apiService.getCustomers({ search: searchTerm || undefined });

      if (response.success && response.data) {
        const customersData = response.data.data || response.data;
        setCustomers(Array.isArray(customersData) ? customersData : []);
      } else {
        setCustomers([]);
      }
    } catch (error: any) {
      console.error('Error fetching customers:', error);
      setCustomers([]);
    } finally {
      setLoading(false);
    }
  }, [searchTerm]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  useEffect(() => {
    if (searchTerm) {
      const timeoutId = setTimeout(() => {
        fetchCustomers();
      }, 300);
      return () => clearTimeout(timeoutId);
    }
  }, [searchTerm, fetchCustomers]);

  const getLevelColor = (level: string) => {
    switch (level) {
      case 'platinum': return '#a855f7';
      case 'gold': return '#eab308';
      case 'silver': return '#6b7280';
      default: return '#2563eb';
    }
  };

  const getLevelText = (level: string) => {
    switch (level) {
      case 'platinum': return 'Platinum';
      case 'gold': return 'Gold';
      case 'silver': return 'Silver';
      default: return 'Bronze';
    }
  };

  const renderCustomerItem = ({ item }: { item: Customer }) => (
    <TouchableOpacity
      style={styles.customerItem}
      onPress={() => {
        onCustomerSelect(item);
        setIsOpen(false);
        setSearchTerm('');
      }}
    >
      <View style={styles.customerInfo}>
        <Text style={styles.customerName}>{item.name}</Text>
        <Text style={styles.customerDetail}>
          {item.phone} • {item.loyalty_points || 0} poin
        </Text>
      </View>
      <View
        style={[
          styles.levelBadge,
          { backgroundColor: getLevelColor(item.level) + '20' },
        ]}
      >
        <Text style={[styles.levelText, { color: getLevelColor(item.level) }]}>
          {getLevelText(item.level)}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Pelanggan</Text>
      <TouchableOpacity
        style={styles.selectButton}
        onPress={() => setIsOpen(true)}
      >
        {selectedCustomer ? (
          <View style={styles.selectedCustomer}>
            <View style={styles.selectedInfo}>
              <Text style={styles.selectedName}>{selectedCustomer.name}</Text>
              <Text style={styles.selectedDetail}>
                {selectedCustomer.phone} • {selectedCustomer.loyalty_points || 0} poin
              </Text>
            </View>
            <TouchableOpacity
              onPress={(e) => {
                e.stopPropagation();
                onCustomerSelect(null);
              }}
              style={styles.removeButton}
            >
              <Text style={styles.removeButtonText}>×</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <Text style={styles.placeholder}>Pilih pelanggan (opsional)</Text>
        )}
      </TouchableOpacity>

      <Modal visible={isOpen} transparent animationType="slide" onRequestClose={() => setIsOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: screenHeight * 0.85, minHeight: screenHeight * 0.6 }]}>
            <View style={[styles.modalHeader, { paddingTop: insets.top + 16 }]}>
              <Text style={styles.modalTitle}>Pilih Pelanggan</Text>
              <TouchableOpacity onPress={() => setIsOpen(false)}>
                <Text style={styles.closeButton}>×</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.searchContainer}>
              <TextInput
                style={styles.searchInput}
                placeholder="Cari pelanggan..."
                value={searchTerm}
                onChangeText={setSearchTerm}
                autoFocus
              />
              <TouchableOpacity
                style={styles.addButton}
                onPress={() => setShowAddCustomerModal(true)}
              >
                <MaterialCommunityIcons name="plus" size={20} color={theme.commonColors.primary} />
                <Text style={styles.addButtonText}>Tambah</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.listContainer}>
              {loading ? (
                <View style={styles.centerContainer}>
                  <LoadingSpinner message="Memuat pelanggan..." />
                </View>
              ) : (
                <FlatList
                  data={[
                    { id: 'general', name: 'Pelanggan Umum' } as any,
                    ...customers.filter(customer =>
                      customer.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                      (customer.phone && customer.phone.includes(searchTerm)) ||
                      (customer.email && customer.email.toLowerCase().includes(searchTerm.toLowerCase()))
                    )
                  ]}
                  renderItem={({ item }) => {
                    if (item.id === 'general') {
                      return (
                        <TouchableOpacity
                          style={styles.customerItem}
                          onPress={() => {
                            onCustomerSelect(null);
                            setIsOpen(false);
                            setSearchTerm('');
                          }}
                        >
                          <Text style={styles.generalCustomerText}>{item.name}</Text>
                        </TouchableOpacity>
                      );
                    }
                    return renderCustomerItem({ item: item as Customer });
                  }}
                  keyExtractor={(item, index) => item.id?.toString() || index.toString()}
                  contentContainerStyle={styles.listContent}
                  ListEmptyComponent={
                    <View style={styles.centerContainer}>
                      <Text style={styles.emptyText}>Tidak ada pelanggan ditemukan</Text>
                    </View>
                  }
                />
              )}
            </View>
          </View>
        </View>
      </Modal>

      {/* Add Customer Modal */}
      <CustomerForm
        isOpen={showAddCustomerModal}
        onClose={() => setShowAddCustomerModal(false)}
        onSuccess={(customer) => {
          // Auto-select the newly created customer
          onCustomerSelect(customer);
          setIsOpen(false);
          setShowAddCustomerModal(false);
          // Refresh customer list
          fetchCustomers();
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
    marginBottom: 8,
  },
  selectButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    paddingVertical: 9,
    paddingHorizontal: 10,
  },
  selectedCustomer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  selectedInfo: {
    flex: 1,
  },
  selectedName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 2,
  },
  selectedDetail: {
    fontSize: 11,
    color: '#6b7280',
  },
  placeholder: {
    fontSize: 13,
    color: '#9ca3af',
  },
  removeButton: {
    padding: 4,
  },
  removeButtonText: {
    fontSize: 20,
    color: '#6b7280',
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    width: '100%',
    flexDirection: 'column',
    overflow: 'hidden',
    ...theme.shadows.xl,
  },
  listContainer: {
    flex: 1,
    flexGrow: 1,
    flexBasis: 0,
  },
  listContent: {
    paddingBottom: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#111827',
  },
  closeButton: {
    fontSize: 24,
    color: '#6b7280',
  },
  searchContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    backgroundColor: '#f9fafb',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: theme.colors.primary[50],
    borderWidth: 1,
    borderColor: theme.colors.primary[200],
    borderRadius: 8,
    gap: 6,
  },
  addButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.commonColors.primary,
  },
  centerContainer: {
    padding: 24,
    alignItems: 'center',
  },
  customerItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  customerInfo: {
    flex: 1,
  },
  customerName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 4,
  },
  customerDetail: {
    fontSize: 12,
    color: '#6b7280',
  },
  levelBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  levelText: {
    fontSize: 10,
    fontWeight: '600',
  },
  generalCustomerText: {
    fontSize: 14,
    color: '#6b7280',
  },
  emptyText: {
    fontSize: 14,
    color: '#9ca3af',
  },
});

export default CustomerSelect;

