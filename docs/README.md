# Kasir POS Mobile - Documentation

## 📋 Daftar Isi

1. [Overview](#overview)
2. [Tech Stack](#tech-stack)
3. [Installation](#installation)
4. [Architecture](#architecture)
5. [Project Structure](#project-structure)
6. [Features](#features)
7. [Build & Deployment](#build--deployment)
8. [Development Guide](#development-guide)

---

## 🎯 Overview

**Kasir POS Mobile** adalah aplikasi mobile Point of Sale yang dibangun dengan **React Native** dan **Expo**. Aplikasi ini dirancang untuk Android dan iOS, dengan fokus pada kemudahan penggunaan di lingkungan retail dengan fitur seperti barcode scanning, Bluetooth printing, dan antarmuka touch-optimized.

### Fitur Utama

- ✅ Touch-optimized UI untuk mobile
- ✅ Barcode scanner menggunakan camera
- ✅ Bluetooth thermal printer support
- ✅ Offline-ready dengan caching
- ✅ Real-time data sync
- ✅ Transaction hold/resume
- ✅ Receipt printing
- ✅ Customer management
- ✅ Product search & filter
- ✅ Cart management

---

## 💻 Tech Stack

### Core Technologies
- **React Native** 0.81.5
- **React** 19.1.0
- **TypeScript** 5.9.2
- **Expo SDK** ~54.0.27

### Navigation
- **React Navigation** 7.x
  - Stack Navigator
  - Bottom Tabs Navigator

### UI Libraries
- **React Native Paper** 5.12.0 (Material Design components)
- **Expo Vector Icons** 15.0.2 (Icons)
- **Lottie React Native** 7.3.4 (Animations)

### Hardware Features
- **Expo Camera** ~17.0.10 (Barcode scanning)
- **React Native Bluetooth ESC/POS Printer** 0.0.5 (Thermal printing)
- **React Native Thermal Receipt Printer** 0.1.12 (Alternative printing)
- **Expo Haptics** ~15.0.8 (Haptic feedback)

### Storage & Network
- **AsyncStorage** 2.2.0 (Local storage)
- **Axios** 1.7.0 (HTTP client)
- **Expo Network** (Network status)

### State Management
- **React Context API** (Global state)
- **React Hooks** (Local state)

---

## 📦 Installation

### Prerequisites

- Node.js >= 18.x
- npm atau yarn
- Expo CLI (optional, using npx)
- For Android: Android Studio
- For iOS: Xcode (macOS only)

### Step 1: Install Dependencies

```bash
cd kasir-pos-mobile2
npm install
```

### Step 2: Environment Configuration

Create `.env` file (if needed):

```env
EXPO_PUBLIC_API_URL=https://kasir-pos-api.sunnflower.site/api/v1
```

### Step 3: Run Development Server

```bash
npm start
```

This will start the Expo development server. You can then:
- Press `a` to open on Android emulator
- Press `i` to open on iOS simulator
- Scan QR code with Expo Go app on physical device

---

## 🏗️ Architecture

### Architecture Pattern

Aplikasi ini menggunakan **Component-Based Architecture** dengan React Native:

```
Screens (Pages)
    ↓
Components (UI)
    ↓
Services (API & Business Logic)
    ↓
Context (Global State)
    ↓
Backend API
```

### Data Flow

```
User Interaction
    ↓
Component Event Handler
    ↓
Service/API Call
    ↓
Context Update (if needed)
    ↓
State Update
    ↓
UI Re-render
```

---

## 📁 Project Structure

```
kasir-pos-mobile2/
├── src/
│   ├── screens/              # Screen components
│   │   ├── auth/
│   │   │   └── LoginScreen.tsx
│   │   ├── dashboard/
│   │   │   └── DashboardScreen.tsx
│   │   ├── pos/
│   │   │   └── POSScreen.tsx
│   │   ├── products/
│   │   │   └── ProductListScreen.tsx
│   │   ├── transactions/
│   │   │   └── TransactionHistoryScreen.tsx
│   │   ├── reports/
│   │   │   └── ReportsScreen.tsx
│   │   └── settings/         # Settings screens
│   ├── components/           # Reusable components
│   │   ├── common/          # Common components
│   │   │   ├── Button.tsx
│   │   │   ├── Card.tsx
│   │   │   ├── Input.tsx
│   │   │   ├── LoadingSpinner.tsx
│   │   │   └── ErrorState.tsx
│   │   ├── pos/             # POS-specific components
│   │   │   ├── POSInterface.tsx
│   │   │   ├── ProductSearch.tsx
│   │   │   ├── Cart.tsx
│   │   │   ├── PaymentModal.tsx
│   │   │   ├── BarcodeScanner.tsx
│   │   │   └── CustomerSelect.tsx
│   │   ├── dashboard/
│   │   │   └── DashboardCard.tsx
│   │   └── layout/
│   │       └── ProfessionalHeader.tsx
│   ├── navigation/          # Navigation configuration
│   │   └── AppNavigator.tsx
│   ├── contexts/            # React Contexts
│   │   ├── AuthContext.tsx  # Authentication state
│   │   └── ToastContext.tsx # Toast notifications
│   ├── services/            # API & services
│   │   ├── api.ts          # API client
│   │   ├── cacheService.ts # Caching service
│   │   ├── printerService.ts # Printer service
│   │   └── storage.ts      # AsyncStorage wrapper
│   ├── hooks/               # Custom hooks
│   │   ├── useBarcodeScanner.ts
│   │   ├── useDebounce.ts
│   │   ├── useFocusRefresh.ts
│   │   └── useNetworkStatus.ts
│   ├── types/               # TypeScript types
│   │   ├── index.ts
│   │   └── ...
│   ├── utils/               # Utility functions
│   │   ├── formatters.ts
│   │   ├── validators.ts
│   │   └── logger.ts
│   └── constants/           # Constants
│       ├── colors.ts
│       ├── theme.ts
│       └── typography.ts
├── assets/                  # Static assets
│   ├── images/             # Images
│   └── *.json              # Lottie animations
├── app.json                 # Expo configuration
├── eas.json                 # EAS Build configuration
├── package.json
└── tsconfig.json
```

---

## ✨ Features

### 1. Authentication

- Login dengan email & password
- Token-based authentication
- Auto token refresh
- Secure token storage

**Components:**
- `LoginScreen.tsx` - Login interface
- `AuthContext.tsx` - Auth state management

### 2. Dashboard

- Overview statistics
- Quick actions
- Recent transactions
- Performance metrics

**Components:**
- `DashboardScreen.tsx` - Main dashboard
- `DashboardCard.tsx` - Metric cards
- `QuickActions.tsx` - Action buttons

### 3. POS (Point of Sale)

Fitur utama POS:

- **Product Search**
  - Search by name, SKU, or barcode
  - Category filter
  - "Show All Products" with infinite scroll
  - Real-time search dengan debounce

- **Barcode Scanner**
  - Camera-based barcode scanning
  - Auto-focus & auto-capture
  - Multiple barcode formats support

- **Shopping Cart**
  - Add/remove items
  - Quantity adjustment
  - Price calculation
  - Discount support

- **Customer Selection**
  - Customer search & selection
  - Create new customer
  - Loyalty points display

- **Payment Processing**
  - Multiple payment methods (Cash, QRIS, etc.)
  - Change calculation
  - Receipt printing
  - Transaction hold/resume

**Components:**
- `POSScreen.tsx` - Main POS screen
- `POSInterface.tsx` - POS UI layout
- `ProductSearch.tsx` - Product search & filter
- `Cart.tsx` - Shopping cart
- `PaymentModal.tsx` - Payment processing
- `BarcodeScanner.tsx` - Barcode scanner
- `CustomerSelect.tsx` - Customer selection

### 4. Product Management

- Product list dengan pagination
- Product details
- Stock information
- Category filter

**Components:**
- `ProductListScreen.tsx` - Product list

### 5. Transaction Management

- Transaction history
- Transaction details
- Receipt reprint
- Transaction search & filter

**Components:**
- `TransactionHistoryScreen.tsx` - Transaction list

### 6. Reports

- Sales reports
- Transaction reports
- Performance metrics

**Components:**
- `ReportsScreen.tsx` - Reports interface

### 7. Settings

Settings screens untuk:
- Profile settings
- App settings
- Printer settings
- Notification settings

---

## 🔧 Development Guide

### Running on Android

```bash
# Start Expo dev server
npm start

# Press 'a' to open Android emulator
# Or use physical device with Expo Go
```

### Running on iOS (macOS only)

```bash
# Start Expo dev server
npm start

# Press 'i' to open iOS simulator
# Or use physical device with Expo Go
```

### Running on Physical Device

1. Install Expo Go app from Play Store / App Store
2. Start dev server: `npm start`
3. Scan QR code dengan Expo Go app
4. App akan load di device

### Development Build

Untuk menggunakan native modules (camera, Bluetooth), gunakan development build:

```bash
# Build development APK/IPA
npm run build:dev:android
npm run build:dev:ios

# Or use EAS CLI
eas build --platform android --profile development
```

---

## 🚀 Build & Deployment

### EAS Build

Aplikasi ini menggunakan **Expo Application Services (EAS)** untuk build.

### Build Profiles

Defined in `eas.json`:

1. **development** - Development build dengan dev client
2. **preview** - Preview build untuk testing
3. **production** - Production build untuk app stores

### Build Commands

**Development Build:**
```bash
npm run build:dev:android
npm run build:dev:ios
npm run build:dev:all
```

**Preview Build:**
```bash
npm run build:preview:android
npm run build:preview:ios
npm run build:preview:all
```

**Production Build:**
```bash
npm run build:prod:android
npm run build:prod:ios
npm run build:prod:all
```

### Build with Auto-Submit

```bash
npm run build:submit:all
```

### APK Build (Android)

Preview build akan menghasilkan APK yang bisa diinstall langsung.

### App Store Submission

Production build bisa langsung di-submit ke Google Play Store dan Apple App Store.

---

## 🔌 API Integration

### API Service

File: `src/services/api.ts`

```typescript
import apiService from './api';

// Get products
const products = await apiService.getProducts({
  outlet_id: outletId,
  search: searchQuery,
  category_id: categoryId,
  per_page: 15,
  page: 1,
});

// Create transaction
const transaction = await apiService.createTransaction({
  outlet_id: outletId,
  items: cartItems,
  payment_method: 'cash',
  // ...
});
```

### API Configuration

Base URL diatur di `src/services/api.ts`:

```typescript
baseURL: process.env.EXPO_PUBLIC_API_URL || 'https://kasir-pos-api.sunnflower.site/api/v1'
```

---

## 📱 Native Features

### Barcode Scanner

Using Expo Camera untuk barcode scanning:

```typescript
import { useBarcodeScanner } from '@/hooks/useBarcodeScanner';

const { isScanning, scannedBarcode, startScan, stopScan } = useBarcodeScanner({
  onScanned: (barcode) => {
    // Handle scanned barcode
  },
});
```

### Bluetooth Printer

Using React Native Bluetooth ESC/POS Printer:

```typescript
import { printerService } from '@/services/printerService';

// Connect to printer
await printerService.connect(deviceAddress);

// Print receipt
await printerService.printReceipt(transaction);
```

### Haptic Feedback

Using Expo Haptics:

```typescript
import * as Haptics from 'expo-haptics';

// Light haptic feedback
Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
```

---

## 💾 Caching & Storage

### Cache Service

File: `src/services/cacheService.ts`

- In-memory cache untuk API responses
- Cache invalidation support
- TTL (Time To Live) configuration

### AsyncStorage

File: `src/services/storage.ts`

- Store auth tokens
- Store app preferences
- Store transaction holds

---

## 🎨 Styling

### Theme System

File: `src/constants/theme.ts`

- Colors
- Typography
- Spacing
- Component styles

### React Native Paper

Using Material Design components dari React Native Paper:
- Buttons
- Cards
- Inputs
- Dialogs
- etc.

### Custom Components

Reusable components di `src/components/common/`:
- `Button.tsx` - Custom button
- `Card.tsx` - Card component
- `Input.tsx` - Input field
- `LoadingSpinner.tsx` - Loading indicator
- `ErrorState.tsx` - Error display

---

## 🧪 Testing

### Manual Testing

1. Test di Android emulator
2. Test di iOS simulator (macOS only)
3. Test di physical device dengan Expo Go
4. Test dengan development build untuk native features

### Testing Checklist

- [ ] Login/Logout
- [ ] Product search & selection
- [ ] Barcode scanning
- [ ] Cart management
- [ ] Payment processing
- [ ] Receipt printing
- [ ] Transaction history
- [ ] Settings
- [ ] Offline mode
- [ ] Error handling

---

## 🐛 Troubleshooting

### Common Issues

1. **Metro bundler cache issues**
   ```bash
   npm start -- --reset-cache
   ```

2. **Android build issues**
   - Check Android Studio setup
   - Check Gradle version
   - Clean build: `cd android && ./gradlew clean`

3. **iOS build issues (macOS only)**
   - Check Xcode installation
   - Check CocoaPods: `cd ios && pod install`

4. **Bluetooth printer not working**
   - Check device permissions
   - Check Bluetooth is enabled
   - Use development build (not Expo Go)

5. **Camera not working**
   - Check device permissions
   - Use development build (Expo Go has limitations)

---

## 📚 Additional Documentation

- [Expo Documentation](https://docs.expo.dev/)
- [React Navigation Documentation](https://reactnavigation.org/)
- [React Native Paper Documentation](https://callstack.github.io/react-native-paper/)
- [EAS Build Documentation](https://docs.expo.dev/build/introduction/)

---

## 🔐 Security

### Best Practices

- Store tokens securely (AsyncStorage)
- Use HTTPS for API calls
- Validate user inputs
- Handle errors gracefully
- Don't log sensitive data

### Permissions

App memerlukan permissions berikut:

- **Camera**: Untuk barcode scanning
- **Bluetooth**: Untuk printer connection
- **Storage**: Untuk caching & offline data

---

## 📝 Code Standards

### TypeScript

- Use TypeScript untuk type safety
- Define types di `src/types/`
- Use interfaces untuk object shapes

### Component Structure

```typescript
// Component example
import React from 'react';
import { View, Text } from 'react-native';

interface Props {
  title: string;
  onPress: () => void;
}

const MyComponent: React.FC<Props> = ({ title, onPress }) => {
  return (
    <View>
      <Text>{title}</Text>
    </View>
  );
};

export default MyComponent;
```

### Naming Conventions

- Components: PascalCase (`ProductCard.tsx`)
- Files: PascalCase untuk components, camelCase untuk utilities
- Variables: camelCase
- Constants: UPPER_SNAKE_CASE

---

**Last Updated**: January 2025

