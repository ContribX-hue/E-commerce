// context/AuthContext.tsx
'use client'; // Required for context and hooks

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { getAuth, onAuthStateChanged, User } from 'firebase/auth';
import app from '@/lib/firebase'; // Import the initialized Firebase app instance

interface AuthContextType {
  user: User | null;
  loading: boolean;
  // Add login, logout, signup functions later if needed directly in context
}

// Create context with a default value
const AuthContext = createContext<AuthContextType>({ user: null, loading: true });

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const auth = getAuth(app); // Get auth instance

  useEffect(() => {
    // Listen for authentication state changes
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser); // Update user state
      setLoading(false); // Update loading state
    });

    // Cleanup subscription on unmount
    return () => unsubscribe();
  }, [auth]); // Dependency array includes auth instance

  const value = { user, loading };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children} {/* Optionally render children only when auth state is resolved */}
    </AuthContext.Provider>
  );
}

// Hook to use auth context
export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}