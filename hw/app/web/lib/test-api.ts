// Guard for /api/test/*: enabled only with ENABLE_TEST_API=1 and a matching X-Test-Key header (else 403).
import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';

export function testApiDenied(req: Request): NextResponse | null {
  if (process.env.ENABLE_TEST_API !== '1') return NextResponse.json({ error: 'test API disabled' }, { status: 403 });
  const want = Buffer.from(process.env.TEST_KEY || 'hw-test-key');
  const got = Buffer.from(req.headers.get('x-test-key') ?? '');
  if (got.length !== want.length || !timingSafeEqual(got, want)) {
    return NextResponse.json({ error: 'invalid X-Test-Key' }, { status: 403 });
  }
  return null;
}
