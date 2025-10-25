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
  Timestamp,
  query,
  where,
  limit,
  orderBy
} from 'firebase/firestore';
import { Product, Order, ProductFormData, CustomerInfo } from '@/lib/types';

// Your web app's Firebase configuration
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
      createdAt: (doc.data().createdAt as Timestamp)?.toDate(),
      updatedAt: (doc.data().updatedAt as Timestamp)?.toDate(),
    })) as Product[];
    return products;
  } catch (error) {
    console.error("Error fetching products: ", error);
    return [];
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
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
    console.log("Product added with ID: ", docRef.id);
    return docRef.id;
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
      updatedAt: Timestamp.now(),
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

// Fetch related products by category, excluding the current product ID
export const fetchRelatedProducts = async (category: string, currentProductId: string, count: number = 4): Promise<Product[]> => {
  if (!productsCollectionRef) {
    console.error("Firestore not initialized for fetchRelatedProducts");
    return [];
  }
  try {
    // Query for products in the same category
    const q = query(
      productsCollectionRef,
      where("category", "==", category),
      limit(count + 1)
    );
    const querySnapshot = await getDocs(q);

    const relatedProducts = querySnapshot.docs
      .map(doc => ({
        id: doc.id,
        ...doc.data(),
        createdAt: (doc.data().createdAt as Timestamp)?.toDate(),
        updatedAt: (doc.data().updatedAt as Timestamp)?.toDate(),
      }))
      .filter(product => product.id !== currentProductId)
      .slice(0, count) as Product[];

    return relatedProducts;
  } catch (error) {
    console.error("Error fetching related products: ", error);
    return [];
  }
};

// --- Order Functions ---

// Fetch orders for a specific user ID, sorted by date
export const fetchUserOrders = async (userId: string): Promise<Order[]> => {
  if (!db) {
    console.error("Firestore not initialized for fetchUserOrders");
    return [];
  }
  try {
    const userOrdersRef = collection(db, 'orders');
    const q = query(
      userOrdersRef,
      where("customerInfo.userId", "==", userId),
      orderBy("createdAt", "desc")
    );

    const querySnapshot = await getDocs(q);
    const orders = querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      createdAt: (doc.data().createdAt as Timestamp)?.toDate(),
    })) as Order[];
    return orders;
  } catch (error) {
    console.error("Error fetching user orders: ", error);
    return [];
  }
};

// Add a new order (updated to include userId)
export const addOrder = async (orderData: Omit<Order, 'id' | 'createdAt'> & { userId: string | null }): Promise<string | null> => {
  try {
    // Make sure items are plain objects
    const sanitizedItems = orderData.items.map(item => ({ ...item }));

    const dataToSave: any = {
      items: sanitizedItems,
      customerInfo: {
        ...orderData.customerInfo,
        userId: orderData.userId
      },
      total: orderData.total,
      status: orderData.status || 'confirmed',
      createdAt: Timestamp.now(),
    };

    // Include paymentIntentId if available
    if (orderData.paymentIntentId) {
      dataToSave.paymentIntentId = orderData.paymentIntentId;
    }

    const docRef = await addDoc(ordersCollectionRef, dataToSave);
    console.log("Order added with ID: ", docRef.id);
    return docRef.id;
  } catch (error) {
    console.error("Error adding order: ", error);
    return null;
  }
};

export { db };
export default app;