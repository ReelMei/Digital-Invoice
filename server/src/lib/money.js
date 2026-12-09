export function calculateTotals({ items, discountType, discountValue, depositPercent, payments = [] }) {
  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);

  let discount = 0;
  if (discountType === 'PERCENT') {
    discount = Math.round((subtotal * discountValue) / 100);
  } else if (discountType === 'FIXED') {
    discount = discountValue;
  }
  discount = Math.min(discount, subtotal);

  const total = subtotal - discount;
  const deposit = Math.round((total * depositPercent) / 100);
  const balance = total - deposit;
  const paid = payments.reduce((sum, p) => sum + p.amount, 0);
  const outstanding = total - paid;

  return { subtotal, discount, total, deposit, balance, paid, outstanding };
}