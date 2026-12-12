# รายงานผลทดสอบ D4 · รอบ 2

**ระบบ:** RoadCount โหมดจำลอง · โจทย์ 1 · แทร็ก A · ผู้สอบเลข 2  
**build-stamp จากหน้า `/login`:** `hw-2a-<nonce6> · mock · nogit · 2026-12-12T13:46:59.981Z`  
**เวลาจัดทำ:** 2026-12-12 14:13:25 UTC · **Playwright:** 1.65.0 · Chromium · `launchOptions.chromiumSandbox=false` · 1 worker · viewport 960×540  
**วิธี:** Playwright Test ทั้งชุด (48 TC + smoke 1 ข้อ) · ทุก TC เริ่ม reset · วิดีโอ WebM 960×540 · GIF สร้างจากวิดีโอของรอบหลักหลังแก้สคริปต์ · ไม่มีข้อมูล storage state บันทึกลงไฟล์

## ประวัติรอบทดสอบ

- **รอบ 1:** อ้างอิง [TEST-REPORT-round1.md](../evidence/round1/TEST-REPORT-round1.md): 46/48 TC ผ่านในแต่ละการรันทั้งสามครั้ง; ไม่ผ่าน TC-G2-1 และ TC-AI-3.
- **ผู้พัฒนาแก้แล้ว:** NGINX รับ body ได้ถึง 6 MiB และ tag access log อ่านจาก `STUDENT_TAG`; ผลตอบ override เพิ่มข้อมูลประวัติ.
- **รอบ 2 (ชุดตัดสินหลังแก้สคริปต์ TC-G12-1):** รันชุดเต็มใหม่สามครั้ง โดยไม่เปลี่ยนสคริปต์ระหว่างรอบ; ทุกครั้ง 48/48 TC ผ่านและ smoke 1/1 ผ่าน. รอบวินิจฉัยก่อนแก้พบว่า TC-G12-1 อ่าน DOM ก่อน `/results` วาดแถว จึงแก้เฉพาะการรอ แล้วเริ่มชุดตัดสินทั้งสามครั้งใหม่ตามข้อกำหนด.

- หลัก: **48/48 TC ผ่าน · 0 ไม่ผ่าน**; JSON ของ Playwright **49/49 ผ่าน** (รวม smoke 1 ข้อ), flaky 0; ใช้เวลา **4.00 นาที** (`test/e2e/results/results.json`). log: `test/e2e/results/run.log`.
- repeat-2: **48/48 TC ผ่าน · 0 ไม่ผ่าน**; JSON ของ Playwright **49/49 ผ่าน** (รวม smoke 1 ข้อ), flaky 0; ใช้เวลา **3.96 นาที** (`test/e2e/results/repeat-2.json`). log: `test/e2e/results/repeat-2.log`.
- repeat-3: **48/48 TC ผ่าน · 0 ไม่ผ่าน**; JSON ของ Playwright **49/49 ผ่าน** (รวม smoke 1 ข้อ), flaky 0; ใช้เวลา **4.03 นาที** (`test/e2e/results/repeat-3.json`). log: `test/e2e/results/repeat-3.log`.

ตัวเลขรอบ 2 ตรงกับ JSON ทั้งสามไฟล์: `expected=49`, `unexpected=0`, `skipped=0`, `flaky=0`; 48 รายการที่มีรหัส TC ผ่านครบ และ smoke ผ่าน 1 ข้อ.

## ผลรายข้อ

| รหัส | ชื่อ | รอบ 1 | รอบ 2 | repeat-2 | repeat-3 | เวลา รอบ 2 | GIF | สาเหตุเมื่อไม่ผ่าน |
|---|---|---:|---:|---:|---:|---:|---|---|
| TC-R1-1 | c15_b0_t0 → OK | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.8s | [GIF](../evidence/gif/TC-R1-1.gif) |  |
| TC-R1-2 | c16_b0_t0 → WARN | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R1-2.gif) |  |
| TC-R1-3 | c17_b0_t0 → WARN | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R1-3.gif) |  |
| TC-R1-4 | c30_b0_t0 → WARN | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R1-4.gif) |  |
| TC-R1-5 | c31_b0_t0 → ALERT | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R1-5.gif) |  |
| TC-R1-6 | c32_b0_t0 → ALERT | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R1-6.gif) |  |
| TC-R2-1 | c7_b3_t0 → OK | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R2-1.gif) |  |
| TC-R2-2 | c6_b4_t0 → OK | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R2-2.gif) |  |
| TC-R2-3 | c5_b5_t0 → WARN | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R2-3.gif) |  |
| TC-R2-4 | T=0 และ T=1 → OK · WARN | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.9s | [GIF](../evidence/gif/TC-R2-4.gif) |  |
| TC-R3-1 | c9_b0_t7 → WARN | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R3-1.gif) |  |
| TC-R3-2 | c8_b0_t8 → ALERT | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R3-2.gif) |  |
| TC-R3-3 | c7_b0_t9 → ALERT | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R3-3.gif) |  |
| TC-R4-1 | 640×319 → INVALID | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R4-1.gif) |  |
| TC-R4-2 | 640×320 → OK | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R4-2.gif) |  |
| TC-R4-3 | 640×321 → OK | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R4-3.gif) |  |
| TC-R4-4 | ภาพแนวตั้งและ PNG: INVALID · OK · INVALID | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 1.1s | [GIF](../evidence/gif/TC-R4-4.gif) |  |
| TC-PRI-1 | c2_b0_t8_s319 → INVALID | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-PRI-1.gif) |  |
| TC-PRI-2 | ชน R3+R2 · R1+R2 · R1+R2+R3 | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 3.1s | [GIF](../evidence/gif/TC-PRI-2.gif) |  |
| TC-MOCK-1 | photo.jpg → ค่าเริ่มต้น c5_b0_t0 → OK | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-MOCK-1.gif) |  |
| TC-MOCK-2 | ส่วนต่อท้ายและค่าเกิน 999 → WARN · OK | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.8s | [GIF](../evidence/gif/TC-MOCK-2.gif) |  |
| TC-G1-1 | G1 ขนาดชุด 0 · 1 · 2 · 29 · 30 · 31 | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 5.1s | [GIF](../evidence/gif/TC-G1-1.gif) |  |
| TC-G2-1 | G2 ขนาดไฟล์ 5,242,879 · 5,242,880 · 5,242,881 ไบต์ | ไม่ผ่าน | ผ่าน | ผ่าน | ผ่าน | 1.3s | [GIF](../evidence/gif/TC-G2-1.gif) | รอบ 1: เว็บผิด—NGINX ตอบ 413 กับไฟล์ที่ไม่เกิน 5 MiB; แก้แล้ว. [NOTES-B](../evidence/round1/NOTES-B.md) · [ยืนยันหลังแก้](e2e/NOTES-R2.md) |
| TC-G2-2 | G2 ชนิดไฟล์จาก magic bytes · ปฏิเสธทั้งชุด (atomic) | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 1.2s | [GIF](../evidence/gif/TC-G2-2.gif) |  |
| TC-G3-1 | G3 ชุดด่วน 4 · 5 · 6 และ data-urgent | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.4s | [GIF](../evidence/gif/TC-G3-1.gif) |  |
| TC-G4-1 | G4 ลำดับ 4 : 1 (V9) และกรณีไม่มีปกติรอ · สถานะ Outbox ก่อนหยิบ | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 5.0s | [GIF](../evidence/gif/TC-G4-1.gif) |  |
| TC-G5-1 | G5 ลองซ้ำ ≤ 3 ครั้ง: ok · fail2 · poison · ส่ง poison ซ้ำ | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 4.1s | [GIF](../evidence/gif/TC-G5-1.gif) |  |
| TC-G6-1 | G6 คิวปกติ 199 · 200 · 201 → 429 Retry-After: 60 · ด่วนยังรับ (V11) | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.4s | [GIF](../evidence/gif/TC-G6-1.gif) |  |
| TC-G6-2 | G6 สูตร Retry-After ที่ส่วนเกิน 8 · 9 · 16 · 17 | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.0s | [GIF](../evidence/gif/TC-G6-2.gif) |  |
| TC-TEL-1 | /telemetry นับคิวปกติสด · อัปเดตเอง · ชื่อ upstream ตรง X-Upstream | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 5.8s | [GIF](../evidence/gif/TC-TEL-1.gif) |  |
| TC-SEC-1 | NGINX ตรวจ Authorization: Bearer · X-Request-Id/X-Upstream ตรงกับล็อกและแถวผล | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.8s | [GIF](../evidence/gif/TC-SEC-1.gif) |  |
| TC-LB-1 | V15 กระจาย 2 upstream + ความเร็วชุด 30 ภาพ ≤ 60 วินาที | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 4.2s | [GIF](../evidence/gif/TC-LB-1.gif) |  |
| TC-FO-1 | V16 Failover: หยุด mock-ai-1 แล้วส่ง 20 ภาพ | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 32.0s | [GIF](../evidence/gif/TC-FO-1.gif) |  |
| TC-LOGIN-1 | V1 health · 4 บัญชี · build-stamp · logout | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 2.2s | [GIF](../evidence/gif/TC-LOGIN-1.gif) |  |
| TC-LOGIN-2 | รหัสผิด · ผู้ใช้ไม่มี · ไม่ล็อกอิน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 0.9s | [GIF](../evidence/gif/TC-LOGIN-2.gif) |  |
| TC-G12-1 | แยกเขต: staff2 ซ่อน U1 และ reviewer เห็นทั้งคู่ | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 4.5s | [GIF](../evidence/gif/TC-G12-1.gif) |  |
| TC-G12-2 | เมทริกซ์สิทธิ์หน้าและ API | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 5.8s | [GIF](../evidence/gif/TC-G12-2.gif) |  |
| TC-G8-1 | G8 เหตุผล 9 · 10 trim · 11 code point และสถานะเดิม | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 4.1s | [GIF](../evidence/gif/TC-G8-1.gif) |  |
| TC-G9-1 | รายงานรายวัน · ตัวหาร · INVALID/ERROR · วันก่อน | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 8.3s | [GIF](../evidence/gif/TC-G9-1.gif) |  |
| TC-G9-2 | รายงานเปลี่ยนตาม override และปัดครึ่งขึ้น | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 11.3s | [GIF](../evidence/gif/TC-G9-2.gif) |  |
| TC-G10-1 | สีแดงที่ 69.9 · 70.0 · 70.1 | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 15.5s | [GIF](../evidence/gif/TC-G10-1.gif) |  |
| TC-G11-1 | CSV header, data, and report-row values | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 8.6s | [GIF](../evidence/gif/TC-G11-1.gif) |  |
| TC-RES-1 | results 301 rows · newest first · complete data · reviewer filter | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 32.2s | [GIF](../evidence/gif/TC-RES-1.gif) |  |
| TC-AI-1 | FR-15 selftest, compute_metrics และ 10 status edges | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 1.3s | [GIF](../evidence/gif/TC-AI-1.gif) |  |
| TC-AI-2 | summarize สูตร p95 · error rate · capacity · failover | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 1.3s | [GIF](../evidence/gif/TC-AI-2.gif) |  |
| TC-AI-3 | loadgen/eval ยิง NGINX mock และสคริปต์ช่วย | ไม่ผ่าน | ผ่าน | ผ่าน | ผ่าน | 14.3s | [GIF](../evidence/gif/TC-AI-3.gif) | รอบ 1: แผนผิด (คาด tag ต่อคำขอ ขัดกับ K2 ที่กำหนด tag เครื่องคงที่) และระบบผิด (tag ไม่อ่านจาก `STUDENT_TAG`); แก้แล้ว. [NOTES-C](../evidence/round1/NOTES-C.md) · [ยืนยันหลังแก้](e2e/NOTES-R2.md) |
| TC-AI-4 | prepare_data arguments, class map, split test isolation, minimum count | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 1.5s | [GIF](../evidence/gif/TC-AI-4.gif) |  |
| TC-AI-5 | dashboard has four cards and live API | ผ่าน | ผ่าน | ผ่าน | ผ่าน | 1.5s | [GIF](../evidence/gif/TC-AI-5.gif) |  |

## ตรวจซ้ำข้อที่มีประวัติ

- **TC-G2-1:** รอบ 1 พบ HTTP 413 ที่ 5,242,879 และ 5,242,880 ไบต์; หลังปรับ NGINX รอบ 2 ส่งสองขนาดนี้ได้ และปฏิเสธ 5,242,881 ไบต์. ผ่านในผลรอบหลัก, repeat-2, repeat-3; หลักฐานการยืนยันรอบ 2 อยู่ใน [NOTES-R2](e2e/NOTES-R2.md).
- **TC-AI-3:** รอบ 1 ล้มจากข้อคาดหวังเรื่อง tag ที่ขัดโจทย์และการตั้งค่า tag คงที่; แผนปัจจุบันตรวจ tag เครื่องจาก `build-stamp`/`STUDENT_TAG` และจับคู่ log ด้วย `request_id`. ผ่านทั้งสามรอบใหม่; [NOTES-R2](e2e/NOTES-R2.md) บันทึกการยืนยันสคริปต์และระบบ.
- **TC-G8-1:** หลังเพิ่ม `editedBy`, `editedAt`, `reason`, `statusBefore`, แก้สคริปต์ให้อ่านจาก `item` ใน response และไม่กดปิด dialog ซ้ำ; ยืนยันผ่าน 3/3 ใน [NOTES-R2](e2e/NOTES-R2.md) และผ่านทั้งสามชุดตัดสิน.
- **TC-G12-1:** รอบวินิจฉัย repeat-3 อ่าน reviewer DOM เร็วเกินไป (0 แถวทันทีหลังนำทาง). ยืนยันแยกแล้วว่า reviewer API คืน 2 แถวและหน้า `/results` แสดง 2 แถวเมื่อรอ render; เพิ่ม poll รอ 2 แถวก่อน assert. ผ่านในชุดตัดสินใหม่ทั้งสามรอบ.

## ข้อบกพร่องและการแก้

| รายการ | จัดประเภท | หลักฐาน/สถานะ |
|---|---|---|
| TC-G2-1 · จำกัด body NGINX ทำให้ไฟล์ ≤5 MiB ได้ 413 | เว็บผิด · สูง · แก้แล้ว | รอบ 1: [NOTES-B](../evidence/round1/NOTES-B.md); รอบ 2: [NOTES-R2](e2e/NOTES-R2.md); ผ่าน 3/3 รอบตัดสิน |
| TC-AI-3 · tag log ไม่ได้อ่านจาก STUDENT_TAG | ระบบผิด · กลาง · แก้แล้ว | รอบ 1: [NOTES-C](../evidence/round1/NOTES-C.md); สเปกระบุ tag เครื่องใน [K2/รูปแบบ log](../spec/README.md); ผ่าน 3/3 รอบตัดสิน |
| TC-AI-3 · ผลที่คาดต้องมี tag ต่อคำขอ | แผนผิด · แก้แล้ว | ขัดกับ K2 ที่ระบุ tag เครื่องคงที่; แก้แผนและ assertion แล้ว · [TEST-PLAN](TEST-PLAN.md) |
| TC-AI-3 · อ่าน output เก่าที่ loadgen ต่อท้ายไว้ | สคริปต์ผิด · แก้แล้ว | ลบไฟล์ output ก่อนยิง NGINX ตาม [NOTES-R2](e2e/NOTES-R2.md); ยืนยัน 3/3 |
| TC-G8-1 · อ่านฟิลด์ history จาก response ชั้นนอก/ปิด dialog ซ้ำ | สคริปต์ผิด · แก้แล้ว | อ่านฟิลด์จาก `item` และนำการกด cancel หลัง dialog ปิดเองออก · [NOTES-R2](e2e/NOTES-R2.md) |
| TC-G12-1 · อ่านแถว reviewer ก่อน browser render | สคริปต์ผิด · แก้แล้ว | API/UI ยืนยัน 2 แถว; เพิ่ม poll ใน [group-c-access-report.spec.ts](e2e/specs/group-c-access-report.spec.ts); ผ่าน 3/3 รอบตัดสิน |
| คงค้างหลังรอบตัดสิน | — | เว็บผิดคงค้าง 0 · แผนผิดคงค้าง 0 · สคริปต์ผิดคงค้าง 0 |

## ขนาด GIF

| จำนวน | ใหญ่สุด | ไฟล์ที่ใหญ่สุด | รวม | ยาวสุด | กว้าง | ข้อกำหนด |
|---:|---:|---|---:|---:|---:|---|
| 48/48 | 2,600,545 bytes | TC-G9-2 | 50,192,146 bytes | 19.5 วินาที (TC-FO-1) | 960 px ทุกไฟล์ | ทุกไฟล์ <3,000,000 bytes · ≤20s · รวม ≤90,000,000 bytes |

TC-FO-1 และ TC-RES-1 มีวิดีโอต้นทางยาวเกิน 20 วินาที จึงเร่งเวลาใน GIF โดยยังคง 10 fps และกว้าง 960 px; GIF สุดท้ายไม่เกิน 19.5 วินาที.

## Exit Criteria

| เกณฑ์ | ผลจริงรอบ 2 | ประเมิน |
|---|---|---|
| EC-1 | Must ผ่าน 46/46 ในแต่ละรอบ | ผ่าน |
| EC-2 | 48/48 = 100% ทั้งสามรอบ (เกณฑ์ ≥46/48) | ผ่าน |
| EC-3 | เว็บผิด High ค้าง 0; Medium ค้าง 0; ทางแก้และหลักฐานบันทึกแล้ว | ผ่าน |
| EC-4 | TC-LB-1: 4.193s · 4.156s · 4.148s (ทุกรอบ ≤60s) | ผ่าน |
| EC-5 | GIF 48/48; max 2,600,545 bytes; total 50,192,146 bytes; longest 19.5s; width 960 px | ผ่าน |
| EC-6 | ผล TC เหมือนกันทั้ง 3 รอบตัดสิน; ไม่คงที่ 0 ข้อ; กลุ่ม A ไม่คงที่ 0 ข้อ | ผ่าน |
| EC-7 (D4) | FR-01…FR-12 และ FR-14…FR-16: 15/15 กลุ่ม FR ที่กำหนดมี TC รันจริง; BR 16/16; TC ขั้นต่ำโจทย์ 17/17; FR-13 อ้างอิงครบ 16/16 ในแผน | ผ่าน D4 |
| EC-7b (D5) | ยังไม่มีรอบ BUG_MODE=1 ในบล็อก D4 | รอ D5 |
| EC-8 | 239.791 · 237.593 · 241.563 วินาที (ทุกครั้ง <30 นาที); หลังจบ Dispatcher paused=false และ upstream `mock-ai-0/1` เป็น up | ผ่าน |
| EC-9 (D5) | ต้องทดสอบ BUG_MODE=1 ใน D5 | รอ D5 |

## ไฟล์ผล

- รอบหลัก: `test/e2e/results/results.json` · `test/e2e/results/run.log`
- repeat-2: `test/e2e/results/repeat-2.json` · `test/e2e/results/repeat-2.log`
- repeat-3: `test/e2e/results/repeat-3.json` · `test/e2e/results/repeat-3.log`
- GIF: `evidence/gif/TC-*.gif` · 48 ไฟล์
- รอบ 1: `test/evidence/round1/TEST-REPORT-round1.md` · `NOTES-B.md` · `NOTES-C.md` · `results/` (ไม่แก้ไข)
