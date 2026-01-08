import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { theme } from '../../constants/theme';
import Card from '../common/Card';
import { RootStackParamList } from '../../navigation/AppNavigator';

type NavigationProp = StackNavigationProp<RootStackParamList>;

interface QuickAction {
  id: string;
  title: string;
  description: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  color: string;
  screen: string;
}

const QuickActions: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();

  const actions: QuickAction[] = [
    {
      id: 'new-transaction',
      title: 'Transaksi Baru',
      description: 'Mulai transaksi penjualan baru',
      icon: 'point-of-sale',
      color: theme.commonColors.success,
      screen: 'POS',
    },
    {
      id: 'products',
      title: 'Produk',
      description: 'Kelola produk',
      icon: 'package-variant',
      color: theme.commonColors.primary,
      screen: 'Products',
    },
    {
      id: 'transactions',
      title: 'Riwayat',
      description: 'Lihat riwayat transaksi',
      icon: 'history',
      color: theme.colors.gray[600],
      screen: 'Transactions',
    },
  ];

  const handleActionPress = (screen: string) => {
    try {
      // Navigate to Main tab navigator, then to specific screen
      (navigation as any).navigate('Main', { 
        screen: screen as 'POS' | 'Transactions' | 'Products' | 'Dashboard'
      });
    } catch (error) {
      console.error('Navigation error:', error);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.sectionTitle}>Aksi Cepat</Text>
      <View style={styles.grid}>
        {actions.map((action) => (
          <TouchableOpacity
            key={action.id}
            onPress={() => handleActionPress(action.screen)}
            activeOpacity={0.7}
            style={styles.cardWrapper}
          >
            <Card style={styles.actionCard} padding={12}>
              <View style={[styles.iconContainer, { backgroundColor: `${action.color}20` }]}>
                <MaterialCommunityIcons
                  name={action.icon}
                  size={28}
                  color={action.color}
                />
              </View>
              <Text style={styles.actionTitle} numberOfLines={1}>{action.title}</Text>
              <Text style={styles.actionDescription} numberOfLines={2}>
                {action.description}
              </Text>
            </Card>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: theme.spacing.base,
    paddingTop: theme.spacing.base,
    paddingBottom: theme.spacing.md,
  },
  sectionTitle: {
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.textPrimary,
    marginBottom: theme.spacing.md,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  cardWrapper: {
    width: '31%',
    marginBottom: theme.spacing.md,
    alignSelf: 'stretch',
  },
  actionCard: {
    width: '100%',
    alignItems: 'center',
    height: 150,
    justifyContent: 'flex-start',
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.md,
  },
  iconContainer: {
    width: 56,
    height: 56,
    borderRadius: theme.borderRadius.full,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  actionTitle: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.textPrimary,
    marginBottom: theme.spacing.xs,
    textAlign: 'center',
  },
  actionDescription: {
    fontSize: theme.fontSizes.sm,
    color: theme.commonColors.textSecondary,
    textAlign: 'center',
  },
});

export default QuickActions;

