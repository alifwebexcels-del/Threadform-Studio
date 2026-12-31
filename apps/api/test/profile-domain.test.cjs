const test = require('node:test');
const assert = require('node:assert/strict');
const { parseProfile, parseKit, parseArtwork, ProfileError } = require('../src/modules/profiles/profile-domain.ts');

test('validates profile contact details and preferred currency', () => {
  assert.equal(parseProfile({ displayName: 'Studio', contactEmail: 'hello@example.test', phone: '',
    company: 'Studio', currency: 'GBP' }).currency, 'GBP');
  assert.throws(() => parseProfile({ displayName: 'Studio', contactEmail: 'invalid', currency: 'USD' }), ProfileError);
  assert.throws(() => parseProfile({ displayName: 'Studio', currency: 'XXX' }), ProfileError);
});
test('normalizes Pantone swatches and rejects invalid colors', () => {
  const kit = { name: 'Studio', isDefault: true, swatches: [{ name: 'Forest', pantone: '343 C', hex: '#006341' }] };
  assert.equal(parseKit(kit).swatches[0].hex, '#006341');
  assert.throws(() => parseKit({ ...kit, swatches: [{ ...kit.swatches[0], hex: '#xyz' }] }), ProfileError);
});
test('accepts SVG artwork and rejects mismatched formats', () => {
  const data = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>').toString('base64');
  assert.equal(parseArtwork({ filename: 'logo.svg', mime: 'image/svg+xml', data }).mime, 'image/svg+xml');
  assert.throws(() => parseArtwork({ filename: 'logo.png', mime: 'image/png', data }), ProfileError);
});
