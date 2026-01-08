import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import LottieView from 'lottie-react-native';
import { theme } from '../../constants/theme';

interface LoadingSpinnerProps {
  size?: number;
  message?: string;
  color?: string;
}

const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ 
  size = 100,
  message,
  color,
}) => {
  return (
    <View style={styles.container}>
      <LottieView
        source={require('../../../assets/Loading spiner.json')}
        autoPlay
        loop
        style={{ width: size, height: size }}
        colorFilters={
          color
            ? [
                {
                  keypath: 'Shape Layer 1',
                  color: color,
                },
              ]
            : undefined
        }
      />
      {message && (
        <Text style={[styles.message, color && { color }]}>
          {message}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing.lg,
  },
  message: {
    marginTop: theme.spacing.md,
    fontSize: theme.fontSizes.sm,
    color: theme.commonColors.textSecondary,
    textAlign: 'center',
  },
});

export default LoadingSpinner;

