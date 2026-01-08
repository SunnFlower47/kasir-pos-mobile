import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { apiService } from '../../services/api';
import { DashboardData } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import Card from '../../components/common/Card';
import ProfessionalHeader from '../../components/layout/ProfessionalHeader';
import ErrorState from '../../components/common/ErrorState';
import DashboardSkeleton from '../../components/dashboard/DashboardSkeleton';
import QuickActions from '../../components/dashboard/QuickActions';
import { theme } from '../../constants/theme';
import { useFocusRefresh } from '../../hooks/useFocusRefresh';
import cacheService from '../../services/cacheService';
import { useAuth } from '../../contexts/AuthContext';

const DashboardScreen = () => {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Get outlet ID from user
  const outletId = user?.outlet_id || user?.outlet?.id;

  const fetchDashboardData = useCallback(async () => {
    if (refreshing) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      // Filter dashboard data by outlet
      const params: any = {};
      if (outletId) {
        params.outlet_id = outletId;
      }

      const response = await apiService.getDashboard(params);

      if (response.success && response.data) {
        setData(response.data);
      } else {
        setData(null);
      }
    } catch (error: any) {
      console.error('Error fetching dashboard:', error);
      setData(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [outletId]);

  // Initial load on mount and when outlet changes
  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Auto-refresh on focus (with debounce & cache check)
  useFocusRefresh(
    () => {
      fetchDashboardData();
    },
    'dashboard',
    { debounceMs: 30000, skipIfCacheValid: true }
  );

  // Manual refresh (with cache invalidation)
  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    // Invalidate cache to force fresh data (per outlet)
    const cacheKey = outletId ? `dashboard_${outletId}` : 'dashboard';
    cacheService.invalidate(cacheKey).then(() => {
      fetchDashboardData();
    });
  }, [fetchDashboardData, outletId]);


  if (loading && !data) {
    return (
      <View style={styles.container}>
        <ProfessionalHeader
          title="Dashboard"
          icon="view-dashboard"
          showStatus={true}
          showUserInfo={true}
        />
        <ScrollView style={styles.scrollView}>
          <DashboardSkeleton />
        </ScrollView>
      </View>
    );
  }

  if (!data) {
    return (
      <View style={styles.container}>
        <ProfessionalHeader
          title="Dashboard"
          icon="view-dashboard"
          showStatus={true}
          showUserInfo={true}
        />
        <ErrorState
          message="Gagal memuat data dashboard. Silakan coba lagi."
          onRetry={handleRefresh}
        />
      </View>
    );
  }

  const revenueToday = data.transaction_stats?.net_revenue_today || data.transaction_stats?.revenue_today || 0;
  const revenueThisMonth = data.transaction_stats?.net_revenue_this_month || data.transaction_stats?.revenue_this_month || 0;

  return (
    <View style={styles.container}>
      <ProfessionalHeader
        title="Dashboard"
        icon="view-dashboard"
        showStatus={true}
        showUserInfo={true}
      />
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >

      {/* Hero Revenue Section */}
      <View style={styles.heroSection}>
        <Card style={styles.heroCard}>
          <View style={styles.heroContent}>
            <View style={styles.heroLeft}>
              <Text style={styles.heroLabel}>Pendapatan Hari Ini</Text>
              <Text style={styles.heroValue}>{formatCurrency(revenueToday)}</Text>
              <View style={styles.heroStats}>
                <View style={styles.heroStatItem}>
                  <MaterialCommunityIcons
                    name="receipt"
                    size={16}
                    color={theme.commonColors.textSecondary}
                  />
                  <Text style={styles.heroStatText}>
                    {data.transaction_stats?.transactions_today || 0} transaksi
                  </Text>
                </View>
              </View>
            </View>
            <View style={styles.heroIconContainer}>
              <MaterialCommunityIcons
                name="currency-usd"
                size={48}
                color={theme.commonColors.primary}
              />
            </View>
          </View>
        </Card>

        {/* Revenue Growth Indicator */}
        {data.revenue_growth !== undefined && (
          <View style={styles.growthBadge}>
            <MaterialCommunityIcons
              name={data.revenue_growth >= 0 ? 'trending-up' : 'trending-down'}
              size={16}
              color={data.revenue_growth >= 0 ? theme.commonColors.success : theme.commonColors.danger}
            />
            <Text
              style={[
                styles.growthBadgeText,
                {
                  color: data.revenue_growth >= 0 ? theme.commonColors.success : theme.commonColors.danger,
                },
              ]}
            >
              {data.revenue_growth >= 0 ? '+' : ''}
              {data.revenue_growth.toFixed(1)}% vs bulan lalu
            </Text>
          </View>
        )}
      </View>

      {/* Quick Actions */}
      <QuickActions />

      {/* Main Stats Grid */}
      <View style={styles.statsSection}>
        <Text style={styles.sectionTitle}>Ringkasan</Text>
        <View style={styles.statsGrid}>
          <Card style={[styles.statCard, styles.statCardPrimary]} variant="blue">
            <View style={styles.statCardContent}>
              <View style={styles.statIconContainer}>
                <MaterialCommunityIcons
                  name="calendar-month"
                  size={24}
                  color={theme.colors.primary[700]}
                />
              </View>
              <View style={styles.statTextContainer}>
                <Text style={styles.statLabel}>Pendapatan Bulan Ini</Text>
                <Text 
                  style={styles.statValue}
                  numberOfLines={1}
                  adjustsFontSizeToFit={true}
                  minimumFontScale={0.7}
                >
                  {formatCurrency(revenueThisMonth)}
                </Text>
                <Text style={styles.statSubtitle}>
                  {data.transaction_stats?.transactions_this_month || 0} transaksi
                </Text>
              </View>
            </View>
          </Card>

          <Card style={[styles.statCard, styles.statCardSuccess]} variant="green">
            <View style={styles.statCardContent}>
              <View style={styles.statIconContainer}>
                <MaterialCommunityIcons
                  name="package-variant"
                  size={24}
                  color={theme.commonColors.posGreen}
                />
              </View>
              <View style={styles.statTextContainer}>
                <Text style={styles.statLabel}>Total Produk</Text>
                <Text style={styles.statValue}>{data.stats?.total_products || 0}</Text>
                <Text style={styles.statSubtitle}>produk aktif</Text>
              </View>
            </View>
          </Card>

          <Card style={[styles.statCard, styles.statCardWarning]} variant="yellow">
            <View style={styles.statCardContent}>
              <View style={styles.statIconContainer}>
                <MaterialCommunityIcons
                  name="alert"
                  size={24}
                  color={theme.colors.warning[600]}
                />
              </View>
              <View style={styles.statTextContainer}>
                <Text style={styles.statLabel}>Stok Alert</Text>
                <Text style={[styles.statValue, styles.alertValue]}>
                  {data.stock_alerts?.total_alerts || 0}
                </Text>
                <Text style={styles.statSubtitle}>perlu perhatian</Text>
              </View>
            </View>
          </Card>

          <Card style={[styles.statCard, styles.statCardInfo]} variant="purple">
            <View style={styles.statCardContent}>
              <View style={styles.statIconContainer}>
                <MaterialCommunityIcons
                  name="store"
                  size={24}
                  color={theme.colors.purple[600]}
                />
              </View>
              <View style={styles.statTextContainer}>
                <Text style={styles.statLabel}>Total Outlets</Text>
                <Text style={styles.statValue}>{data.stats?.total_outlets || 0}</Text>
                <Text style={styles.statSubtitle}>outlet aktif</Text>
              </View>
            </View>
          </Card>
        </View>
      </View>

      {/* Secondary Stats Row */}
      <View style={styles.secondaryStatsSection}>
        <Card style={styles.secondaryStatsCard}>
          <View style={styles.secondaryStatsGrid}>
            <View style={styles.secondaryStatItem}>
              <MaterialCommunityIcons
                name="account-group"
                size={20}
                color={theme.commonColors.textSecondary}
              />
              <Text style={styles.secondaryStatValue}>{data.stats?.total_customers || 0}</Text>
              <Text style={styles.secondaryStatLabel}>Pelanggan</Text>
            </View>
            <View style={styles.secondaryStatDivider} />
            <View style={styles.secondaryStatItem}>
              <MaterialCommunityIcons
                name="cart"
                size={20}
                color={theme.commonColors.textSecondary}
              />
              <Text style={styles.secondaryStatValue}>
                {data.transaction_stats?.transactions_this_month || 0}
              </Text>
              <Text style={styles.secondaryStatLabel}>Transaksi</Text>
            </View>
            <View style={styles.secondaryStatDivider} />
            <View style={styles.secondaryStatItem}>
              <MaterialCommunityIcons
                name="truck-delivery"
                size={20}
                color={theme.commonColors.textSecondary}
              />
              <Text style={styles.secondaryStatValue}>{data.stats?.total_suppliers || 0}</Text>
              <Text style={styles.secondaryStatLabel}>Supplier</Text>
            </View>
          </View>
        </Card>
      </View>

      {/* Stock Alerts */}
      {(data.stock_alerts?.total_alerts || 0) > 0 && (
        <View style={styles.alertsSection}>
          <Card style={styles.alertsCard}>
            <View style={styles.alertsHeader}>
              <MaterialCommunityIcons
                name="alert-circle"
                size={24}
                color={theme.colors.warning[600]}
              />
              <Text style={styles.alertsTitle}>Stock Alerts</Text>
            </View>
            <View style={styles.alertsContent}>
              {(data.stock_alerts?.low_stock_count || 0) > 0 && (
                <View style={styles.alertRow}>
                  <View style={styles.alertRowLeft}>
                    <View style={[styles.alertDot, styles.alertDotWarning]} />
                    <Text style={styles.alertLabel}>Stok Menipis</Text>
                  </View>
                  <Text style={styles.alertCount}>
                    {data.stock_alerts.low_stock_count} produk
                  </Text>
                </View>
              )}
              {(data.stock_alerts?.out_of_stock_count || 0) > 0 && (
                <View style={styles.alertRow}>
                  <View style={styles.alertRowLeft}>
                    <View style={[styles.alertDot, styles.alertDotCritical]} />
                    <Text style={[styles.alertLabel, styles.alertLabelCritical]}>
                      Stok Habis
                    </Text>
                  </View>
                  <Text style={[styles.alertCount, styles.alertCountCritical]}>
                    {data.stock_alerts.out_of_stock_count} produk
                  </Text>
                </View>
              )}
            </View>
          </Card>
        </View>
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
  scrollView: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 14,
    color: '#6b7280',
  },
  errorText: {
    fontSize: 16,
    color: '#6b7280',
    marginBottom: 16,
    textAlign: 'center',
  },
  retryButton: {
    backgroundColor: '#2563eb',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  // Hero Section
  heroSection: {
    paddingHorizontal: theme.spacing.base,
    paddingTop: theme.spacing.base,
    paddingBottom: theme.spacing.sm,
  },
  heroCard: {
    backgroundColor: theme.commonColors.primary,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
    ...theme.shadows.lg,
  },
  heroContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroLeft: {
    flex: 1,
  },
  heroLabel: {
    fontSize: theme.fontSizes.sm,
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: theme.spacing.xs,
    fontWeight: theme.fontWeights.medium,
  },
  heroValue: {
    fontSize: 32,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.white,
    marginBottom: theme.spacing.sm,
  },
  heroStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  heroStatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  heroStatText: {
    fontSize: theme.fontSizes.sm,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  heroIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  growthBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginTop: theme.spacing.sm,
    marginLeft: theme.spacing.base,
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs / 2,
    backgroundColor: theme.colors.gray[100],
    borderRadius: theme.borderRadius.full,
  },
  growthBadgeText: {
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.medium,
  },
  // Stats Section
  statsSection: {
    paddingTop: theme.spacing.md,
    paddingHorizontal: theme.spacing.base,
    paddingBottom: theme.spacing.sm,
  },
  sectionTitle: {
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.textPrimary,
    marginBottom: theme.spacing.md,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  statCard: {
    width: '48%',
    padding: theme.spacing.md,
    marginBottom: 0,
  },
  statCardPrimary: {
    backgroundColor: theme.colors.primary[50],
    borderColor: theme.colors.primary[200],
  },
  statCardSuccess: {
    backgroundColor: theme.colors.posGreen.lightest,
    borderColor: theme.colors.posGreen.lighter,
  },
  statCardWarning: {
    backgroundColor: theme.colors.warning[50],
    borderColor: theme.colors.warning[200],
  },
  statCardInfo: {
    backgroundColor: theme.colors.purple[50],
    borderColor: theme.colors.purple[200],
  },
  statCardContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  statIconContainer: {
    width: 48,
    height: 48,
    borderRadius: theme.borderRadius.base,
    backgroundColor: theme.commonColors.white,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: theme.spacing.sm,
    ...theme.shadows.sm,
  },
  statTextContainer: {
    flex: 1,
    minWidth: 0,
    flexShrink: 1,
  },
  statLabel: {
    fontSize: theme.fontSizes.xs,
    color: theme.commonColors.textSecondary,
    marginBottom: theme.spacing.xs,
    fontWeight: theme.fontWeights.medium,
  },
  statValue: {
    fontSize: theme.fontSizes.xl,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.textPrimary,
    marginBottom: theme.spacing.xs / 2,
    flexShrink: 1,
  },
  alertValue: {
    color: theme.colors.danger[600],
  },
  statSubtitle: {
    fontSize: theme.fontSizes.xs,
    color: theme.commonColors.textSecondary,
  },
  // Secondary Stats
  secondaryStatsSection: {
    paddingHorizontal: theme.spacing.base,
    paddingBottom: theme.spacing.base,
  },
  secondaryStatsCard: {
    padding: theme.spacing.md,
  },
  secondaryStatsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  secondaryStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  secondaryStatDivider: {
    width: 1,
    height: 40,
    backgroundColor: theme.commonColors.borderLight,
  },
  secondaryStatValue: {
    fontSize: theme.fontSizes.xl,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.textPrimary,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.xs / 2,
  },
  secondaryStatLabel: {
    fontSize: theme.fontSizes.xs,
    color: theme.commonColors.textSecondary,
  },
  alertsSection: {
    paddingHorizontal: theme.spacing.base,
    paddingBottom: theme.spacing.base,
  },
  alertsCard: {
    padding: theme.spacing.md,
    backgroundColor: theme.colors.warning[50],
    borderColor: theme.colors.warning[200],
    borderWidth: 1,
  },
  alertsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  alertsTitle: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.semibold,
    color: theme.colors.warning[800],
  },
  alertsContent: {
    gap: theme.spacing.sm,
  },
  alertRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: theme.spacing.xs,
  },
  alertRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  alertDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  alertDotWarning: {
    backgroundColor: theme.colors.warning[600],
  },
  alertDotCritical: {
    backgroundColor: theme.colors.danger[600],
  },
  alertLabel: {
    fontSize: theme.fontSizes.sm,
    color: theme.colors.warning[800],
    fontWeight: theme.fontWeights.medium,
  },
  alertLabelCritical: {
    color: theme.colors.danger[700],
  },
  alertCount: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold,
    color: theme.colors.warning[700],
  },
  alertCountCritical: {
    color: theme.colors.danger[600],
  },
});

export default DashboardScreen;
