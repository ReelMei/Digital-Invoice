export function nairaToKobo(value) {
  const n = parseFloat(String(value).replace(/,/g, ''));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : 0;
}

// Preview only. The server recalculates everything when the order is saved.
export function calculateTotals({ items, discountType, discountValue, depositPercent }) {
  const subtotal = items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
  let discount = 0;
  if (discountType === 'PERCENT') discount = Math.round((subtotal * discountValue) / 100);
  else if (discountType === 'FIXED') discount = discountValue;
  discount = Math.min(discount, subtotal);
  const total = subtotal - discount;
  const deposit = Math.round((total * depositPercent) / 100);
  return { subtotal, discount, total, deposit, balance: total - deposit };
}