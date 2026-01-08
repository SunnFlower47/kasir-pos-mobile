import React, { useState, useEffect } from 'react';
import { View, StyleSheet, TouchableOpacity, Text, Alert, Modal } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions, BarcodeScanningResult } from 'expo-camera';
import LottieView from 'lottie-react-native';
import { theme } from '../../constants/theme';
import LoadingSpinner from '../common/LoadingSpinner';

interface BarcodeScannerProps {
  onScan: (barcode: string) => void;
  onClose: () => void;
  visible: boolean;
}

const BarcodeScanner: React.FC<BarcodeScannerProps> = ({ onScan, onClose, visible }) => {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);

  useEffect(() => {
    if (!visible) {
      setScanned(false);
    }
  }, [visible]);

  useEffect(() => {
    if (!permission?.granted && permission?.canAskAgain) {
      requestPermission();
    }
    if (permission?.granted === false && !permission?.canAskAgain) {
      Alert.alert(
        'Izin Kamera Diperlukan',
        'Mohon aktifkan izin kamera di pengaturan untuk dapat memindai barcode',
        [{ text: 'OK' }]
      );
    }
  }, [permission, requestPermission]);

  const handleBarCodeScanned = (result: BarcodeScanningResult) => {
    if (!scanned && result.data) {
      setScanned(true);
      onScan(result.data);
      setTimeout(() => {
        setScanned(false);
      }, 2000);
    }
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent={true}
    >
      <View style={styles.modalOverlay}>
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={onClose}
        />
        <View style={styles.scannerContainer}>
          {permission === null ? (
            <View style={styles.content}>
              <LoadingSpinner message="Meminta izin kamera..." />
            </View>
          ) : !permission.granted ? (
            <View style={styles.content}>
              <MaterialCommunityIcons 
                name="camera-off" 
                size={64} 
                color={theme.commonColors.textSecondary} 
              />
              <Text style={styles.errorTitle}>Akses Kamera Diperlukan</Text>
              <Text style={styles.errorText}>
                Mohon berikan izin kamera untuk dapat memindai barcode produk
              </Text>
              <TouchableOpacity style={styles.primaryButton} onPress={requestPermission}>
                <MaterialCommunityIcons name="camera" size={20} color="#fff" />
                <Text style={styles.primaryButtonText}>Berikan Izin</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.secondaryButton} onPress={onClose}>
                <Text style={styles.secondaryButtonText}>Batal</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <View style={styles.scannerHeader}>
                <View style={styles.headerLeft}>
                  <MaterialCommunityIcons 
                    name="barcode-scan" 
                    size={24} 
                    color={theme.commonColors.textPrimary} 
                  />
                  <Text style={styles.headerTitle}>Scan Barcode</Text>
                </View>
                <TouchableOpacity onPress={onClose} style={styles.closeIconButton}>
                  <MaterialCommunityIcons 
                    name="close" 
                    size={24} 
                    color={theme.commonColors.textSecondary} 
                  />
                </TouchableOpacity>
              </View>

              <View style={styles.cameraWrapper}>
                <CameraView
                  barcodeScannerSettings={{
                    barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'code93', 'codabar', 'itf14', 'qr'],
                  }}
                  onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
                  style={StyleSheet.absoluteFillObject}
                />
                <View style={styles.overlay}>
                  {/* Top overlay */}
                  <View style={styles.overlayTop} />
                  
                  {/* Middle section with scan area */}
                  <View style={styles.overlayMiddle}>
                    <View style={styles.overlaySide} />
                    <View style={styles.scanAreaContainer}>
                      <View style={styles.scanArea}>
                        {/* Corner indicators */}
                        <View style={[styles.corner, styles.cornerTopLeft]} />
                        <View style={[styles.corner, styles.cornerTopRight]} />
                        <View style={[styles.corner, styles.cornerBottomLeft]} />
                        <View style={[styles.corner, styles.cornerBottomRight]} />
                        
                        {/* Scanner Lottie animation */}
                        {!scanned && (
                          <View style={styles.scannerAnimationContainer}>
                            <LottieView
                              source={require('../../../assets/scanner.json')}
                              autoPlay
                              loop
                              style={styles.scannerAnimation}
                            />
                          </View>
                        )}
                      </View>
                      {scanned && (
                        <View style={styles.successIndicator}>
                          <MaterialCommunityIcons name="check-circle" size={48} color="#10b981" />
                          <Text style={styles.successText}>Barcode berhasil dipindai!</Text>
                        </View>
                      )}
                      {!scanned && (
                        <Text style={styles.scanHint}>
                          Arahkan kamera ke barcode produk
                        </Text>
                      )}
                    </View>
                    <View style={styles.overlaySide} />
                  </View>
                  
                  {/* Bottom overlay */}
                  <View style={styles.overlayBottom} />
                </View>
              </View>

              <View style={styles.scannerFooter}>
                <TouchableOpacity style={styles.closeButton} onPress={onClose}>
                  <MaterialCommunityIcons name="close" size={20} color="#fff" />
                  <Text style={styles.closeButtonText}>Tutup</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  scannerContainer: {
    height: '65%',
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
    zIndex: 9999,
    elevation: 9999,
  },
  scannerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing.md,
    paddingHorizontal: theme.spacing.base,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: theme.commonColors.borderLight,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  headerTitle: {
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.textPrimary,
  },
  closeIconButton: {
    padding: theme.spacing.xs,
    borderRadius: theme.borderRadius.sm,
  },
  cameraWrapper: {
    flex: 1,
    backgroundColor: '#000',
    position: 'relative',
    minHeight: 300,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: 'column',
  },
  overlayTop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)', // Black overlay instead of blue
  },
  overlayMiddle: {
    flexDirection: 'row',
    height: 280,
  },
  overlaySide: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  scanAreaContainer: {
    width: 280,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  scanArea: {
    width: 250,
    height: 250,
    borderWidth: 2,
    borderColor: '#fff',
    borderRadius: theme.borderRadius.base,
    backgroundColor: 'transparent',
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderColor: '#fff', // White corners instead of blue
  },
  cornerTopLeft: {
    top: -2,
    left: -2,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: theme.borderRadius.base,
  },
  cornerTopRight: {
    top: -2,
    right: -2,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: theme.borderRadius.base,
  },
  cornerBottomLeft: {
    bottom: -2,
    left: -2,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: theme.borderRadius.base,
  },
  cornerBottomRight: {
    bottom: -2,
    right: -2,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: theme.borderRadius.base,
  },
  scanLine: {
    position: 'absolute',
    top: '50%',
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: '#fff', // White scan line instead of blue
    opacity: 0.8,
  },
  scannerAnimationContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scannerAnimation: {
    width: 200,
    height: 200,
  },
  successIndicator: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: [{ translateX: -24 }, { translateY: -24 }],
    alignItems: 'center',
    justifyContent: 'center',
  },
  successText: {
    marginTop: theme.spacing.xs,
    color: '#10b981',
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.semibold,
  },
  scanHint: {
    marginTop: theme.spacing.base,
    color: '#fff',
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.medium,
    textAlign: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.borderRadius.base,
  },
  overlayBottom: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  scannerFooter: {
    padding: theme.spacing.base,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: theme.commonColors.borderLight,
  },
  closeButton: {
    backgroundColor: theme.commonColors.danger,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.base,
    borderRadius: theme.borderRadius.base,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: theme.spacing.xs,
    ...theme.shadows.sm,
  },
  closeButtonText: {
    color: '#fff',
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.semibold,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.xl,
    backgroundColor: '#fff',
  },
  loadingText: {
    marginTop: theme.spacing.base,
    fontSize: theme.fontSizes.base,
    color: theme.commonColors.textSecondary,
  },
  errorTitle: {
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.textPrimary,
    marginTop: theme.spacing.base,
    marginBottom: theme.spacing.sm,
    textAlign: 'center',
  },
  errorText: {
    fontSize: theme.fontSizes.sm,
    color: theme.commonColors.textSecondary,
    textAlign: 'center',
    marginBottom: theme.spacing.base,
    lineHeight: 20,
  },
  primaryButton: {
    backgroundColor: theme.commonColors.primary,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.base,
    borderRadius: theme.borderRadius.base,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.xs,
    marginBottom: theme.spacing.sm,
    minWidth: 200,
    ...theme.shadows.sm,
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.semibold,
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.base,
    borderRadius: theme.borderRadius.base,
    borderWidth: 1,
    borderColor: theme.commonColors.borderMedium,
    minWidth: 200,
  },
  secondaryButtonText: {
    color: theme.commonColors.textSecondary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.medium,
    textAlign: 'center',
  },
});

export default BarcodeScanner;
