/**
 * Color constants based on web frontend color scheme
 * Referenced from: kasir-pos-frontend/tailwind.config.js
 */

export const colors = {
  primary: {
    // Biru/cyan terang untuk highlights (dari logo)
    50: '#E0F7FA',   // Very light cyan
    100: '#B2EBF2',  // Light cyan
    200: '#80DEEA',  // Lighter cyan
    300: '#4DD0E1',  // Cyan
    400: '#26C6DA',  // Medium cyan
    500: '#00C2E8',  // Base cyan (dari logo)
    600: '#00AEEF',  // Alternative cyan (dari logo)
    // Biru tua sebagai base (dari logo)
    700: '#1A5AAB',  // Base blue (dari logo)
    800: '#144FB3',  // Dark blue (dari logo)
    900: '#0F3A8C',  // Darker blue
    // Aliases for easier access
    base: '#1A5AAB',
    dark: '#144FB3',
    darker: '#0F3A8C',
    light: '#00C2E8',
    lighter: '#00AEEF',
    lightest: '#E0F7FA',
  },
  posGreen: {
    // Hijau untuk ikon/aksen POS (dari logo)
    50: '#E8F5E9',
    100: '#C8E6C9',
    200: '#A5D6A7',
    300: '#81C784',
    400: '#66BB6A',
    500: '#4BAE4F',  // Base (dari logo)
    600: '#55B55A',  // Light (dari logo)
    700: '#388E3C',
    800: '#2E7D32',
    900: '#1B5E20',
    // Aliases
    base: '#4BAE4F',
    light: '#55B55A',
    lighter: '#81C784',
    lightest: '#C8E6C9',
    dark: '#388E3C',
    darker: '#2E7D32',
  },
  success: {
    50: '#f0fdf4',
    100: '#dcfce7',
    200: '#bbf7d0',
    300: '#86efac',
    400: '#4ade80',
    500: '#22c55e',
    600: '#16a34a',
    700: '#15803d',
    800: '#166534',
    900: '#14532d',
  },
  danger: {
    50: '#fef2f2',
    100: '#fee2e2',
    200: '#fecaca',
    300: '#fca5a5',
    400: '#f87171',
    500: '#ef4444',
    600: '#dc2626',
    700: '#b91c1c',
    800: '#991b1b',
    900: '#7f1d1d',
  },
  warning: {
    50: '#fffbeb',
    100: '#fef3c7',
    200: '#fde68a',
    300: '#fcd34d',
    400: '#fbbf24',
    500: '#f59e0b',
    600: '#d97706',
    700: '#b45309',
    800: '#92400e',
    900: '#78350f',
  },
  orange: {
    50: '#fff7ed',
    100: '#ffedd5',
    200: '#fed7aa',
    300: '#fdba74',
    400: '#fb923c',
    500: '#f97316',
    600: '#ea580c',
    700: '#c2410c',
    800: '#9a3412',
    900: '#7c2d12',
  },
  gray: {
    50: '#f9fafb',
    100: '#f3f4f6',
    200: '#e5e7eb',
    300: '#d1d5db',
    400: '#9ca3af',
    500: '#6b7280',
    600: '#4b5563',
    700: '#374151',
    800: '#1f2937',
    900: '#111827',
  },
  purple: {
    50: '#faf5ff',
    100: '#f3e8ff',
    200: '#e9d5ff',
    300: '#d8b4fe',
    400: '#c084fc',
    500: '#a855f7',
    600: '#9333ea',
    700: '#7e22ce',
    800: '#6b21a8',
    900: '#581c87',
  },
  yellow: {
    50: '#fefce8',
    100: '#fef9c3',
    200: '#fef08a',
    300: '#fde047',
    400: '#facc15',
    500: '#eab308',
    600: '#ca8a04',
    700: '#a16207',
    800: '#854d0e',
    900: '#713f12',
  },
  indigo: {
    50: '#eef2ff',
    100: '#e0e7ff',
    200: '#c7d2fe',
    300: '#a5b4fc',
    400: '#818cf8',
    500: '#6366f1',
    600: '#4f46e5',
    700: '#4338ca',
    800: '#3730a3',
    900: '#312e81',
  },
};

// Commonly used colors
export const commonColors = {
  white: '#ffffff',
  black: '#000000',
  transparent: 'transparent',
  
  // Primary colors (most used) - menggunakan biru tua dari logo
  primary: colors.primary.base,  // #1A5AAB
  primaryDark: colors.primary.dark,  // #144FB3
  primaryLight: colors.primary.light,  // #00C2E8
  
  // POS Green untuk konteks POS
  posGreen: colors.posGreen.base,  // #4BAE4F
  posGreenLight: colors.posGreen.light,  // #55B55A
  
  // Success colors - gunakan posGreen untuk POS context, hijau standar untuk lainnya
  success: colors.success[600],
  successDark: colors.success[700],
  successLight: colors.success[400],
  
  // Danger colors
  danger: colors.danger[600],
  dangerDark: colors.danger[700],
  dangerLight: colors.danger[400],
  
  // Warning colors
  warning: colors.warning[600],
  warningDark: colors.warning[700],
  warningLight: colors.warning[400],
  
  // Text colors
  textPrimary: colors.gray[900],
  textSecondary: colors.gray[600],
  textTertiary: colors.gray[500],
  textMuted: colors.gray[400],
  
  // Background colors
  bgPrimary: colors.gray[50],
  bgSecondary: '#ffffff',
  bgTertiary: colors.gray[100],
  
  // Border colors
  borderLight: colors.gray[200],
  borderMedium: colors.gray[300],
  borderDark: colors.gray[400],
};

export default colors;

