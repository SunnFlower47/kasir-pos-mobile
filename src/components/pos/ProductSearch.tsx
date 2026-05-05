import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Product } from '../../types';
import { apiService } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency, formatStockQuantity } from '../../utils/formatters';
import { theme } from '../../constants/theme';
import BarcodeScanner from './BarcodeScanner';
import Card from '../common/Card';
import cacheService from '../../services/cacheService';
import LoadingSpinner from '../common/LoadingSpinner';
import EmptyState from '../common/EmptyState';

interface ProductSearchProps {
  onAddToCart: (product: Product, quantity?: number) => void;
  onBarcodeSearch?: (barcode: string) => void;
  loading?: boolean;
  refreshTrigger?: number; // Trigger refresh when this value changes
}

const ProductSearch: React.FC<ProductSearchProps> = ({
  onAddToCart,
  onBarcodeSearch,
  loading: externalLoading = false,
  refreshTrigger,
}) => {
  const { user } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [total, setTotal] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [showScanner, setShowScanner] = useState(false);

  const outletId = user?.outlet_id || user?.outlet?.id;
  const PER_PAGE = 20; // Load 20 produk per halaman untuk infinite scroll

  // Debounce search query
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 300);
    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  // Load products dengan pagination
  const loadProducts = useCallback(async (page: number = 1, reset: boolean = false) => {
    if (!outletId) return;

    // Set loading state
    if (reset || page === 1) {
      setLoading(true);
    } else {
      setLoadingMore(true);
    }

    try {
      const response = await apiService.getProducts({
        outlet_id: outletId,
        category_id: selectedCategory || undefined,
        search: debouncedSearchQuery || undefined,
        is_active: true,
        per_page: PER_PAGE,
        page: page,
      });

      if (response.success && response.data) {
        let items: Product[] = [];
        let paginationData: any = null;

        if (Array.isArray(response.data)) {
          items = response.data;
        } else if (response.data.data && Array.isArray(response.data.data)) {
          items = response.data.data;
          paginationData = response.data;
        }

        // Sort products: items with stock available/menipis first, out of stock last
        // But maintain original order within each group (to preserve popularity/sales order from backend)
        const sortedItems = (() => {
          const withStock: Product[] = [];
          const outOfStock: Product[] = [];

          // Separate into two groups while preserving original order
          items.forEach(item => {
            const stock = item.stock_quantity || 0;
            if (stock > 0) {
              withStock.push(item);
            } else {
              outOfStock.push(item);
            }
          });

          // Combine: with stock first, then out of stock (each group maintains original order)
          return [...withStock, ...outOfStock];
        })();

        // Update products
        if (reset || page === 1) {
          setProducts(sortedItems);
        } else {
          setProducts(prev => {
            // Separate existing products into groups
            const prevWithStock: Product[] = [];
            const prevOutOfStock: Product[] = [];

            prev.forEach(item => {
              const stock = item.stock_quantity || 0;
              if (stock > 0) {
                prevWithStock.push(item);
              } else {
                prevOutOfStock.push(item);
              }
            });

            // Separate new items from sortedItems
            const newWithStock: Product[] = [];
            const newOutOfStock: Product[] = [];

            sortedItems.forEach(item => {
              const stock = item.stock_quantity || 0;
              if (stock > 0) {
                newWithStock.push(item);
              } else {
                newOutOfStock.push(item);
              }
            });

            // Combine: all with stock first, then all out of stock
            return [...prevWithStock, ...newWithStock, ...prevOutOfStock, ...newOutOfStock];
          });
        }

        // Update pagination info
        if (paginationData) {
          const currentPageNum = paginationData.current_page || page;
          const lastPageNum = paginationData.last_page || 1;
          const totalItems = paginationData.total || items.length;

          setCurrentPage(currentPageNum);
          setTotal(totalItems);
          setHasMore(currentPageNum < lastPageNum);
        } else {
          // Jika tidak ada pagination data, anggap sudah load semua
          setHasMore(false);
          if (items.length < PER_PAGE) {
            setHasMore(false);
          }
        }
      }
    } catch (error) {
      console.error('Error loading products:', error);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [outletId, selectedCategory, debouncedSearchQuery, PER_PAGE]);

  // Load more products saat scroll ke bawah
  const loadMoreProducts = useCallback(() => {
    if (!loadingMore && hasMore && !loading && currentPage >= 1) {
      const nextPage = currentPage + 1;
      loadProducts(nextPage, false);
    }
  }, [loadingMore, hasMore, loading, currentPage, loadProducts]);

  // Initial load & search handling
  useEffect(() => {
    loadProducts(1, true);
  }, [loadProducts, debouncedSearchQuery, refreshTrigger]);



  const handleBarcodeScan = (barcode: string) => {
    setShowScanner(false);
    if (onBarcodeSearch) {
      onBarcodeSearch(barcode);
    }
  };

  const renderProduct = useCallback(({ item }: { item: Product }) => {
    const isOutOfStock = (item.stock_quantity || 0) <= 0;

    return (
      <TouchableOpacity
        style={styles.productCardWrapper}
        onPress={() => !isOutOfStock && onAddToCart(item)}
        disabled={isOutOfStock}
        activeOpacity={0.7}
      >
        <Card style={styles.productCard} padding={12}>
          <View style={styles.productContent}>
            <View style={styles.productInfo}>
              <Text style={styles.productName} numberOfLines={2}>
                {item.name}
              </Text>

              <View style={styles.priceContainer}>
                <Text style={styles.productPrice} numberOfLines={1}>
                  {formatCurrency(item.selling_price)}
                </Text>
                {item.wholesale_price > 0 && item.wholesale_price !== item.selling_price && (
                  <Text style={styles.wholesalePrice} numberOfLines={1}>
                    Grosir: {formatCurrency(item.wholesale_price)}
                  </Text>
                )}
              </View>

              {item.stock_quantity !== undefined && (
                <View style={styles.stockContainer}>
                  <MaterialCommunityIcons
                    name={isOutOfStock ? 'alert-circle' : 'package-variant'}
                    size={14}
                    color={isOutOfStock ? theme.colors.danger[500] : theme.colors.gray[500]}
                  />
                  <Text
                    style={[
                      styles.productStock,
                      isOutOfStock && styles.productStockOut,
                    ]}
                    numberOfLines={1}
                  >
                    Stok: {formatStockQuantity(item.stock_quantity)}
                  </Text>
                </View>
              )}

              {item.product_units && item.product_units.length > 0 && (
                <View style={styles.unitsContainer}>
                  <MaterialCommunityIcons name="layers-outline" size={12} color={theme.colors.primary[600]} />
                  <Text style={styles.unitsText} numberOfLines={1}>
                    Available: {item.product_units.map(u => u.unit.symbol || u.unit.name).join(', ')}
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.buttonContainer}>
              <TouchableOpacity
                style={[
                  styles.addButton,
                  isOutOfStock && styles.addButtonDisabled,
                ]}
                onPress={(e) => {
                  e.stopPropagation(); // Prevent card tap when button is pressed
                  if (!isOutOfStock) {
                    onAddToCart(item);
                  }
                }}
                disabled={isOutOfStock}
                activeOpacity={0.7}
              >
                <MaterialCommunityIcons
                  name={isOutOfStock ? 'close-circle' : 'plus-circle'}
                  size={18}
                  color={isOutOfStock ? theme.colors.gray[400] : '#fff'}
                />
                <Text style={[
                  styles.addButtonText,
                  isOutOfStock && styles.addButtonTextDisabled,
                ]}>
                  {isOutOfStock ? 'Habis' : 'Add'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Card>
      </TouchableOpacity>
    );
  }, [onAddToCart]);

  // Products sudah di-filter via API, tidak perlu client-side filtering lagi
  const displayProducts = products;

  return (
    <View style={styles.container}>
      <View style={styles.searchHeader}>
        <View style={styles.searchInputContainer}>
          <MaterialCommunityIcons
            name="magnify"
            size={20}
            color={theme.colors.gray[400]}
            style={styles.searchIcon}
          />
          <TextInput
            style={styles.searchInput}
            placeholder="Cari produk..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholderTextColor={theme.colors.gray[400]}
          />
        </View>
        <TouchableOpacity
          style={styles.scanButton}
          onPress={() => setShowScanner(true)}
        >
          <MaterialCommunityIcons name="barcode-scan" size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Product Count Indicator */}
      {!loading && displayProducts.length > 0 && (
        <View style={styles.productCountContainer}>
          <Text style={styles.productCountText}>
            {displayProducts.length} dari {total || displayProducts.length} produk
          </Text>
        </View>
      )}

      {loading && displayProducts.length === 0 ? (
        <View style={styles.centerContainer}>
          <LoadingSpinner message="Memuat produk..." />
        </View>
      ) : (
        <FlatList
          data={displayProducts}
          renderItem={renderProduct}
          keyExtractor={(item) => item.id.toString()}
          numColumns={2}
          columnWrapperStyle={styles.columnWrapper}
          contentContainerStyle={[
            styles.productList,
            displayProducts.length === 0 && !loading && styles.emptyList,
          ]}
          refreshing={false}
          onRefresh={() => {
            setCurrentPage(1);
            setHasMore(true);
            loadProducts(1, true);
          }}
          onEndReached={loadMoreProducts}
          onEndReachedThreshold={0.5}
          // Performance optimizations for large lists
          removeClippedSubviews={true}
          maxToRenderPerBatch={20}
          windowSize={10}
          initialNumToRender={20}
          updateCellsBatchingPeriod={50}
          ListEmptyComponent={
            !loading && !externalLoading ? (
              <View style={styles.emptyContainer}>
                <EmptyState
                  variant="empty"
                  title={debouncedSearchQuery.trim()
                    ? 'Produk tidak ditemukan'
                    : 'Tidak ada produk tersedia'}
                  description={debouncedSearchQuery.trim()
                    ? 'Coba gunakan kata kunci lain atau scan barcode produk'
                    : 'Tidak ada produk yang tersedia saat ini'}
                  showLottie={true}
                />
              </View>
            ) : null
          }
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.loadMoreContainer}>
                <LoadingSpinner size={24} message="Memuat produk lebih banyak..." />
              </View>
            ) : hasMore && displayProducts.length > 0 ? (
              <View style={styles.loadMoreContainer}>
                <Text style={styles.loadMoreHint}>Scroll ke bawah untuk memuat lebih banyak</Text>
              </View>
            ) : null
          }
        />
      )}

      <BarcodeScanner
        visible={showScanner}
        onScan={handleBarcodeScan}
        onClose={() => setShowScanner(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.commonColors.bgPrimary,
  },
  searchHeader: {
    flexDirection: 'row',
    padding: theme.spacing.base,
    backgroundColor: theme.colors.gray[50],
    borderBottomWidth: 1,
    borderBottomColor: theme.commonColors.borderLight,
    alignItems: 'center',
  },
  searchInputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: theme.borderRadius.base,
    borderWidth: 1,
    borderColor: theme.commonColors.borderMedium,
    marginRight: theme.spacing.sm,
    ...theme.shadows.sm,
  },
  searchIcon: {
    marginLeft: theme.spacing.sm,
  },
  searchInput: {
    flex: 1,
    padding: theme.spacing.md,
    fontSize: theme.fontSizes.base,
    color: theme.commonColors.textPrimary,
  },
  scanButton: {
    backgroundColor: theme.commonColors.primary,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.borderRadius.base,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 50,
    ...theme.shadows.sm,
  },
  productCountContainer: {
    paddingHorizontal: theme.spacing.base,
    paddingVertical: theme.spacing.xs,
    backgroundColor: theme.colors.primary[50],
    borderBottomWidth: 1,
    borderBottomColor: theme.commonColors.borderLight,
  },
  productCountText: {
    fontSize: theme.fontSizes.xs,
    color: theme.colors.primary[700],
    fontWeight: theme.fontWeights.medium,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.xl,
  },
  loadingText: {
    marginTop: theme.spacing.md,
    fontSize: theme.fontSizes.sm,
    color: theme.commonColors.textSecondary,
  },
  productList: {
    padding: theme.spacing.sm,
  },
  emptyList: {
    flex: 1,
  },
  columnWrapper: {
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.xs / 2,
  },
  productCardWrapper: {
    width: '48%',
    marginBottom: theme.spacing.sm,
  },
  productCard: {
    height: 200,
    justifyContent: 'space-between',
  },
  productContent: {
    flex: 1,
    justifyContent: 'space-between',
  },
  productInfo: {
    flex: 1,
    justifyContent: 'flex-start',
  },
  productName: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.textPrimary,
    marginBottom: theme.spacing.xs,
    minHeight: 38,
    maxHeight: 38,
    lineHeight: 19,
  },
  priceContainer: {
    marginBottom: theme.spacing.xs,
    minHeight: 40,
  },
  productPrice: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.primary,
    minHeight: 22,
  },
  wholesalePrice: {
    fontSize: theme.fontSizes.xs,
    color: theme.commonColors.textSecondary,
    marginTop: 2,
    minHeight: 16,
  },
  stockContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  unitsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
    backgroundColor: theme.colors.primary[50],
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
  unitsText: {
    fontSize: 10,
    color: theme.colors.primary[700],
    fontWeight: theme.fontWeights.medium,
  },

  productStock: {
    fontSize: theme.fontSizes.xs,
    color: theme.commonColors.textSecondary,
    flex: 1,
  },
  productStockOut: {
    color: theme.colors.danger[600],
    fontWeight: theme.fontWeights.semibold,
  },
  buttonContainer: {
    marginTop: theme.spacing.sm,
    paddingTop: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.gray[100],
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.commonColors.primary,
    paddingVertical: theme.spacing.xs + 1,
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.borderRadius.base,
    gap: theme.spacing.xs / 2,
    width: '100%',
    minHeight: 36,
    ...theme.shadows.sm,
  },
  addButtonDisabled: {
    backgroundColor: theme.colors.gray[200],
  },
  addButtonText: {
    color: '#fff',
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.semibold,
  },
  addButtonTextDisabled: {
    color: theme.colors.gray[500],
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.xl,
    minHeight: 400,
  },
  loadMoreContainer: {
    padding: theme.spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadMoreText: {
    marginTop: theme.spacing.xs,
    fontSize: theme.fontSizes.sm,
    color: theme.commonColors.textSecondary,
  },
  loadMoreHint: {
    fontSize: theme.fontSizes.xs,
    color: theme.colors.gray[400],
    fontStyle: 'italic',
  },
});

export default ProductSearch;

