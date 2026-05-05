import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, TextInput, ScrollView, Alert } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import LottieView from 'lottie-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Customer, Product, ProductUnit } from '../../types';
import { apiService } from '../../services/api';
import { formatCurrency } from '../../utils/formatters';
import Button from '../common/Button';
import { theme } from '../../constants/theme';
import { useToast } from '../../contexts/ToastContext';
import { useAuth } from '../../contexts/AuthContext';
import { cacheInvalidationService } from '../../services/cacheInvalidationService';

interface CartItem {
  product: Product;
  quantity: number;
  discount: number;
  subtotal: number;

  useWholesalePrice?: boolean;
  unit_id?: number | null;
  unit?: ProductUnit | null;
  conversion_factor?: number;
}

interface PaymentModalProps {
  total: number;
  cart: CartItem[];
  customer: Customer | null;
  totalDiscount: number;
  visible: boolean;
  onClose: () => void;
  onPaymentComplete: () => void;
  onTransactionSuccess?: (transactionData: TransactionResponse, receiptData: any) => void;
}

interface TransactionResponse {
  id: number;
  transaction_number: string;
  total_amount: number;
  customer?: {
    name: string;
    loyalty_points?: number;
  };
}

type PaymentMethod = 'cash' | 'transfer' | 'qris' | 'e_wallet';

const PaymentModal: React.FC<PaymentModalProps> = ({
  total,
  cart,
  customer,
  totalDiscount,
  visible,
  onClose,
  onPaymentComplete,
  onTransactionSuccess,
}) => {
  const toast = useToast();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [paidAmount, setPaidAmount] = useState<number>(total);
  const [notes, setNotes] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [transactionData, setTransactionData] = useState<TransactionResponse | null>(null);

  const change = paidAmount - total;

  const getCartItemUnitPrice = (item: CartItem): number => {
    const conversion = item.conversion_factor || 1;
    const unit = item.unit;

    if (item.useWholesalePrice) {
      if (unit && unit.wholesale_price && Number(unit.wholesale_price) > 0) {
        return Number(unit.wholesale_price);
      }
      if (item.product.wholesale_price && item.product.wholesale_price > 0) {
        return item.product.wholesale_price * conversion;
      }
    }

    if (unit && unit.selling_price && Number(unit.selling_price) > 0) {
      return Number(unit.selling_price);
    }

    return (item.product.selling_price || 0) * conversion;
  };

  useEffect(() => {
    if (!visible) {
      // Reset when modal closes
      setTransactionData(null);
      setPaymentMethod('cash');
      setNotes('');
      setPaidAmount(total);
    }
  }, [visible, total]);

  useEffect(() => {
    if (paymentMethod !== 'cash') {
      setPaidAmount(total);
    }
  }, [paymentMethod, total]);


  // Round up to nearest multiple
  const roundUpToNearest = (value: number, multiple: number): number => {
    if (value % multiple === 0) return value;
    return Math.ceil(value / multiple) * multiple;
  };

  // Calculate smart quick amount buttons
  const getQuickAmounts = (): number[] => {
    const baseAmount = roundUpToNearest(total, 10000);
    const rounded50k = roundUpToNearest(total, 50000);
    const option2 = rounded50k > baseAmount ? rounded50k : roundUpToNearest(baseAmount + 50000, 10000);
    const rounded100k = roundUpToNearest(total, 100000);
    const option3 = rounded100k > option2
      ? rounded100k
      : roundUpToNearest(option2 + 50000, 10000);

    const amounts = [baseAmount, option2, option3]
      .filter((amount, index, arr) => arr.indexOf(amount) === index)
      .sort((a, b) => a - b);

    const finalAmounts: number[] = [amounts[0]];
    for (let i = 1; i < amounts.length && finalAmounts.length < 3; i++) {
      const diff = amounts[i] - finalAmounts[finalAmounts.length - 1];
      if (diff >= 10000) {
        finalAmounts.push(amounts[i]);
      } else {
        finalAmounts.push(roundUpToNearest(finalAmounts[finalAmounts.length - 1] + 50000, 10000));
      }
    }

    while (finalAmounts.length < 3) {
      const last = finalAmounts[finalAmounts.length - 1];
      finalAmounts.push(roundUpToNearest(last + 50000, 10000));
    }

    return finalAmounts.slice(0, 3);
  };

  const quickAmounts = getQuickAmounts();

  const handlePayment = async () => {
    if (paymentMethod === 'cash' && paidAmount < total) {
      toast.error('Jumlah bayar tidak mencukupi');
      return;
    }

    setLoading(true);

    try {
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const day = String(now.getDate()).padStart(2, '0');
      const hours = String(now.getHours()).padStart(2, '0');
      const minutes = String(now.getMinutes()).padStart(2, '0');
      const seconds = String(now.getSeconds()).padStart(2, '0');

      // Use item.subtotal directly like web version
      const subtotal = cart.reduce((sum, item) => sum + item.subtotal, 0);

      const transactionDataPayload = {
        customer_id: customer?.id || null,
        payment_method: paymentMethod,
        transaction_date: `${year}-${month}-${day}T${hours}:${minutes}:${seconds}`,
        subtotal: subtotal,
        discount_amount: totalDiscount,
        tax_amount: 0,
        total_amount: total,
        paid_amount: paidAmount,
        change_amount: change,
        items: cart.map(item => {
          const conversion = item.conversion_factor || 1;
          let unitPrice = getCartItemUnitPrice(item);

          if (!unitPrice || unitPrice <= 0) {
            unitPrice = (item.product.selling_price || 0) * conversion;
          }

          return {
            product_id: item.product.id,
            quantity: item.quantity,
            unit_price: Number(unitPrice),
            discount_amount: item.discount || 0,
            total_price: item.subtotal,
            unit_id: item.unit_id,
            conversion_factor: conversion
          };
        }),
        notes: notes || null
      };

      const response = await apiService.createTransaction(transactionDataPayload);

      if (response.success && response.data) {
        setTransactionData(response.data);

        const transactionNumber = response.data.transaction_number || response.data.id;

        // Show success toast
        let message = `Transaksi berhasil! No: ${transactionNumber}`;

        // Show loyalty points if customer exists
        if (customer && response.data.customer) {
          const newPoints = response.data.customer.loyalty_points || customer.loyalty_points || 0;
          const oldPoints = customer.loyalty_points || 0;
          const pointsEarned = newPoints - oldPoints;

          if (pointsEarned > 0) {
            message += `\n\nPelanggan mendapatkan ${pointsEarned} poin!`;
            message += `\nTotal poin sekarang: ${newPoints}`;
          }
        }

        if (change > 0) {
          message += `\n\nKembalian: ${formatCurrency(change)}`;
        }

        toast.success(message);

        // Invalidate cache after successful transaction
        try {
          await cacheInvalidationService.invalidateAfterTransaction();

          // Invalidate product stock for items sold
          const soldProductIds = cart.map(item => item.product.id);
          await cacheInvalidationService.invalidateProductStock(soldProductIds);
        } catch (invalidationError) {
          console.error('Error invalidating cache after transaction:', invalidationError);
          // Don't fail transaction if cache invalidation fails
        }

        // Prepare receipt data (don't print yet, wait for confirmation)
        const receiptData = {
          transaction_id: transactionNumber,
          date: new Date().toLocaleDateString('id-ID'),
          time: new Date().toLocaleTimeString('id-ID'),
          cashier_name: user?.name || 'Kasir',
          customer_name: customer?.name || undefined,
          items: cart.map(item => ({
            name: item.product.name,
            quantity: item.quantity,
            price: getCartItemUnitPrice(item),
            total: item.subtotal,
          })),
          subtotal: subtotal,
          tax: 0,
          discount: totalDiscount,
          total: total,
          payment_method: paymentMethod,
          paid_amount: paidAmount,
          change: change,
          company_name: 'KASIR POS SYSTEM',
          company_address: 'Alamat Toko',
          company_phone: 'Telp: -',
          receipt_footer: 'Terima kasih atas kunjungan Anda!',
        };

        // Store receipt data
        setLoading(false);

        // Close payment modal first
        onClose();

        // Notify parent component about successful transaction
        // Parent will handle showing print confirmation modal
        if (onTransactionSuccess) {
          onTransactionSuccess(response.data, receiptData);
        }
      } else {
        toast.error(response.message || 'Gagal membuat transaksi');
        setLoading(false);
      }
    } catch (error: any) {
      console.error('Payment error:', error);
      const status = error.response?.status;
      const message = error.response?.data?.message || error.message || 'Gagal memproses pembayaran';

      if (status === 401) {
        toast.error('Sesi telah berakhir, silakan login kembali');
      } else if (status === 403) {
        toast.error('Akses ditolak');
      } else if (status === 422) {
        toast.error('Data tidak valid: ' + message);
      } else {
        toast.error(message);
      }
      setLoading(false);
    }
  };

  const handleTempo = async () => {
    // Validation: Customer is recommended for Tempo
    if (!customer) {
      Alert.alert(
        'Konfirmasi',
        'Transaksi Tempo tanpa pelanggan terpilih.\nLanjutkan sebagai "Tanpa Nama"?',
        [
          { text: 'Batal', style: 'cancel' },
          {
            text: 'Lanjut',
            onPress: () => processTempoTransaction()
          }
        ]
      );
      return;
    }
    processTempoTransaction();
  };

  const processTempoTransaction = async () => {
    setLoading(true);

    try {
      const now = new Date();
      // Format as YYYY-MM-DDTHH:mm:ss
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const day = String(now.getDate()).padStart(2, '0');
      const hours = String(now.getHours()).padStart(2, '0');
      const minutes = String(now.getMinutes()).padStart(2, '0');
      const seconds = String(now.getSeconds()).padStart(2, '0');

      const subtotal = cart.reduce((sum, item) => sum + item.subtotal, 0);

      const transactionDataPayload = {
        customer_id: customer?.id || null,
        payment_method: paymentMethod === 'e_wallet' ? 'e_wallet' : paymentMethod, // Placeholder
        transaction_date: `${year}-${month}-${day}T${hours}:${minutes}:${seconds}`,
        subtotal: subtotal,
        discount_amount: totalDiscount,
        tax_amount: 0,
        total_amount: total,
        paid_amount: 0, // 0 for Tempo
        change_amount: 0,
        status: 'pending', // Important: Pending status
        items: cart.map(item => {
          const conversion = item.conversion_factor || 1;
          let unitPrice = getCartItemUnitPrice(item);

          if (!unitPrice || unitPrice <= 0) {
            unitPrice = (item.product.selling_price || 0) * conversion;
          }

          return {
            product_id: item.product.id,
            quantity: item.quantity,
            unit_price: Number(unitPrice),
            discount_amount: item.discount || 0,
            total_price: item.subtotal,
            unit_id: item.unit_id,
            conversion_factor: conversion
          };
        }),
        notes: notes ? `${notes} (TEMPO)` : 'TEMPO / BELUM LUNAS'
      };

      const response = await apiService.createTransaction(transactionDataPayload);

      if (response.success && response.data) {
        setTransactionData(response.data);
        const transactionNumber = response.data.transaction_number || response.data.id;

        toast.success(`Transaksi Tempo Berhasil! No: ${transactionNumber}`);

        // Invalidate cache
        try {
          await cacheInvalidationService.invalidateAfterTransaction();
          const soldProductIds = cart.map(item => item.product.id);
          await cacheInvalidationService.invalidateProductStock(soldProductIds);
        } catch (error) {
          console.error('Cache invalidation error', error);
        }

        // Prepare receipt data
        const receiptData = {
          transaction_id: transactionNumber,
          date: new Date().toLocaleDateString('id-ID'),
          time: new Date().toLocaleTimeString('id-ID'),
          cashier_name: user?.name || 'Kasir',
          customer_name: customer?.name || undefined,
          items: cart.map(item => ({
            name: item.product.name,
            quantity: item.quantity,
            price: getCartItemUnitPrice(item),
            total: item.subtotal,
          })),
          subtotal: subtotal,
          tax: 0,
          discount: totalDiscount,
          total: total,
          payment_method: 'TEMPO',
          paid_amount: 0,
          change: 0,
          company_name: 'KASIR POS SYSTEM',
          company_address: 'Alamat Toko',
          company_phone: 'Telp: -',
          receipt_footer: 'TAGIHAN / BELUM LUNAS',
        };

        setLoading(false);
        onClose();

        if (onTransactionSuccess) {
          onTransactionSuccess(response.data, receiptData);
        }
      } else {
        toast.error(response.message || 'Gagal menyimpan transaksi tempo');
        setLoading(false);
      }
    } catch (error: any) {
      console.error('Tempo error:', error);
      toast.error(error.message || 'Gagal menyimpan transaksi tempo');
      setLoading(false);
    }
  };



  const subtotal = cart.reduce((sum, item) => sum + item.subtotal, 0);
  const itemDiscounts = cart.reduce((sum, item) => sum + (item.discount || 0), 0);

  if (!visible) return null;

  const paymentMethods = [
    { id: 'cash', name: 'Tunai', icon: 'cash' },
    { id: 'transfer', name: 'Transfer', icon: 'bank-transfer' },
    { id: 'qris', name: 'QRIS', icon: 'qrcode' },
    { id: 'e_wallet', name: 'E-Wallet', icon: 'wallet' },
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        {loading && (
          <View style={styles.processingOverlay}>
            <LottieView
              source={require('../../../assets/Loader Payment Credit Card.json')}
              autoPlay
              loop
              style={styles.paymentLoader}
            />
            <Text style={styles.processingText}>Memproses pembayaran...</Text>
          </View>
        )}
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={onClose}
          disabled={loading}
        />
        <View style={[styles.modalContent, loading && styles.modalContentLoading]}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>💳 Pembayaran</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <MaterialCommunityIcons name="close" size={24} color={theme.commonColors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.content}
            contentContainerStyle={[styles.contentContainer, { paddingBottom: theme.spacing.base }]}
            showsVerticalScrollIndicator={true}
            nestedScrollEnabled={true}
            keyboardShouldPersistTaps="handled"
          >
            {/* Order Summary */}
            <View style={styles.summaryCard}>
              <Text style={styles.summaryTitle}>Ringkasan Pesanan</Text>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Subtotal ({cart.length} item):</Text>
                <Text style={styles.summaryValue}>{formatCurrency(subtotal)}</Text>
              </View>
              {(itemDiscounts > 0 || totalDiscount > 0) && (
                <>
                  {itemDiscounts > 0 && (
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>Diskon Item:</Text>
                      <Text style={styles.summaryValue}>-{formatCurrency(itemDiscounts)}</Text>
                    </View>
                  )}
                  {totalDiscount > 0 && (
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>Diskon Total:</Text>
                      <Text style={[styles.summaryValue, styles.discountValue]}>-{formatCurrency(totalDiscount)}</Text>
                    </View>
                  )}
                </>
              )}
              <View style={[styles.summaryRow, styles.totalRow]}>
                <Text style={styles.totalLabel}>Total:</Text>
                <Text style={styles.totalValue}>{formatCurrency(total)}</Text>
              </View>

              {customer && (
                <View style={styles.customerInfo}>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Pelanggan:</Text>
                    <Text style={styles.summaryValue} numberOfLines={1}>{customer.name}</Text>
                  </View>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Poin saat ini:</Text>
                    <Text style={styles.summaryValue}>{customer.loyalty_points || 0} poin</Text>
                  </View>
                </View>
              )}
            </View>

            {/* Payment Method */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Metode Pembayaran</Text>
              <View style={styles.paymentMethods}>
                {paymentMethods.map((method) => (
                  <TouchableOpacity
                    key={method.id}
                    onPress={() => setPaymentMethod(method.id as PaymentMethod)}
                    style={[
                      styles.paymentMethodButton,
                      paymentMethod === method.id && styles.paymentMethodButtonActive,
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={method.icon as any}
                      size={20}
                      color={paymentMethod === method.id ? '#fff' : theme.commonColors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.paymentMethodText,
                        paymentMethod === method.id && styles.paymentMethodTextActive,
                      ]}
                    >
                      {method.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Payment Amount */}
            {paymentMethod === 'cash' && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Jumlah Bayar</Text>
                <TextInput
                  style={styles.amountInput}
                  value={paidAmount.toString()}
                  onChangeText={(text) => setPaidAmount(Number(text) || 0)}
                  keyboardType="numeric"
                  placeholder="0"
                />

                <View style={styles.quickAmounts}>
                  {quickAmounts.map((amount) => (
                    <TouchableOpacity
                      key={amount}
                      onPress={() => setPaidAmount(amount)}
                      style={styles.quickAmountButton}
                    >
                      <Text style={styles.quickAmountText}>{formatCurrency(amount)}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {paidAmount >= total && (
                  <View style={styles.changeCard}>
                    <Text style={styles.changeLabel}>Kembalian:</Text>
                    <Text style={styles.changeValue}>{formatCurrency(change)}</Text>
                  </View>
                )}
              </View>
            )}

            {/* Non-cash info */}
            {paymentMethod !== 'cash' && (
              <View style={styles.infoCard}>
                <Text style={styles.infoText}>
                  {paymentMethod === 'transfer' && 'Silakan transfer ke rekening yang tersedia'}
                  {paymentMethod === 'qris' && 'Silakan scan QR Code untuk pembayaran'}
                  {paymentMethod === 'e_wallet' && 'Silakan gunakan aplikasi e-wallet Anda'}
                </Text>
              </View>
            )}

            {/* Notes */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Catatan (Opsional)</Text>
              <TextInput
                style={styles.notesInput}
                value={notes}
                onChangeText={setNotes}
                placeholder="Tambahkan catatan..."
                multiline
                numberOfLines={2}
              />
            </View>
          </ScrollView>

          {/* Footer */}
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, theme.spacing.md) }]}>
            <View style={styles.buttonWrapper}>
              <Button
                title="Batal"
                onPress={onClose}
                variant="secondary"
                style={styles.footerButton}
                disabled={loading || !!transactionData}
              />
            </View>
            <View style={styles.buttonWrapper}>
              <Button
                title="Bayar Nanti"
                onPress={handleTempo}
                variant="warning"
                style={styles.footerButton}
                disabled={loading || !!transactionData}
              />
            </View>
            <View style={styles.buttonWrapper}>
              <Button
                title={loading ? 'Memproses...' : transactionData ? 'Selesai' : 'Bayar'}
                onPress={handlePayment}
                variant="success"
                loading={loading}
                disabled={loading || (paymentMethod === 'cash' && paidAmount < total) || !!transactionData}
                icon={!loading && !transactionData ? 'printer' : undefined}
                iconPosition="left"
                style={styles.footerButton}
              />
            </View>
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
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    width: '100%',
    maxHeight: '85%',
    flexDirection: 'column',
    overflow: 'hidden',
    ...theme.shadows.xl,
  },
  modalContentLoading: {
    opacity: 0.6,
  },
  processingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  paymentLoader: {
    width: 150,
    height: 150,
  },
  processingText: {
    marginTop: theme.spacing.lg,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.textPrimary,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.commonColors.borderLight,
  },
  headerTitle: {
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.textPrimary,
  },
  closeButton: {
    padding: theme.spacing.xs,
    borderRadius: theme.borderRadius.sm,
  },
  content: {
    flexShrink: 1,
  },
  contentContainer: {
    padding: theme.spacing.md,
    paddingBottom: theme.spacing.xl,
  },
  summaryCard: {
    backgroundColor: theme.colors.gray[50],
    borderRadius: theme.borderRadius.base,
    padding: theme.spacing.sm,
    marginBottom: theme.spacing.base,
  },
  summaryTitle: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.textPrimary,
    marginBottom: theme.spacing.sm,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.xs / 2,
  },
  summaryLabel: {
    fontSize: theme.fontSizes.sm,
    color: theme.commonColors.textSecondary,
  },
  summaryValue: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.textPrimary,
  },
  discountValue: {
    color: theme.commonColors.danger,
    fontWeight: theme.fontWeights.semibold,
  },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: theme.commonColors.borderLight,
    paddingTop: theme.spacing.sm,
    marginTop: theme.spacing.sm,
    marginBottom: 0,
  },
  totalLabel: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.textPrimary,
  },
  totalValue: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.textPrimary,
  },
  customerInfo: {
    marginTop: theme.spacing.sm,
    paddingTop: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.commonColors.borderLight,
  },
  section: {
    marginBottom: theme.spacing.base,
  },
  sectionTitle: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.textPrimary,
    marginBottom: theme.spacing.sm,
  },
  paymentMethods: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.xs,
  },
  paymentMethodButton: {
    flex: 1,
    minWidth: '45%',
    padding: theme.spacing.sm,
    borderRadius: theme.borderRadius.base,
    borderWidth: 1,
    borderColor: theme.commonColors.borderMedium,
    backgroundColor: theme.colors.gray[50],
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  paymentMethodButtonActive: {
    backgroundColor: theme.commonColors.primary,
    borderColor: theme.commonColors.primary,
  },
  paymentMethodText: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.textSecondary,
  },
  paymentMethodTextActive: {
    color: '#fff',
  },
  amountInput: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: theme.commonColors.borderMedium,
    borderRadius: theme.borderRadius.base,
    padding: theme.spacing.sm,
    fontSize: theme.fontSizes.base,
    marginBottom: theme.spacing.sm,
    color: theme.commonColors.textPrimary,
  },
  quickAmounts: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  quickAmountButton: {
    flex: 1,
    padding: theme.spacing.sm,
    backgroundColor: theme.colors.gray[100],
    borderRadius: theme.borderRadius.base,
    alignItems: 'center',
  },
  quickAmountText: {
    fontSize: theme.fontSizes.xs,
    color: theme.commonColors.textPrimary,
  },
  changeCard: {
    backgroundColor: theme.colors.success[50],
    borderRadius: theme.borderRadius.base,
    padding: theme.spacing.sm,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  changeLabel: {
    fontSize: theme.fontSizes.xs,
    color: theme.colors.success[700],
  },
  changeValue: {
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold,
    color: theme.colors.success[700],
  },
  infoCard: {
    backgroundColor: theme.colors.primary[50],
    borderRadius: theme.borderRadius.base,
    padding: theme.spacing.sm,
    marginBottom: theme.spacing.base,
  },
  infoText: {
    fontSize: theme.fontSizes.xs,
    color: theme.colors.primary[700],
  },
  notesInput: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: theme.commonColors.borderMedium,
    borderRadius: theme.borderRadius.base,
    padding: theme.spacing.sm,
    fontSize: theme.fontSizes.sm,
    minHeight: 60,
    textAlignVertical: 'top',
    color: theme.commonColors.textPrimary,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
    paddingTop: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.commonColors.borderLight,
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: -2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 5,
  },
  buttonWrapper: {
    flex: 1,
    minWidth: 0,
    alignSelf: 'stretch',
  },
  footerButton: {
    width: '100%',
    minHeight: 48,
    paddingHorizontal: 12,
    alignSelf: 'stretch',
  },
});

export default PaymentModal;

