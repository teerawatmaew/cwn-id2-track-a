// Real image width × height from JPG/PNG headers (R4 · G2). Parsing lives in rules.ts.
import { readFile } from 'node:fs/promises';
import { readImageSize, validateImageFile, detectImageType, type ImageInfo } from './rules';

export { readImageSize, validateImageFile, detectImageType };
export type { ImageInfo };

export async function readImageFileSize(path: string): Promise<ImageInfo | null> {
  return readImageSize(await readFile(path));
}
