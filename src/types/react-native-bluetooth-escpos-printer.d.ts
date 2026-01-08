declare module 'react-native-bluetooth-escpos-printer' {
  export interface PrinterOptions {
    encoding?: string;
    codepage?: number;
    widthtimes?: number;
    heigthtimes?: number;
    fonttype?: number;
  }

  export interface ColumnAlign {
    LEFT: 0;
    CENTER: 1;
    RIGHT: 2;
  }

  export interface BluetoothDevice {
    name: string;
    address: string;
  }

  export const BluetoothManager: {
    isBluetoothEnabled(): Promise<boolean>;
    enableBluetooth(): Promise<BluetoothDevice[]>;
    disableBluetooth(): Promise<void>;
    scanDevices(): Promise<string>; // Returns JSON string
    connect(address: string): Promise<string>; // Returns JSON string
    unpair(address: string): Promise<string>; // Returns JSON string

    // Events
    EVENT_DEVICE_ALREADY_PAIRED: string;
    EVENT_DEVICE_DISCOVER_DONE: string;
    EVENT_DEVICE_FOUND: string;
    EVENT_CONNECTION_LOST: string;
    EVENT_UNABLE_CONNECT: string;
    EVENT_CONNECTED: string;
    EVENT_BLUETOOTH_NOT_SUPPORT: string;
  };

  export const BluetoothEscposPrinter: {
    printerInit(): Promise<void>;
    printAndFeed(feed: number): Promise<void>;
    printerLeftSpace(sp: number): Promise<void>;
    printerLineSpace(sp: number): Promise<void>;
    printerUnderLine(line: number): Promise<void>;
    printerAlign(align: number): Promise<void>;
    printText(text: string, options?: PrinterOptions): Promise<void>;
    printColumn(
      columnWidths: number[],
      columnAligns: number[],
      columnTexts: string[],
      options?: PrinterOptions
    ): Promise<void>;
    setWidth(width: number): Promise<void>;
    printPic(base64encodeStr: string, options?: { width?: number; left?: number }): Promise<void>;
    setfTest(): Promise<void>;
    rotate(): Promise<void>;
    setBlob(weight: number): Promise<void>;
    printQRCode(content: string, size: number, correctionLevel: number): Promise<void>;
    printBarCode(
      str: string,
      nType: number,
      nWidthX: number,
      nHeight: number,
      nHriFontType: number,
      nHriFontPosition: number
    ): Promise<void>;

    ALIGN: ColumnAlign;
  };

  export const BluetoothTscPrinter: any; // Simplified for now
}

