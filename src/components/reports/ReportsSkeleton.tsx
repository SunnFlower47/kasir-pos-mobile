import React from 'react';
import { View, StyleSheet } from 'react-native';
import Skeleton from '../common/Skeleton';
import { theme } from '../../constants/theme';
import Card from '../common/Card';

const ReportsSkeleton = () => {
  return (
    <View style={styles.container}>
      {/* Period Selector Skeleton */}
      <View style={styles.periodSelector}>
        {[1, 2, 3].map((index) => (
          <View key={index} style={styles.periodButton}>
            <Skeleton width={18} height={18} style={styles.periodIcon} />
            <Skeleton width="60%" height={14} style={styles.periodText} />
          </View>
        ))}
      </View>

      {/* Summary Cards Skeleton */}
      <View style={styles.summaryGrid}>
        {[1, 2, 3].map((index) => (
          <Card key={index} style={styles.summaryCard}>
            <View style={styles.summaryCardContent}>
              <Skeleton width={48} height={48} style={styles.summaryIcon} />
              <View style={styles.summaryTextContainer}>
                <Skeleton width="70%" height={12} style={styles.summaryLabel} />
                <Skeleton width="90%" height={16} style={styles.summaryValue} />
              </View>
            </View>
          </Card>
        ))}
      </View>

      {/* Top Products Section Skeleton */}
      <Card style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Skeleton width={20} height={20} style={styles.sectionIcon} />
          <Skeleton width="50%" height={16} style={styles.sectionTitle} />
        </View>
        <View style={styles.topProductsList}>
          {[1, 2, 3, 4, 5].map((index) => (
            <React.Fragment key={index}>
              <View style={styles.topProductItem}>
                <Skeleton width={40} height={40} style={styles.topProductRank} />
                <View style={styles.topProductInfo}>
                  <Skeleton width="80%" height={14} style={styles.topProductName} />
                  <View style={styles.topProductDetailsRow}>
                    <Skeleton width="40%" height={12} style={styles.topProductDetail} />
                    <Skeleton width="35%" height={12} style={styles.topProductDetail} />
                  </View>
                </View>
              </View>
              {index < 5 && <View style={styles.topProductDivider} />}
            </React.Fragment>
          ))}
        </View>
      </Card>

      {/* Payment Methods Section Skeleton */}
      <Card style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Skeleton width={20} height={20} style={styles.sectionIcon} />
          <Skeleton width="45%" height={16} style={styles.sectionTitle} />
        </View>
        <View style={styles.paymentMethodsList}>
          {[1, 2, 3].map((index) => (
            <React.Fragment key={index}>
              <View style={styles.paymentMethodItem}>
                <View style={styles.paymentMethodLeft}>
                  <Skeleton width={40} height={40} style={styles.paymentMethodIcon} />
                  <View style={styles.paymentMethodInfo}>
                    <Skeleton width="60%" height={14} style={styles.paymentMethodName} />
                    <Skeleton width="50%" height={12} style={styles.paymentMethodDetail} />
                  </View>
                </View>
                <Skeleton width="35%" height={14} style={styles.paymentMethodAmount} />
              </View>
              {index < 3 && <View style={styles.paymentMethodDivider} />}
            </React.Fragment>
          ))}
        </View>
      </Card>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: theme.spacing.base,
    paddingBottom: theme.spacing.xl,
  },
  // Period Selector
  periodSelector: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.lg,
    backgroundColor: theme.commonColors.white,
    padding: theme.spacing.xs,
    borderRadius: theme.borderRadius.lg,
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
  },
  periodIcon: {
    borderRadius: theme.borderRadius.sm,
  },
  periodText: {
    borderRadius: theme.borderRadius.sm,
  },
  // Summary Cards
  summaryGrid: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.xl,
  },
  summaryCard: {
    flex: 1,
    minHeight: 110,
    padding: theme.spacing.md,
  },
  summaryCardContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  summaryIcon: {
    borderRadius: theme.borderRadius.md,
    marginRight: theme.spacing.sm,
  },
  summaryTextContainer: {
    flex: 1,
    minWidth: 0,
  },
  summaryLabel: {
    marginBottom: theme.spacing.xs,
    borderRadius: theme.borderRadius.sm,
  },
  summaryValue: {
    borderRadius: theme.borderRadius.sm,
  },
  // Section Card
  sectionCard: {
    marginBottom: theme.spacing.lg,
    padding: theme.spacing.base,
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
  sectionIcon: {
    borderRadius: theme.borderRadius.sm,
  },
  sectionTitle: {
    borderRadius: theme.borderRadius.sm,
  },
  // Top Products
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
    borderRadius: 20,
    marginRight: theme.spacing.md,
    flexShrink: 0,
  },
  topProductInfo: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  topProductName: {
    marginBottom: theme.spacing.xs,
    borderRadius: theme.borderRadius.sm,
  },
  topProductDetailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    flexWrap: 'wrap',
  },
  topProductDetail: {
    borderRadius: theme.borderRadius.sm,
  },
  topProductDivider: {
    height: 1,
    backgroundColor: theme.colors.gray[100],
    marginLeft: 56,
    marginVertical: theme.spacing.xs,
  },
  // Payment Methods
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
  paymentMethodIcon: {
    borderRadius: theme.borderRadius.base,
    flexShrink: 0,
  },
  paymentMethodInfo: {
    flex: 1,
    minWidth: 0,
  },
  paymentMethodName: {
    marginBottom: theme.spacing.xs / 2,
    borderRadius: theme.borderRadius.sm,
  },
  paymentMethodDetail: {
    borderRadius: theme.borderRadius.sm,
  },
  paymentMethodAmount: {
    borderRadius: theme.borderRadius.sm,
  },
  paymentMethodDivider: {
    height: 1,
    backgroundColor: theme.commonColors.borderLight,
    marginLeft: 64,
  },
});

export default ReportsSkeleton;

