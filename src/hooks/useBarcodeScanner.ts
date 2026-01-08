import { useState, useEffect } from 'react';
import { useCameraPermissions } from 'expo-camera';
import { Alert, Platform } from 'react-native';

export const useBarcodeScanner = () => {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);

  const requestPermissionHandler = async () => {
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) {
        Alert.alert(
          'Camera Permission Required',
          'Please enable camera permission to scan barcodes',
          [{ text: 'OK' }]
        );
      }
      return result.granted;
    }
    return true;
  };

  const handleBarCodeScanned = (
    { type, data }: { type: string; data: string },
    onScan: (data: string) => void
  ) => {
    if (!scanned) {
      setScanned(true);
      onScan(data);
      
      // Reset after 2 seconds to allow scanning again
      setTimeout(() => {
        setScanned(false);
      }, 2000);
    }
  };

  return {
    hasPermission: permission?.granted ?? null,
    scanned,
    requestPermission: requestPermissionHandler,
    handleBarCodeScanned,
    setScanned,
  };
};

