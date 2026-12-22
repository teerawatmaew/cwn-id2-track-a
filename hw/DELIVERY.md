# DELIVERY · RoadCount (ข้อ 1 · แทร็ก A)

> **สถานะเอกสาร: ฉบับส่งมอบ (2026-12-22)** · ครบทุกระยะ A · B · D · M · C · E · ผลบน GPU จากเครื่องเช่าจริง (instance `67088063` · 2× RTX 3090 · 21 ธ.ค. 2569) · tag `hw-final`

## 1. สรุปผู้บริหาร

- **เว็บโหมดจำลองพร้อมส่งมอบ:** ทดสอบอัตโนมัติด้วย Playwright 48 Test Case ผ่านครบ 48/48 และรันซ้ำอีก 2 รอบก็ผ่านครบ · ผ่านเกณฑ์ออก (Exit Criteria) ของแผนทดสอบทุกข้อ · มี GIF ทุก Test Case
- **ชุดทดสอบจับบั๊กที่ฝังไว้ได้ครบ:** เปิดโหมดบั๊กแล้วชุดทดสอบเดิมจับได้ 3 จาก 3 บั๊ก (R2 (สัดส่วนรถใหญ่ 40% พอดี) · R3 (รถบรรทุก 8 คัน) · G6 (คิวรายการที่ 200)) โดยบันทึกผลก่อนเปิดเฉลย
- **ข้อบกพร่องที่พบระหว่างทดสอบแก้ครบแล้ว:** 6 เรื่อง (หัวข้อ 4) · ไม่มีข้อบกพร่องค้าง
- **ส่วน GPU ทำครบบนเครื่องเช่าจริง:** เทรน YOLO11s 17.5 นาที (mAP50 0.787) · ระบบ 2 GPU ผ่าน NGINX รับได้ **192 ผู้ใช้พร้อมกัน** ที่ p95 490 ms ไม่มี error · Failover หยุด GPU 1 กลางโหลด 96 ผู้ใช้ **error 0** · ผลทุกไฟล์ใน `results/` ตรงกับ heartbeat (sha256) · ค่าใช้จ่ายรวม **$0.449**
- **ยังไม่ถึงเป้าความแม่น:** `status_agreement` บน validation 66.8 (เป้า ≥ 75.0) แม้ดีกว่า Baseline +19.0 จุด (เป้า ≥ 5.0 ผ่าน) · สาเหตุหลักคือโมเดลมองข้ามรถเก๋งจน R2 ให้ `WARN` เกินจริง ([COMPARE.md](results/train/COMPARE.md))

## 2. สถานะตามระยะ

| ระยะ | สถานะ | หลักฐาน |
|---|---|---|
| A · Requirement และ Design | เสร็จ | [docs/](docs/) |
| B · Planning และ Build (ทีม AI หลายบัญชี) | เสร็จ | [plan/](plan/) · [agent-team/](agent-team/) · [app/](app/) |
| M · เทรนโมเดล | เสร็จ (YOLO11s 50 epoch · เลือก epoch 34) | [results/train/](results/train/) · Release `hw-final` (`best.pt`) |
| C · Deploy และวัดผลบน GPU | เสร็จ (C1 E2E · ชุดวัดผลลับ · ความจุ 3 แบบ · Failover) | [results/quality/](results/quality/) · [results/serving/](results/serving/) · [results/deploy/E2E.md](results/deploy/E2E.md) · `evidence/gif/gpu-*.gif` |
| D · Verification (โหมดจำลอง) | เสร็จ (3 รอบ) | [test/](test/) · [evidence/gif/](evidence/gif/) |
| E · ปิดงาน | เสร็จ (ลบเครื่อง · วิดีโอย้อนตรวจ · บิล · ตรวจตัวเองก่อนส่ง · ไฟล์นี้) | [results/cost.md](results/cost.md) · branch `evidence-live` · [selfcheck.txt](results/answers/E-run/selfcheck.txt) |

## 3. ตาราง User Story → Requirement → Test Case → ผล

User Story 20 เรื่อง (Must 18) · Requirement จาก [REQUIREMENTS.md หัวข้อ 4](docs/REQUIREMENTS.md) · Test Case จากตาราง Traceability ใน [TEST-PLAN.md](test/TEST-PLAN.md) · ผลจาก [results.json](test/e2e/results/results.json) · [repeat-2.json](test/e2e/results/repeat-2.json) · [repeat-3.json](test/e2e/results/repeat-3.json) (สร้างตารางด้วยสคริปต์ [make_trace.py](results/answers/E-run/make_trace.py))

| User Story | ระดับ | Requirement (FR · BR · NFR) | Test Case (โหมดจำลอง) | ผล (รอบหลัก + รันซ้ำ 2 รอบ) | ผลบน GPU (ระยะ M/C · เครื่องเช่าจริง) |
|---|---|---|---|---|---|
| US-01 เข้าสู่ระบบตามบทบาทและเขต | Must | FR-01 FR-10 · G12 · NFR-05 NFR-08 | TC-TEL-1 · TC-LOGIN-1 · TC-LOGIN-2 · TC-G12-1 · TC-G12-2 · TC-G9-1 · TC-RES-1 | ผ่าน 7/7 ทั้ง 3 การรัน | — |
| US-02 ส่งภาพเป็นชุด 1–30 | Must | FR-02 FR-03 · G1 · NFR-04 | TC-G1-1 · TC-G2-1 · TC-G2-2 · TC-G3-1 · TC-G6-1 · TC-G6-2 | ผ่าน 6/6 ทั้ง 3 การรัน | — |
| US-03 ตรวจชนิดและขนาดไฟล์ | Must | FR-02 · G2 · NFR-05 | TC-R4-4 · TC-G1-1 · TC-G2-1 · TC-G2-2 · TC-G3-1 · TC-G6-1 · TC-G6-2 | ผ่าน 7/7 ทั้ง 3 การรัน | — |
| US-04 ติ๊กงานด่วน ≤ 5 | Must | FR-02 FR-03 · G3 · NFR-06 | TC-G1-1 · TC-G2-1 · TC-G2-2 · TC-G3-1 · TC-G6-1 · TC-G6-2 | ผ่าน 6/6 ทั้ง 3 การรัน | — |
| US-05 ด่วนก่อนแบบ 4 : 1 | Must | FR-03 FR-04 · G4 · NFR-06 | TC-G4-1 · TC-G5-1 · TC-LB-1 · TC-FO-1 · TC-SEC-1 | ผ่าน 5/5 ทั้ง 3 การรัน | — |
| US-06 คิวเต็ม 429 + Retry-After | Must | FR-02 FR-03 · G6 · NFR-06 | TC-G1-1 · TC-G2-1 · TC-G2-2 · TC-G3-1 · TC-G6-1 · TC-G6-2 · TC-TEL-1 | ผ่าน 7/7 ทั้ง 3 การรัน | — |
| US-07 นับรถ 3 ชนิด + ความหนาแน่น | Must | FR-05 FR-14 FR-15 · R1 · NFR-02 | TC-R1-1 · TC-R1-2 · TC-R1-3 · TC-R1-4 · TC-R1-5 · TC-R1-6 · TC-R2-4 · TC-PRI-2 · TC-MOCK-1 · TC-MOCK-2 · TC-LB-1 · TC-AI-1 · TC-AI-2 · TC-AI-3 · TC-AI-4 | ผ่าน 15/15 ทั้ง 3 การรัน | เทรนแล้ว mAP50 0.787 · ชุดวัดผลลับ 200/200 ผ่าน NGINX · C1 ส่ง 10 รายการผ่านเว็บโหมด GPU ครบ ([E2E.md](results/deploy/E2E.md)) |
| US-08 สัดส่วนรถใหญ่ > 40% | Must | FR-05 · R2 · NFR-02 | TC-R2-1 · TC-R2-2 · TC-R2-3 · TC-R2-4 · TC-PRI-2 · TC-AI-1 | ผ่าน 6/6 ทั้ง 3 การรัน | validation `status_agreement` 66.8 (Baseline 47.8) · ภาพที่ผิดส่วนใหญ่ R2 ให้ `WARN` เกินจริงเพราะนับรถเก๋งไม่ครบ |
| US-09 รถบรรทุก ≥ 8 | Must | FR-05 · R3 · NFR-02 | TC-R3-1 · TC-R3-2 · TC-R3-3 · TC-PRI-1 · TC-PRI-2 · TC-AI-1 | ผ่าน 6/6 ทั้ง 3 การรัน | `wape_truck` 22.5 (Baseline 83.6) บน validation |
| US-10 ภาพเล็กเกิน + ลำดับสถานะ | Must | FR-03 FR-05 · R4, G7 · NFR-08 | TC-R3-1 · TC-R4-1 · TC-R4-2 · TC-R4-3 · TC-R4-4 · TC-PRI-1 · TC-PRI-2 · TC-AI-1 | ผ่าน 8/8 ทั้ง 3 การรัน | — |
| US-11 ดูผลเขตตัวเอง | Must | FR-06 FR-10 · G12 · NFR-08 | TC-G3-1 · TC-G4-1 · TC-TEL-1 · TC-LOGIN-1 · TC-LOGIN-2 · TC-G12-1 · TC-G12-2 · TC-G9-1 · TC-RES-1 | ผ่าน 9/9 ทั้ง 3 การรัน | — |
| US-12 ดูทุกเขต + กรองปัญหา | Should | FR-06 · G12 · NFR-08 | TC-G3-1 · TC-G4-1 · TC-TEL-1 · TC-LOGIN-1 · TC-LOGIN-2 · TC-G12-1 · TC-G12-2 · TC-G9-1 · TC-RES-1 | ผ่าน 9/9 ทั้ง 3 การรัน | — |
| US-13 แก้สถานะพร้อมเหตุผล | Must | FR-07 FR-10 · G8, G12 · NFR-06 | TC-LOGIN-2 · TC-G12-1 · TC-G12-2 · TC-G8-1 · TC-G9-2 | ผ่าน 5/5 ทั้ง 3 การรัน | — |
| US-14 รายงานอัตราปกติรายวัน | Must | FR-08 · G9, G12 · NFR-06 | TC-G9-1 · TC-G9-2 · TC-G10-1 · TC-G11-1 | ผ่าน 4/4 ทั้ง 3 การรัน | — |
| US-15 สีแดง < 70.0 | Must | FR-08 · G10 · NFR-08 | TC-G9-1 · TC-G9-2 · TC-G10-1 · TC-G11-1 | ผ่าน 4/4 ทั้ง 3 การรัน | — |
| US-16 ดาวน์โหลด CSV | Must | FR-08 · G11 · NFR-08 | TC-G9-1 · TC-G9-2 · TC-G10-1 · TC-G11-1 | ผ่าน 4/4 ทั้ง 3 การรัน | — |
| US-17 หน้า `/telemetry` | Must | FR-09 FR-10 · G12 · NFR-03 | TC-G6-1 · TC-TEL-1 · TC-LB-1 · TC-FO-1 · TC-LOGIN-1 · TC-LOGIN-2 · TC-G12-1 · TC-G12-2 · TC-G9-1 · TC-RES-1 | ผ่าน 10/10 ทั้ง 3 การรัน | `gpu-failover.gif`: 8202–8204 เป็น `down` · 8201 ยัง `up` ในคลิป (เหตุผลใน [SERVING.md](results/serving/SERVING.md) หัวข้อ 4) |
| US-18 2 GPU + Failover + ลองซ้ำ + API key | Must | FR-04 FR-12 FR-15 · G5 · NFR-03 NFR-05 | TC-G4-1 · TC-G5-1 · TC-LB-1 · TC-FO-1 · TC-SEC-1 · TC-AI-1 · TC-AI-2 · TC-AI-3 | ผ่าน 8/8 ทั้ง 3 การรัน | c3 2 GPU 8 process · Failover 96 ผู้ใช้ error 0 / 0 / 0 · `pass` true |
| US-19 p95 ≤ 500 ms | Should | FR-15 · — · NFR-01 | TC-LB-1 · TC-AI-1 · TC-AI-2 · TC-AI-3 | ผ่าน 4/4 ทั้ง 3 การรัน | c3 ความจุ 192 ผู้ใช้ · p95 490 ms · error 0% · **ผ่าน** |
| US-20 ความแม่นของโมเดล | Must | FR-14 FR-15 FR-16 · R1–R3 · NFR-02 NFR-07 | TC-R1-1 · TC-R1-2 · TC-R1-3 · TC-R1-4 · TC-R1-5 · TC-R1-6 · TC-R2-1 · TC-R2-2 · TC-R2-3 · TC-R2-4 · TC-R3-1 · TC-R3-2 · TC-R3-3 · TC-PRI-1 · TC-PRI-2 · TC-MOCK-1 · TC-MOCK-2 · TC-LB-1 · TC-AI-1 · TC-AI-2 · TC-AI-3 · TC-AI-4 · TC-AI-5 | ผ่าน 23/23 ทั้ง 3 การรัน | **ยังไม่ถึงเป้า:** `status_agreement` 66.8 < 75.0 · ดีกว่า Baseline +19.0 (≥ 5.0 ผ่าน) |

หมายเหตุ: Test Case ของเรื่องที่ต้องใช้ GPU ตรวจส่วนที่รันได้ในโหมดจำลอง (กติกาสถานะ · ตัวคำนวณตัวชี้วัด · สคริปต์ยิงโหลด) · ผลบนเครื่องจริงอยู่ในคอลัมน์สุดท้ายและหัวข้อ 6

## 4. ข้อบกพร่องที่พบและการแก้

| ช่วง | อาการ | สาเหตุ | การแก้ |
|---|---|---|---|
| ก่อนทดสอบ | API ล้างข้อมูลทดสอบ (`/api/test/reset`) ล้ม 9 ใน 10 ครั้ง | ล็อกฐานข้อมูลคนละลำดับกับตัวจ่ายงาน (deadlock) | แก้ลำดับล็อก · 30/30 ครั้งสำเร็จ |
| รอบ 1 | ไฟล์ขนาดเกือบ 5 MB จบที่ ERROR (TC-G2-1) | NGINX หน้า AI โหมดจำลองจำกัดขนาดคำขอ 1 MB | ตั้ง 6 MB เท่าฝั่ง GPU |
| รอบ 1 | tag ในล็อก NGINX ไม่ตรงที่แผนคาด (TC-AI-3) | แผนคาดผิด (tag คือป้ายเครื่อง ไม่ใช่ค่าต่อคำขอ) และ tag ถูกเขียนตายตัว | อ่านจาก `STUDENT_TAG` · ปรับผลที่คาดของ TC |
| รอบ 1 | ผลการแก้สถานะไม่บอกผู้แก้และเวลา (TC-G8-1) | ข้อมูลเก็บในตารางแต่ไม่ส่งออก (G8) | ส่ง `editedBy` `editedAt` ในผลตอบ |
| รอบ 2 | TC-FO-1 ล้มบางครั้ง | สคริปต์ตรวจการกระจายงานด้วยภาพแค่ 2 ใบ ผลขึ้นกับจังหวะ | แก้สคริปต์ส่ง 10 ภาพ · ผ่าน 5/5 |
| รอบ 3 | GIF 3 ไฟล์ต่ำกว่า 10 fps | เครื่องมือลด fps เพื่อให้ไฟล์เล็กกว่า 3 MB | คง 10 fps แล้วลดสี/เร่งความเร็วแทน |

ผลแต่ละรอบ: [TEST-REPORT.md](test/TEST-REPORT.md) · รอบก่อนหน้าใน [test/evidence/](test/evidence/) · run ของทีมทดสอบ: รอบ 1 `roadcount-test-20261212-114146` · รอบ 2 `roadcount-test2-20261212-133255` · รอบ 3 `roadcount-test3-20261212-142528`

## 5. ผลทดสอบเว็บโหมดจำลอง

- 48/48 ผ่าน ทั้งรอบหลักและรันซ้ำ 2 รอบ · TC ระดับ Must 46/46
- GIF: 48 ไฟล์ · 10 fps · กว้าง 960 px · ใหญ่สุด 2,939,297 ไบต์ · ยาวสุด 19.0 วินาที · รวม 58,412,131 ไบต์
- ล่าบั๊ก ([BUG-HUNT.md](test/BUG-HUNT.md)): TC ที่ผ่านโหมดปกติแต่ไม่ผ่านโหมดบั๊ก TC-R2-2 · TC-R3-2 · TC-PRI-2 · TC-G6-1 · TC-G6-2 → จับได้ 3 จาก 3
- แผนทดสอบผ่านการตรวจไขว้ต่างค่าย ([PLAN-REVIEW.md](test/PLAN-REVIEW.md)) · ข้อค้นพบแก้ครบ

## 6. ผล Serving และคุณภาพโมเดล

เครื่องเช่า Vast.ai instance `67088063` · 2× RTX 3090 · 2026-12-21 07:24–08:34Z · ผลรายละเอียด: [SERVING.md](results/serving/SERVING.md) · [COMPARE.md](results/train/COMPARE.md) · [cost.md](results/cost.md)

| เรื่อง | เป้าหมาย | ผลจริง | ผล |
|---|---|---|---|
| Serving SLO | p95 ของ `latency_ms` ≤ 500 ms · error rate < 1% | ความจุ c1 **16** · c2 **32** · c3 **192** ผู้ใช้ (p95 ที่ความจุ 397 · 351 · 490 ms) · error 0% ทุกขั้น | ผ่าน |
| Failover | หยุดกลุ่ม GPU 1 ระหว่างยิงโหลด แล้วระบบยังตอบได้ | 96 ผู้ใช้ · error [0,30) 0 · [30,40) 0 · [40,90) 0 · `pass` true | ผ่าน |
| คุณภาพโมเดล | `status_agreement` ≥ 75.0 · ดีกว่า Baseline ≥ 5.0 จุด | validation 66.8 vs Baseline 47.8 (+19.0) · ชุดวัดผลลับ 200 รายการส่งครบทั้ง 2 โมเดล (ผู้สอนเป็นผู้คิดคะแนน) | ไม่ถึงเป้า 75.0 · ส่วนต่างผ่าน |
| End-to-end ผ่านเว็บ (C1) | 10 รายการแรกของ `ORDER` ได้ผลผ่าน NGINX ทั้ง 2 GPU | 10/10 · พบ `request_id` ในล็อก NGINX ครบ · ตอบจากทั้ง GPU 0 และ GPU 1 | ผ่าน |

หมายเหตุไฟล์: `results/serving/loadgen_raw.jsonl` ขนาด 116 MB เกินขีดจำกัดไฟล์ 100 MB ของ GitHub จึง commit เป็น `loadgen_raw.jsonl.gz` (gzip ของไฟล์เดิม) · คลายแล้ว sha256 = `8306e0dd…6db4` ตรงกับค่าล่าสุดใน `heartbeat.jsonl`

## 7. สิ่งที่ยังไม่ผ่านหรือยังไม่ได้ทำ

- **ความแม่นของโมเดล (US-20):** `status_agreement` 66.8 ต่ำกว่าเป้า 75.0 · สาเหตุและ `id` ที่ผิดจริงอยู่ใน [COMPARE.md](results/train/COMPARE.md) หัวข้อ 2 · ทางแก้ที่คาดว่าช่วย: เพิ่มภาพถนนเปียกฝน/กลางคืนในชุดเทรน หรือลด `conf_threshold` เฉพาะคลาส `car`
- **`gpu-failover.gif`:** แถว 8201 ยังแสดง `up` ช่วงท้ายคลิป เพราะเว็บตัดสิน `down` จากงานของเว็บที่ล้มหรือเงียบเกิน 30 วินาที (ข้อมูลดิบยืนยันว่าหยุดจริง · ไม่รัน failover ซ้ำเพราะผู้ตรวจใช้ run แรก)
- หน้า `/telemetry` แสดงชื่อ upstream เป็น `mock-ai-0` / `mock-ai-1` ในโหมดจำลอง (โหมด GPU แสดงพอร์ตจริงแล้ว) · ไม่กระทบชุดตรวจ V15
- E2: ผู้สอนยกเลิก `hw_checker precheck` (15 ธ.ค. 2569) · ตรวจตัวเองตามรายการ "ตรวจตัวเองก่อนส่ง" ครบแล้ว (22 ธ.ค.): sha256 ของ `results/` ตรง heartbeat 26/26 (+ `loadgen_raw` ผ่าน .gz) · predictions 200 บรรทัดเท่า manifest ไม่มี `id` ซ้ำ · `request_id` 400/400 อยู่ใน `nginx_access.log` · asset ของ Release ตรง `model-card.json` · ไฟล์ปิดงานใน `evidence-live` ครบ · ไม่มี key/token ใน repo (gitleaks)

## 8. ข้อสรุปการส่งมอบตาม Exit Criteria

| เกณฑ์ (จาก TEST-PLAN.md) | ผลจริง | ผล |
|---|---|---|
| EC-1 TC ระดับ Must ผ่าน 100% | 46/46 | ผ่าน |
| EC-2 TC ทั้งหมดผ่าน ≥ 95% | 48/48 = 100% ทั้ง 3 การรัน | ผ่าน |
| EC-3 ข้อบกพร่องรุนแรงสูงค้าง = 0 · กลาง ≤ 2 | สูง 0 · กลาง 0 (แก้ครบทุกข้อ) | ผ่าน |
| EC-4 ชุด 30 รายการเสร็จ ≤ 60 วินาที ทุกรอบ | TC-LB-1: 4.2 · 4.2 · 4.2 วินาที | ผ่าน |
| EC-5 GIF ครบทุก TC ใต้เพดาน | 48/48 · ใหญ่สุด 2,939,297 ไบต์ · ยาวสุด 19.0 วินาที | ผ่าน |
| EC-6 รัน 3 รอบ TC ไม่คงที่ ≤ 2 | รอบ 3: 0 ข้อ (TC-FO-1 พบในรอบ 2 และแก้แล้ว) | ผ่าน |
| EC-7 ทุก FR (ยกเว้น FR-13) และ BR มี TC ที่รันจริง | FR 15/15 · BR 16/16 · TC ขั้นต่ำ 17/17 | ผ่าน |
| EC-7b · EC-9 โหมดบั๊กล้ม ≥ 3 กติกา | 3 กติกา (R2 · R3 · G6) = จับได้ 3 จาก 3 เมื่อเทียบเฉลย | ผ่าน |
| EC-8 รันทั้งชุด ≤ 30 นาที และคืนสภาพระบบ | ประมาณ 4 นาทีต่อรอบ · คืน mock-ai-1 และ Dispatcher ทุกครั้ง | ผ่าน |

**ข้อสรุป:** เว็บ (โหมดจำลองและโหมด GPU) · Serving และ Failover บน 2 GPU **ส่งมอบได้** เพราะผ่าน Exit Criteria ของแผนทดสอบครบ ผ่าน SLO ที่ความจุ 192 ผู้ใช้ และ Failover ไม่มี error · **ส่งมอบได้แบบมีเงื่อนไข** สำหรับความแม่นของโมเดล (US-20 ระดับ Must) เพราะ `status_agreement` 66.8 ยังต่ำกว่าเป้า 75.0 · ควรเทรนรอบถัดไปตามทางแก้ในหัวข้อ 7 ก่อนใช้นับรถจริงในภาพถนนเปียก
