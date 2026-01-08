import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../../contexts/AuthContext';
import { apiService } from '../../services/api';
import { formatCurrency } from '../../utils/formatters';
import Card from '../../components/common/Card';
import ProfessionalHeader from '../../components/layout/ProfessionalHeader';
import EmptyState from '../../components/common/EmptyState';
import ReportsSkeleton from '../../components/reports/ReportsSkeleton';
import { theme } from '../../constants/theme';
import cacheService from '../../services/cacheService';
import * as Haptics from 'expo-haptics';

interface ReportSummary {
  period: 'today' | 'week' | 'month';
  label: string;
  revenue: number;
  transactions: number;
  avgTransaction: number;
}

interface TopProduct {
  name: string;
  sales: number;
  revenue: number;
}

const ReportsScreen: React.FC = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState<'today' | 'week' | 'month'>('today');
  
  const [todaySummary, setTodaySummary] = useState<ReportSummary | null>(null);
  const [weekSummary, setWeekSummary] = useState<ReportSummary | null>(null);
  const [monthSummary, setMonthSummary] = useState<ReportSummary | null>(null);
  const [topProducts, setTopProducts] = useState<TopProduct[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<{ method: string; count: number; amount: number }[]>([]);

  const outletId = user?.outlet_id || user?.outlet?.id;

  const fetchReports = useCallback(async (forceRefresh: boolean = false) => {
    if (refreshing) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      // Get today's date
      const today = new Date();
      const todayStr = today.toISOString().split('T')[0];

      // Get week start (7 days ago)
      const weekAgo = new Date(today);
      weekAgo.setDate(weekAgo.getDate() - 7);
      const weekStartStr = weekAgo.toISOString().split('T')[0];

      // Get month start
      const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
      const monthStartStr = monthStart.toISOString().split('T')[0];

      // Fetch reports for different periods
      const [todayReport, weekReport, monthReport, enhancedReport] = await Promise.all([
        apiService.getSalesReport({
          date_from: todayStr,
          date_to: todayStr,
          outlet_id: outletId,
        }, forceRefresh),
        apiService.getSalesReport({
          date_from: weekStartStr,
          date_to: todayStr,
          outlet_id: outletId,
        }, forceRefresh),
        apiService.getSalesReport({
          date_from: monthStartStr,
          date_to: todayStr,
          outlet_id: outletId,
        }, forceRefresh),
        apiService.getEnhancedReport({
          date_from: monthStartStr,
          date_to: todayStr,
          outlet_id: outletId,
          period: 'daily',
        }, forceRefresh),
      ]);

      // Process today's summary
      if (todayReport.success && todayReport.data) {
        const data = todayReport.data;
        setTodaySummary({
          period: 'today',
          label: 'Hari Ini',
          revenue: data.summary?.total_revenue || data.total_revenue || 0,
          transactions: data.summary?.total_transactions || data.total_transactions || 0,
          avgTransaction: data.summary?.avg_transaction_value || data.avg_transaction_value || 0,
        });
      }

      // Process week's summary
      if (weekReport.success && weekReport.data) {
        const data = weekReport.data;
        setWeekSummary({
          period: 'week',
          label: '7 Hari Terakhir',
          revenue: data.summary?.total_revenue || data.total_revenue || 0,
          transactions: data.summary?.total_transactions || data.total_transactions || 0,
          avgTransaction: data.summary?.avg_transaction_value || data.avg_transaction_value || 0,
        });
      }

      // Process month's summary
      if (monthReport.success && monthReport.data) {
        const data = monthReport.data;
        setMonthSummary({
          period: 'month',
          label: 'Bulan Ini',
          revenue: data.summary?.total_revenue || data.total_revenue || 0,
          transactions: data.summary?.total_transactions || data.total_transactions || 0,
          avgTransaction: data.summary?.avg_transaction_value || data.avg_transaction_value || 0,
        });
      }

      // Process enhanced report for top products and payment methods
      if (enhancedReport.success && enhancedReport.data) {
        const data = enhancedReport.data;
        
        // Top products
        if (data.top_products && Array.isArray(data.top_products)) {
          setTopProducts(data.top_products.slice(0, 10));
        }

        // Payment methods
        if (data.payment_methods && Array.isArray(data.payment_methods)) {
          setPaymentMethods(data.payment_methods);
        }
      }
    } catch (error: any) {
      console.error('Error fetching reports:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [outletId, refreshing]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    cacheService.invalidatePattern('sales_report').then(() => {
      cacheService.invalidatePattern('enhanced_report').then(() => {
        fetchReports(true);
      });
    });
  }, [fetchReports]);

  const getCurrentSummary = (): ReportSummary | null => {
    switch (selectedPeriod) {
      case 'today':
        return todaySummary;
      case 'week':
        return weekSummary;
      case 'month':
        return monthSummary;
      default:
        return todaySummary;
    }
  };

  const currentSummary = getCurrentSummary();

  if (loading && !currentSummary) {
    return (
      <View style={styles.container}>
        <ProfessionalHeader
          title="Laporan"
          icon="file-chart"
          showStatus={true}
          showUserInfo={true}
        />
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
        >
          <ReportsSkeleton />
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ProfessionalHeader
        title="Laporan"
        icon="file-chart"
        showStatus={true}
        showUserInfo={true}
      />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        {/* Period Selector */}
        <View style={styles.periodSelector}>
          <TouchableOpacity
            style={[
              styles.periodButton,
              selectedPeriod === 'today' && styles.periodButtonActive,
            ]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setSelectedPeriod('today');
            }}
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons
              name="calendar-today"
              size={18}
              color={selectedPeriod === 'today' ? theme.commonColors.white : theme.commonColors.textSecondary}
            />
            <Text
              style={[
                styles.periodButtonText,
                selectedPeriod === 'today' && styles.periodButtonTextActive,
              ]}
            >
              Hari Ini
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.periodButton,
              selectedPeriod === 'week' && styles.periodButtonActive,
            ]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setSelectedPeriod('week');
            }}
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons
              name="calendar-week"
              size={18}
              color={selectedPeriod === 'week' ? theme.commonColors.white : theme.commonColors.textSecondary}
            />
            <Text
              style={[
                styles.periodButtonText,
                selectedPeriod === 'week' && styles.periodButtonTextActive,
              ]}
            >
              7 Hari
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.periodButton,
              selectedPeriod === 'month' && styles.periodButtonActive,
            ]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setSelectedPeriod('month');
            }}
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons
              name="calendar-month"
              size={18}
              color={selectedPeriod === 'month' ? theme.commonColors.white : theme.commonColors.textSecondary}
            />
            <Text
              style={[
                styles.periodButtonText,
                selectedPeriod === 'month' && styles.periodButtonTextActive,
              ]}
            >
              Bulan Ini
            </Text>
          </TouchableOpacity>
        </View>

        {/* Summary Cards */}
        {currentSummary ? (
          <>
            <View style={styles.summaryGrid}>
              <Card style={styles.summaryCard} padding={0}>
                <View style={styles.summaryCardContent}>
                  <View style={[styles.summaryCardIconContainer, styles.revenueIconContainer]}>
                    <MaterialCommunityIcons
                      name="cash-multiple"
                      size={24}
                      color={theme.commonColors.success}
                    />
                  </View>
                  <View style={styles.summaryCardTextContainer}>
                    <Text style={styles.summaryCardLabel}>Total Pendapatan</Text>
                    <Text style={styles.summaryCardValue} numberOfLines={1}>
                      {formatCurrency(currentSummary.revenue)}
                    </Text>
                  </View>
                </View>
              </Card>

              <Card style={styles.summaryCard} padding={0}>
                <View style={styles.summaryCardContent}>
                  <View style={[styles.summaryCardIconContainer, styles.transactionIconContainer]}>
                    <MaterialCommunityIcons
                      name="receipt-text"
                      size={24}
                      color={theme.commonColors.primary}
                    />
                  </View>
                  <View style={styles.summaryCardTextContainer}>
                    <Text style={styles.summaryCardLabel}>Total Transaksi</Text>
                    <Text style={styles.summaryCardValue}>
                      {currentSummary.transactions}
                    </Text>
                  </View>
                </View>
              </Card>

              <Card style={styles.summaryCard} padding={0}>
                <View style={styles.summaryCardContent}>
                  <View style={[styles.summaryCardIconContainer, styles.avgIconContainer]}>
                    <MaterialCommunityIcons
                      name="chart-line"
                      size={24}
                      color={theme.colors.warning[600]}
                    />
                  </View>
                  <View style={styles.summaryCardTextContainer}>
                    <Text style={styles.summaryCardLabel}>Rata-rata</Text>
                    <Text style={styles.summaryCardValue} numberOfLines={1}>
                      {formatCurrency(currentSummary.avgTransaction)}
                    </Text>
                  </View>
                </View>
              </Card>
            </View>

            {/* Top Products */}
            {topProducts.length > 0 && (
              <Card style={styles.sectionCard} padding={16}>
                <View style={styles.sectionHeader}>
                  <MaterialCommunityIcons
                    name="star-circle"
                    size={20}
                    color={theme.commonColors.primary}
                  />
                  <Text style={styles.sectionTitle}>Top 10 Produk Terlaris</Text>
                </View>
                <View style={styles.topProductsList}>
                  {topProducts.map((product, index) => (
                    <View key={index}>
                      <View style={styles.topProductItem}>
                        <View style={[
                          styles.topProductRank,
                          index < 3 && styles.topProductRankTop3
                        ]}>
                          {index < 3 ? (
                            <MaterialCommunityIcons
                              name={index === 0 ? "trophy" : index === 1 ? "trophy-outline" : "medal"}
                              size={20}
                              color={theme.commonColors.white}
                            />
                          ) : (
                            <Text style={[
                              styles.topProductRankText,
                              index < 3 && styles.topProductRankTextTop3
                            ]}>
                              {index + 1}
                            </Text>
                          )}
                        </View>
                        <View style={styles.topProductInfo}>
                          <View style={styles.topProductHeader}>
                            <MaterialCommunityIcons
                              name="package-variant"
                              size={16}
                              color={theme.commonColors.textSecondary}
                            />
                            <Text style={styles.topProductName} numberOfLines={1}>
                              {product.name}
                            </Text>
                          </View>
                          <View style={styles.topProductDetailsRow}>
                            <View style={styles.topProductDetailItem}>
                              <MaterialCommunityIcons
                                name="cart"
                                size={14}
                                color={theme.commonColors.textSecondary}
                              />
                              <Text style={styles.topProductDetails}>
                                {product.sales} terjual
                              </Text>
                            </View>
                            <View style={styles.topProductDetailItem}>
                              <MaterialCommunityIcons
                                name="currency-usd"
                                size={14}
                                color={theme.commonColors.success}
                              />
                              <Text style={styles.topProductRevenue}>
                                {formatCurrency(product.revenue)}
                              </Text>
                            </View>
                          </View>
                        </View>
                      </View>
                      {index < topProducts.length - 1 && (
                        <View style={styles.topProductDivider} />
                      )}
                    </View>
                  ))}
                </View>
              </Card>
            )}

            {/* Payment Methods */}
            {paymentMethods.length > 0 && (
              <Card style={styles.sectionCard} padding={16}>
                <View style={styles.sectionHeader}>
                  <MaterialCommunityIcons
                    name="credit-card-multiple"
                    size={20}
                    color={theme.commonColors.primary}
                  />
                  <Text style={styles.sectionTitle}>Metode Pembayaran</Text>
                </View>
                <View style={styles.paymentMethodsList}>
                  {paymentMethods.map((method, index) => {
                    const getPaymentIcon = () => {
                      switch (method.method) {
                        case 'cash':
                          return 'cash';
                        case 'transfer':
                          return 'bank-transfer';
                        case 'qris':
                          return 'qrcode';
                        case 'e_wallet':
                          return 'credit-card';
                        default:
                          return 'credit-card';
                      }
                    };
                    
                    const getPaymentLabel = () => {
                      switch (method.method) {
                        case 'cash':
                          return 'Tunai';
                        case 'transfer':
                          return 'Transfer';
                        case 'qris':
                          return 'QRIS';
                        case 'e_wallet':
                          return 'E-Wallet';
                        default:
                          return method.method;
                      }
                    };

                    return (
                      <View key={index}>
                        <View style={styles.paymentMethodItem}>
                          <View style={styles.paymentMethodLeft}>
                            <View style={styles.paymentMethodIconContainer}>
                              <MaterialCommunityIcons
                                name={getPaymentIcon()}
                                size={20}
                                color={theme.commonColors.primary}
                              />
                            </View>
                            <View style={styles.paymentMethodInfo}>
                              <Text style={styles.paymentMethodName}>
                                {getPaymentLabel()}
                              </Text>
                              <View style={styles.paymentMethodDetailsRow}>
                                <MaterialCommunityIcons
                                  name="receipt"
                                  size={12}
                                  color={theme.commonColors.textSecondary}
                                />
                                <Text style={styles.paymentMethodDetails}>
                                  {method.count} transaksi
                                </Text>
                              </View>
                            </View>
                          </View>
                          <Text style={styles.paymentMethodAmount}>
                            {formatCurrency(method.amount)}
                          </Text>
                        </View>
                        {index < paymentMethods.length - 1 && (
                          <View style={styles.paymentMethodDivider} />
                        )}
                      </View>
                    );
                  })}
                </View>
              </Card>
            )}
          </>
        ) : (
          <EmptyState
            variant="empty"
            title="Tidak Ada Data Laporan"
            description="Belum ada data laporan untuk periode yang dipilih."
            actionLabel="Refresh"
            onAction={handleRefresh}
          />
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.commonColors.bgPrimary,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: theme.spacing.base,
    paddingBottom: theme.spacing.xl,
  },
  periodSelector: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.lg,
    backgroundColor: theme.commonColors.white,
    padding: theme.spacing.xs,
    borderRadius: theme.borderRadius.lg,
    ...theme.shadows.sm,
  },
  periodButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.xs,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.commonColors.white,
    borderWidth: 1.5,
    borderColor: theme.commonColors.borderLight,
  },
  periodButtonActive: {
    backgroundColor: theme.commonColors.primary,
    borderColor: theme.commonColors.primary,
    ...theme.shadows.md,
  },
  periodButtonText: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.textSecondary,
  },
  periodButtonTextActive: {
    color: theme.commonColors.white,
    fontWeight: theme.fontWeights.bold,
  },
  summaryGrid: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.xl,
  },
  summaryCard: {
    flex: 1,
    minHeight: 110,
  },
  summaryCardContent: {
    flex: 1,
    padding: theme.spacing.md,
    justifyContent: 'flex-start',
  },
  summaryCardIconContainer: {
    width: 48,
    height: 48,
    borderRadius: theme.borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  revenueIconContainer: {
    backgroundColor: theme.colors.success[50],
  },
  transactionIconContainer: {
    backgroundColor: theme.colors.primary[50],
  },
  avgIconContainer: {
    backgroundColor: theme.colors.warning[50],
  },
  summaryCardTextContainer: {
    flex: 1,
    justifyContent: 'flex-start',
  },
  summaryCardLabel: {
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.textSecondary,
    marginBottom: theme.spacing.xs,
  },
  summaryCardValue: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.textPrimary,
    lineHeight: 20,
  },
  sectionCard: {
    marginBottom: theme.spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
    paddingBottom: theme.spacing.md,
    borderBottomWidth: 1.5,
    borderBottomColor: theme.commonColors.borderLight,
  },
  sectionTitle: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.textPrimary,
  },
  topProductsList: {
    marginTop: theme.spacing.xs,
  },
  topProductItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: theme.spacing.md,
    paddingHorizontal: 0,
  },
  topProductRank: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.gray[100],
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: theme.spacing.md,
    flexShrink: 0,
  },
  topProductRankTop3: {
    backgroundColor: theme.commonColors.primary,
    ...theme.shadows.sm,
  },
  topProductRankText: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.primary,
  },
  topProductRankTextTop3: {
    color: '#fff',
  },
  topProductInfo: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  topProductHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    marginBottom: theme.spacing.xs,
  },
  topProductName: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.textPrimary,
    flex: 1,
  },
  topProductDetailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    flexWrap: 'wrap',
  },
  topProductDetailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs / 2,
  },
  topProductDetails: {
    fontSize: theme.fontSizes.xs,
    color: theme.commonColors.textSecondary,
  },
  topProductRevenue: {
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.success,
  },
  topProductDivider: {
    height: 1,
    backgroundColor: theme.colors.gray[100],
    marginLeft: 56, // 40 (rank width) + 16 (margin)
    marginVertical: theme.spacing.xs,
  },
  paymentMethodsList: {
    marginTop: theme.spacing.xs,
  },
  paymentMethodItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.xs,
  },
  paymentMethodLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
    gap: theme.spacing.sm,
  },
  paymentMethodIconContainer: {
    width: 40,
    height: 40,
    borderRadius: theme.borderRadius.base,
    backgroundColor: theme.colors.primary[50],
    justifyContent: 'center',
    alignItems: 'center',
  },
  paymentMethodInfo: {
    flex: 1,
    minWidth: 0,
  },
  paymentMethodName: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.textPrimary,
    marginBottom: theme.spacing.xs / 2,
  },
  paymentMethodDetailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs / 2,
  },
  paymentMethodDetails: {
    fontSize: theme.fontSizes.xs,
    color: theme.commonColors.textSecondary,
  },
  paymentMethodAmount: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.success,
  },
  paymentMethodDivider: {
    height: 1,
    backgroundColor: theme.commonColors.borderLight,
    marginLeft: 64, // 40 (icon width) + 16 (gap) + 8 (padding)
  },
});

export default React.memo(ReportsScreen);


 