import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiService } from './api';
import { BluetoothEscposPrinter, BluetoothManager } from 'react-native-bluetooth-escpos-printer';
import Constants, { ExecutionEnvironment } from 'expo-constants';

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
      if (!lib.NetPrinter && !lib.USBPrinter && !lib.BLEPrinter) {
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


export interface PrinterSettings {
  template: '58mm' | 'simple' | 'detailed' | 'invoice';
  scale: number;
  autoScale: boolean;
  paperSize: '58mm' | '80mm' | 'A4';
  fontSize: 'small' | 'normal' | 'large';
  printLogo: boolean;
  printHeader: boolean;
  printFooter: boolean;
  printCopies: number;
  autoPrint: boolean;
  printCustomerCopy: boolean;
}

export interface ReceiptData {
  transaction_id: string;
  date: string;
  time: string;
  cashier_name: string;
  customer_name?: string;
  items: {
    name: string;
    quantity: number;
    price: number;
    total: number;
  }[];
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  payment_method: string;
  paid_amount: number;
  change: number;
  company_name: string;
  company_address: string;
  company_phone: string;
  receipt_footer: string;
}

export interface ClosingData {
  cashier_name: string;
  cashier_email: string;
  date: string;
  time: string;
  total_revenue: number;
  total_transactions: number;
  revenue_by_payment: {
    method: string;
    amount: number;
    count: number;
  }[];
  company_name: string;
  company_address: string;
  company_phone: string;
}

class PrinterService {
  private settings: PrinterSettings | null = null;

  /**
   * Load printer settings from storage or backend
   * Priority: Local storage (per device) > Backend (shared) > Defaults
   * Template is device-specific, so it always comes from local storage
   */
  async loadSettings(): Promise<PrinterSettings> {
    // Load from local storage first (for device-specific settings like template)
    let localSettings: Partial<PrinterSettings> | null = null;
    try {
      const savedSettings = await AsyncStorage.getItem('printerSettings');
      if (savedSettings) {
        localSettings = JSON.parse(savedSettings);
      }
    } catch (error) {
      console.warn('Failed to load settings from local storage:', error);
    }

    // Load shared settings from backend
    let backendSettings: any = null;
    try {
      const response = await apiService.getSettings();
      if (response.success && response.data) {
        backendSettings = this.flattenSettings(response.data).printer || {};
      }
    } catch (error) {
      console.warn('Failed to load settings from backend, using local/defaults:', error);
    }

    // Helper function to parse boolean values from database
    const parseBoolean = (value: any): boolean => {
      if (value === true || value === '1' || value === 1) return true;
      if (value === false || value === '0' || value === 0) return false;
      return false;
    };

    // Merge settings with priority: Local > Backend > Defaults
    // Template, scale, autoScale, paperSize are device-specific (ONLY from local storage, NOT from backend)
    // Other settings are shared (from backend)
    this.settings = {
      // Device-specific settings: ONLY from local storage, never from backend
      template: (localSettings?.template as any) || '58mm',
      scale: localSettings?.scale ?? 90,
      autoScale: localSettings?.autoScale !== undefined ? localSettings.autoScale : true,
      paperSize: (localSettings?.paperSize as any) || '58mm',
      // Shared settings: prioritize backend, fallback to local, then defaults
      fontSize: (backendSettings?.font_size as any) ||
        (localSettings?.fontSize as any) ||
        'normal',
      printLogo: backendSettings?.print_logo !== undefined
        ? parseBoolean(backendSettings.print_logo)
        : (localSettings?.printLogo ?? true),
      printHeader: backendSettings?.print_header !== undefined
        ? parseBoolean(backendSettings.print_header)
        : (localSettings?.printHeader ?? true),
      printFooter: backendSettings?.print_footer !== undefined
        ? parseBoolean(backendSettings.print_footer)
        : (localSettings?.printFooter ?? true),
      printCopies: backendSettings?.print_copies !== undefined
        ? parseInt(backendSettings.print_copies)
        : (localSettings?.printCopies ?? 1),
      autoPrint: backendSettings?.auto_print !== undefined
        ? parseBoolean(backendSettings.auto_print)
        : (localSettings?.autoPrint ?? false),
      printCustomerCopy: backendSettings?.print_customer_copy !== undefined
        ? parseBoolean(backendSettings.print_customer_copy)
        : (localSettings?.printCustomerCopy ?? false),
    };

    return this.settings;
  }

  /**
   * Flatten grouped settings from backend
   */
  private flattenSettings(settingsResponse: any): { printer: any; company: any } {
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
            'printer_name', 'printer_type', 'paper_size', 'print_logo', 'print_header',
            'print_footer', 'font_size', 'print_copies', 'auto_print',
            'print_customer_copy', 'printer_template', 'printer_scale', 'printer_auto_scale'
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
  }

  /**
   * Get current settings
   */
  getSettings(): PrinterSettings | null {
    return this.settings;
  }

  /**
   * Get outlet data by ID
   */
  private async getOutletData(outletId: number): Promise<any | null> {
    try {
      // Try to get outlet from outlets list (since we might not have getOutlet by ID)
      const response = await apiService.getOutlets();
      if (response.success && response.data) {
        const outlets = Array.isArray(response.data) ? response.data : (response.data.data || []);
        const outlet = outlets.find((o: any) => o.id === outletId);
        if (outlet) {
          console.log('[getOutletData] Found outlet:', {
            id: outlet.id,
            name: outlet.name,
            address: outlet.address,
            phone: outlet.phone,
          });
          return outlet;
        }
      }
      console.warn('[getOutletData] Outlet not found for ID:', outletId);
      return null;
    } catch (error) {
      console.error('Error fetching outlet data:', error);
      return null;
    }
  }

  /**
   * Get company settings with outlet priority
   * Priority: Outlet data > Settings global > Default values
   */
  async getCompanySettings(outletId?: number | null): Promise<{
    company_name: string;
    company_address: string;
    company_phone: string;
    company_email: string;
    company_website: string;
    company_npwp: string;
    company_logo: string | null;
    app_name: string;
    app_logo: string | null;
    receipt_header: string;
    receipt_footer: string;
    tax_enabled: boolean;
    tax_name: string;
    tax_rate: number;
    currency_symbol: string;
    currency_position: 'before' | 'after';
    decimal_places: number;
  }> {
    // Load settings first if not loaded
    if (!this.settings) {
      await this.loadSettings();
    }

    const defaultSettings = {
      company_name: 'KASIR POS SYSTEM',
      company_address: '',
      company_phone: '',
      company_email: '',
      company_website: '',
      company_npwp: '',
      company_logo: null,
      app_name: 'Kasir POS',
      app_logo: null,
      receipt_header: '',
      receipt_footer: 'Terima kasih atas kunjungan Anda!',
      tax_enabled: false,
      tax_name: 'PPN',
      tax_rate: 11,
      currency_symbol: 'Rp',
      currency_position: 'before' as const,
      decimal_places: 0,
    };

    // Try to get from settings first (for header/footer and fallback values)
    let settingsFromBackend: any = null;
    try {
      const response = await apiService.getSettings();
      if (response.success && response.data) {
        const { company } = this.flattenSettings(response.data);

        if (company && Object.keys(company).length > 0) {
          settingsFromBackend = {
            company_name: company.company_name || defaultSettings.company_name,
            company_address: company.company_address || defaultSettings.company_address,
            company_phone: company.company_phone || defaultSettings.company_phone,
            company_email: company.company_email || defaultSettings.company_email,
            company_website: company.company_website || defaultSettings.company_website,
            company_npwp: company.company_npwp || defaultSettings.company_npwp,
            company_logo: company.company_logo || defaultSettings.company_logo,
            app_name: company.app_name || defaultSettings.app_name,
            app_logo: company.app_logo || defaultSettings.app_logo,
            receipt_header: company.receipt_header || defaultSettings.receipt_header,
            receipt_footer: company.receipt_footer || defaultSettings.receipt_footer,
            tax_enabled: company.tax_enabled === '1' || company.tax_enabled === true || defaultSettings.tax_enabled,
            tax_name: company.tax_name || defaultSettings.tax_name,
            tax_rate: parseInt(company.tax_rate) || defaultSettings.tax_rate,
            currency_symbol: company.currency_symbol || defaultSettings.currency_symbol,
            currency_position: company.currency_position || defaultSettings.currency_position,
            decimal_places: parseInt(company.decimal_places) || defaultSettings.decimal_places,
          };
        }
      }
    } catch (error) {
      console.warn('Error loading company settings, using defaults:', error);
    }

    // If outletId is provided, try to fetch outlet data and merge
    // Priority: Outlet data (name, address, phone) > Global settings > Default values
    // Header/Footer: Always from global settings (same for all outlets) - never from outlet data
    if (outletId) {
      const outletData = await this.getOutletData(outletId);

      // Always use settingsFromBackend for header/footer (even if outlet data exists)
      // Only merge outlet data for company info (name, address, phone, etc.)
      if (settingsFromBackend) {
        // Merge: Outlet data takes priority for company info, but header/footer stay from settings
        if (outletData) {
          return {
            ...settingsFromBackend,
            // Company info from outlet (per outlet) - outlet data takes priority
            company_name: outletData.name || settingsFromBackend.company_name,
            company_address: outletData.address || settingsFromBackend.company_address,
            company_phone: outletData.phone || settingsFromBackend.company_phone,
            company_email: outletData.email || settingsFromBackend.company_email,
            company_website: outletData.website || settingsFromBackend.company_website,
            company_npwp: outletData.npwp || settingsFromBackend.company_npwp,
            company_logo: outletData.logo || settingsFromBackend.company_logo,
            // Header/Footer always from global settings (same for all outlets) - not overridden
          };
        } else {
          // No outlet data found (e.g., no permission), but still return settingsFromBackend with header/footer
          return settingsFromBackend;
        }
      } else if (outletData) {
        // If outlet data exists but no backend settings, merge with defaults
        // This case should rarely happen, but we still preserve default header/footer
        return {
          ...defaultSettings,
          company_name: outletData.name || defaultSettings.company_name,
          company_address: outletData.address || defaultSettings.company_address,
          company_phone: outletData.phone || defaultSettings.company_phone,
          company_email: outletData.email || defaultSettings.company_email,
          company_website: outletData.website || defaultSettings.company_website,
          company_npwp: outletData.npwp || defaultSettings.company_npwp,
          company_logo: outletData.logo || defaultSettings.company_logo,
          // Header/Footer from defaults (should try to get from backend first, but fallback if needed)
        };
      }
    }

    // Return settings from backend if available, otherwise defaults
    // This ensures header/footer from global settings are always returned when available
    return settingsFromBackend || defaultSettings;
  }

  /**
   * Format quantity to remove trailing zeros
   * Examples: 1.000 → 1, 1.250 → 1.25, 0.250 → 0.25, 0.500 → 0.5, 2 → 2
   */
  private formatQuantity(qty: number): string {
    // Convert to string, preserving decimal places if any
    // Use parseFloat to handle cases where number might have trailing zeros
    const num = parseFloat(qty.toString());
    // Convert to string and remove trailing zeros after decimal point
    const qtyStr = num.toString();
    // Remove trailing zeros and optional decimal point
    return qtyStr.replace(/\.0+$/, '').replace(/(\.\d*?[1-9])0+$/, '$1');
  }

  /**
   * Format price with comma as thousands separator, no decimals
   * Examples: 10000 → 10,000 | 1500 → 1,500 | 50 → 50
   */
  private formatPrice(price: number): string {
    return price.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  /**
   * Get line width based on paper size
   */
  private getLineWidth(paperSize: string): number {
    switch (paperSize) {
      case '80mm':
        return 48;
      case 'A4':
        return 72;
      case '58mm':
      default:
        return 32;
    }
  }

  /**
   * Center text within line width
   */
  private centerText(text: string, width: number): string {
    const textLength = text.length;
    if (textLength >= width) return text;
    const padding = Math.floor((width - textLength) / 2);
    return ' '.repeat(padding) + text;
  }

  /**
   * Wrap text to specific width
   */
  private wrapText(text: string, width: number): string[] {
    if (!text) return [];

    const words = text.split(' ');
    const lines: string[] = [];
    let currentLine = words[0] || '';

    for (let i = 1; i < words.length; i++) {
      const word = words[i];
      if (currentLine.length + 1 + word.length <= width) {
        currentLine += ' ' + word;
      } else {
        lines.push(currentLine);
        currentLine = word;
      }
    }
    lines.push(currentLine);
    return lines;
  }

  /**
   * Generate receipt content based on template
   */
  async generateReceipt(receiptData: ReceiptData): Promise<string> {
    if (!this.settings) {
      await this.loadSettings();
    }

    const template = this.settings?.template || '58mm';
    const settings = this.settings!;

    // Generate receipt based on template
    let receipt = '';

    switch (template) {
      case 'invoice':
        receipt = this.generateInvoiceTemplate(receiptData, settings);
        break;
      case 'detailed':
        // Detailed uses thermal logic but with more info
        receipt = this.generateThermalReceipt(receiptData, settings, true);
        break;
      case 'simple':
        // Simple uses thermal logic with less info
        receipt = this.generateThermalReceipt(receiptData, settings, false);
        break;
      case '58mm':
      default:
        // Default thermal receipt
        receipt = this.generateThermalReceipt(receiptData, settings, true);
        break;
    }

    return receipt;
  }

  /**
   * Generate Thermal Receipt (58mm & 80mm)
   * Adapts layout based on paper width
   */
  private generateThermalReceipt(data: ReceiptData, settings: PrinterSettings, detailed: boolean): string {
    let receipt = '';
    const lineWidth = this.getLineWidth(settings.paperSize);

    // Styling constants
    const separator = '-'.repeat(lineWidth) + '\n';
    const thickSeparator = '='.repeat(lineWidth) + '\n';

    // 1. Header Section
    if (settings.printHeader) {
      // Company name - centered and bold (handled by printer command usually, but we center text here)
      if (data.company_name) {
        receipt += this.centerText(data.company_name.toUpperCase(), lineWidth) + '\n';
      }

      // Company info
      if (data.company_address && data.company_address.trim()) {
        const addressLines = this.wrapText(data.company_address, lineWidth);
        addressLines.forEach(line => receipt += this.centerText(line, lineWidth) + '\n');
      }

      if (data.company_phone && data.company_phone.trim()) {
        receipt += this.centerText(data.company_phone, lineWidth) + '\n';
      }

      receipt += '\n'; // Spacer
    }

    receipt += thickSeparator;

    // 2. Transaction Details
    if (detailed) {
      receipt += `NO. NOTA : ${data.transaction_id}\n`;
      receipt += `TANGGAL  : ${data.date} ${data.time}\n`;
      receipt += `KASIR    : ${data.cashier_name.toUpperCase()}\n`;
      if (data.customer_name) {
        receipt += `CUSTOMER : ${data.customer_name.toUpperCase()}\n`;
      }
    } else {
      // Simple version
      receipt += `No: ${data.transaction_id} | ${data.date}\n`;
      receipt += `Kasir: ${data.cashier_name.substring(0, 15)}\n`;
    }

    receipt += separator;

    // 3. Items List
    if (data.items && data.items.length > 0) {
      data.items.forEach((item) => {
        // Item Name
        const itemNameLines = this.wrapText(item.name, lineWidth);
        itemNameLines.forEach(line => receipt += line + '\n');

        // Qty x Price = Total
        // Format: "  2 x 15,000        30,000"
        const qtyStr = this.formatQuantity(item.quantity) + ' x';
        const priceStr = this.formatPrice(item.price);
        const totalStr = this.formatPrice(item.total);

        // Calculate dynamic spacing
        const leftPart = `  ${qtyStr} ${priceStr}`;
        const rightPart = totalStr;
        const spacesRequired = lineWidth - leftPart.length - rightPart.length;

        if (spacesRequired > 0) {
          receipt += leftPart + ' '.repeat(spacesRequired) + rightPart + '\n';
        } else {
          // Fallback if numbers are huge: print on next line
          receipt += leftPart + '\n';
          receipt += this.alignRight(rightPart, lineWidth) + '\n';
        }
      });
    }

    receipt += separator;

    // 4. Totals Calculation
    const formatRow = (label: string, value: string) => {
      const labelPart = label;
      const valuePart = value;
      const space = lineWidth - labelPart.length - valuePart.length;
      return labelPart + ' '.repeat(Math.max(0, space)) + valuePart + '\n';
    };

    receipt += formatRow('SUBTOTAL', this.formatPrice(data.subtotal));

    if (data.discount > 0) {
      receipt += formatRow('DISKON', `-${this.formatPrice(data.discount)}`);
    }

    if (data.tax > 0) {
      receipt += formatRow('PAJAK', this.formatPrice(data.tax));
    }

    receipt += thickSeparator;

    // Grand Total (Big & Bold conceptually)
    const totalLabel = 'TOTAL';
    const totalValue = `Rp ${this.formatPrice(data.total)}`;
    // Center the total line for emphasis or standard right align
    // Let's go with standard aligned but surrounded by lines
    receipt += formatRow(totalLabel, totalValue);

    receipt += thickSeparator;

    // 5. Payment details
    const paymentMethodMap: Record<string, string> = {
      'cash': 'TUNAI',
      'transfer': 'TRANSFER',
      'qris': 'QRIS',
      'ewallet': 'E-WALLET'
    };
    const paymentLabel = paymentMethodMap[data.payment_method] || data.payment_method.toUpperCase();

    receipt += formatRow(`BAYAR (${paymentLabel})`, this.formatPrice(data.paid_amount));

    if (data.change > 0) {
      receipt += formatRow('KEMBALI', this.formatPrice(data.change));
    }

    // 6. Footer
    receipt += '\n';
    if (settings.printFooter) {
      // Custom footer message
      if (data.receipt_footer && data.receipt_footer.trim()) {
        const footerLines = this.wrapText(data.receipt_footer, lineWidth);
        footerLines.forEach(line => receipt += this.centerText(line, lineWidth) + '\n');
        receipt += '\n';
      }

      // Thank you message
      receipt += this.centerText('TERIMA KASIH', lineWidth) + '\n';

      // Timestamp
      receipt += '\n';
      receipt += this.centerText(this.formatDate(new Date()), lineWidth) + '\n';
    }
    receipt += '\n\n'; // Feed padding

    return receipt;
  }

  // Helper for right alignment
  private alignRight(text: string, width: number): string {
    const spaces = width - text.length;
    return ' '.repeat(Math.max(0, spaces)) + text;
  }

  // Helper for date formatting
  private formatDate(date: Date): string {
    return date.toLocaleString('id-ID', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  }

  /**
   * Generate invoice template (Modern HTML format)
   */
  private generateInvoiceTemplate(data: ReceiptData, settings: PrinterSettings): string {
    const fontSize = settings.fontSize === 'small' ? '12px' : settings.fontSize === 'large' ? '16px' : '14px';

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    @page { size: A4; margin: 0; }
    body {
      font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
      margin: 0;
      padding: 40px;
      color: #333;
      font-size: ${fontSize};
      line-height: 1.5;
    }
    .header {
      display: flex;
      justify-content: space-between;
      margin-bottom: 40px;
      border-bottom: 2px solid #eee;
      padding-bottom: 20px;
    }
    .company-details h1 {
      color: #2c3e50;
      margin: 0 0 5px;
      font-size: 24px;
      text-transform: uppercase;
    }
    .invoice-title {
      text-align: right;
    }
    .invoice-title h2 {
      margin: 0;
      color: #beccda;
      font-size: 32px;
      text-transform: uppercase;
      letter-spacing: 2px;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: auto auto;
      gap: 5px 20px;
      margin-top: 10px;
      text-align: right;
    }
    .meta-label { font-weight: bold; color: #7f8c8d; }
    
    .customer-section {
      margin-bottom: 30px;
      background: #f8f9fa;
      padding: 20px;
      border-radius: 8px;
    }
    
    table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
    th {
      background: #2c3e50;
      color: white;
      text-align: left;
      padding: 12px;
      font-weight: 600;
      text-transform: uppercase;
      font-size: 12px;
    }
    td {
      padding: 12px;
      border-bottom: 1px solid #eee;
    }
    .text-right { text-align: right; }
    .text-center { text-align: center; }
    
    .totals-section {
      width: 300px;
      margin-left: auto;
    }
    .total-row {
      display: flex;
      justify-content: space-between;
      padding: 8px 0;
    }
    .grand-total {
      border-top: 2px solid #2c3e50;
      border-bottom: 2px solid #2c3e50;
      padding: 15px 0;
      margin-top: 10px;
      font-weight: bold;
      font-size: 1.2em;
      color: #2c3e50;
    }
    
    .footer {
      margin-top: 50px;
      text-align: center;
      color: #7f8c8d;
      font-size: 12px;
      border-top: 1px solid #eee;
      padding-top: 20px;
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="company-details">
      <h1>${data.company_name}</h1>
      <div>${data.company_address}</div>
      <div>${data.company_phone}</div>
    </div>
    <div class="invoice-title">
      <h2>INVOICE</h2>
      <div class="meta-grid">
        <span class="meta-label">NO:</span> <span>${data.transaction_id}</span>
        <span class="meta-label">DATE:</span> <span>${data.date}</span>
        <span class="meta-label">CASHIER:</span> <span>${data.cashier_name}</span>
      </div>
    </div>
  </div>

  ${data.customer_name ? `
  <div class="customer-section">
    <div style="font-weight: bold; margin-bottom: 5px; color: #7f8c8d; font-size: 12px; text-transform: uppercase;">Bill To:</div>
    <div style="font-size: 16px; font-weight: bold;">${data.customer_name}</div>
  </div>
  ` : ''}

  <table>
    <thead>
      <tr>
        <th style="width: 5%">#</th>
        <th style="width: 45%">Item Description</th>
        <th style="width: 15%" class="text-right">Qty</th>
        <th style="width: 15%" class="text-right">Price</th>
        <th style="width: 20%" class="text-right">Total</th>
      </tr>
    </thead>
    <tbody>
      ${data.items.map((item, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>
          <div style="font-weight: 500;">${item.name}</div>
        </td>
        <td class="text-right">${this.formatQuantity(item.quantity)}</td>
        <td class="text-right">Rp ${this.formatPrice(item.price)}</td>
        <td class="text-right">Rp ${this.formatPrice(item.total)}</td>
      </tr>
      `).join('')}
    </tbody>
  </table>

  <div class="totals-section">
    <div class="total-row">
      <span>Subtotal</span>
      <span>Rp ${this.formatPrice(data.subtotal)}</span>
    </div>
    ${data.discount > 0 ? `
    <div class="total-row" style="color: #e74c3c;">
      <span>Discount</span>
      <span>- Rp ${this.formatPrice(data.discount)}</span>
    </div>` : ''}
    ${data.tax > 0 ? `
    <div class="total-row">
      <span>Tax</span>
      <span>Rp ${this.formatPrice(data.tax)}</span>
    </div>` : ''}
    
    <div class="total-row grand-total">
      <span>TOTAL</span>
      <span>Rp ${this.formatPrice(data.total)}</span>
    </div>
    
    <div class="total-row" style="margin-top: 10px; color: #7f8c8d;">
      <span>Paid (${data.payment_method.toUpperCase()})</span>
      <span>Rp ${this.formatPrice(data.paid_amount)}</span>
    </div>
    ${data.change > 0 ? `
    <div class="total-row" style="color: #7f8c8d;">
      <span>Chnage</span>
      <span>Rp ${this.formatPrice(data.change)}</span>
    </div>` : ''}
  </div>

  ${data.receipt_footer ? `
  <div style="margin-top: 40px;">
    <p><strong>Note:</strong> ${data.receipt_footer}</p>
  </div>` : ''}

  <div class="footer">
    <p>Thank you for your business!</p>
    <p>Generated on ${new Date().toLocaleString('id-ID')}</p>
  </div>
</body>
</html>`;
  }

  /**
   * Print receipt using Bluetooth with fallback to other methods
   * @throws Error with user-friendly message if printing fails
   */
  async printReceipt(receiptData: ReceiptData, outletId?: number | null): Promise<boolean> {
    try {
      if (!this.settings) {
        await this.loadSettings();
      }

      // Get company settings with outlet data (address, phone from outlet)
      const companySettings = await this.getCompanySettings(outletId);

      console.log('[printReceipt] Company settings with outlet:', {
        outletId,
        company_name: companySettings.company_name,
        company_address: companySettings.company_address,
        company_phone: companySettings.company_phone,
      });

      // Merge company settings into receiptData (outlet data takes priority)
      const mergedReceiptData: ReceiptData = {
        ...receiptData,
        company_name: companySettings.company_name || receiptData.company_name,
        company_address: companySettings.company_address || receiptData.company_address,
        company_phone: companySettings.company_phone || receiptData.company_phone,
        receipt_footer: companySettings.receipt_footer || receiptData.receipt_footer,
      };

      const receipt = await this.generateReceipt(mergedReceiptData);
      const copies = this.settings?.printCopies || 1;

      // Save receipt for later printing
      await AsyncStorage.setItem('lastReceipt', receipt);

      // Check if auto print is enabled
      if (!this.settings?.autoPrint) {
        console.log('Auto print is disabled, receipt saved to storage');
        return true; // Saved successfully, but not printed
      }

      // Check printer connection before attempting to print
      const connectionStatus = await this.checkPrinterConnection();
      if (!connectionStatus.connected) {
        throw new Error(connectionStatus.message || 'Printer tidak terhubung. Pastikan printer sudah di-pair dan terhubung.');
      }

      // Try to print using Bluetooth with fallback
      const printResult = await this.printWithFallback(receipt);

      if (!printResult.success) {
        throw new Error(printResult.error || 'Gagal mencetak struk ke printer. Pastikan printer terhubung dan siap.');
      }

      // Print copies
      if (copies > 1) {
        for (let i = 1; i < copies; i++) {
          await new Promise(resolve => setTimeout(resolve, 500)); // Small delay between copies
          const copyResult = await this.printWithFallback(receipt);
          if (!copyResult.success) {
            console.warn(`Failed to print copy ${i + 1}:`, copyResult.error);
            // Continue with next copy even if one fails
          }
        }
      }

      // Print customer copy if enabled
      if (this.settings?.printCustomerCopy) {
        const customerCopy = await this.generateReceipt(mergedReceiptData);
        await new Promise(resolve => setTimeout(resolve, 500)); // Delay before customer copy
        const customerResult = await this.printWithFallback(customerCopy);
        if (!customerResult.success) {
          console.warn('Failed to print customer copy:', customerResult.error);
          // Don't throw, main receipt already printed
        }
      }

      return true;
    } catch (error: any) {
      console.error('Error printing receipt:', error);
      // Re-throw error with user-friendly message
      throw new Error(error.message || 'Gagal mencetak struk. Periksa koneksi printer.');
    }
  }

  /**
   * Check if printer is connected and available
   * Verifies by checking saved printers and attempting connection
   * Improved: Also tries to use paired printers if no connected printer found
   */
  private async checkPrinterConnection(): Promise<{ connected: boolean; message?: string; printer?: any }> {
    try {
      // Check if BluetoothManager is available
      if (!BluetoothManager || typeof BluetoothManager.isBluetoothEnabled !== 'function') {
        return {
          connected: false,
          message: 'Modul Bluetooth tidak tersedia. Pastikan aplikasi sudah di-build dengan development build.',
        };
      }

      // Check if Bluetooth is enabled
      const isBluetoothEnabled = await BluetoothManager.isBluetoothEnabled();
      if (!isBluetoothEnabled) {
        return {
          connected: false,
          message: 'Bluetooth tidak aktif. Silakan aktifkan Bluetooth di pengaturan perangkat.',
        };
      }

      // Try to get saved printers from storage
      let savedPrinters: any[] = [];
      try {
        const savedBluetooth = await AsyncStorage.getItem('savedBluetoothPrinters');
        if (savedBluetooth) {
          savedPrinters = JSON.parse(savedBluetooth);
        }
      } catch (storageError) {
        console.warn('Failed to load saved printers:', storageError);
      }

      // Build list of printers to try (connected first, then all saved, then paired)
      let printersToTry: any[] = [];

      // First priority: printers marked as connected
      printersToTry = savedPrinters.filter((p: any) => p.isConnected === true && p.macAddress);

      // Second priority: all saved printers with MAC address
      if (printersToTry.length === 0) {
        printersToTry = savedPrinters.filter((p: any) => p.macAddress);
      }

      // Third priority: paired devices from system
      if (printersToTry.length === 0) {
        try {
          const pairedDevices = await BluetoothManager.enableBluetooth();
          if (pairedDevices && Array.isArray(pairedDevices) && pairedDevices.length > 0) {
            pairedDevices.forEach((device: any) => {
              try {
                const deviceObj = typeof device === 'string' ? JSON.parse(device) : device;
                const deviceName = (deviceObj.name || '').toLowerCase();
                if (
                  deviceName.includes('printer') ||
                  deviceName.includes('print') ||
                  deviceName.includes('esc') ||
                  deviceName.includes('pos') ||
                  deviceName.includes('thermal') ||
                  deviceName.includes('receipt') ||
                  deviceName.length === 0
                ) {
                  printersToTry.push({
                    id: `bluetooth-${deviceObj.address}`,
                    name: deviceObj.name || 'Unknown Bluetooth Device',
                    macAddress: deviceObj.address,
                    isConnected: false,
                    paired: true,
                  });
                }
              } catch {
                // Ignore parse errors
              }
            });
          }
        } catch {
          // Ignore
        }
      }

      if (printersToTry.length === 0) {
        return {
          connected: false,
          message: 'Tidak ada printer yang ditemukan. Silakan hubungkan printer melalui menu Pengaturan Printer terlebih dahulu.',
        };
      }

      // Try each printer in order
      for (const printer of printersToTry) {
        if (!printer.macAddress) continue;

        try {
          await BluetoothManager.connect(printer.macAddress);
          console.log('✅ Printer connection verified:', printer.name);
          // Wait for connection to stabilize
          await new Promise(resolve => setTimeout(resolve, 300));

          // Update printer status in storage
          if (savedPrinters.length > 0) {
            const updated = savedPrinters.map((p: any) => ({
              ...p,
              isConnected: p.id === printer.id || p.macAddress === printer.macAddress,
            }));
            await AsyncStorage.setItem('savedBluetoothPrinters', JSON.stringify(updated));
          }

          return { connected: true, printer };
        } catch (connectError: any) {
          const errorMsg = connectError?.message || String(connectError || '');
          console.warn(`Failed to connect to printer "${printer.name}":`, errorMsg);
          // Try next printer
          continue;
        }
      }

      // If no MAC address, try printerInit as fallback
      try {
        await BluetoothEscposPrinter.printerInit();
        return { connected: true };
      } catch (initError: any) {
        const errorMsg = initError?.message || String(initError || '');

        if (errorMsg.includes('connection') || errorMsg.includes('connect')) {
          return {
            connected: false,
            message: 'Printer tidak terhubung. Pastikan printer sudah di-pair dan hubungkan melalui menu Pengaturan Printer.',
          };
        }

        if (errorMsg.includes('permission') || errorMsg.includes('Permission')) {
          return {
            connected: false,
            message: 'Izin Bluetooth tidak diberikan. Berikan izin Bluetooth di pengaturan aplikasi.',
          };
        }

        return {
          connected: false,
          message: 'Tidak dapat memverifikasi koneksi printer. Pastikan printer terhubung.',
        };
      }
    } catch (error: any) {
      console.error('Error checking printer connection:', error);
      return {
        connected: false,
        message: 'Tidak dapat memeriksa status printer. Pastikan printer terhubung.',
      };
    }
  }

  /**
   * Print content with multiple fallback strategies
   * 1. Try BluetoothEscposPrinter (react-native-bluetooth-escpos-printer) - PRIMARY
   * 2. Fallback to BLEPrinter (react-native-thermal-receipt-printer-image-qr) if available
   * 3. Fallback to NetPrinter (WiFi/LAN)
   * 4. Fallback to USBPrinter
   * 
   * Returns { success: boolean, error?: string } with detailed error information
   */
  private async printWithFallback(receiptContent: string): Promise<{ success: boolean; error?: string }> {
    // Extra guard: ensure printer is connected before any print attempt
    const status = await this.checkPrinterConnection();
    if (!status.connected) {
      return {
        success: false,
        error: status.message || 'Tidak ada printer yang terhubung. Hubungkan printer terlebih dahulu.',
      };
    }
    // Strategy 1: Try BluetoothEscposPrinter (Primary - for Bluetooth Classic)
    try {
      console.log('🖨️ [Strategy 1] Attempting print with BluetoothEscposPrinter...');

      // Check if BluetoothEscposPrinter is available
      if (!BluetoothEscposPrinter || typeof BluetoothEscposPrinter.printerInit !== 'function') {
        throw new Error('BluetoothEscposPrinter not available (native module not linked)');
      }

      // Connection already verified in checkPrinterConnection()
      // Get saved printer and try to connect
      let printerToUse: any = null;
      try {
        const savedBluetooth = await AsyncStorage.getItem('savedBluetoothPrinters');
        if (savedBluetooth) {
          const savedPrinters: any[] = JSON.parse(savedBluetooth);
          const connectedPrinter = savedPrinters.find((p: any) => p.isConnected === true);

          if (connectedPrinter && connectedPrinter.macAddress) {
            printerToUse = connectedPrinter;
          }
        }
      } catch (storageError) {
        console.warn('Failed to load saved printers:', storageError);
      }

      // If no connected printer in storage, try to get from connection check
      if (!printerToUse) {
        // Try to get first available paired printer
        try {
          const savedBluetooth = await AsyncStorage.getItem('savedBluetoothPrinters');
          if (savedBluetooth) {
            const savedPrinters: any[] = JSON.parse(savedBluetooth);
            printerToUse = savedPrinters.find((p: any) => p.macAddress);
          }
        } catch {
          // Ignore
        }
      }

      // Ensure we're connected to the printer
      if (printerToUse && printerToUse.macAddress) {
        try {
          await BluetoothManager.connect(printerToUse.macAddress);
          console.log('✅ Connected to printer:', printerToUse.name);
          // Wait for connection to stabilize
          await new Promise(resolve => setTimeout(resolve, 300));
        } catch {
          throw new Error(`Tidak dapat terhubung ke printer "${printerToUse.name}". Pastikan printer aktif dan terhubung.`);
        }
      }

      // Initialize printer with retry logic
      let initRetries = 0;
      const maxInitRetries = 3;
      while (initRetries < maxInitRetries) {
        try {
          await BluetoothEscposPrinter.printerInit();
          console.log('✅ Printer initialized successfully');
          break;
        } catch (initError: any) {
          initRetries++;
          const errorMsg = initError?.message || String(initError || '');

          if (initRetries >= maxInitRetries) {
            throw new Error(`Tidak dapat menginisialisasi printer: ${errorMsg}`);
          }

          console.log(`⚠️  Printer init retry ${initRetries}/${maxInitRetries}...`);
          await new Promise(resolve => setTimeout(resolve, 500 * initRetries));
        }
      }

      // Apply font size based on settings
      // Font type: 0 = normal, 1 = bold, 2 = double width, 3 = double height, 4 = double width+height
      let fontType = 0;
      if (this.settings) {
        if (this.settings.fontSize === 'large') {
          fontType = 4; // Double width and height
        } else if (this.settings.fontSize === 'small') {
          fontType = 0; // Normal (smallest)
        } else {
          fontType = 0; // Normal
        }
      }

      // Print receipt content line by line
      const lines = receiptContent.split('\n');
      for (const line of lines) {
        await BluetoothEscposPrinter.printText(line + '\n\r', {
          encoding: 'UTF8',
          codepage: 0,
          widthtimes: fontType === 2 || fontType === 4 ? 1 : 0, // Double width if large font
          heigthtimes: fontType === 3 || fontType === 4 ? 1 : 0, // Double height if large font
          fonttype: fontType === 1 ? 1 : 0, // Bold if needed
        });
      }

      // Feed and cut
      await BluetoothEscposPrinter.printAndFeed(3);

      console.log('✅ Receipt printed successfully (BluetoothEscposPrinter)');
      return { success: true };
    } catch (btError1: any) {
      const errorMsg1 = btError1?.message || String(btError1 || 'Unknown error');
      console.warn('⚠️ [Strategy 1] BluetoothEscposPrinter failed:', errorMsg1);

      // Strategy 2: NetPrinter (WiFi/LAN)
      try {
        console.log('🖨️ [Strategy 2] Attempting print with NetPrinter (WiFi/LAN)...');

        const thermalLib = await loadThermalPrinterLibrary();
        if (!thermalLib?.NetPrinter || typeof thermalLib.NetPrinter.printBill !== 'function') {
          throw new Error('NetPrinter not available (native module not linked)');
        }

        await thermalLib.NetPrinter.printBill(receiptContent, {
          cut: true,
          beep: false,
          tailingLine: true,
        });
        console.log('✅ Receipt printed successfully (NetPrinter)');
        return { success: true };
      } catch (netError: any) {
        const errorMsg2 = netError?.message || String(netError || 'Unknown error');
        console.warn('⚠️ [Strategy 2] NetPrinter failed:', errorMsg2);

        // Strategy 3: USBPrinter
        try {
          console.log('🖨️ [Strategy 3] Attempting print with USBPrinter...');

          const thermalLib = await loadThermalPrinterLibrary();
          if (!thermalLib?.USBPrinter || typeof thermalLib.USBPrinter.printBill !== 'function') {
            throw new Error('USBPrinter not available (native module not linked)');
          }

          await thermalLib.USBPrinter.printBill(receiptContent, {
            cut: true,
            beep: false,
            tailingLine: true,
          });
          console.log('✅ Receipt printed successfully (USBPrinter)');
          return { success: true };
        } catch (usbError: any) {
          const errorMsg3 = usbError?.message || String(usbError || 'Unknown error');
          console.error('❌ Print failed:', {
            bluetoothEscpos: errorMsg1,
            netPrinter: errorMsg2,
            usbPrinter: errorMsg3,
          });

          // Generate user-friendly error message
          let userErrorMessage = 'Gagal mencetak struk ke printer.\n\n';
          userErrorMessage += 'Coba langkah berikut:\n';
          userErrorMessage += '• Pastikan printer aktif & terhubung (Bluetooth/WiFi/USB)\n';
          userErrorMessage += '• Periksa izin Bluetooth/Location (Android)\n';
          userErrorMessage += '• Pastikan native module sudah ter-link (development build)\n';
          userErrorMessage += '\nStruk sudah disimpan dan dapat dicetak nanti.';

          return {
            success: false,
            error: userErrorMessage
          };
        }
      }
    }
  }

  /**
   * Print closing receipt
   */
  async printClosingReceipt(closingData: ClosingData, outletId?: number | null): Promise<boolean> {
    try {
      // Load settings if not loaded
      if (!this.settings) {
        await this.loadSettings();
      }

      // Get company settings
      const companySettings = await this.getCompanySettings(outletId);

      // Merge company settings
      const mergedData: ClosingData = {
        ...closingData,
        company_name: closingData.company_name || companySettings.company_name,
        company_address: closingData.company_address || companySettings.company_address,
        company_phone: closingData.company_phone || companySettings.company_phone,
      };

      // Generate closing receipt content
      const receiptContent = this.generateClosingReceipt(mergedData);

      // Check printer connection before attempting to print
      const connectionStatus = await this.checkPrinterConnection();
      if (!connectionStatus.connected) {
        console.warn('Printer not connected for closing receipt:', connectionStatus.message);
        // Don't throw - closing receipt can be saved even if print fails
        return true;
      }

      // Try to print using thermal printer with fallback strategies
      // This uses the same fallback mechanism as printReceipt
      const printResult = await this.printWithFallback(receiptContent);

      if (printResult.success) {
        console.log('✅ Closing receipt printed successfully');
        return true;
      } else {
        // Even if print fails, receipt content is generated successfully
        // User can save or print manually later when printer is connected
        console.warn('⚠️ Print failed, but receipt content generated successfully:', printResult.error);
        // Return true because closing receipt can be saved even if print fails
        return true;
      }
    } catch (error) {
      console.error('Error printing closing receipt:', error);
      return false;
    }
  }

  /**
   * Generate closing receipt text
   */
  private generateClosingReceipt(data: ClosingData): string {
    let receipt = '';

    // Header perusahaan
    receipt += '================================\n';
    receipt += `       ${data.company_name}\n`;
    receipt += `    ${data.company_address}\n`;
    receipt += `      ${data.company_phone}\n`;
    receipt += '================================\n\n';

    // Judul
    receipt += '        LAPORAN CLOSING\n';
    receipt += '         SHIFT HARI INI\n\n';
    receipt += '================================\n';

    // Info tanggal dan kasir
    receipt += `Tanggal      : ${data.date}\n`;
    receipt += `Waktu Closing: ${data.time}\n`;
    receipt += `Kasir        : ${data.cashier_name}\n`;
    receipt += `Email        : ${data.cashier_email}\n`;
    receipt += '================================\n\n';

    // Ringkasan transaksi
    receipt += 'RINGKASAN TRANSAKSI:\n';
    receipt += '--------------------------------\n';
    receipt += `Total Transaksi : ${data.total_transactions} transaksi\n`;
    receipt += `Total Pendapatan : Rp ${this.formatPrice(data.total_revenue)}\n`;
    receipt += '--------------------------------\n\n';

    // Breakdown per metode pembayaran
    if (data.revenue_by_payment && data.revenue_by_payment.length > 0) {
      receipt += 'PENDAPATAN PER METODE:\n';
      receipt += '--------------------------------\n';
      data.revenue_by_payment.forEach(payment => {
        const methodName = payment.method.padEnd(12);
        const amount = `Rp ${this.formatPrice(payment.amount)}`.padStart(15);
        const count = `(${payment.count}x)`.padStart(8);
        receipt += `${methodName}: ${amount} ${count}\n`;
      });
      receipt += '--------------------------------\n\n';
    }

    // Footer
    receipt += '================================\n';
    receipt += '    LAPORAN INI ADALAH BUKTI\n';
    receipt += '    RESMI CLOSING SHIFT\n';
    receipt += '================================\n\n';
    receipt += `Dicetak pada: ${new Date().toLocaleString('id-ID')}\n`;
    receipt += '================================\n';

    return receipt;
  }
}

export const printerService = new PrinterService();
export default printerService;


