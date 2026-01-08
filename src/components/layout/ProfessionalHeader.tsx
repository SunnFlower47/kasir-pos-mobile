import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, Modal, Pressable, Alert, ScrollView } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useAuth } from '../../contexts/AuthContext';
import { theme } from '../../constants/theme';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { RootStackParamList } from '../../navigation/AppNavigator';
import { apiService } from '../../services/api';
import { ProductStock } from '../../types';

type NavigationProp = StackNavigationProp<RootStackParamList>;

interface ProfessionalHeaderProps {
  title: string;
  icon?: keyof typeof MaterialCommunityIcons.glyphMap;
  showClock?: boolean;
  showStatus?: boolean;
  showUserInfo?: boolean;
  leftAction?: {
    icon: keyof typeof MaterialCommunityIcons.glyphMap;
    onPress: () => void;
    label?: string;
  };
  rightAction?: {
    icon: keyof typeof MaterialCommunityIcons.glyphMap;
    onPress: () => void;
    label?: string;
  };
}

const ProfessionalHeader: React.FC<ProfessionalHeaderProps> = ({
  title,
  icon,
  showClock = false,
  showStatus = true,
  showUserInfo = true,
  leftAction,
  rightAction,
}) => {
  const { user, logout } = useAuth();
  const navigation = useNavigation<NavigationProp>();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [dropdownVisible, setDropdownVisible] = useState(false);
  const [moreMenuVisible, setMoreMenuVisible] = useState(false);
  const [stockAlertVisible, setStockAlertVisible] = useState(false);
  const [stockAlerts, setStockAlerts] = useState<ProductStock[]>([]);
  const [stockAlertsLoading, setStockAlertsLoading] = useState(false);
  const isOnline = useNetworkStatus();
  const insets = useSafeAreaInsets();
  const profileButtonRef = useRef<View>(null);
  const stockAlertButtonRef = useRef<View>(null);
  
  // Add extra padding top for Android status bar (camera + notification icons)
  const paddingTop = Platform.OS === 'android' 
    ? Math.max(insets.top, 8) + 4  // Minimum 8px + 4px extra for Android
    : insets.top;

  // Update clock every second
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  // Fetch stock alerts
  const fetchStockAlerts = useCallback(async () => {
    if (!user?.outlet_id && !user?.outlet?.id) {
      setStockAlerts([]);
      return;
    }

    setStockAlertsLoading(true);
    try {
      const outletId = user.outlet_id || user.outlet?.id;
      const response = await apiService.getLowStockAlerts({
        outlet_id: outletId,
      });

      if (response.success && response.data) {
        const alerts = Array.isArray(response.data) 
          ? response.data 
          : (response.data.data || []);
        setStockAlerts(alerts);
      } else {
        setStockAlerts([]);
      }
    } catch (error) {
      console.error('Error fetching stock alerts:', error);
      setStockAlerts([]);
    } finally {
      setStockAlertsLoading(false);
    }
  }, [user]);

  // Fetch stock alerts on mount and when user changes
  useEffect(() => {
    fetchStockAlerts();
  }, [fetchStockAlerts]);

  // Refresh stock alerts when screen is focused
  useFocusEffect(
    useCallback(() => {
      fetchStockAlerts();
    }, [fetchStockAlerts])
  );

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  const handleStockAlertPress = () => {
    if (stockAlertVisible) {
      setStockAlertVisible(false);
    } else {
      setDropdownVisible(false);
      setMoreMenuVisible(false);
      setStockAlertVisible(true);
    }
  };

  // Calculate total alert count (includes both out of stock and low stock)
  // API already returns items where quantity <= min_stock, so all items in stockAlerts need attention
  const totalAlertCount = stockAlerts.length;
  
  // Separate into categories for display
  const outOfStockItems = stockAlerts.filter(
    (stock) => (stock.quantity || 0) <= 0
  );
  const lowStockItems = stockAlerts.filter(
    (stock) => {
      const qty = stock.quantity || 0;
      const minStock = stock.product?.min_stock || 0;
      return qty > 0 && qty <= minStock;
    }
  );

  const handleLogout = () => {
    setDropdownVisible(false);
    Alert.alert(
      'Konfirmasi Logout',
      'Apakah Anda yakin ingin keluar?',
      [
        {
          text: 'Batal',
          style: 'cancel',
        },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            await logout();
          },
        },
      ]
    );
  };

  const handleSettings = () => {
    setDropdownVisible(false);
    navigation.navigate('Settings');
  };

  const handleReports = () => {
    setDropdownVisible(false);
    navigation.navigate('Reports');
  };

  const handleMoreMenuAction = (menuId: string) => {
    setMoreMenuVisible(false);
    
    // Handle specific menu actions
    if (menuId === 'settings') {
      navigation.navigate('Settings');
      return;
    }
    
    if (menuId === 'reports') {
      handleReports();
      return;
    }
  };

  return (
    <View>
      {/* Status Bar Area - Transparent gray background */}
      <View style={[styles.statusBarArea, { height: paddingTop }]} />
      
      {/* Header Container */}
      <View style={styles.container}>
        {/* Left Section - Title & Status */}
      <View style={styles.leftSection}>
        <View style={styles.titleContainer}>
          {icon && (
            <MaterialCommunityIcons
              name={icon}
              size={24}
              color="#ffffff"
              style={styles.icon}
            />
          )}
          <Text style={styles.title} numberOfLines={1} ellipsizeMode="tail">{title}</Text>
          {showStatus && (
            <View style={[styles.statusDot, { backgroundColor: isOnline ? theme.commonColors.success : theme.commonColors.danger }]} />
          )}
        </View>
        {/* Center Section - Clock */}
        {showClock && (
          <View style={styles.centerSection}>
            <MaterialCommunityIcons
              name="clock-outline"
              size={16}
              color="rgba(255, 255, 255, 0.9)"
            />
            <Text style={styles.clockText}>{formatTime(currentTime)}</Text>
          </View>
        )}
      </View>

      {/* Right Section - User Info & Actions */}
      <View style={styles.rightSection}>
        {/* Stock Alert Bell */}
        <View ref={stockAlertButtonRef}>
          <TouchableOpacity
            style={styles.stockAlertButton}
            onPress={handleStockAlertPress}
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons
              name="bell-outline"
              size={24}
              color="#ffffff"
            />
            {totalAlertCount > 0 && (
              <View style={styles.stockAlertBadge}>
                <Text style={styles.stockAlertBadgeText}>
                  {totalAlertCount > 99 ? '99+' : totalAlertCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>

          {/* Stock Alert Dropdown Modal */}
          <Modal
            visible={stockAlertVisible}
            transparent
            animationType="fade"
            onRequestClose={() => setStockAlertVisible(false)}
          >
            <Pressable
              style={styles.dropdownOverlay}
              onPress={() => setStockAlertVisible(false)}
            >
              <View style={[styles.stockAlertCard, { marginTop: paddingTop + 56, marginRight: theme.spacing.base }]}>
                <View style={styles.stockAlertHeader}>
                  <MaterialCommunityIcons
                    name="bell-outline"
                    size={20}
                    color={theme.commonColors.textPrimary}
                  />
                  <Text style={styles.stockAlertTitle}>Notifikasi Stok</Text>
                  {totalAlertCount > 0 && (
                    <View style={styles.stockAlertHeaderBadge}>
                      <Text style={styles.stockAlertHeaderBadgeText}>
                        {totalAlertCount}
                      </Text>
                    </View>
                  )}
                </View>

                {stockAlertsLoading ? (
                  <View style={styles.stockAlertLoading}>
                    <Text style={styles.stockAlertLoadingText}>Memuat...</Text>
                  </View>
                ) : stockAlerts.length === 0 ? (
                  <View style={styles.stockAlertEmpty}>
                    <MaterialCommunityIcons
                      name="check-circle-outline"
                      size={48}
                      color={theme.colors.gray[400]}
                    />
                    <Text style={styles.stockAlertEmptyText}>
                      Semua stok dalam kondisi baik
                    </Text>
                  </View>
                ) : (() => {
                  // Combine both categories: out of stock first, then low stock
                  const allAlertItems = [...outOfStockItems, ...lowStockItems];
                  const displayItems = allAlertItems.slice(0, 10);
                  const hasMore = allAlertItems.length > 10;
                  const shouldScroll = allAlertItems.length > 5;

                  const renderItems = () => (
                    <>
                      {displayItems.map((stock) => {
                        const qty = stock.quantity || 0;
                        const minStock = stock.product?.min_stock || 0;
                        const isOutOfStock = qty <= 0;
                        const isLowStock = !isOutOfStock && minStock > 0 && qty <= minStock;
                        
                        return (
                          <TouchableOpacity
                            key={`stock-${stock.id}`}
                            style={styles.stockAlertItem}
                            activeOpacity={0.7}
                          >
                            <View style={styles.stockAlertItemContent}>
                              <View style={styles.stockAlertItemLeft}>
                                <MaterialCommunityIcons
                                  name={isOutOfStock ? "alert-circle" : "alert"}
                                  size={20}
                                  color={isOutOfStock ? theme.colors.danger[600] : theme.colors.warning[600]}
                                />
                                <View style={styles.stockAlertItemText}>
                                  <Text style={styles.stockAlertItemName} numberOfLines={1}>
                                    {stock.product?.name || 'Produk tidak diketahui'}
                                  </Text>
                                  {stock.outlet?.name && (
                                    <Text style={styles.stockAlertItemOutlet} numberOfLines={1}>
                                      {stock.outlet.name}
                                    </Text>
                                  )}
                                </View>
                              </View>
                              <View style={styles.stockAlertItemRight}>
                                <View style={[
                                  styles.stockAlertItemBadge,
                                  isLowStock ? styles.stockAlertItemBadgeWarning : undefined
                                ]}>
                                  <Text style={[
                                    styles.stockAlertItemBadgeText,
                                    isLowStock ? styles.stockAlertItemBadgeTextWarning : undefined
                                  ]}>
                                    {isOutOfStock ? 'HABIS' : 'MENIPIS'}
                                  </Text>
                                </View>
                              </View>
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                      {hasMore && (
                        <View style={styles.stockAlertMore}>
                          <Text style={styles.stockAlertMoreText}>
                            +{allAlertItems.length - 10} produk lainnya
                          </Text>
                        </View>
                      )}
                    </>
                  );

                  if (shouldScroll) {
                    return (
                      <ScrollView 
                        style={styles.stockAlertListScrollable}
                        nestedScrollEnabled={true}
                        showsVerticalScrollIndicator={true}
                      >
                        {renderItems()}
                      </ScrollView>
                    );
                  } else {
                    return (
                      <View style={styles.stockAlertList}>
                        {renderItems()}
                      </View>
                    );
                  }
                })()}
              </View>
            </Pressable>
          </Modal>
        </View>
        {rightAction && (
          <TouchableOpacity
            style={styles.actionButton}
            onPress={rightAction.onPress}
          >
            <MaterialCommunityIcons
              name={rightAction.icon}
              size={20}
              color="#ffffff"
            />
          </TouchableOpacity>
        )}
        {showUserInfo && user && (
          <>
            {/* Profile Button */}
            <View ref={profileButtonRef} style={styles.profileContainer}>
              <TouchableOpacity
                style={styles.profileButton}
                onPress={() => {
                  if (moreMenuVisible) setMoreMenuVisible(false);
                  setDropdownVisible(!dropdownVisible);
                }}
                activeOpacity={0.7}
              >
                {user.name ? (
                  <View style={styles.avatarContainer}>
                    <Text style={styles.avatarText}>
                      {user.name.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                ) : (
                  <MaterialCommunityIcons
                    name="account-circle"
                    size={24}
                    color="#ffffff"
                  />
                )}
              </TouchableOpacity>
              
              {/* Profile Dropdown Menu */}
              <Modal
                visible={dropdownVisible}
                transparent
                animationType="fade"
                onRequestClose={() => setDropdownVisible(false)}
              >
                <Pressable
                  style={styles.dropdownOverlay}
                  onPress={() => setDropdownVisible(false)}
                >
                  <View style={[styles.dropdownMenu, { marginTop: paddingTop + 56, marginRight: theme.spacing.base }]}>
                    {/* User Info Header */}
                    <View style={styles.userInfoHeader}>
                      <View style={styles.userInfoContent}>
                        <MaterialCommunityIcons
                          name="email-outline"
                          size={16}
                          color={theme.commonColors.textSecondary}
                        />
                        <Text style={styles.userEmail} numberOfLines={1}>
                          {user?.email || '-'}
                        </Text>
                      </View>
                      <View style={[styles.userInfoContent, styles.userInfoContentLast]}>
                        <MaterialCommunityIcons
                          name="account-badge-outline"
                          size={16}
                          color={theme.commonColors.textSecondary}
                        />
                        <Text style={styles.userRole}>
                          {user?.role || '-'}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.dropdownDivider} />
                    
                    {/* Logout Button */}
                    <TouchableOpacity
                      style={[styles.dropdownItem, styles.dropdownItemDanger]}
                      onPress={handleLogout}
                    >
                      <MaterialCommunityIcons
                        name="logout"
                        size={20}
                        color={theme.colors.danger[600]}
                      />
                      <Text style={[styles.dropdownItemText, styles.dropdownItemTextDanger]}>
                        Logout
                      </Text>
                    </TouchableOpacity>
                  </View>
                </Pressable>
              </Modal>
            </View>

            {/* More Menu Button */}
            <TouchableOpacity
              style={styles.moreButton}
              onPress={() => {
                if (dropdownVisible) setDropdownVisible(false);
                setMoreMenuVisible(!moreMenuVisible);
              }}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons
                name="dots-vertical"
                size={24}
                color="#ffffff"
              />
            </TouchableOpacity>

            {/* More Menu Dropdown */}
            <Modal
              visible={moreMenuVisible}
              transparent
              animationType="fade"
              onRequestClose={() => setMoreMenuVisible(false)}
            >
              <Pressable
                style={styles.dropdownOverlay}
                onPress={() => setMoreMenuVisible(false)}
              >
                <View style={[styles.moreMenu, { marginTop: paddingTop + 56, marginRight: theme.spacing.base }]}>
                  {/* Settings Menu */}
                  <TouchableOpacity
                    style={styles.moreMenuItem}
                    onPress={() => handleMoreMenuAction('settings')}
                  >
                    <MaterialCommunityIcons
                      name="cog-outline"
                      size={20}
                      color={theme.commonColors.textPrimary}
                    />
                    <Text style={styles.moreMenuItemText}>Pengaturan</Text>
                  </TouchableOpacity>

                  {/* Laporan Menu */}
                  <TouchableOpacity
                    style={styles.moreMenuItem}
                    onPress={() => handleMoreMenuAction('reports')}
                  >
                    <MaterialCommunityIcons
                      name="file-chart-outline"
                      size={20}
                      color={theme.commonColors.textPrimary}
                    />
                    <Text style={styles.moreMenuItemText}>Laporan</Text>
                  </TouchableOpacity>
                </View>
              </Pressable>
            </Modal>
          </>
        )}
      </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  statusBarArea: {
    backgroundColor: theme.colors.primary.base, // Blue to match navbar
    width: '100%',
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.base,
    paddingBottom: theme.spacing.md,
    backgroundColor: theme.colors.primary.base, // Blue navbar
    borderBottomWidth: 0,
    elevation: 0,
    shadowOpacity: 0,
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 0,
  },
  leftSection: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: theme.spacing.sm,
    minWidth: 0, // Important for flex truncation
  },
  leftActionButton: {
    padding: theme.spacing.xs,
    marginRight: theme.spacing.sm,
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: theme.spacing.base,
    backgroundColor: 'transparent',
    paddingHorizontal: 0,
    paddingVertical: 0,
    flex: 1,
    minWidth: 0, // Important for flex truncation
  },
  icon: {
    marginRight: theme.spacing.sm,
    flexShrink: 0, // Prevent icon from shrinking
  },
  title: {
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.bold,
    color: '#ffffff',
    marginRight: theme.spacing.sm,
    flexShrink: 1, // Allow title to shrink
    flex: 1,
  },
  statusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#fff',
  },
  centerSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: theme.spacing.md,
  },
  clockText: {
    fontSize: theme.fontSizes.sm,
    fontFamily: 'monospace',
    color: 'rgba(255, 255, 255, 0.9)',
    marginLeft: 4,
  },
  rightSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: theme.spacing.sm,
  },
  profileContainer: {
    position: 'relative',
  },
  profileButton: {
    padding: 0,
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.commonColors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#fff',
    ...theme.shadows.sm,
  },
  avatarText: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold,
    color: '#fff',
  },
  dropdownOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    paddingRight: theme.spacing.base,
  },
  dropdownMenu: {
    backgroundColor: '#fff',
    borderRadius: theme.borderRadius.md,
    minWidth: 220,
    ...theme.shadows.lg,
    overflow: 'hidden',
  },
  userInfoHeader: {
    padding: theme.spacing.md,
    backgroundColor: theme.colors.gray[50],
    borderTopLeftRadius: theme.borderRadius.md,
    borderTopRightRadius: theme.borderRadius.md,
  },
  userInfoContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    marginBottom: theme.spacing.xs,
  },
  userInfoContentLast: {
    marginBottom: 0,
  },
  userEmail: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.textPrimary,
    flex: 1,
  },
  userRole: {
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.textSecondary,
    backgroundColor: theme.colors.gray[200],
    paddingHorizontal: theme.spacing.xs,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.sm,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  dropdownItemDanger: {
    // Additional style for logout item
  },
  dropdownItemText: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.textPrimary,
  },
  dropdownItemTextDanger: {
    color: theme.colors.danger[600],
  },
  dropdownDivider: {
    height: 1,
    backgroundColor: theme.commonColors.borderLight,
    marginHorizontal: theme.spacing.sm,
  },
  stockAlertButton: {
    position: 'relative',
    padding: theme.spacing.xs,
    marginRight: theme.spacing.sm,
  },
  stockAlertBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: theme.colors.danger[600],
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: theme.colors.primary.base,
  },
  stockAlertBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: theme.fontWeights.bold,
    lineHeight: 12,
  },
  stockAlertCard: {
    backgroundColor: '#fff',
    borderRadius: theme.borderRadius.md,
    minWidth: 320,
    maxWidth: 400,
    ...theme.shadows.lg,
    overflow: 'hidden',
  },
  stockAlertHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: theme.spacing.md,
    backgroundColor: theme.colors.gray[50],
    borderBottomWidth: 1,
    borderBottomColor: theme.commonColors.borderLight,
    gap: theme.spacing.sm,
  },
  stockAlertTitle: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.textPrimary,
    flex: 1,
  },
  stockAlertHeaderBadge: {
    backgroundColor: theme.colors.danger[600],
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  stockAlertHeaderBadgeText: {
    color: '#ffffff',
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold,
  },
  stockAlertList: {
    // No maxHeight - follows content height for items <= 5
  },
  stockAlertListScrollable: {
    maxHeight: 400, // Only used when items > 5
  },
  stockAlertLoading: {
    padding: theme.spacing.xl,
    alignItems: 'center',
  },
  stockAlertLoadingText: {
    fontSize: theme.fontSizes.sm,
    color: theme.commonColors.textSecondary,
  },
  stockAlertEmpty: {
    padding: theme.spacing.xl,
    alignItems: 'center',
  },
  stockAlertEmptyText: {
    fontSize: theme.fontSizes.sm,
    color: theme.commonColors.textSecondary,
    marginTop: theme.spacing.sm,
    textAlign: 'center',
  },
  stockAlertItem: {
    borderBottomWidth: 1,
    borderBottomColor: theme.commonColors.borderLight,
  },
  stockAlertItemContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: theme.spacing.md,
  },
  stockAlertItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: theme.spacing.sm,
    gap: theme.spacing.sm,
  },
  stockAlertItemText: {
    flex: 1,
  },
  stockAlertItemName: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.textPrimary,
    marginBottom: 2,
  },
  stockAlertItemOutlet: {
    fontSize: theme.fontSizes.xs,
    color: theme.commonColors.textSecondary,
  },
  stockAlertItemRight: {
    flexShrink: 0,
  },
  stockAlertItemBadge: {
    backgroundColor: theme.colors.danger[100],
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 4,
    borderRadius: theme.borderRadius.sm,
  },
  stockAlertItemBadgeWarning: {
    backgroundColor: theme.colors.warning[100],
  },
  stockAlertItemBadgeText: {
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold,
    color: theme.colors.danger[700],
  },
  stockAlertItemBadgeTextWarning: {
    color: theme.colors.warning[700],
  },
  stockAlertMore: {
    padding: theme.spacing.md,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: theme.commonColors.borderLight,
    backgroundColor: theme.colors.gray[50],
  },
  stockAlertMoreText: {
    fontSize: theme.fontSizes.sm,
    color: theme.commonColors.textSecondary,
    fontWeight: theme.fontWeights.medium,
  },
  actionButton: {
    padding: theme.spacing.xs,
    borderRadius: theme.borderRadius.md,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  moreButton: {
    padding: theme.spacing.xs,
    marginRight: theme.spacing.sm,
  },
  moreMenu: {
    backgroundColor: '#fff',
    borderRadius: theme.borderRadius.md,
    minWidth: 180,
    ...theme.shadows.lg,
    overflow: 'hidden',
  },
  moreMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  moreMenuItemText: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.textPrimary,
  },
});

export default ProfessionalHeader;

