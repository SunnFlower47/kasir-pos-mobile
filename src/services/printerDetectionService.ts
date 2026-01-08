import { Platform, PermissionsAndroid } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { BluetoothManager } from 'react-native-bluetooth-escpos-printer';

// Expo Go guard
const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

// Lazy import thermal printer library (WiFi/USB) with caching
let thermalLibPromise: Promise<any | null> | null = null;
const loadThermalPrinterLibrary = async () => {
  if (isExpoGo) {
    return null;
  }
  if (thermalLibPromise) {
    return thermalLibPromise;
  }
  thermalLibPromise = (async () => {
    try {
      const lib = await import('react-native-thermal-receipt-printer-image-qr');
      if (!lib.NetPrinter && !lib.USBPrinter) {
        return null;
      }
      return lib;
    } catch (err: any) {
      const msg = err?.message || String(err || '');
      if (!msg.includes('DIRECTION')) {
        console.warn('Thermal printer library not available:', msg.substring(0, 150));
      }
      return null;
    }
  })();
  return thermalLibPromise;
};

export type PrinterType = 'bluetooth' | 'wifi' | 'usb';

export interface PrinterDevice {
  id: string;
  name: string;
  type: PrinterType;
  address?: string;
  macAddress?: string;
  isConnected: boolean;
  paired?: boolean;
}

class PrinterDetectionService {
  private bluetoothInitialized: boolean = false;
  private wifiInitialized: boolean = false;
  private usbInitialized: boolean = false;

  /**
   * Initialize Bluetooth Manager (react-native-bluetooth-escpos-printer)
   * Checks if Bluetooth is enabled and available
   */
  private async initializeBluetoothManager(): Promise<boolean> {
    if (this.bluetoothInitialized) {
      return true; // Already initialized
    }

    try {
      // Check if BluetoothManager is available (native module linked)
      if (!BluetoothManager || typeof BluetoothManager.isBluetoothEnabled !== 'function') {
        console.error('✗ BluetoothManager native module not available');
        console.error('✗ This library requires a development build. Expo Go does not support native modules.');
        console.error('✗ Please build the app with: npm run build:dev:android');
        return false;
      }

      // Check if Bluetooth is enabled (this initializes the check)
      await BluetoothManager.isBluetoothEnabled();
      this.bluetoothInitialized = true;
      return true;
    } catch (initError: any) {
      const errorMsg = initError?.message || String(initError || '');
      console.error('✗ Error initializing BluetoothManager:', errorMsg);
      
      // Check if it's a native module not linked error
      if (errorMsg.includes('null') || 
          errorMsg.includes('undefined') || 
          errorMsg.includes('Cannot read property') ||
          errorMsg.includes('not a function')) {
        console.error('✗ BluetoothManager native module not linked');
        console.error('✗ Please build the app with: npm run build:dev:android');
        return false;
      }
      
      // Even if check fails, mark as initialized so we can try other operations
      this.bluetoothInitialized = true;
      return true;
    }
  }

  /**
   * Initialize Net Printer service (WiFi)
   */
  private async initializeNetPrinter(): Promise<boolean> {
    if (this.wifiInitialized) {
      return true;
    }

    const thermalLib = await loadThermalPrinterLibrary();
    if (!thermalLib?.NetPrinter || typeof thermalLib.NetPrinter.init !== 'function') {
      console.error('✗ NetPrinter native module not available');
      return false;
    }

    try {
      await thermalLib.NetPrinter.init();
      this.wifiInitialized = true;
      return true;
    } catch (initError: any) {
      const errorMsg = initError?.message || String(initError || '');
      console.error('Error initializing NetPrinter:', errorMsg);
      return false;
    }
  }

  /**
   * Initialize USB Printer service
   */
  private async initializeUSBPrinter(): Promise<boolean> {
    if (this.usbInitialized) {
      return true;
    }

    const thermalLib = await loadThermalPrinterLibrary();
    if (!thermalLib?.USBPrinter || typeof thermalLib.USBPrinter.init !== 'function') {
      console.error('✗ USBPrinter native module not available');
      return false;
    }

    try {
      await thermalLib.USBPrinter.init();
      this.usbInitialized = true;
      return true;
    } catch (initError: any) {
      const errorMsg = initError?.message || String(initError || '');
      const errorName = initError?.name || '';
      
      // Check for PendingIntent/IllegalArgumentException errors
      if (
        errorMsg.includes('IllegalArgumentException') ||
        errorMsg.includes('PendingIntent') ||
        errorMsg.includes('RemoteException') ||
        errorName === 'IllegalArgumentException'
      ) {
        console.warn('⚠️ USBPrinter.init() failed (likely PendingIntent/package name issue). USB printing may not be available.');
        console.warn('This is usually safe to ignore if you are not using USB printers.');
        // Don't mark as initialized to prevent retry
        return false;
      }
      
      console.error('Error initializing USBPrinter:', errorMsg);
      console.error('Error details:', {
        name: errorName,
        stack: initError?.stack?.substring(0, 200),
      });
      return false;
    }
  }

  /**
   * Request Bluetooth permissions for Android 12+ (API 31+)
   * Requires BLUETOOTH_CONNECT and BLUETOOTH_SCAN permissions
   */
  private async requestBluetoothPermissions(): Promise<boolean> {
    if (Platform.OS !== 'android') {
      return true; // iOS handles permissions differently
    }

    try {
      // Check Android version
      const androidVersion = Platform.Version;
      
      // Android 12+ (API 31+) requires runtime permissions
      if (androidVersion >= 31) {
        const permissions = [
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        ];

        // Request permissions
        const granted = await PermissionsAndroid.requestMultiple(permissions);
        
        // Check if all permissions were granted
        const allGranted = Object.values(granted).every(
          (status) => status === PermissionsAndroid.RESULTS.GRANTED
        );

        if (!allGranted) {
          console.warn('Bluetooth permissions not granted:', granted);
          return false;
        }

        return true;
      } else {
        // Android 11 and below use older permissions (already in manifest)
        // But we still need LOCATION permission for Bluetooth scanning
        const locationGranted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
        );
        
        return locationGranted === PermissionsAndroid.RESULTS.GRANTED;
      }
    } catch (error: any) {
      console.error('Error requesting Bluetooth permissions:', error);
      return false;
    }
  }

  /**
   * Scan for Bluetooth printers (Bluetooth Classic via BluetoothManager)
   * Returns only printers that are actually detected/available
   */
  async scanBluetoothPrinters(): Promise<PrinterDevice[]> {
    const printers: PrinterDevice[] = [];

    try {
      // Request Bluetooth permissions first (Android 12+)
      if (Platform.OS === 'android') {
        const hasPermissions = await this.requestBluetoothPermissions();
        if (!hasPermissions) {
          console.warn('Bluetooth permissions tidak diberikan');
          return printers;
        }
      }

      // Check if Bluetooth is available
      const isAvailable = await this.checkBluetoothAvailability();
      if (!isAvailable) {
        console.warn('Bluetooth tidak tersedia di perangkat ini');
        return printers;
      }

      // Use react-native-bluetooth-escpos-printer for Bluetooth Classic devices
      // Initialize BluetoothManager first
      const initialized = await this.initializeBluetoothManager();
      if (!initialized) {
        console.error('Failed to initialize BluetoothManager. Cannot scan devices.');
        return printers;
      }

      // Helper function to parse device object
      const parseDevice = (device: any): any | null => {
        try {
          // If it's already an object, use it directly
          if (typeof device === 'object' && device !== null) {
            // Ensure it has required fields
            if (device.address || device.name) {
              return device;
            }
          }
          
          // If it's a string, try to parse as JSON
          if (typeof device === 'string') {
            try {
              const parsed = JSON.parse(device);
              if (parsed && (parsed.address || parsed.name)) {
                return parsed;
              }
            } catch {
              // If JSON parse fails, treat as device name/address
              return { name: device, address: device };
            }
          }
          
          return null;
        } catch (error) {
          console.warn('Error parsing device:', error, device);
          return null;
        }
      };

      // Store paired devices as fallback if scan fails
      let pairedDevicesFromEnable: any[] = [];
      
      // Check if Bluetooth is enabled
      const isEnabled = await BluetoothManager.isBluetoothEnabled();
      if (!isEnabled) {
        if (Platform.OS === 'android') {
          // enableBluetooth() returns paired devices immediately and initializes service
          const pairedDevicesResult = await BluetoothManager.enableBluetooth();
          if (pairedDevicesResult && Array.isArray(pairedDevicesResult) && pairedDevicesResult.length > 0) {
            pairedDevicesResult.forEach((device: any) => {
              const deviceObj = parseDevice(device);
              if (deviceObj) {
                pairedDevicesFromEnable.push(deviceObj);
              }
            });
          }
          // Wait for Bluetooth to fully enable and service to be ready
          await new Promise(resolve => setTimeout(resolve, 2000));
        } else {
          return printers;
        }
      } else {
        // Bluetooth is already enabled, but we still need to "start" the service
        // Call enableBluetooth() anyway to initialize service discovery (Android only)
        // This is safe - it won't show dialog if Bluetooth is already enabled
        if (Platform.OS === 'android') {
          try {
            const pairedDevicesResult = await BluetoothManager.enableBluetooth();
            if (pairedDevicesResult && Array.isArray(pairedDevicesResult) && pairedDevicesResult.length > 0) {
              pairedDevicesResult.forEach((device: any) => {
                const deviceObj = parseDevice(device);
                if (deviceObj) {
                  pairedDevicesFromEnable.push(deviceObj);
                }
              });
            }
            // Wait for service to be ready
            await new Promise(resolve => setTimeout(resolve, 1500));
          } catch {
            // If enableBluetooth() fails (e.g., already enabled), just wait
            await new Promise(resolve => setTimeout(resolve, 1500));
          }
        } else {
          // iOS - just wait
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }

      // Scan for devices - returns JSON string with paired and found arrays
      // Add retry logic for NOT_STARTED error
      let scanResult: string | null = null;
      let retryCount = 0;
      const maxRetries = 3;
      
      while (retryCount < maxRetries) {
        try {
          scanResult = await BluetoothManager.scanDevices();
          break; // Success, exit retry loop
        } catch (scanError: any) {
          const errorMsg = scanError?.message || String(scanError || '');
          const errorCode = scanError?.code || '';
          
          // If NOT_STARTED error, retry with delay
          if ((errorMsg === 'NOT_STARTED' || errorCode === 'DISCOVER') && retryCount < maxRetries - 1) {
            retryCount++;
            await new Promise(resolve => setTimeout(resolve, 1000 * retryCount)); // Increasing delay
            continue;
          } else {
            // Max retries reached or different error
            // Try to use paired devices from enableBluetooth() as fallback
            scanResult = null;
            break; // Exit retry loop to handle fallback
          }
        }
      }
      
      // Use paired devices collected earlier
      // If we didn't get any from enableBluetooth(), try one more time
      let allPairedDevices: any[] = [...pairedDevicesFromEnable];
      
      if (allPairedDevices.length === 0 && Platform.OS === 'android') {
        try {
          const pairedResult = await BluetoothManager.enableBluetooth();
          if (pairedResult && Array.isArray(pairedResult) && pairedResult.length > 0) {
            pairedResult.forEach((device: any) => {
              const deviceObj = parseDevice(device);
              if (deviceObj && !allPairedDevices.find(d => d.address === deviceObj.address)) {
                allPairedDevices.push(deviceObj);
              }
            });
          }
        } catch {
          // Silent fail
        }
      }

      // Parse the JSON string result if available
      let scanData: { paired?: any[]; found?: any[] } = { paired: [], found: [] };
      let scanSuccess = false;
      
      if (scanResult) {
        try {
          scanData = JSON.parse(scanResult);
          const allScannedDevices = [...(scanData.paired || []), ...(scanData.found || [])];
          if (allScannedDevices.length > 0) {
            scanSuccess = true;
          }
        } catch {
          console.warn('Failed to parse scan result, treating as empty');
        }
      }

      // Process scanned devices if available
      if (scanSuccess) {
        const allDevices = [...(scanData.paired || []), ...(scanData.found || [])];

        allDevices.forEach((device: any) => {
          const deviceObj = parseDevice(device);
          if (!deviceObj || !deviceObj.address) {
            return;
          }

          const deviceName = (deviceObj.name || '').toLowerCase();
          // More lenient filtering - accept devices with printer keywords OR devices with no name (many printers)
          // Most thermal printers don't have descriptive names, so we accept devices with no name
          const isLikelyPrinter = (
            deviceName.includes('printer') ||
            deviceName.includes('print') ||
            deviceName.includes('esc') ||
            deviceName.includes('pos') ||
            deviceName.includes('thermal') ||
            deviceName.includes('receipt') ||
            deviceName.includes('epson') ||
            deviceName.includes('xprinter') ||
            deviceName.includes('rk-') ||
            deviceName.includes('rp-') ||
            deviceName.includes('bluetooth') ||
            deviceName.length === 0 || // Accept devices with no name (common for printers)
            !deviceObj.name // Accept devices without name property
          );

          if (isLikelyPrinter) {
            // Check if already added (avoid duplicates)
            const existingIndex = printers.findIndex(p => p.macAddress === deviceObj.address);
            if (existingIndex === -1) {
              const isPaired = (scanData.paired || []).some((d: any) => {
                const dObj = parseDevice(d);
                return dObj && dObj.address === deviceObj.address;
              });
              
              printers.push({
                id: `bluetooth-${deviceObj.address || deviceObj.name || Math.random()}`,
                name: deviceObj.name || 'Unknown Bluetooth Device',
                type: 'bluetooth',
                macAddress: deviceObj.address,
                isConnected: false,
                paired: isPaired,
              });
            }
          }
        });
      }

      // IMPORTANT: Always include paired devices as fallback, even if scan succeeded
      // This ensures we don't miss printers that are paired but not currently discoverable
      if (allPairedDevices.length > 0) {
        allPairedDevices.forEach((deviceObj: any) => {
          // Skip if already added from scan
          const existingIndex = printers.findIndex(p => p.macAddress === deviceObj.address);
          if (existingIndex === -1) {
            // Add ALL paired devices - user can identify which one is their printer
            printers.push({
              id: `bluetooth-${deviceObj.address || deviceObj.name || Math.random()}`,
              name: deviceObj.name || 'Unknown Bluetooth Device',
              type: 'bluetooth',
              macAddress: deviceObj.address,
              isConnected: false,
              paired: true,
            });
          }
        });
      }

      // Remove duplicates based on MAC address
      const uniquePrinters = printers.filter((printer, index, self) =>
        index === self.findIndex((p) => p.macAddress === printer.macAddress)
      );

      return uniquePrinters;
    } catch (error: any) {
      console.error('Error in scanBluetoothPrinters:', error?.message || error);
      return [];
    }
  }

  /**
   * Scan for WiFi printers
   * Note: WiFi printer auto-discovery is limited on mobile devices
   * Users should add WiFi printers manually via IP address
   */
  async scanWifiPrinters(): Promise<PrinterDevice[]> {
    try {
      // Check if we're in Expo Go (won't work with native modules)
      if (isExpoGo) {
        return [];
      }

      const thermalLib = await loadThermalPrinterLibrary();
      if (!thermalLib?.NetPrinter) {
        console.warn('⚠️ NetPrinter module not available (library missing or not linked). Skipping WiFi scan.');
        console.warn('ℹ️ You can add WiFi printers manually by entering the IP address in Printer Settings.');
        return [];
      }

      const initialized = await this.initializeNetPrinter();
      if (!initialized) {
        console.error('Failed to initialize NetPrinter. Cannot scan devices.');
        console.warn('ℹ️ You can add WiFi printers manually by entering the IP address in Printer Settings.');
        return [];
      }

      // WiFi printer auto-discovery limitations on mobile:
      // - Cannot easily scan IP ranges (requires network admin tools)
      // - mDNS/Bonjour discovery may not work on all Android devices
      // - Port scanning (9100) is slow and may be blocked
      // 
      // Best practice: Users should add WiFi printers manually via IP address
      // The printer IP can usually be found in:
      // - Printer settings menu (Network Settings)
      // - Router admin panel (connected devices)
      // - Printer's built-in web interface
      
      
      // Note: We return empty array here because auto-discovery is not feasible
      // Users must add WiFi printers manually
      return [];
    } catch (error: any) {
      console.error('Error in scanWifiPrinters:', error?.message || error);
      return [];
    }
  }

  /**
   * Scan for USB printers (limited on mobile, usually requires OTG)
   * Note: Currently disabled due to native code crash issues
   */
  async scanUsbPrinters(): Promise<PrinterDevice[]> {
    try {
      // USB printer support on mobile is limited
      // Usually requires USB OTG adapter and special drivers
      
      // Check if we're in Expo Go (won't work with native modules)
      if (isExpoGo) {
        return [];
      }

      const thermalLib = await loadThermalPrinterLibrary();
      if (!thermalLib?.USBPrinter) {
        console.warn('⚠️ USBPrinter module not available (library missing or not linked). Skipping USB scan.');
        console.warn('ℹ️ USB printers require USB OTG adapter and may need to be added manually.');
        return [];
      }

      // DISABLED: USBPrinter.init() causes IllegalArgumentException/PendingIntent errors
      // This error occurs in native code before JavaScript can catch it, causing app crashes
      // The error is: IllegalArgumentException: com.sunflower47.kasirposapp
      // It happens at USBPrinterAdapter.init() -> PendingIntent.getBroadcast()
      // 
      // Root cause: Package name mismatch or manifest configuration issue
      // Workaround: USB printers can be added manually using Device ID
      // 
      // TODO: Fix native code configuration:
      //   1. Verify package name matches in AndroidManifest.xml
      //   2. Check PendingIntent configuration in native USB printer adapter
      //   3. Consider using alternative USB detection method
      
      
      return [];
    } catch (error: any) {
      console.error('Error in scanUsbPrinters:', error?.message || error);
      return [];
    }
  }

  /**
   * Scan all available printers (Bluetooth, WiFi, USB)
   */
  async scanAllPrinters(): Promise<PrinterDevice[]> {
    const allPrinters: PrinterDevice[] = [];

    try {
      // Scan Bluetooth printers (with error handling)
      try {
        const bluetoothPrinters = await this.scanBluetoothPrinters();
        allPrinters.push(...bluetoothPrinters);
      } catch (error: any) {
        console.warn('⚠️  Error scanning Bluetooth printers:', error?.message || error);
        // Continue with other scan types
      }

      // Scan WiFi printers (with error handling)
      try {
        const wifiPrinters = await this.scanWifiPrinters();
        allPrinters.push(...wifiPrinters);
      } catch (error: any) {
        console.warn('⚠️  Error scanning WiFi printers:', error?.message || error);
        // Continue with other scan types
      }

      // Scan USB printers (with error handling)
      try {
        const usbPrinters = await this.scanUsbPrinters();
        allPrinters.push(...usbPrinters);
      } catch (error: any) {
        console.warn('⚠️  Error scanning USB printers:', error?.message || error);
        // Don't crash, just log and continue
      }

      // Remove duplicates based on address/macAddress
      const uniquePrinters = this.removeDuplicatePrinters(allPrinters);

      return uniquePrinters;
    } catch (error: any) {
      console.error('✗ Critical error in scanAllPrinters:', error?.message || error);
      // Return whatever we have so far
      return allPrinters;
    }
  }

  /**
   * Check if Bluetooth is available on the device
   */
  private async checkBluetoothAvailability(): Promise<boolean> {
    try {
      // Check if Bluetooth is supported on platform
      if (Platform.OS === 'web' || Platform.OS === 'ios') {
        // iOS might have restrictions
        return false; // Or implement iOS-specific check
      }

      // For Android, check if Bluetooth is enabled
      // You would use a library like @react-native-community/bluetooth
      // or react-native-bluetooth-escpos-printer's checkState method
      
      return true; // Assume available for now
    } catch (error) {
      console.error('Error checking Bluetooth availability:', error);
      return false;
    }
  }

  /**
   * Scan common printer IP addresses on local network
   * This is a helper method - in production, use proper network scanning
   */
  private async scanCommonPrinterIPs(): Promise<PrinterDevice[]> {
    const printers: PrinterDevice[] = [];

    // This would typically ping common IP ranges or use network discovery
    // For now, we'll check saved manual entries
    // In production, implement proper network scanning or rely on backend API

    return printers;
  }

  /**
   * Remove duplicate printers based on address or macAddress
   */
  private removeDuplicatePrinters(printers: PrinterDevice[]): PrinterDevice[] {
    const seen = new Set<string>();
    return printers.filter(printer => {
      const key = printer.macAddress || printer.address || printer.id;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
  }

  /**
   * Save a printer configuration locally
   */
  async savePrinter(printer: PrinterDevice): Promise<void> {
    try {
      const key = `saved${printer.type.charAt(0).toUpperCase() + printer.type.slice(1)}Printers`;
      const saved = await AsyncStorage.getItem(key);
      let printers: PrinterDevice[] = saved ? JSON.parse(saved) : [];
      
      // Check if printer already exists
      const exists = printers.find(
        p => (p.macAddress && p.macAddress === printer.macAddress) ||
             (p.address && p.address === printer.address) ||
             p.id === printer.id
      );

      if (!exists) {
        printers.push(printer);
      } else {
        // Update existing printer
        printers = printers.map(p => 
          (p.macAddress && p.macAddress === printer.macAddress) ||
          (p.address && p.address === printer.address) ||
          p.id === printer.id
            ? printer
            : p
        );
      }

      await AsyncStorage.setItem(key, JSON.stringify(printers));
    } catch (error) {
      console.error('Error saving printer:', error);
      throw error;
    }
  }

  /**
   * Test connection to a printer
   */
  async testConnection(printer: PrinterDevice): Promise<boolean> {
    try {
      switch (printer.type) {
        case 'bluetooth':
          return await this.testBluetoothConnection(printer);
        case 'wifi':
          return await this.testWifiConnection(printer);
        case 'usb':
          return await this.testUsbConnection(printer);
        default:
          return false;
      }
    } catch (error) {
      console.error('Error testing printer connection:', error);
      return false;
    }
  }

  private async testBluetoothConnection(printer: PrinterDevice): Promise<boolean> {
    try {
      // Request Bluetooth permissions first (Android 12+)
      if (Platform.OS === 'android') {
        const hasPermissions = await this.requestBluetoothPermissions();
        if (!hasPermissions) {
          console.warn('Bluetooth permissions tidak diberikan untuk test connection');
          return false;
        }
      }

      if (!printer.macAddress) {
        console.warn('Printer MAC address not available');
        return false;
      }

      // Use react-native-thermal-receipt-printer-image-qr BLEPrinter to test connection
      // Check if we're in Expo Go (won't work with native modules)
      const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
      if (isExpoGo) {
        return printer.isConnected === true; // Fallback to previous status
      }

      try {
        // Try to connect using BluetoothManager
        if (!printer.macAddress) {
          console.warn('Printer MAC address not available');
          return false;
        }

        // Initialize BluetoothManager first
        const initialized = await this.initializeBluetoothManager();
        if (!initialized) {
          console.error('Failed to initialize BluetoothManager for connection test.');
          return printer.isConnected === true; // Fallback to previous status
        }

        // Connect to printer (will prompt for pairing if not already paired)
        await BluetoothManager.connect(printer.macAddress);
        
        // Connection successful - don't unpair, just return true
        // The connection will remain for actual printing
        return true;
      } catch {
        // Fallback: check if printer was previously connected
        return printer.isConnected === true;
      }
    } catch (error) {
      console.error('Error testing Bluetooth connection:', error);
      return false;
    }
  }

  private async testWifiConnection(printer: PrinterDevice): Promise<boolean> {
    try {
      if (!printer.address) {
        console.warn('Printer address not available');
        return false;
      }

      // Validate IP address format
      const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/;
      if (!ipRegex.test(printer.address)) {
        return false;
      }

      // Try to ping the printer IP address
      // For React Native, we need to use a library or backend API
      // Example with backend API:
      /*
      try {
        const response = await apiService.get(`/printers/test-connection`, {
          params: { type: 'wifi', address: printer.address }
        });
        return response.success && response.data?.connected === true;
      } catch (error) {
        return false;
      }
      */

      // For now, can't actually test without proper implementation
      // Only return true if printer is explicitly marked as connected
      // In production, this should ping the printer or check via backend
      return printer.isConnected === true;
    } catch (error) {
      console.error('Error testing WiFi connection:', error);
      return false;
    }
  }

  private async testUsbConnection(printer: PrinterDevice): Promise<boolean> {
    try {
      // USB connection testing
      // Usually requires checking if device is connected via USB OTG
      // For Android with USB OTG, you might use:
      // - usb-serial-for-android
      // - react-native-usb-printer
      
      // For now, only return true if printer is explicitly marked as connected
      // In production, this should check USB device list
      return printer.isConnected === true;
    } catch (error) {
      console.error('Error testing USB connection:', error);
      return false;
    }
  }

  /**
   * Connect to a printer
   */
  async connectToPrinter(printer: PrinterDevice): Promise<boolean> {
    try {
      // Check if we're in Expo Go for Bluetooth printers
      if (printer.type === 'bluetooth') {
        const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
        if (isExpoGo) {
          return false;
        }

        // Request Bluetooth permissions first (Android 12+)
        if (Platform.OS === 'android') {
          const hasPermissions = await this.requestBluetoothPermissions();
          if (!hasPermissions) {
            console.warn('Bluetooth permissions tidak diberikan untuk connect');
            return false;
          }
        }
      }

      const connected = await this.testConnection(printer);
      if (connected) {
        printer.isConnected = true;
        await this.savePrinter(printer);
      }
      return connected;
    } catch (error) {
      console.error('Error connecting to printer:', error);
      return false;
    }
  }

  /**
   * Disconnect from a printer
   */
  async disconnectFromPrinter(printer: PrinterDevice): Promise<void> {
    try {
      if (printer.type === 'bluetooth' && printer.macAddress) {
        // Check if we're in Expo Go (won't work with native modules)
        const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
        if (isExpoGo) {
          // Just update the status, skip actual disconnect in Expo Go
          printer.isConnected = false;
          await this.savePrinter(printer);
          return;
        }

        // Request Bluetooth permissions first (Android 12+)
        if (Platform.OS === 'android') {
          const hasPermissions = await this.requestBluetoothPermissions();
          if (!hasPermissions) {
            console.warn('Bluetooth permissions tidak diberikan untuk disconnect');
            printer.isConnected = false;
            await this.savePrinter(printer);
            return;
          }
        }

        try {
          // Disconnect using BluetoothManager
          const initialized = await this.initializeBluetoothManager();
          if (initialized && printer.macAddress) {
            // Unpair to disconnect
            await BluetoothManager.unpair(printer.macAddress).catch(() => {
              // Ignore disconnect errors
            });
          }
        } catch (btError: any) {
          // Ignore errors if native module not available
          if (!btError.message || (
            !btError.message.includes('DIRECTION') && 
            !btError.message.includes('null') &&
            !btError.message.includes('EventEmitter') &&
            !btError.message.includes('Cannot read property') &&
            !btError.message.includes('undefined')
          )) {
          }
        }
      }
      
      printer.isConnected = false;
      await this.savePrinter(printer);
    } catch (error) {
      console.error('Error disconnecting from printer:', error);
    }
  }
}

// Don't instantiate at module load time - only create instance when actually accessed
// This prevents native module evaluation during module loading
let _printerDetectionServiceInstance: PrinterDetectionService | null = null;

const createPrinterDetectionService = (): PrinterDetectionService => {
  if (!_printerDetectionServiceInstance) {
    _printerDetectionServiceInstance = new PrinterDetectionService();
  }
  return _printerDetectionServiceInstance;
};

// Export a proxy that only creates instance when properties are accessed
// This ensures no code runs during module import
export const printerDetectionService = new Proxy({} as PrinterDetectionService, {
  get(_target, prop) {
    const service = createPrinterDetectionService();
    const value = (service as any)[prop];
    if (typeof value === 'function') {
      return value.bind(service);
    }
    return value;
  }
}) as PrinterDetectionService;

export default printerDetectionService;

