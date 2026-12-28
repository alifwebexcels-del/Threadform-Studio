export const orderStatuses = [
  'PENDING', 'AWAITING_PAYMENT_CONFIRMATION', 'PROOF_SENT', 'CUTTING',
  'PRINTING_STITCHING', 'QUALITY_CHECK', 'SHIPPED', 'COMPLETED', 'REJECTED',
] as const;

export type OrderStatus = typeof orderStatuses[number];
export type Currency = 'USD' | 'GBP' | 'EUR' | 'PKR';

export class OrderError extends Error {
  readonly status: number;
  constructor(message: string, status: number = 400) {
    super(message);
    this.status = status;
  }
}

const nextStatus: Record<OrderStatus, OrderStatus | null> = {
  PENDING: 'AWAITING_PAYMENT_CONFIRMATION',
  AWAITING_PAYMENT_CONFIRMATION: 'PROOF_SENT',
  PROOF_SENT: 'CUTTING',
  CUTTING: 'PRINTING_STITCHING',
  PRINTING_STITCHING: 'QUALITY_CHECK',
  QUALITY_CHECK: 'SHIPPED',
  SHIPPED: 'COMPLETED',
  COMPLETED: null,
  REJECTED: null,
};

export function validateTransition(current: OrderStatus, target: unknown, reason?: unknown): asserts target is OrderStatus {
  if (typeof target !== 'string' || !(orderStatuses as readonly string[]).includes(target))
    throw new OrderError('Unknown order status.');
  if (target === 'REJECTED') {
    if (!['PENDING', 'AWAITING_PAYMENT_CONFIRMATION', 'PROOF_SENT'].includes(current))
      throw new OrderError(`Cannot reject an order in ${current}.`, 409);
    if (typeof reason !== 'string' || !reason.trim())
      throw new OrderError('A non-empty rejection reason is required.');
    return;
  }
  if (nextStatus[current] !== target)
    throw new OrderError(`Cannot transition from ${current} to ${target}.`, 409);
}

export type Submission = {
  userId: string;
  designId: string;
  currency: Currency;
  sizeQuantities: Record<string, number>;
  addonCodes: string[];
};

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function id(value: unknown): string {
  if (typeof value !== 'string' || !/^[1-9][0-9]{0,18}$/.test(value) || BigInt(value) > 9223372036854775807n)
    throw new OrderError('IDs must be positive PostgreSQL bigint strings.');
  return value;
}

export function parseSubmission(input: unknown): Submission {
  if (!record(input)) throw new OrderError('Expected an order submission object.');
  const { currency, sizeQuantities, addonCodes = [] } = input;
  if (!['USD', 'GBP', 'EUR', 'PKR'].includes(String(currency))) throw new OrderError('Unsupported currency.');
  if (!record(sizeQuantities) || !Object.keys(sizeQuantities).length) throw new OrderError('Size quantities are required.');
  const quantities: Record<string, number> = Object.create(null);
  for (const [size, quantity] of Object.entries(sizeQuantities)) {
    if (!/^[A-Za-z0-9_-]{1,32}$/.test(size) || !Number.isSafeInteger(quantity) ||
        (quantity as number) < 1 || (quantity as number) > 1000000)
      throw new OrderError('Each size must have a positive integer quantity up to 1,000,000.');
    quantities[size] = quantity as number;
  }
  if (!Array.isArray(addonCodes) || addonCodes.some(code => typeof code !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(code)) ||
      new Set(addonCodes).size !== addonCodes.length) throw new OrderError('Invalid or duplicate add-on codes.');
  return { userId: id(input.userId), designId: id(input.designId), currency: currency as Currency,
    sizeQuantities: quantities, addonCodes: addonCodes as string[] };
}

function fixed(value: string, digits: number): bigint {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(value);
  if (!match || (match[2]?.length ?? 0) > digits) throw new Error('Invalid database decimal.');
  return BigInt(match[1]) * 10n ** BigInt(digits) + BigInt((match[2] ?? '').padEnd(digits, '0') || '0');
}

export function calculateQuote(input: Submission, catalog: {
  moq: number;
  sizes: { code: string; priceUsd: string }[];
  addons: { code: string; priceUsd: string }[];
  unitsPerUsd: string;
}) {
  const quantity = Object.values(input.sizeQuantities).reduce((sum, count) => sum + count, 0);
  if (quantity < catalog.moq) throw new OrderError(`Minimum order quantity is ${catalog.moq}.`);
  const sizes = Object.entries(input.sizeQuantities).map(([code, count]) => {
    const size = catalog.sizes.find(item => item.code === code);
    if (!size) throw new OrderError(`Size ${code} is unavailable.`);
    return { code, quantity: count, priceUsd: size.priceUsd };
  });
  const addons = input.addonCodes.map(code => {
    const addon = catalog.addons.find(item => item.code === code);
    if (!addon) throw new OrderError(`Add-on ${code} is unavailable.`);
    return addon;
  });
  const unitAddon = addons.reduce((sum, addon) => sum + fixed(addon.priceUsd, 4), 0n);
  const usd = sizes.reduce((sum, size) => sum + (fixed(size.priceUsd, 4) + unitAddon) * BigInt(size.quantity), 0n);
  const rate = fixed(catalog.unitsPerUsd, 8);
  if (rate <= 0n) throw new Error('Invalid database FX rate.');
  // USD has 4 decimal places and FX has 8. Round half up to currency cents.
  const cents = (usd * rate + 5000000000n) / 10000000000n;
  if (cents > 99999999999999n) throw new OrderError('Quote exceeds the supported amount.');
  const total = `${cents / 100n}.${(cents % 100n).toString().padStart(2, '0')}`;
  return { quantity, sizes, addons, currency: input.currency, unitsPerUsd: catalog.unitsPerUsd, total };
}
