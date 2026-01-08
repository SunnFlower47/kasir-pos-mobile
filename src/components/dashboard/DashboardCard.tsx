import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { theme } from '../../constants/theme';
import LoadingSpinner from '../common/LoadingSpinner';

type CardVariant = 'blue' | 'green' | 'purple' | 'red' | 'yellow' | 'indigo';

interface DashboardCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  variant?: CardVariant;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  onPress?: () => void;
  loading?: boolean;
}

const DashboardCard: React.FC<DashboardCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  variant = 'blue',
  trend,
  onPress,
  loading = false,
}) => {
  const cardColors = theme.componentTheme.cardColors[variant];

  const formatValue = (val: string | number): string => {
    if (typeof val === 'number') {
      if (val > 999999) {
        return `${(val / 1000000).toFixed(1)}M`;
      } else if (val > 999) {
        return `${(val / 1000).toFixed(1)}K`;
      }
      return val.toString();
    }
    return val;
  };

  const CardContent = () => (
    <View style={[styles.card, { backgroundColor: cardColors.bg, borderColor: cardColors.border }]}>
      <View style={styles.cardContent}>
        <View style={[styles.iconContainer, { backgroundColor: cardColors.icon + '20' }]}>
          <MaterialCommunityIcons name={icon} size={24} color={cardColors.icon} />
        </View>
        <View style={styles.textContainer}>
          <Text style={[styles.title, { color: cardColors.text }]} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.value} numberOfLines={1}>
            {formatValue(value)}
          </Text>
          {subtitle && (
            <Text style={[styles.subtitle, { color: cardColors.text }]} numberOfLines={1}>
              {subtitle}
            </Text>
          )}
          {trend && (
            <View style={styles.trendContainer}>
              <MaterialCommunityIcons
                name={trend.isPositive ? 'trending-up' : 'trending-down'}
                size={14}
                color={trend.isPositive ? theme.commonColors.success : theme.commonColors.danger}
              />
              <Text
                style={[
                  styles.trendText,
                  {
                    color: trend.isPositive ? theme.commonColors.success : theme.commonColors.danger,
                  },
                ]}
              >
                {Math.abs(trend.value).toFixed(1)}%
              </Text>
            </View>
          )}
        </View>
      </View>
      {loading && (
        <View style={styles.loadingOverlay}>
          <LoadingSpinner size={24} color={cardColors.icon} />
        </View>
      )}
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.7} disabled={loading}>
        <CardContent />
      </TouchableOpacity>
    );
  }

  return <CardContent />;
};

const styles = StyleSheet.create({
  card: {
    borderRadius: theme.borderRadius.base,
    padding: theme.spacing.base,
    borderWidth: 1,
    ...theme.shadows.base,
    overflow: 'hidden',
    position: 'relative',
  },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: theme.borderRadius.base,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: theme.spacing.sm,
  },
  textContainer: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.medium,
    marginBottom: 4,
  },
  value: {
    fontSize: theme.fontSizes.xl,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.textPrimary,
    marginBottom: 2,
  },
  subtitle: {
    fontSize: theme.fontSizes.xs,
    marginTop: 2,
  },
  trendContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 4,
  },
  trendText: {
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.medium,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: theme.borderRadius.base,
  },
});

export default DashboardCard;


