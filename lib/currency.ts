export function formatCurrency(value: number) {
  // Use Indian rupee formatting. This will produce strings like "₹299.99" and
  // apply proper grouping for larger numbers (e.g. "₹1,23,456.00").
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(value);
}
