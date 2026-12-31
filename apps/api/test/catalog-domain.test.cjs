const test = require('node:test');
const assert = require('node:assert/strict');
const { parseTemplate, CatalogError } = require('../src/modules/catalog/catalog-domain.ts');

const template = () => ({
  sku: 'tee-001', name: 'Classic tee', silhouette: 'T_SHIRT', gsm: 180, moq: 10, price: 5,
  sizes: [{ code: 's', chestWidth: 460, length: 660, price: 5 }, { code: 'M', chestWidth: 510, length: 710, price: 5.25 }],
  addons: [{ code: 'print', name: 'Print', price: 1.25, active: true }],
});
test('normalizes codes while retaining size and add-on prices', () => {
  const result = parseTemplate(template());
  assert.equal(result.sku, 'TEE-001');
  assert.equal(result.sizes[0].code, 'S');
  assert.equal(result.sizes[1].price, 5.25);
  assert.equal(result.addons[0].code, 'PRINT');
});
test('rejects duplicate codes, missing size charts and invalid quantities', () => {
  const duplicate = template();
  duplicate.sizes[1].code = 'S';
  assert.throws(() => parseTemplate(duplicate), CatalogError);
  assert.throws(() => parseTemplate({ ...template(), sizes: [] }), CatalogError);
  assert.throws(() => parseTemplate({ ...template(), moq: 1.5 }), CatalogError);
  assert.throws(() => parseTemplate({ ...template(), price: -1 }), CatalogError);
  assert.throws(() => parseTemplate({ ...template(), addons: [{ code: 'A', name: 'A', price: NaN, active: true }] }), CatalogError);
});
