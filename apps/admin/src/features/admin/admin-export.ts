import { type AdminOrder } from './admin-data';

function csvCell(value: unknown) {
  return '"' + String(value ?? '').replace(/"/g, '""') + '"';
}
function downloadCsv(filename: string, rows: unknown[][]) {
  const blob = new Blob(
    ['\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n'],
    { type: 'text/csv;charset=utf-8' },
  );
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
export function exportOrders(orders: AdminOrder[]) {
  downloadCsv('preview-orders.csv', [
    ['Order ID', 'Customer', 'Garment', 'Quantity', 'Status', 'Total USD', 'Paid USD', 'Date'],
    ...orders.map((o) => [
      o.id,
      o.customer,
      o.garment,
      o.quantity,
      o.status,
      o.total,
      o.paid,
      o.date,
    ]),
  ]);
}
