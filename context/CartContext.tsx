// context/CartContext.tsx
'use client';

import React, { createContext, useContext, useReducer, ReactNode, useEffect, useRef } from 'react';
import { CartItem, Product } from '@/lib/types';
import { useAuth } from './AuthContext';
import { db } from '@/lib/firebase';
import {
  collection,
  doc,
  getDocs,
  writeBatch,
  query,
  onSnapshot,
  Unsubscribe,
} from 'firebase/firestore';
import toast from 'react-hot-toast';

// --- Interfaces ---
interface CartState {
  items: CartItem[];
  total: number;
  itemCount: number;
  isCartLoaded: boolean;
  isSyncing: boolean;
}

type CartAction =
  | { type: 'SET_CART'; payload: CartItem[] }
  | { type: 'ADD_ITEM'; payload: Product }
  | { type: 'REMOVE_ITEM'; payload: string }
  | { type: 'UPDATE_QUANTITY'; payload: { id: string; quantity: number } }
  | { type: 'CLEAR_CART' }
  | { type: 'SET_LOADED'; payload: boolean }
  | { type: 'SET_SYNCING'; payload: boolean };

interface CartContextType extends CartState {
  addItem: (product: Product) => void;
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  syncCart: () => Promise<void>;
}

// --- Helper Functions ---
const CART_LOCAL_STORAGE_KEY = 'localCartState';
const CART_SYNC_DEBOUNCE = 1000; // 1 second debounce

// Function to load cart from localStorage
const loadLocalCart = (): CartItem[] => {
  if (typeof window === 'undefined') return [];
  try {
    const serializedState = localStorage.getItem(CART_LOCAL_STORAGE_KEY);
    if (!serializedState) return [];
    const items = JSON.parse(serializedState);
    return Array.isArray(items) ? items : [];
  } catch (err) {
    console.error("Could not load local cart state", err);
    return [];
  }
};

// Function to save cart to localStorage
const saveLocalCart = (items: CartItem[]) => {
  if (typeof window === 'undefined') return;
  try {
    const serializedState = JSON.stringify(items);
    localStorage.setItem(CART_LOCAL_STORAGE_KEY, serializedState);
  } catch (err) {
    console.error("Could not save local cart state", err);
  }
};

// Function to clear local cart
const clearLocalCart = () => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(CART_LOCAL_STORAGE_KEY);
  } catch (err) {
    console.error("Could not clear local cart state", err);
  }
};

// Function to get user's cart collection reference
const getUserCartCollectionRef = (userId: string) => {
  if (!db) {
    console.error("Firestore db is not initialized");
    return null;
  }
  return collection(db, 'users', userId, 'cart');
};

// Function to load cart from Firestore
const loadFirestoreCart = async (userId: string): Promise<CartItem[]> => {
  const cartColRef = getUserCartCollectionRef(userId);
  if (!cartColRef) return [];
  
  try {
    const querySnapshot = await getDocs(query(cartColRef));
    const items: CartItem[] = [];
    
    querySnapshot.forEach(docSnap => {
      const data = docSnap.data();
      // Validate data structure
      if (data && data.id && data.name && typeof data.price === 'number') {
        items.push(data as CartItem);
      }
    });
    
    return items;
  } catch (error) {
    console.error("Error loading Firestore cart:", error);
    toast.error("Could not load your saved cart.");
    return [];
  }
};

// Function to save the entire cart to Firestore
const saveFirestoreCart = async (userId: string, items: CartItem[]): Promise<boolean> => {
  const cartColRef = getUserCartCollectionRef(userId);
  if (!cartColRef || !db) return false;
  
  const batch = writeBatch(db);

  try {
    // 1. Delete existing cart items
    const currentCartSnapshot = await getDocs(query(cartColRef));
    currentCartSnapshot.forEach(docSnap => {
      batch.delete(docSnap.ref);
    });

    // 2. Add current items to the batch
    items.forEach(item => {
      const itemRef = doc(cartColRef, item.id);
      batch.set(itemRef, {
        ...item,
        updatedAt: new Date().toISOString(),
      });
    });

    // 3. Commit the batch
    await batch.commit();
    return true;
  } catch (error) {
    console.error("Error saving Firestore cart:", error);
    toast.error("Could not save your cart.");
    return false;
  }
};

// Function to merge local cart with Firestore cart
const mergeCartItems = (firestoreItems: CartItem[], localItems: CartItem[]): CartItem[] => {
  const merged = new Map<string, CartItem>();

  // Add Firestore items first
  firestoreItems.forEach(item => {
    merged.set(item.id, { ...item });
  });

  // Merge local items
  localItems.forEach(localItem => {
    const existing = merged.get(localItem.id);
    if (existing) {
      // Item exists, add quantities
      merged.set(localItem.id, {
        ...existing,
        quantity: existing.quantity + localItem.quantity,
      });
    } else {
      // New item, add it
      merged.set(localItem.id, { ...localItem });
    }
  });

  return Array.from(merged.values());
};

// --- Reducer ---
function cartReducer(state: CartState, action: CartAction): CartState {
  let newItems: CartItem[] = [];
  
  switch (action.type) {
    case 'SET_CART':
      newItems = action.payload;
      return {
        ...state,
        items: newItems,
        total: newItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
        itemCount: newItems.reduce((sum, item) => sum + item.quantity, 0),
        isCartLoaded: true,
      };

    case 'ADD_ITEM': {
      const existingItem = state.items.find(item => item.id === action.payload.id);
      if (existingItem) {
        newItems = state.items.map(item =>
          item.id === action.payload.id 
            ? { ...item, quantity: Math.min(item.quantity + 1, 99) } // Max 99
            : item
        );
      } else {
        newItems = [...state.items, { ...action.payload, quantity: 1 }];
      }
      break;
    }

    case 'REMOVE_ITEM':
      newItems = state.items.filter(item => item.id !== action.payload);
      break;

    case 'UPDATE_QUANTITY': {
      const { id, quantity } = action.payload;
      if (quantity <= 0) {
        newItems = state.items.filter(item => item.id !== id);
      } else {
        newItems = state.items.map(item =>
          item.id === id 
            ? { ...item, quantity: Math.min(Math.max(1, quantity), 99) } // Clamp between 1-99
            : item
        );
      }
      break;
    }

    case 'CLEAR_CART':
      newItems = [];
      break;

    case 'SET_LOADED':
      return { ...state, isCartLoaded: action.payload };

    case 'SET_SYNCING':
      return { ...state, isSyncing: action.payload };

    default:
      return state;
  }

  // Calculate derived state for item-modifying actions
  if (['ADD_ITEM', 'REMOVE_ITEM', 'UPDATE_QUANTITY', 'CLEAR_CART'].includes(action.type)) {
    return {
      ...state,
      items: newItems,
      total: newItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
      itemCount: newItems.reduce((sum, item) => sum + item.quantity, 0),
    };
  }

  return state;
}

// --- Context Provider ---
const CartContext = createContext<CartContextType | undefined>(undefined);

interface CartProviderProps {
  children: ReactNode;
}

export function CartProvider({ children }: CartProviderProps) {
  const { user, loading: authLoading } = useAuth();
  const [state, dispatch] = useReducer(cartReducer, {
    items: [],
    total: 0,
    itemCount: 0,
    isCartLoaded: false,
    isSyncing: false,
  });

  const isInitialLoad = useRef(true);
  const debounceTimer = useRef<NodeJS.Timeout | null>(null);
  const unsubscribeRef = useRef<Unsubscribe | null>(null);
  const hasMerged = useRef(false);

  // Effect 1: Load initial cart when auth state resolves
  useEffect(() => {
    if (authLoading) return;

    const loadInitialCart = async () => {
      dispatch({ type: 'SET_SYNCING', payload: true });
      let initialItems: CartItem[] = [];

      if (user) {
        console.log("Loading cart from Firestore for user:", user.uid);
        const firestoreItems = await loadFirestoreCart(user.uid);
        const localItems = loadLocalCart();

        if (localItems.length > 0 && !hasMerged.current) {
          // Merge local cart with Firestore cart
          console.log("Merging local cart with Firestore...");
          toast.loading('Syncing your cart...', { id: 'cart-sync' });
          
          initialItems = mergeCartItems(firestoreItems, localItems);
          
          // Save merged cart to Firestore
          const success = await saveFirestoreCart(user.uid, initialItems);
          if (success) {
            clearLocalCart();
            toast.success('Cart synced successfully!', { id: 'cart-sync' });
          } else {
            toast.error('Failed to sync cart', { id: 'cart-sync' });
          }
          
          hasMerged.current = true;
        } else {
          initialItems = firestoreItems;
        }
      } else {
        console.log("Loading cart from localStorage");
        initialItems = loadLocalCart();
        hasMerged.current = false; // Reset merge flag on logout
      }

      dispatch({ type: 'SET_CART', payload: initialItems });
      dispatch({ type: 'SET_SYNCING', payload: false });
      isInitialLoad.current = false;
    };

    loadInitialCart();

    // Cleanup subscription on unmount or user change
    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
      }
    };
  }, [user, authLoading]);

  // Effect 2: Debounced save to localStorage or Firestore
  useEffect(() => {
    if (isInitialLoad.current || !state.isCartLoaded || state.isSyncing) return;

    // Clear previous debounce timer
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }

    // Set new debounce timer
    debounceTimer.current = setTimeout(async () => {
      if (user) {
        console.log("Auto-saving cart to Firestore...");
        await saveFirestoreCart(user.uid, state.items);
      } else {
        console.log("Auto-saving cart to localStorage...");
        saveLocalCart(state.items);
      }
    }, CART_SYNC_DEBOUNCE);

    // Cleanup
    return () => {
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
    };
  }, [state.items, user, state.isCartLoaded, state.isSyncing]);

  // --- Cart Actions ---
  const addItem = (product: Product) => {
    dispatch({ type: 'ADD_ITEM', payload: product });
    toast.success(`${product.name} added to cart`, {
      icon: '🛒',
      duration: 2000,
    });
  };

  const removeItem = (productId: string) => {
    const item = state.items.find(i => i.id === productId);
    dispatch({ type: 'REMOVE_ITEM', payload: productId });
    if (item) {
      toast.success(`${item.name} removed from cart`, {
        icon: '🗑️',
        duration: 2000,
      });
    }
  };

  const updateQuantity = (productId: string, quantity: number) => {
    dispatch({ type: 'UPDATE_QUANTITY', payload: { id: productId, quantity } });
  };

  const clearCart = async () => {
    dispatch({ type: 'CLEAR_CART' });

    // Clear from Firestore if logged in
    if (user) {
      const cartColRef = getUserCartCollectionRef(user.uid);
      if (cartColRef && db) {
        const batch = writeBatch(db);
        try {
          const currentCartSnapshot = await getDocs(query(cartColRef));
          currentCartSnapshot.forEach(docSnap => {
            batch.delete(docSnap.ref);
          });
          await batch.commit();
        } catch (error) {
          console.error("Error clearing Firestore cart:", error);
          toast.error("Could not clear saved cart.");
        }
      }
    }

    // Clear from localStorage
    clearLocalCart();
    
    toast.success('Cart cleared', {
      icon: '🗑️',
      duration: 2000,
    });
  };

  const syncCart = async () => {
    if (!user || !state.isCartLoaded) return;

    dispatch({ type: 'SET_SYNCING', payload: true });
    const toastId = toast.loading('Syncing cart...');

    try {
      const success = await saveFirestoreCart(user.uid, state.items);
      if (success) {
        toast.success('Cart synced!', { id: toastId });
      } else {
        toast.error('Failed to sync cart', { id: toastId });
      }
    } catch (error) {
      console.error("Error syncing cart:", error);
      toast.error('Failed to sync cart', { id: toastId });
    } finally {
      dispatch({ type: 'SET_SYNCING', payload: false });
    }
  };

  const value: CartContextType = {
    ...state,
    addItem,
    removeItem,
    updateQuantity,
    clearCart,
    syncCart,
  };

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
}

// Hook to use cart context
export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}