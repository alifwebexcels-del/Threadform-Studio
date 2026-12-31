import { existsSync } from 'node:fs';

export function loadEnvFiles(files: readonly URL[]) {
  for (const file of files) {
    if (existsSync(file)) process.loadEnvFile(file);
  }
}

export function loadProjectEnv() {
  // Existing process variables take precedence, followed by API and root files.
  loadEnvFiles([
    new URL('../../.env', import.meta.url),
    new URL('../../../../.env', import.meta.url),
  ]);
}

export function validateDatabaseUrl(value: string | undefined) {
  if (!value?.trim()) {
    throw new Error('DATABASE_URL is missing. Set it in the project .env or the API process environment.');
  }
  try {
    const url = new URL(value);
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname ||
      url.pathname.length < 2 || url.hash) throw new Error();
  } catch {
    throw new Error('DATABASE_URL is not a valid PostgreSQL URL. Check .env formatting and URL-encode special characters in connection details.');
  }
}
