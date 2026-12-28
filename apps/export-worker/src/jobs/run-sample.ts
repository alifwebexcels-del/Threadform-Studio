import { resolve } from 'node:path';
import { exportSample } from './export-sample';

exportSample(resolve(process.env.EXPORT_OUTPUT_DIR ?? 'exports/sample'))
  .then((report) => console.log(JSON.stringify(report, null, 2)))
  .catch((error: unknown) => { console.error(error); process.exitCode = 1; });
