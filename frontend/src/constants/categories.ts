export const CATEGORIES = [
  'Travel',
  'Software',
  'Supplies',
  'Food',
  'Training',
  'Equipment',
  'Accommodation',
  'Other',
] as const;

export type Category = (typeof CATEGORIES)[number];
