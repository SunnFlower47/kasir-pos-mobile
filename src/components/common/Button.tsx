import React, { useRef } from 'react';
import { TouchableOpacity, Text, StyleSheet, ViewStyle, TextStyle, View, Animated } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { theme } from '../../constants/theme';
import LoadingSpinner from './LoadingSpinner';

type ButtonVariant = 'primary' | 'secondary' | 'success' | 'danger' | 'warning';

interface ButtonProps {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: ButtonVariant;
  style?: ViewStyle;
  textStyle?: TextStyle;
  icon?: keyof typeof MaterialCommunityIcons.glyphMap;
  iconPosition?: 'left' | 'right';
}

const ButtonComponent: React.FC<ButtonProps> = ({
  title,
  onPress,
  loading = false,
  disabled = false,
  variant = 'primary',
  style,
  textStyle,
  icon,
  iconPosition = 'left',
}) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.98,
      useNativeDriver: true,
      friction: 3,
      tension: 40,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      friction: 3,
      tension: 40,
    }).start();
  };

  const getVariantStyles = () => {
    switch (variant) {
      case 'primary':
        return {
          backgroundColor: theme.commonColors.primary,  // Biru tua #1A5AAB
          textColor: '#fff',
        };
      case 'secondary':
        return {
          backgroundColor: theme.colors.gray[600],
          textColor: '#fff',
        };
      case 'success':
        return {
          backgroundColor: theme.commonColors.success,
          textColor: '#fff',
        };
      case 'danger':
        return {
          backgroundColor: theme.commonColors.danger,
          textColor: '#fff',
        };
      case 'warning':
        return {
          backgroundColor: theme.colors.warning[600],
          textColor: '#fff',
        };
      default:
        return {
          backgroundColor: theme.commonColors.primary,
          textColor: '#fff',
        };
    }
  };

  const variantStyles = getVariantStyles();
  const isDisabled = disabled || loading;

  const renderIcon = () => {
    if (!icon || loading) return null;
    return (
      <MaterialCommunityIcons 
        name={icon} 
        size={20} 
        color={variantStyles.textColor}
        style={iconPosition === 'left' ? { marginRight: 8 } : { marginLeft: 8 }}
      />
    );
  };

  return (
    <Animated.View
      style={[
        { transform: [{ scale: scaleAnim }] },
      ]}
    >
      <TouchableOpacity
        style={[
          styles.button,
          { backgroundColor: variantStyles.backgroundColor },
          isDisabled && styles.buttonDisabled,
          style,
        ]}
        onPress={onPress}
        disabled={isDisabled}
        activeOpacity={0.7}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
      >
        {loading ? (
          <LoadingSpinner size={24} color={variantStyles.textColor} />
        ) : (
          <View style={styles.buttonContent}>
            {iconPosition === 'left' && renderIcon()}
            <Text style={[styles.buttonText, { color: variantStyles.textColor }, textStyle]}>
              {title}
            </Text>
            {iconPosition === 'right' && renderIcon()}
          </View>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
};

const Button = React.memo(ButtonComponent);
Button.displayName = 'Button';

const styles = StyleSheet.create({
  button: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: theme.borderRadius.base,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    ...theme.shadows.md,  // Better shadow
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.semibold,
  },
});

export default Button;
