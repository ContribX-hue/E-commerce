// components/product/ProductGrid.tsx
import React from 'react';
import { Product } from '@/lib/types';
import ProductCard from './ProductCard';
import Skeleton from '@/components/ui/Skeleton';

interface ProductGridProps {
  products: Product[];
  loading?: boolean;
}

// Enhanced Skeleton Card component for loading state
const SkeletonCard = () => (
  <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition-shadow duration-200">
    {/* Image Placeholder */}
    <Skeleton 
      className="aspect-square w-full" 
      animation="wave"
      baseColor="#e5e7eb"
      highlightColor="#f3f4f6"
    />
    
    <div className="p-4 space-y-3">
      {/* Title Placeholder */}
      <Skeleton 
        className="h-5 w-3/4" 
        variant="rounded"
        animation="wave"
      />
      
      {/* Description Lines */}
      <div className="space-y-2">
        <Skeleton 
          className="h-3 w-full" 
          variant="rounded"
          animation="wave"
        />
        <Skeleton 
          className="h-3 w-5/6" 
          variant="rounded"
          animation="wave"
        />
      </div>
      
      {/* Price and Category Section */}
      <div className="flex items-center justify-between pt-2">
        <Skeleton 
          className="h-7 w-20" 
          variant="rounded"
          animation="wave"
        />
        <Skeleton 
          className="h-5 w-16 rounded-full" 
          animation="wave"
        />
      </div>
      
      {/* Button Placeholder */}
      <Skeleton 
        className="h-10 w-full rounded-lg" 
        animation="wave"
      />
    </div>
  </div>
);

export default function ProductGrid({ products, loading = false }: ProductGridProps) {
  // Loading State
  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {Array.from({ length: 8 }).map((_, index) => (
          <SkeletonCard key={`skeleton-${index}`} />
        ))}
      </div>
    );
  }

  // Empty State
  if (products.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="mb-4">
          <svg
            className="mx-auto h-12 w-12 text-gray-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
            />
          </svg>
        </div>
        <h3 className="text-gray-500 text-lg font-medium mb-2">
          No products found
        </h3>
        <p className="text-gray-400 text-sm">
          Try adjusting your search or check back later.
        </p>
      </div>
    );
  }

  // Products Grid
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}