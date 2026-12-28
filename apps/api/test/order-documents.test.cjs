const test = require('node:test');
const assert = require('node:assert/strict');
const { PDFDocument } = require('pdf-lib');

const sample = {
  orderId: 'ORD-test', createdAt: '2026-12-28T10:00:00.000Z', expiresOn: '2027-01-11',
  snapshot: {
    submission: { userId: '1', designId: '2', currency: 'GBP', sizeQuantities: { S: 4, M: 6 }, addonCodes: [] },
    design: { name: 'Northline', vectorState: {
      garmentColor: '#426759',
      layers: { front: [{ kind: 'rect', x: 10, y: 15, width: 30, height: 20, color: '#164e63' }] },
      production: { colors: [{ hex: '#164e63', pantone: 'PANTONE 303 C', cmyk: [77, 20, 0, 61] }] },
    } },
    template: { name: 'T-shirt', sku: 'TEE', fabricGsm: 180 },
    zones: [{ code: 'FRONT_CHEST', name: 'Front Chest', max_width_mm: '140', max_height_mm: '110',
      geometry: { xMm: 190, yMm: 145 } }],
    quote: { currency: 'GBP', unitsPerUsd: '0.80000000', total: '45.50',
      sizes: [{ code: 'S', quantity: 4, priceUsd: '5.0000' }], addons: [] },
  },
};

test('generates readable customer and factory PDFs', async () => {
  const { renderCustomerDocument, renderTechPack } = await import('../dist/modules/orders/order-documents.js');
  for (const bytes of [await renderCustomerDocument(sample, 'quote'), await renderCustomerDocument(sample, 'invoice'),
    await renderTechPack(sample)]) {
    const pdf = await PDFDocument.load(bytes);
    assert.ok(pdf.getPageCount() >= 1);
  }
});
