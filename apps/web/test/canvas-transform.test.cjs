const test = require('node:test');
const assert = require('node:assert/strict');
const { resizeLayer, initialDesign } = require('../src/features/studio/model.ts');

const layer = () => ({ ...initialDesign().layers.front[0], x: 20, y: 20, width: 40, height: 20 });

test('corner scaling preserves aspect ratio and opposite anchor', () => {
  const resized = resizeLayer(layer(), 'front', 'se', 20, 10, false, false);
  assert.equal(resized.x, 20);
  assert.equal(resized.y, 20);
  assert.equal(resized.width, 60);
  assert.equal(resized.height, 30);
});

test('free scaling and center scaling respect the safe boundary', () => {
  const free = resizeLayer(layer(), 'front', 'se', 10, 30, true, false);
  assert.equal(free.width, 50);
  assert.equal(free.height, 50);
  const centered = resizeLayer(layer(), 'front', 'nw', -1000, -1000, false, true);
  assert.equal(centered.x + centered.width / 2, 40);
  assert.equal(centered.y + centered.height / 2, 30);
  assert.ok(centered.x >= 3 && centered.y >= 3);
});

test('edge handles resize one axis', () => {
  const resized = resizeLayer(layer(), 'front', 'w', -10, 0, false, false);
  assert.equal(resized.x, 10);
  assert.equal(resized.width, 50);
  assert.equal(resized.height, 20);
});
