const test = require('node:test');
const assert = require('node:assert/strict');

test('validates manual payment amounts and references', async () => {
  const { parsePayment, moneyUnits } = await import('../dist/modules/orders/payment-domain.js');
  const payment = parsePayment({ amount: '50.25', reference: ' REF ', recordedBy: ' Operator ' });
  assert.deepEqual(payment, { amount: '50.25', reference: 'REF', recordedBy: 'Operator' });
  assert.equal(moneyUnits(payment.amount), 502500n);
  for (const amount of ['0', '-1', '1.234', 'abc'])
    assert.throws(() => parsePayment({ amount, reference: 'R', recordedBy: 'O' }));
  assert.throws(() => parsePayment({ amount: '1', reference: ' ', recordedBy: 'O' }));
});
