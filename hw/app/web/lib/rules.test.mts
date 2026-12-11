// Unit tests for web/lib/rules.ts · boundary values from docs/TEST-DATA.md sections 2–3.
// Run: node --experimental-strip-types --test web/lib/rules.test.mts
// (.mts keeps this file out of the Next.js type-check, which only includes **/*.ts)
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as R from './rules.ts';

type Mode = '0' | '1';
const MODES: Mode[] = ['0', '1'];

function withBugMode(mode: Mode, fn: () => void) {
  describe(`BUG_MODE=${mode}`, () => {
    let saved: string | undefined;
    before(() => {
      saved = process.env.BUG_MODE;
      process.env.BUG_MODE = mode;
    });
    after(() => {
      if (saved === undefined) delete process.env.BUG_MODE;
      else process.env.BUG_MODE = saved;
    });
    fn();
  });
}

// ---- image fixtures built from header bytes ----
function jpg(width: number, height: number, opts: { exif?: boolean; padTo?: number } = {}): Uint8Array {
  const parts: number[] = [0xff, 0xd8];
  parts.push(0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00);
  if (opts.exif) {
    const body = new Array(300).fill(0x41);
    const len = body.length + 2;
    parts.push(0xff, 0xe1, len >> 8, len & 0xff, ...body);
  }
  parts.push(0xff, 0xdb, 0x00, 0x04, 0x00, 0x00); // tiny DQT stub
  parts.push(0xff, 0xc0, 0x00, 0x11, 0x08, height >> 8, height & 0xff, width >> 8, width & 0xff, 0x03,
    0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01);
  parts.push(0xff, 0xda, 0x00, 0x02, 0x00, 0xff, 0xd9);
  const out = new Uint8Array(Math.max(parts.length, opts.padTo ?? 0));
  out.set(parts);
  return out;
}

function png(width: number, height: number): Uint8Array {
  const b = new Uint8Array(33);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  new DataView(b.buffer).setUint32(16, width);
  new DataView(b.buffer).setUint32(20, height);
  b.set([8, 2, 0, 0, 0], 24);
  return b;
}

const GIF = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 1, 0, 1, 0, 0, 0, 0]);
const TEXT = new TextEncoder().encode('not an image');

// Real encoder output (Pillow · progressive grayscale JPEG 640×319 · optimized PNG 319×640).
const REAL_JPG_640x319 = Buffer.from([
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19i',
  'Z2hnPk1xeXBkeFxlZ2P/wgALCAE/AoABAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQAAAAEAAAAAAAAAAAAAAAAAAAAA',
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  'AAAAAAAAAAAA/8QAFBABAAAAAAAAAAAAAAAAAAAAsP/aAAgBAQABBQJID//EABQQAQAAAAAAAAAAAAAAAAAAALD/2gAIAQEABj8C',
  'SA//xAAUEAEAAAAAAAAAAAAAAAAAAACw/9oACAEBAAE/IUgP/9oACAEBAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/xAAU',
  'EAEAAAAAAAAAAAAAAAAAAACw/9oACAEBAAE/EEgP/9k=',
].join(''), 'base64');
const REAL_PNG_319x640 = Buffer.from([
  'iVBORw0KGgoAAAANSUhEUgAAAT8AAAKACAAAAADPuSBKAAADFUlEQVR42u3QMQEAAAgDIDX5ohvCxwMi0CkORoE/f/784c+fP3/4',
  '8+fPH/78+fOHP3/+/OHPnz9/+PPnz58//Pnz5w9//vz5w58/f/7w58+fP/z58+cPf/78+fOHP3/+/OHPnz9/+PPnzx/+/Pnzhz9/',
  '/vzhz58/f/7w58+fP/z58+cPf/78+cOfP3/+8OfPnz/8+fPnzx/+/Pnzhz9//vzhz58/f/jz588f/vz584c/f/78+VPgz58/f/jz',
  '588f/vz584c/f/784c+fP3/48+fPH/78+fPnD3/+/PnDnz9//vDnz58//Pnz5w9//vz5w58/f/784c+fP3/48+fPH/78+fOHP3/+',
  '/OHPnz9/+PPnz58//Pnz5w9//vz5w58/f/7w58+fP/z58+cPf/78+fOHP3/+/OHPnz9/+PPnzx/+/Pnzhz9//vzhz58/f/4U+PPn',
  'zx/+/Pnzhz9//vzhz58/f/jz588f/vz584c/f/78+cOfP3/+8OfPnz/8+fPnD3/+/PnDnz9//vDnz58/f/jz588f/vz584c/f/78',
  '4c+fP3/48+fPH/78+fPnD3/+/PnDnz9//vDnz58//Pnz5w9//vz5w58/f/784c+fP3/48+fPH/78+fOHP3/+/OHPnz9/+PPnz58/',
  'Bf78+fOHP3/+/OHPnz9/+PPnzx/+/Pnzhz9//vzhz58/f/7w58+fP/z58+cPf/78+cOfP3/+8OfPnz/8+fPnzx/+/Pnzhz9//vzh',
  'z58/f/jz588f/vz584c/f/78+cOfP3/+8OfPnz/8+fPnD3/+/PnDnz9//vDnz58/f/jz588f/vz584c/f/784c+fP3/48+fPH/78',
  '+fPnT4E/f/784c+fP3/48+fPH/78+fOHP3/+/OHPnz9/+PPnz58//Pnz5w9//vz5w58/f/7w58+fP/z58+cPf/78+fOHP3/+/OHP',
  'nz9/+PPnzx/+/Pnzhz9//vzhz58/f/7w58+fP/z58+cPf/78+cOfP3/+8OfPnz/8+fPnzx/+/Pnzhz9//vzhz58/f/jz588f/vw9',
  's6xNBYDNo6cNAAAAAElFTkSuQmCC',
].join(''), 'base64');

// ---- TEST-DATA section 2: [id, filename, width, height, expected BUG_MODE=0, expected BUG_MODE=1] ----
const SECTION2: [string, string, number, number, R.Status, R.Status][] = [
  ['TC-R1-1', 'c15_b0_t0.jpg', 640, 640, 'OK', 'OK'],
  ['TC-R1-2', 'c16_b0_t0.jpg', 640, 640, 'WARN', 'WARN'],
  ['TC-R1-3', 'c17_b0_t0.jpg', 640, 640, 'WARN', 'WARN'],
  ['TC-R1-4', 'c30_b0_t0.jpg', 640, 640, 'WARN', 'WARN'],
  ['TC-R1-5', 'c31_b0_t0.jpg', 640, 640, 'ALERT', 'ALERT'],
  ['TC-R1-6', 'c32_b0_t0.jpg', 640, 640, 'ALERT', 'ALERT'],
  ['TC-R2-1', 'c7_b3_t0.jpg', 640, 640, 'OK', 'OK'],
  ['TC-R2-2', 'c6_b4_t0.jpg', 640, 640, 'OK', 'WARN'],
  ['TC-R2-3', 'c5_b5_t0.jpg', 640, 640, 'WARN', 'WARN'],
  ['TC-R3-1', 'c9_b0_t7.jpg', 640, 640, 'WARN', 'WARN'],
  ['TC-R3-2', 'c8_b0_t8.jpg', 640, 640, 'ALERT', 'WARN'],
  ['TC-R3-3', 'c7_b0_t9.jpg', 640, 640, 'ALERT', 'ALERT'],
  ['TC-R4-1', 'c5_b0_t0_s319.jpg', 640, 319, 'INVALID', 'INVALID'],
  ['TC-R4-2', 'c5_b0_t0_s320.jpg', 640, 320, 'OK', 'OK'],
  ['TC-R4-3', 'c5_b0_t0_s321.jpg', 640, 321, 'OK', 'OK'],
  ['TC-PRI-1', 'c2_b0_t8_s319.jpg', 640, 319, 'INVALID', 'INVALID'],
  ['TC-MOCK-1', 'photo.jpg', 640, 640, 'OK', 'OK'],
  ['TC-R2-4', 'c0_b0_t0.jpg', 640, 640, 'OK', 'OK'],
  ['TC-R2-5', 'c0_b1_t0.jpg', 640, 640, 'WARN', 'WARN'],
  ['TC-R4-4', 'c5_b0_t0_p319.jpg', 319, 640, 'INVALID', 'INVALID'],
  ['TC-R4-5', 'c5_b0_t0_p320.jpg', 320, 640, 'OK', 'OK'],
  ['TC-R4-6', 'c5_b0_t0_s319.png', 640, 319, 'INVALID', 'INVALID'],
  ['TC-PRI-2', 'c2_b0_t8.jpg', 640, 640, 'ALERT', 'WARN'],
  ['TC-PRI-3', 'c9_b0_t7.jpg', 640, 640, 'WARN', 'WARN'],
  ['TC-PRI-4', 'c11_b10_t10.jpg', 640, 640, 'ALERT', 'ALERT'],
  ['TC-MOCK-2', 'c16_b0_t0_a.jpg', 640, 640, 'WARN', 'WARN'],
  ['TC-MOCK-3', 'c1000_b0_t0.jpg', 640, 640, 'OK', 'OK'],
];

function statusFromFile(name: string, w: number, h: number): R.Status {
  const bytes = name.endsWith('.png') ? png(w, h) : jpg(w, h);
  const info = R.readImageSize(bytes);
  assert.ok(info, `header of ${name} must be readable`);
  return R.evaluateStatus({ ...R.parseMockFilename(name), width: info.width, height: info.height });
}

for (const mode of MODES) {
  withBugMode(mode, () => {
    describe('section 2 · R1–R4 · G7 · mock', () => {
      for (const [id, file, w, h, exp0, exp1] of SECTION2) {
        const want = mode === '1' ? exp1 : exp0;
        it(`${id} ${file} ${w}×${h} → ${want}`, () => assert.equal(statusFromFile(file, w, h), want));
      }
    });

    describe('G1 · G3 batch size', () => {
      const cases: [number, boolean, boolean][] = [
        [0, false, false], [1, false, true], [2, false, true], [29, false, true], [30, false, true], [31, false, false],
        [4, true, true], [5, true, true], [6, true, false], [0, true, false],
      ];
      for (const [n, urgent, ok] of cases) {
        it(`${urgent ? 'urgent' : 'normal'} ${n} → ${ok ? 'accept' : 'reject'}`, () =>
          assert.equal(R.validateBatchSize(n, urgent).ok, ok));
      }
      it('MAX_URGENT = 5', () => assert.equal(R.MAX_URGENT, 5));
    });

    describe('G2 file type and size', () => {
      for (const [size, ok] of [[5_242_879, true], [5_242_880, true], [5_242_881, false]] as const) {
        it(`JPEG ${size} bytes → ${ok ? 'accept' : 'reject'}`, () => {
          const bytes = jpg(640, 640, { padTo: size });
          assert.equal(bytes.length, size);
          assert.equal(R.validateImageFile(bytes.length, bytes).ok, ok);
        });
      }
      it('real PNG 640×640 → accept', () => {
        const r = R.validateImageFile(33, png(640, 640));
        assert.equal(r.ok, true);
        assert.deepEqual(r.image, { type: 'png', width: 640, height: 640 });
      });
      it('text file named .jpg → reject', () => assert.equal(R.validateImageFile(TEXT.length, TEXT).ok, false));
      it('GIF → reject', () => assert.equal(R.validateImageFile(GIF.length, GIF).ok, false));
      it('empty file → reject', () => assert.equal(R.validateImageFile(0, new Uint8Array()).ok, false));
      it('JPEG magic with truncated header → reject', () =>
        assert.equal(R.validateImageFile(4, new Uint8Array([0xff, 0xd8, 0xff, 0xe0])).ok, false));
      it('real progressive JPEG 640×319 → R4 INVALID', () => {
        const r = R.validateImageFile(REAL_JPG_640x319.length, REAL_JPG_640x319);
        assert.deepEqual(r.ok && r.image, { type: 'jpg', width: 640, height: 319 });
        assert.equal(R.evaluateStatus({ car: 5, bus: 0, truck: 0, width: 640, height: 319 }), 'INVALID');
      });
      it('real PNG 319×640', () =>
        assert.deepEqual(R.readImageSize(REAL_PNG_319x640), { type: 'png', width: 319, height: 640 }));
      it('JPEG with large EXIF segment before SOF', () =>
        assert.deepEqual(R.readImageSize(jpg(1920, 1080, { exif: true })), { type: 'jpg', width: 1920, height: 1080 }));
    });

    describe('G4 4:1 order', () => {
      function simulate(normal: string[], urgent: string[]): string[] {
        const n = [...normal], u = [...urgent], out: string[] = [];
        let cu = 0;
        for (;;) {
          const d = R.pickNext({ urgentWaiting: u.length > 0, normalWaiting: n.length > 0, consecutiveUrgent: cu });
          if (!d.pick) return out;
          cu = d.consecutiveUrgent;
          out.push((d.pick === 'urgent' ? u : n).shift()!);
        }
      }
      const pad = (p: string, k: number) => `${p}${String(k).padStart(2, '0')}`;
      it('normal 10 + urgent 5 + urgent 5', () => {
        const normal = Array.from({ length: 10 }, (_, i) => pad('n', i + 1));
        const urgent = Array.from({ length: 10 }, (_, i) => pad('u', i + 1));
        assert.deepEqual(simulate(normal, urgent), [
          'u01', 'u02', 'u03', 'u04', 'n01', 'u05', 'u06', 'u07', 'u08', 'n02', 'u09', 'u10',
          'n03', 'n04', 'n05', 'n06', 'n07', 'n08', 'n09', 'n10',
        ]);
      });
      it('urgent only → all urgent in order', () => {
        const urgent = Array.from({ length: 10 }, (_, i) => pad('u', i + 1));
        assert.deepEqual(simulate([], urgent), urgent);
      });
    });

    describe('G5 retry and timeout', () => {
      it('59 s and 60 s succeed, 61 s fails', () => {
        assert.equal(R.withinTimeout(59_000), true);
        assert.equal(R.withinTimeout(60_000), true);
        assert.equal(R.withinTimeout(61_000), false);
      });
      it('retry after send 1 and 2, stop after send 3', () => {
        assert.equal(R.shouldRetry(1), true);
        assert.equal(R.shouldRetry(2), true);
        assert.equal(R.shouldRetry(3), false);
      });
    });

    describe('G6 queue cap and Retry-After', () => {
      it('P+n = 199 → accept', () => assert.deepEqual(R.checkQueueCap(false, 198, 1), { accept: true }));
      it(`P+n = 200 → ${mode === '1' ? 'reject 60' : 'accept'}`, () => {
        const d = R.checkQueueCap(false, 199, 1);
        if (mode === '1') assert.equal(d.accept === false && d.retryAfter, 60);
        else assert.deepEqual(d, { accept: true });
      });
      it('P+n = 201 → 429 Retry-After 60', () => {
        const d = R.checkQueueCap(false, 200, 1);
        assert.equal(d.accept, false);
        assert.equal(!d.accept && d.retryAfter, 60);
      });
      it('urgent batch skips the cap', () => assert.deepEqual(R.checkQueueCap(true, 200, 5), { accept: true }));
      for (const [n, ra] of [[8, 60], [9, 120], [16, 120], [17, 180]] as const) {
        it(`P = 200, n = ${n} → Retry-After ${ra}`, () => {
          const d = R.checkQueueCap(false, 200, n);
          assert.equal(!d.accept && d.retryAfter, ra);
        });
      }
    });

    describe('G8 override reason', () => {
      it('9 chars → reject', () => assert.equal(R.validateOverride('reviewer', 'WARN', 'OK', '123456789').ok, false));
      it('10 chars after trim → accept', () =>
        assert.equal(R.validateOverride('reviewer', 'WARN', 'OK', '  1234567890  ').ok, true));
      it('Thai text counted by code point → accept', () => {
        assert.ok(R.textLength('นับรถบัสเกิน') >= 10);
        assert.equal(R.validateOverride('reviewer', 'WARN', 'OK', 'นับรถบัสเกิน').ok, true);
      });
      it('whitespace-only padding does not count', () => assert.equal(R.textLength('   abc   '), 3));
      it('staff/admin → reject', () => {
        assert.equal(R.validateOverride('staff', 'WARN', 'OK', '1234567890').ok, false);
        assert.equal(R.validateOverride('admin', 'WARN', 'OK', '1234567890').ok, false);
      });
      it('ERROR is final, same status rejected', () => {
        assert.equal(R.validateOverride('reviewer', 'ERROR', 'OK', '1234567890').ok, false);
        assert.equal(R.validateOverride('reviewer', 'OK', 'ERROR', '1234567890').ok, false);
        assert.equal(R.validateOverride('reviewer', 'OK', 'OK', '1234567890').ok, false);
      });
    });

    describe('G9 · G10 · G11 report', () => {
      const rep = (o: number, w: number, a: number, i = 0, e = 0) =>
        R.summarizeUnit('U1', [
          ...Array(o).fill('OK'), ...Array(w).fill('WARN'), ...Array(a).fill('ALERT'),
          ...Array(i).fill('INVALID'), ...Array(e).fill('ERROR'),
        ]);
      it('U1 OK7 WARN2 ALERT1 INVALID3 ERROR1 → 70.0 total 14', () => {
        const r = rep(7, 2, 1, 3, 1);
        assert.equal(r.okRate, '70.0');
        assert.equal(r.alertColor, 'none');
        assert.deepEqual([r.total, r.ok, r.warn, r.alert, r.invalid, r.error], [14, 7, 2, 1, 3, 1]);
      });
      it('after override WARN→OK → 80.0', () => assert.equal(rep(8, 1, 1, 3, 1).okRate, '80.0'));
      it('only INVALID + ERROR → NA, none', () => {
        const r = rep(0, 0, 0, 1, 1);
        assert.equal(r.okRate, 'NA');
        assert.equal(r.alertColor, 'none');
        assert.equal(r.total, 2);
      });
      it('QUEUED / PROCESSING not counted', () =>
        assert.equal(R.summarizeUnit('U1', ['OK', 'QUEUED', 'PROCESSING']).total, 1));
      for (const [o, w, want] of [[1, 15, '6.3'], [2, 1, '66.7'], [1, 7, '12.5']] as const) {
        it(`half-up ${o}/${o + w} → ${want}`, () => assert.equal(rep(o, w, 0).okRate, want));
      }
      for (const [o, w, want, color] of [[51, 22, '69.9', 'red'], [7, 3, '70.0', 'none'], [47, 20, '70.1', 'none']] as const) {
        it(`G10 OK ${o} WARN ${w} → ${want} ${color}`, () => {
          const r = rep(o, w, 0);
          assert.equal(r.okRate, want);
          assert.equal(r.alertColor, color);
        });
      }
      it('report day uses Asia/Bangkok', () => {
        assert.equal(R.bangkokDate('2026-12-20T23:59:59+07:00'), '2026-12-20');
        assert.equal(R.bangkokDate('2026-12-21T00:00:00+07:00'), '2026-12-21');
      });
      it('CSV header and U1 row match report-row', () => {
        const csv = R.reportCsv('2026-12-20', [rep(7, 2, 1, 3, 1)]).trimEnd().split('\n');
        assert.equal(csv[0], 'date,unit,total,ok,warn,alert,invalid,error,ok_rate');
        assert.equal(csv[1], '2026-12-20,U1,14,7,2,1,3,1,70.0');
      });
    });

    describe('G12 access', () => {
      const pages = ['/submit', '/results', '/report', '/telemetry'];
      const matrix: Record<R.Role, string[]> = {
        staff: ['/submit', '/results'],
        reviewer: ['/results', '/report'],
        admin: ['/telemetry'],
      };
      for (const role of Object.keys(matrix) as R.Role[]) {
        for (const p of pages) {
          const want = matrix[role].includes(p) ? 'allow' : 'forbidden';
          it(`${role} ${p} → ${want}`, () => assert.equal(R.pageAccess(role, p), want));
        }
      }
      it('anonymous → login', () => assert.equal(R.pageAccess(null, '/results'), 'login'));
      it('/login is public', () => assert.equal(R.pageAccess(null, '/login'), 'allow'));
      it('admin submit/override → 403', () => {
        assert.equal(R.apiAccess('admin', 'submit'), 403);
        assert.equal(R.apiAccess('admin', 'override'), 403);
      });
      it('staff override → 403 · anonymous → 401', () => {
        assert.equal(R.apiAccess('staff', 'override'), 403);
        assert.equal(R.apiAccess(null, 'submit'), 401);
      });
      it('staff2 cannot see U1 · reviewer sees both', () => {
        assert.equal(R.canSeeUnit({ role: 'staff', unitCode: 'U2' }, 'U1'), false);
        assert.equal(R.canSeeUnit({ role: 'staff', unitCode: 'U2' }, 'U2'), true);
        assert.equal(R.canSeeUnit({ role: 'reviewer', unitCode: null }, 'U1'), true);
        assert.equal(R.canSeeUnit({ role: 'admin', unitCode: null }, 'U1'), false);
      });
    });
  });
}

describe('BUG_MODE parsing', () => {
  it('unset / 0 / " 1 "', () => {
    assert.equal(R.isBugMode({}), false);
    assert.equal(R.isBugMode({ BUG_MODE: '0' }), false);
    assert.equal(R.isBugMode({ BUG_MODE: ' 1 ' }), true);
  });
});
