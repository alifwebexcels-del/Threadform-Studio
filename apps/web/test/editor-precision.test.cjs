const test = require('node:test');
const assert = require('node:assert/strict');
const { initialDesign, snapMove, snapResizeDelta, swapPalette } = require('../src/features/studio/model.ts');

test('movement snaps to the canvas grid and respects bleed', () => {
  const design = initialDesign();
  design.layers.front = [];
  const layer = { id: 'a', name: 'Shape', kind: 'rect', x: 19, y: 14, width: 30, height: 20, color: '#000000', gradient: false };
  const result = snapMove(layer, 'front', design);
  assert.equal(result.layer.x, 20);
  assert.equal(result.layer.y, 15);
  assert.equal(result.guides.x, 20);
  const delta = snapResizeDelta(layer, 'front', design, 'se', 1, 1);
  assert.equal(delta.dx, 1);
  assert.equal(delta.dy, 1);
});

test('palette swaps preserve color specifications and leave locked layers unchanged', () => {
  const design = initialDesign();
  design.layers.front[0].locked = true;
  design.layers.front[1].colorSpec = { mode: 'PANTONE_SOLID_COATED', code: '186 C' };
  const [first, second] = design.layers.front;
  const result = swapPalette(design, first.color, second.color);
  assert.deepEqual(result.layers.front[0], first);
  assert.equal(result.layers.front[1].color, first.color);
  assert.equal(result.layers.front[1].colorSpec, undefined);
  assert.equal(design.layers.front[1].color, second.color);
});
