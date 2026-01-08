import React from 'react';
import { View, Text, StyleSheet, Image, ImageSourcePropType } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import LottieView from 'lottie-react-native';
import { theme } from '../../constants/theme';
import Button from './Button';

type EmptyStateVariant = 'empty' | 'error' | 'no-network';

interface EmptyStateProps {
  variant?: EmptyStateVariant;
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: keyof typeof MaterialCommunityIcons.glyphMap;
  illustration?: ImageSourcePropType;
  showLottie?: boolean;
  lottieSource?: any;
}

const EmptyState: React.FC<EmptyStateProps> = ({
  variant = 'empty',
  title,
  description,
  actionLabel,
  onAction,
  icon,
  illustration,
  showLottie = false,
  lottieSource,
}) => {
  const getVariantConfig = () => {
    switch (variant) {
      case 'error':
        return {
          icon: icon || 'alert-circle-outline',
          iconColor: theme.colors.danger[600],
          bgColor: theme.colors.danger[50],
          defaultTitle: 'Terjadi Kesalahan',
          defaultDescription: 'Maaf, terjadi kesalahan saat memuat data. Silakan coba lagi.',
        };
      case 'no-network':
        return {
          icon: icon || 'wifi-off',
          iconColor: theme.colors.warning[600],
          bgColor: theme.colors.warning[50],
          defaultTitle: 'Tidak Ada Koneksi',
          defaultDescription: 'Periksa koneksi internet Anda dan coba lagi.',
        };
      default:
        return {
          icon: icon || 'inbox-outline',
          iconColor: theme.colors.gray[400],
          bgColor: theme.colors.gray[50],
          defaultTitle: 'Tidak Ada Data',
          defaultDescription: 'Belum ada data yang tersedia.',
        };
    }
  };

  const config = getVariantConfig();

  // Determine what to render in the visual area
  const renderVisual = () => {
    if (showLottie && lottieSource) {
      return (
        <LottieView
          source={lottieSource}
          autoPlay
          loop
          style={styles.lottie}
        />
      );
    }
    
    if (illustration) {
      return (
        <Image
          source={illustration}
          style={styles.illustration}
          resizeMode="contain"
        />
      );
    }

    // Default to Lottie Empty Box if no custom visual provided
    if (variant === 'empty') {
      return (
        <LottieView
          source={require('../../../assets/Empty Box.json')}
          autoPlay
          loop
          style={styles.lottie}
        />
      );
    }

    // Fallback to icon
    return (
      <View style={[styles.iconContainer, { backgroundColor: config.bgColor }]}>
        <MaterialCommunityIcons
          name={config.icon}
          size={64}
          color={config.iconColor}
        />
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {renderVisual()}
      <Text style={styles.title}>{title || config.defaultTitle}</Text>
      <Text style={styles.description}>
        {description || config.defaultDescription}
      </Text>
      {onAction && actionLabel && (
        <View style={styles.actionContainer}>
          <Button
            title={actionLabel}
            onPress={onAction}
            variant={variant === 'error' ? 'danger' : 'primary'}
          />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.xl,
  },
  iconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.spacing.base,
  },
  title: {
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.textPrimary,
    marginBottom: theme.spacing.sm,
    textAlign: 'center',
  },
  description: {
    fontSize: theme.fontSizes.base,
    color: theme.commonColors.textSecondary,
    textAlign: 'center',
    marginBottom: theme.spacing.base,
    lineHeight: 20,
  },
  actionContainer: {
    marginTop: theme.spacing.md,
    minWidth: 200,
  },
  lottie: {
    width: 150,
    height: 150,
    marginBottom: theme.spacing.base,
  },
  illustration: {
    width: 200,
    height: 200,
    marginBottom: theme.spacing.base,
  },
});

export default EmptyState;


