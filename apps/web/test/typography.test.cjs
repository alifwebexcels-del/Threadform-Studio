const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { buildTextOutline, buildTextShape, textStyle } = require('../src/features/studio/typography.ts');

test('font outlines support spacing, curves and both bundled fonts', async () => {
  const originalFetch = global.fetch;
  global.fetch = async url => {
    const bytes = await fs.readFile(path.join(__dirname, '../public', url));
    return { ok: true, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) };
  };
  try {
    const straight = await buildTextOutline({ text: 'Threadform' });
    const curved = await buildTextOutline({ text: 'Threadform', textStyle: { font: 'manrope', tracking: .1, curve: 60 } });
    assert.ok(straight.length > 0 && straight.every(value => value.includes('M')));
    assert.ok(curved.length > 0);
    assert.notDeepEqual(straight, curved);
    assert.equal(textStyle({}).weight, 700);
    assert.deepEqual(await buildTextOutline({ text: '   ' }), []);
    const short = await buildTextShape({ text: 'HH' });
    const long = await buildTextShape({ text: 'HHHH' });
    const larger = await buildTextShape({ text: 'HH', textStyle: { fontSize: 36 } });
    assert.ok(long.width > short.width * 1.9);
    assert.equal(long.height, short.height);
    assert.equal(larger.width, short.width * 2);
  } finally {
    global.fetch = originalFetch;
  }
});
