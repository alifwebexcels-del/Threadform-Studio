import type { AdminIconName } from './admin-icons';

export const statuses = [
  'PENDING',
  'AWAITING_PAYMENT_CONFIRMATION',
  'PROOF_SENT',
  'CUTTING',
  'PRINTING_STITCHING',
  'QUALITY_CHECK',
  'SHIPPED',
  'COMPLETED',
  'REJECTED',
] as const;
export type Status = (typeof statuses)[number];
export type AdminSection =
  | 'overview'
  | 'orders'
  | 'production'
  | 'catalog'
  | 'designs'
  | 'users'
  | 'pricing'
  | 'exports'
  | 'customers'
  | 'settings';
export const sections: {
  id: AdminSection;
  label: string;
  icon: AdminIconName;
  group: 'Workspace' | 'Commercial' | 'Operations';
}[] = [
  { id: 'overview', label: 'Overview', icon: 'overview', group: 'Workspace' },
  { id: 'orders', label: 'Orders', icon: 'orders', group: 'Workspace' },
  { id: 'production', label: 'Production', icon: 'production', group: 'Workspace' },
  { id: 'catalog', label: 'Apparel catalog', icon: 'catalog', group: 'Commercial' },
  { id: 'designs', label: 'Studio designs', icon: 'catalog', group: 'Commercial' },
  { id: 'pricing', label: 'Pricing & FX', icon: 'pricing', group: 'Commercial' },
  { id: 'exports', label: 'Exports', icon: 'exports', group: 'Operations' },
  { id: 'customers', label: 'Customers', icon: 'customers', group: 'Operations' },
  { id: 'users', label: 'User directory', icon: 'customers', group: 'Operations' },
  { id: 'settings', label: 'Settings', icon: 'settings', group: 'Operations' },
];
export const statusLabel: Record<Status, string> = {
  PENDING: 'Pending',
  AWAITING_PAYMENT_CONFIRMATION: 'Awaiting payment',
  PROOF_SENT: 'Proof sent',
  CUTTING: 'Cutting',
  PRINTING_STITCHING: 'Printing / stitching',
  QUALITY_CHECK: 'Quality check',
  SHIPPED: 'Shipped',
  COMPLETED: 'Completed',
  REJECTED: 'Rejected',
};
export const nextStatus: Partial<Record<Status, Status>> = {
  PENDING: 'AWAITING_PAYMENT_CONFIRMATION',
  AWAITING_PAYMENT_CONFIRMATION: 'PROOF_SENT',
  PROOF_SENT: 'CUTTING',
  CUTTING: 'PRINTING_STITCHING',
  PRINTING_STITCHING: 'QUALITY_CHECK',
  QUALITY_CHECK: 'SHIPPED',
  SHIPPED: 'COMPLETED',
};
export type AdminOrder = {
  id: string;
  customer: string;
  garment: string;
  quantity: number;
  total: number;
  paid: number;
  status: Status;
  date: string;
  sizes: string;
  reason?: string;
  payments: { amount: number; reference: string }[];
};
export type Template = {
  sku: string;
  name: string;
  gsm: number;
  moq: number;
  price: number;
  archived: boolean;
};
export type AdminData = {
  orders: AdminOrder[];
  templates: Template[];
  fx: Record<'USD' | 'GBP' | 'EUR' | 'PKR', number>;
  addons: { name: string; price: number }[];
  discounts: { minimum: number; percent: number }[];
  discountsEnabled: boolean;
  quoteDays: number;
  qcChecks: Record<string, string[]>;
  editorTools: boolean;
  exportsEnabled: boolean;
  exportJobs: { id: string; orderId: string; status: 'Ready' | 'Failed' | 'Queued' }[];
};
export function initialAdminData(): AdminData {
  const templates: Template[] = [
    { sku: 'TEE-001', name: 'Classic T-shirt', gsm: 180, moq: 10, price: 5.5, archived: false },
    { sku: 'HOOD-001', name: 'Heavyweight Hoodie', gsm: 320, moq: 20, price: 18, archived: false },
    { sku: 'POLO-001', name: 'Performance Polo', gsm: 220, moq: 15, price: 11.25, archived: false },
    { sku: 'JER-001', name: 'Team Jersey', gsm: 160, moq: 10, price: 8.5, archived: false },
  ];
  const names = [
    'Northline Athletics',
    'Studio Meridian',
    'Atlas Running Co.',
    'Evergreen Supply',
    'Fieldwork Club',
    'Cobalt Apparel',
  ];
  const states: Status[] = [
    'QUALITY_CHECK',
    'AWAITING_PAYMENT_CONFIRMATION',
    'PRINTING_STITCHING',
    'CUTTING',
    'PENDING',
    'PROOF_SENT',
    'SHIPPED',
    'COMPLETED',
    'CUTTING',
    'PRINTING_STITCHING',
    'REJECTED',
    'COMPLETED',
  ];
  const orders = states.map((status, i): AdminOrder => {
    const quantity = [120, 80, 150, 60, 45, 100, 75, 90, 110, 65, 30, 50][i];
    const garment = templates[i % templates.length];
    const total = Math.round(quantity * garment.price * 100) / 100;
    return {
      id: `TF-2026-${String(1048 - i).padStart(4, '0')}`,
      customer: names[i % names.length],
      garment: garment.name,
      quantity,
      total,
      paid: ['PENDING', 'AWAITING_PAYMENT_CONFIRMATION', 'REJECTED'].includes(status)
        ? 0
        : total / 2,
      status,
      date: `2026-12-${String(28 - Math.floor(i / 2)).padStart(2, '0')}`,
      sizes: `S: ${Math.floor(quantity / 4)} · M: ${Math.ceil(quantity / 2)} · L: ${quantity - Math.floor(quantity / 4) - Math.ceil(quantity / 2)}`,
      payments: [],
    };
  });
  return {
    orders,
    templates,
    fx: { USD: 1, GBP: 0.8, EUR: 0.92, PKR: 280 },
    addons: [
      { name: 'Screen print', price: 1.25 },
      { name: 'Embroidery', price: 2.5 },
    ],
    discounts: [
      { minimum: 50, percent: 5 },
      { minimum: 100, percent: 10 },
    ],
    discountsEnabled: true,
    quoteDays: 14,
    qcChecks: {},
    editorTools: true,
    exportsEnabled: true,
    exportJobs: [
      { id: 'EXP-1048', orderId: orders[0].id, status: 'Ready' },
      { id: 'EXP-1047', orderId: orders[1].id, status: 'Failed' },
    ],
  };
}
export const usd = (value: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(value);
export const dateLabel = (value: string) =>
  new Date(value + 'T12:00:00Z').toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
