/**
 * Theme configuration
 * Centralized theme settings for the mobile app
 */

import { colors, commonColors } from './colors';
import { fontSizes, fontWeights, textStyles } from './typography';

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 24,
  xl: 32,
  '2xl': 48,
  '3xl': 64,
};

export const borderRadius = {
  none: 0,
  sm: 4,
  base: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 9999,
};

export const shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  base: {
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  xl: {
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 12,
    },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 12,
  },
};

// Component-specific theme
export const componentTheme = {
  // Card variants
  cardColors: {
    blue: {
      bg: colors.primary[50],  // Light cyan background
      border: colors.primary[200],  // Lighter cyan border
      icon: colors.primary.base,  // Biru tua (#1A5AAB)
      text: colors.primary.base,
    },
    green: {
      bg: colors.success[50],
      border: colors.success[200],
      icon: colors.success[600],
      text: colors.success[600],
    },
    posGreen: {
      bg: colors.posGreen.lightest,  // Light green background
      border: colors.posGreen.lighter,  // Lighter green border
      icon: colors.posGreen.base,  // #4BAE4F
      text: colors.posGreen.base,
    },
    purple: {
      bg: colors.purple[50],
      border: colors.purple[200],
      icon: colors.purple[600],
      text: colors.purple[600],
    },
    red: {
      bg: colors.danger[50],
      border: colors.danger[200],
      icon: colors.danger[600],
      text: colors.danger[600],
    },
    yellow: {
      bg: colors.yellow[50],
      border: colors.yellow[200],
      icon: colors.yellow[600],
      text: colors.yellow[600],
    },
    indigo: {
      bg: colors.indigo[50],
      border: colors.indigo[200],
      icon: colors.indigo[600],
      text: colors.indigo[600],
    },
  },
};

export const theme = {
  colors,
  commonColors,
  spacing,
  borderRadius,
  shadows,
  fontSizes,
  fontWeights,
  textStyles,
  componentTheme,
};

export default theme;

