const test = require('node:test');
const assert = require('node:assert/strict');
const { encodeCatalogCsv, validateCatalogCsv } = require('../dist/modules/catalog/catalog-csv.js');

const item = {
  sku: 'TEE-1', name: 'T-shirt, "Classic"', silhouette: 'T_SHIRT', gsm: 180, moq: 10, price: 5,
  archived: false, sizes: [{ code: 'S', chestWidth: 460, length: 660, price: 5.25 }],
  addons: [{ code: 'PRINT', name: 'Screen print', price: 1.25, active: true }],
};
test('round trips UTF-8 CSV with quoted fields, sizes and add-ons', () => {
  const result = validateCatalogCsv(encodeCatalogCsv([item]));
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.templates, [item]);
});
test('round trips gallery metadata', () => {
  const extended = { ...item, fabric: 'Cotton jersey', leadTimeDays: 14 };
  const result = validateCatalogCsv(encodeCatalogCsv([extended]));
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.templates, [extended]);
});
test('reports row and column errors and rejects malformed CSV', () => {
  const csv = encodeCatalogCsv([item]).replace('"460"', '"-1"');
  const result = validateCatalogCsv(csv);
  assert.ok(result.errors.some(e => e.row === 3 && e.column === 'chest_width_mm'));
  assert.ok(validateCatalogCsv(csv + '"unfinished').errors.some(e => /Unclosed/.test(e.message)));
  assert.ok(validateCatalogCsv('wrong,header').errors.length);
});
test('rejects duplicate sizes and missing template rows', () => {
  const csv = encodeCatalogCsv([item]);
  const sizeRow = csv.split('\r\n')[2];
  assert.ok(validateCatalogCsv(csv + sizeRow + '\r\n').errors.some(e => e.column === 'code'));
  assert.ok(validateCatalogCsv(csv.replace('"TEMPLATE"', '"SIZE"')).errors.length);
});
