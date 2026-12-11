# Software Requirements Specification · RoadCount (โจทย์ 1 · แทร็ก A)

**ระบบ:** RoadCount — นับรถยนต์ รถบัส รถบรรทุกจากภาพกล้องตามแยก แล้วตัดสินระดับความหนาแน่น
**แทร็ก:** A · YOLO11s Fine-tune · FastAPI Micro-batching · NGINX `least_conn` + Passive Failover
**เลขผู้สอบ:** 2 · **Nonce:** `<เติมวัน T0>` · **SEED:** `<คำนวณจาก nonce>` · **ป้ายเครื่อง (`tag`):** `hw-2a-<nonce6>`
**อ้างอิง:** [USER-STORIES.md](USER-STORIES.md) · [problems/01_roadcount.md](https://github.com/Tuchsanai/Teaching_CWN2026/blob/main/05_Final_Homework/problems/01_roadcount.md) · [README.md โจทย์กลาง](https://github.com/Tuchsanai/Teaching_CWN2026/blob/main/05_Final_Homework/README.md)

นิยามที่ใช้ทั้งเอกสาร

- `T = car + bus + truck` (จำนวนรถรวมในภาพ) · `H = bus + truck` (จำนวนรถใหญ่)
- `S = min(width, height)` ของ **ไฟล์ภาพจริง** (อ่านจาก header ของ JPG/PNG ทุกโหมด)
- ค่าขอบที่เป็นร้อยละหรือทศนิยมเทียบด้วยจำนวนเต็มเสมอ (เช่น `H × 100 > 40 × T`)
- ความยาวข้อความนับเป็น Unicode code point หลัง `trim()`

---

## 1. Functional Requirements (FR)

| รหัส | ชื่อ | รายละเอียด |
|---|---|---|
| **FR-01** | เข้าสู่ระบบ | หน้า `/login` + API `POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/auth/me` · session cookie `HttpOnly` `SameSite=Lax` · รหัสผิดแสดง `login-error` · หลังล็อกอินพาไปหน้าหลักของบทบาท |
| **FR-02** | ส่งภาพเป็นชุด | `/submit` + `POST /api/submit` (multipart: `files[]`, `urgent`) · ตรวจ G1 · G2 · G3 · G6 ครบทั้งชุดก่อนบันทึก (atomic) · ผิดข้อใดปฏิเสธทั้งชุด ไม่บันทึกแถวใด แสดงเหตุผลใน `submit-error` · G6 ตอบ HTTP 429 + `Retry-After` |
| **FR-03** | Outbox ใน PostgreSQL | ชุดที่ผ่านบันทึก 1 แถวต่อ 1 ภาพในตาราง `items` สถานะ `QUEUED` · `attempts = 0` · `seq = NULL` · `urgent` · `unit` ของผู้ส่ง · `submit_date` ตาม Asia/Bangkok · เก็บ `image_w` `image_h` ที่อ่านจากไฟล์จริงตอนรับ |
| **FR-04** | Dispatcher | หยิบรายการด้วย `FOR UPDATE SKIP LOCKED` ตาม G4 · กำหนด `seq` ครั้งแรกที่หยิบ · ส่ง `POST /v1/detect` ไป `AI_BASE_URL` พร้อม `Authorization: Bearer <AI_API_KEY>` · เก็บ `X-Request-Id` และ `X-Upstream` ตามที่ได้รับ · ลองซ้ำตาม G5 |
| **FR-05** | ตัวคิดสถานะ | โมดูลเดียว `web/lib/rules.ts` คิด R1–R4 + G7 จาก `answer` (`car` `bus` `truck`) และ `S` · ใช้โค้ดชุดเดียวทั้งโหมดจำลองและโหมด GPU · ฝั่งโมเดลไม่คิดสถานะ |
| **FR-06** | หน้าผล `/results` | แสดงทุกรายการที่มีสิทธิ์เห็นในหน้าเดียว (≥ 300 แถว) ใหม่อยู่บน · `result-row` มี `data-item` `data-unit` `data-urgent` `data-status` `data-original-status` `data-seq` `data-attempts` `data-upstream` `data-request-id` · แสดงจำนวน `car` `bus` `truck` · ผู้ตรวจทานมีตัวกรองสถานะ (ค่าเริ่มต้นแสดงทั้งหมด) |
| **FR-07** | แก้ผล | เฉพาะ `reviewer1` เห็น `override-open` · กล่องโต้ตอบ `override-status` `override-reason` `override-submit` `override-error` · `POST /api/items/:id/override` ตรวจ G8 · บันทึกตาราง `overrides` แบบเพิ่มอย่างเดียว (สถานะก่อน · หลัง · ผู้แก้ · เวลา · เหตุผล) · `original_status` ไม่ถูกเขียนทับ |
| **FR-08** | รายงานรายวัน `/report` | `report-date` (ค่าเริ่มต้นวันนี้ Asia/Bangkok) · `report-row` 1 แถวต่อเขต พร้อม `data-unit` `data-ok-rate` `data-alert` `data-total` `data-n-ok` `data-n-warn` `data-n-alert` `data-n-invalid` `data-n-error` ตาม G9 · G10 · ปุ่ม `report-export-csv` → `GET /api/report/csv?date=` ตาม G11 |
| **FR-09** | หน้า `/telemetry` | เฉพาะ `admin1` · `telemetry-pending` = จำนวนรายการปกติ `QUEUED` + `PROCESSING` · `upstream-row` 1 แถวต่อ upstream พร้อม `data-upstream` `data-state` (`up`/`down`) `data-count` · อัปเดตทุก 2 วินาที |
| **FR-10** | สิทธิ์ (G12) | ตรวจทั้งระดับหน้า (พากลับ `/login` หรือ 403) และระดับ API (401/403) ตามเมทริกซ์ G12 |
| **FR-11** | `build-stamp` และ health | ทุกหน้ามี `build-stamp` แสดง `STUDENT_TAG` · `AI_MODE` · short commit · เวลา UTC ของเซิร์ฟเวอร์ · (โหมด GPU) `VAST_INSTANCE_ID` · `GET /api/health` → 200 `{"status":"ok"}` เมื่อเว็บและฐานข้อมูลพร้อม |
| **FR-12** | โหมดจำลองและ API ทดสอบ | container `nginx` `mock-ai-0` `mock-ai-1` · mock อ่านชื่อไฟล์ `c<car>_b<bus>_t<truck>` (มีส่วนต่อท้ายได้ · ชื่อแบบอื่น = `c5_b0_t0`) · `poison` → 500 ทุกครั้ง · `fail2` → 500 ใน 2 ครั้งแรก · หน่วง `MOCK_DELAY_MS` · `POST /api/test/reset` และ `POST /api/test/dispatcher` เมื่อ `ENABLE_TEST_API=1` + `X-Test-Key` |
| **FR-13** | `BUG_MODE=1` | ทำให้กติกาผิดที่ค่าขอบ 3 ข้อตาม `BUGS-SECRET.md` โดยไม่มีคำใบ้บนหน้าเว็บ |
| **FR-14** | เตรียมข้อมูลและเทรน (`hw/app/ai/train/`) | ดาวน์โหลด `Francesco/vehicles-q0x2v` · ใช้ split `train` 2,634 ภาพ และ `validation` 458 ภาพ · **ไม่แตะ split `test`** · แปลง 12 ชนิดเป็น 3 คลาสตาม `class-map.json` · สร้าง `split.json` (`id` + `sha256`) `DATA-CARD.md` · เทรน `yolo11s.pt` ด้วย `SEED` ≤ 60 นาที · เขียน `train-log.csv` ทุก step และ `val-log.csv` ทุก epoch · เลือก checkpoint และ `conf_threshold` จาก validation เท่านั้น |
| **FR-15** | Serving และการวัด (`hw/app/ai/serve/` `eval/` `loadgen/`) | FastAPI + Micro-batching พอร์ต `8101–8104` (GPU 0) และ `8201–8204` (GPU 1) หลัง NGINX `:8080` · สคริปต์วัด Baseline และโมเดลที่เทรนบนชุดวัดผลลับ (4 คำขอพร้อมกัน ตาม `ORDER`) · `loadgen` แบบ `c1` `c2` `c3` · ทดสอบ Failover · สร้าง `summary.json` ตามนิยามของ `hw_checker` |
| **FR-16** | Live Training Dashboard (`hw/app/dashboard/`) | หน้า 1280 × 720 มี 4 ช่อง (Vast.ai Instances · `nvidia-smi` · กราฟ loss/ตัวชี้วัด · ความคืบหน้า eval) + นาฬิกา UTC · nonce · short sha · `phase` · สคริปต์ Playwright จับภาพทุก 20 วินาที (เบลออีเมล ยอดเงิน API key) แล้วส่งขึ้นเครื่องที่เช่า |

---

## 2. Business Rules (BR) — G1–G12 และ R1–R4 (ครบ 16 ข้อ)

### 2.1 กติกากลาง

| รหัส | เรื่อง | กติกา | ค่าขอบ 3 จุด (ต่ำกว่าเส้น · เท่ากับเส้น · สูงกว่าเส้น) |
|---|---|---|---|
| **G1** | ขนาดชุด | 1–30 รายการ · ผิดปฏิเสธทั้งชุด | เส้นบน 30: 29 → รับ · 30 → รับ · 31 → ปฏิเสธ<br>เส้นล่าง 1: 0 → ปฏิเสธ · 1 → รับ · 2 → รับ |
| **G2** | ขนาดรายการ | JPG หรือ PNG ≤ 5 MB (5,242,880 ไบต์) · ตรวจชนิดจาก magic bytes · มีไฟล์ใดผิด ปฏิเสธทั้งชุด | 5,242,879 → รับ · 5,242,880 → รับ · 5,242,881 → ปฏิเสธ<br>ชนิด: JPG → รับ · PNG → รับ · GIF/TXT → ปฏิเสธ |
| **G3** | งานด่วน | ติ๊กด่วนได้ทั้งชุด · ชุดด่วน ≤ 5 รายการ | 4 → รับ · 5 → รับ · 6 → ปฏิเสธ |
| **G4** | ลำดับ 4 : 1 | หยิบด่วนก่อน · เมื่อมีปกติรอ ด่วนติดกันได้ ≤ 4 · ในกลุ่มเรียงตามเวลารับ · วัดจาก `data-seq` | ด่วนติดกัน 3 → ถัดไปด่วนได้ · ด่วนติดกัน 4 → ถัดไปต้องปกติ · ด่วนติดกัน 5 ขณะมีปกติรอ → ผิดกติกา · ไม่มีปกติรอ → ด่วนติดกันได้ไม่จำกัด |
| **G5** | ลองซ้ำ 3 ครั้ง | ไม่สำเร็จ = HTTP ≠ 200 หรือเกิน 60 วินาที หรือเชื่อมต่อไม่ได้ · ส่งรวม ≤ 3 ครั้ง · ครบ 3 → `ERROR` | ล้มเหลว 2 แล้วสำเร็จ → ผลปกติ `attempts=3` · ล้มเหลว 3 → `ERROR` `attempts=3` · ไม่มีครั้งที่ 4<br>เวลา: 59 วินาที → สำเร็จ · 60 วินาที → สำเร็จ · 61 วินาที → ไม่สำเร็จ |
| **G6** | เพดาน 429 | P = รายการปกติ `QUEUED` + `PROCESSING` · รับชุดปกติ n เมื่อ P + n ≤ 200 · เกิน → 429 + `Retry-After = max(60, ⌈(P+n−200) ÷ 8⌉ × 60)` · ชุดด่วนไม่นับและไม่ถูกปฏิเสธ | P+n = 199 → รับ · 200 → รับ · 201 → 429 `Retry-After: 60`<br>เกิน 8 → 60 · เกิน 9 → 120 · เกิน 17 → 180 |
| **G7** | ลำดับสถานะ | `INVALID` > `ALERT` > `WARN` > `OK` | 640×319 `c2_b0_t8` (R4 + R3) → `INVALID` · 640×640 `c2_b0_t8` (R3 + R2) → `ALERT` · 640×640 `c9_b0_t7` (R1 + R2) → `WARN` |
| **G8** | การแก้ผล | เฉพาะผู้ตรวจทาน · เหตุผล ≥ 10 ตัวอักษรหลัง trim · เก็บสถานะเดิม ผู้แก้ เวลา | 9 → ปฏิเสธ · 10 → รับ · 11 → รับ |
| **G9** | อัตราปกติรายวัน | `OK ÷ (OK+WARN+ALERT) × 100` ปัดครึ่งขึ้นทศนิยม 1 ตำแหน่ง · สถานะหลังแก้ · ไม่นับ `INVALID` `ERROR` · ตัวหาร 0 → `NA` · วัน = วันที่ส่ง Asia/Bangkok | ตัวหาร 0 → `NA` · 2/3 → `66.7` · 1/8 = 12.5 → `12.5`, 1/16 = 6.25 → `6.3`<br>วัน: ส่ง 23:59:59 → วันนั้น · 00:00:00 → วันใหม่ |
| **G10** | สีแดง | อัตราหลังปัด **ต่ำกว่า 70.0** → แดง (เทียบหน่วย 0.1 เป็นจำนวนเต็ม `rate10 < 700`) | 69.9 → `red` · 70.0 → `none` · 70.1 → `none` |
| **G11** | CSV | คอลัมน์ `date,unit,total,ok,warn,alert,invalid,error,ok_rate` ตามลำดับ | ลำดับคอลัมน์ตรงเป๊ะ · `total` = 5 สถานะสุดท้ายรวม · ตัวเลขตรงกับ `report-row` |
| **G12** | สิทธิ์ | ผู้ส่งงาน: ส่ง + ดูผลเขตตัวเอง · ผู้ตรวจทาน: ดูทุกเขต แก้ผล รายงาน · ผู้ดูแลระบบ: `/telemetry` อย่างเดียว | `staff2` ไม่เห็น `U1` · `admin1` ส่งงาน/แก้ผลไม่ได้ · `staff1` เปิด `/telemetry` ไม่ได้ |

### 2.2 กติกาเฉพาะ RoadCount

| รหัส | เรื่อง | เงื่อนไข → สถานะ | ค่าขอบ 3 จุด (ภาพ 640 × 640 ยกเว้น R4) |
|---|---|---|---|
| **R1** | ความหนาแน่น | T ≤ 15 → `OK` · 16 ≤ T ≤ 30 → `WARN` · T ≥ 31 → `ALERT` | เส้น 16: `c15_b0_t0` → `OK` · `c16_b0_t0` → `WARN` · `c17_b0_t0` → `WARN`<br>เส้น 31: `c30_b0_t0` → `WARN` · `c31_b0_t0` → `ALERT` · `c32_b0_t0` → `ALERT` |
| **R2** | สัดส่วนรถใหญ่ | T ≥ 1 และ `H × 100 > 40 × T` → อย่างน้อย `WARN` | `c7_b3_t0` (30%) → `OK` · `c6_b4_t0` (40%) → `OK` · `c5_b5_t0` (50%) → `WARN` · (T = 0 `c0_b0_t0` → `OK`) |
| **R3** | รถบรรทุกกีดขวาง | `truck ≥ 8` → `ALERT` | `c9_b0_t7` (T 16 · 43.8%) → `WARN` · `c8_b0_t8` → `ALERT` · `c7_b0_t9` → `ALERT` |
| **R4** | ภาพเล็กเกิน | `S < 320` → `INVALID` (ภาพจริงเสมอ) | 640×319 `c5_b0_t0` → `INVALID` · 640×320 → `OK` · 640×321 → `OK` |

**เกณฑ์สีแดงของรายงาน (G10):** อัตราปกติ < 70.0

---

## 3. Non-Functional Requirements (NFR · 8 ข้อ)

| รหัส | หมวด | ข้อกำหนดและเกณฑ์ตัวเลข |
|---|---|---|
| **NFR-01** | Serving SLO | ทุกขั้นของการวัด (warm-up 10 วินาที + วัด 60 วินาที ผ่าน NGINX `http://127.0.0.1:8080` · timeout 60 วินาที) ผ่านเมื่อ **p95 ของ `latency_ms` ≤ 500 ms** (nearest-rank บนคำขอที่สำเร็จ) **และ error rate < 1%** |
| **NFR-02** | คุณภาพโมเดล | บนชุดวัดผลลับ 200 ภาพ: **`status_agreement` ของโมเดลที่เทรน ≥ 75.0** และ **มากกว่า Baseline (`yolo11s.pt` ไม่เทรน นับ COCO `car`/`bus`/`truck`) ≥ 5.0 จุด** · ใช้ `conf_threshold` และ `imgsz` เดียวกันทั้ง 2 รอบ |
| **NFR-03** | Availability / Failover | แบบที่ 3 หยุด process กลุ่ม GPU 1 ทั้งหมดที่วินาทีที่ 30 ของการทดสอบ 90 วินาที แล้ว **error ในช่วง [40, 90) = 0** · โหมดจำลอง `docker compose stop mock-ai-1` + รอ 10 วินาที แล้วส่ง 20 ภาพ ไม่มี `ERROR` |
| **NFR-04** | เวลาเปิดระบบและความเร็วโหมดจำลอง | 3 คำสั่งในโฟลเดอร์ที่ clone ใหม่ → `/api/health` ตอบ 200 ภายใน **≤ 600 วินาที** · ชุด 30 ภาพได้สถานะสุดท้ายครบภายใน **≤ 60 วินาที** |
| **NFR-05** | ความปลอดภัย | ทุกคำขอ Dispatcher → NGINX มี `Authorization: Bearer <AI_API_KEY>` (NGINX ตอบ 401 เมื่อไม่ตรง) · ห้าม commit `.env` key token storage state · เบลออีเมล ยอดเงิน API key ในภาพ/วิดีโอ · ชุดวัดผลลับไม่ออกนอกเครื่องที่เช่า |
| **NFR-06** | ความถูกต้องและตรวจย้อนได้ | Outbox ใช้ transaction + `FOR UPDATE SKIP LOCKED` + advisory lock สำหรับ G4/G6 · `overrides` เพิ่มอย่างเดียว · `X-Request-Id`/`X-Upstream` บันทึกตามที่ NGINX ส่ง · ล็อก NGINX ใช้ `log_format hw` ไฟล์เดียวต่อเนื่อง ไม่หมุนไฟล์ |
| **NFR-07** | ทำซ้ำได้และไม่รั่ว | `SEED` จากสูตร nonce ใช้กับทุกไลบรารี · ช่วง `train` **≤ 60 นาที** (เป้า 25–35 นาที) · ไม่ใช้ split `test` หรือชุดวัดผลลับในการเทรน เลือก checkpoint หรือเลือก `conf_threshold` |
| **NFR-08** | ทดสอบได้ | ทุกหน้ามี `data-testid` และ `data-*` ครบตามข้อกำหนดการตรวจ · กติกาอยู่ไฟล์เดียว (`web/lib/rules.ts`) มี unit test ครบค่าขอบ · ไฟล์หลักฐานไม่เกินเพดาน (GIF ≤ 3 MB · MP4 ≤ 10 MB) |

---

## 4. ตาราง User Story → Requirement

ทุกเรื่องที่เป็น **Must** มี Requirement ≥ 1 ข้อ

| User Story | ระดับ | FR | BR | NFR |
|---|---|---|---|---|
| US-01 เข้าสู่ระบบตามบทบาทและเขต | Must | FR-01, FR-10 | G12 | NFR-05, NFR-08 |
| US-02 ส่งภาพเป็นชุด 1–30 | Must | FR-02, FR-03 | G1 | NFR-04 |
| US-03 ตรวจชนิดและขนาดไฟล์ | Must | FR-02 | G2 | NFR-05 |
| US-04 ติ๊กงานด่วน ≤ 5 | Must | FR-02, FR-03 | G3 | NFR-06 |
| US-05 ด่วนก่อนแบบ 4 : 1 | Must | FR-03, FR-04 | G4 | NFR-06 |
| US-06 คิวเต็ม 429 + Retry-After | Must | FR-02, FR-03 | G6 | NFR-06 |
| US-07 นับรถ 3 ชนิด + ความหนาแน่น | Must | FR-05, FR-14, FR-15 | R1 | NFR-02 |
| US-08 สัดส่วนรถใหญ่ > 40% | Must | FR-05 | R2 | NFR-02 |
| US-09 รถบรรทุก ≥ 8 | Must | FR-05 | R3 | NFR-02 |
| US-10 ภาพเล็กเกิน + ลำดับสถานะ | Must | FR-03, FR-05 | R4, G7 | NFR-08 |
| US-11 ดูผลเขตตัวเอง | Must | FR-06, FR-10 | G12 | NFR-08 |
| US-12 ดูทุกเขต + กรองปัญหา | Should | FR-06 | G12 | NFR-08 |
| US-13 แก้สถานะพร้อมเหตุผล | Must | FR-07, FR-10 | G8, G12 | NFR-06 |
| US-14 รายงานอัตราปกติรายวัน | Must | FR-08 | G9, G12 | NFR-06 |
| US-15 สีแดง < 70.0 | Must | FR-08 | G10 | NFR-08 |
| US-16 ดาวน์โหลด CSV | Must | FR-08 | G11 | NFR-08 |
| US-17 หน้า `/telemetry` | Must | FR-09, FR-10 | G12 | NFR-03 |
| US-18 2 GPU + Failover + ลองซ้ำ + API key | Must | FR-04, FR-12, FR-15 | G5 | NFR-03, NFR-05 |
| US-19 p95 ≤ 500 ms | Should | FR-15 | — | NFR-01 |
| US-20 ความแม่นของโมเดล | Must | FR-14, FR-15, FR-16 | R1–R3 | NFR-02, NFR-07 |
