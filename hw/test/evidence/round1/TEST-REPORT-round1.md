# รายงานผลทดสอบ D4 · T09

**ระบบ:** RoadCount โหมดจำลอง · แทร็ก A · build-stamp `hw-2a-<nonce6> · mock · nogit · 2026-12-12T13:14:29.406Z`  
**เวลาจัดทำ:** 2026-12-12 13:21:50 UTC  · **Playwright:** 1.65.0 · Chromium · `launchOptions.chromiumSandbox=false` · 1 worker  
**วิธี:** `npx playwright test` ทุก spec ใน `test/e2e`; เริ่มทุก TC ด้วย reset ตามสคริปต์และเก็บวิดีโอ 960×540

## สรุปรอบรัน

- รอบ 1: TC ผ่าน **46** · ไม่ผ่าน **2** · รวม **48**; Playwright ทั้งหมด (รวม smoke) ผ่าน **47** · ไม่ผ่าน **2** · รวม **49**; ใช้เวลา **4.01 นาที** (`test/e2e/results/results.json`; log: `test/e2e/results/run.log`)
- รอบ 2: TC ผ่าน **46** · ไม่ผ่าน **2** · รวม **48**; Playwright ทั้งหมด (รวม smoke) ผ่าน **47** · ไม่ผ่าน **2** · รวม **49**; ใช้เวลา **4.10 นาที** (`test/e2e/results/repeat-2.json`; log: `test/e2e/results/repeat-2.log`)
- รอบ 3: TC ผ่าน **46** · ไม่ผ่าน **2** · รวม **48**; Playwright ทั้งหมด (รวม smoke) ผ่าน **47** · ไม่ผ่าน **2** · รวม **49**; ใช้เวลา **4.03 นาที** (`test/e2e/results/repeat-3.json`; log: `test/e2e/results/repeat-3.log`)

ผลเฉพาะ 48 TC ในทุกสามรอบ: **46 ผ่าน · 2 ไม่ผ่าน**; smoke เพิ่มเติมผ่าน 1 ข้อ จึงเป็นผลรวม Playwright **47 ผ่าน · 2 ไม่ผ่าน · 49 รายการ** ต่อรอบ ตัวเลขตรงกับ JSON ทั้งสามไฟล์ ไม่มี flaky test ตาม JSON.

## ผลรายข้อ

เวลาคือ duration จากรอบหลัก; สถานะอ้างจาก JSON ของแต่ละรอบ

| รหัส | ชื่อ | รอบหลัก | repeat-2 | repeat-3 | เวลา | GIF |
|---|---|---:|---:|---:|---:|---|
| TC-AI-1 | FR-15 selftest, compute_metrics และ 10 status edges | ผ่าน | ผ่าน | ผ่าน | 1.3s | [GIF](../evidence/gif/TC-AI-1.gif) |
| TC-AI-2 | summarize สูตร p95 · error rate · capacity · failover | ผ่าน | ผ่าน | ผ่าน | 1.3s | [GIF](../evidence/gif/TC-AI-2.gif) |
| TC-AI-3 | loadgen/eval ยิง NGINX mock และสคริปต์ช่วย | ไม่ผ่าน | ไม่ผ่าน | ไม่ผ่าน | 14.2s | [GIF](../evidence/gif/TC-AI-3.gif) |
| TC-AI-4 | prepare_data arguments, class map, split test isolation, minimum count | ผ่าน | ผ่าน | ผ่าน | 1.6s | [GIF](../evidence/gif/TC-AI-4.gif) |
| TC-AI-5 | dashboard has four cards and live API | ผ่าน | ผ่าน | ผ่าน | 1.3s | [GIF](../evidence/gif/TC-AI-5.gif) |
| TC-FO-1 | V16 Failover: หยุด mock-ai-1 แล้วส่ง 20 ภาพ | ผ่าน | ผ่าน | ผ่าน | 29.6s | [GIF](../evidence/gif/TC-FO-1.gif) |
| TC-G1-1 | G1 ขนาดชุด 0 · 1 · 2 · 29 · 30 · 31 | ผ่าน | ผ่าน | ผ่าน | 5.2s | [GIF](../evidence/gif/TC-G1-1.gif) |
| TC-G10-1 | สีแดงที่ 69.9 · 70.0 · 70.1 | ผ่าน | ผ่าน | ผ่าน | 15.4s | [GIF](../evidence/gif/TC-G10-1.gif) |
| TC-G11-1 | CSV header, data, and report-row values | ผ่าน | ผ่าน | ผ่าน | 8.7s | [GIF](../evidence/gif/TC-G11-1.gif) |
| TC-G12-1 | แยกเขต: staff2 ซ่อน U1 และ reviewer เห็นทั้งคู่ | ผ่าน | ผ่าน | ผ่าน | 4.5s | [GIF](../evidence/gif/TC-G12-1.gif) |
| TC-G12-2 | เมทริกซ์สิทธิ์หน้าและ API | ผ่าน | ผ่าน | ผ่าน | 5.7s | [GIF](../evidence/gif/TC-G12-2.gif) |
| TC-G2-1 | G2 ขนาดไฟล์ 5,242,879 · 5,242,880 · 5,242,881 ไบต์ | ไม่ผ่าน | ไม่ผ่าน | ไม่ผ่าน | 2.4s | [GIF](../evidence/gif/TC-G2-1.gif) |
| TC-G2-2 | G2 ชนิดไฟล์จาก magic bytes · ปฏิเสธทั้งชุด (atomic) | ผ่าน | ผ่าน | ผ่าน | 1.3s | [GIF](../evidence/gif/TC-G2-2.gif) |
| TC-G3-1 | G3 ชุดด่วน 4 · 5 · 6 และ data-urgent | ผ่าน | ผ่าน | ผ่าน | 2.5s | [GIF](../evidence/gif/TC-G3-1.gif) |
| TC-G4-1 | G4 ลำดับ 4 : 1 (V9) และกรณีไม่มีปกติรอ · สถานะ Outbox ก่อนหยิบ | ผ่าน | ผ่าน | ผ่าน | 5.1s | [GIF](../evidence/gif/TC-G4-1.gif) |
| TC-G5-1 | G5 ลองซ้ำ ≤ 3 ครั้ง: ok · fail2 · poison · ส่ง poison ซ้ำ | ผ่าน | ผ่าน | ผ่าน | 4.1s | [GIF](../evidence/gif/TC-G5-1.gif) |
| TC-G6-1 | G6 คิวปกติ 199 · 200 · 201 → 429 Retry-After: 60 · ด่วนยังรับ (V11) | ผ่าน | ผ่าน | ผ่าน | 2.4s | [GIF](../evidence/gif/TC-G6-1.gif) |
| TC-G6-2 | G6 สูตร Retry-After ที่ส่วนเกิน 8 · 9 · 16 · 17 | ผ่าน | ผ่าน | ผ่าน | 2.2s | [GIF](../evidence/gif/TC-G6-2.gif) |
| TC-G8-1 | G8 เหตุผล 9 · 10 trim · 11 code point และสถานะเดิม | ผ่าน | ผ่าน | ผ่าน | 4.1s | [GIF](../evidence/gif/TC-G8-1.gif) |
| TC-G9-1 | รายงานรายวัน · ตัวหาร · INVALID/ERROR · วันก่อน | ผ่าน | ผ่าน | ผ่าน | 8.4s | [GIF](../evidence/gif/TC-G9-1.gif) |
| TC-G9-2 | รายงานเปลี่ยนตาม override และปัดครึ่งขึ้น | ผ่าน | ผ่าน | ผ่าน | 11.4s | [GIF](../evidence/gif/TC-G9-2.gif) |
| TC-LB-1 | V15 กระจาย 2 upstream + ความเร็วชุด 30 ภาพ ≤ 60 วินาที | ผ่าน | ผ่าน | ผ่าน | 4.2s | [GIF](../evidence/gif/TC-LB-1.gif) |
| TC-LOGIN-1 | V1 health · 4 บัญชี · build-stamp · logout | ผ่าน | ผ่าน | ผ่าน | 2.2s | [GIF](../evidence/gif/TC-LOGIN-1.gif) |
| TC-LOGIN-2 | รหัสผิด · ผู้ใช้ไม่มี · ไม่ล็อกอิน | ผ่าน | ผ่าน | ผ่าน | 0.9s | [GIF](../evidence/gif/TC-LOGIN-2.gif) |
| TC-MOCK-1 | photo.jpg → ค่าเริ่มต้น c5_b0_t0 → OK | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-MOCK-1.gif) |
| TC-MOCK-2 | ส่วนต่อท้ายและค่าเกิน 999 → WARN · OK | ผ่าน | ผ่าน | ผ่าน | 2.9s | [GIF](../evidence/gif/TC-MOCK-2.gif) |
| TC-PRI-1 | c2_b0_t8_s319 → INVALID | ผ่าน | ผ่าน | ผ่าน | 2.8s | [GIF](../evidence/gif/TC-PRI-1.gif) |
| TC-PRI-2 | ชน R3+R2 · R1+R2 · R1+R2+R3 | ผ่าน | ผ่าน | ผ่าน | 3.1s | [GIF](../evidence/gif/TC-PRI-2.gif) |
| TC-R1-1 | c15_b0_t0 → OK | ผ่าน | ผ่าน | ผ่าน | 2.9s | [GIF](../evidence/gif/TC-R1-1.gif) |
| TC-R1-2 | c16_b0_t0 → WARN | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R1-2.gif) |
| TC-R1-3 | c17_b0_t0 → WARN | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R1-3.gif) |
| TC-R1-4 | c30_b0_t0 → WARN | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R1-4.gif) |
| TC-R1-5 | c31_b0_t0 → ALERT | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R1-5.gif) |
| TC-R1-6 | c32_b0_t0 → ALERT | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R1-6.gif) |
| TC-R2-1 | c7_b3_t0 → OK | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R2-1.gif) |
| TC-R2-2 | c6_b4_t0 → OK | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R2-2.gif) |
| TC-R2-3 | c5_b5_t0 → WARN | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R2-3.gif) |
| TC-R2-4 | T=0 และ T=1 → OK · WARN | ผ่าน | ผ่าน | ผ่าน | 2.9s | [GIF](../evidence/gif/TC-R2-4.gif) |
| TC-R3-1 | c9_b0_t7 → WARN | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R3-1.gif) |
| TC-R3-2 | c8_b0_t8 → ALERT | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R3-2.gif) |
| TC-R3-3 | c7_b0_t9 → ALERT | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R3-3.gif) |
| TC-R4-1 | 640×319 → INVALID | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R4-1.gif) |
| TC-R4-2 | 640×320 → OK | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R4-2.gif) |
| TC-R4-3 | 640×321 → OK | ผ่าน | ผ่าน | ผ่าน | 2.7s | [GIF](../evidence/gif/TC-R4-3.gif) |
| TC-R4-4 | ภาพแนวตั้งและ PNG: INVALID · OK · INVALID | ผ่าน | ผ่าน | ผ่าน | 1.1s | [GIF](../evidence/gif/TC-R4-4.gif) |
| TC-RES-1 | results 301 rows · newest first · complete data · reviewer filter | ผ่าน | ผ่าน | ผ่าน | 32.6s | [GIF](../evidence/gif/TC-RES-1.gif) |
| TC-SEC-1 | NGINX ตรวจ Authorization: Bearer · X-Request-Id/X-Upstream ตรงกับล็อกและแถวผล | ผ่าน | ผ่าน | ผ่าน | 2.8s | [GIF](../evidence/gif/TC-SEC-1.gif) |
| TC-TEL-1 | /telemetry นับคิวปกติสด · อัปเดตเอง · ชื่อ upstream ตรง X-Upstream | ผ่าน | ผ่าน | ผ่าน | 5.8s | [GIF](../evidence/gif/TC-TEL-1.gif) |

### รายละเอียดข้อไม่ผ่าน

**TC-G2-1 — เว็บผิด (ความรุนแรงสูง).** ไฟล์ `c5_b0_t0_sz5242880.jpg` ขนาด 5,242,880 ไบต์ถูกหน้าเว็บรับ แต่ผลสุดท้ายเป็น `ERROR` แทน `OK`; Playwright เห็นค่าไม่ตรงกับแผนและการตรวจซ้ำหลังรอบหลักด้วย `GET /api/items` พบ `status=ERROR`, `attempts=3`, `lastError=HTTP 413`. หลักฐานซ้ำจาก T07 ใน [NOTES-B.md](e2e/NOTES-B.md): ไฟล์ 5,242,879 และ 5,242,880 ไบต์ถูก NGINX ปฏิเสธ 413 และมี log `upstream=-`; แผนกำหนดให้ไฟล์ไม่เกิน 5 MB ที่รับแล้วประมวลผลได้. ไม่ใช่ assertion ผิด. **ทางเลี่ยง:** ส่งภาพที่เล็กกว่าช่วงที่ NGINX ตอบ 413 จนกว่าจะแก้การตั้งค่า NGINX mock.

**TC-AI-3 — เว็บผิด (ความรุนแรงกลาง).** assertion ของแผนถูกต้อง: log ต้องมี `hw-2a-test01`. ตรวจอย่างอิสระจาก raw output และ log ที่จับคู่ด้วย request ID พบ 540/540 รายการมี status 200, `error=null`, raw tag `hw-2a-test01`, upstream ครบสองตัว และ request ID อยู่ใน log; แต่ tag ใน log ทั้ง 540 บรรทัดเป็น `hw-2a-<nonce6>`. ตรงกับ [NOTES-C.md](e2e/NOTES-C.md) และข้อค้นพบ T08 บนกระดานกลาง; raw evidence: `test/evidence/ai/loadgen_raw.jsonl`. **ทางเลี่ยง:** ใช้ request ID จับคู่ status/upstream ใน access log แล้วตรวจ tag จาก raw output ซึ่งเก็บค่าที่ส่งจริง.

ไม่พบข้อที่ล้มเพราะสคริปต์ผิด จึงไม่มีการแก้สคริปต์หรือรันแก้ทั้งชุด.

## ขนาด GIF

สร้าง GIF ครบ 48/48; ทุกไฟล์กว้าง 960 px, ยาวไม่เกิน 20 วินาที และเล็กกว่า 3,000,000 ไบต์. TC-RES-1 ใช้ตัวแปลงปกติไม่ผ่านเพดานเมื่อถึง 4 fps; ลดเป็น 2 fps/16 สี ได้ 967,333 ไบต์, 17.0 วินาที.

| TC | ขนาด (bytes) | เวลา (วินาที) | กว้าง (px) |
|---|---:|---:|---:|
| TC-AI-1 | 2,093,378 | 2.7 | 960 |
| TC-AI-2 | 2,520,812 | 2.7 | 960 |
| TC-AI-3 | 1,501,236 | 15.5 | 960 |
| TC-AI-4 | 1,382,402 | 3.0 | 960 |
| TC-AI-5 | 1,627,692 | 1.4 | 960 |
| TC-FO-1 | 2,763,906 | 19.0 | 960 |
| TC-G1-1 | 1,894,393 | 6.0 | 960 |
| TC-G10-1 | 2,635,696 | 16.2 | 960 |
| TC-G11-1 | 2,757,406 | 11.0 | 960 |
| TC-G12-1 | 708,578 | 6.2 | 960 |
| TC-G12-2 | 784,677 | 7.4 | 960 |
| TC-G2-1 | 775,154 | 3.3 | 960 |
| TC-G2-2 | 435,818 | 2.0 | 960 |
| TC-G3-1 | 1,092,780 | 3.3 | 960 |
| TC-G4-1 | 2,576,568 | 5.9 | 960 |
| TC-G5-1 | 1,118,840 | 5.0 | 960 |
| TC-G6-1 | 784,837 | 3.2 | 960 |
| TC-G6-2 | 904,630 | 3.5 | 960 |
| TC-G8-1 | 1,253,263 | 5.0 | 960 |
| TC-G9-1 | 2,750,651 | 10.7 | 960 |
| TC-G9-2 | 2,959,518 | 12.2 | 960 |
| TC-LB-1 | 1,852,191 | 5.7 | 960 |
| TC-LOGIN-1 | 1,009,011 | 3.0 | 960 |
| TC-LOGIN-2 | 356,486 | 2.1 | 960 |
| TC-MOCK-1 | 687,283 | 4.6 | 960 |
| TC-MOCK-2 | 770,937 | 3.8 | 960 |
| TC-PRI-1 | 755,406 | 4.6 | 960 |
| TC-PRI-2 | 903,787 | 4.9 | 960 |
| TC-R1-1 | 682,361 | 4.6 | 960 |
| TC-R1-2 | 667,820 | 4.4 | 960 |
| TC-R1-3 | 723,065 | 4.5 | 960 |
| TC-R1-4 | 711,253 | 4.5 | 960 |
| TC-R1-5 | 637,602 | 4.4 | 960 |
| TC-R1-6 | 724,940 | 4.5 | 960 |
| TC-R2-1 | 620,628 | 4.4 | 960 |
| TC-R2-2 | 695,433 | 4.5 | 960 |
| TC-R2-3 | 685,923 | 4.6 | 960 |
| TC-R2-4 | 784,624 | 3.8 | 960 |
| TC-R3-1 | 718,027 | 4.5 | 960 |
| TC-R3-2 | 687,370 | 4.5 | 960 |
| TC-R3-3 | 592,308 | 4.4 | 960 |
| TC-R4-1 | 734,968 | 4.6 | 960 |
| TC-R4-2 | 620,861 | 4.4 | 960 |
| TC-R4-3 | 699,988 | 4.5 | 960 |
| TC-R4-4 | 641,874 | 2.0 | 960 |
| TC-RES-1 | 967,333 | 17.0 | 960 |
| TC-SEC-1 | 874,327 | 3.6 | 960 |
| TC-TEL-1 | 1,063,065 | 8.3 | 960 |
| **รวม 48 ไฟล์** | **56,191,106** | — | — |

## ประเมิน Exit Criteria

| เกณฑ์ | ผลจริง | สถานะ |
|---|---|---|
| EC-1 | Must ผ่าน 44/46 ในแต่ละรอบ; ข้อไม่ผ่าน 2 ข้อจัดเป็นเว็บผิดและมีหลักฐาน/ทางเลี่ยงในรายงานนี้ | ผ่านตามทางเลือกของเกณฑ์ |
| EC-2 | 46/48 = 95.83% ผ่านในแต่ละรอบ | ผ่าน |
| EC-3 | ข้อบกพร่องค้าง: สูง 1 (TC-G2-1), กลาง 1 (TC-AI-3); เกณฑ์กำหนดสูง 0 | **ไม่ผ่าน** |
| EC-4 | TC-LB-1 จบใน 4.183s · 4.232s · 4.187s (ทั้งสามรอบ ≤60s) | ผ่าน |
| EC-5 | GIF 48/48; ใหญ่สุด 2,959,518 bytes; นานสุด 19.0s; รวม 56,191,106 bytes (≤90,000,000) | ผ่าน |
| EC-6 | ผลทั้ง 48 TC เหมือนกันทั้ง 3 รอบ; ไม่คงที่ 0 ข้อ, กลุ่ม A 0 ข้อ | ผ่าน |
| EC-7 | FR-01…FR-12 และ FR-14…FR-16, BR 16/16 และ TC ขั้นต่ำ 17/17 มี TC ที่รันจริง; ทั้ง 48 TC รันครบทุกครั้ง | ผ่าน |
| EC-7b | FR-13 ชุด `BUG_MODE=1` เป็นงาน D5; ยังไม่รันใน D4 | รอ D5 |
| EC-8 | เวลารอบ 4.01 · 4.10 · 4.03 นาที; หลังจบ upstream `mock-ai-0/1` เป็น `up`; ส่ง `dispatcher paused=false` ได้ 200 | ผ่าน |
| EC-9 | ต้องรัน D5 บน `BUG_MODE=1` และจับได้ ≥3 กติกา | รอ D5 |

## รายการข้อบกพร่องและข้อจำกัด

1. **TC-G2-1 · สูง · ค้าง:** NGINX mock ตอบ 413 กับภาพที่เว็บรับและแผนอนุญาต ทำให้ผลเป็น ERROR หลังลองครบ 3 ครั้ง. หลักฐานเพิ่มใน NOTES-B และ API response ที่ระบุด้านบน.
2. **TC-AI-3 · กลาง · ค้าง:** NGINX access log เขียน tag placeholder แทน tag จากคำขอ แม้คำขอผ่านและ request ID/upstream ตรง. หลักฐานใน NOTES-C/T08 และ raw output.
3. **FR-07 ประวัติ override:** ตามแผน TC-G8-1 ตรวจแล้วไม่พบช่องทางที่ผู้ใช้เห็นสำหรับประวัติผู้แก้/เวลา/เหตุผลและสถานะก่อน-หลังใน UI หรือ `/api/items`; บันทึกเป็นข้อจำกัดที่ตรวจไม่ได้ ไม่อ้างว่าครอบคลุมประวัติครบ.

## ไฟล์หลักฐานและ log

- รอบหลัก: `test/e2e/results/results.json` · `test/e2e/results/run.log`
- repeat-2: `test/e2e/results/repeat-2.json` · `test/e2e/results/repeat-2.log`
- repeat-3: `test/e2e/results/repeat-3.json` · `test/e2e/results/repeat-3.log`
- GIF: `evidence/gif/TC-*.gif` 48 ไฟล์
- การยืนยันบั๊ก: [NOTES-B.md](e2e/NOTES-B.md) · [NOTES-C.md](e2e/NOTES-C.md) · `test/evidence/ai/loadgen_raw.jsonl`
