const test = require('node:test');
const assert = require('node:assert/strict');
const { applyMethod, designColors, getMethodRule, initialDesign, methodOptions, printWarnings } =
  require('../src/features/studio/model.ts');

function imageDesign(format, width, height) {
  const design = initialDesign();
  design.layers.front = [{
    id: 'logo', name: 'Logo', kind: 'image', imageSrc: 'logo', artworkFormat: format,
    pixelWidth: width, pixelHeight: height, x: 5, y: 5, width: 50.8, height: 25.4,
    color: '#ffffff', gradient: false,
  }];
  return design;
}

test('raster warnings use effective resolution at the printed size', () => {
  const warnings = printWarnings(imageDesign('raster', 400, 200));
  assert.ok(warnings.some(w => w.id.endsWith('-raster')));
  assert.ok(warnings.some(w => w.message.includes('200 DPI')));
  assert.ok(!printWarnings(imageDesign('raster', 600, 300)).some(w => w.id.endsWith('-dpi')));
});

test('vector artwork is not flagged as raster and unknown formats are reported', () => {
  assert.ok(!printWarnings(imageDesign('vector')).some(w => w.id.endsWith('-raster')));
  assert.ok(printWarnings(imageDesign('unknown')).some(w => w.id.endsWith('-format')));
  assert.deepEqual(designColors(imageDesign('vector')), []);
});

test('template method rules control colors and gradients', () => {
  const design = initialDesign();
  design.methodSettings = [{ code: 'ONE_INK', name: 'One ink', maxColors: 1, gradients: false }];
  design.method = 'ONE_INK';
  design.layers.front[0].gradient = true;
  assert.equal(methodOptions(design)[0].name, 'One ink');
  assert.equal(getMethodRule(design).maxColors, 1);
  assert.ok(printWarnings(design).some(w => w.id === 'color-limit'));
  const adjusted = applyMethod(design, 'ONE_INK');
  assert.equal(designColors(adjusted).length, 1);
  assert.equal(adjusted.layers.front[0].gradient, false);
  assert.deepEqual(printWarnings(adjusted), []);
});
