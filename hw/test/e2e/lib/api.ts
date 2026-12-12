import type { APIRequestContext } from '@playwright/test';

const TEST_KEY = 'hw-test-key';
const endpoint = (baseURL: string | undefined, path: string) => new URL(path, baseURL || 'http://localhost:3430').toString();

export async function reset(request: APIRequestContext, baseURL?: string): Promise<void> {
  const response = await request.post(endpoint(baseURL, '/api/test/reset'), {
    headers: { 'X-Test-Key': TEST_KEY },
  });
  if (!response.ok()) throw new Error(`reset failed: HTTP ${response.status()} ${await response.text()}`);
}

export async function dispatcher(
  request: APIRequestContext,
  paused: boolean,
  baseURL?: string,
): Promise<void> {
  const response = await request.post(endpoint(baseURL, '/api/test/dispatcher'), {
    headers: { 'X-Test-Key': TEST_KEY },
    data: { paused },
  });
  if (!response.ok()) throw new Error(`dispatcher failed: HTTP ${response.status()} ${await response.text()}`);
}

export interface UploadFile {
  name: string;
  buffer: Buffer;
  mimeType?: string;
}

export async function sendBatchViaApi(
  request: APIRequestContext,
  files: UploadFile[],
  urgent = false,
  baseURL?: string,
) {
  const boundary = `----roadcount-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const chunks: Buffer[] = [];
  const field = (name: string, value: string) => chunks.push(Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`,
  ));
  field('urgent', String(urgent));
  for (const file of files) {
    const safeName = file.name.replaceAll('"', '_').replace(/[\r\n]/g, '_');
    chunks.push(Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="files"; filename="${safeName}"\r\nContent-Type: ${file.mimeType || 'image/jpeg'}\r\n\r\n`,
    ));
    chunks.push(file.buffer, Buffer.from('\r\n'));
  }
  chunks.push(Buffer.from(`--${boundary}--\r\n`));
  const response = await request.post(endpoint(baseURL, '/api/submit'), {
    data: Buffer.concat(chunks),
    headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}` },
  });
  return { response, body: await response.text() };
}
