import React from 'react';
import { View, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { theme } from '../../constants/theme';

type CardVariant = 'default' | 'blue' | 'green' | 'purple' | 'red' | 'yellow' | 'indigo';

interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  variant?: CardVariant;
  padding?: number;
}

const CardComponent: React.FC<CardProps> = ({ 
  children, 
  style, 
  variant = 'default',
  padding = 16,
}) => {
  const variantStyle = variant !== 'default' 
    ? theme.componentTheme.cardColors[variant as keyof typeof theme.componentTheme.cardColors]
    : null;

  return (
    <View 
      style={[
        styles.card,
        variantStyle && {
          backgroundColor: variantStyle.bg,
          borderColor: variantStyle.border,
        },
        { padding },
        style,
      ]}
    >
      {children}
    </View>
  );
};

const Card = React.memo(CardComponent);
Card.displayName = 'Card';

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',  // Tetap putih
    borderRadius: theme.borderRadius.base,
    padding: theme.spacing.base,
    borderWidth: 1,
    borderColor: theme.commonColors.borderLight,
    ...theme.shadows.base,
  },
});

export default Card;
