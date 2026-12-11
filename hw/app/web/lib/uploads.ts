// Upload storage (/data/uploads by default). Files are named <item id>.<jpg|png>; items.storage_path holds the full path.
import { mkdir, readdir, rm } from 'node:fs/promises';
import path from 'node:path';

export const UPLOAD_DIR = process.env.UPLOAD_DIR || '/data/uploads';

export async function ensureUploadDir(): Promise<void> {
  await mkdir(UPLOAD_DIR, { recursive: true });
}

/** Removes every uploaded file but keeps the directory (used by /api/test/reset). */
export async function clearUploads(): Promise<void> {
  const names = await readdir(UPLOAD_DIR).catch(() => [] as string[]);
  await Promise.all(names.map((n) => rm(path.join(UPLOAD_DIR, n), { recursive: true, force: true })));
}
