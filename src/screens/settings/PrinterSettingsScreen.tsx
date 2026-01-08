import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Switch,
  Alert,
  Modal,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { theme } from '../../constants/theme';
import ProfessionalHeader from '../../components/layout/ProfessionalHeader';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import EmptyState from '../../components/common/EmptyState';
import { RootStackParamList } from '../../navigation/AppNavigator';
import { apiService } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import storage from '../../services/storage';
import { printerService } from '../../services/printerService';

type NavigationProp = StackNavigationProp<RootStackParamList>;

type PrinterType = 'bluetooth' | 'wifi' | 'usb';
type PrinterTemplate = '58mm' | 'simple' | 'detailed' | 'invoice';
type PaperSize = '58mm' | '80mm' | 'A4';
type FontSize = 'small' | 'normal' | 'large';

interface PrinterDevice {
  id: string;
  name: string;
  type: PrinterType;
  address?: string;
  macAddress?: string;
  isConnected: boolean;
}

interface PrinterConfig {
  template: PrinterTemplate;
  scale: number;
  autoScale: boolean;
  paperSize: PaperSize;
  fontSize: FontSize;
  printLogo: boolean;
  printHeader: boolean;
  printFooter: boolean;
  printCopies: number;
  autoPrint: boolean;
  printCustomerCopy: boolean;
}

const PrinterSettingsScreen = () => {
  const navigation = useNavigation<NavigationProp>();
  const toast = useToast();
  const [selectedPrinter, setSelectedPrinter] = useState<PrinterDevice | null>(null);
  const [availablePrinters, setAvailablePrinters] = useState<PrinterDevice[]>([]);
  const [scanning, setScanning] = useState(false);
  const [scanType, setScanType] = useState<'all' | 'bluetooth' | 'wifi' | 'usb' | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<'unknown' | 'connected' | 'disconnected'>('unknown');
  const [testingConnection, setTestingConnection] = useState(false);
  const [testingPrint, setTestingPrint] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showManualInput, setShowManualInput] = useState(false);
  const [manualIpAddress, setManualIpAddress] = useState('');
  const [manualPrinterName, setManualPrinterName] = useState('');
  const [manualPrinterType, setManualPrinterType] = useState<PrinterType>('wifi');

  const [config, setConfig] = useState<PrinterConfig>({
    template: '58mm',
    scale: 90,
    autoScale: true,
    paperSize: '58mm',
    fontSize: 'normal',
    printLogo: true,
    printHeader: true,
    printFooter: true,
    printCopies: 1,
    autoPrint: false,
    printCustomerCopy: false,
  });

  const loadSettings = useCallback(async () => {
    // Load mobile-specific settings from local storage first
    try {
      const savedSettings = await storage.getItem('printerSettings');
      if (savedSettings) {
        try {
          const parsed = JSON.parse(savedSettings);
          setConfig(prev => ({
            ...prev,
            // Mobile-specific settings from local storage (not synced with backend)
            template: parsed.template || prev.template,
            scale: parsed.scale || prev.scale,
            autoScale: parsed.autoScale !== undefined ? parsed.autoScale : prev.autoScale,
            paperSize: parsed.paperSize || prev.paperSize, // Paper size is hardware-specific, local only
          }));
        } catch (e) {
          console.error('Failed to parse saved settings:', e);
        }
      }
    } catch (error) {
      console.warn('Failed to load settings from local storage:', error);
    }

    // Load shared settings from backend (synced with web/backend)
    try {
      const response = await apiService.getSettings();
      if (response.success && response.data) {
        const printerSettings = flattenSettings(response.data).printer || {};
        
        // Helper function to parse boolean values from database
        const parseBoolean = (value: any): boolean => {
          if (value === true || value === '1' || value === 1) return true;
          if (value === false || value === '0' || value === 0) return false;
          return false;
        };
        
        setConfig(prev => ({
          ...prev,
          // Shared settings from backend (synced with web/backend)
          // Note: template, scale, autoScale, paperSize are mobile-specific (hardware-dependent) and NOT loaded from backend
          fontSize: (printerSettings.font_size as FontSize) || prev.fontSize,
          // Use receipt_show_logo from backend (sync with web), fallback to print_logo for backward compatibility
          printLogo: printerSettings.receipt_show_logo !== undefined 
            ? parseBoolean(printerSettings.receipt_show_logo)
            : (printerSettings.print_logo !== undefined 
              ? parseBoolean(printerSettings.print_logo) 
              : prev.printLogo),
          printHeader: printerSettings.print_header !== undefined 
            ? parseBoolean(printerSettings.print_header) 
            : prev.printHeader,
          printFooter: printerSettings.print_footer !== undefined 
            ? parseBoolean(printerSettings.print_footer) 
            : prev.printFooter,
          printCopies: printerSettings.print_copies !== undefined 
            ? parseInt(printerSettings.print_copies) 
            : prev.printCopies,
          autoPrint: printerSettings.auto_print !== undefined 
            ? parseBoolean(printerSettings.auto_print) 
            : prev.autoPrint,
          printCustomerCopy: printerSettings.print_customer_copy !== undefined 
            ? parseBoolean(printerSettings.print_customer_copy) 
            : prev.printCustomerCopy,
        }));
      }
    } catch (error) {
      console.warn('Failed to load settings from backend, using local fallback:', error);
    }
  }, []);


  const loadSelectedPrinter = useCallback(async () => {
    try {
      const savedPrinter = await storage.getItem('selectedPrinter');
      if (savedPrinter) {
        const printer = JSON.parse(savedPrinter);
        setSelectedPrinter(printer);
        setConnectionStatus(printer.isConnected ? 'connected' : 'disconnected');
      }
    } catch (error) {
      console.error('Error loading selected printer:', error);
    }
  }, []);

  const loadSavedPrinters = useCallback(async () => {
    try {
      const savedPrinters: PrinterDevice[] = [];
      
      // Load Bluetooth printers
      try {
        const savedBluetooth = await storage.getItem('savedBluetoothPrinters');
        if (savedBluetooth) {
          const bluetoothPrinters = JSON.parse(savedBluetooth);
          savedPrinters.push(...bluetoothPrinters);
        }
      } catch (error) {
        console.error('Error loading saved Bluetooth printers:', error);
      }
      
      // Load WiFi printers
      try {
        const savedWifi = await storage.getItem('savedWifiPrinters');
        if (savedWifi) {
          const wifiPrinters = JSON.parse(savedWifi);
          savedPrinters.push(...wifiPrinters);
        }
      } catch (error) {
        console.error('Error loading saved WiFi printers:', error);
      }
      
      // Load USB printers
      try {
        const savedUsb = await storage.getItem('savedUsbPrinters');
        if (savedUsb) {
          const usbPrinters = JSON.parse(savedUsb);
          savedPrinters.push(...usbPrinters);
        }
      } catch (error) {
        console.error('Error loading saved USB printers:', error);
      }
      
      if (savedPrinters.length > 0) {
        setAvailablePrinters(savedPrinters);
        console.log(`Loaded ${savedPrinters.length} saved printers from storage`);
      }
    } catch (error) {
      console.error('Error loading saved printers:', error);
    }
  }, []);

  useEffect(() => {
    loadSettings();
    loadSelectedPrinter();
    // Don't auto-scan on mount - it's slow and blocks UI
    // Let user trigger scan manually via button
  }, [loadSettings, loadSelectedPrinter]);
  
  // Load saved printers on mount and when screen is focused
  useFocusEffect(
    useCallback(() => {
      loadSavedPrinters();
    }, [loadSavedPrinters])
  );
  
  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (scanTimeoutRef.current) {
        clearTimeout(scanTimeoutRef.current);
      }
    };
  }, []);

  const flattenSettings = (settingsResponse: any): { printer: any; company: any } => {
    const flatPrinter: any = {};
    const flatCompany: any = {};

    Object.values(settingsResponse).forEach((group: any) => {
      if (Array.isArray(group)) {
        group.forEach((setting: any) => {
          const key = setting.key;
          let value = setting.value;

          if (setting.type === 'boolean') {
            value = value === '1' || value === true;
          } else if (setting.type === 'integer') {
            value = parseInt(value) || 0;
          }

          const printerKeys = [
            // Shared settings (synced with web/backend)
            'print_logo', 'receipt_show_logo', 'print_header',
            'print_footer', 'font_size', 'print_copies', 'auto_print',
            'print_customer_copy',
            // Mobile-specific settings (not synced, but may exist in backend for backward compatibility)
            'printer_template', 'printer_scale', 'printer_auto_scale', 'paper_size', 'receipt_paper_size', 'printer_name', 'printer_type'
          ];

          if (printerKeys.includes(key)) {
            flatPrinter[key] = value;
          } else {
            flatCompany[key] = value;
          }
        });
      }
    });

    return { printer: flatPrinter, company: flatCompany };
  };

  const scanPrinters = useCallback(async (type: 'all' | 'bluetooth' | 'wifi' | 'usb' = 'all') => {
    // Prevent multiple simultaneous scans
    if (scanning) {
      return;
    }

    setScanning(true);
    setScanType(type);
    try {
      // Lazy load printerDetectionService
      const { printerDetectionService } = await import('../../services/printerDetectionService');
      
      let discoveredPrinters: PrinterDevice[] = [];
      let errorMessage = '';
      
      // Scan berdasarkan tipe
      switch (type) {
        case 'bluetooth':
          toast.info('Memindai printer Bluetooth...');
          try {
            discoveredPrinters = await printerDetectionService.scanBluetoothPrinters();
            if (discoveredPrinters.length === 0) {
              errorMessage = 'Tidak ada printer Bluetooth ditemukan.\n\nPastikan:\n• Bluetooth aktif di perangkat\n• Printer sudah di-pair dengan perangkat\n• Permission Bluetooth sudah diberikan\n• Perangkat printer dalam jangkauan';
              toast.warning('Tidak ada printer Bluetooth ditemukan');
            } else {
              toast.success(`${discoveredPrinters.length} printer Bluetooth ditemukan`);
            }
          } catch (error: any) {
            console.error('Error scanning Bluetooth printers:', error);
            if (error.message && error.message.includes('BLUETOOTH_CONNECT')) {
              errorMessage = 'Permission Bluetooth diperlukan.\n\nSilakan berikan permission Bluetooth di pengaturan aplikasi untuk memindai printer.';
            } else if (error.message && error.message.includes('Native module')) {
              errorMessage = 'Modul Bluetooth tidak tersedia.\n\nPastikan aplikasi sudah di-build dengan development build (bukan Expo Go).';
            } else {
              errorMessage = `Gagal memindai printer Bluetooth:\n${error.message || 'Pastikan Bluetooth aktif dan printer sudah di-pair.'}`;
            }
            toast.error(errorMessage);
          }
          break;
          
        case 'wifi':
          toast.info('Memindai printer WiFi...');
          try {
            discoveredPrinters = await printerDetectionService.scanWifiPrinters();
            if (discoveredPrinters.length === 0) {
              errorMessage = 'Tidak ada printer WiFi ditemukan.\n\nPastikan:\n• Printer dan perangkat terhubung ke WiFi yang sama\n• Printer memiliki IP address yang valid\n• Printer sudah dikonfigurasi untuk jaringan';
              toast.warning('Tidak ada printer WiFi ditemukan');
            } else {
              toast.success(`${discoveredPrinters.length} printer WiFi ditemukan`);
            }
          } catch (error: any) {
            console.error('Error scanning WiFi printers:', error);
            errorMessage = `Gagal memindai printer WiFi:\n${error.message || 'Pastikan perangkat terhubung ke WiFi dan printer dalam jaringan yang sama.'}`;
            toast.error(errorMessage);
          }
          break;
          
        case 'usb':
          toast.info('Memindai printer USB...');
          try {
            discoveredPrinters = await printerDetectionService.scanUsbPrinters();
            if (discoveredPrinters.length === 0) {
              errorMessage = 'Tidak ada printer USB ditemukan.\n\nPastikan:\n• Printer terhubung via kabel USB ke perangkat\n• Kabel USB tidak rusak\n• Driver printer sudah terinstall';
              toast.warning('Tidak ada printer USB ditemukan');
            } else {
              toast.success(`${discoveredPrinters.length} printer USB ditemukan`);
            }
          } catch (error: any) {
            console.error('Error scanning USB printers:', error);
            errorMessage = `Gagal memindai printer USB:\n${error.message || 'Pastikan printer terhubung via USB dan driver sudah terinstall.'}`;
            toast.error(errorMessage);
          }
          break;
          
        case 'all':
        default:
          toast.info('Memindai semua jenis printer...');
          try {
            discoveredPrinters = await printerDetectionService.scanAllPrinters();
            if (discoveredPrinters.length === 0) {
              errorMessage = 'Tidak ada printer ditemukan.\n\nCoba scan secara terpisah:\n• Scan Bluetooth untuk printer Bluetooth\n• Scan WiFi untuk printer jaringan\n• Scan USB untuk printer USB';
            } else {
              toast.success(`${discoveredPrinters.length} printer ditemukan`);
            }
          } catch (error: any) {
            console.error('Error scanning all printers:', error);
            errorMessage = `Gagal memindai printer:\n${error.message || 'Coba scan secara terpisah untuk mendapatkan error yang lebih spesifik.'}`;
            toast.error(errorMessage);
          }
          break;
      }

      // Update available printers
      if (discoveredPrinters.length > 0) {
        setAvailablePrinters(prev => {
          // Merge dengan printer yang sudah ada (jika scan terpisah)
          const merged = [...prev];
          discoveredPrinters.forEach(newPrinter => {
            const existingIndex = merged.findIndex(p => p.id === newPrinter.id);
            if (existingIndex >= 0) {
              merged[existingIndex] = newPrinter;
            } else {
              merged.push(newPrinter);
            }
          });
          return merged;
        });
      } else if (type !== 'all') {
        // Jika scan terpisah tidak menemukan, tetap tampilkan error
        // tapi tidak clear printer yang sudah ada
        return;
      } else {
        // Jika scan all tidak menemukan, clear list
        setAvailablePrinters([]);
      }

      // Auto-select jika belum ada yang dipilih
      if (!selectedPrinter && discoveredPrinters.length > 0) {
        const connectedPrinter = discoveredPrinters.find(p => p.isConnected === true);
        if (connectedPrinter) {
          setSelectedPrinter(connectedPrinter);
          setConnectionStatus('connected');
        } else {
          // Select first printer if none are connected, but status is disconnected
          setSelectedPrinter(discoveredPrinters[0]);
          setConnectionStatus('disconnected');
        }
      }
      
      // Update selected printer status if it's in the list
      if (selectedPrinter) {
        const updatedPrinter = discoveredPrinters.find(p => p.id === selectedPrinter.id) ||
          availablePrinters.find(p => p.id === selectedPrinter.id);
        if (updatedPrinter) {
          setSelectedPrinter(updatedPrinter);
          setConnectionStatus(updatedPrinter.isConnected ? 'connected' : 'disconnected');
        }
      }
    } catch (error: any) {
      console.error('Error scanning printers:', error);
      toast.error(error.message || 'Gagal memindai printer. Coba scan secara terpisah untuk error yang lebih jelas.');
    } finally {
      setScanning(false);
      setScanType(null);
    }
  }, [scanning, selectedPrinter, availablePrinters, toast]);
  
  // Debounced scan function to prevent spam clicking
  const scanTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const debouncedScanPrinters = useCallback((type: 'all' | 'bluetooth' | 'wifi' | 'usb' = 'all') => {
    if (scanTimeoutRef.current) {
      clearTimeout(scanTimeoutRef.current);
    }
    scanTimeoutRef.current = setTimeout(() => {
      scanPrinters(type);
    }, 300);
  }, [scanPrinters]);

  const connectPrinter = useCallback(async (printer: PrinterDevice) => {
    try {
      // Lazy load printerDetectionService
      const { printerDetectionService } = await import('../../services/printerDetectionService');
      
      toast.info(`Menghubungkan ke printer "${printer.name}"...`);
      
      // First, verify printer is actually available
      const isAvailable = await printerDetectionService.testConnection(printer);
      
      if (!isAvailable) {
        toast.error(`Printer "${printer.name}" tidak dapat dijangkau. Pastikan printer aktif dan dalam jangkauan.`);
        return;
      }
      
      // Use printer detection service to connect
      const connected = await printerDetectionService.connectToPrinter(printer);
      
      if (connected) {
        const updatedPrinter = { ...printer, isConnected: true };
        setSelectedPrinter(updatedPrinter);
        setConnectionStatus('connected');
        await storage.setItem('selectedPrinter', JSON.stringify(updatedPrinter));
        
        // Update in available printers list
        setAvailablePrinters(prev => 
          prev.map(p => p.id === printer.id ? updatedPrinter : p)
        );
        
        // Ensure printer is saved to storage (connectToPrinter already saves, but ensure it's done)
        try {
          await printerDetectionService.savePrinter(updatedPrinter);
        } catch (saveError) {
          console.warn('Error saving connected printer:', saveError);
          // Non-critical, continue
        }
        
        toast.success(`Printer "${printer.name}" berhasil terhubung`);
      } else {
        toast.error(`Gagal menghubungkan ke printer "${printer.name}". Pastikan printer aktif, driver terinstall, dan dalam jangkauan.`);
        setConnectionStatus('disconnected');
      }
    } catch (error: any) {
      console.error('Error connecting printer:', error);
      setConnectionStatus('disconnected');
      toast.error(error.message || `Gagal menghubungkan printer "${printer.name}". Pastikan printer aktif dan dalam jangkauan.`);
    }
  }, [toast]);

  const disconnectPrinter = useCallback(async () => {
    if (selectedPrinter) {
      try {
        // Lazy load printerDetectionService
        const { printerDetectionService } = await import('../../services/printerDetectionService');
        await printerDetectionService.disconnectFromPrinter(selectedPrinter);
        const updatedPrinter = { ...selectedPrinter, isConnected: false };
        setSelectedPrinter(updatedPrinter);
        setConnectionStatus('disconnected');
        await storage.setItem('selectedPrinter', JSON.stringify(updatedPrinter));
        
        // Update in available printers list
        setAvailablePrinters(prev => 
          prev.map(p => p.id === selectedPrinter.id ? updatedPrinter : p)
        );
        
        toast.success('Printer terputus');
      } catch (error: any) {
        console.error('Error disconnecting printer:', error);
        toast.error(error.message || 'Gagal memutuskan printer');
      }
    }
  }, [selectedPrinter, toast]);

  const testConnection = async () => {
    if (!selectedPrinter) {
      toast.error('Pilih printer terlebih dahulu');
      return;
    }

    setTestingConnection(true);
    try {
      // Check if printer is actually connected first
      if (!selectedPrinter.isConnected) {
        toast.error('Printer belum terhubung. Silakan hubungkan printer terlebih dahulu.');
        setConnectionStatus('disconnected');
        setTestingConnection(false);
        return;
      }

      toast.info('Menguji koneksi printer...');
      
      // Lazy load printerDetectionService
      const { printerDetectionService } = await import('../../services/printerDetectionService');
      
      // Try to test connection using printer detection service
      const isConnected = await printerDetectionService.testConnection(selectedPrinter);
      
      // Also check the actual connection status
      const currentPrinter = availablePrinters.find(p => p.id === selectedPrinter.id);
      const actuallyConnected = currentPrinter?.isConnected || false;
      
      if (isConnected && actuallyConnected) {
        setConnectionStatus('connected');
        toast.success(`Printer "${selectedPrinter.name}" terhubung dan siap!`);
      } else {
        setConnectionStatus('disconnected');
        // Update printer status if disconnected
        if (selectedPrinter.isConnected) {
          const updatedPrinter = { ...selectedPrinter, isConnected: false };
          setSelectedPrinter(updatedPrinter);
          setAvailablePrinters(prev => 
            prev.map(p => p.id === selectedPrinter.id ? updatedPrinter : p)
          );
        }
        toast.error(`Printer "${selectedPrinter.name}" tidak dapat dijangkau. Pastikan printer aktif, terhubung, dan dalam jangkauan.`);
      }
    } catch (error: any) {
      setConnectionStatus('disconnected');
      toast.error(error.message || 'Gagal menguji koneksi printer. Pastikan printer sudah terhubung.');
    } finally {
      setTestingConnection(false);
    }
  };

  const testPrint = async () => {
    if (!selectedPrinter) {
      toast.error('Pilih printer terlebih dahulu');
      return;
    }

    // Check if printer is actually connected
    const currentPrinter = availablePrinters.find(p => p.id === selectedPrinter.id);
    if (!selectedPrinter.isConnected || !currentPrinter?.isConnected || connectionStatus !== 'connected') {
      toast.error('Printer belum terhubung. Silakan hubungkan dan test koneksi terlebih dahulu.');
      return;
    }

    setTestingPrint(true);
    try {
      toast.info('Mengirim test print ke printer...');
      
      // Load printer service and generate test receipt
      await printerService.loadSettings();
      
      // Create test receipt data
      const testReceiptData = {
        transaction_id: 'TEST-' + Date.now(),
        date: new Date().toLocaleDateString('id-ID'),
        time: new Date().toLocaleTimeString('id-ID'),
        cashier_name: 'Test Print',
        customer_name: undefined,
        items: [
          {
            name: 'Test Product 1',
            quantity: 1,
            price: 10000,
            total: 10000,
          },
          {
            name: 'Test Product 2',
            quantity: 2,
            price: 5000,
            total: 10000,
          },
        ],
        subtotal: 20000,
        tax: 0,
        discount: 0,
        total: 20000,
        payment_method: 'Cash',
        paid_amount: 25000,
        change: 5000,
        company_name: 'KASIR POS SYSTEM',
        company_address: 'Alamat Toko',
        company_phone: 'Telp: -',
        receipt_footer: 'Ini adalah test print',
      };

      // Try to print
      const printSuccess = await printerService.printReceipt(testReceiptData);
      
      if (printSuccess) {
        toast.success(`Test print berhasil dikirim ke printer "${selectedPrinter.name}"!`);
      }
    } catch (error: any) {
      console.error('Test print error:', error);
      
      // Show user-friendly error message
      const errorMessage = error?.message || 'Gagal melakukan test print. Pastikan printer terhubung dan driver sudah terinstall.';
      toast.error(errorMessage);
      
      // Show alert for more detailed error information if message contains multiple lines
      if (errorMessage.includes('\n')) {
        setTimeout(() => {
          Alert.alert('Gagal Test Print', errorMessage, [{ text: 'OK' }]);
        }, 500);
      }
    } finally {
      setTestingPrint(false);
    }
  };

  const saveSettings = async () => {
    setLoading(true);
    try {
      // Save to local storage first
      await storage.setItem('printerSettings', JSON.stringify(config));
      if (selectedPrinter) {
        await storage.setItem('selectedPrinter', JSON.stringify(selectedPrinter));
      }

      // Save to backend only shared settings (synced with web/backend)
      // Mobile-specific settings (printer_template, printer_scale, printer_auto_scale, paperSize, printer_name, printer_type)
      // are stored in local storage only, not synced to backend (hardware-specific)
      const settingsArray = [
        // Shared settings (synced with web/backend) - use backend keys
        { key: 'font_size', value: config.fontSize, type: 'string' },
        { key: 'receipt_show_logo', value: config.printLogo ? '1' : '0', type: 'boolean' },
        { key: 'print_header', value: config.printHeader ? '1' : '0', type: 'boolean' },
        { key: 'print_footer', value: config.printFooter ? '1' : '0', type: 'boolean' },
        { key: 'print_copies', value: config.printCopies.toString(), type: 'integer' },
        { key: 'auto_print', value: config.autoPrint ? '1' : '0', type: 'boolean' },
        { key: 'print_customer_copy', value: config.printCustomerCopy ? '1' : '0', type: 'boolean' },
        // Backward compatibility: also save old keys (can be removed later)
        { key: 'print_logo', value: config.printLogo ? '1' : '0', type: 'boolean' },
      ];

      const response = await apiService.updateSettings({ settings: settingsArray });
      if (response.success) {
        toast.success('Pengaturan printer berhasil disimpan');
      } else {
        toast.error('Gagal menyimpan pengaturan ke server, namun tersimpan di lokal');
      }
    } catch (error) {
      console.error('Error saving settings:', error);
      toast.success('Pengaturan printer tersimpan di lokal (server tidak tersedia)');
    } finally {
      setLoading(false);
    }
  };

  const getPrinterTypeIcon = (type: PrinterType) => {
    switch (type) {
      case 'bluetooth':
        return 'bluetooth';
      case 'wifi':
        return 'wifi';
      case 'usb':
        return 'usb';
      default:
        return 'printer';
    }
  };

  const getPrinterTypeLabel = (type: PrinterType) => {
    switch (type) {
      case 'bluetooth':
        return 'Bluetooth';
      case 'wifi':
        return 'WiFi';
      case 'usb':
        return 'USB';
      default:
        return 'Unknown';
    }
  };

  const addManualPrinter = async () => {
    const trimmedAddress = manualIpAddress.trim();
    
    if (!trimmedAddress) {
      toast.error('Alamat tidak boleh kosong');
      return;
    }

    // Validate based on printer type
    if (manualPrinterType === 'wifi') {
      // IP address validation
      const ipRegex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
      if (!ipRegex.test(trimmedAddress)) {
        toast.error('Format IP address tidak valid.\nContoh: 192.168.1.100');
        return;
      }
    } else if (manualPrinterType === 'bluetooth') {
      // MAC address validation (more lenient - accepts various formats)
      const macRegex = /^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$/;
      if (!macRegex.test(trimmedAddress)) {
        toast.error('Format MAC address tidak valid.\nContoh: AA:BB:CC:DD:EE:FF atau AA-BB-CC-DD-EE-FF');
        return;
      }
    } else if (manualPrinterType === 'usb') {
      // USB device ID - just check if not empty (already checked above)
      if (trimmedAddress.length < 3) {
        toast.error('Device ID terlalu pendek. Minimal 3 karakter');
        return;
      }
    }

    // Normalize address for ID generation (remove separators for MAC address)
    const normalizedAddress = manualPrinterType === 'bluetooth' 
      ? trimmedAddress.replace(/[:-]/g, '').toUpperCase()
      : trimmedAddress.toUpperCase();
    
    const printerName = manualPrinterName.trim() || `Printer ${getPrinterTypeLabel(manualPrinterType)} ${trimmedAddress}`;
    const printerId = `${manualPrinterType}-manual-${normalizedAddress}`;

    // Check if printer already exists (case-insensitive comparison)
    const existingPrinter = availablePrinters.find(p => {
      const existingId = p.id.toLowerCase();
      const newId = printerId.toLowerCase();
      return existingId === newId || 
        (p.type === manualPrinterType && 
         ((p.address && p.address.toLowerCase() === trimmedAddress.toLowerCase()) ||
          (p.macAddress && p.macAddress.replace(/[:-]/g, '').toUpperCase() === normalizedAddress)));
    });

    if (existingPrinter) {
      toast.warning(`Printer dengan alamat "${trimmedAddress}" sudah ada dalam daftar`);
      return;
    }

    const newPrinter: PrinterDevice = {
      id: printerId,
      name: printerName,
      type: manualPrinterType,
      address: manualPrinterType === 'wifi' ? trimmedAddress : undefined,
      macAddress: manualPrinterType === 'bluetooth' ? trimmedAddress : undefined,
      isConnected: false,
    };

    // Save printer to storage via service
    try {
      const { printerDetectionService } = await import('../../services/printerDetectionService');
      await printerDetectionService.savePrinter(newPrinter);
    } catch (error) {
      console.error('Error saving printer:', error);
      // Continue anyway - at least add to state
    }

    setAvailablePrinters(prev => [...prev, newPrinter]);
    setSelectedPrinter(newPrinter);
    setConnectionStatus('disconnected');
    
    // Save selected printer
    await storage.setItem('selectedPrinter', JSON.stringify(newPrinter));
    
    // Reset form
    setManualIpAddress('');
    setManualPrinterName('');
    setManualPrinterType('wifi'); // Reset to default
    setShowManualInput(false);
    
    toast.success(`Printer "${printerName}" berhasil ditambahkan`);
  };

  const handleCloseManualInput = () => {
    setShowManualInput(false);
    setManualIpAddress('');
    setManualPrinterName('');
    setManualPrinterType('wifi');
  };

  return (
    <View style={styles.container}>
      <ProfessionalHeader
        title="Pengaturan Printer"
        icon="printer"
        showStatus={true}
        showUserInfo={true}
        leftAction={{
          icon: 'arrow-left',
          onPress: () => navigation.goBack(),
        }}
      />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Printer Connection Section */}
        <Card style={styles.section}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons
              name="printer-check"
              size={24}
              color={theme.commonColors.primary}
            />
            <Text style={styles.sectionTitle}>Koneksi Printer</Text>
          </View>

          {/* Scan Buttons */}
          <View style={styles.scanSection}>
            <Text style={styles.scanSectionTitle}>Pindai Printer</Text>
            <View style={styles.scanButtonsRow}>
              <TouchableOpacity
                style={[
                  styles.scanButton,
                  scanning && scanType === 'bluetooth' && styles.scanButtonActive,
                  scanning && scanType !== 'bluetooth' && styles.scanButtonDisabled,
                ]}
                onPress={() => debouncedScanPrinters('bluetooth')}
                disabled={scanning}
                activeOpacity={0.7}
              >
                <MaterialCommunityIcons
                  name="bluetooth"
                  size={20}
                  color={
                    scanning && scanType === 'bluetooth'
                      ? '#fff'
                      : scanning && scanType !== 'bluetooth'
                      ? theme.commonColors.textSecondary
                      : theme.commonColors.primary
                  }
                />
                <Text
                  style={[
                    styles.scanButtonText,
                    scanning && scanType === 'bluetooth' && styles.scanButtonTextActive,
                    scanning && scanType !== 'bluetooth' && styles.scanButtonTextDisabled,
                  ]}
                >
                  {scanning && scanType === 'bluetooth' ? 'Memindai...' : 'Bluetooth'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.scanButton,
                  scanning && scanType === 'wifi' && styles.scanButtonActive,
                  scanning && scanType !== 'wifi' && styles.scanButtonDisabled,
                ]}
                onPress={() => debouncedScanPrinters('wifi')}
                disabled={scanning}
                activeOpacity={0.7}
              >
                <MaterialCommunityIcons
                  name="wifi"
                  size={20}
                  color={
                    scanning && scanType === 'wifi'
                      ? '#fff'
                      : scanning && scanType !== 'wifi'
                      ? theme.commonColors.textSecondary
                      : theme.commonColors.primary
                  }
                />
                <Text
                  style={[
                    styles.scanButtonText,
                    scanning && scanType === 'wifi' && styles.scanButtonTextActive,
                    scanning && scanType !== 'wifi' && styles.scanButtonTextDisabled,
                  ]}
                >
                  {scanning && scanType === 'wifi' ? 'Memindai...' : 'WiFi'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.scanButton,
                  scanning && scanType === 'usb' && styles.scanButtonActive,
                  scanning && scanType !== 'usb' && styles.scanButtonDisabled,
                ]}
                onPress={() => debouncedScanPrinters('usb')}
                disabled={scanning}
                activeOpacity={0.7}
              >
                <MaterialCommunityIcons
                  name="usb"
                  size={20}
                  color={
                    scanning && scanType === 'usb'
                      ? '#fff'
                      : scanning && scanType !== 'usb'
                      ? theme.commonColors.textSecondary
                      : theme.commonColors.primary
                  }
                />
                <Text
                  style={[
                    styles.scanButtonText,
                    scanning && scanType === 'usb' && styles.scanButtonTextActive,
                    scanning && scanType !== 'usb' && styles.scanButtonTextDisabled,
                  ]}
                >
                  {scanning && scanType === 'usb' ? 'Memindai...' : 'USB'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.scanButton,
                  styles.scanButtonAll,
                  scanning && scanType === 'all' && styles.scanButtonActive,
                  scanning && scanType !== 'all' && styles.scanButtonDisabled,
                ]}
                onPress={() => debouncedScanPrinters('all')}
                disabled={scanning}
                activeOpacity={0.7}
              >
                <MaterialCommunityIcons
                  name="magnify"
                  size={20}
                  color={
                    scanning && scanType === 'all'
                      ? '#fff'
                      : scanning && scanType !== 'all'
                      ? theme.commonColors.textSecondary
                      : '#fff'
                  }
                />
                <Text
                  style={[
                    styles.scanButtonText,
                    styles.scanButtonTextAll,
                    scanning && scanType === 'all' && styles.scanButtonTextActive,
                    scanning && scanType !== 'all' && styles.scanButtonTextDisabled,
                  ]}
                >
                  {scanning && scanType === 'all' ? 'Memindai...' : 'Semua'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Manual Add Button */}
          <View style={styles.manualAddSection}>
            <TouchableOpacity
              style={styles.manualAddButton}
              onPress={() => setShowManualInput(true)}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons
                name="plus-circle"
                size={20}
                color={theme.commonColors.primary}
              />
              <Text style={styles.manualAddButtonText}>Tambah Printer Manual</Text>
            </TouchableOpacity>
          </View>

          {/* Manual Input Modal */}
          <Modal
            visible={showManualInput}
            transparent={true}
            animationType="fade"
            onRequestClose={handleCloseManualInput}
          >
            <View style={styles.manualInputModal}>
              <TouchableOpacity
                style={styles.manualInputModalBackdrop}
                activeOpacity={1}
                onPress={handleCloseManualInput}
              />
              <View style={styles.manualInputCard}>
                <View style={styles.manualInputHeader}>
                  <Text style={styles.manualInputTitle}>Tambah Printer Manual</Text>
                  <TouchableOpacity
                    onPress={handleCloseManualInput}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <MaterialCommunityIcons
                      name="close"
                      size={24}
                      color={theme.commonColors.textSecondary}
                    />
                  </TouchableOpacity>
                </View>

                <View style={styles.manualInputContent}>
                  <View style={styles.manualInputGroup}>
                    <Text style={styles.manualInputLabel}>Jenis Printer</Text>
                    <View style={styles.typeButtonsRow}>
                      {(['wifi', 'bluetooth', 'usb'] as PrinterType[]).map((type) => (
                        <TouchableOpacity
                          key={type}
                          style={[
                            styles.typeButton,
                            manualPrinterType === type && styles.typeButtonActive,
                          ]}
                          onPress={() => {
                            setManualPrinterType(type);
                            // Reset address when changing type to avoid format conflicts
                            setManualIpAddress('');
                          }}
                          activeOpacity={0.7}
                        >
                          <Text
                            style={[
                              styles.typeButtonText,
                              manualPrinterType === type && styles.typeButtonTextActive,
                            ]}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.8}
                          >
                            {getPrinterTypeLabel(type)}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>

                  <View style={styles.manualInputGroup}>
                    <Text style={styles.manualInputLabel}>
                      {manualPrinterType === 'wifi' ? 'IP Address *' : manualPrinterType === 'bluetooth' ? 'MAC Address *' : 'Device ID *'}
                    </Text>
                    <TextInput
                      style={styles.textInput}
                      value={manualIpAddress}
                      onChangeText={(text) => {
                        // Auto-format MAC address as user types
                        if (manualPrinterType === 'bluetooth') {
                          // Remove non-hex characters, uppercase, and add colons every 2 chars
                          const cleaned = text.replace(/[^0-9A-Fa-f]/g, '').toUpperCase();
                          let formatted = cleaned;
                          if (cleaned.length > 2) {
                            formatted = cleaned.match(/.{1,2}/g)?.join(':') || cleaned;
                            if (formatted.length > 17) formatted = formatted.substring(0, 17);
                          }
                          setManualIpAddress(formatted);
                        } else {
                          setManualIpAddress(text);
                        }
                      }}
                      placeholder={
                        manualPrinterType === 'wifi'
                          ? 'Contoh: 192.168.1.100'
                          : manualPrinterType === 'bluetooth'
                          ? 'Contoh: AA:BB:CC:DD:EE:FF'
                          : 'Contoh: USB001'
                      }
                      keyboardType={manualPrinterType === 'wifi' ? 'decimal-pad' : 'default'}
                      autoCapitalize="characters"
                      autoCorrect={false}
                      returnKeyType="next"
                      maxLength={manualPrinterType === 'wifi' ? 15 : manualPrinterType === 'bluetooth' ? 17 : 50}
                    />
                  </View>

                  <View style={styles.manualInputGroup}>
                    <Text style={styles.manualInputLabel}>Nama Printer (Opsional)</Text>
                    <TextInput
                      style={styles.textInput}
                      value={manualPrinterName}
                      onChangeText={setManualPrinterName}
                      placeholder="Nama akan di-generate otomatis jika kosong"
                      autoCapitalize="words"
                      autoCorrect={false}
                      returnKeyType="done"
                      onSubmitEditing={addManualPrinter}
                    />
                  </View>

                  <View style={styles.manualInputActions}>
                    <View style={styles.buttonWrapper}>
                      <Button
                        title="Batal"
                        variant="secondary"
                        onPress={handleCloseManualInput}
                        style={styles.actionButton}
                      />
                    </View>
                    <View style={styles.buttonWrapper}>
                      <Button
                        title="Tambah"
                        variant="primary"
                        onPress={addManualPrinter}
                        style={styles.actionButton}
                      />
                    </View>
                  </View>
                </View>
              </View>
            </View>
          </Modal>

          {/* Available Printers List */}
          {availablePrinters.length > 0 ? (
            <View style={styles.printersList}>
              <Text style={styles.subsectionTitle}>Printer Tersedia ({availablePrinters.length}):</Text>
              {availablePrinters.map((printer) => (
                <TouchableOpacity
                  key={printer.id}
                  style={[
                    styles.printerItem,
                    selectedPrinter?.id === printer.id && styles.printerItemSelected,
                  ]}
                  onPress={() => {
                    setSelectedPrinter(printer);
                    setConnectionStatus(printer.isConnected ? 'connected' : 'disconnected');
                  }}
                  activeOpacity={0.7}
                >
                  <View style={styles.printerItemLeft}>
                    <View
                      style={[
                        styles.printerIconContainer,
                        { backgroundColor: `${theme.commonColors.primary}15` },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name={getPrinterTypeIcon(printer.type)}
                        size={22}
                        color={theme.commonColors.primary}
                      />
                    </View>
                    <View style={styles.printerInfo}>
                      <Text style={styles.printerName} numberOfLines={1}>{printer.name}</Text>
                      <Text style={styles.printerType} numberOfLines={1}>
                        {getPrinterTypeLabel(printer.type)}
                        {printer.address && ` • ${printer.address}`}
                        {printer.macAddress && ` • ${printer.macAddress}`}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.printerItemRight}>
                    {printer.isConnected && (
                      <View style={styles.connectedBadge}>
                        <View style={[styles.statusDot, { backgroundColor: theme.commonColors.success }]} />
                        <Text style={styles.connectedText}>Terhubung</Text>
                      </View>
                    )}
                    {selectedPrinter?.id === printer.id && (
                      <MaterialCommunityIcons
                        name="check-circle"
                        size={24}
                        color={theme.commonColors.primary}
                      />
                    )}
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            !scanning && (
              <View style={styles.emptyPrinterContainer}>
                <EmptyState
                  variant="empty"
                  icon="printer-off"
                  title="Tidak Ada Printer Ditemukan"
                  description="Tidak ada printer yang terdeteksi. Pastikan printer Anda sudah di-pair (Bluetooth) atau terhubung ke jaringan yang sama (WiFi)."
                  actionLabel="Scan Ulang"
                  onAction={() => scanPrinters('all')}
                />
              </View>
            )
          )}

          {/* Connection Status & Actions */}
          {selectedPrinter && (
            <View style={styles.connectionActions}>
              <View style={styles.statusContainer}>
                <View
                  style={[
                    styles.statusIndicator,
                    {
                      backgroundColor:
                        connectionStatus === 'connected'
                          ? theme.commonColors.success
                          : connectionStatus === 'disconnected'
                          ? theme.colors.danger[500]
                          : theme.colors.gray[400],
                    },
                  ]}
                />
                <Text style={styles.statusText}>
                  {connectionStatus === 'connected'
                    ? 'Terhubung'
                    : connectionStatus === 'disconnected'
                    ? 'Terputus'
                    : 'Tidak Diketahui'}
                </Text>
              </View>

              <View style={styles.actionButtons}>
                <View style={styles.actionButtonRow}>
                  <View style={styles.actionButtonWrapper}>
                    {selectedPrinter.isConnected ? (
                      <Button
                        title="Putuskan"
                        onPress={disconnectPrinter}
                        variant="danger"
                        style={styles.actionButton}
                      />
                    ) : (
                      <Button
                        title="Hubungkan"
                        onPress={() => connectPrinter(selectedPrinter)}
                        style={styles.actionButton}
                      />
                    )}
                  </View>
                  <View style={styles.actionButtonWrapper}>
                    <Button
                      title={testingConnection ? 'Testing...' : 'Test Koneksi'}
                      onPress={testConnection}
                      disabled={testingConnection}
                      variant="secondary"
                      style={styles.actionButton}
                    />
                  </View>
                </View>
                <Button
                  title={testingPrint ? 'Printing...' : 'Test Print'}
                  onPress={testPrint}
                  disabled={testingPrint || connectionStatus !== 'connected'}
                  icon="printer"
                  style={styles.actionButtonFull}
                />
              </View>
            </View>
          )}
        </Card>

        {/* Template Selection */}
        <Card style={styles.section}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons
              name="file-document-multiple-outline"
              size={20}
              color={theme.commonColors.primary}
            />
            <Text style={styles.sectionTitle}>Template Struk</Text>
          </View>
          <Text style={styles.sectionDescription}>
            Pilih template yang sesuai dengan printer Anda
          </Text>

          <View style={styles.templateOptions}>
            {(['58mm', 'simple', 'detailed', 'invoice'] as PrinterTemplate[]).map((template) => (
              <TouchableOpacity
                key={template}
                style={[
                  styles.templateOption,
                  config.template === template && styles.templateOptionActive,
                ]}
                onPress={() => setConfig(prev => ({ ...prev, template }))}
              >
                <View
                  style={[
                    styles.templateRadio,
                    config.template === template && styles.templateRadioActive,
                  ]}
                >
                  {config.template === template && (
                    <View style={styles.templateRadioInner} />
                  )}
                </View>
                <View style={styles.templateInfo}>
                  <Text
                    style={[
                      styles.templateLabel,
                      config.template === template && styles.templateLabelActive,
                    ]}
                  >
                    {template === '58mm' && '58mm Optimal (Recommended)'}
                    {template === 'simple' && 'Simple'}
                    {template === 'detailed' && 'Detailed'}
                    {template === 'invoice' && 'Invoice'}
                  </Text>
                  <Text style={styles.templateDescription}>
                    {template === '58mm' && 'Dioptimalkan untuk printer thermal 58mm'}
                    {template === 'simple' && 'Template sederhana dengan layout minimal'}
                    {template === 'detailed' && 'Template lengkap dengan informasi detail'}
                    {template === 'invoice' && 'Template invoice formal dengan layout tabel'}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </Card>

        {/* Paper Size & Font Settings */}
        <Card style={styles.section}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons
              name="file-document-outline"
              size={20}
              color={theme.commonColors.primary}
            />
            <Text style={styles.sectionTitle}>Pengaturan Kertas & Font</Text>
          </View>

          <View style={styles.inputGroupContainer}>
            <View style={styles.inputGroupFull}>
              <Text style={styles.inputLabel}>Ukuran Kertas</Text>
              <View style={styles.selectContainer}>
                {(['58mm', '80mm', 'A4'] as PaperSize[]).map((size) => (
                  <TouchableOpacity
                    key={size}
                    style={[
                      styles.selectOption,
                      config.paperSize === size && styles.selectOptionActive,
                    ]}
                    onPress={() => setConfig(prev => ({ ...prev, paperSize: size }))}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.selectOptionText,
                        config.paperSize === size && styles.selectOptionTextActive,
                      ]}
                    >
                      {size}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.inputGroupFull}>
              <Text style={styles.inputLabel}>Ukuran Font</Text>
              <View style={styles.selectContainer}>
                {(['small', 'normal', 'large'] as FontSize[]).map((size) => (
                  <TouchableOpacity
                    key={size}
                    style={[
                      styles.selectOption,
                      config.fontSize === size && styles.selectOptionActive,
                    ]}
                    onPress={() => setConfig(prev => ({ ...prev, fontSize: size }))}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.selectOptionText,
                        config.fontSize === size && styles.selectOptionTextActive,
                      ]}
                    >
                      {size === 'small' ? 'Kecil' : size === 'normal' ? 'Normal' : 'Besar'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        </Card>

        {/* Scale Settings */}
        <Card style={styles.section}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons
              name="resize"
              size={20}
              color={theme.commonColors.primary}
            />
            <Text style={styles.sectionTitle}>Pengaturan Scale</Text>
          </View>

          <View style={styles.switchRow}>
            <Switch
              value={config.autoScale}
              onValueChange={(value) => setConfig(prev => ({ ...prev, autoScale: value }))}
              trackColor={{
                false: theme.colors.gray[300],
                true: theme.colors.primary[300],
              }}
              thumbColor={config.autoScale ? theme.commonColors.primary : theme.colors.gray[400]}
            />
            <Text style={styles.switchLabel}>Gunakan auto scale</Text>
          </View>

          {!config.autoScale && (
            <View style={styles.sliderContainer}>
              <View style={styles.scaleHeader}>
                <Text style={styles.sliderLabel}>Scale: {config.scale}%</Text>
                {config.scale >= 88 && config.scale <= 92 && (
                  <View style={styles.recommendedBadge}>
                    <MaterialCommunityIcons name="star" size={14} color={theme.colors.yellow[600]} />
                    <Text style={styles.recommendedBadgeText}>Recommended</Text>
                  </View>
                )}
              </View>
              
              <View style={styles.scaleButtons}>
                {[70, 75, 80, 85, 88, 90, 92, 95, 100].map((value) => (
                  <TouchableOpacity
                    key={value}
                    style={[
                      styles.scaleButton,
                      config.scale === value && styles.scaleButtonActive,
                      config.scale >= 88 && config.scale <= 92 && value >= 88 && value <= 92 && styles.scaleButtonRecommended,
                    ]}
                    onPress={() => setConfig(prev => ({ ...prev, scale: value }))}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.scaleButtonText,
                        config.scale === value && styles.scaleButtonTextActive,
                      ]}
                    >
                      {value}%
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.scaleHint}>
                <Text style={styles.scaleHintText}>
                  💡 Tip: Gunakan 88-92% untuk hasil terbaik pada printer thermal 58mm
                </Text>
              </View>
            </View>
          )}
          
          {config.autoScale && (
            <View style={styles.autoScaleInfo}>
              <MaterialCommunityIcons 
                name="information-outline" 
                size={16} 
                color={theme.commonColors.textSecondary} 
              />
              <Text style={styles.autoScaleInfoText}>
                Auto scale aktif - scale akan disesuaikan otomatis
              </Text>
            </View>
          )}
        </Card>

        {/* Print Options */}
        <Card style={styles.section}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons
              name="printer-settings"
              size={20}
              color={theme.commonColors.primary}
            />
            <Text style={styles.sectionTitle}>Opsi Print</Text>
          </View>

          <View style={styles.optionsList}>
            <View style={styles.optionRow}>
              <Switch
                value={config.printLogo}
                onValueChange={(value) => setConfig(prev => ({ ...prev, printLogo: value }))}
                trackColor={{
                  false: theme.colors.gray[300],
                  true: theme.colors.primary[300],
                }}
                thumbColor={config.printLogo ? theme.commonColors.primary : theme.colors.gray[400]}
              />
              <Text style={styles.optionLabel}>Print Logo Perusahaan</Text>
            </View>

            <View style={styles.optionRow}>
              <Switch
                value={config.printHeader}
                onValueChange={(value) => setConfig(prev => ({ ...prev, printHeader: value }))}
                trackColor={{
                  false: theme.colors.gray[300],
                  true: theme.colors.primary[300],
                }}
                thumbColor={config.printHeader ? theme.commonColors.primary : theme.colors.gray[400]}
              />
              <Text style={styles.optionLabel}>Print Header (Nama & Alamat Perusahaan)</Text>
            </View>

            <View style={styles.optionRow}>
              <Switch
                value={config.printFooter}
                onValueChange={(value) => setConfig(prev => ({ ...prev, printFooter: value }))}
                trackColor={{
                  false: theme.colors.gray[300],
                  true: theme.colors.primary[300],
                }}
                thumbColor={config.printFooter ? theme.commonColors.primary : theme.colors.gray[400]}
              />
              <Text style={styles.optionLabel}>Print Footer (Pesan Terima Kasih)</Text>
            </View>

            <View style={styles.optionRow}>
              <Switch
                value={config.autoPrint}
                onValueChange={(value) => setConfig(prev => ({ ...prev, autoPrint: value }))}
                trackColor={{
                  false: theme.colors.gray[300],
                  true: theme.colors.primary[300],
                }}
                thumbColor={config.autoPrint ? theme.commonColors.primary : theme.colors.gray[400]}
              />
              <Text style={styles.optionLabel}>Auto Print Setelah Transaksi</Text>
            </View>

            <View style={styles.optionRow}>
              <Switch
                value={config.printCustomerCopy}
                onValueChange={(value) => setConfig(prev => ({ ...prev, printCustomerCopy: value }))}
                trackColor={{
                  false: theme.colors.gray[300],
                  true: theme.colors.primary[300],
                }}
                thumbColor={config.printCustomerCopy ? theme.commonColors.primary : theme.colors.gray[400]}
              />
              <Text style={styles.optionLabel}>Print Copy untuk Pelanggan</Text>
            </View>

            <View style={styles.inputRow}>
              <Text style={styles.inputLabel}>Jumlah Copy:</Text>
              <View style={styles.numberInputContainer}>
                <TouchableOpacity
                  style={styles.numberButton}
                  onPress={() => {
                    setConfig(prev => ({
                      ...prev,
                      printCopies: Math.max(1, prev.printCopies - 1),
                    }));
                  }}
                >
                  <MaterialCommunityIcons name="minus" size={20} color={theme.commonColors.primary} />
                </TouchableOpacity>
                <TextInput
                  style={styles.numberInput}
                  value={config.printCopies.toString()}
                  onChangeText={(text) => {
                    const value = parseInt(text) || 1;
                    setConfig(prev => ({ ...prev, printCopies: Math.max(1, Math.min(5, value)) }));
                  }}
                  keyboardType="numeric"
                />
                <TouchableOpacity
                  style={styles.numberButton}
                  onPress={() =>
                    setConfig(prev => ({
                      ...prev,
                      printCopies: Math.min(5, prev.printCopies + 1),
                    }))
                  }
                >
                  <MaterialCommunityIcons name="plus" size={20} color={theme.commonColors.primary} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Card>

        {/* Recommended Settings */}
        <Card style={StyleSheet.flatten([styles.section, styles.recommendedCard])}>
          <View style={styles.recommendedHeader}>
            <MaterialCommunityIcons
              name="lightbulb-on-outline"
              size={20}
              color={theme.colors.yellow[600]}
            />
            <Text style={styles.recommendedTitle}>Pengaturan Rekomendasi</Text>
          </View>
          <Text style={styles.recommendedText}>
            • Gunakan template &quot;58mm Optimal&quot; untuk printer thermal 58mm{'\n'}
            • Set scale ke 88-92% untuk hasil terbaik{'\n'}
            • Aktifkan auto scale untuk konsistensi
          </Text>
        </Card>

        {/* Save Button */}
        <Button
          title={loading ? 'Menyimpan...' : 'Simpan Pengaturan'}
          onPress={saveSettings}
          disabled={loading}
          loading={loading}
          style={styles.saveButton}
        />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: theme.spacing.base,
    paddingBottom: theme.spacing.xl,
  },
  section: {
    marginBottom: theme.spacing.base,
    padding: theme.spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
    paddingBottom: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.commonColors.borderLight,
  },
  sectionTitle: {
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.textPrimary,
    marginLeft: theme.spacing.sm,
    flex: 1,
  },
  sectionDescription: {
    fontSize: theme.fontSizes.sm,
    color: theme.commonColors.textSecondary,
    marginBottom: theme.spacing.md,
  },
  scanSection: {
    marginBottom: theme.spacing.md,
  },
  scanSectionTitle: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.textSecondary,
    marginBottom: theme.spacing.sm,
  },
  scanButtonsRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    flexWrap: 'wrap',
  },
  scanButton: {
    flex: 1,
    minWidth: '22%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.xs,
    borderRadius: theme.borderRadius.base,
    borderWidth: 1,
    borderColor: theme.commonColors.primary,
    backgroundColor: '#fff',
    gap: theme.spacing.xs,
  },
  scanButtonAll: {
    backgroundColor: theme.commonColors.primary,
    borderColor: theme.commonColors.primary,
    minWidth: '48%',
  },
  scanButtonActive: {
    backgroundColor: theme.commonColors.primary,
    borderColor: theme.commonColors.primary,
  },
  scanButtonDisabled: {
    opacity: 0.5,
    borderColor: theme.commonColors.borderLight,
  },
  scanButtonText: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.primary,
  },
  scanButtonTextAll: {
    color: '#fff',
  },
  scanButtonTextActive: {
    color: '#fff',
  },
  scanButtonTextDisabled: {
    color: theme.commonColors.textSecondary,
  },
  scanIndicator: {
    marginTop: theme.spacing.sm,
    alignSelf: 'center',
  },
  printersList: {
    marginTop: theme.spacing.md,
  },
  subsectionTitle: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.textPrimary,
    marginBottom: theme.spacing.sm,
  },
  printerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: theme.spacing.sm,
    borderRadius: theme.borderRadius.base,
    borderWidth: 1,
    borderColor: theme.commonColors.borderLight,
    marginBottom: theme.spacing.sm,
    backgroundColor: '#fff',
  },
  printerItemSelected: {
    borderColor: theme.commonColors.primary,
    backgroundColor: theme.colors.primary[50],
  },
  printerItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  printerIconContainer: {
    width: 44,
    height: 44,
    borderRadius: theme.borderRadius.base,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: theme.spacing.sm,
  },
  printerInfo: {
    flex: 1,
  },
  printerName: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.textPrimary,
    marginBottom: theme.spacing.xs / 2,
  },
  printerType: {
    fontSize: theme.fontSizes.sm,
    color: theme.commonColors.textSecondary,
  },
  printerItemRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  connectedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.success[50],
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs / 2,
    borderRadius: theme.borderRadius.sm,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: theme.spacing.xs / 2,
  },
  connectedText: {
    fontSize: theme.fontSizes.xs,
    color: theme.colors.success[700],
    fontWeight: theme.fontWeights.medium,
  },
  connectionActions: {
    marginTop: theme.spacing.md,
    paddingTop: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.commonColors.borderLight,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  statusIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: theme.spacing.sm,
  },
  statusText: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.textPrimary,
  },
  actionButtons: {
    gap: theme.spacing.sm,
  },
  actionButtonRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: theme.spacing.sm,
    width: '100%',
  },
  actionButtonWrapper: {
    flex: 1,
    minWidth: 0,
  },
  actionButton: {
    width: '100%',
    minHeight: 48,
  },
  actionButtonFull: {
    width: '100%',
  },
  emptyPrinterContainer: {
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  templateOptions: {
    marginTop: theme.spacing.sm,
  },
  templateOption: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.base,
    borderWidth: 2,
    borderColor: theme.commonColors.borderLight,
    marginBottom: theme.spacing.sm,
    backgroundColor: '#fff',
  },
  templateOptionActive: {
    borderColor: theme.commonColors.primary,
    backgroundColor: theme.colors.primary[50],
    borderWidth: 2,
  },
  templateRadio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: theme.commonColors.borderMedium,
    marginRight: theme.spacing.sm,
    marginTop: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  templateRadioActive: {
    borderColor: theme.commonColors.primary,
  },
  templateRadioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: theme.commonColors.primary,
  },
  templateInfo: {
    flex: 1,
  },
  templateLabel: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.textPrimary,
    marginBottom: theme.spacing.xs / 2,
  },
  templateLabelActive: {
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.primary,
  },
  templateDescription: {
    fontSize: theme.fontSizes.sm,
    color: theme.commonColors.textSecondary,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.md,
    marginTop: theme.spacing.sm,
  },
  inputGroup: {
    flex: 1,
    marginRight: theme.spacing.sm,
  },
  inputGroupContainer: {
    gap: theme.spacing.md,
  },
  inputGroupFull: {
    width: '100%',
  },
  inputLabel: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.textPrimary,
    marginBottom: theme.spacing.xs,
  },
  selectContainer: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
    flexWrap: 'wrap',
  },
  selectOption: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.borderRadius.base,
    borderWidth: 1,
    borderColor: theme.commonColors.borderMedium,
    backgroundColor: '#fff',
  },
  selectOptionActive: {
    borderColor: theme.commonColors.primary,
    backgroundColor: theme.colors.primary[50],
  },
  selectOptionText: {
    fontSize: theme.fontSizes.sm,
    color: theme.commonColors.textSecondary,
  },
  selectOptionTextActive: {
    color: theme.commonColors.primary,
    fontWeight: theme.fontWeights.semibold,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  switchLabel: {
    fontSize: theme.fontSizes.base,
    color: theme.commonColors.textPrimary,
    marginLeft: theme.spacing.sm,
    flex: 1,
  },
  sliderContainer: {
    marginTop: theme.spacing.md,
  },
  scaleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.md,
  },
  sliderLabel: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.semibold,
    color: theme.commonColors.textPrimary,
  },
  recommendedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.yellow[50],
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs / 2,
    borderRadius: theme.borderRadius.sm,
    gap: theme.spacing.xs / 2,
  },
  recommendedBadgeText: {
    fontSize: theme.fontSizes.xs,
    color: theme.colors.yellow[800],
    fontWeight: theme.fontWeights.medium,
  },
  scaleButtonRecommended: {
    borderColor: theme.colors.yellow[400],
    backgroundColor: theme.colors.yellow[50],
  },
  scaleHint: {
    marginTop: theme.spacing.sm,
    padding: theme.spacing.sm,
    backgroundColor: theme.colors.primary[50],
    borderRadius: theme.borderRadius.base,
  },
  scaleHintText: {
    fontSize: theme.fontSizes.xs,
    color: theme.colors.primary[700],
    lineHeight: 16,
  },
  autoScaleInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: theme.spacing.md,
    padding: theme.spacing.sm,
    backgroundColor: theme.colors.gray[50],
    borderRadius: theme.borderRadius.base,
    gap: theme.spacing.sm,
  },
  autoScaleInfoText: {
    fontSize: theme.fontSizes.sm,
    color: theme.commonColors.textSecondary,
    flex: 1,
  },
  sliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  sliderTrack: {
    flex: 1,
    height: 4,
    backgroundColor: theme.colors.gray[200],
    borderRadius: 2,
    marginHorizontal: theme.spacing.sm,
    position: 'relative',
  },
  sliderThumb: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: theme.commonColors.primary,
    top: -8,
  },
  sliderMin: {
    fontSize: theme.fontSizes.xs,
    color: theme.commonColors.textSecondary,
  },
  sliderMax: {
    fontSize: theme.fontSizes.xs,
    color: theme.commonColors.textSecondary,
  },
  scaleButtons: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
    flexWrap: 'wrap',
  },
  scaleButton: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.borderRadius.base,
    borderWidth: 1,
    borderColor: theme.commonColors.borderMedium,
    backgroundColor: '#fff',
  },
  scaleButtonActive: {
    borderColor: theme.commonColors.primary,
    backgroundColor: theme.colors.primary[50],
  },
  scaleButtonText: {
    fontSize: theme.fontSizes.sm,
    color: theme.commonColors.textSecondary,
  },
  scaleButtonTextActive: {
    color: theme.commonColors.primary,
    fontWeight: theme.fontWeights.semibold,
  },
  optionsList: {
    marginTop: theme.spacing.sm,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  optionLabel: {
    fontSize: theme.fontSizes.base,
    color: theme.commonColors.textPrimary,
    marginLeft: theme.spacing.sm,
    flex: 1,
  },
  numberInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.commonColors.borderMedium,
    borderRadius: theme.borderRadius.base,
    paddingHorizontal: theme.spacing.xs,
  },
  numberButton: {
    padding: theme.spacing.xs,
  },
  numberInput: {
    width: 50,
    textAlign: 'center',
    fontSize: theme.fontSizes.base,
    color: theme.commonColors.textPrimary,
    padding: theme.spacing.xs,
  },
  recommendedCard: {
    backgroundColor: theme.colors.yellow[50],
    borderColor: theme.colors.yellow[200],
    borderWidth: 1,
  },
  recommendedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  recommendedTitle: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.semibold,
    color: theme.colors.yellow[900],
    marginLeft: theme.spacing.sm,
  },
  recommendedText: {
    fontSize: theme.fontSizes.sm,
    color: theme.colors.yellow[800],
    lineHeight: 20,
  },
  saveButton: {
    marginTop: theme.spacing.md,
  },
  manualAddSection: {
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  manualAddButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    backgroundColor: '#fff',
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.commonColors.primary,
    borderStyle: 'dashed',
  },
  manualAddButtonText: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.primary,
    marginLeft: theme.spacing.sm,
  },
  manualInputModal: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    position: 'relative',
  },
  manualInputModalBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'transparent',
  },
  manualInputCard: {
    backgroundColor: '#fff',
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.xl,
    width: '90%',
    maxWidth: 400,
    alignItems: 'stretch',
    ...theme.shadows.xl,
    zIndex: 1,
  },
  manualInputHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  manualInputTitle: {
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.bold,
    color: theme.commonColors.textPrimary,
  },
  manualInputContent: {
    gap: theme.spacing.md,
    width: '100%',
    alignItems: 'stretch',
  },
  manualInputGroup: {
    gap: theme.spacing.xs,
  },
  manualInputLabel: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.textPrimary,
    marginBottom: theme.spacing.xs / 2,
  },
  inputHint: {
    fontSize: theme.fontSizes.xs,
    color: theme.commonColors.textSecondary,
    marginBottom: theme.spacing.xs,
    fontStyle: 'italic',
  },
  textInput: {
    borderWidth: 1,
    borderColor: theme.commonColors.borderLight,
    borderRadius: theme.borderRadius.md,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    fontSize: theme.fontSizes.base,
    color: theme.commonColors.textPrimary,
    backgroundColor: '#fff',
  },
  typeButtonsRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  typeButton: {
    flex: 1,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.xs,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.commonColors.borderLight,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 0,
  },
  typeButtonActive: {
    backgroundColor: theme.commonColors.primary,
    borderColor: theme.commonColors.primary,
  },
  typeButtonText: {
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.medium,
    color: theme.commonColors.textPrimary,
    textAlign: 'center',
  },
  typeButtonTextActive: {
    color: '#fff',
  },
  manualInputActions: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.lg,
    width: '100%',
    paddingTop: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.commonColors.borderLight,
  },
  buttonWrapper: {
    flex: 1,
    minWidth: 0,
  },
});

export default React.memo(PrinterSettingsScreen);
