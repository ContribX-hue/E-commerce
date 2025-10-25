// pages/api/create-payment-intent.ts
import { NextApiRequest, NextApiResponse } from 'next';
import Stripe from 'stripe';

// Ensure your secret key is loaded correctly from environment variables
const stripeSecretKey = process.env.STRIPE_SECRET_KEY;

if (!stripeSecretKey) {
  throw new Error('Stripe secret key is not defined in environment variables.');
}

const stripe = new Stripe(stripeSecretKey, {
  apiVersion: '2024-06-20', // Use the latest API version
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'POST') {
    try {
      // IMPORTANT: Calculate the order total securely on the backend.
      // Never trust the total amount sent from the frontend.
      // For this example, we'll trust the amount sent in the request body,
      // but in a real app, you'd fetch product prices here based on item IDs.
      const { amount, currency = 'inr' } = req.body; // Expect amount in the smallest currency unit (e.g., paise for INR)

      if (typeof amount !== 'number' || amount <= 0) {
        return res.status(400).json({ error: 'Invalid amount provided.' });
      }

      // Create a PaymentIntent with the order amount and currency
      const paymentIntent = await stripe.paymentIntents.create({
        amount: amount, // Amount in paise/cents
        currency: currency,
        automatic_payment_methods: {
          enabled: true, // Let Stripe manage payment methods like cards, UPI, etc.
        },
        // Optionally add metadata like order ID, customer ID, etc.
        // metadata: { order_id: 'your_order_id' }
      });

      res.status(200).json({ clientSecret: paymentIntent.client_secret });

    } catch (err: any) {
      console.error('Stripe Error:', err.message);
      res.status(500).json({ error: `Internal Server Error: ${err.message}` });
    }
  } else {
    res.setHeader('Allow', 'POST');
    res.status(405).end('Method Not Allowed');
  }
}