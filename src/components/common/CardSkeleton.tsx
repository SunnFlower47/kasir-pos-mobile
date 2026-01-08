import React from 'react';
import { View, StyleSheet } from 'react-native';
import Skeleton from './Skeleton';
import { theme } from '../../constants/theme';

interface CardSkeletonProps {
  count?: number;
}

const CardSkeleton: React.FC<CardSkeletonProps> = ({ count = 1 }) => {
  return (
    <>
      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={styles.card}>
          <Skeleton width="60%" height={16} style={styles.title} />
          <Skeleton width="40%" height={12} style={styles.subtitle} />
          <View style={styles.content}>
            <Skeleton width="100%" height={14} style={styles.line} />
            <Skeleton width="80%" height={14} style={styles.line} />
            <Skeleton width="90%" height={14} style={styles.line} />
          </View>
        </View>
      ))}
    </>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: theme.borderRadius.base,
    padding: theme.spacing.base,
    marginBottom: theme.spacing.base,
    borderWidth: 1,
    borderColor: theme.commonColors.borderLight,
    ...theme.shadows.base,
  },
  title: {
    marginBottom: theme.spacing.sm,
  },
  subtitle: {
    marginBottom: theme.spacing.md,
  },
  content: {
    marginTop: theme.spacing.sm,
  },
  line: {
    marginBottom: theme.spacing.xs,
  },
});

export default CardSkeleton;

