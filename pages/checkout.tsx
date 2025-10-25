import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { useCart } from '@/context/CartContext';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { CustomerInfo } from '@/lib/types';
import { addOrder } from '@/lib/firebase';

// Stripe Imports
import { loadStripe, StripeElementsOptions } from '@stripe/stripe-js';
import {
  Elements,
  CardElement,
  useStripe,
  useElements,
} from '@stripe/react-stripe-js';

// Load Stripe outside of component render to avoid recreating on every render
const stripePromise = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
  ? loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY)
  : null;

// Internal Checkout Form component that uses Stripe hooks
const CheckoutForm = ({ 
  customerInfo, 
  handleInputChange, 
  amount,
  items,
  orderTotal,
  tax,
  finalTotalInRupees 
}: {
  customerInfo: CustomerInfo;
  handleInputChange: (field: keyof CustomerInfo) => (e: React.ChangeEvent<HTMLInputElement>) => void;
  amount: number;
  items: any[];
  orderTotal: number;
  tax: number;
  finalTotalInRupees: number;
}) => {
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();
  const { clearCart } = useCart();
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setErrorMessage(null);

    if (!stripe || !elements) {
      setErrorMessage("Stripe is not ready. Please wait a moment and try again.");
      setLoading(false);
      return;
    }

    // 1. Create Payment Intent on Backend
    let clientSecret = '';
    try {
      const response = await fetch('/api/create-payment-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          amount: amount, 
          currency: 'inr',
          customerInfo: customerInfo
        }),
      });
      
      if (!response.ok) {
        throw new Error('Failed to create payment intent');
      }
      
      const data = await response.json();
      
      if (data.error || !data.clientSecret) {
        throw new Error(data.error || 'Failed to create payment intent.');
      }
      clientSecret = data.clientSecret;
    } catch (error: any) {
      console.error("Payment Intent Error:", error);
      setErrorMessage(error.message || "Could not initiate payment. Please try again.");
      setLoading(false);
      return;
    }

    // 2. Confirm Payment on Frontend
    const cardElement = elements.getElement(CardElement);
    if (!cardElement) {
      setErrorMessage("Card details not found. Please try again.");
      setLoading(false);
      return;
    }

    const { error: stripeError, paymentIntent } = await stripe.confirmCardPayment(
      clientSecret, {
        payment_method: {
          card: cardElement,
          billing_details: {
            name: customerInfo.name,
            email: customerInfo.email,
            address: {
              line1: customerInfo.address,
              city: customerInfo.city,
              postal_code: customerInfo.postalCode,
            }
          },
        },
      }
    );

    if (stripeError) {
      console.error('Stripe Confirmation Error:', stripeError);
      setErrorMessage(stripeError.message || 'Payment failed. Please check your card details.');
      setLoading(false);
      return;
    }

    // 3. Payment Succeeded - Save Order to Firestore
    if (paymentIntent && paymentIntent.status === 'succeeded') {
      console.log('Payment Succeeded:', paymentIntent.id);
      try {
        const orderData = {
          items: items.map(item => ({
            id: item.id,
            name: item.name,
            price: item.price,
            image: item.image,
            quantity: item.quantity,
          })),
          customerInfo,
          total: finalTotalInRupees,
          status: 'confirmed' as const,
          paymentIntentId: paymentIntent.id,
        };

        const orderId = await addOrder(orderData);

        if (orderId) {
          clearCart();
          router.push(`/confirmation?orderId=${orderId}&paymentIntentId=${paymentIntent.id}`);
        } else {
          throw new Error("Payment succeeded but failed to save order.");
        }
      } catch (orderError: any) {
        console.error("Order Saving Error:", orderError);
        setErrorMessage("Payment successful, but failed to save your order. Please contact support.");
        setLoading(false);
      }
    } else {
      setErrorMessage('Payment status: ' + (paymentIntent?.status ?? 'Unknown'));
      setLoading(false);
    }
  };

  const isFormValid = customerInfo.name && 
                     customerInfo.email && 
                     customerInfo.address && 
                     customerInfo.city && 
                     customerInfo.postalCode;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Shipping Information */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h2 className="text-xl font-semibold mb-6">Shipping Information</h2>
        
        <div className="grid grid-cols-1 gap-6">
          <Input
            label="Full Name"
            type="text"
            value={customerInfo.name}
            onChange={handleInputChange('name')}
            required
            placeholder="Enter your full name"
          />
          
          <Input
            label="Email Address"
            type="email"
            value={customerInfo.email}
            onChange={handleInputChange('email')}
            required
            placeholder="Enter your email address"
          />
          
          <Input
            label="Street Address"
            type="text"
            value={customerInfo.address}
            onChange={handleInputChange('address')}
            required
            placeholder="Enter your street address"
          />
          
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="City"
              type="text"
              value={customerInfo.city}
              onChange={handleInputChange('city')}
              required
              placeholder="City"
            />
            
            <Input
              label="Postal Code"
              type="text"
              value={customerInfo.postalCode}
              onChange={handleInputChange('postalCode')}
              required
              placeholder="Postal Code"
            />
          </div>
        </div>
      </div>

      {/* Payment Information */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h2 className="text-xl font-semibold mb-6">Payment Information</h2>
        
        {/* Stripe Card Element */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Card Details
          </label>
          <div className="p-3 border border-gray-300 rounded-lg focus-within:ring-2 focus-within:ring-primary-500 focus-within:border-primary-500">
            <CardElement 
              options={{
                style: {
                  base: {
                    fontSize: '16px',
                    color: '#374151',
                    '::placeholder': {
                      color: '#9CA3AF',
                    },
                    ':-webkit-autofill': {
                      color: '#374151',
                    },
                  },
                  invalid: {
                    color: '#DC2626',
                  },
                },
                hidePostalCode: true,
              }}
            />
          </div>
        </div>
        
        {errorMessage && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-sm text-red-600">{errorMessage}</p>
          </div>
        )}

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-4">
          <p className="text-sm text-blue-800">
            <strong>Test Card:</strong> Use 4242 4242 4242 4242 with any future date and CVC
          </p>
        </div>
      </div>

      {/* Order Summary and Submit Button - Now visible on all screen sizes */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h2 className="text-xl font-semibold mb-6">Order Summary</h2>
        
        {/* Order Items */}
        <div className="space-y-4 mb-6">
          {items.map((item) => (
            <div key={item.id} className="flex items-center space-x-4">
              <div className="relative w-16 h-16 rounded-lg overflow-hidden bg-gray-100">
                <img
                  src={item.image}
                  alt={item.name}
                  className="w-full h-full object-cover"
                />
              </div>
              
              <div className="flex-1">
                <h3 className="font-medium text-gray-900">{item.name}</h3>
                <p className="text-sm text-gray-600">Qty: {item.quantity}</p>
              </div>
              
              <p className="font-medium text-gray-900">
                ₹{(item.price * item.quantity).toFixed(2)}
              </p>
            </div>
          ))}
        </div>
        
        {/* Order Totals */}
        <div className="border-t pt-4 space-y-2">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>₹{orderTotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span>Shipping</span>
            <span className="text-green-600">Free</span>
          </div>
          <div className="flex justify-between">
            <span>Tax (8%)</span>
            <span>₹{tax.toFixed(2)}</span>
          </div>
          <div className="border-t pt-2">
            <div className="flex justify-between font-bold text-lg">
              <span>Total</span>
              <span>₹{finalTotalInRupees.toFixed(2)}</span>
            </div>
          </div>
        </div>
        
        {/* The actual submit button - now always visible */}
        <Button
          type="submit"
          loading={loading}
          className="w-full mt-6"
          disabled={!stripe || !elements || !isFormValid || loading || items.length === 0}
        >
          {loading ? 'Processing...' : `Pay ₹${finalTotalInRupees.toFixed(2)}`}
        </Button>
      </div>
    </form>
  );
};

// Main Checkout Page Component
export default function CheckoutPage() {
  const { items, total } = useCart();
  const router = useRouter();
  const [customerInfo, setCustomerInfo] = useState<CustomerInfo>({
    name: '',
    email: '',
    address: '',
    city: '',
    postalCode: '',
  });

  const handleInputChange = (field: keyof CustomerInfo) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setCustomerInfo(prev => ({
      ...prev,
      [field]: e.target.value
    }));
  };

  // Calculate totals
  const orderTotal = total;
  const tax = orderTotal * 0.08;
  const finalTotalInRupees = orderTotal + tax;
  const amountInPaise = Math.round(finalTotalInRupees * 100);

  // Stripe Elements options
  const options: StripeElementsOptions = {
    appearance: {
      theme: 'stripe',
      variables: {
        colorPrimary: '#3B82F6',
        borderRadius: '8px',
      },
    },
  };

  if (!stripePromise) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-center text-red-600">
        Stripe failed to load. Please check your publishable key configuration.
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="text-center py-12">
          <h1 className="text-2xl font-semibold text-gray-900 mb-4">
            Your cart is empty
          </h1>
          <p className="text-gray-600 mb-8">
            Add some products to your cart before proceeding to checkout.
          </p>
          <Button onClick={() => router.push('/')}>
            Continue Shopping
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-3xl font-bold text-gray-900 mb-8">Checkout</h1>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
        {/* Left Column - Checkout Form */}
        <div>
          <Elements stripe={stripePromise} options={options}>
            <CheckoutForm
              customerInfo={customerInfo}
              handleInputChange={handleInputChange}
              amount={amountInPaise}
              items={items}
              orderTotal={orderTotal}
              tax={tax}
              finalTotalInRupees={finalTotalInRupees}
            />
          </Elements>
        </div>
        
        {/* Right Column - Order Summary (Desktop) - Removed placeholder button */}
        <div className="hidden lg:block">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 sticky top-4">
            <h2 className="text-xl font-semibold mb-6">Order Summary</h2>
            
            {/* Order Items */}
            <div className="space-y-4 mb-6">
              {items.map((item) => (
                <div key={item.id} className="flex items-center space-x-4">
                  <div className="relative w-16 h-16 rounded-lg overflow-hidden bg-gray-100">
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  
                  <div className="flex-1">
                    <h3 className="font-medium text-gray-900">{item.name}</h3>
                    <p className="text-sm text-gray-600">Qty: {item.quantity}</p>
                  </div>
                  
                  <p className="font-medium text-gray-900">
                    ₹{(item.price * item.quantity).toFixed(2)}
                  </p>
                </div>
              ))}
            </div>
            
            {/* Order Totals */}
            <div className="border-t pt-4 space-y-2">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>₹{orderTotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Shipping</span>
                <span className="text-green-600">Free</span>
              </div>
              <div className="flex justify-between">
                <span>Tax (8%)</span>
                <span>₹{tax.toFixed(2)}</span>
              </div>
              <div className="border-t pt-2">
                <div className="flex justify-between font-bold text-lg">
                  <span>Total</span>
                  <span>₹{finalTotalInRupees.toFixed(2)}</span>
                </div>
              </div>
            </div>
            
            {/* Removed the placeholder button and text */}
          </div>
        </div>
      </div>
    </div>
  );
}