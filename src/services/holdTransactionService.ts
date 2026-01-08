/**
 * Service untuk manage held transactions (transaksi yang di-hold)
 * Menggunakan AsyncStorage untuk persist data lokal
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Product, Customer } from '../types';

export interface HeldTransaction {
  id: string; // UUID atau timestamp-based ID
  timestamp: string; // ISO date string
  items: Array<{
    product: Product;
    quantity: number;
    discount: number;
    subtotal: number;
    useWholesalePrice: boolean;
  }>;
  customer: Customer | null;
  totalDiscount: number;
  totalAmount: number;
  notes?: string;
}

const STORAGE_KEY = '@held_transactions';

/**
 * Get all held transactions
 */
export const getHeldTransactions = async (): Promise<HeldTransaction[]> => {
  try {
    const data = await AsyncStorage.getItem(STORAGE_KEY);
    if (!data) return [];
    
    const transactions = JSON.parse(data) as HeldTransaction[];
    // Sort by timestamp (newest first)
    return transactions.sort((a, b) => 
      new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  } catch (error) {
    console.error('Error getting held transactions:', error);
    return [];
  }
};

/**
 * Save a new held transaction
 */
export const saveHeldTransaction = async (
  items: HeldTransaction['items'],
  customer: Customer | null,
  totalDiscount: number,
  totalAmount: number,
  notes?: string
): Promise<HeldTransaction> => {
  try {
    const transaction: HeldTransaction = {
      id: `hold_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: new Date().toISOString(),
      items,
      customer,
      totalDiscount,
      totalAmount,
      notes,
    };

    const existing = await getHeldTransactions();
    const updated = [transaction, ...existing];

    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    return transaction;
  } catch (error) {
    console.error('Error saving held transaction:', error);
    throw error;
  }
};

/**
 * Delete a held transaction by ID
 */
export const deleteHeldTransaction = async (id: string): Promise<boolean> => {
  try {
    const existing = await getHeldTransactions();
    const filtered = existing.filter(t => t.id !== id);
    
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
    return true;
  } catch (error) {
    console.error('Error deleting held transaction:', error);
    return false;
  }
};

/**
 * Get a held transaction by ID
 */
export const getHeldTransaction = async (id: string): Promise<HeldTransaction | null> => {
  try {
    const transactions = await getHeldTransactions();
    return transactions.find(t => t.id === id) || null;
  } catch (error) {
    console.error('Error getting held transaction:', error);
    return null;
  }
};

/**
 * Clear all held transactions
 */
export const clearAllHeldTransactions = async (): Promise<boolean> => {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
    return true;
  } catch (error) {
    console.error('Error clearing held transactions:', error);
    return false;
  }
};

/**
 * Get count of held transactions
 */
export const getHeldTransactionCount = async (): Promise<number> => {
  try {
    const transactions = await getHeldTransactions();
    return transactions.length;
  } catch (error) {
    console.error('Error getting held transaction count:', error);
    return 0;
  }
};

export default {
  getHeldTransactions,
  saveHeldTransaction,
  deleteHeldTransaction,
  getHeldTransaction,
  clearAllHeldTransactions,
  getHeldTransactionCount,
};

