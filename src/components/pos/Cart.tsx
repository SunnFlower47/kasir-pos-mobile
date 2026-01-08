import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, ScrollView, Image } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Product } from '../../types';
import { formatCurrency, formatStockQuantity } from '../../utils/formatters';
import { theme } from '../../constants/theme';

interface CartItem {
  product: Product;
  quantity: number;
  discount?: number;
  subtotal?: number;
  total_price?: number;
  useWholesalePrice?: boolean;
}

interface CartProps {
  items: CartItem[];
  onUpdateQuantity: (productId: number, quantity: number) => void;
  onUpdateDiscount: (productId: number, discount: number) => void;
  onRemoveItem: (productId: number) => void;
  onTogglePriceType: (productId: number) => void;
}

const Cart: React.FC<CartProps> = ({
  items,
  onUpdateQuantity,
  onUpdateDiscount,
  onRemoveItem,
  onTogglePriceType
}) => {
  const [quantityInputs, setQuantityInputs] = useState<Record<number, string>>({});
  const [discountInputs, setDiscountInputs] = useState<Record<number, string>>({});

  useEffect(() => {
    setQuantityInputs(prev => {
      const updated: Record<number, string> = {};
      items.forEach(item => {
        updated[item.product.id] = item.quantity.toString();
      });
      return updated;
    });

    setDiscountInputs(prev => {
      const updated: Record<number, string> = {};
      items.forEach(item => {
        updated[item.product.id] = (item.discount || 0) === 0 ? '' : (item.discount || 0).toString();
      });
      return updated;
    });
  }, [items]);

  const getDisplayPrice = (item: CartItem): number => {
    if (item.useWholesalePrice && item.product.wholesale_price && item.product.wholesale_price > 0) {
      return item.product.wholesale_price;
    }
    return item.product.selling_price;
  };

  const hasWholesalePrice = (product: Product): boolean => {
    return (product.wholesale_price || 0) > 0;
  };

  // Debounce refs untuk quantity changes
  const quantityTimeoutRef = useRef<Record<number, ReturnType<typeof setTimeout>>>({});

  const handleQuantityChange = (productId: number, value: string) => {
    // Update input immediately for responsive UI
    setQuantityInputs(prev => ({ ...prev, [productId]: value }));

    // Clear previous timeout for this product
    if (quantityTimeoutRef.current[productId]) {
      clearTimeout(quantityTimeoutRef.current[productId]);
    }

    // Allow empty string for typing
    if (value === '' || value === '.') {
      return;
    }

    const numValue = parseFloat(value);
    if (!isNaN(numValue) && numValue >= 0.001) {
      const item = items.find(i => i.product.id === productId);
      if (item) {
        const stockQuantity = item.product.stock_quantity || 0;
        if (numValue <= stockQuantity) {
          // Debounce quantity update (300ms delay)
          quantityTimeoutRef.current[productId] = setTimeout(() => {
            onUpdateQuantity(productId, numValue);
          }, 300);
        }
      }
    }
  };

  // Cleanup timeouts on unmount
  useEffect(() => {
    const currentRef = quantityTimeoutRef;
    return () => {
      const timeouts = Object.values(currentRef.current);
      timeouts.forEach(timeout => {
        if (timeout) clearTimeout(timeout);
      });
    };
  }, []);

  const handleQuantityBlur = (productId: number, currentValue: string) => {
    // Clear any pending timeout
    if (quantityTimeoutRef.current[productId]) {
      clearTimeout(quantityTimeoutRef.current[productId]);
      delete quantityTimeoutRef.current[productId];
    }

    const numValue = parseFloat(currentValue);
    const item = items.find(i => i.product.id === productId);

    if (!item) return;

    const stockQuantity = item.product.stock_quantity || 0;

    if (isNaN(numValue) || numValue < 0.001) {
      // Set minimum quantity to 0.001
      onUpdateQuantity(productId, 0.001);
      setQuantityInputs(prev => ({ ...prev, [productId]: '0.001' }));
    } else if (numValue > stockQuantity) {
      onUpdateQuantity(productId, stockQuantity);
      setQuantityInputs(prev => ({ ...prev, [productId]: stockQuantity.toString() }));
    } else {
      // Immediately update if value is valid
      onUpdateQuantity(productId, numValue);
      setQuantityInputs(prev => ({ ...prev, [productId]: numValue.toString() }));
    }
  };

  // Debounce refs untuk discount changes
  const discountTimeoutRef = useRef<Record<number, ReturnType<typeof setTimeout>>>({});

  const handleDiscountChange = (productId: number, value: string) => {
    // Update input immediately for responsive UI
    setDiscountInputs(prev => ({ ...prev, [productId]: value }));

    // Clear previous timeout for this product
    if (discountTimeoutRef.current[productId]) {
      clearTimeout(discountTimeoutRef.current[productId]);
    }

    const numValue = parseInt(value);
    if (!isNaN(numValue) && numValue >= 0) {
      // Debounce discount update (300ms delay)
      discountTimeoutRef.current[productId] = setTimeout(() => {
        onUpdateDiscount(productId, numValue);
      }, 300);
    }
  };

  // Cleanup timeouts on unmount
  useEffect(() => {
    const currentRef = discountTimeoutRef;
    return () => {
      const timeouts = Object.values(currentRef.current);
      timeouts.forEach(timeout => {
        if (timeout) clearTimeout(timeout);
      });
    };
  }, []);

  const handleDiscountBlur = (productId: number, currentValue: string) => {
    // Clear any pending timeout
    if (discountTimeoutRef.current[productId]) {
      clearTimeout(discountTimeoutRef.current[productId]);
      delete discountTimeoutRef.current[productId];
    }

    const numValue = parseInt(currentValue);
    if (isNaN(numValue) || numValue < 0 || currentValue === '') {
      onUpdateDiscount(productId, 0);
      setDiscountInputs(prev => ({ ...prev, [productId]: '' }));
    } else {
      // Immediately update if value is valid
      onUpdateDiscount(productId, numValue);
      setDiscountInputs(prev => ({ ...prev, [productId]: numValue.toString() }));
    }
  };

  if (items.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Image
          source={require('../../../assets/images/empty-chart.jpg')}
          style={styles.emptyIllustration}
          resizeMode="contain"
        />
        <Text style={styles.emptyTitle}>Keranjang Kosong</Text>
        <Text style={styles.emptyText}>Tambahkan produk ke keranjang untuk melanjutkan</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      {items.map((item) => {
        const displayPrice = getDisplayPrice(item);
        const subtotal = item.subtotal || item.total_price || (item.quantity * displayPrice - (item.discount || 0));

        return (
          <View key={item.product.id} style={styles.cartItem}>
            <View style={styles.itemHeader}>
              <View style={styles.itemInfo}>
                <Text style={styles.itemName} numberOfLines={1}>
                  {item.product.name}
                </Text>
                <View style={styles.priceRow}>
                  <Text style={[styles.itemPrice, item.useWholesalePrice && styles.wholesalePrice]}>
                    {formatCurrency(displayPrice)}
                  </Text>
                  {item.useWholesalePrice && (
                    <Text style={styles.wholesaleBadge}>Grosir</Text>
                  )}
                </View>
                {hasWholesalePrice(item.product) && (
                  <TouchableOpacity
                    onPress={() => onTogglePriceType(item.product.id)}
                    style={styles.togglePriceButton}
                  >
                    <Text style={styles.togglePriceText}>
                      {item.useWholesalePrice
                        ? `Harga Eceran: ${formatCurrency(item.product.selling_price)}`
                        : `Harga Grosir: ${formatCurrency(item.product.wholesale_price || 0)}`
                      }
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
              <TouchableOpacity
                onPress={() => onRemoveItem(item.product.id)}
                style={styles.removeButton}
              >
                <Text style={styles.removeButtonText}>×</Text>
              </TouchableOpacity>
            </View>

            {/* Stock Information */}
            <View style={styles.stockInfoContainer}>
              <View style={styles.stockRow}>
                <MaterialCommunityIcons
                  name={(item.product.stock_quantity || 0) <= 0 ? 'alert-circle' : 'package-variant'}
                  size={14}
                  color={(item.product.stock_quantity || 0) <= 0 ? theme.colors.danger[500] : theme.colors.gray[600]}
                />
                <Text style={[
                  styles.stockText,
                  (item.product.stock_quantity || 0) <= 0 && styles.stockTextOut,
                  item.quantity > (item.product.stock_quantity || 0) && styles.stockTextWarning
                ]}>
                  Stok tersedia: {formatStockQuantity(item.product.stock_quantity)} {item.product.unit?.name || 'pcs'}
                </Text>
              </View>
              {item.quantity > (item.product.stock_quantity || 0) && (
                <Text style={styles.stockWarning}>
                  ⚠️ Jumlah melebihi stok tersedia
                </Text>
              )}
            </View>

            <View style={styles.quantityRow}>
              <View style={styles.quantityControls}>
                <TouchableOpacity
                  onPress={() => {
                    const newQuantity = Math.max(0.001, item.quantity - 1);
                    onUpdateQuantity(item.product.id, newQuantity);
                    setQuantityInputs(prev => ({ ...prev, [item.product.id]: newQuantity.toString() }));
                  }}
                  style={[styles.qtyButton, item.quantity <= 0.001 && styles.qtyButtonDisabled]}
                  disabled={item.quantity <= 0.001}
                >
                  <Text style={styles.qtyButtonText}>−</Text>
                </TouchableOpacity>
                <TextInput
                  style={[
                    styles.quantityInput,
                    item.quantity > (item.product.stock_quantity || 0) && styles.quantityInputWarning
                  ]}
                  value={quantityInputs[item.product.id] ?? item.quantity.toString()}
                  onChangeText={(value) => handleQuantityChange(item.product.id, value)}
                  onBlur={() => handleQuantityBlur(item.product.id, quantityInputs[item.product.id] || item.quantity.toString())}
                  keyboardType="decimal-pad"
                  placeholder={`Max: ${formatStockQuantity(item.product.stock_quantity)}`}
                  placeholderTextColor={theme.colors.gray[400]}
                />
                <TouchableOpacity
                  onPress={() => {
                    const newQuantity = item.quantity + 1;
                    onUpdateQuantity(item.product.id, newQuantity);
                    setQuantityInputs(prev => ({ ...prev, [item.product.id]: newQuantity.toString() }));
                  }}
                  style={[
                    styles.qtyButton,
                    (item.product.stock_quantity || 0) <= item.quantity && styles.qtyButtonDisabled
                  ]}
                  disabled={(item.product.stock_quantity || 0) <= item.quantity}
                >
                  <Text style={styles.qtyButtonText}>+</Text>
                </TouchableOpacity>
                <Text style={styles.unitText}>{item.product.unit?.name || 'pcs'}</Text>
              </View>
              <Text style={styles.itemTotal}>{formatCurrency(subtotal)}</Text>
            </View>

            {(item.discount || 0) > 0 && (
              <View style={styles.discountRow}>
                <Text style={styles.discountLabel}>Diskon:</Text>
                <TextInput
                  style={styles.discountInput}
                  value={discountInputs[item.product.id] ?? ((item.discount || 0) === 0 ? '' : (item.discount || 0).toString())}
                  onChangeText={(value) => handleDiscountChange(item.product.id, value)}
                  onBlur={() => handleDiscountBlur(item.product.id, discountInputs[item.product.id] || '0')}
                  keyboardType="numeric"
                  placeholder="0"
                />
              </View>
            )}

            <Text style={styles.calculationText}>
              {item.quantity} × {formatCurrency(displayPrice)}
              {(item.discount || 0) > 0 && (
                <Text style={styles.discountText}> - {formatCurrency(item.discount || 0)}</Text>
              )}
            </Text>
          </View>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingVertical: 8,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  emptyIllustration: {
    width: 200,
    height: 200,
    marginBottom: theme.spacing.lg,
  },
  emptyTitle: {
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.textPrimary,
    marginBottom: theme.spacing.sm,
  },
  emptyText: {
    fontSize: theme.fontSizes.base,
    color: theme.commonColors.textSecondary,
    textAlign: 'center',
  },
  emptySubtext: {
    fontSize: 14,
    color: '#9ca3af',
  },
  cartItem: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    marginHorizontal: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  itemInfo: {
    flex: 1,
    marginRight: 10,
  },
  itemName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 4,
    lineHeight: 18,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    flexWrap: 'wrap',
  },
  itemPrice: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#2563eb',
    marginRight: 6,
  },
  wholesalePrice: {
    color: '#10b981',
  },
  wholesaleBadge: {
    fontSize: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: '#d1fae5',
    color: '#065f46',
    borderRadius: 4,
    fontWeight: '600',
  },
  togglePriceButton: {
    marginTop: 2,
    paddingVertical: 1,
  },
  togglePriceText: {
    fontSize: 10,
    color: '#6b7280',
  },
  removeButton: {
    width: 28,
    height: 28,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 14,
    backgroundColor: '#fef2f2',
  },
  removeButtonText: {
    fontSize: 20,
    color: '#ef4444',
    fontWeight: 'bold',
    lineHeight: 20,
  },
  stockInfoContainer: {
    marginBottom: 8,
    paddingVertical: 6,
    paddingHorizontal: 8,
    backgroundColor: '#f9fafb',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  stockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stockText: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '500',
  },
  stockTextOut: {
    color: theme.colors.danger[600],
    fontWeight: '600',
  },
  stockTextWarning: {
    color: '#f59e0b',
    fontWeight: '600',
  },
  stockWarning: {
    fontSize: 11,
    color: theme.colors.danger[600],
    fontWeight: '600',
    marginTop: 4,
  },
  quantityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
  },
  quantityControls: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  qtyButton: {
    width: 32,
    height: 32,
    borderRadius: 6,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  qtyButtonDisabled: {
    opacity: 0.4,
    backgroundColor: '#f9fafb',
  },
  qtyButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#111827',
    lineHeight: 18,
  },
  quantityInput: {
    minWidth: 50,
    marginHorizontal: 8,
    paddingVertical: 6,
    paddingHorizontal: 6,
    textAlign: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 6,
    fontSize: 13,
    fontWeight: '600',
    backgroundColor: '#fff',
    color: '#111827',
  },
  quantityInputWarning: {
    borderColor: theme.colors.danger[400],
    backgroundColor: '#fef2f2',
    color: theme.colors.danger[700],
  },
  unitText: {
    fontSize: 11,
    color: '#6b7280',
    marginLeft: 6,
    fontWeight: '500',
  },
  itemTotal: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#10b981',
    marginLeft: 10,
  },
  discountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
  },
  discountLabel: {
    fontSize: 11,
    color: '#6b7280',
    marginRight: 8,
    fontWeight: '500',
  },
  discountInput: {
    width: 70,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 6,
    fontSize: 11,
    backgroundColor: '#fff',
  },
  calculationText: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 2,
    fontStyle: 'italic',
  },
  discountText: {
    color: '#ef4444',
  },
});

export default Cart;

