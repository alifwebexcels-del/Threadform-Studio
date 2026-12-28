export type ArtworkFormat = 'PNG' | 'SVG' | 'EPS' | 'AI' | 'CDR';

export interface ArtworkMetadata {
  format: ArtworkFormat;
  dpi?: number;
  isVector?: boolean;
}

export interface PrintWarning {
  code: 'LOW_DPI' | 'NON_VECTOR' | 'DPI_UNKNOWN';
  message: string;
  details?: { dpi: number; recommendedDpi: number };
}

/** Advisory only. The caller supplies artwork metadata extracted elsewhere. */
export function getPrintWarnings(artwork: ArtworkMetadata): PrintWarning[] {
  const warnings: PrintWarning[] = [];
  if (artwork.format === 'PNG') {
    if (artwork.dpi === undefined || !Number.isFinite(artwork.dpi) || artwork.dpi <= 0) {
      warnings.push({ code: 'DPI_UNKNOWN', message: 'PNG print resolution is unknown. Confirm its size at print placement.' });
    } else if (artwork.dpi < 300) {
      warnings.push({
        code: 'LOW_DPI',
        message: 'PNG resolution is below the recommended 300 DPI.',
        details: { dpi: artwork.dpi, recommendedDpi: 300 },
      });
    }
  }
  if (artwork.format === 'PNG' || artwork.isVector === false) {
    warnings.push({ code: 'NON_VECTOR', message: 'Raster artwork may lose sharpness when resized for print.' });
  }
  return warnings;
}

/** Metadata for the storage integration to apply; this does not configure storage. */
export function getRetentionMetadata(createdAt: Date) {
  if (!Number.isFinite(createdAt.getTime())) throw new Error('Invalid creation date');
  const retainUntil = new Date(createdAt);
  const month = retainUntil.getUTCMonth();
  retainUntil.setUTCFullYear(retainUntil.getUTCFullYear() + 5);
  if (retainUntil.getUTCMonth() !== month) retainUntil.setUTCDate(0);
  return { retentionYears: '5', retainUntil: retainUntil.toISOString() };
}
