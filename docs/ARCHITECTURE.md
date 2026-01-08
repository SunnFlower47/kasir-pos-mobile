# Mobile App Architecture Documentation

## 🏗️ Architecture Overview

Aplikasi mobile menggunakan **Component-Based Architecture** dengan React Native dan Expo. Arsitektur ini dirancang untuk modularitas, reusability, dan maintainability.

---

## 📐 Architecture Pattern

### Layered Architecture

```
┌─────────────────────────────────────┐
│         Presentation Layer          │
│  (Screens, Components, Navigation)  │
└─────────────────────────────────────┘
              ↓
┌─────────────────────────────────────┐
│         Business Logic Layer        │
│     (Contexts, Hooks, Services)     │
└─────────────────────────────────────┘
              ↓
┌─────────────────────────────────────┐
│          Data Access Layer          │
│      (API Service, Storage)         │
└─────────────────────────────────────┘
              ↓
┌─────────────────────────────────────┐
│          External Services          │
│   (Backend API, Device Hardware)    │
└─────────────────────────────────────┘
```

---

## 🔄 Data Flow

### 1. Component Data Flow

```
User Interaction
    ↓
Component Event Handler
    ↓
Service/API Call
    ↓
Context Update (Global State)
    ↓
State Update (Local State)
    ↓
UI Re-render
```

### 2. API Request Flow

```
Component
    ↓
Service (api.ts)
    ↓
Axios HTTP Request
    ↓
Backend API
    ↓
Response Processing
    ↓
Cache Update (optional)
    ↓
Context/State Update
    ↓
Component Re-render
```

### 3. Navigation Flow

```
User Action
    ↓
Navigation Call
    ↓
React Navigation
    ↓
Screen Component Mount
    ↓
Screen Data Fetch
    ↓
Screen Render
```

---

## 📦 Component Architecture

### Component Hierarchy

```
App (Root)
├── AppNavigator
│   ├── LoginScreen (if not authenticated)
│   └── MainNavigator (if authenticated)
│       ├── Stack Navigator
│       │   ├── MainTabs
│       │   │   ├── POSScreen
│       │   │   │   ├── POSInterface
│       │   │   │   │   ├── ProductSearch
│       │   │   │   │   ├── Cart
│       │   │   │   │   └── PaymentModal
│       │   │   │   └── BarcodeScanner
│       │   │   ├── TransactionHistoryScreen
│       │   │   ├── ProductListScreen
│       │   │   └── DashboardScreen
│       │   └── Settings Stack
│       │       └── SettingsScreen
│       └── Context Providers
│           ├── AuthContext
│           └── ToastContext
```

### Component Types

1. **Screens**: Top-level page components
   - `LoginScreen.tsx`
   - `POSScreen.tsx`
   - `DashboardScreen.tsx`
   - etc.

2. **Feature Components**: Feature-specific UI components
   - `POSInterface.tsx`
   - `ProductSearch.tsx`
   - `Cart.tsx`
   - `PaymentModal.tsx`

3. **Common Components**: Reusable UI components
   - `Button.tsx`
   - `Card.tsx`
   - `Input.tsx`
   - `LoadingSpinner.tsx`

4. **Layout Components**: Layout structure components
   - `ProfessionalHeader.tsx`

---

## 🔐 State Management

### Global State (Context API)

#### AuthContext

Manages authentication state:

```typescript
interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  loading: boolean;
}
```

**Location**: `src/contexts/AuthContext.tsx`

**Usage**:
```typescript
const { user, isAuthenticated, login, logout } = useAuth();
```

#### ToastContext

Manages toast notifications:

**Location**: `src/contexts/ToastContext.tsx`

**Usage**:
```typescript
const { showToast } = useToast();
showToast('Success message', 'success');
```

### Local State (React Hooks)

Components use React hooks for local state:

- `useState` - Component state
- `useEffect` - Side effects
- `useMemo` - Memoized values
- `useCallback` - Memoized callbacks

### Cache State

In-memory cache untuk API responses:

**Location**: `src/services/cacheService.ts`

- Cache dengan TTL (Time To Live)
- Cache invalidation
- Cache key pattern matching

---

## 🌐 API Integration

### API Service

**Location**: `src/services/api.ts`

Centralized API client menggunakan Axios:

```typescript
class ApiService {
  // Base configuration
  baseURL: string;
  token: string | null;
  
  // API methods
  getProducts(params): Promise<Product[]>
  createTransaction(data): Promise<Transaction>
  // ... other methods
}
```

### Request Interceptors

- Add authentication token
- Handle request errors
- Log requests (dev mode)

### Response Interceptors

- Handle authentication errors (401)
- Transform response data
- Handle network errors

### Error Handling

- Network errors
- API errors (4xx, 5xx)
- Validation errors
- Timeout errors

---

## 📱 Native Features

### Barcode Scanner

**Location**: `src/hooks/useBarcodeScanner.ts`

Using Expo Camera untuk barcode scanning:

```typescript
const { isScanning, scannedBarcode, startScan, stopScan } = useBarcodeScanner({
  onScanned: (barcode) => {
    // Handle scanned barcode
  },
});
```

**Features**:
- Camera access
- Barcode detection
- Auto-focus
- Multiple barcode formats

### Bluetooth Printer

**Location**: `src/services/printerService.ts`

Using React Native Bluetooth ESC/POS Printer:

```typescript
// Connect to printer
await printerService.connect(deviceAddress);

// Print receipt
await printerService.printReceipt(transaction);
```

**Features**:
- Device discovery
- Connection management
- Receipt formatting
- Error handling

### Storage

**Location**: `src/services/storage.ts`

Using AsyncStorage untuk persistent storage:

```typescript
// Save data
await storage.setItem('key', value);

// Get data
const value = await storage.getItem('key');
```

**Usage**:
- Auth tokens
- App preferences
- Transaction holds
- Cache data

---

## 🎨 Styling Architecture

### Theme System

**Location**: `src/constants/theme.ts`

Centralized theme configuration:

```typescript
export const theme = {
  colors: {
    primary: '#1A5AAB',
    success: '#4BAE4F',
    // ...
  },
  fontSizes: {
    xs: 12,
    sm: 14,
    // ...
  },
  spacing: {
    xs: 4,
    sm: 8,
    // ...
  },
};
```

### Component Styling

1. **React Native StyleSheet**: For simple styles
2. **React Native Paper**: For Material Design components
3. **Inline Styles**: For dynamic styles

### Responsive Design

- Flexible layouts dengan Flexbox
- Responsive font sizes
- Screen size detection (if needed)

---

## 🔄 Navigation Architecture

### Navigation Structure

```
Stack Navigator (Root)
├── Login Screen
└── Main Stack
    ├── Tab Navigator
    │   ├── POS Tab
    │   ├── Transactions Tab
    │   ├── Products Tab
    │   └── Dashboard Tab
    └── Stack Screens
        ├── Settings
        ├── Printer Settings
        ├── Reports
        └── Other Settings
```

### Navigation Types

1. **Stack Navigator**: Untuk hierarchical navigation
2. **Tab Navigator**: Untuk main app sections
3. **Modal**: Untuk overlay screens (settings, etc.)

### Navigation Patterns

- **Deep Linking**: Support untuk deep links
- **Navigation Guards**: Protected routes
- **Navigation State**: Persist navigation state (optional)

---

## ⚡ Performance Optimization

### Code Splitting

- Lazy loading untuk screens (if needed)
- Dynamic imports untuk heavy components

### Memoization

- `React.memo` untuk component memoization
- `useMemo` untuk expensive computations
- `useCallback` untuk function memoization

### Image Optimization

- Optimize image sizes
- Lazy load images
- Cache images (if needed)

### List Optimization

- FlatList untuk long lists
- Virtual scrolling
- Pagination untuk large datasets

---

## 🧪 Testing Architecture

### Unit Testing

- Test utilities functions
- Test custom hooks
- Test services

### Component Testing

- Test component rendering
- Test user interactions
- Test component state

### Integration Testing

- Test navigation flow
- Test API integration
- Test complete user flows

---

## 🔒 Security Architecture

### Authentication

- Token-based authentication
- Secure token storage (AsyncStorage)
- Auto token refresh
- Token expiration handling

### Data Protection

- HTTPS untuk API calls
- Input validation
- XSS protection (React Native built-in)
- Secure storage untuk sensitive data

### Permissions

- Camera permission untuk barcode scanning
- Bluetooth permission untuk printer
- Storage permission untuk caching

---

## 📊 Error Handling

### Error Boundaries

**Location**: `src/components/common/ErrorBoundary.tsx`

Catches React errors dan displays fallback UI:

```typescript
<ErrorBoundary>
  <App />
</ErrorBoundary>
```

### API Error Handling

- Network errors
- API errors (4xx, 5xx)
- Validation errors
- Timeout errors

### User-Friendly Error Messages

- Show meaningful error messages
- Provide error recovery options
- Log errors untuk debugging

---

## 🔄 Caching Strategy

### Cache Types

1. **API Response Cache**: Cache API responses dengan TTL
2. **Image Cache**: Cache images (if implemented)
3. **Storage Cache**: Persist cache to AsyncStorage

### Cache Invalidation

- Time-based expiration (TTL)
- Event-based invalidation
- Manual invalidation

### Cache Key Strategy

```
Pattern: {resource}:{params}:{id}

Examples:
- products:outlet:1:page:1
- transaction:123
- customer:456
```

---

## 📦 Module Structure

### Feature Modules

Each feature is organized in modules:

```
src/
├── screens/
│   └── pos/
│       └── POSScreen.tsx
├── components/
│   └── pos/
│       ├── POSInterface.tsx
│       ├── ProductSearch.tsx
│       └── Cart.tsx
└── services/
    └── (shared services)
```

### Shared Modules

- `components/common/` - Common components
- `services/` - Shared services
- `utils/` - Utility functions
- `constants/` - Constants & configuration

---

**Last Updated**: January 2025

