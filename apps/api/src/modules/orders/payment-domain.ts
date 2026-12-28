import { OrderError } from './order-domain.js';

export function moneyUnits(value: string): bigint {
  const match = /^(\d+)(?:\.(\d{1,4}))?$/.exec(value);
  if (!match) throw new OrderError('Invalid monetary amount.');
  return BigInt(match[1]) * 10000n + BigInt((match[2] ?? '').padEnd(4, '0') || '0');
}

export function parsePayment(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new OrderError('Expected payment details.');
  const input = value as Record<string, unknown>;
  if (typeof input.amount !== 'string' || !/^\d{1,12}(?:\.\d{1,2})?$/.test(input.amount) || moneyUnits(input.amount) <= 0n)
    throw new OrderError('Amount must be a positive decimal with at most two decimal places.');
  const reference = typeof input.reference === 'string' ? input.reference.trim() : '';
  const recordedBy = typeof input.recordedBy === 'string' ? input.recordedBy.trim() : '';
  if (!reference || reference.length > 120 || !recordedBy || recordedBy.length > 120)
    throw new OrderError('A payment reference and recorder name are required.');
  return { amount: input.amount, reference, recordedBy };
}
