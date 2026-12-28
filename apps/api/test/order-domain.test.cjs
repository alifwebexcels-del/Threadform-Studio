const test = require('node:test');
const assert = require('node:assert/strict');
const { parseSubmission, calculateQuote, validateTransition, OrderError } = require('../src/modules/orders/order-domain.ts');

const submission = () => parseSubmission({
  userId: '1', designId: '2', currency: 'GBP', sizeQuantities: { S: 4, M: 6 }, addonCodes: ['PRINT'],
});
const catalog = () => ({
  moq: 10,
  sizes: [{ code: 'S', priceUsd: '5.0000' }, { code: 'M', priceUsd: '6.0000' }],
  addons: [{ code: 'PRINT', priceUsd: '0.5000' }],
  unitsPerUsd: '0.80000000',
});

test('quotes current per-size, per-unit add-on and FX prices', () => {
  assert.equal(calculateQuote(submission(), catalog()).total, '48.80');
  const changed = catalog();
  changed.unitsPerUsd = '0.90000000';
  assert.equal(calculateQuote(submission(), changed).total, '54.90');
});

test('rejects insufficient quantities and unavailable catalog choices', () => {
  assert.throws(() => calculateQuote(submission(), { ...catalog(), moq: 11 }), OrderError);
  assert.throws(() => calculateQuote(submission(), { ...catalog(), addons: [] }), OrderError);
  assert.throws(() => calculateQuote(submission(), { ...catalog(), sizes: [] }), OrderError);
  assert.throws(() => parseSubmission({ ...submission(), sizeQuantities: { S: -1 } }), OrderError);
});

test('enforces sequential transitions and rejection reason', () => {
  validateTransition('PENDING', 'AWAITING_PAYMENT_CONFIRMATION');
  validateTransition('PROOF_SENT', 'REJECTED', ' Revise logo ');
  assert.throws(() => validateTransition('PENDING', 'CUTTING'), OrderError);
  assert.throws(() => validateTransition('PENDING', 'REJECTED', '  '), OrderError);
  assert.throws(() => validateTransition('REJECTED', 'PENDING'), OrderError);
  assert.throws(() => validateTransition('COMPLETED', 'REJECTED', 'reason'), OrderError);
});
