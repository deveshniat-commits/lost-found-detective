export const CANONICAL_ITEM_CATEGORIES = [
  'Electronics',
  'Wallets & IDs',
  'Keys',
  'Bags & Luggage',
  'Accessories',
  'Documents',
  'Clothing',
  'Other',
] as const;

export type CanonicalItemCategory = (typeof CANONICAL_ITEM_CATEGORIES)[number];
