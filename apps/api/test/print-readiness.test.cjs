const test = require('node:test');
const assert = require('node:assert/strict');
const { getPrintWarnings, getRetentionMetadata } = require('../src/modules/uploads/print-readiness.ts');

test('low-resolution PNG receives advisory warnings', () => {
  assert.deepEqual(getPrintWarnings({ format: 'PNG', dpi: 150 }).map(w => w.code), ['LOW_DPI', 'NON_VECTOR']);
});

test('unknown resolution and non-vector artwork are reported', () => {
  assert.deepEqual(getPrintWarnings({ format: 'PNG' }).map(w => w.code), ['DPI_UNKNOWN', 'NON_VECTOR']);
  assert.deepEqual(getPrintWarnings({ format: 'AI', isVector: false }).map(w => w.code), ['NON_VECTOR']);
  assert.deepEqual(getPrintWarnings({ format: 'SVG', isVector: true }), []);
});

test('retention metadata handles leap days', () => {
  assert.deepEqual(getRetentionMetadata(new Date('2024-02-29T12:00:00Z')), {
    retentionYears: '5',
    retainUntil: '2029-02-28T12:00:00.000Z',
  });
});
