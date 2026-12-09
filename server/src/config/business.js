export function getBusiness() {
  return {
    name: process.env.BUSINESS_NAME || 'Your Brand',
    phone: process.env.BUSINESS_PHONE || '',
    email: process.env.BUSINESS_EMAIL || '',
    whatsapp: process.env.BUSINESS_WHATSAPP || '',
    bank: {
      name: process.env.BANK_NAME || '',
      accountName: process.env.BANK_ACCOUNT_NAME || '',
      accountNumber: process.env.BANK_ACCOUNT_NUMBER || '',
    },
  };
}