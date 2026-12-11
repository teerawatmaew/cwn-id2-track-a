// Password hashing for users.password_hash. Format: scrypt$<salt hex>$<key hex> (64-byte key).
// Hashes starting with $2 (bcrypt, e.g. pgcrypto crypt(..., gen_salt('bf'))) are verified in SQL by session.ts.
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const KEYLEN = 64;

export function hashPassword(plain: string): string {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('hex')}$${scryptSync(plain, salt, KEYLEN).toString('hex')}`;
}

export function verifyScrypt(plain: string, stored: string): boolean {
  const [scheme, saltHex, keyHex] = stored.split('$');
  if (scheme !== 'scrypt' || !saltHex || !keyHex) return false;
  const want = Buffer.from(keyHex, 'hex');
  const got = scryptSync(plain, Buffer.from(saltHex, 'hex'), want.length);
  return want.length > 0 && timingSafeEqual(want, got);
}
