const test = require('node:test');
const assert = require('node:assert/strict');
const { emptyFilters, filterGallery, invalidGsmRange } = require('../src/features/gallery/gallery-domain.ts');

const items = [
  { id: '1', sku: 'TEE', name: 'Tee', silhouette: 'T_SHIRT', fabric: 'Cotton', gsm: 180, moq: 10,
    price: 5, leadTimeDays: 7, methods: [{ code: 'SCREEN_PRINT', name: 'Screen Print' }] },
  { id: '2', sku: 'HOOD', name: 'Hoodie', silhouette: 'HOODIE', fabric: 'Fleece', gsm: 320, moq: 200,
    price: 18, leadTimeDays: 21, methods: [{ code: 'EMBROIDERY', name: 'Embroidery' }] },
  { id: '3', sku: 'UNK', name: 'Unknown', silhouette: 'T_SHIRT', fabric: null, gsm: 150, moq: 50,
    price: 4, leadTimeDays: null, methods: [] },
];
test('combines all gallery facets', () => {
  const result = filterGallery(items, { ...emptyFilters, silhouette: 'HOODIE', fabric: 'Fleece',
    minGsm: '300', maxGsm: '350', method: 'EMBROIDERY', moq: 'large', lead: '30', search: 'hood' }, 'name');
  assert.deepEqual(result.map(t => t.id), ['2']);
});
test('handles missing metadata, ranges and sorting', () => {
  assert.deepEqual(filterGallery(items, { ...emptyFilters, fabric: '__unknown', lead: 'unknown' }, 'name').map(t => t.id), ['3']);
  const range = { ...emptyFilters, minGsm: '300', maxGsm: '100' };
  assert.equal(invalidGsmRange(range), true);
  assert.deepEqual(filterGallery(items, range, 'name'), []);
  assert.deepEqual(filterGallery(items, emptyFilters, 'price').map(t => t.id), ['3', '1', '2']);
});
