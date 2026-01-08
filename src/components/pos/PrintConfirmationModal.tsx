import React, { useState } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, Animated } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { theme } from '../../constants/theme';
import { formatCurrency } from '../../utils/formatters';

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

interface PrintConfirmationModalProps {
  visible: boolean;
  transactionNumber: string;
  totalAmount: number;
  changeAmount?: number;
  onPrint: () => void;
  onSkip: () => void;
}

const PrintConfirmationModal: React.FC<PrintConfirmationModalProps> = ({
  visible,
  transactionNumber,
  totalAmount,
  changeAmount = 0,
  onPrint,
  onSkip,
}) => {
  const fadeAnim = React.useRef(new Animated.Value(0)).current;
  const scaleAnim = React.useRef(new Animated.Value(0.8)).current;
  const [animationError, setAnimationError] = useState(false);

  React.useEffect(() => {
    console.log('[PrintConfirmationModal] Visibility changed:', visible);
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
            <Text style={styles.title}>Transaksi Berhasil!</Text>
            <Text style={styles.transactionNumber}>
              No. Transaksi: {transactionNumber}
            </Text>
            <View style={styles.amountContainer}>
              <Text style={styles.totalAmount}>
                Total: {formatCurrency(totalAmount)}
              </Text>
              {changeAmount > 0 && (
                <Text style={styles.changeAmount}>
                  Kembalian: {formatCurrency(changeAmount)}
                </Text>
              )}
            </View>
          </View>

          {/* Print Confirmation */}
          <View style={styles.questionContainer}>
            <MaterialCommunityIcons
              name="printer"
              size={32}
              color={theme.commonColors.primary}
              style={styles.icon}
            />
            <Text style={styles.questionText}>
              Cetak struk transaksi?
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
                <Text style={styles.printButtonText}>Cetak Struk</Text>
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
    padding: theme.spacing.xl,
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
    ...theme.shadows.xl,
  },
  animationContainer: {
    width: 200,
    height: 200,
    marginBottom: theme.spacing.base,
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
    marginBottom: theme.spacing.xl,
    width: '100%',
  },
  title: {
    fontSize: theme.fontSizes.xl,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.textPrimary,
    marginBottom: theme.spacing.sm,
  },
  transactionNumber: {
    fontSize: theme.fontSizes.base,
    color: theme.commonColors.textSecondary,
    marginBottom: theme.spacing.xs,
  },
  amountContainer: {
    alignItems: 'center',
    marginTop: theme.spacing.xs,
    width: '100%',
  },
  totalAmount: {
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.success,
    marginBottom: theme.spacing.xs,
  },
  changeAmount: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.semibold,
    color: theme.colors.success[600],
    marginTop: theme.spacing.xs,
  },
  questionContainer: {
    alignItems: 'center',
    marginBottom: theme.spacing.xl,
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

export default PrintConfirmationModal;

