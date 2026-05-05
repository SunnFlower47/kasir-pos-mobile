import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  Modal,
  ScrollView,
  Alert,
} from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { apiService } from '../../services/api';
import { Transaction } from '../../types';
import { formatCurrency, formatDateTime } from '../../utils/formatters';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import ProfessionalHeader from '../../components/layout/ProfessionalHeader';
import CardSkeleton from '../../components/common/CardSkeleton';
import EmptyState from '../../components/common/EmptyState';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useDebounce } from '../../hooks/useDebounce';
import { useToast } from '../../contexts/ToastContext';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { theme } from '../../constants/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import useFocusRefresh from '../../hooks/useFocusRefresh';
import cacheService from '../../services/cacheService';
import { printerService } from '../../services/printerService';
import * as Haptics from 'expo-haptics';

const TransactionHistoryScreen = () => {
  const { user } = useAuth();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearchQuery = useDebounce(searchQuery, 500);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<string>('');

  // Get outlet ID from user
  const outletId = user?.outlet_id || user?.outlet?.id;

  const fetchTransactions = useCallback(async (pageNum: number = 1, reset: boolean = false) => {
    if (reset || pageNum === 1) {
      setLoading(true);
    } else {
      setLoadingMore(true);
    }

    try {
      const params: any = {
        page: pageNum,
        per_page: 20,
      };

      // Filter by outlet - hanya tampilkan transaksi dari outlet aktif
      if (outletId) {
        params.outlet_id = outletId;
      }

      if (debouncedSearchQuery.trim()) {
        params.search = debouncedSearchQuery.trim();
      }

      if (statusFilter) {
        params.status = statusFilter;
      }

      if (paymentMethodFilter) {
        params.payment_method = paymentMethodFilter;
      }

      const response = await apiService.getTransactions(params);

      if (response.success && response.data) {
        const data = response.data.data || response.data;
        const transactionsData = Array.isArray(data) ? data : [];

        if (reset || pageNum === 1) {
          setTransactions(transactionsData);
        } else {
          setTransactions((prev: Transaction[]) => [...prev, ...transactionsData]);
        }

        const responseData: any = response.data;
        if (responseData && 'last_page' in responseData) {
          const lastPage = responseData.last_page || 1;
          setCurrentPage(pageNum);
          setTotal(responseData.total || transactionsData.length);
          setHasMore(pageNum < lastPage);
        } else {
          setHasMore(transactionsData.length >= 20);
        }
      } else {
        if (reset || pageNum === 1) {
          setTransactions([]);
        }
      }
    } catch (error: any) {
      console.error('Error fetching transactions:', error);
      toast.error(error.message || 'Gagal memuat data transaksi');
      if (reset || pageNum === 1) {
        setTransactions([]);
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
      setRefreshing(false);
    }
  }, [outletId, debouncedSearchQuery, statusFilter, paymentMethodFilter, toast]);

  // Reset dan load ulang saat search/filter/outlet berubah
  useEffect(() => {
    setTransactions([]);
    setCurrentPage(1);
    setHasMore(true);
    setTotal(0);
    fetchTransactions(1, true);
  }, [outletId, debouncedSearchQuery, statusFilter, paymentMethodFilter, fetchTransactions]);

  // Load next page saat currentPage berubah (kecuali page 1)
  useEffect(() => {
    if (currentPage > 1) {
      fetchTransactions(currentPage, false);
    }
  }, [currentPage]);

  // Auto-refresh on focus (first page only, with debounce & cache check)
  useFocusRefresh(
    () => {
      // Only refresh first page on focus
      setCurrentPage(1);
      fetchTransactions(1, true);
    },
    'transactions_list',
    { debounceMs: 30000, skipIfCacheValid: true }
  );

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    setCurrentPage(1);
    setHasMore(true);
    setTotal(0);
    // Invalidate cache to force fresh data
    cacheService.invalidatePattern('transactions_list').then(() => {
      fetchTransactions(1, true);
    });
  }, [fetchTransactions]);

  const handleLoadMore = () => {
    if (!loadingMore && hasMore && !loading && currentPage >= 1) {
      const nextPage = currentPage + 1;
      setCurrentPage(nextPage);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return '#10b981';
      case 'pending':
        return '#eab308';
      case 'cancelled':
        return '#ef4444';
      case 'refunded':
        return '#f97316';
      default:
        return '#6b7280';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'completed':
        return 'Selesai';
      case 'pending':
        return 'Pending';
      case 'cancelled':
        return 'Dibatalkan';
      case 'refunded':
        return 'Direfund';
      default:
        return status;
    }
  };

  const getPaymentMethodLabel = (method: string) => {
    switch (method) {
      case 'cash':
        return 'Tunai';
      case 'transfer':
        return 'Transfer';
      case 'qris':
        return 'QRIS';
      case 'e_wallet':
        return 'E-Wallet';
      default:
        return method;
    }
  };

  const calculateTransactionDiscounts = (transaction: Transaction) => {
    const txAny = transaction as any;
    const items = txAny.transaction_items || txAny.transactionItems || txAny.items || [];

    const itemDiscountFromField = items
      .reduce((sum: number, item: any) => sum + Number(item.discount_amount || 0), 0);

    const itemDiscountFromDiff = items
      .reduce((sum: number, item: any) => {
        const qty = Number(item.quantity || 0);
        const unitPrice = Number(item.unit_price || item.price || 0);
        const lineTotal = Number(item.total_price || item.subtotal || 0);
        return sum + Math.max(0, (qty * unitPrice) - lineTotal);
      }, 0);

    const itemDiscountTotal = itemDiscountFromField > 0 ? itemDiscountFromField : itemDiscountFromDiff;
    const globalDiscount = Number(txAny.discount_amount || 0);

    return {
      itemDiscountTotal,
      globalDiscount,
      totalDiscount: itemDiscountTotal + globalDiscount,
    };
  };

  const handlePrintReceipt = useCallback(async (transaction: Transaction) => {
    try {
      // Haptic feedback
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      
      // Load printer settings
      await printerService.loadSettings();

      // Always fetch transaction detail first to avoid missing item-level fields from list payload
      let txForPrint: any = transaction;
      try {
        const detailResponse = await apiService.getTransaction(transaction.id);
        if (detailResponse.success && detailResponse.data) {
          txForPrint = detailResponse.data;
        }
      } catch (detailError) {
        console.warn('Failed to fetch transaction detail for print, fallback to list payload', detailError);
      }
      
      // Prepare receipt data from transaction
      const transactionDate = new Date(txForPrint.transaction_date);
      const items = (txForPrint.transaction_items || txForPrint.transactionItems || txForPrint.items || []).map((item: any) => ({
        name: item.product?.name || 'Unknown Product',
        quantity: item.quantity,
        price: item.unit_price || item.price || 0,
        total: item.total_price || item.subtotal || 0,
      }));
      const { itemDiscountTotal, globalDiscount, totalDiscount } = calculateTransactionDiscounts(txForPrint);
      
      // Format cashier name with role if available
      let cashierName = 'Kasir';
      if (transaction.user?.name) {
        const userRoles = transaction.user?.roles || [];
        const roleName = userRoles.length > 0 ? userRoles[0].name : null;
        if (roleName) {
          cashierName = `${roleName} - ${transaction.user.name}`;
        } else {
          cashierName = transaction.user.name;
        }
      }
      
      const receiptData = {
        transaction_id: txForPrint.transaction_number,
        date: transactionDate.toLocaleDateString('id-ID'),
        time: transactionDate.toLocaleTimeString('id-ID'),
        cashier_name: cashierName,
        customer_name: txForPrint.customer?.name || undefined,
        items: items,
        subtotal: txForPrint.subtotal || 0,
        tax: txForPrint.tax_amount || 0,
        discount: totalDiscount,
        item_discount: itemDiscountTotal,
        global_discount: globalDiscount,
        total: txForPrint.total_amount,
        payment_method: txForPrint.payment_method,
        paid_amount: txForPrint.paid_amount || 0,
        change: txForPrint.change_amount || 0,
        company_name: 'KASIR POS SYSTEM', // Will be overridden by getCompanySettings
        company_address: 'Alamat Toko', // Will be overridden by getCompanySettings
        company_phone: 'Telp: -', // Will be overridden by getCompanySettings
        receipt_footer: 'Terima kasih atas kunjungan Anda!', // Will be overridden by getCompanySettings
      };
      
      // Get outlet ID from transaction or user
      const outletId = txForPrint.outlet_id || txForPrint.outlet?.id || user?.outlet_id || user?.outlet?.id || null;
      
      // Print receipt with outlet ID to get correct company data
      const printSuccess = await printerService.printReceipt(receiptData, outletId);
      
      if (printSuccess) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        toast.success('Struk berhasil dicetak');
      }
    } catch (error: any) {
      console.error('Error printing receipt:', error);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      
      // Show user-friendly error message
      const errorMessage = error?.message || 'Gagal mencetak struk';
      toast.error(errorMessage);
      
      // Show alert for more detailed error information if message contains multiple lines
      if (errorMessage.includes('\n')) {
        setTimeout(() => {
          Alert.alert('Gagal Mencetak Struk', errorMessage, [{ text: 'OK' }]);
        }, 500);
      }
      toast.error('Gagal mencetak struk: ' + (error.message || 'Unknown error'));
    }
  }, [toast, user]);

  const renderTransaction = ({ item }: { item: Transaction }) => {
    const itemCount = (item.transaction_items || (item as any).items || []).length;
    const paymentIcon = item.payment_method === 'cash' ? 'cash' 
      : item.payment_method === 'transfer' ? 'bank-transfer'
      : item.payment_method === 'qris' ? 'qrcode'
      : 'credit-card';
    
    return (
      <TouchableOpacity
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          setSelectedTransaction(item);
        }}
        activeOpacity={0.7}
        style={styles.transactionCard}
      >
        <View style={styles.transactionHeader}>
          <View style={styles.transactionHeaderLeft}>
            <View style={styles.transactionIconContainer}>
              <MaterialCommunityIcons
                name="receipt"
                size={24}
                color={theme.commonColors.primary}
              />
            </View>
            <View style={styles.transactionInfo}>
              <Text style={styles.transactionNumber}>{item.transaction_number}</Text>
              <View style={styles.transactionMeta}>
                <MaterialCommunityIcons
                  name="clock-outline"
                  size={12}
                  color={theme.commonColors.textSecondary}
                />
                <Text style={styles.transactionDate}>
                  {formatDateTime(item.transaction_date)}
                </Text>
              </View>
            </View>
          </View>
          <View
            style={[
              styles.statusBadge,
              { backgroundColor: getStatusColor(item.status) + '20' },
            ]}
          >
            <View
              style={[
                styles.statusDot,
                { backgroundColor: getStatusColor(item.status) },
              ]}
            />
            <Text style={[styles.statusText, { color: getStatusColor(item.status) }]}>
              {getStatusLabel(item.status)}
            </Text>
          </View>
        </View>

        <View style={styles.transactionDetails}>
          <View style={styles.detailRow}>
            <View style={styles.detailRowLeft}>
              <MaterialCommunityIcons
                name="account"
                size={16}
                color={theme.commonColors.textSecondary}
              />
              <Text style={styles.detailLabel}>Pelanggan</Text>
            </View>
            <Text style={styles.detailValue} numberOfLines={1}>
              {item.customer?.name || 'Walk-in Customer'}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <View style={styles.detailRowLeft}>
              <MaterialCommunityIcons
                name={paymentIcon}
                size={16}
                color={theme.commonColors.textSecondary}
              />
              <Text style={styles.detailLabel}>Pembayaran</Text>
            </View>
            <Text style={styles.detailValue}>
              {getPaymentMethodLabel(item.payment_method)}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <View style={styles.detailRowLeft}>
              <MaterialCommunityIcons
                name="package-variant"
                size={16}
                color={theme.commonColors.textSecondary}
              />
              <Text style={styles.detailLabel}>Items</Text>
            </View>
            <Text style={styles.detailValue}>{itemCount} item</Text>
          </View>
        </View>

        <View style={styles.transactionFooter}>
          <View style={styles.footerLeft}>
            <MaterialCommunityIcons
              name="currency-usd"
              size={18}
              color={theme.commonColors.success}
            />
            <Text style={styles.totalLabel}>Total</Text>
          </View>
          <Text style={styles.totalAmount}>{formatCurrency(item.total_amount)}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  const selectedDiscounts = selectedTransaction
    ? calculateTransactionDiscounts(selectedTransaction)
    : { itemDiscountTotal: 0, globalDiscount: 0, totalDiscount: 0 };

  return (
    <View style={styles.container}>
      <ProfessionalHeader
        title="Riwayat Transaksi"
        icon="history"
        showClock={false}
        showStatus={true}
        showUserInfo={true}
      />

      {/* Search */}
      <View style={styles.searchContainer}>
        <View style={styles.searchInputContainer}>
          <MaterialCommunityIcons
            name="magnify"
            size={20}
            color={theme.commonColors.textSecondary}
            style={styles.searchIcon}
          />
          <TextInput
            style={styles.searchInput}
            placeholder="Cari nomor transaksi, pelanggan..."
            placeholderTextColor={theme.commonColors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              style={styles.clearSearchButton}
            >
              <MaterialCommunityIcons
                name="close-circle"
                size={20}
                color={theme.commonColors.textSecondary}
              />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity
          style={styles.filterButton}
          onPress={() => setShowFilters(!showFilters)}
        >
          <MaterialCommunityIcons
            name="filter-variant"
            size={20}
            color={showFilters ? theme.commonColors.white : theme.commonColors.primary}
          />
          {(statusFilter || paymentMethodFilter) && (
            <View style={styles.filterBadge} />
          )}
        </TouchableOpacity>
      </View>

      {/* Filters Modal */}
      {showFilters && (
        <Modal
          visible={showFilters}
          transparent
          animationType="slide"
          onRequestClose={() => setShowFilters(false)}
        >
          <View style={styles.filterModalOverlay}>
            <View style={styles.filterModalContent}>
              <View style={styles.filterModalHeader}>
                <Text style={styles.filterModalTitle}>Filter Transaksi</Text>
                <TouchableOpacity onPress={() => setShowFilters(false)}>
                  <MaterialCommunityIcons name="close" size={24} color={theme.commonColors.textSecondary} />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.filterModalBody}>
                <View style={styles.filterSection}>
                  <Text style={styles.filterLabel}>Status</Text>
                  <View style={styles.filterChips}>
                    {['', 'completed', 'refunded'].map((status) => (
                      <TouchableOpacity
                        key={status}
                        style={[
                          styles.filterChip,
                          statusFilter === status && styles.filterChipActive,
                        ]}
                        onPress={() => setStatusFilter(status)}
                      >
                        <Text
                          style={[
                            styles.filterChipText,
                            statusFilter === status && styles.filterChipTextActive,
                          ]}
                        >
                          {status === '' ? 'Semua' : getStatusLabel(status)}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                <View style={styles.filterSection}>
                  <Text style={styles.filterLabel}>Metode Pembayaran</Text>
                  <View style={styles.filterChips}>
                    {['', 'cash', 'transfer', 'qris', 'e_wallet'].map((method) => (
                      <TouchableOpacity
                        key={method}
                        style={[
                          styles.filterChip,
                          paymentMethodFilter === method && styles.filterChipActive,
                        ]}
                        onPress={() => setPaymentMethodFilter(method)}
                      >
                        <Text
                          style={[
                            styles.filterChipText,
                            paymentMethodFilter === method && styles.filterChipTextActive,
                          ]}
                        >
                          {method === '' ? 'Semua' : getPaymentMethodLabel(method)}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </ScrollView>

              <View style={[styles.filterModalFooter, { paddingBottom: Math.max(insets.bottom, theme.spacing.base) }]}>
                <View style={styles.buttonWrapper}>
                  <Button
                    title="Reset"
                    onPress={() => {
                      setStatusFilter('');
                      setPaymentMethodFilter('');
                    }}
                    variant="secondary"
                    style={styles.footerButton}
                  />
                </View>
                <View style={styles.buttonWrapper}>
                  <Button
                    title="Terapkan"
                    onPress={() => {
                      setShowFilters(false);
                      setCurrentPage(1);
                      setHasMore(true);
                      setTotal(0);
                      fetchTransactions(1, true);
                    }}
                    style={styles.footerButton}
                  />
                </View>
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* Transaction List */}
      {loading && transactions.length === 0 ? (
        <View style={styles.listContent}>
          <CardSkeleton count={5} />
        </View>
      ) : (
        <FlatList
          data={transactions}
          renderItem={renderTransaction}
          keyExtractor={(item: Transaction) => item.id.toString()}
          contentContainerStyle={[
            styles.listContent,
            transactions.length === 0 && !loading && styles.emptyList,
          ]}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
          }
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.5}
          ListEmptyComponent={
            !loading ? (
              <EmptyState
                variant="empty"
                title="Tidak Ada Transaksi"
                description="Belum ada transaksi yang ditemukan."
                icon="receipt-text-outline"
              />
            ) : null
          }
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.loadMoreContainer}>
                <LoadingSpinner size={20} message="Memuat transaksi lebih banyak..." />
              </View>
            ) : hasMore && transactions.length > 0 ? (
              <View style={styles.loadMoreContainer}>
                <Text style={styles.loadMoreHint}>
                  {transactions.length} dari {total || transactions.length} transaksi
                </Text>
              </View>
            ) : null
          }
        />
      )}

      {/* Transaction Detail Modal */}
      {selectedTransaction && (
        <Modal
          visible={!!selectedTransaction}
          transparent
          animationType="slide"
          onRequestClose={() => setSelectedTransaction(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Detail Transaksi</Text>
                <TouchableOpacity onPress={() => setSelectedTransaction(null)}>
                  <Text style={styles.closeButton}>×</Text>
                </TouchableOpacity>
              </View>

              <ScrollView 
                style={styles.modalBody}
                contentContainerStyle={[styles.modalBodyContent, { paddingBottom: theme.spacing.base }]}
                showsVerticalScrollIndicator={true}
                nestedScrollEnabled={true}
                keyboardShouldPersistTaps="handled"
              >
                <View style={styles.detailSection}>
                  <Text style={styles.detailSectionTitle}>Informasi Transaksi</Text>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Nomor:</Text>
                    <Text style={styles.detailValue}>
                      {selectedTransaction.transaction_number}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Tanggal:</Text>
                    <Text style={styles.detailValue}>
                      {formatDateTime(selectedTransaction.transaction_date)}
                    </Text>
                  </View>
                  {(selectedTransaction as any).settled_at && (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Waktu Pelunasan:</Text>
                      <Text style={[styles.detailValue, { color: theme.commonColors.success }]}>
                        {formatDateTime((selectedTransaction as any).settled_at)}
                      </Text>
                    </View>
                  )}
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Status:</Text>
                    <Text style={styles.detailValue}>
                      {getStatusLabel(selectedTransaction.status)}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Metode Pembayaran:</Text>
                    <Text style={styles.detailValue}>
                      {getPaymentMethodLabel(selectedTransaction.payment_method)}
                    </Text>
                  </View>
                </View>

                <View style={styles.detailSection}>
                  <Text style={styles.detailSectionTitle}>Items</Text>
                  {(selectedTransaction.transaction_items || (selectedTransaction as any).items || []).map(
                    (item: any, index: number) => (
                      <View key={index} style={styles.itemRow}>
                        <View style={styles.itemInfo}>
                          <Text style={styles.itemName}>
                            {item.product?.name || 'Unknown Product'}
                          </Text>
                          <Text style={styles.itemQuantity}>
                            {item.quantity} × {formatCurrency(item.unit_price || item.price || 0)}
                          </Text>
                        </View>
                        <Text style={styles.itemTotal}>
                          {formatCurrency(item.total_price || item.subtotal || 0)}
                        </Text>
                      </View>
                    )
                  )}
                </View>

                <View style={[styles.detailSection, styles.detailSectionLast]}>
                  <Text style={styles.detailSectionTitle}>Ringkasan</Text>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Subtotal:</Text>
                    <Text style={styles.summaryValue}>
                      {formatCurrency(selectedTransaction.subtotal || 0)}
                    </Text>
                  </View>
                  {selectedDiscounts.itemDiscountTotal > 0 && (
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>Diskon Item:</Text>
                      <Text style={styles.summaryValue}>
                        -{formatCurrency(selectedDiscounts.itemDiscountTotal)}
                      </Text>
                    </View>
                  )}
                  {selectedDiscounts.globalDiscount > 0 && (
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>Diskon Global:</Text>
                      <Text style={styles.summaryValue}>
                        -{formatCurrency(selectedDiscounts.globalDiscount)}
                      </Text>
                    </View>
                  )}
                  {selectedDiscounts.totalDiscount > 0 && (
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>Total Diskon:</Text>
                      <Text style={styles.summaryValue}>
                        -{formatCurrency(selectedDiscounts.totalDiscount)}
                      </Text>
                    </View>
                  )}
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Pajak:</Text>
                    <Text style={styles.summaryValue}>
                      {formatCurrency(selectedTransaction.tax_amount || 0)}
                    </Text>
                  </View>
                  <View style={[styles.summaryRow, styles.totalRow]}>
                    <Text style={styles.totalLabel}>Total:</Text>
                    <Text style={styles.totalAmount}>
                      {formatCurrency(selectedTransaction.total_amount)}
                    </Text>
                  </View>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Bayar:</Text>
                    <Text style={styles.summaryValue}>
                      {formatCurrency(selectedTransaction.paid_amount || 0)}
                    </Text>
                  </View>
                  {selectedTransaction.change_amount > 0 && (
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>Kembalian:</Text>
                      <Text style={styles.summaryValue}>
                        {formatCurrency(selectedTransaction.change_amount)}
                      </Text>
                    </View>
                  )}
                </View>
              </ScrollView>

              <View style={[styles.modalFooter, { paddingBottom: insets.bottom + 16 }]}>
                <View style={styles.buttonWrapper}>
                  <Button
                    title="Cetak Struk"
                    onPress={() => {
                      if (selectedTransaction) {
                        handlePrintReceipt(selectedTransaction);
                      }
                    }}
                    icon="printer"
                    iconPosition="left"
                    style={styles.footerButton}
                  />
                </View>
                <View style={styles.buttonWrapper}>
                  <Button
                    title="Tutup"
                    onPress={() => setSelectedTransaction(null)}
                    variant="secondary"
                    style={styles.footerButton}
                  />
                </View>
              </View>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.commonColors.bgPrimary,
  },
  searchContainer: {
    flexDirection: 'row',
    padding: theme.spacing.base,
    backgroundColor: theme.commonColors.white,
    borderBottomWidth: 1,
    borderBottomColor: theme.commonColors.borderLight,
    gap: theme.spacing.sm,
  },
  searchInputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.commonColors.bgPrimary,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.commonColors.borderLight,
    paddingHorizontal: theme.spacing.sm,
  },
  searchIcon: {
    marginRight: theme.spacing.xs,
  },
  searchInput: {
    flex: 1,
    paddingVertical: theme.spacing.sm,
    fontSize: theme.fontSizes.base,
    color: theme.commonColors.textPrimary,
  },
  clearSearchButton: {
    padding: theme.spacing.xs / 2,
    marginLeft: theme.spacing.xs,
  },
  filterButton: {
    width: 48,
    height: 48,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.commonColors.bgPrimary,
    borderWidth: 2,
    borderColor: theme.commonColors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  filterBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.danger[500],
  },
  listContent: {
    padding: theme.spacing.base,
  },
  transactionCard: {
    backgroundColor: theme.commonColors.white,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
    borderWidth: 1,
    borderColor: theme.commonColors.borderLight,
    ...theme.shadows.sm,
  },
  transactionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: theme.spacing.md,
  },
  transactionHeaderLeft: {
    flexDirection: 'row',
    flex: 1,
    marginRight: theme.spacing.sm,
  },
  transactionIconContainer: {
    width: 40,
    height: 40,
    borderRadius: theme.borderRadius.base,
    backgroundColor: theme.colors.primary[50],
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: theme.spacing.sm,
  },
  transactionInfo: {
    flex: 1,
    minWidth: 0,
  },
  transactionNumber: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.textPrimary,
    marginBottom: theme.spacing.xs / 2,
  },
  transactionMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs / 2,
  },
  transactionDate: {
    fontSize: theme.fontSizes.xs,
    color: theme.commonColors.textSecondary,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs / 2,
    borderRadius: theme.borderRadius.full,
    gap: theme.spacing.xs / 2,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.semibold,
  },
  transactionDetails: {
    marginBottom: theme.spacing.md,
    paddingLeft: 56, // Align with transaction info
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.xs,
  },
  detailRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs / 2,
    flex: 1,
  },
  detailLabel: {
    fontSize: theme.fontSizes.xs,
    color: theme.commonColors.textSecondary,
  },
  detailValue: {
    fontSize: theme.fontSizes.xs,
    color: theme.commonColors.textPrimary,
    fontWeight: theme.fontWeights.medium,
    flexShrink: 1,
    textAlign: 'right',
  },
  transactionFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.commonColors.borderLight,
    marginTop: theme.spacing.xs,
  },
  footerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs / 2,
  },
  totalLabel: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.textPrimary,
  },
  totalAmount: {
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.success,
  },
  emptyList: {
    flex: 1,
  },
  loadMoreContainer: {
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadMoreText: {
    marginTop: 8,
    fontSize: 14,
    color: theme.commonColors.textSecondary,
  },
  loadMoreHint: {
    fontSize: 12,
    color: theme.colors.gray[400],
    fontStyle: 'italic',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: theme.commonColors.white,
    borderTopLeftRadius: theme.borderRadius.xl,
    borderTopRightRadius: theme.borderRadius.xl,
    width: '100%',
    maxHeight: '85%',
    minHeight: '50%',
    flexDirection: 'column',
    overflow: 'hidden',
    ...theme.shadows.xl,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: theme.commonColors.borderLight,
  },
  modalTitle: {
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.textPrimary,
  },
  closeButton: {
    fontSize: 24,
    color: theme.commonColors.textSecondary,
  },
  modalBody: {
    flexShrink: 1,
    flexGrow: 1,
  },
  modalBodyContent: {
    padding: theme.spacing.base,
    paddingBottom: theme.spacing.lg,
  },
  detailSection: {
    marginBottom: theme.spacing.lg,
  },
  detailSectionLast: {
    marginBottom: 0,
  },
  detailSectionTitle: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.textPrimary,
    marginBottom: theme.spacing.sm,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.commonColors.borderLight,
  },
  itemInfo: {
    flex: 1,
    marginRight: theme.spacing.sm,
  },
  itemName: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.textPrimary,
    marginBottom: theme.spacing.xs / 2,
  },
  itemQuantity: {
    fontSize: theme.fontSizes.xs,
    color: theme.commonColors.textSecondary,
  },
  itemTotal: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.textPrimary,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.sm,
  },
  totalRow: {
    marginTop: theme.spacing.sm,
    paddingTop: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.commonColors.borderLight,
  },
  summaryLabel: {
    fontSize: theme.fontSizes.sm,
    color: theme.commonColors.textSecondary,
  },
  summaryValue: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.textPrimary,
  },
  modalFooter: {
    paddingTop: theme.spacing.base,
    paddingHorizontal: theme.spacing.base,
    paddingBottom: theme.spacing.base,
    borderTopWidth: 1,
    borderTopColor: theme.commonColors.borderLight,
    backgroundColor: theme.commonColors.white,
    flexDirection: 'row',
    gap: theme.spacing.sm,
    ...theme.shadows.md,
  },
  buttonWrapper: {
    flex: 1,
    minWidth: 0,
  },
  footerButton: {
    width: '100%',
    minHeight: 48,
    paddingHorizontal: 12,
  },
  filterModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  filterModalContent: {
    backgroundColor: theme.commonColors.white,
    borderTopLeftRadius: theme.borderRadius.xl,
    borderTopRightRadius: theme.borderRadius.xl,
    maxHeight: '80%',
  },
  filterModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: theme.commonColors.borderLight,
  },
  filterModalTitle: {
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.textPrimary,
  },
  filterModalBody: {
    padding: theme.spacing.base,
    maxHeight: 400,
  },
  filterSection: {
    marginBottom: theme.spacing.lg,
  },
  filterLabel: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.textPrimary,
    marginBottom: theme.spacing.sm,
  },
  filterChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  filterChip: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.commonColors.bgPrimary,
    borderWidth: 1,
    borderColor: theme.commonColors.borderLight,
  },
  filterChipActive: {
    backgroundColor: theme.commonColors.primary,
    borderColor: theme.commonColors.primary,
  },
  filterChipText: {
    fontSize: theme.fontSizes.sm,
    color: theme.commonColors.textSecondary,
    fontWeight: theme.fontWeights.medium,
  },
  filterChipTextActive: {
    color: theme.commonColors.white,
    fontWeight: theme.fontWeights.semibold,
  },
  filterModalFooter: {
    flexDirection: 'row',
    paddingTop: theme.spacing.base,
    paddingHorizontal: theme.spacing.base,
    borderTopWidth: 1,
    borderTopColor: theme.commonColors.borderLight,
    gap: theme.spacing.sm,
    alignItems: 'stretch',
  },
});

export default TransactionHistoryScreen;
