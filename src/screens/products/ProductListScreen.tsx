import React, { useState, useEffect, useCallback,  } from 'react';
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
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../contexts/AuthContext';
import { apiService } from '../../services/api';
import { Product, Category } from '../../types';
import { formatCurrency, formatStockQuantity } from '../../utils/formatters';
import Card from '../../components/common/Card';
import ProfessionalHeader from '../../components/layout/ProfessionalHeader';
import CardSkeleton from '../../components/common/CardSkeleton';
import EmptyState from '../../components/common/EmptyState';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useDebounce } from '../../hooks/useDebounce';
import { useToast } from '../../contexts/ToastContext';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { theme } from '../../constants/theme';
import Button from '../../components/common/Button';

const ProductListScreen = () => {
  const { user } = useAuth();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearchQuery = useDebounce(searchQuery, 500);
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [total, setTotal] = useState(0);
  
  // Filter states
  const [showFilters, setShowFilters] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<number | null>(null);
  const [stockStatusFilter, setStockStatusFilter] = useState<string>('');
  const [isActiveFilter, setIsActiveFilter] = useState<boolean | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);

  const outletId = user?.outlet_id || user?.outlet?.id;
  const PER_PAGE = 20;

  // Fetch categories for filter
  const fetchCategories = useCallback(async () => {
    try {
      const response = await apiService.get('/categories', { is_active: true });
      if (response.success && response.data) {
        const cats = Array.isArray(response.data) 
          ? response.data 
          : (response.data.data || []);
        setCategories(cats);
      }
    } catch (error) {
      console.error('Error fetching categories:', error);
    }
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const fetchProducts = useCallback(async (pageNum: number = 1, reset: boolean = false) => {
    if (reset || pageNum === 1) {
      setLoading(true);
    } else {
      setLoadingMore(true);
    }

    try {
      const params: any = {
        page: pageNum,
        per_page: PER_PAGE,
      };

      // Filter aktif/nonaktif
      if (isActiveFilter !== null) {
        params.is_active = isActiveFilter;
      }

      if (outletId) {
        params.outlet_id = outletId;
      }

      // Filter kategori
      if (categoryFilter !== null) {
        params.category_id = categoryFilter;
      }

      if (debouncedSearchQuery.trim()) {
        params.search = debouncedSearchQuery.trim();
      }

      const response = await apiService.getProducts(params);

      if (response.success && response.data) {
        let items: Product[] = [];
        let paginationData: any = null;

        if (Array.isArray(response.data)) {
          items = response.data;
        } else if (response.data.data && Array.isArray(response.data.data)) {
          items = response.data.data;
          paginationData = response.data;
        }

        // Filter by stock status if filter is applied
        let filteredItems = items;
        if (stockStatusFilter) {
          filteredItems = items.filter(item => {
            const stock = Number(item.stock_quantity) || 0;
            const minStock = Number(item.min_stock) || 0;
            const stockRounded = Math.round(stock * 1000) / 1000;
            const minStockRounded = Math.round(minStock * 1000) / 1000;
            
            switch (stockStatusFilter) {
              case 'available':
                // Tersedia: stok > 0 dan >= minimal
                return stock > 0 && stockRounded >= minStockRounded;
              case 'low':
                // Menipis: stok > 0 tapi < minimal (strict less than)
                return stock > 0 && stockRounded < minStockRounded;
              case 'out':
                return stock <= 0;
              default:
                return true;
            }
          });
        }

        // Sort products: items with stock available/menipis first, out of stock last
        // But maintain original order within each group (to preserve popularity/sales order from backend)
        const sortedItems = (() => {
          const withStock: Product[] = [];
          const outOfStock: Product[] = [];
          
          // Separate into two groups while preserving original order
          filteredItems.forEach(item => {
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

        if (reset || pageNum === 1) {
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
            
            // sortedItems is already separated: withStock first, then outOfStock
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
            // This maintains the order: existing withStock, new withStock, existing outOfStock, new outOfStock
            return [...prevWithStock, ...newWithStock, ...prevOutOfStock, ...newOutOfStock];
          });
        }

        if (paginationData) {
          const currentPageNum = paginationData.current_page || pageNum;
          const lastPageNum = paginationData.last_page || 1;
          const totalItems = paginationData.total || items.length;

          setCurrentPage(currentPageNum);
          setTotal(totalItems);
          setHasMore(currentPageNum < lastPageNum);
        } else {
          setHasMore(items.length >= PER_PAGE);
        }
      } else {
        if (reset || pageNum === 1) {
          setProducts([]);
        }
      }
    } catch (error: any) {
      console.error('Error fetching products:', error);
      toast.error(error.message || 'Gagal memuat data produk');
      if (reset || pageNum === 1) {
        setProducts([]);
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
      setRefreshing(false);
    }
  }, [outletId, debouncedSearchQuery, categoryFilter, stockStatusFilter, isActiveFilter, toast, PER_PAGE]);

  // Reset dan load ulang saat search berubah
  useEffect(() => {
    setProducts([]);
    setCurrentPage(1);
    setHasMore(true);
    setTotal(0);
    fetchProducts(1, true);
  }, [debouncedSearchQuery, fetchProducts]);


  // Load next page saat currentPage berubah (kecuali page 1)
  useEffect(() => {
    if (currentPage > 1) {
      fetchProducts(currentPage, false);
    }
  }, [currentPage, fetchProducts]);

  const handleRefresh = () => {
    setRefreshing(true);
    setCurrentPage(1);
    setHasMore(true);
    setTotal(0);
    fetchProducts(1, true);
  };

  const handleLoadMore = () => {
    if (!loadingMore && hasMore && !loading && currentPage >= 1) {
      const nextPage = currentPage + 1;
      setCurrentPage(nextPage);
    }
  };

  const getStockStatus = (product: Product) => {
    const stock = Number(product.stock_quantity) || 0;
    const minStock = Number(product.min_stock) || 0;

    // Pastikan stok 0 selalu "Habis", bukan "Menipis"
    if (stock <= 0) {
      return { text: 'Habis', color: '#ef4444', bg: '#fee2e2' };
    }
    
    // Hanya tampilkan "Menipis" jika stok BENAR-BENAR di bawah minimal (strict less than)
    // Menggunakan perbandingan dengan toleransi kecil untuk menghindari floating point issues
    if (minStock > 0) {
      // Convert ke float dengan presisi 3 desimal untuk perbandingan yang akurat
      const stockRounded = Math.round(stock * 1000) / 1000;
      const minStockRounded = Math.round(minStock * 1000) / 1000;
      
      // Stok menipis jika benar-benar di bawah minimal (bukan sama dengan atau di atas)
      if (stockRounded < minStockRounded) {
        return { text: 'Menipis', color: '#eab308', bg: '#fef3c7' };
      }
    }
    
    // Stok tersedia (lebih besar atau sama dengan minimal)
    return { text: 'Tersedia', color: '#10b981', bg: '#d1fae5' };
  };

  const renderProduct = ({ item }: { item: Product }) => {
    const stockStatus = getStockStatus(item);
    const stockIcon = stockStatus.text === 'Habis' ? 'alert-circle' 
      : stockStatus.text === 'Menipis' ? 'alert'
      : 'check-circle';

    return (
      <TouchableOpacity
        activeOpacity={0.7}
        style={styles.productCard}
      >
        <Card style={styles.cardContent}>
          <View style={styles.productHeader}>
            <View style={styles.productHeaderLeft}>
              <View
                style={[
                  styles.productIconContainer,
                  { backgroundColor: stockStatus.bg },
                ]}
              >
                <MaterialCommunityIcons
                  name="package-variant"
                  size={24}
                  color={stockStatus.color}
                />
              </View>
              <View style={styles.productInfo}>
                <Text style={styles.productName} numberOfLines={2}>
                  {item.name}
                </Text>
                <View style={styles.skuContainer}>
                  <MaterialCommunityIcons
                    name="barcode"
                    size={12}
                    color={theme.commonColors.textSecondary}
                  />
                  <Text style={styles.productSku}>{item.sku}</Text>
                </View>
              </View>
            </View>
            <View
              style={[
                styles.stockBadge,
                { backgroundColor: stockStatus.bg },
              ]}
            >
              <MaterialCommunityIcons
                name={stockIcon}
                size={14}
                color={stockStatus.color}
              />
              <Text style={[styles.stockText, { color: stockStatus.color }]}>
                {stockStatus.text}
              </Text>
            </View>
          </View>

          <View style={styles.productDetails}>
            <View style={styles.detailRow}>
              <View style={styles.detailRowLeft}>
                <MaterialCommunityIcons
                  name="currency-usd"
                  size={16}
                  color={theme.commonColors.success}
                />
                <Text style={styles.priceLabel}>Harga Jual</Text>
              </View>
              <Text style={styles.priceValue}>
                {formatCurrency(item.selling_price)}
              </Text>
            </View>
            {item.wholesale_price > 0 && (
              <View style={styles.detailRow}>
                <View style={styles.detailRowLeft}>
                  <MaterialCommunityIcons
                    name="store"
                    size={16}
                    color={theme.commonColors.textSecondary}
                  />
                  <Text style={styles.priceLabel}>Harga Grosir</Text>
                </View>
                <Text style={styles.priceValue}>
                  {formatCurrency(item.wholesale_price)}
                </Text>
              </View>
            )}
            <View style={styles.detailRow}>
              <View style={styles.detailRowLeft}>
                <MaterialCommunityIcons
                  name="package"
                  size={16}
                  color={stockStatus.color}
                />
                <Text style={styles.priceLabel}>Stok</Text>
              </View>
              <Text style={[styles.stockValue, { color: stockStatus.color }]}>
                {formatStockQuantity(item.stock_quantity)} {item.unit?.symbol || 'pcs'}
              </Text>
            </View>
            {item.min_stock > 0 && (
              <View style={styles.detailRow}>
                <View style={styles.detailRowLeft}>
                  <MaterialCommunityIcons
                    name="alert-circle-outline"
                    size={16}
                    color={theme.colors.warning[600]}
                  />
                  <Text style={styles.priceLabel}>Min. Stok</Text>
                </View>
                <Text style={styles.priceValue}>{formatStockQuantity(item.min_stock)}</Text>
              </View>
            )}
          </View>

          {item.category && (
            <View style={styles.categoryRow}>
              <MaterialCommunityIcons
                name="tag-outline"
                size={14}
                color={theme.commonColors.textSecondary}
              />
              <Text style={styles.categoryText}>{item.category.name}</Text>
            </View>
          )}
        </Card>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <ProfessionalHeader
        title="Daftar Produk"
        icon="package-variant"
        showStatus={true}
        showUserInfo={true}
      />

      {/* Search */}
      <View style={styles.searchContainer}>
        <View style={styles.searchInputContainer}>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: theme.commonColors.bgPrimary, borderRadius: theme.borderRadius.md, borderWidth: 1, borderColor: theme.commonColors.borderLight, paddingHorizontal: theme.spacing.sm }}>
            <MaterialCommunityIcons
              name="magnify"
              size={20}
              color={theme.commonColors.textSecondary}
              style={styles.searchIcon}
            />
            <TextInput
              style={styles.searchInput}
              placeholder="Cari produk, SKU, kategori..."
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
            {(categoryFilter !== null || stockStatusFilter !== '' || isActiveFilter !== null) && (
              <View style={styles.filterBadge} />
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Product List */}
      {loading && products.length === 0 ? (
        <View style={styles.listContent}>
          <CardSkeleton count={5} />
        </View>
      ) : (
        <FlatList
          data={products}
          renderItem={renderProduct}
          keyExtractor={(item: Product) => item.id.toString()}
          contentContainerStyle={[
            styles.listContent,
            products.length === 0 && !loading && styles.emptyList,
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
                title="Tidak Ada Produk"
                description="Belum ada produk yang ditemukan."
                icon="package-variant"
              />
            ) : null
          }
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.loadMoreContainer}>
                <LoadingSpinner size={24} message="Memuat produk lebih banyak..." />
              </View>
            ) : hasMore && products.length > 0 ? (
              <View style={styles.loadMoreContainer}>
                <Text style={styles.loadMoreHint}>
                  {products.length} dari {total || products.length} produk
                </Text>
              </View>
            ) : null
          }
        />
      )}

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
                <Text style={styles.filterModalTitle}>Filter Produk</Text>
                <TouchableOpacity onPress={() => setShowFilters(false)}>
                  <MaterialCommunityIcons name="close" size={24} color={theme.commonColors.textSecondary} />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.filterModalBody}>
                {/* Category Filter */}
                <View style={styles.filterSection}>
                  <Text style={styles.filterLabel}>Kategori</Text>
                  <View style={styles.filterChips}>
                    <TouchableOpacity
                      style={[
                        styles.filterChip,
                        categoryFilter === null && styles.filterChipActive,
                      ]}
                      onPress={() => setCategoryFilter(null)}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          categoryFilter === null && styles.filterChipTextActive,
                        ]}
                      >
                        Semua
                      </Text>
                    </TouchableOpacity>
                    {categories.map((category) => (
                      <TouchableOpacity
                        key={category.id}
                        style={[
                          styles.filterChip,
                          categoryFilter === category.id && styles.filterChipActive,
                        ]}
                        onPress={() => setCategoryFilter(category.id)}
                      >
                        <Text
                          style={[
                            styles.filterChipText,
                            categoryFilter === category.id && styles.filterChipTextActive,
                          ]}
                        >
                          {category.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                {/* Stock Status Filter */}
                <View style={styles.filterSection}>
                  <Text style={styles.filterLabel}>Status Stok</Text>
                  <View style={styles.filterChips}>
                    {[
                      { value: '', label: 'Semua' },
                      { value: 'available', label: 'Tersedia' },
                      { value: 'low', label: 'Menipis' },
                      { value: 'out', label: 'Habis' },
                    ].map((status) => (
                      <TouchableOpacity
                        key={status.value}
                        style={[
                          styles.filterChip,
                          stockStatusFilter === status.value && styles.filterChipActive,
                        ]}
                        onPress={() => setStockStatusFilter(status.value)}
                      >
                        <Text
                          style={[
                            styles.filterChipText,
                            stockStatusFilter === status.value && styles.filterChipTextActive,
                          ]}
                        >
                          {status.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                {/* Active Status Filter */}
                <View style={styles.filterSection}>
                  <Text style={styles.filterLabel}>Status Aktif</Text>
                  <View style={styles.filterChips}>
                    {[
                      { value: null, label: 'Semua' },
                      { value: true, label: 'Aktif' },
                      { value: false, label: 'Nonaktif' },
                    ].map((status) => (
                      <TouchableOpacity
                        key={String(status.value)}
                        style={[
                          styles.filterChip,
                          isActiveFilter === status.value && styles.filterChipActive,
                        ]}
                        onPress={() => setIsActiveFilter(status.value)}
                      >
                        <Text
                          style={[
                            styles.filterChipText,
                            isActiveFilter === status.value && styles.filterChipTextActive,
                          ]}
                        >
                          {status.label}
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
                      setCategoryFilter(null);
                      setStockStatusFilter('');
                      setIsActiveFilter(null);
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
                      fetchProducts(1, true);
                    }}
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
    padding: theme.spacing.base,
    backgroundColor: theme.commonColors.white,
    borderBottomWidth: 1,
    borderBottomColor: theme.commonColors.borderLight,
  },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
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
  clearSearchButton: {
    padding: theme.spacing.xs / 2,
    marginLeft: theme.spacing.xs,
  },
  listContent: {
    padding: theme.spacing.base,
  },
  emptyList: {
    flex: 1,
  },
  loadMoreContainer: {
    padding: theme.spacing.base,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadMoreText: {
    marginTop: theme.spacing.sm,
    fontSize: theme.fontSizes.sm,
    color: theme.commonColors.textSecondary,
  },
  loadMoreHint: {
    fontSize: theme.fontSizes.xs,
    color: theme.colors.gray[400],
    fontStyle: 'italic',
  },
  productCard: {
    marginBottom: theme.spacing.sm,
  },
  cardContent: {
    ...theme.shadows.sm,
  },
  productHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: theme.spacing.md,
  },
  productHeaderLeft: {
    flexDirection: 'row',
    flex: 1,
    marginRight: theme.spacing.sm,
  },
  productIconContainer: {
    width: 48,
    height: 48,
    borderRadius: theme.borderRadius.base,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: theme.spacing.sm,
  },
  productInfo: {
    flex: 1,
    minWidth: 0,
  },
  productName: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.textPrimary,
    marginBottom: theme.spacing.xs / 2,
  },
  skuContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs / 2,
  },
  productSku: {
    fontSize: theme.fontSizes.xs,
    color: theme.commonColors.textSecondary,
  },
  stockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs / 2,
    borderRadius: theme.borderRadius.full,
    gap: theme.spacing.xs / 2,
    minWidth: 80,
    justifyContent: 'center',
  },
  stockText: {
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold,
  },
  productDetails: {
    marginBottom: theme.spacing.sm,
    paddingLeft: 64, // Align with product info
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
  priceLabel: {
    fontSize: theme.fontSizes.xs,
    color: theme.commonColors.textSecondary,
  },
  priceValue: {
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.textPrimary,
  },
  stockValue: {
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.semibold,
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs / 2,
    marginTop: theme.spacing.sm,
    paddingTop: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.commonColors.borderLight,
  },
  categoryText: {
    fontSize: theme.fontSizes.xs,
    color: theme.commonColors.textSecondary,
    fontStyle: 'italic',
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
  buttonWrapper: {
    flex: 1,
  },
  footerButton: {
    width: '100%',
  },
});

export default ProductListScreen;
