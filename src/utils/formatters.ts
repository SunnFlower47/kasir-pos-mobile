/**
 * Format currency to Indonesian Rupiah
 * Uses comma thousands separator (10,000) without decimals
 */
export const formatCurrency = (amount: number): string => {
  // Format with comma separator (en-US), no decimals
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
  return `Rp ${formatted}`;
};

/**
 * Format date to Indonesian format
 */
export const formatDate = (date: string | Date): string => {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('id-ID', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(d);
};

/**
 * Format datetime to Indonesian format
 */
export const formatDateTime = (date: string | Date): string => {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('id-ID', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
};

/**
 * Format number with thousand separators
 */
export const formatNumber = (num: number): string => {
  return new Intl.NumberFormat('id-ID').format(num);
};

/**
 * Format stock quantity (removes trailing zeros)
 * Example: 50.000 -> 50, 50.500 -> 50.5, 50.539 -> 50.539
 */
export const formatStockQuantity = (quantity: number | null | undefined): string => {
  // Handle null, undefined, or invalid values
  if (quantity === null || quantity === undefined) {
    return '0';
  }

  // Convert to number
  const numValue = Number(quantity);

  // Handle NaN
  if (isNaN(numValue)) {
    return '0';
  }

  // Use Intl.NumberFormat for safe formatting with proper decimal handling
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3, // Allow up to 3 decimal places
  }).format(numValue);
};

