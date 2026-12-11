// RoadCount rule module: R1–R4 · G1–G12 constants and pure decision logic.
// Every threshold lives in this file only. Other modules (dispatcher, API routes,
// report.ts, access.ts, image.ts) must call these functions instead of re-implementing rules.
// No imports on purpose: this file runs both inside Next.js and under `node --experimental-strip-types`.

export type Status = 'OK' | 'WARN' | 'ALERT' | 'INVALID' | 'ERROR';
export type ProcessStatus = 'QUEUED' | 'PROCESSING';
export type Role = 'staff' | 'reviewer' | 'admin';

export const FINAL_STATUSES: readonly Status[] = ['OK', 'WARN', 'ALERT', 'INVALID', 'ERROR'];
export const OVERRIDE_STATUSES: readonly Status[] = ['OK', 'WARN', 'ALERT', 'INVALID'];

// ---- R1–R4 ----
export const R1_WARN_MIN = 16;
export const R1_ALERT_MIN = 31;
export const R2_HEAVY_PCT = 40;
export const R3_TRUCK_ALERT = 8;
export const R4_MIN_SIDE = 320;

// ---- G1–G12 ----
export const G1_MIN_FILES = 1;
export const G1_MAX_FILES = 30;
export const G2_MAX_BYTES = 5_242_880;
export const MAX_URGENT = 5;
export const G4_URGENT_STREAK = 4;
export const G5_MAX_ATTEMPTS = 3;
export const G5_TIMEOUT_MS = 60_000;
export const G6_QUEUE_CAP = 200;
export const G6_DRAIN_PER_MINUTE = 8;
export const G6_MIN_RETRY_AFTER_S = 60;
export const G8_MIN_REASON_CHARS = 10;
export const G10_RED_BELOW_RATE10 = 700;
export const REPORT_TZ_OFFSET_MIN = 7 * 60; // Asia/Bangkok, no DST
export const CSV_HEADER = 'date,unit,total,ok,warn,alert,invalid,error,ok_rate';

export function isBugMode(env: Record<string, string | undefined> = process.env): boolean {
  return env.BUG_MODE?.trim() === '1';
}

function assertCount(name: string, v: number): void {
  if (!Number.isSafeInteger(v) || v < 0) throw new RangeError(`${name} must be a non-negative integer`);
}

// ---------------------------------------------------------------- R1–R4 · G7

export function heavyShareExceeded(H: number, T: number): boolean {
  if (T < 1) return false;
  return isBugMode() ? H * 100 >= R2_HEAVY_PCT * T : H * 100 > R2_HEAVY_PCT * T;
}

export function truckAlertMin(): number {
  return R3_TRUCK_ALERT + (isBugMode() ? 1 : 0);
}

export interface EvalInput {
  car: number;
  bus: number;
  truck: number;
  width: number;
  height: number;
}

/** G7 order: R4 → INVALID · R1 (T ≥ 31) or R3 → ALERT · R1 (T ≥ 16) or R2 → WARN · else OK. */
export function evaluateStatus({ car, bus, truck, width, height }: EvalInput): Exclude<Status, 'ERROR'> {
  assertCount('car', car);
  assertCount('bus', bus);
  assertCount('truck', truck);
  assertCount('width', width);
  assertCount('height', height);
  if (Math.min(width, height) < R4_MIN_SIDE) return 'INVALID';
  const T = car + bus + truck;
  const H = bus + truck;
  if (T >= R1_ALERT_MIN || truck >= truckAlertMin()) return 'ALERT';
  if (T >= R1_WARN_MIN || heavyShareExceeded(H, T)) return 'WARN';
  return 'OK';
}

// ---------------------------------------------------------------- G1 · G2 · G3

export type RuleResult = { ok: true } | { ok: false; code: string; message: string };
const pass: RuleResult = { ok: true };
const fail = (code: string, message: string): RuleResult => ({ ok: false, code, message });

/** G1 (1–30 per batch) and G3 (urgent batch 1–5). */
export function validateBatchSize(n: number, urgent: boolean): RuleResult {
  if (!Number.isSafeInteger(n) || n < G1_MIN_FILES) return fail('G1', 'ต้องเลือกภาพอย่างน้อย 1 ภาพ');
  if (n > G1_MAX_FILES) return fail('G1', `ส่งได้ไม่เกิน ${G1_MAX_FILES} ภาพต่อชุด`);
  if (urgent && n > MAX_URGENT) return fail('G3', `ชุดด่วนส่งได้ไม่เกิน ${MAX_URGENT} ภาพ`);
  return pass;
}

export type ImageType = 'jpg' | 'png';

/** G2 magic bytes: FF D8 FF = JPG · 89 50 4E 47 = PNG. */
export function detectImageType(buf: Uint8Array): ImageType | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  return null;
}

export interface ImageInfo {
  type: ImageType;
  width: number;
  height: number;
}

const u16 = (b: Uint8Array, i: number) => (b[i] << 8) | b[i + 1];
const u32 = (b: Uint8Array, i: number) => ((b[i] << 24) >>> 0) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3];

function pngSize(b: Uint8Array): { width: number; height: number } | null {
  // 8-byte signature, then IHDR: length(4) "IHDR"(4) width(4) height(4)
  if (b.length < 24 || b[12] !== 0x49 || b[13] !== 0x48 || b[14] !== 0x44 || b[15] !== 0x52) return null;
  return { width: u32(b, 16), height: u32(b, 20) };
}

function jpgSize(b: Uint8Array): { width: number; height: number } | null {
  let i = 2;
  while (i + 1 < b.length) {
    if (b[i] !== 0xff) return null;
    while (i < b.length && b[i] === 0xff) i++; // fill bytes
    if (i >= b.length) return null;
    const marker = b[i++];
    if (marker === 0xd9 || marker === 0xda) return null; // EOI / SOS before any SOF
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue; // no length field
    if (i + 1 >= b.length) return null;
    const len = u16(b, i);
    if (len < 2) return null;
    const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isSof) {
      if (i + 6 >= b.length) return null;
      return { height: u16(b, i + 3), width: u16(b, i + 5) };
    }
    i += len;
  }
  return null;
}

/** Real width × height from JPG/PNG header bytes (used by R4; model-reported size is never trusted). */
export function readImageSize(buf: Uint8Array): ImageInfo | null {
  const type = detectImageType(buf);
  if (!type) return null;
  const size = type === 'png' ? pngSize(buf) : jpgSize(buf);
  if (!size || size.width < 1 || size.height < 1) return null;
  return { type, ...size };
}

/** G2 for one file: size ≤ 5,242,880 bytes, JPG/PNG by magic bytes, and a readable header. */
export function validateImageFile(sizeBytes: number, buf: Uint8Array): (RuleResult & { image?: ImageInfo }) {
  if (sizeBytes > G2_MAX_BYTES) return fail('G2', 'ไฟล์ใหญ่เกิน 5 MB (5,242,880 ไบต์)');
  if (sizeBytes < 1) return fail('G2', 'ไฟล์ว่าง');
  if (!detectImageType(buf)) return fail('G2', 'รับเฉพาะไฟล์ JPG หรือ PNG');
  const image = readImageSize(buf);
  if (!image) return fail('G2', 'อ่านขนาดภาพไม่ได้');
  return { ok: true, image };
}

// ---------------------------------------------------------------- G4

export interface PickState {
  urgentWaiting: boolean;
  normalWaiting: boolean;
  consecutiveUrgent: number;
}
export interface PickDecision {
  pick: 'urgent' | 'normal' | null;
  consecutiveUrgent: number;
}

/** G4 4:1 — at most 4 urgent picks in a row while a normal item is waiting. */
export function pickNext({ urgentWaiting, normalWaiting, consecutiveUrgent }: PickState): PickDecision {
  if (normalWaiting && consecutiveUrgent >= G4_URGENT_STREAK) return { pick: 'normal', consecutiveUrgent: 0 };
  if (urgentWaiting) return { pick: 'urgent', consecutiveUrgent: consecutiveUrgent + 1 };
  if (normalWaiting) return { pick: 'normal', consecutiveUrgent: 0 };
  return { pick: null, consecutiveUrgent };
}

// ---------------------------------------------------------------- G5

/** A response that took exactly 60 s still counts; anything longer is a failed send. */
export function withinTimeout(elapsedMs: number): boolean {
  return elapsedMs <= G5_TIMEOUT_MS;
}

/** After failed send number `attempts` (1-based): retry while fewer than 3 sends were made. */
export function shouldRetry(attempts: number): boolean {
  return attempts < G5_MAX_ATTEMPTS;
}

// ---------------------------------------------------------------- G6

/** P = normal items QUEUED + PROCESSING, n = size of the incoming normal batch. */
export function queueAccepts(P: number, n: number): boolean {
  return isBugMode() ? P + n < G6_QUEUE_CAP : P + n <= G6_QUEUE_CAP;
}

export function retryAfterSeconds(P: number, n: number): number {
  const over = P + n - G6_QUEUE_CAP;
  return Math.max(G6_MIN_RETRY_AFTER_S, Math.ceil(over / G6_DRAIN_PER_MINUTE) * 60);
}

export type QueueDecision = { accept: true } | { accept: false; retryAfter: number; message: string };

/** Urgent batches skip G6 entirely. */
export function checkQueueCap(urgent: boolean, P: number, n: number): QueueDecision {
  if (urgent || queueAccepts(P, n)) return { accept: true };
  const retryAfter = retryAfterSeconds(P, n);
  return { accept: false, retryAfter, message: `คิวเต็ม (${G6_QUEUE_CAP} รายการ) ลองใหม่ในอีก ${retryAfter} วินาที` };
}

// ---------------------------------------------------------------- G8

/** Text length in Unicode code points after trim (Thai vowels/tone marks count individually). */
export function textLength(s: string): number {
  return [...s.trim()].length;
}

export function validateOverride(role: Role | null | undefined, from: string, to: string, reason: string): RuleResult {
  if (role !== 'reviewer') return fail('G12', 'ไม่มีสิทธิ์แก้ผล');
  if (!OVERRIDE_STATUSES.includes(from as Status)) return fail('G8', `แก้สถานะ ${from} ไม่ได้`);
  if (!OVERRIDE_STATUSES.includes(to as Status)) return fail('G8', 'สถานะใหม่ไม่ถูกต้อง');
  if (from === to) return fail('G8', 'สถานะใหม่ต้องต่างจากเดิม');
  if (textLength(reason ?? '') < G8_MIN_REASON_CHARS) return fail('G8', `เหตุผลต้องยาวอย่างน้อย ${G8_MIN_REASON_CHARS} ตัวอักษร`);
  return pass;
}

// ---------------------------------------------------------------- G9 · G10 · G11

/** Report day of a submission (YYYY-MM-DD in Asia/Bangkok). */
export function bangkokDate(at: Date | string | number): string {
  const t = new Date(at).getTime();
  if (Number.isNaN(t)) throw new RangeError('invalid date');
  return new Date(t + REPORT_TZ_OFFSET_MIN * 60_000).toISOString().slice(0, 10);
}

/** OK ÷ (OK+WARN+ALERT) in units of 0.1 %, half-up, integer math only. null when the divisor is 0. */
export function rate10(ok: number, warn: number, alert: number): number | null {
  const D = ok + warn + alert;
  if (D === 0) return null;
  return Math.floor((2000 * ok + D) / (2 * D));
}

export function formatRate(r10: number | null): string {
  return r10 === null ? 'NA' : `${Math.floor(r10 / 10)}.${r10 % 10}`;
}

export function alertColor(r10: number | null): 'red' | 'none' {
  return r10 !== null && r10 < G10_RED_BELOW_RATE10 ? 'red' : 'none';
}

export interface ReportRow {
  unit: string;
  total: number;
  ok: number;
  warn: number;
  alert: number;
  invalid: number;
  error: number;
  rate10: number | null;
  okRate: string;
  alertColor: 'red' | 'none';
}

/** Builds one report row from current (post-override) statuses; QUEUED/PROCESSING are ignored. */
export function summarizeUnit(unit: string, statuses: Iterable<string>): ReportRow {
  const c = { OK: 0, WARN: 0, ALERT: 0, INVALID: 0, ERROR: 0 };
  for (const s of statuses) if (s in c) c[s as Status]++;
  const r = rate10(c.OK, c.WARN, c.ALERT);
  return {
    unit,
    total: c.OK + c.WARN + c.ALERT + c.INVALID + c.ERROR,
    ok: c.OK,
    warn: c.WARN,
    alert: c.ALERT,
    invalid: c.INVALID,
    error: c.ERROR,
    rate10: r,
    okRate: formatRate(r),
    alertColor: alertColor(r),
  };
}

export function csvLine(date: string, row: ReportRow): string {
  return [date, row.unit, row.total, row.ok, row.warn, row.alert, row.invalid, row.error, row.okRate].join(',');
}

export function reportCsv(date: string, rows: readonly ReportRow[]): string {
  return [CSV_HEADER, ...rows.map((r) => csvLine(date, r))].join('\n') + '\n';
}

// ---------------------------------------------------------------- G12

export type ApiAction = 'submit' | 'results' | 'override' | 'report' | 'telemetry';

export const PAGE_ROLES: Readonly<Record<string, readonly Role[]>> = {
  '/submit': ['staff'],
  '/results': ['staff', 'reviewer'],
  '/report': ['reviewer'],
  '/telemetry': ['admin'],
};

export const API_ROLES: Readonly<Record<ApiAction, readonly Role[]>> = {
  submit: ['staff'],
  results: ['staff', 'reviewer'],
  override: ['reviewer'],
  report: ['reviewer'],
  telemetry: ['admin'],
};

/** 'allow' · 'login' (not signed in) · 'forbidden' (signed in, wrong role). Unlisted paths are public. */
export function pageAccess(role: Role | null | undefined, pathname: string): 'allow' | 'login' | 'forbidden' {
  const key = Object.keys(PAGE_ROLES).find((p) => pathname === p || pathname.startsWith(p + '/'));
  if (!key) return 'allow';
  if (!role) return 'login';
  return PAGE_ROLES[key].includes(role) ? 'allow' : 'forbidden';
}

/** HTTP status for an API call: 200 allowed · 401 no session · 403 wrong role. */
export function apiAccess(role: Role | null | undefined, action: ApiAction): 200 | 401 | 403 {
  if (!role) return 401;
  return API_ROLES[action].includes(role) ? 200 : 403;
}

/** Units whose items a user may see: own unit for staff, all (null) for reviewer, none for admin. */
export function visibleUnits(user: { role: Role; unitCode: string | null }): string[] | null {
  if (user.role === 'reviewer') return null;
  if (user.role === 'staff' && user.unitCode) return [user.unitCode];
  return [];
}

export function canSeeUnit(user: { role: Role; unitCode: string | null }, unit: string): boolean {
  const units = visibleUnits(user);
  return units === null || units.includes(unit);
}

// ---------------------------------------------------------------- mock filename (shared contract)

export const MOCK_DEFAULT = { car: 5, bus: 0, truck: 0 } as const;
const MOCK_MAX_COUNT = 999;

/** Counts encoded in a mock-mode filename (path and extension stripped); unmatched or > 999 → c5_b0_t0. */
export function parseMockFilename(filename: string): { car: number; bus: number; truck: number } {
  const base = filename.split(/[\\/]/).pop()!.replace(/\.[^.]*$/, '');
  const m = /^c(\d+)_b(\d+)_t(\d+)/.exec(base);
  if (!m) return { ...MOCK_DEFAULT };
  const [car, bus, truck] = [m[1], m[2], m[3]].map(Number);
  if ([car, bus, truck].some((v) => v > MOCK_MAX_COUNT)) return { ...MOCK_DEFAULT };
  return { car, bus, truck };
}
