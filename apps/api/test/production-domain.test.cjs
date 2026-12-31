const test = require('node:test');
const assert = require('node:assert/strict');
const { parseProduction } = require('../dist/modules/catalog/production-domain.js');

const settings = () => ({
  zones: [{ code: 'FRONT', name: 'Front Chest', view: 'Front', width: 140, height: 110,
    bleed: 3, maxLogoWidth: 130, maxLogoHeight: 100, x: 190, y: 145 }],
  methods: [{ code: 'SCREEN_PRINT', name: 'Screen Print', maxColors: 3, gradients: false },
    { code: 'SUBLIMATION', name: 'Sublimation', maxColors: null, gradients: true }],
});
test('accepts zones and full-color print methods', () => {
  assert.equal(parseProduction(settings()).methods[1].maxColors, null);
});
test('rejects logos outside bleed boundaries and duplicate codes', () => {
  const oversized = settings();
  oversized.zones[0].maxLogoWidth = 135;
  assert.throws(() => parseProduction(oversized), /bleed margins/);
  const duplicate = settings();
  duplicate.methods.push(duplicate.methods[0]);
  assert.throws(() => parseProduction(duplicate), /unique/);
  const invalid = settings();
  invalid.methods[0].maxColors = 0;
  assert.throws(() => parseProduction(invalid), /color limit/);
});
