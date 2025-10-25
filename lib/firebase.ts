// lib/firebase.ts
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  getDocs,
  getDoc,
  addDoc,
  doc,
  updateDoc,
  deleteDoc,
  Timestamp, // Import Timestamp
  query,     // Import query
  where      // Import where (if needed later for filtering)
} from 'firebase/firestore';
import { Product, Order, ProductFormData, CustomerInfo } from '@/lib/types'; // Assuming types.ts is correct

// Your web app's Firebase configuration (should be loaded securely in real apps)
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

// Initialize Firebase only if it hasn't been initialized yet
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
const db = getFirestore(app);

// Collection references
const productsCollectionRef = collection(db, 'products');
const ordersCollectionRef = collection(db, 'orders');

// --- Product Functions ---

// Fetch all products
export const fetchProducts = async (): Promise<Product[]> => {
  try {
    const querySnapshot = await getDocs(productsCollectionRef);
    const products = querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      // Convert Timestamps back to Date objects if needed, or handle in component
      createdAt: (doc.data().createdAt as Timestamp)?.toDate(),
      updatedAt: (doc.data().updatedAt as Timestamp)?.toDate(),
    })) as Product[];
    return products;
  } catch (error) {
    console.error("Error fetching products: ", error);
    return []; // Return empty array on error
  }
};

// Fetch a single product by ID
export const fetchProductById = async (id: string): Promise<Product | null> => {
  try {
    const docRef = doc(db, 'products', id);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      return {
        id: docSnap.id,
        ...docSnap.data(),
        // Convert Timestamps back to Date objects if needed
        createdAt: (docSnap.data().createdAt as Timestamp)?.toDate(),
        updatedAt: (docSnap.data().updatedAt as Timestamp)?.toDate(),
      } as Product;
    } else {
      console.log("No such product document!");
      return null;
    }
  } catch (error) {
    console.error("Error fetching product by ID: ", error);
    return null;
  }
};

// Add a new product
export const addProduct = async (productData: ProductFormData): Promise<string | null> => {
  try {
    const docRef = await addDoc(productsCollectionRef, {
      ...productData,
      createdAt: Timestamp.now(), // Use Firestore Timestamp
      updatedAt: Timestamp.now(), // Use Firestore Timestamp
    });
    console.log("Product added with ID: ", docRef.id);
    return docRef.id; // Return the new document ID
  } catch (error) {
    console.error("Error adding product: ", error);
    return null;
  }
};

// Update an existing product
export const updateProduct = async (id: string, productData: Partial<ProductFormData>): Promise<boolean> => {
  try {
    const docRef = doc(db, 'products', id);
    await updateDoc(docRef, {
      ...productData,
      updatedAt: Timestamp.now(), // Update the timestamp
    });
    console.log("Product updated with ID: ", id);
    return true;
  } catch (error) {
    console.error("Error updating product: ", error);
    return false;
  }
};

// Delete a product
export const deleteProduct = async (id: string): Promise<boolean> => {
  try {
    const docRef = doc(db, 'products', id);
    await deleteDoc(docRef);
    console.log("Product deleted with ID: ", id);
    return true;
  } catch (error) {
    console.error("Error deleting product: ", error);
    return false;
  }
};


// --- Order Functions ---

// Add a new order
export const addOrder = async (orderData: Omit<Order, 'id' | 'createdAt'>): Promise<string | null> => {
  try {
    // Make sure items are plain objects if they contain custom class instances
    const sanitizedItems = orderData.items.map(item => ({ ...item }));

    const docRef = await addDoc(ordersCollectionRef, {
      ...orderData,
      items: sanitizedItems, // Use sanitized items
      createdAt: Timestamp.now(), // Use Firestore Timestamp for order creation time
      status: 'confirmed', // Set initial status
    });
    console.log("Order added with ID: ", docRef.id);
    return docRef.id; // Return the new order ID
  } catch (error) {
    console.error("Error adding order: ", error);
    return null;
  }
};


export { db }; // Export db if needed elsewhere
export default app; // Export app if needed elsewhere