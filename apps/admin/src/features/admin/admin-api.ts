type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export async function adminRequest<T>(
  url: string,
  method: Method = 'GET',
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(url, {
    method,
    cache: 'no-store',
    signal,
    ...(body === undefined
      ? {}
      : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });

  if (!response.ok) {
    const result = (await response.json().catch(() => null)) as {
      message?: string | string[];
    } | null;
    const message = Array.isArray(result?.message) ? result.message.join(' ') : result?.message;
    throw new Error(message || `Request failed (${response.status}). Check the API connection.`);
  }

  return response.json() as Promise<T>;
}
