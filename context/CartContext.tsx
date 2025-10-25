// context/CartContext.tsx
'use client';

import React, { createContext, useContext, useReducer, ReactNode, useEffect, useRef } from 'react';
import { CartItem, Product } from '@/lib/types';

// Cart state type
interface CartState {
  items: CartItem[];
  total: number;
  itemCount: number;
}

// Cart actions
type CartAction =
  | { type: 'ADD_ITEM'; payload: Product }
  | { type: 'REMOVE_ITEM'; payload: string }
  | { type: 'UPDATE_QUANTITY'; payload: { id: string; quantity: number } }
  | { type: 'CLEAR_CART' };

// Cart context type
interface CartContextType extends CartState {
  addItem: (product: Product) => void;
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
}

// Function to load state from localStorage safely
const loadState = (): CartState => {
  // Check if we're in a browser environment
  if (typeof window === 'undefined') {
    return { items: [], total: 0, itemCount: 0 };
  }

  try {
    const serializedState = localStorage.getItem('cartState');
    if (serializedState === null) {
      // No state saved, return initial
      return { items: [], total: 0, itemCount: 0 };
    }
    const loadedState: CartState = JSON.parse(serializedState);
    // Recalculate total and itemCount based on loaded items for consistency
    const total = loadedState.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const itemCount = loadedState.items.reduce((sum, item) => sum + item.quantity, 0);
    return { ...loadedState, total, itemCount };
  } catch (err) {
    console.error("Could not load cart state from localStorage", err);
    return { items: [], total: 0, itemCount: 0 }; // Return initial on error
  }
};

// Cart reducer
function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case 'ADD_ITEM': {
      const existingItem = state.items.find(item => item.id === action.payload.id);
      
      let newItems: CartItem[];
      if (existingItem) {
        newItems = state.items.map(item =>
          item.id === action.payload.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      } else {
        newItems = [...state.items, { ...action.payload, quantity: 1 }];
      }
      
      return {
        ...state,
        items: newItems,
        total: newItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
        itemCount: newItems.reduce((sum, item) => sum + item.quantity, 0),
      };
    }
    
    case 'REMOVE_ITEM': {
      const newItems = state.items.filter(item => item.id !== action.payload);
      return {
        ...state,
        items: newItems,
        total: newItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
        itemCount: newItems.reduce((sum, item) => sum + item.quantity, 0),
      };
    }
    
    case 'UPDATE_QUANTITY': {
      const newItems = state.items.map(item =>
        item.id === action.payload.id
          ? { ...item, quantity: Math.max(0, action.payload.quantity) }
          : item
      ).filter(item => item.quantity > 0);
      
      return {
        ...state,
        items: newItems,
        total: newItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
        itemCount: newItems.reduce((sum, item) => sum + item.quantity, 0),
      };
    }
    
    case 'CLEAR_CART': {
      return { items: [], total: 0, itemCount: 0 };
    }
    
    default:
      return state;
  }
}

// Create context
const CartContext = createContext<CartContextType | undefined>(undefined);

// Cart provider component
interface CartProviderProps {
  children: ReactNode;
}

export function CartProvider({ children }: CartProviderProps) {
  // Initialize state by calling loadState
  // Use a function in useReducer initializer to ensure loadState runs only once
  const [state, dispatch] = useReducer(cartReducer, undefined, loadState);
  const isInitialMount = useRef(true); // Ref to track initial mount

  // Effect to save state to localStorage whenever items change
  useEffect(() => {
    // Skip saving on the very first render cycle if state was just loaded
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }

    // Check if we're in a browser environment
    if (typeof window === 'undefined') {
      return;
    }

    try {
      const stateToSave = { items: state.items }; // Only save items
      const serializedState = JSON.stringify(stateToSave);
      localStorage.setItem('cartState', serializedState);
    } catch (err) {
      console.error("Could not save cart state to localStorage", err);
    }
  }, [state.items]); // Dependency array: run only when items change

  const addItem = (product: Product) => {
    dispatch({ type: 'ADD_ITEM', payload: product });
  };

  const removeItem = (productId: string) => {
    dispatch({ type: 'REMOVE_ITEM', payload: productId });
  };

  const updateQuantity = (productId: string, quantity: number) => {
    dispatch({ type: 'UPDATE_QUANTITY', payload: { id: productId, quantity } });
  };

  const clearCart = () => {
    dispatch({ type: 'CLEAR_CART' });
    // Also clear localStorage when clearing cart
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem('cartState');
      } catch (err) {
        console.error("Could not clear cart state from localStorage", err);
      }
    }
  };

  const value: CartContextType = {
    ...state,
    addItem,
    removeItem,
    updateQuantity,
    clearCart,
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