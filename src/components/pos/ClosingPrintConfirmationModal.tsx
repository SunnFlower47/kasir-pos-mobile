import React, { useState } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, Animated, ScrollView } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { theme } from '../../constants/theme';
import { formatCurrency } from '../../utils/formatters';
import { ClosingData } from '../../services/printerService';

// Lazy load Lottie to prevent registration conflicts
let LottieView: any = null;
const LOTTIE_ENABLED = true; // Lottie enabled - requires development build with lottie-react-native

// Load Lottie when enabled
if (LOTTIE_ENABLED) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const lottieModule = require('lottie-react-native');
    LottieView = lottieModule.default || lottieModule;
  } catch (error) {
    console.warn('Lottie not available, using fallback icon:', error);
    LottieView = null;
  }
}

interface ClosingPrintConfirmationModalProps {
  visible: boolean;
  closingData: ClosingData;
  onPrint: () => void;
  onSkip: () => void;
}

const ClosingPrintConfirmationModal: React.FC<ClosingPrintConfirmationModalProps> = ({
  visible,
  closingData,
  onPrint,
  onSkip,
}) => {
  const fadeAnim = React.useRef(new Animated.Value(0)).current;
  const scaleAnim = React.useRef(new Animated.Value(0.8)).current;
  const [animationError, setAnimationError] = useState(false);

  React.useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 8,
          tension: 40,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      fadeAnim.setValue(0);
      scaleAnim.setValue(0.8);
    }
  }, [visible, fadeAnim, scaleAnim]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onSkip}
    >
      <View style={styles.overlay}>
        <Animated.View
          style={[
            styles.container,
            {
              opacity: fadeAnim,
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          {/* Success Animation */}
          <View style={styles.animationContainer}>
            {LOTTIE_ENABLED && LottieView && !animationError ? (
              <LottieView
                source={require('../../../assets/Success animation.json')}
                autoPlay
                loop={false}
                style={styles.animation}
                resizeMode="contain"
                onAnimationFinish={() => {
                  // Animation finished
                }}
                onAnimationFailure={() => {
                  setAnimationError(true);
                }}
              />
            ) : (
              <View style={styles.fallbackIconContainer}>
                <MaterialCommunityIcons
                  name="check-circle"
                  size={120}
                  color={theme.commonColors.success}
                />
              </View>
            )}
          </View>

          {/* Success Message */}
          <View style={styles.content}>
            <Text style={styles.title}>Closing Shift Berhasil!</Text>
            <Text style={styles.subtitle}>
              {closingData.date} - {closingData.time}
            </Text>
            <Text style={styles.cashierName}>
              Kasir: {closingData.cashier_name}
            </Text>
          </View>

          {/* Scrollable Content */}
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Revenue Summary */}
            <View style={styles.summaryContainer}>
              <View style={styles.summaryRow}>
                <View style={styles.summaryLeft}>
                  <MaterialCommunityIcons
                    name="currency-usd"
                    size={20}
                    color={theme.commonColors.success}
                  />
                  <Text style={styles.summaryLabel} numberOfLines={1}>
                    Total Pendapatan
                  </Text>
                </View>
                <Text style={styles.totalRevenue} numberOfLines={1}>
                  {formatCurrency(closingData.total_revenue)}
                </Text>
              </View>

              <View style={[styles.summaryRow, { marginBottom: 0 }]}>
                <View style={styles.summaryLeft}>
                  <MaterialCommunityIcons
                    name="receipt"
                    size={20}
                    color={theme.commonColors.primary}
                  />
                  <Text style={styles.summaryLabel} numberOfLines={1}>
                    Total Transaksi
                  </Text>
                </View>
                <Text style={styles.totalTransactions} numberOfLines={1}>
                  {closingData.total_transactions} transaksi
                </Text>
              </View>
            </View>

            {/* Revenue Breakdown */}
            {closingData.revenue_by_payment && closingData.revenue_by_payment.length > 0 && (
              <View style={styles.breakdownContainer}>
                <Text style={styles.breakdownTitle}>Rincian Pendapatan</Text>
                {closingData.revenue_by_payment.map((payment, index) => (
                  <View key={index} style={styles.breakdownRow}>
                    <View style={styles.breakdownLeft}>
                      <MaterialCommunityIcons
                        name={
                          payment.method.toLowerCase().includes('cash') || payment.method.toLowerCase().includes('tunai')
                            ? 'cash'
                            : payment.method.toLowerCase().includes('card') || payment.method.toLowerCase().includes('kartu')
                            ? 'credit-card'
                            : payment.method.toLowerCase().includes('transfer') || payment.method.toLowerCase().includes('qris')
                            ? 'bank-transfer'
                            : 'wallet'
                        }
                        size={18}
                        color={theme.commonColors.primary}
                      />
                      <View style={styles.breakdownInfo}>
                        <Text style={styles.breakdownMethod} numberOfLines={1}>
                          {payment.method}
                        </Text>
                        <Text style={styles.breakdownCount} numberOfLines={1}>
                          {payment.count} transaksi
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.breakdownAmount} numberOfLines={1}>
                      {formatCurrency(payment.amount)}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>

          {/* Print Confirmation */}
          <View style={styles.questionContainer}>
            <MaterialCommunityIcons
              name="printer"
              size={32}
              color={theme.commonColors.primary}
              style={styles.icon}
            />
            <Text style={styles.questionText}>
              Cetak laporan closing shift?
            </Text>
          </View>

          {/* Action Buttons */}
          <View style={styles.buttonContainer}>
            <View style={styles.buttonWrapper}>
              <TouchableOpacity
                style={[styles.button, styles.skipButton]}
                onPress={onSkip}
                activeOpacity={0.8}
              >
                <Text style={styles.skipButtonText}>Lewati</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.buttonWrapper}>
              <TouchableOpacity
                style={[styles.button, styles.printButton]}
                onPress={onPrint}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons
                  name="printer"
                  size={20}
                  color="#fff"
                  style={styles.buttonIcon}
                />
                <Text style={styles.printButtonText}>Cetak Laporan</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.base,
  },
  container: {
    backgroundColor: '#fff',
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
    width: '100%',
    maxWidth: 400,
    maxHeight: '90%',
    alignItems: 'center',
    ...theme.shadows.xl,
  },
  scrollView: {
    width: '100%',
    maxHeight: 250,
    marginBottom: theme.spacing.xs,
  },
  scrollContent: {
    alignItems: 'center',
    paddingBottom: theme.spacing.base,
  },
  animationContainer: {
    width: 150,
    height: 150,
    marginBottom: theme.spacing.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  animation: {
    width: '100%',
    height: '100%',
  },
  fallbackIconContainer: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    alignItems: 'center',
    marginBottom: theme.spacing.lg,
    width: '100%',
  },
  title: {
    fontSize: theme.fontSizes.xl,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.textPrimary,
    marginBottom: theme.spacing.xs,
  },
  subtitle: {
    fontSize: theme.fontSizes.sm,
    color: theme.commonColors.textSecondary,
    marginBottom: theme.spacing.xs,
  },
  cashierName: {
    fontSize: theme.fontSizes.base,
    color: theme.commonColors.textSecondary,
    marginTop: theme.spacing.xs,
  },
  summaryContainer: {
    width: '100%',
    backgroundColor: theme.colors.gray[50],
    borderRadius: theme.borderRadius.base,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  summaryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  summaryLabel: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.textPrimary,
    flexShrink: 1,
  },
  totalRevenue: {
    fontSize: theme.fontSizes.xl,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.success,
    flexShrink: 0,
    marginLeft: theme.spacing.sm,
    textAlign: 'right',
  },
  totalTransactions: {
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.primary,
    flexShrink: 0,
    marginLeft: theme.spacing.sm,
    textAlign: 'right',
  },
  breakdownContainer: {
    width: '100%',
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  breakdownTitle: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.textPrimary,
    marginBottom: theme.spacing.md,
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.sm,
    backgroundColor: theme.colors.gray[50],
    borderRadius: theme.borderRadius.base,
    marginBottom: theme.spacing.xs,
    gap: theme.spacing.sm,
  },
  breakdownLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  breakdownInfo: {
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  breakdownMethod: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.textPrimary,
    flexShrink: 1,
  },
  breakdownCount: {
    fontSize: theme.fontSizes.sm,
    color: theme.commonColors.textSecondary,
    marginTop: 2,
  },
  breakdownAmount: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.success,
    flexShrink: 0,
    marginLeft: theme.spacing.sm,
    textAlign: 'right',
  },
  questionContainer: {
    alignItems: 'center',
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.md,
    width: '100%',
  },
  icon: {
    marginBottom: theme.spacing.sm,
  },
  questionText: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.textPrimary,
    textAlign: 'center',
  },
  buttonContainer: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: theme.spacing.sm,
    width: '100%',
  },
  buttonWrapper: {
    flex: 1,
    minWidth: 0,
  },
  button: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.md,
    borderRadius: theme.borderRadius.base,
    gap: theme.spacing.xs,
    minHeight: 48,
  },
  skipButton: {
    backgroundColor: theme.colors.gray[200],
  },
  skipButtonText: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.textSecondary,
  },
  printButton: {
    backgroundColor: theme.commonColors.primary,
  },
  printButtonText: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.semibold,
    color: '#fff',
  },
  buttonIcon: {
    marginRight: 4,
  },
});

export default ClosingPrintConfirmationModal;

