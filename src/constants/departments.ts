export const DEPARTMENTS = [
  'Engineering',
  'Sales',
  'HR',
  'Marketing',
  'Finance',
  'Operations',
  'Legal',
] as const;

export type Department = (typeof DEPARTMENTS)[number];
