import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TextInput, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { apiService } from '../../services/api';
import { Product, Customer } from '../../types';
import { formatCurrency, formatStockQuantity } from '../../utils/formatters';
import ProductSearch from './ProductSearch';
import Cart from './Cart';
import PaymentModal from './PaymentModal';
import CustomerSelect from './CustomerSelect';
import Button from '../common/Button';

interface CartItem {
  product: Product;
  quantity: number;
  discount?: number;
  subtotal?: number;
  total_price?: number;
  useWholesalePrice?: boolean;
}

const POSInterface: React.FC = () => {
  const { user } = useAuth();
  
  // State
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [totalDiscount, setTotalDiscount] = useState(0);
  const [totalDiscountInput, setTotalDiscountInput] = useState<string>('0');
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [loading, setLoading] = useState(false);

  const outletId = user?.outlet_id || user?.outlet?.id || undefined;

  // Calculate total 
  const calculateTotal = useCallback(() => {
    const subtotal = cart.reduce((sum, item) => sum + (item.subtotal || item.total_price || 0), 0);
    return subtotal - totalDiscount;
  }, [cart, totalDiscount]);

  // Handle total discount input change
  const handleTotalDiscountChange = (value: string) => {
    setTotalDiscountInput(value);
    const numValue = value === '' ? 0 : (Number(value) || 0);
    if (numValue >= 0) {
      setTotalDiscount(numValue);
    } else {
      setTotalDiscount(0);
    }
  };

  // Handle total discount input blur
  const handleTotalDiscountBlur = () => {
    const numValue = Number(totalDiscountInput) || 0;
    setTotalDiscount(numValue);
    setTotalDiscountInput(numValue === 0 ? '0' : numValue.toString());
  };

  // Get the active price for a cart item (wholesale or selling)
  const getItemPrice = (item: CartItem): number => {
    if (item.useWholesalePrice && item.product.wholesale_price && item.product.wholesale_price > 0) {
      return item.product.wholesale_price;
    }
    return item.product.selling_price;
  };

  const addToCart = (product: Product, quantity: number = 1) => {
    // Check stock availability
    const stockQuantity = product.stock_quantity || 0;
    const existingItem = cart.find(item => item.product.id === product.id);
    const currentCartQuantity = existingItem ? existingItem.quantity : 0;
    const totalQuantity = currentCartQuantity + quantity;

    if (stockQuantity <= 0) {
      Alert.alert('Error', `Produk ${product.name} tidak tersedia (stok habis)`);
      return;
    }

    if (totalQuantity > stockQuantity) {
      Alert.alert('Error', `Stok tidak mencukupi! Tersedia: ${stockQuantity}, diminta: ${totalQuantity}`);
      return;
    }

    if (existingItem) {
      const price = getItemPrice(existingItem);
      setCart(cart.map(item =>
        item.product.id === product.id
          ? { 
              ...item, 
              quantity: item.quantity + quantity, 
              subtotal: (item.quantity + quantity) * price - (item.discount || 0),
              total_price: (item.quantity + quantity) * price - (item.discount || 0)
            }
          : item
      ));
    } else {
      const price = product.selling_price;
      setCart([...cart, {
        product,
        quantity,
        discount: 0,
        subtotal: quantity * price,
        total_price: quantity * price,
      } as CartItem]);
    }
  };

  const removeFromCart = (productId: number) => {
    setCart(cart.filter(item => item.product.id !== productId));
  };

  const updateQuantity = (productId: number, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }

    const item = cart.find(i => i.product.id === productId);
    if (!item) return;

    const stockQuantity = item.product.stock_quantity || 0;
    if (quantity > stockQuantity) {
      Alert.alert('Error', `Stok tidak mencukupi! Stok tersedia: ${formatStockQuantity(stockQuantity)}`);
      return;
    }

    setCart(cart.map(item => {
      if (item.product.id === productId) {
        const price = getItemPrice(item);
        const discount = item.discount || 0;
        const newSubtotal = quantity * price - discount;
        return { 
          ...item, 
          quantity, 
          subtotal: newSubtotal,
          total_price: newSubtotal
        };
      }
      return item;
    }));
  };

  const updateItemDiscount = (productId: number, discount: number) => {
    setCart(cart.map(item => {
      if (item.product.id === productId) {
        const price = getItemPrice(item);
        const newSubtotal = item.quantity * price - discount;
        return { 
          ...item, 
          discount,
          subtotal: newSubtotal,
          total_price: newSubtotal
        };
      }
      return item;
    }));
  };

  // Toggle between selling price and wholesale price
  const toggleItemPriceType = (productId: number) => {
    setCart(cart.map(item => {
      if (item.product.id === productId) {
        const useWholesale = !item.useWholesalePrice;
        if (useWholesale && (!item.product.wholesale_price || item.product.wholesale_price <= 0)) {
          Alert.alert('Error', 'Produk ini tidak memiliki harga grosir');
          return item;
        }
        const price = useWholesale ? item.product.wholesale_price! : item.product.selling_price;
        const discount = item.discount || 0;
        return {
          ...item,
          useWholesalePrice: useWholesale,
          subtotal: item.quantity * price - discount,
          total_price: item.quantity * price - discount
        };
      }
      return item;
    }));
  };

  const handleBarcodeSearch = async (searchBarcode: string) => {
    if (!outletId) {
      Alert.alert('Error', 'Outlet belum ditentukan, tidak dapat memindai barcode');
      return;
    }

    setLoading(true);
    try {
      const response = await apiService.getProductByBarcode(searchBarcode.trim(), outletId!);
      if (response.success && response.data) {
        const product = response.data.product || response.data;
        addToCart(product);
      } else {
        Alert.alert('Error', response.message || 'Produk tidak ditemukan');
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Gagal mencari produk');
    } finally {
      setLoading(false);
    }
  };

  const clearCart = () => {
    setCart([]);
    setSelectedCustomer(null);
    setTotalDiscount(0);
    setTotalDiscountInput('0');
  };

  const subtotal = cart.reduce((sum, item) => sum + (item.subtotal || item.total_price || 0), 0);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <View style={styles.content}>
        {/* Product Search Section */}
        <View style={styles.productSection}>
          <ProductSearch
            onAddToCart={addToCart}
            onBarcodeSearch={handleBarcodeSearch}
            loading={loading}
          />
        </View>

        {/* Cart Section */}
        <View style={styles.cartSection}>
          <Text style={styles.cartTitle}>Keranjang ({cart.length})</Text>
          
          {/* Customer Select */}
          <CustomerSelect
            selectedCustomer={selectedCustomer}
            onCustomerSelect={setSelectedCustomer}
          />

          {/* Cart Items */}
          {cart.length === 0 ? (
            <View style={styles.emptyCart}>
              <Text style={styles.emptyCartText}>Keranjang kosong</Text>
            </View>
          ) : (
            <>
              <View style={styles.cartList}>
                <Cart
                  items={cart}
                  onUpdateQuantity={updateQuantity}
                  onUpdateDiscount={updateItemDiscount}
                  onRemoveItem={removeFromCart}
                  onTogglePriceType={toggleItemPriceType}
                />
              </View>

              {/* Total Section */}
              <View style={styles.totalSection}>
                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>Subtotal ({cart.length} item):</Text>
                  <Text style={styles.totalValue}>{formatCurrency(subtotal)}</Text>
                </View>

                <View style={styles.discountRow}>
                  <Text style={styles.discountLabel}>Diskon Total:</Text>
                  <TextInput
                    style={styles.discountInput}
                    value={totalDiscountInput}
                    onChangeText={(text) => handleTotalDiscountChange(text.replace(/[^0-9]/g, ''))}
                    onBlur={handleTotalDiscountBlur}
                    keyboardType="numeric"
                    placeholder="0"
                  />
                </View>

                <View style={styles.grandTotalRow}>
                  <Text style={styles.grandTotalLabel}>TOTAL:</Text>
                  <Text style={styles.grandTotalValue}>{formatCurrency(calculateTotal())}</Text>
                </View>
              </View>

              {/* Action Buttons */}
              <View style={styles.actionButtons}>
                <Button
                  title="Process Payment"
                  onPress={() => setShowPaymentModal(true)}
                  variant="success"
                  disabled={cart.length === 0}
                  style={styles.paymentButton}
                />
                <View style={styles.secondaryButtons}>
                  <Button
                    title="Clear"
                    onPress={clearCart}
                    variant="secondary"
                    disabled={cart.length === 0}
                    style={styles.secondaryButton}
                  />
                </View>
              </View>
            </>
          )}
        </View>
      </View>

      {/* Payment Modal */}
      <PaymentModal
        visible={showPaymentModal}
        total={calculateTotal()}
        cart={cart.map(item => ({
          product: item.product,
          quantity: item.quantity,
          discount: item.discount || 0,
          subtotal: item.subtotal || item.total_price || 0,
          useWholesalePrice: item.useWholesalePrice || false,
        }))}
        customer={selectedCustomer}
        totalDiscount={totalDiscount}
        onClose={() => setShowPaymentModal(false)}
        onPaymentComplete={clearCart}
      />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  content: {
    flex: 1,
    flexDirection: 'row',
  },
  productSection: {
    flex: 1,
    padding: 8,
  },
  cartSection: {
    width: 350,
    backgroundColor: '#fff',
    borderLeftWidth: 1,
    borderLeftColor: '#e5e7eb',
    padding: 16,
  },
  cartTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 16,
  },
  emptyCart: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyCartText: {
    fontSize: 16,
    color: '#6b7280',
  },
  cartList: {
    flex: 1,
  },
  totalSection: {
    paddingVertical: 16,
    borderTopWidth: 2,
    borderTopColor: '#e5e7eb',
    marginTop: 8,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  totalLabel: {
    fontSize: 14,
    color: '#6b7280',
  },
  totalValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },
  discountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  discountLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
    marginRight: 8,
  },
  discountInput: {
    flex: 1,
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    padding: 8,
    fontSize: 14,
    color: '#111827',
  },
  grandTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#d1d5db',
  },
  grandTotalLabel: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#111827',
  },
  grandTotalValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#10b981',
  },
  actionButtons: {
    marginTop: 16,
  },
  paymentButton: {
    marginBottom: 8,
  },
  secondaryButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  secondaryButton: {
    flex: 1,
  },
});

export default POSInterface;

