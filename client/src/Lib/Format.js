export function formatNaira(kobo) {
  const naira = kobo / 100;
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: naira % 1 === 0 ? 0 : 2,
  }).format(naira);
}

export function formatDate(value) {
  if (!value) return 'To be confirmed';
  return new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export const STATUS_LABELS = {
  AWAITING_DEPOSIT: 'Awaiting deposit',
  IN_PRODUCTION: 'In production',
  READY: 'Ready',
  PAID_IN_FULL: 'Paid in full',
  DELIVERED: 'Delivered',
};