import React, { useState, useEffect } from 'react';
import { Product, ProductFormData } from '@/lib/types';
import { fetchProducts, addProduct, updateProduct, deleteProduct } from '@/lib/firebase';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import toast from 'react-hot-toast';

export default function AdminPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAddingProduct, setIsAddingProduct] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formData, setFormData] = useState<ProductFormData>({
    name: '',
    description: '',
    price: 0,
    image: '',
    category: '',
    inStock: true,
  });

  // Fetch products when component mounts
  useEffect(() => {
    loadProducts();
  }, []);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const fetchedProducts = await fetchProducts();
      setProducts(fetchedProducts);
    } catch (error) {
      console.error('Error loading products:', error);
      toast.error('Error loading products');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field: keyof ProductFormData) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const value = field === 'price' ? parseFloat(e.target.value) || 0 : 
                 field === 'inStock' ? e.target.value === 'true' :
                 e.target.value;
    
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      price: 0,
      image: '',
      category: '',
      inStock: true,
    });
    setIsAddingProduct(false);
    setEditingProduct(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const action = editingProduct ? 'Updating' : 'Adding';
    const toastId = toast.loading(`${action} product...`);

    try {
      let success = false;
      let productName = formData.name;

      if (editingProduct) {
        success = await updateProduct(editingProduct.id, formData);
        productName = editingProduct.name;
      } else {
        const newProductId = await addProduct(formData);
        success = !!newProductId;
      }

      if (success) {
        toast.success(`Product "${productName}" ${editingProduct ? 'updated' : 'added'} successfully!`, { id: toastId });
        resetForm();
        await loadProducts();
      } else {
        throw new Error(`Failed to ${editingProduct ? 'update' : 'add'} product.`);
      }
    } catch (error: any) {
      console.error(`Error ${action.toLowerCase()} product:`, error);
      toast.error(`Error: ${error.message || 'Could not save product.'}`, { id: toastId });
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (product: Product) => {
    setFormData({
      name: product.name,
      description: product.description,
      price: product.price,
      image: product.image,
      category: product.category,
      inStock: product.inStock,
    });
    setEditingProduct(product);
    setIsAddingProduct(true);
  };

  const handleDelete = async (productId: string, productName: string) => {
    if (window.confirm(`Are you sure you want to delete "${productName}"?`)) {
      setLoading(true);
      const toastId = toast.loading(`Deleting "${productName}"...`);

      try {
        const success = await deleteProduct(productId);
        if (success) {
          toast.success(`"${productName}" deleted successfully!`, { id: toastId });
          await loadProducts();
        } else {
          throw new Error("Failed to delete product.");
        }
      } catch (error: any) {
        console.error('Error deleting product:', error);
        toast.error(`Error: ${error.message || 'Could not delete product.'}`, { id: toastId });
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Admin Dashboard</h1>
        <Button
          onClick={() => setIsAddingProduct(true)}
          disabled={isAddingProduct || loading}
        >
          Add New Product
        </Button>
      </div>

      {/* Add/Edit Product Form */}
      {isAddingProduct && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-8">
          <h2 className="text-xl font-semibold mb-6">
            {editingProduct ? 'Edit Product' : 'Add New Product'}
          </h2>
          
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Input
              label="Product Name"
              type="text"
              value={formData.name}
              onChange={handleInputChange('name')}
              required
              placeholder="Enter product name"
            />
            
            <Input
              label="Price"
              type="number"
              step="0.01"
              value={formData.price}
              onChange={handleInputChange('price')}
              required
              placeholder="0.00"
            />
            
            <Input
              label="Category"
              type="text"
              value={formData.category}
              onChange={handleInputChange('category')}
              required
              placeholder="Enter category"
            />
            
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Stock Status
              </label>
              <select
                value={formData.inStock.toString()}
                onChange={handleInputChange('inStock')}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="true">In Stock</option>
                <option value="false">Out of Stock</option>
              </select>
            </div>
            
            <div className="md:col-span-2">
              <Input
                label="Image URL"
                type="url"
                value={formData.image}
                onChange={handleInputChange('image')}
                required
                placeholder="https://example.com/image.jpg"
              />
            </div>
            
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Description
              </label>
              <textarea
                value={formData.description}
                onChange={handleInputChange('description')}
                rows={4}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                placeholder="Enter product description"
                required
              />
            </div>
            
            <div className="md:col-span-2 flex space-x-4">
              <Button type="submit" loading={loading}>
                {editingProduct ? 'Update Product' : 'Add Product'}
              </Button>
              <Button type="button" variant="secondary" onClick={resetForm} disabled={loading}>
                Cancel
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Products List */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold">Products ({products.length})</h2>
        </div>
        
        <div className="overflow-x-auto">
          {loading && products.length === 0 ? (
            <div className="p-6 text-center text-gray-500">Loading products...</div>
          ) : products.length === 0 ? (
            <div className="p-6 text-center text-gray-500">No products found. Add your first product above.</div>
          ) : (
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Product
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Category
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Price
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Stock
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {products.map((product) => (
                  <tr key={product.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <img
                          className="h-12 w-12 rounded-lg object-cover"
                          src={product.image}
                          alt={product.name}
                        />
                        <div className="ml-4">
                          <div className="text-sm font-medium text-gray-900">
                            {product.name}
                          </div>
                          <div className="text-sm text-gray-500 max-w-xs truncate">
                            {product.description}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {product.category}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      ${product.price.toFixed(2)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        product.inStock 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {product.inStock ? 'In Stock' : 'Out of Stock'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => handleEdit(product)}
                        disabled={loading}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => handleDelete(product.id, product.name)}
                        disabled={loading}
                      >
                        Delete
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}