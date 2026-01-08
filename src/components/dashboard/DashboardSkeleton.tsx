import React from 'react';
import { View, StyleSheet } from 'react-native';
import Skeleton from '../common/Skeleton';
import { theme } from '../../constants/theme';
import Card from '../common/Card';

const DashboardSkeleton = () => {
  return (
    <View style={styles.container}>
      {/* Hero Section Skeleton */}
      <View style={styles.heroSection}>
        <Card style={styles.heroCard}>
          <View style={styles.heroContent}>
            <View style={styles.heroLeft}>
              <Skeleton width="50%" height={14} style={styles.heroLabel} />
              <Skeleton width="80%" height={32} style={styles.heroValue} />
              <View style={styles.heroStats}>
                <Skeleton width="40%" height={14} />
              </View>
            </View>
            <Skeleton width={80} height={80} style={styles.heroIcon} />
          </View>
        </Card>
      </View>

      {/* Quick Actions Skeleton */}
      <View style={styles.quickActionsSection}>
        <Skeleton width="25%" height={18} style={styles.quickActionsTitle} />
        <View style={styles.quickActionsGrid}>
          {[1, 2, 3].map((index) => (
            <Card key={index} style={styles.quickActionCard}>
              <Skeleton width={56} height={56} style={styles.quickActionIcon} />
              <Skeleton width="80%" height={14} style={styles.quickActionTitle} />
              <Skeleton width="90%" height={12} style={styles.quickActionDescription} />
            </Card>
          ))}
        </View>
      </View>

      {/* Stats Section Title Skeleton */}
      <View style={styles.statsSection}>
        <Skeleton width="30%" height={18} style={styles.sectionTitle} />

        {/* Stats Grid Skeleton */}
        <View style={styles.statsGrid}>
          {[1, 2, 3, 4].map((index) => (
            <Card key={index} style={styles.statCard}>
              <View style={styles.statCardContent}>
                <Skeleton width={48} height={48} style={styles.statIcon} />
                <View style={styles.statTextContainer}>
                  <Skeleton width="70%" height={12} style={styles.statLabel} />
                  <Skeleton width="90%" height={20} style={styles.statValue} />
                  <Skeleton width="60%" height={10} style={styles.statSubtitle} />
                </View>
              </View>
            </Card>
          ))}
        </View>
      </View>

      {/* Secondary Stats Skeleton */}
      <View style={styles.secondaryStatsSection}>
        <Card style={styles.secondaryStatsCard}>
          <View style={styles.secondaryStatsGrid}>
            {[1, 2, 3].map((index) => (
              <React.Fragment key={index}>
                <View style={styles.secondaryStatItem}>
                  <Skeleton width={20} height={20} style={styles.secondaryIcon} />
                  <Skeleton width="60%" height={20} style={styles.secondaryValue} />
                  <Skeleton width="50%" height={12} style={styles.secondaryLabel} />
                </View>
                {index < 3 && <View style={styles.secondaryStatDivider} />}
              </React.Fragment>
            ))}
          </View>
        </Card>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.commonColors.bgPrimary,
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
    marginBottom: theme.spacing.xs,
    borderRadius: theme.borderRadius.sm,
  },
  heroValue: {
    marginBottom: theme.spacing.sm,
    borderRadius: theme.borderRadius.sm,
  },
  heroStats: {
    marginTop: theme.spacing.xs,
  },
  heroIcon: {
    borderRadius: 40,
  },
  // Quick Actions
  quickActionsSection: {
    paddingHorizontal: theme.spacing.base,
    paddingTop: theme.spacing.base,
    paddingBottom: theme.spacing.md,
  },
  quickActionsTitle: {
    marginBottom: theme.spacing.md,
    borderRadius: theme.borderRadius.sm,
  },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  quickActionCard: {
    width: '31%',
    alignItems: 'center',
    padding: theme.spacing.md,
    height: 150,
  },
  quickActionIcon: {
    borderRadius: theme.borderRadius.full,
    marginBottom: theme.spacing.sm,
  },
  quickActionTitle: {
    marginBottom: theme.spacing.xs,
    borderRadius: theme.borderRadius.sm,
  },
  quickActionDescription: {
    borderRadius: theme.borderRadius.sm,
  },
  // Stats Section
  statsSection: {
    paddingTop: theme.spacing.md,
    paddingHorizontal: theme.spacing.base,
    paddingBottom: theme.spacing.sm,
  },
  sectionTitle: {
    marginBottom: theme.spacing.md,
    borderRadius: theme.borderRadius.sm,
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
  },
  statCardContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  statIcon: {
    borderRadius: theme.borderRadius.base,
    marginRight: theme.spacing.sm,
  },
  statTextContainer: {
    flex: 1,
    minWidth: 0,
  },
  statLabel: {
    marginBottom: theme.spacing.xs,
    borderRadius: theme.borderRadius.sm,
  },
  statValue: {
    marginBottom: theme.spacing.xs / 2,
    borderRadius: theme.borderRadius.sm,
  },
  statSubtitle: {
    borderRadius: theme.borderRadius.sm,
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
  secondaryIcon: {
    borderRadius: theme.borderRadius.sm,
    marginBottom: theme.spacing.xs,
  },
  secondaryValue: {
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.xs / 2,
    borderRadius: theme.borderRadius.sm,
  },
  secondaryLabel: {
    borderRadius: theme.borderRadius.sm,
  },
});

export default DashboardSkeleton;


