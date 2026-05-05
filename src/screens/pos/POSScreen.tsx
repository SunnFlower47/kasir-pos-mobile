import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Alert,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Animated,
  Easing,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useAuth } from '../../contexts/AuthContext';
import { apiService } from '../../services/api';    
import { Product, Customer } from '../../types';
import { formatCurrency, formatStockQuantity } from '../../utils/formatters';
import { useToast } from '../../contexts/ToastContext';
import ProfessionalHeader from '../../components/layout/ProfessionalHeader';
import ProductSearch from '../../components/pos/ProductSearch';
import Cart from '../../components/pos/Cart';
import CustomerSelect from '../../components/pos/CustomerSelect';
import PaymentModal from '../../components/pos/PaymentModal';
import PrintConfirmationModal from '../../components/pos/PrintConfirmationModal';
import ClosingPrintConfirmationModal from '../../components/pos/ClosingPrintConfirmationModal';
import { printerService, ClosingData } from '../../services/printerService';
import {
  getHeldTransactions,
  saveHeldTransaction,
  deleteHeldTransaction,
  HeldTransaction,
} from '../../services/holdTransactionService';
import { theme } from '../../constants/theme';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import UnitSelectionModal from '../../components/pos/UnitSelectionModal';
import { ProductUnit } from '../../types';


interface CartItem {
  product: Product;
  quantity: number;
  discount: number;
  subtotal: number;
  useWholesalePrice: boolean;
  unit_id?: number | null;
  unit?: any; // Unit details
  conversion_factor?: number;
}

const POSScreen = () => {
  const { user } = useAuth();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [totalDiscount, setTotalDiscount] = useState(0);
  const [totalDiscountInput, setTotalDiscountInput] = useState('0');
  const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);
  const [mobileDrawerTab, setMobileDrawerTab] = useState<'cart' | 'held'>('cart');
  const [heldTransactions, setHeldTransactions] = useState<HeldTransaction[]>([]);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [productRefreshTrigger, setProductRefreshTrigger] = useState(0);
  const [isClosing, setIsClosing] = useState(false);
  const [showPrintConfirmation, setShowPrintConfirmation] = useState(false);
  const [transactionForPrint, setTransactionForPrint] = useState<{
    transactionNumber: string;
    totalAmount: number;
    changeAmount?: number;
    receiptData: any;
  } | null>(null);
  const [showClosingPrintConfirmation, setShowClosingPrintConfirmation] = useState(false);
  const [closingDataForPrint, setClosingDataForPrint] = useState<ClosingData | null>(null);

  // Unit Selection State
  const [showUnitSelection, setShowUnitSelection] = useState(false);
  const [tempProduct, setTempProduct] = useState<Product | null>(null);
  const [tempQuantity, setTempQuantity] = useState(1);



  // Drawer animation
  const drawerSlideAnim = useRef(new Animated.Value(0)).current;

  // Track last added product for toast notification
  const lastAddedProductRef = useRef<{
    productId: number;
    productName: string;
    quantity: number;
    timeoutId: ReturnType<typeof setTimeout> | null;
  } | null>(null);

  const outletId = user?.outlet_id || user?.outlet?.id;

  // Load held transactions on mount
  useEffect(() => {
    loadHeldTransactions();
  }, []);

  // Animate drawer slide
  useEffect(() => {
    if (isMobileCartOpen) {
      // Ensure we start from off-screen position (0 = off-screen)
      drawerSlideAnim.setValue(0);
      // Use requestAnimationFrame to ensure the value is set before animation
      requestAnimationFrame(() => {
        Animated.spring(drawerSlideAnim, {
          toValue: 1,
          useNativeDriver: true,
          friction: 7,
          tension: 65,
          velocity: 0,
        }).start();
      });
    } else {
      // Stop any ongoing animation first
      drawerSlideAnim.stopAnimation();
      Animated.timing(drawerSlideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
        easing: Easing.bezier(0.4, 0.0, 0.2, 1),
      }).start();
    }
  }, [isMobileCartOpen, drawerSlideAnim]);

  const loadHeldTransactions = async () => {
    const held = await getHeldTransactions();
    setHeldTransactions(held);
  };

  const getItemPrice = (item: CartItem): number => {
    const unit = item.unit as ProductUnit | undefined;
    const conversion = item.conversion_factor || 1;

    if (item.useWholesalePrice) {
      if (unit && unit.wholesale_price && Number(unit.wholesale_price) > 0) return Number(unit.wholesale_price);
      if (item.product.wholesale_price > 0) return item.product.wholesale_price * conversion;
    }

    if (unit && unit.selling_price && Number(unit.selling_price) > 0) return Number(unit.selling_price);
    return item.product.selling_price * conversion;
  };

  const getItemPriceByMode = (item: CartItem, useWholesale: boolean): number => {
    const unit = item.unit as ProductUnit | undefined;
    const conversion = item.conversion_factor || 1;

    if (useWholesale) {
      if (unit && unit.wholesale_price && Number(unit.wholesale_price) > 0) return Number(unit.wholesale_price);
      if (item.product.wholesale_price > 0) return item.product.wholesale_price * conversion;
    }

    if (unit && unit.selling_price && Number(unit.selling_price) > 0) return Number(unit.selling_price);
    return item.product.selling_price * conversion;
  };

  const addToCart = (product: Product, quantity: number = 1, selectedUnit?: ProductUnit | null) => {
    // If product has multiple units and no unit is selected, show selection modal
    // Unless it was triggered by a specific barcode match (handled by caller passing selectedUnit)
    if (selectedUnit === undefined && product.product_units && product.product_units.length > 0) {
      setTempProduct(product);
      setTempQuantity(quantity);
      setShowUnitSelection(true);
      return;
    }

    // Determine unit details
    // If selectedUnit is null/undefined at this point, it means Base Unit
    const conversionFactor = selectedUnit ? (Number(selectedUnit.conversion_factor) || 1) : 1;

    const unitPrice = (selectedUnit && selectedUnit.selling_price && Number(selectedUnit.selling_price) > 0)
      ? Number(selectedUnit.selling_price)
      : (product.selling_price * conversionFactor);

    const wholesalePrice = (selectedUnit && selectedUnit.wholesale_price && Number(selectedUnit.wholesale_price) > 0)
      ? Number(selectedUnit.wholesale_price)
      : (product.wholesale_price * conversionFactor);

    // DEBUG: Show what is being added
    toast.info(`Info Produk:
Unit: ${selectedUnit?.unit?.name || 'Base'}
Konversi: ${conversionFactor}
Stok: ${Number(product.stock_quantity)}
`);

    // Check stock based on conversion
    const stockQuantity = Number(product.stock_quantity) || 0;
    // Calculate required base quantity: quantity * conversion
    // e.g. 2 Boxes (conv 12) = 24 pcs required
    const requiredBaseQuantity = quantity * conversionFactor;

    if (stockQuantity <= 0) {
      // Haptic feedback for error
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      toast.error(`Produk ${product.name} tidak tersedia (stok habis)`);
      return;
    }

    setCart((prevCart: CartItem[]) => {
      // Find existing item with SAME product ID and SAME unit configuration
      // Align with Frontend V1 logic: Match by ProductUnit ID if available
      const existingItem = prevCart.find(item =>
        item.product.id === product.id &&
        (
          (selectedUnit && item.unit?.id === selectedUnit.id) ||
          (!selectedUnit && !item.unit_id)
        )
      );

      const currentCartQuantity = existingItem ? existingItem.quantity : 0;
      // Calculate total required stock including what's already in cart
      // We need to sum up ALL items of this product in cart (different units) to check total stock
      const allItemsOfProduct = prevCart.filter(item => item.product.id === product.id);
      const totalBaseUsedInCart = allItemsOfProduct.reduce((sum, item) => {
        const itemConv = item.conversion_factor || 1;
        return sum + (item.quantity * itemConv);
      }, 0);

      const newTotalBaseRequired = totalBaseUsedInCart + requiredBaseQuantity;


      // Variable to track how much we will actually add
      let quantityToAdd = quantity;

      if (newTotalBaseRequired > stockQuantity) {
        // Calculate remaining stock in base unit
        const remainingStockBase = Math.max(0, stockQuantity - totalBaseUsedInCart);

        // If there is some stock remaining, but less than requested
        if (remainingStockBase > 0.0001) {
          // Calculate max quantity for this specific unit
          // Round down to 3 decimal places to avoid precision issues
          const maxQtyForUnit = Math.floor((remainingStockBase / conversionFactor) * 1000) / 1000;

          if (maxQtyForUnit > 0.0001) {
            quantityToAdd = maxQtyForUnit;
            // Haptic feedback for warning/adjustment
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            toast.success(`⚠️ Stok terbatas. Menambahkan ${quantityToAdd} ${selectedUnit?.unit?.name || product.unit?.name || 'pcs'}`);
          } else {
            // Haptic feedback for warning
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            toast.error(`Stok tidak mencukupi! Tersedia: ${formatStockQuantity(stockQuantity)} ${product.unit?.symbol || 'pcs'}`);
            return prevCart;
          }
        } else {
          // Haptic feedback for warning
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          toast.error(`Stok tidak mencukupi! Tersedia: ${formatStockQuantity(stockQuantity)} ${product.unit?.symbol || 'pcs'}`);
          return prevCart;
        }
      }

      // Haptic feedback for success
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      // Calculate new quantity after adding
      const newQuantity = existingItem ? existingItem.quantity + quantityToAdd : quantityToAdd;

      if (existingItem) {
        const price = existingItem.useWholesalePrice && wholesalePrice > 0
          ? wholesalePrice
          : unitPrice;

        const updatedCart = prevCart.map(item =>
          (item.product.id === product.id && ((selectedUnit && item.unit?.id === selectedUnit.id) || (!selectedUnit && !item.unit_id)))
            ? {
              ...item,
              quantity: item.quantity + quantityToAdd,
              subtotal: (item.quantity + quantityToAdd) * price - item.discount,
            }
            : item
        );

        // Show toast notification
        showAddToCartToast(product.name, newQuantity);
        return updatedCart;
      } else {
        const targetUnitId = selectedUnit ? selectedUnit.unit_id : product.unit_id;
        const updatedCart = [
          ...prevCart,
          {
            product,
            quantity: quantityToAdd,
            discount: 0,
            subtotal: quantityToAdd * unitPrice,
            useWholesalePrice: false,
            unit_id: targetUnitId,
            unit: selectedUnit || undefined,
            conversion_factor: conversionFactor,
          },
        ];

        // Show toast notification
        showAddToCartToast(product.name, quantityToAdd);
        return updatedCart;
      }
    });
  };

  // Show toast notification for added product
  const showAddToCartToast = (productName: string, quantity: number) => {
    // Clear previous timeout if exists
    if (lastAddedProductRef.current?.timeoutId) {
      clearTimeout(lastAddedProductRef.current.timeoutId);
    }

    // Check if same product was added recently (within 2 seconds)
    const now = Date.now();
    if (
      lastAddedProductRef.current &&
      lastAddedProductRef.current.productName === productName &&
      (lastAddedProductRef.current as any).timestamp &&
      now - (lastAddedProductRef.current as any).timestamp < 2000
    ) {
      // Same product added again, use the new quantity (which is already the total)
      toast.success(`${productName} berhasil ditambahkan (${quantity})`);

      // Update ref
      lastAddedProductRef.current = {
        ...lastAddedProductRef.current,
        quantity: quantity,
      } as any;
      (lastAddedProductRef.current as any).timestamp = now;
    } else {
      // New product or different product
      const message = quantity > 1
        ? `${productName} berhasil ditambahkan (${quantity})`
        : `${productName} berhasil ditambahkan`;
      toast.success(message);

      // Store ref with timestamp
      lastAddedProductRef.current = {
        productId: 0,
        productName,
        quantity,
        timeoutId: null,
      } as any;
      (lastAddedProductRef.current as any).timestamp = now;
    }

    // Clear ref after 2 seconds
    const timeoutId = setTimeout(() => {
      lastAddedProductRef.current = null;
    }, 2000);

    if (lastAddedProductRef.current) {
      lastAddedProductRef.current.timeoutId = timeoutId;
    }
  };

  const updateQuantity = (productId: number, quantity: number, unitId?: number | null) => {
    if (quantity < 0.001) {
      // Light haptic feedback for remove
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      removeFromCart(productId, unitId);
      return;
    }

    setCart((prevCart: CartItem[]) => {
      return prevCart.map(item => {
        if (item.product.id === productId && (item.unit_id === unitId || (!item.unit_id && !unitId))) {
          const stockQuantity = item.product.stock_quantity || 0;
          const conversion = item.conversion_factor || 1;
          const requiredStock = quantity * conversion;

          if (requiredStock > stockQuantity) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            toast.error(`Stok tidak mencukupi! Tersedia: ${formatStockQuantity(stockQuantity)} ${item.product.unit?.symbol || 'pcs'}`);
            // Logic to cap quantity? For now just return item unchanged or cap it?
            // Original logic returned item.
            return item;
          }
          // Light haptic feedback for quantity change
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          const price = getItemPrice(item);
          return {
            ...item,
            quantity,
            subtotal: quantity * price - item.discount,
          };
        }
        return item;
      });
    });
  };

  const updateItemDiscount = (productId: number, discount: number, unitId?: number | null) => {
    setCart((prevCart: CartItem[]) => {
      return prevCart.map(item => {
        if (item.product.id === productId && (item.unit_id === unitId || (!item.unit_id && !unitId))) {
          const price = getItemPrice(item);
          const maxDiscount = price * item.quantity;
          const finalDiscount = Math.min(discount, maxDiscount);
          return {
            ...item,
            discount: finalDiscount,
            subtotal: price * item.quantity - finalDiscount,
          };
        }
        return item;
      });
    });
  };

  const removeFromCart = (productId: number, unitId?: number | null) => {
    setCart((prevCart: CartItem[]) => prevCart.filter(item =>
      !(item.product.id === productId && (item.unit_id === unitId || (!item.unit_id && !unitId)))
    ));
  };

  const toggleItemPriceType = (productId: number, unitId?: number | null) => {
    setCart((prevCart: CartItem[]) => {
      return prevCart.map(item => {
        if (item.product.id === productId && (item.unit_id === unitId || (!item.unit_id && !unitId))) {
          const newUseWholesale = !item.useWholesalePrice;
          const price = getItemPriceByMode(item, newUseWholesale);
          return {
            ...item,
            useWholesalePrice: newUseWholesale,
            subtotal: price * item.quantity - item.discount,
          };
        }
        return item;
      });
    });
  };

  const handleTotalDiscountChange = (value: string) => {
    setTotalDiscountInput(value);
    const numValue = value === '' ? 0 : (Number(value) || 0);
    if (numValue >= 0) {
      setTotalDiscount(numValue);
    }
  };

  const handleTotalDiscountBlur = () => {
    const numValue = Number(totalDiscountInput) || 0;
    setTotalDiscount(numValue);
    setTotalDiscountInput(numValue === 0 ? '0' : numValue.toString());
  };

  const subtotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.subtotal, 0);
  }, [cart]);

  const total = useMemo(() => {
    return subtotal - totalDiscount;
  }, [subtotal, totalDiscount]);

  const calculateTotal = (): number => total;
  const calculateSubtotal = (): number => subtotal;

  const clearCart = () => {
    setCart([]);
    setSelectedCustomer(null);
    setTotalDiscount(0);
    setTotalDiscountInput('0');
  };

  const holdTransaction = async () => {
    if (cart.length === 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      toast.error('Keranjang kosong');
      return;
    }

    try {
      const items = cart.map(item => ({
        product: item.product,
        quantity: item.quantity,
        discount: item.discount,
        subtotal: item.subtotal,
        useWholesalePrice: item.useWholesalePrice,
      }));

      await saveHeldTransaction(
        items,
        selectedCustomer,
        totalDiscount,
        calculateTotal()
      );

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      toast.success('Transaksi berhasil di-hold');

      clearCart();
      loadHeldTransactions();
      setMobileDrawerTab('held');
    } catch (error) {
      console.error('Error holding transaction:', error);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      toast.error('Gagal menyimpan transaksi di-hold');
    }
  };

  const recallTransaction = async (heldId: string) => {
    const held = heldTransactions.find(t => t.id === heldId);
    if (!held) return;

    Alert.alert(
      'Recall Transaction',
      'Apakah anda yakin ingin memanggil transaksi ini? Keranjang saat ini akan dihapus.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya',
          onPress: async () => {
            const recalledItems: CartItem[] = held.items.map((item: CartItem) => ({
              product: item.product,
              quantity: item.quantity,
              discount: item.discount,
              subtotal: item.subtotal,
              useWholesalePrice: item.useWholesalePrice,
            }));

            setCart(recalledItems);
            setSelectedCustomer(held.customer);
            setTotalDiscount(held.totalDiscount);
            setTotalDiscountInput(held.totalDiscount === 0 ? '0' : held.totalDiscount.toString());
            setIsMobileCartOpen(true);
            setMobileDrawerTab('cart');

            // Hapus transaksi yang di-hold setelah di-recall
            await deleteHeldTransaction(heldId);
            loadHeldTransactions();
          },
        },
      ]
    );
  };

  const deleteHeld = async (heldId: string) => {
    Alert.alert('Hapus Hold', 'Apakah anda yakin ingin menghapus transaksi ini?', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          await deleteHeldTransaction(heldId);
          loadHeldTransactions();
          Alert.alert('Sukses', 'Transaksi di-hold berhasil dihapus');
        },
      },
    ]);
  };

  const handleBarcodeSearch = async (barcode: string) => {
    if (!outletId) return;

    setLoading(true);
    try {
      const response = await apiService.getProductByBarcode(barcode, outletId);
      if (response.success && response.data) {
        // Handle wrapped response structure
        const product = response.data.product || response.data;
        const matchedUnit = response.data.matchUnit || null;

        // If matchedUnit is present, we need to adapt it to ProductUnit structure
        // or just pass it if the structure matches.
        // Backend returns matchedUnit which likely has: id, product_id, unit_id, conversion_factor, unit
        // We pass it as selectedUnit
        addToCart(product, 1, matchedUnit);
      } else {
        Alert.alert('Produk Tidak Ditemukan', 'Barcode tidak ditemukan dalam sistem');
      }
    } catch (error) {
      console.error('Error scanning barcode:', error);
      Alert.alert('Error', 'Gagal memindai barcode');
    } finally {
      setLoading(false);
    }
  };

  const handlePaymentComplete = useCallback(async () => {
    // Success haptic feedback
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    clearCart();
    setIsMobileCartOpen(false);
    setShowPaymentModal(false);

    // Trigger product refresh to update stock after transaction
    // Cache invalidation is already handled in PaymentModal after transaction success
    // This will force ProductSearch to reload products with fresh stock data
    setProductRefreshTrigger(prev => prev + 1);

    // Also reload held transactions in case any were recalled
    loadHeldTransactions();

    // Show success message
    toast.success('Transaksi selesai. Siap untuk transaksi berikutnya.');
  }, [toast]);

  const handleTransactionSuccess = useCallback((transactionData: any, receiptData: any) => {
    const transactionNumber = transactionData.transaction_number || transactionData.id?.toString() || '';
    // Use total_amount from transaction data, or calculate from receiptData
    const totalAmount = transactionData.total_amount || receiptData?.total || 0;
    // Get change_amount from transaction data or receiptData
    const changeAmount = transactionData.change_amount || receiptData?.change || 0;

    // Store transaction info for print confirmation
    setTransactionForPrint({
      transactionNumber,
      totalAmount,
      changeAmount,
      receiptData,
    });

    // Show print confirmation modal after a short delay
    setTimeout(() => {
      setShowPrintConfirmation(true);
    }, 300);
  }, []);

  const handlePrintReceipt = useCallback(async () => {
    if (!transactionForPrint?.receiptData) return;

    setShowPrintConfirmation(false);

    try {
      // Import printerService dynamically
      const { printerService } = await import('../../services/printerService');

      // Load printer settings
      await printerService.loadSettings();

      // Print receipt
      const outletId = user?.outlet_id || user?.outlet?.id || null;
      const printSuccess = await printerService.printReceipt(transactionForPrint.receiptData, outletId);

      if (printSuccess) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        toast.success('Struk berhasil dicetak');
      } else {
        throw new Error('Print failed');
      }
    } catch (printError: any) {
      console.error('Error printing receipt:', printError);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);

      // Show user-friendly error message
      const errorMessage = printError?.message || 'Gagal mencetak struk';
      toast.error(errorMessage);

      // Show alert for more detailed error information
      if (errorMessage.includes('\n')) {
        setTimeout(() => {
          Alert.alert('Gagal Mencetak Struk', errorMessage, [{ text: 'OK' }]);
        }, 500);
      }
    } finally {
      // Complete payment and cleanup
      handlePaymentComplete();
      setTransactionForPrint(null);
    }
  }, [transactionForPrint, toast, handlePaymentComplete, user?.outlet_id, user?.outlet?.id]);

  const handleSkipPrint = useCallback(() => {
    setShowPrintConfirmation(false);
    handlePaymentComplete();
    setTransactionForPrint(null);
  }, [handlePaymentComplete]);

  // Closing print handlers
  const handleClosingPrint = useCallback(async () => {
    if (!closingDataForPrint) return;

    try {
      const outletId = user?.outlet_id || user?.outlet?.id;

      // Print closing receipt
      const printSuccess = await printerService.printClosingReceipt(
        closingDataForPrint,
        outletId
      );

      if (printSuccess) {
        // Save closing record to database
        try {
          await apiService.saveClosing({
            outlet_id: outletId || 0,
            cashier_name: closingDataForPrint.cashier_name,
            cashier_email: closingDataForPrint.cashier_email,
            total_transactions: closingDataForPrint.total_transactions,
            total_revenue: closingDataForPrint.total_revenue,
            revenue_by_payment: closingDataForPrint.revenue_by_payment,
          });

          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          toast.success(
            `Laporan closing berhasil dicetak dan disimpan!`,
            3000
          );
        } catch (saveError: any) {
          // Print succeeded but save failed - still show success but warn
          console.error('Failed to save closing:', saveError);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          toast.success(
            `Laporan closing berhasil dicetak!\n\n⚠️ Gagal menyimpan ke database`,
            5000
          );
        }
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        toast.error('Gagal mencetak laporan closing');
      }
    } catch (error: any) {
      console.error('Closing print error:', error);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      toast.error('Gagal mencetak laporan closing: ' + (error.message || 'Unknown error'));
    } finally {
      setShowClosingPrintConfirmation(false);
      setClosingDataForPrint(null);
    }
  }, [closingDataForPrint, user, toast]);

  const handleClosingSkip = useCallback(async () => {
    if (!closingDataForPrint) return;

    // Still save closing record even if user skips printing
    try {
      const outletId = user?.outlet_id || user?.outlet?.id;

      await apiService.saveClosing({
        outlet_id: outletId || 0,
        cashier_name: closingDataForPrint.cashier_name,
        cashier_email: closingDataForPrint.cashier_email,
        total_transactions: closingDataForPrint.total_transactions,
        total_revenue: closingDataForPrint.total_revenue,
        revenue_by_payment: closingDataForPrint.revenue_by_payment,
      });

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      toast.success(`Laporan closing berhasil disimpan!`, 3000);
    } catch (saveError: any) {
      console.error('Failed to save closing:', saveError);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      toast.error('Gagal menyimpan laporan closing');
    } finally {
      setShowClosingPrintConfirmation(false);
      setClosingDataForPrint(null);
    }
  }, [closingDataForPrint, user, toast]);

  const handleClosing = useCallback(async () => {
    if (!user) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      toast.error('User tidak ditemukan');
      return;
    }

    // Show confirmation dialog
    Alert.alert(
      'Konfirmasi Closing',
      'Apakah Anda yakin ingin melakukan closing shift? Struk closing akan dicetak.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, Lakukan Closing',
          style: 'default',
          onPress: async () => {
            setIsClosing(true);
            toast.info('Mengambil data closing...');

            try {
              const outletId = user.outlet_id || user.outlet?.id;

              // Get last closing to filter transactions
              const lastClosingResponse = await apiService.getLastClosing(user.id, outletId);
              const lastClosing = lastClosingResponse.success && lastClosingResponse.data
                ? lastClosingResponse.data
                : null;

              // Use created_at from last closing as the cutoff point
              let lastClosingAt: string | null = null;
              if (lastClosing) {
                lastClosingAt = lastClosing.created_at || null;
              }

              // Get transactions after last closing (or all today if no previous closing)
              const response = await apiService.getDailyClosing(
                user.id,
                outletId,
                lastClosingAt
              );

              if (response.success && response.data) {
                const transactions = response.data.data || response.data || [];

                // Calculate totals
                const totalRevenue = transactions.reduce((sum: number, t: any) =>
                  sum + (parseFloat(t.total_amount) || 0), 0
                );
                const totalTransactions = transactions.length;

                // Calculate revenue by payment method
                const revenueByPayment: { [key: string]: { amount: number; count: number } } = {};
                transactions.forEach((t: any) => {
                  const method = t.payment_method || 'cash';
                  const amount = parseFloat(t.total_amount) || 0;

                  if (!revenueByPayment[method]) {
                    revenueByPayment[method] = { amount: 0, count: 0 };
                  }
                  revenueByPayment[method].amount += amount;
                  revenueByPayment[method].count += 1;
                });

                // Convert to array and sort by amount (descending)
                const paymentBreakdown = Object.entries(revenueByPayment)
                  .map(([method, data]) => ({
                    method,
                    amount: data.amount,
                    count: data.count
                  }))
                  .sort((a, b) => b.amount - a.amount);

                // Get company settings for closing data
                try {
                  const companySettings = await printerService.getCompanySettings(outletId);
                  const closingData: ClosingData = {
                    cashier_name: user.name || 'Kasir',
                    cashier_email: user.email || '',
                    date: new Date().toLocaleDateString('id-ID'),
                    time: new Date().toLocaleTimeString('id-ID'),
                    total_revenue: totalRevenue,
                    total_transactions: totalTransactions,
                    revenue_by_payment: paymentBreakdown,
                    company_name: companySettings.company_name || '',
                    company_address: companySettings.company_address || '',
                    company_phone: companySettings.company_phone || ''
                  };

                  // Store closing data and show print confirmation modal
                  setClosingDataForPrint(closingData);
                  setShowClosingPrintConfirmation(true);
                  setIsClosing(false);
                } catch (error: any) {
                  console.error('Failed to get company settings:', error);
                  // Use empty company settings if failed
                  const closingData: ClosingData = {
                    cashier_name: user.name || 'Kasir',
                    cashier_email: user.email || '',
                    date: new Date().toLocaleDateString('id-ID'),
                    time: new Date().toLocaleTimeString('id-ID'),
                    total_revenue: totalRevenue,
                    total_transactions: totalTransactions,
                    revenue_by_payment: paymentBreakdown,
                    company_name: '',
                    company_address: '',
                    company_phone: ''
                  };
                  setClosingDataForPrint(closingData);
                  setShowClosingPrintConfirmation(true);
                  setIsClosing(false);
                }
              } else {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
                toast.error('Gagal mengambil data closing');
              }
            } catch (error: any) {
              console.error('Closing error:', error);
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
              toast.error('Gagal melakukan closing: ' + (error.message || 'Unknown error'));
            } finally {
              setIsClosing(false);
            }
          },
        },
      ]
    );
  }, [user, toast]);

  // Convert cart to format expected by Cart component
  const cartForComponent: CartItem[] = cart;

  return (
    <View style={styles.container}>
      {/* Professional Header */}
      <ProfessionalHeader
        title="LumaPOS"
        icon="cart-outline"
        showStatus
        showUserInfo
      />

      {/* Fullscreen Product Area */}
      <View style={styles.productArea}>
        <ProductSearch
          onAddToCart={addToCart}
          onBarcodeSearch={handleBarcodeSearch}
          loading={loading}
          refreshTrigger={productRefreshTrigger}
        />
      </View>

      {/* Floating Action Buttons */}
      <View style={styles.floatingButtonsContainer}>
        {/* Closing Button */}
        <TouchableOpacity
          style={[styles.floatingButton, styles.closingButton]}
          onPress={handleClosing}
          activeOpacity={0.8}
          disabled={isClosing}
        >
          {isClosing ? (
            <LoadingSpinner size={20} color="#fff" />
          ) : (
            <MaterialCommunityIcons name="cash-register" size={20} color="#fff" />
          )}
        </TouchableOpacity>

        {/* Cart Button */}
        <TouchableOpacity
          style={[styles.floatingButton, styles.cartButton]}
          onPress={() => {
            setMobileDrawerTab('cart');
            setIsMobileCartOpen(true);
          }}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons name="cart" size={24} color="#fff" />
          {cart.length > 0 && (
            <View style={styles.cartBadge}>
              <Text style={styles.cartBadgeText}>{cart.length}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Mobile Drawer */}
      <Modal
        visible={isMobileCartOpen}
        transparent
        animationType="none"
        onRequestClose={() => setIsMobileCartOpen(false)}
      >
        <View style={styles.drawerOverlay}>
          <TouchableOpacity
            style={styles.drawerBackdrop}
            activeOpacity={1}
            onPress={() => setIsMobileCartOpen(false)}
          />
          <Animated.View
            style={[
              styles.drawerContent,
              {
                transform: [
                  {
                    translateX: drawerSlideAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [400, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            {/* Drawer Header with Tabs - Background sama dengan header */}
            <View style={[styles.drawerHeader, { paddingTop: insets.top + theme.spacing.md }]}>
              <View style={styles.tabsContainer}>
                <TouchableOpacity
                  style={[styles.tab, mobileDrawerTab === 'cart' && styles.tabActive]}
                  onPress={() => setMobileDrawerTab('cart')}
                >
                  <MaterialCommunityIcons
                    name="cart-outline"
                    size={16}
                    color={mobileDrawerTab === 'cart' ? theme.commonColors.primary : '#fff'}
                  />
                  <Text
                    style={[
                      styles.tabText,
                      mobileDrawerTab === 'cart' && styles.tabTextActive,
                    ]}
                  >
                    Keranjang
                  </Text>
                  {cart.length > 0 && (
                    <View
                      style={[
                        styles.tabBadge,
                        mobileDrawerTab === 'cart' && styles.tabBadgeActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.tabBadgeText,
                          mobileDrawerTab === 'cart' && styles.tabBadgeTextActive,
                        ]}
                      >
                        {cart.length}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>

                {heldTransactions.length > 0 && (
                  <TouchableOpacity
                    style={[styles.tab, mobileDrawerTab === 'held' && styles.tabActive]}
                    onPress={() => setMobileDrawerTab('held')}
                  >
                    <MaterialCommunityIcons
                      name="clock-outline"
                      size={16}
                      color={mobileDrawerTab === 'held' ? theme.commonColors.primary : '#fff'}
                    />
                    <Text
                      style={[
                        styles.tabText,
                        mobileDrawerTab === 'held' && styles.tabTextActive,
                      ]}
                    >
                      Hold
                    </Text>
                    <View
                      style={[
                        styles.tabBadge,
                        mobileDrawerTab === 'held' && styles.tabBadgeActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.tabBadgeText,
                          mobileDrawerTab === 'held' && styles.tabBadgeTextActive,
                        ]}
                      >
                        {heldTransactions.length}
                      </Text>
                    </View>
                  </TouchableOpacity>
                )}
              </View>

              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setIsMobileCartOpen(false)}
              >
                <MaterialCommunityIcons name="close" size={20} color="#fff" />
              </TouchableOpacity>
            </View>

            {/* Tab Content */}
            {mobileDrawerTab === 'cart' ? (
              <View style={styles.drawerBody}>
                {/* Customer Select */}
                <View style={styles.customerSection}>
                  <CustomerSelect
                    selectedCustomer={selectedCustomer}
                    onCustomerSelect={setSelectedCustomer}
                  />
                </View>

                {/* Cart Items */}
                <View style={styles.cartContainer}>
                  <Cart
                    items={cartForComponent}
                    onUpdateQuantity={updateQuantity}
                    onUpdateDiscount={updateItemDiscount}
                    onRemoveItem={removeFromCart}
                    onTogglePriceType={toggleItemPriceType}
                  />
                </View>

                {/* Total Section */}
                <View style={styles.totalSection}>
                  <View style={styles.totalRow}>
                    <Text style={styles.totalLabel}>
                      Subtotal ({cart.length} item):
                    </Text>
                    <Text style={styles.totalValue}>
                      {formatCurrency(calculateSubtotal())}
                    </Text>
                  </View>

                  <View style={styles.discountRow}>
                    <Text style={styles.discountLabel}>Diskon:</Text>
                    <TextInput
                      style={styles.discountInput}
                      value={totalDiscountInput}
                      onChangeText={handleTotalDiscountChange}
                      onBlur={handleTotalDiscountBlur}
                      keyboardType="numeric"
                      placeholder="0"
                    />
                  </View>

                  <View style={styles.finalTotalRow}>
                    <Text style={styles.finalTotalLabel}>TOTAL:</Text>
                    <Text style={styles.finalTotalValue}>
                      {formatCurrency(calculateTotal())}
                    </Text>
                  </View>
                </View>

                {/* Action Buttons */}
                <View style={styles.actionButtons}>
                  <TouchableOpacity
                    style={[
                      styles.actionButton,
                      styles.processButton,
                      cart.length === 0 && styles.actionButtonDisabled,
                    ]}
                    onPress={() => {
                      setIsMobileCartOpen(false);
                      setShowPaymentModal(true);
                    }}
                    disabled={cart.length === 0}
                  >
                    <MaterialCommunityIcons name="credit-card-outline" size={20} color="#fff" />
                    <Text style={styles.processButtonText}>Process Payment</Text>
                  </TouchableOpacity>

                  <View style={styles.secondaryActions}>
                    <TouchableOpacity
                      style={[
                        styles.actionButton,
                        styles.clearButton,
                        cart.length === 0 && styles.actionButtonDisabled,
                      ]}
                      onPress={() => {
                        Alert.alert('Clear Cart', 'Hapus semua item dari keranjang?', [
                          { text: 'Batal', style: 'cancel' },
                          { text: 'Hapus', style: 'destructive', onPress: clearCart },
                        ]);
                      }}
                      disabled={cart.length === 0}
                    >
                      <MaterialCommunityIcons name="delete-outline" size={18} color="#fff" />
                      <Text style={styles.clearButtonText}>Clear</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.actionButton,
                        styles.holdButton,
                        cart.length === 0 && styles.actionButtonDisabled,
                      ]}
                      onPress={() => {
                        holdTransaction();
                      }}
                      disabled={cart.length === 0}
                    >
                      <MaterialCommunityIcons name="clock-outline" size={18} color="#fff" />
                      <Text style={styles.holdButtonText}>Hold</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ) : (
              <ScrollView style={styles.heldContainer}>
                {heldTransactions.length === 0 ? (
                  <View style={styles.emptyHeld}>
                    <MaterialCommunityIcons
                      name="clock-outline"
                      size={48}
                      color={theme.colors.gray[400]}
                    />
                    <Text style={styles.emptyHedText}>
                      Tidak ada transaksi yang di-hold
                    </Text>
                  </View>
                ) : (
                  heldTransactions.map(held => (
                    <TouchableOpacity
                      key={held.id}
                      style={styles.heldItem}
                      onPress={() => recallTransaction(held.id)}
                    >
                      <View style={styles.heldItemHeader}>
                        <View style={styles.heldItemInfo}>
                          <Text style={styles.heldItemId}>{held.id}</Text>
                          <Text style={styles.heldItemMeta}>
                            {held.items.length} items •{' '}
                            {new Date(held.timestamp).toLocaleTimeString('id-ID', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </Text>
                          {held.customer && (
                            <Text style={styles.heldItemCustomer}>
                              {held.customer.name}
                            </Text>
                          )}
                        </View>
                        <View style={styles.heldItemTotal}>
                          <Text style={styles.heldItemTotalText}>
                            {formatCurrency(held.totalAmount)}
                          </Text>
                        </View>
                      </View>
                      {held.totalDiscount > 0 && (
                        <View style={styles.heldDiscountRow}>
                          <Text style={styles.heldDiscountText}>
                            Diskon: {formatCurrency(held.totalDiscount)}
                          </Text>
                        </View>
                      )}
                      <TouchableOpacity
                        style={styles.heldDeleteButton}
                        onPress={() => deleteHeld(held.id)}
                      >
                        <Text style={styles.heldDeleteText}>Hapus</Text>
                      </TouchableOpacity>
                    </TouchableOpacity>
                  ))
                )}
              </ScrollView>
            )}
          </Animated.View>
        </View>
      </Modal>

      {/* Payment Modal */}
      <PaymentModal
        visible={showPaymentModal}
        total={calculateTotal()}
        cart={cartForComponent}
        customer={selectedCustomer}
        totalDiscount={totalDiscount}
        onClose={() => setShowPaymentModal(false)}
        onPaymentComplete={handlePaymentComplete}
        onTransactionSuccess={handleTransactionSuccess}
      />

      {/* Print Confirmation Modal */}
      <PrintConfirmationModal
        visible={showPrintConfirmation && !!transactionForPrint}
        transactionNumber={transactionForPrint?.transactionNumber || ''}
        totalAmount={transactionForPrint?.totalAmount || 0}
        changeAmount={transactionForPrint?.changeAmount || 0}
        onPrint={handlePrintReceipt}
        onSkip={handleSkipPrint}
      />

      {/* Closing Print Confirmation Modal */}
      {closingDataForPrint && (
        <ClosingPrintConfirmationModal
          visible={showClosingPrintConfirmation}
          closingData={closingDataForPrint}
          onPrint={handleClosingPrint}
          onSkip={handleClosingSkip}
        />
      )}


      {/* Unit Selection Modal */}
      <UnitSelectionModal
        visible={showUnitSelection}
        product={tempProduct}
        onSelect={(unit) => {
          setShowUnitSelection(false);
          if (tempProduct) {
            addToCart(tempProduct, tempQuantity, unit);
            setTempProduct(null);
          }
        }}
        onClose={() => {
          setShowUnitSelection(false);
          setTempProduct(null);
        }}
      />
    </View >
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.commonColors.bgPrimary,
  },
  productArea: {
    flex: 1,
  },
  floatingButtonsContainer: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    flexDirection: 'column',
    gap: 12,
    zIndex: 10,
  },
  floatingButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    ...theme.shadows.lg,
  },
  cartButton: {
    backgroundColor: theme.commonColors.primary,
  },
  closingButton: {
    backgroundColor: theme.colors.warning[600],
  },
  cartBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: theme.commonColors.danger,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  cartBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: theme.fontWeights.bold,
  },
  drawerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  drawerBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  drawerContent: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: '85%',
    maxWidth: 400,
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderBottomLeftRadius: 20,
    ...theme.shadows.xl,
  },
  drawerHeader: {
    backgroundColor: theme.commonColors.primary,
    paddingTop: theme.spacing.base,
    paddingHorizontal: theme.spacing.sm,
    paddingBottom: theme.spacing.sm,
  },
  tabsContainer: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
    marginBottom: theme.spacing.sm,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.borderRadius.base,
    backgroundColor: theme.colors.primary[700],
    gap: 6,
  },
  tabActive: {
    backgroundColor: '#fff',
  },
  tabText: {
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.medium,
    color: '#fff',
  },
  tabTextActive: {
    color: theme.commonColors.primary,
  },
  tabBadge: {
    backgroundColor: '#fff',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  tabBadgeActive: {
    backgroundColor: theme.commonColors.primary,
  },
  tabBadgeText: {
    fontSize: 10,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.primary,
  },
  tabBadgeTextActive: {
    color: '#fff',
  },
  closeButton: {
    alignSelf: 'flex-end',
    padding: theme.spacing.sm,
    borderRadius: theme.borderRadius.sm,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  drawerBody: {
    flex: 1,
  },
  customerSection: {
    padding: theme.spacing.sm,
    backgroundColor: theme.colors.gray[50],
    borderBottomWidth: 1,
    borderBottomColor: theme.commonColors.borderLight,
  },
  cartContainer: {
    flex: 1,
  },
  totalSection: {
    padding: theme.spacing.base,
    backgroundColor: theme.colors.gray[50],
    borderTopWidth: 1,
    borderTopColor: theme.commonColors.borderLight,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.xs,
  },
  totalLabel: {
    fontSize: theme.fontSizes.xs,
    color: theme.commonColors.textSecondary,
  },
  totalValue: {
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.textPrimary,
  },
  discountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    marginBottom: theme.spacing.sm,
  },
  discountLabel: {
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.textSecondary,
  },
  discountInput: {
    flex: 1,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.borderRadius.base,
    borderWidth: 1,
    borderColor: theme.commonColors.borderMedium,
    fontSize: theme.fontSizes.xs,
    backgroundColor: '#fff',
  },
  finalTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.commonColors.borderLight,
  },
  finalTotalLabel: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.textPrimary,
  },
  finalTotalValue: {
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.success,
  },
  actionButtons: {
    padding: theme.spacing.base,
    borderTopWidth: 1,
    borderTopColor: theme.commonColors.borderLight,
    gap: theme.spacing.sm,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.md,
    borderRadius: theme.borderRadius.base,
    gap: theme.spacing.xs,
  },
  actionButtonDisabled: {
    opacity: 0.5,
  },
  processButton: {
    backgroundColor: theme.commonColors.primary,
  },
  processButtonText: {
    color: '#fff',
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold,
  },
  secondaryActions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  clearButton: {
    flex: 1,
    backgroundColor: theme.colors.gray[600],
  },
  clearButtonText: {
    color: '#fff',
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.medium,
  },
  holdButton: {
    flex: 1,
    backgroundColor: theme.colors.warning[600],
  },
  holdButtonText: {
    color: '#fff',
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.medium,
  },
  heldContainer: {
    flex: 1,
    backgroundColor: theme.colors.gray[50],
    padding: theme.spacing.sm,
  },
  emptyHeld: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.xl,
  },
  emptyHedText: {
    fontSize: theme.fontSizes.xs,
    color: theme.commonColors.textTertiary,
    marginTop: theme.spacing.sm,
  },
  heldItem: {
    backgroundColor: '#fff',
    borderRadius: theme.borderRadius.base,
    padding: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
    borderWidth: 1,
    borderColor: theme.commonColors.borderLight,
    ...theme.shadows.sm,
  },
  heldItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.xs,
  },
  heldItemInfo: {
    flex: 1,
  },
  heldItemId: {
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.textPrimary,
    marginBottom: 2,
  },
  heldItemMeta: {
    fontSize: 10,
    color: theme.commonColors.textTertiary,
  },
  heldItemCustomer: {
    fontSize: 10,
    color: theme.commonColors.textTertiary,
    marginTop: 2,
  },
  heldItemTotal: {
    marginLeft: theme.spacing.sm,
  },
  heldItemTotalText: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold,
    color: theme.colors.warning[700],
  },
  heldDiscountRow: {
    marginTop: theme.spacing.xs,
    paddingTop: theme.spacing.xs,
    borderTopWidth: 1,
    borderTopColor: theme.colors.gray[100],
  },
  heldDiscountText: {
    fontSize: 10,
    color: theme.commonColors.textSecondary,
  },
  heldDeleteButton: {
    marginTop: theme.spacing.xs,
    paddingVertical: theme.spacing.xs,
    paddingHorizontal: theme.spacing.sm,
    backgroundColor: theme.colors.danger[50],
    borderRadius: theme.borderRadius.sm,
    alignSelf: 'flex-start',
  },
  heldDeleteText: {
    fontSize: 10,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.danger,
  },
});

export default POSScreen;
