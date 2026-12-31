const test = require('node:test');
const assert = require('node:assert/strict');
const {
  availableZones, clampLayer, initialDesign, productionZoneSettings, resizeLayer,
} = require('../src/features/studio/model.ts');

const settings = {
  zoneSettings: productionZoneSettings([{
    code: 'FRONT_CHEST', view: 'Front', x: 10, y: 20, width: 100, height: 80,
    bleed: 5, maxLogoWidth: 40, maxLogoHeight: 20,
  }]),
};
const logo = {
  id: 'logo', name: 'Logo', kind: 'image', imageSrc: 'logo.png', aspectRatio: 2,
  x: -50, y: 100, width: 90, height: 45, color: '#ffffff', gradient: false,
};

test('logo dimensions and position fit the configured safe area and size limit', () => {
  const result = clampLayer(logo, 'front', settings);
  assert.equal(result.width, 40);
  assert.equal(result.height, 20);
  assert.equal(result.x, 5);
  assert.equal(result.y, 55);
});

test('logo resizing preserves aspect ratio and respects maximum dimensions', () => {
  const start = { ...logo, x: 10, y: 10, width: 20, height: 10 };
  const result = resizeLayer(start, 'front', 'se', 500, 500, true, false, settings);
  assert.equal(result.width, 40);
  assert.equal(result.height, 20);
  assert.equal(result.x, 10);
  assert.equal(result.y, 10);
  const smaller = resizeLayer(start, 'front', 'e', -10, 0, false, false, settings);
  assert.equal(smaller.width, 10);
  assert.equal(smaller.height, 5);
});

test('only configured supported zones are available', () => {
  assert.deepEqual(availableZones(settings).map(zone => zone.id), ['front']);
  assert.equal(availableZones(initialDesign()).length, 5);
  assert.deepEqual(productionZoneSettings([{
    code: 'FRONT_CHEST', view: 'Front', x: 0, y: 0, width: 10, height: 10,
    bleed: 4, maxLogoWidth: 5, maxLogoHeight: 5,
  }]), {});
});
