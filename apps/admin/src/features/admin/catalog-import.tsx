'use client';

import { useEffect, useState } from 'react';
import { adminRequest } from './admin-api';
import { AdminIcon } from './admin-icons';

type Issue = { row: number; column: string; message: string };
type Report = {
  valid: boolean;
  templateCount: number;
  errors: Issue[];
  created?: number;
  updated?: number;
};
const base = '/api/catalog/templates';
function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}
export function downloadExample() {
  const rows = [
    [
      'record_type',
      'sku',
      'name',
      'silhouette',
      'gsm',
      'moq',
      'base_price_usd',
      'archived',
      'code',
      'chest_width_mm',
      'length_mm',
      'price_usd',
      'active',
    ],
    [
      'TEMPLATE',
      'EXAMPLE-TEE',
      'Example T-shirt',
      'T_SHIRT',
      180,
      10,
      5,
      false,
      '',
      '',
      '',
      '',
      '',
    ],
    ['SIZE', 'EXAMPLE-TEE', '', '', '', '', '', '', 'S', 460, 660, 5, ''],
    ['SIZE', 'EXAMPLE-TEE', '', '', '', '', '', '', 'M', 510, 710, 5.25, ''],
    ['ADDON', 'EXAMPLE-TEE', 'Screen print', '', '', '', '', '', 'PRINT', '', '', 1.25, true],
  ];
  download(
    'catalog-import-template.csv',
    '\uFEFF' + rows.map((r) => r.join(',')).join('\r\n') + '\r\n',
  );
}
function downloadErrors(errors: Issue[]) {
  const cell = (v: unknown) => '"' + String(v).replace(/"/g, '""') + '"';
  download(
    'catalog-validation-errors.csv',
    '\uFEFF' +
      [['row', 'column', 'message'], ...errors.map((e) => [e.row, e.column, e.message])]
        .map((r) => r.map(cell).join(','))
        .join('\r\n') +
      '\r\n',
  );
}
async function post(path: string, csv: string) {
  return adminRequest<Report>(base + path, 'POST', { csv });
}
export function CatalogImport({
  file,
  close,
  completed,
}: {
  file: File;
  close: () => void;
  completed: (message: string) => void;
}) {
  const [csv, setCsv] = useState('');
  const [report, setReport] = useState<Report | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    async function validate() {
      try {
        if (file.size > 1_000_000) throw new Error('CSV must be at most 1 MB.');
        const text = await file.text();
        const result = await post('/import/validate', text);
        if (active) {
          setCsv(text);
          setReport(result);
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : 'Unable to validate CSV.');
      } finally {
        if (active) setBusy(false);
      }
    }
    void validate();
    return () => {
      active = false;
    };
  }, [file]);
  async function commit() {
    if (!report?.valid) return;
    setBusy(true);
    setError('');
    try {
      const result = await post('/import', csv);
      if (!result.valid) {
        setReport(result);
        return;
      }
      completed(`Import complete. ${result.created ?? 0} created, ${result.updated ?? 0} updated.`);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Import failed. Refresh the catalog before retrying.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      className="admin-overlay centered"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) close();
      }}
    >
      <section
        className="catalog-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Validate catalog CSV"
      >
        <div className="drawer-header">
          <div>
            <div className="admin-kicker">Catalog import</div>
            <h2>Validate CSV</h2>
          </div>
          <button className="admin-icon-button" aria-label="Close" disabled={busy} onClick={close}>
            <AdminIcon name="close" />
          </button>
        </div>
        <p className="import-description">{file.name} · UTF-8 CSV · maximum 1 MB</p>
        {busy && !report && <p role="status">Validating file…</p>}
        {error && (
          <p className="admin-error" role="alert">
            {error}
          </p>
        )}
        {report &&
          (report.valid ? (
            <div className="catalog-feedback" role="status">
              Validation passed for {report.templateCount} templates. Matching SKUs will be updated.
            </div>
          ) : (
            <>
              <p className="admin-error" role="alert">
                {report.errors.length} validation errors. No changes were saved.
              </p>
              <div className="import-errors">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Row</th>
                      <th>Column</th>
                      <th>Issue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.errors.slice(0, 200).map((e, i) => (
                      <tr key={i}>
                        <td>{e.row}</td>
                        <td>{e.column || 'Row'}</td>
                        <td>{e.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {report.errors.length > 200 && <p>Showing the first 200 errors.</p>}
              <button className="admin-btn" onClick={() => downloadErrors(report.errors)}>
                Download error report
              </button>
            </>
          ))}
        <div className="catalog-footer">
          <button className="admin-btn" disabled={busy} onClick={close}>
            Cancel
          </button>
          <button
            className="admin-btn primary"
            disabled={busy || !report?.valid}
            onClick={() => void commit()}
          >
            {busy && report ? 'Importing…' : 'Confirm import'}
          </button>
        </div>
      </section>
    </div>
  );
}
