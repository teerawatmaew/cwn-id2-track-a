# รายงานผลทดสอบ D4 · รอบ 3

**ระบบ:** RoadCount โหมดจำลอง · โจทย์ 1 · แทร็ก A · ผู้สอบเลข 2  
**เวลารัน (UTC):** รอบหลัก 2026-12-12 14:30:01 · repeat-2 14:35:42 · repeat-3 14:39:35 · **Playwright:** 1.65.0 · Chromium · `launchOptions.chromiumSandbox=false` · 1 worker · viewport 960×540
**วิธี:** Playwright Test ชุดเต็ม (48 TC + smoke 1 ข้อ) ทั้งสามรอบ พร้อมวิดีโอ WebM 960×540 · ทุก TC เริ่ม reset · ไม่มีข้อมูล storage state บันทึกลงไฟล์

## ประวัติรอบทดสอบ

- **รอบ 1:** 46/48 TC; `TC-G2-1` เว็บผิด (NGINX จำกัด body) และ `TC-AI-3` แผนผิดร่วมกับระบบผิด (การคาด tag ต่อคำขอและการอ่าน tag) · แก้แล้วตามหลักฐาน [รายงานรอบ 1](evidence/round1/TEST-REPORT-round1.md), [NOTES-B](evidence/round1/NOTES-B.md), [NOTES-C](evidence/round1/NOTES-C.md).
- **รอบ 2:** 48/48 × 3. การตรวจซ้ำ `TC-FO-1` พบ assertion หลังเปิด `mock-ai-1` คืนไม่คงที่ทั้งโหมดบั๊ก 3/3 และโหมดปกติ 2/3 (`test/evidence/bughunt/fo1-recheck/bugmode-x3.json`, `test/evidence/bughunt/fo1-recheck/normal-x3.json`); assertion สองภาพขึ้นกับจังหวะ least_conn จึงจัดเป็นสคริปต์ผิด.
- **รอบ 3:** แก้ `TC-FO-1` ให้รอ NGINX เห็น 2 upstream แล้วส่ง 10 ภาพผ่าน UI ตรวจทุกแถวเป็น `OK` และมี upstream 2 ค่า · ยืนยันเฉพาะข้อ 5/5 ผ่าน · ชุดเต็ม 48/48 ในรอบหลัก, repeat-2 และ repeat-3.

ผล JSON แต่ละรอบมี 49/49 ผ่าน (รวม smoke), `unexpected=0`, `skipped=0`, `flaky=0`. เวลา: รอบหลัก 241.615 วินาที · repeat-2 228.222 วินาที · repeat-3 239.340 วินาที.

## ผลรายข้อ

| รหัส | ชื่อ | ผลรอบ 1 | ผลรอบ 2 | รอบ 3 (หลัก) | repeat-2 | repeat-3 | เวลา รอบ 3 | GIF | หมายเหตุ |
|---|---|---:|---:|---:|---:|---:|---:|---|---|
| TC-R1-1 | c15_b0_t0 → OK | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.9s | [GIF](../evidence/gif/TC-R1-1.gif) |  |
| TC-R1-2 | c16_b0_t0 → WARN | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.8s | [GIF](../evidence/gif/TC-R1-2.gif) |  |
| TC-R1-3 | c17_b0_t0 → WARN | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R1-3.gif) |  |
| TC-R1-4 | c30_b0_t0 → WARN | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.8s | [GIF](../evidence/gif/TC-R1-4.gif) |  |
| TC-R1-5 | c31_b0_t0 → ALERT | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.8s | [GIF](../evidence/gif/TC-R1-5.gif) |  |
| TC-R1-6 | c32_b0_t0 → ALERT | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R1-6.gif) |  |
| TC-R2-1 | c7_b3_t0 → OK | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.8s | [GIF](../evidence/gif/TC-R2-1.gif) |  |
| TC-R2-2 | c6_b4_t0 → OK | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R2-2.gif) |  |
| TC-R2-3 | c5_b5_t0 → WARN | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.8s | [GIF](../evidence/gif/TC-R2-3.gif) |  |
| TC-R2-4 | T=0 และ T=1 → OK · WARN | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 3.0s | [GIF](../evidence/gif/TC-R2-4.gif) |  |
| TC-R3-1 | c9_b0_t7 → WARN | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R3-1.gif) |  |
| TC-R3-2 | c8_b0_t8 → ALERT | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R3-2.gif) |  |
| TC-R3-3 | c7_b0_t9 → ALERT | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R3-3.gif) |  |
| TC-R4-1 | 640×319 → INVALID | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R4-1.gif) |  |
| TC-R4-2 | 640×320 → OK | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R4-2.gif) |  |
| TC-R4-3 | 640×321 → OK | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R4-3.gif) |  |
| TC-R4-4 | ภาพแนวตั้งและ PNG: INVALID · OK · INVALID | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 3.1s | [GIF](../evidence/gif/TC-R4-4.gif) |  |
| TC-PRI-1 | c2_b0_t8_s319 → INVALID | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.8s | [GIF](../evidence/gif/TC-PRI-1.gif) |  |
| TC-PRI-2 | ชน R3+R2 · R1+R2 · R1+R2+R3 | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 1.2s | [GIF](../evidence/gif/TC-PRI-2.gif) |  |
| TC-MOCK-1 | photo.jpg → ค่าเริ่มต้น c5_b0_t0 → OK | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-MOCK-1.gif) |  |
| TC-MOCK-2 | ส่วนต่อท้ายและค่าเกิน 999 → WARN · OK | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.9s | [GIF](../evidence/gif/TC-MOCK-2.gif) |  |
| TC-G1-1 | G1 ขนาดชุด 0 · 1 · 2 · 29 · 30 · 31 | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 5.1s | [GIF](../evidence/gif/TC-G1-1.gif) |  |
| TC-G2-1 | G2 ขนาดไฟล์ 5,242,879 · 5,242,880 · 5,242,881 ไบต์ | ไม่ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 1.3s | [GIF](../evidence/gif/TC-G2-1.gif) | รอบ 1: เว็บผิด—NGINX จำกัด body; แก้แล้ว |
| TC-G2-2 | G2 ชนิดไฟล์จาก magic bytes · ปฏิเสธทั้งชุด (atomic) | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 1.2s | [GIF](../evidence/gif/TC-G2-2.gif) |  |
| TC-G3-1 | G3 ชุดด่วน 4 · 5 · 6 และ data-urgent | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.4s | [GIF](../evidence/gif/TC-G3-1.gif) |  |
| TC-G4-1 | G4 ลำดับ 4 : 1 (V9) และกรณีไม่มีปกติรอ · สถานะ Outbox ก่อนหยิบ | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 5.1s | [GIF](../evidence/gif/TC-G4-1.gif) |  |
| TC-G5-1 | G5 ลองซ้ำ ≤ 3 ครั้ง: ok · fail2 · poison · ส่ง poison ซ้ำ | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 4.2s | [GIF](../evidence/gif/TC-G5-1.gif) |  |
| TC-G6-1 | G6 คิวปกติ 199 · 200 · 201 → 429 Retry-After: 60 · ด่วนยังรับ (V11) | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.4s | [GIF](../evidence/gif/TC-G6-1.gif) |  |
| TC-G6-2 | G6 สูตร Retry-After ที่ส่วนเกิน 8 · 9 · 16 · 17 | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.1s | [GIF](../evidence/gif/TC-G6-2.gif) |  |
| TC-TEL-1 | /telemetry นับคิวปกติสด · อัปเดตเอง · ชื่อ upstream ตรง X-Upstream | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 5.8s | [GIF](../evidence/gif/TC-TEL-1.gif) |  |
| TC-SEC-1 | NGINX ตรวจ Authorization: Bearer · X-Request-Id/X-Upstream ตรงกับล็อกและแถวผล | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.8s | [GIF](../evidence/gif/TC-SEC-1.gif) |  |
| TC-LB-1 | V15 กระจาย 2 upstream + ความเร็วชุด 30 ภาพ ≤ 60 วินาที | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 4.2s | [GIF](../evidence/gif/TC-LB-1.gif) |  |
| TC-FO-1 | V16 Failover: หยุด mock-ai-1 แล้วส่ง 20 ภาพ | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 32.1s | [GIF](../evidence/gif/TC-FO-1.gif) | รอบ 2: assertion สองภาพไม่คงที่; แก้แล้วในรอบ 3 |
| TC-LOGIN-1 | V1 health · 4 บัญชี · build-stamp · logout | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.3s | [GIF](../evidence/gif/TC-LOGIN-1.gif) |  |
| TC-LOGIN-2 | รหัสผิด · ผู้ใช้ไม่มี · ไม่ล็อกอิน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 1.0s | [GIF](../evidence/gif/TC-LOGIN-2.gif) |  |
| TC-G12-1 | แยกเขต: staff2 ซ่อน U1 และ reviewer เห็นทั้งคู่ | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 4.6s | [GIF](../evidence/gif/TC-G12-1.gif) |  |
| TC-G12-2 | เมทริกซ์สิทธิ์หน้าและ API | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 5.8s | [GIF](../evidence/gif/TC-G12-2.gif) |  |
| TC-G8-1 | G8 เหตุผล 9 · 10 trim · 11 code point และสถานะเดิม | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 4.1s | [GIF](../evidence/gif/TC-G8-1.gif) |  |
| TC-G9-1 | รายงานรายวัน · ตัวหาร · INVALID/ERROR · วันก่อน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 8.4s | [GIF](../evidence/gif/TC-G9-1.gif) |  |
| TC-G9-2 | รายงานเปลี่ยนตาม override และปัดครึ่งขึ้น | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 11.5s | [GIF](../evidence/gif/TC-G9-2.gif) |  |
| TC-G10-1 | สีแดงที่ 69.9 · 70.0 · 70.1 | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 15.3s | [GIF](../evidence/gif/TC-G10-1.gif) |  |
| TC-G11-1 | CSV header, data, and report-row values | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 8.4s | [GIF](../evidence/gif/TC-G11-1.gif) |  |
| TC-RES-1 | results 301 rows · newest first · complete data · reviewer filter | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 32.5s | [GIF](../evidence/gif/TC-RES-1.gif) |  |
| TC-AI-1 | FR-15 selftest, compute_metrics และ 10 status edges | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 1.3s | [GIF](../evidence/gif/TC-AI-1.gif) |  |
| TC-AI-2 | summarize สูตร p95 · error rate · capacity · failover | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 1.3s | [GIF](../evidence/gif/TC-AI-2.gif) |  |
| TC-AI-3 | loadgen/eval ยิง NGINX mock และสคริปต์ช่วย | ไม่ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 14.4s | [GIF](../evidence/gif/TC-AI-3.gif) | รอบ 1: แผนผิดร่วมกับระบบผิดเรื่อง tag; แก้แล้ว |
| TC-AI-4 | prepare_data arguments, class map, split test isolation, minimum count | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 1.5s | [GIF](../evidence/gif/TC-AI-4.gif) |  |
| TC-AI-5 | dashboard has four cards and live API | ผ่าน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 1.5s | [GIF](../evidence/gif/TC-AI-5.gif) |  |

## ตรวจซ้ำและข้อบกพร่องที่แก้แล้ว

- **TC-FO-1:** `fo1-x5.json` ผ่าน 5/5 (unexpected=0, flaky=0); ในผลชุดเต็มผ่าน 3/3 รอบ. แก้สคริปต์จากการสุ่มเก็บสอง response มาเป็นรอ health check ที่เห็นสอง upstream แล้วตรวจการกระจายจริงจาก 10 แถว UI.
- **รอบ 1:** `TC-G2-1` เว็บผิดระดับสูง แก้แล้ว; `TC-AI-3` มีแผนผิดและระบบผิดระดับกลาง แก้แล้ว.
- **รอบ 2:** `TC-FO-1` สคริปต์ผิด (assertion พึ่งจังหวะ least_conn) แก้แล้ว. จำนวนข้อไม่คงที่ที่พบและแก้แล้วรวม 1 TC; คงค้าง 0.

## ขนาด GIF

| จำนวน | ใหญ่สุด | ไฟล์ที่ใหญ่สุด | รวม | ยาวสุด | กว้าง | ข้อกำหนด |
|---:|---:|---|---:|---:|---|---|
| 48/48 | 2,939,297 bytes | TC-FO-1 | 58,412,131 bytes | 19.0 วินาที (TC-FO-1) | 960 px ทุกไฟล์ · 10 fps ทุกไฟล์ | ทุกไฟล์ <3,000,000 bytes · 10 fps · ≤20s · รวม ≤90,000,000 bytes |

แก้หลังรอบ 3 (ผู้สอบ): เดิม 3 ไฟล์ถูกลด fps เพื่อให้อยู่ใต้ 3 MB (`TC-RES-1` 2 fps · `TC-G10-1` 5 fps · `TC-G9-2` 8 fps) ซึ่งขัดข้อกำหนด GIF 10 fps · แก้ `e2e/tools/to_gif.sh` ให้คง 10 fps แล้วลดจำนวนสี/เร่งความเร็วเล่นแทน และสร้าง 3 ไฟล์นี้ใหม่จากวิดีโอเดิมของรอบ 3: `TC-G9-2` 2,428,269 ไบต์ 12.2 วินาที · `TC-G10-1` 2,554,896 ไบต์ 16.1 วินาที · `TC-RES-1` 2,057,105 ไบต์ 8.0 วินาที (วิดีโอ 33.6 วินาที เล่นเร็วขึ้น 4.2 เท่า) · ตรวจ `ffprobe` ครบทุกไฟล์: 48/48 เป็น 10 fps กว้าง 960 px ใต้เพดานขนาดและเวลา.

## Exit Criteria

| เกณฑ์ | ผลจริงรอบ 3 | ประเมิน |
|---|---|---|
| EC-1 | Must 46/46 ผ่านในแต่ละรอบ (ทุก 48 TC ผ่าน) | ผ่าน |
| EC-2 | 48/48 = 100% ในรอบหลัก, repeat-2 และ repeat-3 (เกณฑ์ ≥46/48) | ผ่าน |
| EC-3 | เว็บผิด High ค้าง 0; ข้อบกพร่องระดับกลางค้าง 0; สคริปต์ผิด TC-FO-1 แก้แล้ว | ผ่าน |
| EC-4 | TC-LB-1: 4.177s · 4.247s · 4.206s (แต่ละรอบ ≤60s) | ผ่าน |
| EC-5 | GIF 48/48; max 2,939,297 bytes; รวม 58,412,131 bytes; ยาวสุด 19.0s; กว้าง 960 px และ 10 fps ทุกไฟล์ | ผ่าน |
| EC-6 | ชุดตัดสินรอบ 3 ผลตรงกันทั้งสามรอบ; พบและแก้ TC-FO-1 ไม่คงที่ 1 ข้อ; กลุ่ม A ไม่คงที่ 0 ข้อ | ผ่าน |
| EC-7 (D4) | FR-01…FR-12 และ FR-14…FR-16: 15/15 มี TC รันจริง; BR 16/16; TC ขั้นต่ำโจทย์ 17/17; FR-13 ครอบคลุมเชิงเอกสาร 16/16 | ผ่าน D4 |
| EC-7b (D5) | ยังไม่มีการรัน `BUG_MODE=1` ในงาน D4 · ผล D5 ดู [BUG-HUNT.md](BUG-HUNT.md) (โหมดบั๊กล้ม 5 TC ที่ผ่านโหมดปกติ) | รอ D5 → ดู BUG-HUNT |
| EC-8 | เวลาชุดเต็ม 241.615s · 228.222s · 239.340s (ทุกครั้ง <30 นาที); TC-FO-1 เปิด mock-ai-1 คืนใน finally และ reset Dispatcher | ผ่าน |
| EC-9 (D5) | ต้องทดสอบ `BUG_MODE=1` ใน D5 | รอ D5 |

## ไฟล์ผล

- รอบหลัก: `test/e2e/results/results.json` · `test/e2e/results/run.log`
- repeat-2: `test/e2e/results/repeat-2.json` · `test/e2e/results/repeat-2.log`
- repeat-3: `test/e2e/results/repeat-3.json` · `test/e2e/results/repeat-3.log`
- ยืนยัน TC-FO-1: `test/e2e/results/fo1-x5.json`
- GIF: `evidence/gif/TC-*.gif` · 48 ไฟล์
- รอบ 2: `test/evidence/round2/TEST-REPORT-round2.md` · `test/evidence/round2/results/` (เก็บเป็นหลักฐานเดิม ไม่แก้ไข)
- รอบ 1: `test/evidence/round1/` (ไม่แก้ไข)
