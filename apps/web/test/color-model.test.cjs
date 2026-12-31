const test = require('node:test');
const assert = require('node:assert/strict');
const { hexToRgb, rgbToHex, rgbToCmyk, cmykToRgb } =
  require('../src/features/studio/color-model.ts');

test('RGB hex values round trip', () => {
  assert.deepEqual(hexToRgb('#C8102E'), { r: 200, g: 16, b: 46 });
  assert.equal(rgbToHex(hexToRgb('#C8102E')), '#c8102e');
  assert.equal(hexToRgb('#xyz'), null);
});

test('CMYK conversion handles black, white and primary colors', () => {
  assert.deepEqual(rgbToCmyk({ r: 0, g: 0, b: 0 }), { c: 0, m: 0, y: 0, k: 100 });
  assert.deepEqual(rgbToCmyk({ r: 255, g: 255, b: 255 }), { c: 0, m: 0, y: 0, k: 0 });
  assert.deepEqual(cmykToRgb({ c: 100, m: 0, y: 0, k: 0 }), { r: 0, g: 255, b: 255 });
});
