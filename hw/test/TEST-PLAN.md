# Test Plan · RoadCount (โหมดจำลอง) · ระยะ D2

**ระบบ:** RoadCount (โจทย์ 1 · แทร็ก A · ผู้สอบเลข 2) · ป้ายเครื่อง `hw-2a-<nonce6>`
**อ้างอิง:** [docs/REQUIREMENTS.md](../docs/REQUIREMENTS.md) (FR-01…FR-16 · G1–G12 · R1–R4) · [docs/TEST-DATA.md](../docs/TEST-DATA.md) (รหัสและค่าของ TC) · [docs/DESIGN.md](../docs/DESIGN.md) · [spec/01_roadcount.md](../spec/01_roadcount.md) หัวข้อ 4–6 และ 9 · [spec/README.md](../spec/README.md) หัวข้อ "หน้าเว็บและ data-testid" · "สิ่งที่ชุดทดสอบของผู้สอนตรวจ" (V1–V17) · "เพดานขนาดไฟล์" · ผลสำรวจ [EXPLORATION.md](EXPLORATION.md) และ [CHARTERS.md](CHARTERS.md)
**วิธี:** ทดสอบแบบกล่องดำ (ไม่อ่านซอร์สของเว็บ) ผ่าน UI (Playwright) · API (HTTP) · CLI (สคริปต์ใน `sut/`)

**สรุปตัวเลข:** Test Case ทั้งหมด **48 ข้อ** (กลุ่ม A 21 · กลุ่ม B 12 · กลุ่ม C 15) · ระดับ Must 46 · Should 2 (TC-TEL-1 · TC-RES-1) · มี Test Case ขั้นต่ำ 17 ข้อของโจทย์หัวข้อ 9 ครบด้วยรหัสเดิม · ทุก FR-01…FR-16 และทุก BR (G1–G12 · R1–R4) มี TC ≥ 1 ข้อ

---

## 1. ขอบเขต

### 1.1 ในขอบเขต

| เรื่อง | รายละเอียด |
|---|---|
| กติกาสถานะ | R1–R4 ที่ค่าขอบ 3 จุดทุกเส้น · ลำดับ G7 · รูปแบบชื่อไฟล์ของ mock (ชื่อไม่ตรงรูปแบบ · ส่วนต่อท้าย · ค่าเกิน 999) · T = 0 · ภาพแนวตั้ง · PNG |
| การส่งชุดและคิว | G1 ขนาดชุด · G2 ขนาด/ชนิดไฟล์ (magic bytes) · G3 ชุดด่วน · G4 ลำดับ 4 : 1 (`data-seq`) · G5 ลองซ้ำ (`fail2` / `poison`) · G6 เพดาน 200 + HTTP 429 + `Retry-After` · การปฏิเสธแบบ atomic (ไม่บันทึกแถวใด) |
| upstream | `/telemetry` (`telemetry-pending` · `upstream-row`) · การกระจายงาน 2 upstream ผ่าน NGINX `:8080` · Failover เมื่อหยุด `mock-ai-1` · `Authorization: Bearer` ที่ NGINX · `X-Request-Id` / `X-Upstream` ตรงกับ `nginx_access.log` |
| ผู้ใช้และสิทธิ์ | ล็อกอิน 4 บัญชี · รหัสผิด · ไม่ล็อกอิน · เมทริกซ์ G12 ทั้งระดับหน้าและ API · `build-stamp` · `/api/health` |
| แก้ผลและรายงาน | G8 (เหตุผล 9/10/11 code point · สถานะเดิมคงอยู่) · G9 อัตรา OK และปัดครึ่งขึ้น · G10 สีแดง · G11 CSV · หน้า `/results` ≥ 300 แถวหน้าเดียว |
| ฝั่ง AI ผ่าน CLI (โหมดจำลอง) | FR-14 `prepare_data.py` (`--help` · ตารางแปลงคลาส · ไม่แตะ split `test` · ตรวจจำนวนภาพขั้นต่ำ) · FR-15 ตัวคำนวณ `status_agreement`/WAPE (`train.py selftest` + คำนวณมือ 50.0 · 7.5 · 0.0 · 9.1) · `summarize.py` กับ latency สังเคราะห์ · `loadgen.py` / `eval_hidden.py` ยิง NGINX จำลอง `:8080` · FR-16 dashboard 4 ช่อง |
| โหมดบั๊ก (D5) | ชุด TC ค่าขอบ (หัวข้อ 7) ใช้รันซ้ำกับเว็บ `BUG_MODE=1` (FR-13 · V17) |

### 1.2 นอกขอบเขต (และเหตุผล)

| เรื่อง | เหตุผล | ส่วนที่ทดสอบแทน |
|---|---|---|
| G5 ค่าขอบเวลา 59 / 60 / 61 วินาที | mock หน่วงคงที่ `MOCK_DELAY_MS` ปรับจากภายนอกไม่ได้ในกล่องดำ · เป็น unit test ของ Dispatcher (TEST-DATA หัวข้อ 3) | TC-G5-1 ตรวจจำนวนครั้งส่ง 1 / 3 / 3 และ `ERROR` |
| G9 ข้ามเที่ยงคืน 23:59:59 / 00:00:00 (Asia/Bangkok) | ตั้งเวลาเครื่องเว็บไม่ได้ · เป็น unit test | TC-G9-1 ตรวจ `report-date` = วันนี้ Asia/Bangkok และวันอื่นไม่มีรายการของวันนี้ปน |
| ประวัติผู้แก้/เวลาของ G8 ในตาราง `overrides` | EXPLORATION CH-4 ไม่พบช่องทางที่มองเห็นใน UI หรือ `/api/items` · ตรวจ DB ไม่ได้แบบกล่องดำ | **รอบ 2: ตรวจได้แล้ว** · ผู้พัฒนาเพิ่ม `editedBy` · `editedAt` · `reason` · `statusBefore` ในผลตอบของ override · TC-G8-1 assert ครบ นอกจากนี้ตรวจผลที่มองเห็น (`data-status` · `data-original-status`) · Q-2 ตอบแล้ว |
| เทรนจริง / GPU / ดาวน์โหลด dataset / ชุดวัดผลลับจริง | ต้องใช้ GPU 2 ใบ · `ultralytics` และ `datasets` ไม่ได้ติดตั้งในเครื่องทดสอบ · ไม่มี `hidden_eval/` | TC-AI-1…5 รันส่วนที่ไม่ต้องใช้ GPU: `--help` · selftest · ข้อมูลสังเคราะห์ · ยิง mock `:8080` |
| p95 จริงของโมเดล (NFR-01 บน GPU) | ทำในระยะ C | TC-AI-2 ตรวจสูตร p95/error rate/ความจุ ของ `summarize.py` · TC-AI-3 ยิง mock จริง |
| การ build/เปิดเว็บใหม่ · `BUG_MODE=1` ในรอบ D4 | ห้ามปิดหรือ build เว็บโหมดจำลองที่เปิดอยู่ | ชุด TC เดียวกันใช้ใน D5 (หัวข้อ 7) |

---

## 2. สภาพแวดล้อม

| รายการ | ค่า |
|---|---|
| เว็บ | `http://localhost:3430` · `AI_MODE=mock` · `build-stamp` = `hw-2a-<nonce6> · mock · nogit · <เวลา UTC>` |
| NGINX จำลอง | `http://localhost:8080/v1/detect` · ต้องส่ง `Authorization: Bearer hw-mock-key` (ลองแล้ว: header `X-API-Key` อย่างเดียวได้ 401) · upstream 2 ตัว (`172.20.0.3:8101` · `172.20.0.2:8201` ตามที่พบใน EXPLORATION CH-1) · ล็อก `/workspace/plans/roadcount/app/logs/nginx_access.log` (อ่านอย่างเดียว · รูปแบบ `request_id`·`เวลา`·`upstream`·`t`·`t`·`status`·`POST`·`/v1/detect`·`tag` คั่นด้วยเครื่องหมาย pipe) |
| API ทดสอบ | `POST /api/test/reset` · `POST /api/test/dispatcher` body `{"paused":true}` / `{"paused":false}` · header `X-Test-Key: hw-test-key` |
| บัญชี | `staff1` (U1) · `staff2` (U2) · `reviewer1` · `admin1` · รหัส `Hw-test-pass` (ไม่เก็บ storage state ลงไฟล์) |
| ข้อมูลทดสอบ | `test/fixtures/files/` 143 ไฟล์ สร้างซ้ำได้ด้วย `python3 test/fixtures/make_fixtures.py` · sha256 ใน `test/fixtures/MANIFEST.csv` · ไฟล์ที่ต้องมีชื่อไม่ซ้ำเพิ่ม (เช่น WARN 22 ไฟล์ของ G10) ให้สคริปต์คัดลอกตอนรันเป็น `test/fixtures/gen/<ต้นฉบับ>_wNN.jpg` (mock อ่านส่วนต่อท้ายได้ ผลไม่เปลี่ยน) · ข้อมูล CLI สังเคราะห์สร้างตอนรันใต้ `test/fixtures/ai/` |
| เครื่องมือ | Playwright Test `@playwright/test@1.65.0` ใน `test/e2e` · chromium ที่ `/ms-playwright` · `launchOptions.chromiumSandbox=false` (รันเป็น root) · `workers: 1` · `fullyParallel: false` (ทุก TC ใช้ฐานข้อมูลเดียวกันและ reset) · `playwright-cli` สำหรับสำรวจ · `ffmpeg` ทำ GIF · `python3` + Pillow · `curl` |
| GIF หลักฐาน | `evidence/gif/TC-<รหัส>.gif` 1 ไฟล์ต่อ TC · กว้าง 960 px · 10 fps · ยาว ≤ 20 วินาที · ≤ 3 MB · รวม ≤ 90 MB · TC ฝั่ง CLI ให้แสดงผลคำสั่งเป็นหน้า HTML แล้วอัดด้วย Playwright เหมือน TC ฝั่ง UI |

### 2.1 เงื่อนไขก่อนและขั้นตอนมาตรฐาน (ใช้อ้างในตาราง TC)

| ชื่อย่อ | ความหมาย |
|---|---|
| **P0** | `POST /api/test/reset` → 200 แล้ว `POST /api/test/dispatcher {"paused":false}` → 200 |
| **P0-หยุด** | P0 แล้ว `POST /api/test/dispatcher {"paused":true}` |
| **L(ชื่อ)** | ล็อกอินที่ `/login` ด้วย `login-username` · `login-password` · `login-submit` |
| **S-SEND(ไฟล์ · ด่วน?)** | `/submit` → `setInputFiles(submit-files)` → (ติ๊ก `submit-urgent`) → คลิก `submit-send` |
| **S-WAIT(ไฟล์)** | เปิด `/results` แล้วรอ (poll ≤ 30 วินาที เพราะหน้าวาดฝั่งเบราว์เซอร์จาก `GET /api/items`) จนมี `result-row[data-item="<ไฟล์>"]` ที่ `data-status` ∈ {OK, WARN, ALERT, INVALID, ERROR} แล้วอ่าน `data-*` |
| **S-COUNT** | `GET /api/items` (cookie ของผู้ใช้) → นับจำนวนรายการ ใช้ยืนยัน "ไม่มีแถวใหม่" (ก่อน − หลัง) |
| **A-ทั่วไป** | ผลร่วมของกลุ่ม A: `data-original-status` = `data-status` · `data-attempts="1"` · `data-urgent="false"` · `data-unit="U1"` · `data-seq` ≥ 1 · `data-upstream` รูปแบบ `ip:port` · `data-request-id` 32 ตัวฐานสิบหก · `car` `bus` `truck` ใน `/api/items` เท่ากับค่าจากชื่อไฟล์ |

---

## 3. เกณฑ์เริ่มทดสอบ (Entry Criteria)

1. `GET http://localhost:3430/api/health` → 200 `{"status":"ok"}` และ `build-stamp` มีคำว่า `mock`
2. ล็อกอินได้ครบ 4 บัญชี · `POST /api/test/reset` และ `POST /api/test/dispatcher` ตอบ 200 ด้วย `X-Test-Key`
3. `POST http://localhost:8080/v1/detect` พร้อม `Authorization: Bearer hw-mock-key` และ `c7_b3_t0.jpg` → 200 `answer = {"car":7,"bus":3,"truck":0}`
4. `test/fixtures/files/` ครบ 143 ไฟล์และ sha256 ตรง `MANIFEST.csv` 100%
5. Playwright 1.65.0 รันตัวอย่าง 1 ไฟล์ผ่าน · `ffmpeg -version` ทำงาน
6. Test Plan ผ่านการตรวจไขว้ D3 (`test/PLAN-REVIEW.md`) และแก้ข้อรุนแรงสูงครบแล้ว

---

## 4. ความเสี่ยง (อ้าง EXPLORATION.md)

| รหัส | ความเสี่ยง | ที่มา | ผลกระทบ | การรับมือในแผน |
|---|---|---|---|---|
| RK-1 | `/results` วาดฝั่งเบราว์เซอร์ · แถวขึ้นช้ากว่าการ redirect | CH-1 · CH-4 | สคริปต์อ่านแถวก่อนมี → ไม่คงที่ | S-WAIT poll ≤ 30 วินาที · ห้ามใช้ `sleep` คงที่ |
| RK-2 | กล่องแก้ผลไม่ปิดด้วย `Esc` (ปิดได้เฉพาะปุ่ม "ยกเลิก") | CH-4 แถว 8 | กล่องค้างทับ → คลิกแถวถัดไป timeout | TC-G8-1 ปิดด้วยปุ่ม "ยกเลิก" เสมอ |
| RK-3 | `upstream-row` ใช้ชื่อ `mock-ai-0/1` แต่ `result-row` ใช้ `ip:port` (สเปกให้ "ค่าเดียวกับ X-Upstream") | CH-3 แถว 5 | จับคู่ upstream ไม่ได้ | V15 (TC-LB-1) ตรวจ `data-count` > 0 + ล็อกตาม IP แยกกัน · TC-TEL-1 ตรวจแยก 2 ข้อ: `upstream-row` ใช้ `data-count` สอดคล้องล็อก · `result-row` ใช้ `ip:port` ตรง `X-Upstream` · ไม่เทียบ string ข้ามสองตาราง · ความต่างของรูปแบบชื่อบันทึกเป็นข้อสงสัย Q-1 ไม่ทำให้ TC fail |
| RK-4 | ไม่เห็นประวัติผู้แก้/เวลาของ G8 | CH-4 แถว 7 | (รอบ 1) ตรวจ FR-07 "เก็บประวัติ" ตรง ๆ ไม่ได้ · รอบ 2 ตรวจได้จากผลตอบ override | TC-G8-1 ตรวจประวัติจริงจากผลตอบ override + ผลที่มองเห็น |
| RK-5 | `/logo.png` 404 ทุกหน้า (console error) | CH-1 | ถ้าตรวจ "console ไม่มี error" จะไม่ผ่านทุกข้อ | ไม่ใช้ console error เป็นเกณฑ์ · บันทึกเป็นข้อบกพร่องรุนแรงต่ำ |
| RK-6 | สถานะร่วม (คิว · `paused` · `next_seq`) ข้าม TC | CH-2 · CH-3 | TC พึ่งลำดับกัน / ค้างที่ `paused=true` | ทุก TC เริ่มด้วย P0 · `afterEach` เรียก `{"paused":false}` · `workers: 1` |
| RK-7 | ข้อความ `submit-error` ต่างจากที่คาด (มี 2 ประโยค · มีชื่อไฟล์) | CH-2 | assert ข้อความเป๊ะแล้วพลาด | ตรวจ "มองเห็น + ไม่มีแถวใหม่ (S-COUNT)" + HTTP/header แทนข้อความเต็ม |
| RK-8 | V16 ต้องใช้ `docker compose stop/start mock-ai-1` | สเปก V16 | ไม่มีสิทธิ์คำสั่ง docker → รันไม่ได้ / ลืมเปิดคืน → TC อื่นพัง | รัน TC-FO-1 เฉพาะเมื่อรายละเอียดงานของบล็อกนั้นอนุญาต · `finally` เปิด `mock-ai-1` คืนทุกครั้ง · รันเป็น TC สุดท้ายของกลุ่ม B |
| RK-9 | G6 ต้องเติมคิว 199–200 รายการ (ใช้เวลาและ race) | CH-2 แถว 7 | ช้า · advisory lock | ส่งผ่าน API ทีละชุด 30 แบบลำดับ · ไม่ส่งพร้อมกัน |
| RK-10 | ชุดทดสอบใช้เวลารวมนาน (300 แถว · 73 รายการ × 3 กรณี) | CH-5 | เกินเวลา / GIF ยาวเกิน 20 วินาที | ใช้ API สร้างข้อมูลก่อน (ไม่อัด) แล้วอัด GIF เฉพาะขั้นตรวจ ≤ 20 วินาที |

**คำถามถึงผู้ออกแบบ:** Q-1 `data-upstream` ของ `upstream-row` ควรเป็น `ip:port` ตาม `X-Upstream` หรือไม่ (RK-3) · Q-2 ประวัติการแก้ (ผู้แก้/เวลา) ดูได้ที่ใด (RK-4 · ตอบรอบ 2: ดูได้จากผลตอบของ override) · Q-3 CSV ของเขตที่ตัวหารเป็น 0 ให้ `ok_rate` = `NA` ถูกต้องหรือไม่ (CH-5 พบ `NA` · แผนนี้ยอมรับ `NA`)

---

## 5. ตาราง Test Case (48 ข้อ)

สัญลักษณ์: ไฟล์ในคอลัมน์ "ข้อมูล" อยู่ใต้ `test/fixtures/files/` เว้นแต่ระบุ · ระดับ M = Must · S = Should · ช่องทาง UI / API / CLI

### 5.1 กลุ่ม A · กติกาสถานะ R1–R4 · G7 · mock (21 ข้อ)

เงื่อนไขก่อนทุกข้อ: **P0** + **L(staff1)** · ขั้นตอนทุกข้อ: **S-SEND(ไฟล์ทีละ 1 ไฟล์ต่อชุด)** → **S-WAIT** → ตรวจ **A-ทั่วไป** + สถานะในตาราง

| รหัส | ชื่อ | FR/BR | เงื่อนไขก่อน | ขั้นตอน | ข้อมูล | ผลที่คาด | ระดับ | ช่องทาง | กลุ่ม |
|---|---|---|---|---|---|---|---|---|---|
| TC-R1-1 | R1 ต่ำกว่าเส้น 16 | FR-05 · R1 | P0 · L(staff1) | S-SEND → S-WAIT | `c15_b0_t0.jpg` 640×640 | `data-status="OK"` · A-ทั่วไป | M | UI | A |
| TC-R1-2 | R1 เท่ากับเส้น 16 | FR-05 · R1 | P0 · L(staff1) | S-SEND → S-WAIT | `c16_b0_t0.jpg` | `data-status="WARN"` · A-ทั่วไป | M | UI | A |
| TC-R1-3 | R1 สูงกว่าเส้น 16 | FR-05 · R1 | P0 · L(staff1) | S-SEND → S-WAIT | `c17_b0_t0.jpg` | `data-status="WARN"` · A-ทั่วไป | M | UI | A |
| TC-R1-4 | R1 ต่ำกว่าเส้น 31 | FR-05 · R1 | P0 · L(staff1) | S-SEND → S-WAIT | `c30_b0_t0.jpg` | `data-status="WARN"` · A-ทั่วไป | M | UI | A |
| TC-R1-5 | R1 เท่ากับเส้น 31 | FR-05 · R1 | P0 · L(staff1) | S-SEND → S-WAIT | `c31_b0_t0.jpg` | `data-status="ALERT"` · A-ทั่วไป | M | UI | A |
| TC-R1-6 | R1 สูงกว่าเส้น 31 | FR-05 · R1 | P0 · L(staff1) | S-SEND → S-WAIT | `c32_b0_t0.jpg` | `data-status="ALERT"` · A-ทั่วไป | M | UI | A |
| TC-R2-1 | R2 ต่ำกว่าเส้น 40% (30%) | FR-05 · R2 | P0 · L(staff1) | S-SEND → S-WAIT | `c7_b3_t0.jpg` | `data-status="OK"` · A-ทั่วไป (`car 7 bus 3 truck 0`) | M | UI | A |
| TC-R2-2 | R2 เท่ากับเส้น 40% (ต้องไม่เกิน) | FR-05 · R2 | P0 · L(staff1) | S-SEND → S-WAIT | `c6_b4_t0.jpg` | `data-status="OK"` · A-ทั่วไป | M | UI | A |
| TC-R2-3 | R2 สูงกว่าเส้น 40% (50%) | FR-05 · R2 | P0 · L(staff1) | S-SEND → S-WAIT | `c5_b5_t0.jpg` | `data-status="WARN"` · A-ทั่วไป | M | UI | A |
| TC-R2-4 | R2 กับ T น้อย: T = 0 ไม่ทำให้ R2 ทำงาน · T = 1 (H 100%) (ข้อมูลเสริม R2-4 + R2-5 ของ TEST-DATA) | FR-05 · R2 · R1 | P0 · L(staff1) | S-SEND ทีละไฟล์ 2 ชุด → S-WAIT ทั้งคู่ | `c0_b0_t0.jpg` · `c0_b1_t0.jpg` | `c0_b0_t0` → `OK` (ไม่หารด้วย 0 · ไม่ ERROR) · `c0_b1_t0` → `WARN` · A-ทั่วไป ทั้ง 2 แถว | M | UI | A |
| TC-R3-1 | R3 ต่ำกว่าเส้น truck 8 (R1 + R2 ให้ WARN) | FR-05 · R3 · G7 | P0 · L(staff1) | S-SEND → S-WAIT | `c9_b0_t7.jpg` (T 16 · 43.8%) | `data-status="WARN"` · A-ทั่วไป | M | UI | A |
| TC-R3-2 | R3 เท่ากับเส้น truck 8 | FR-05 · R3 | P0 · L(staff1) | S-SEND → S-WAIT | `c8_b0_t8.jpg` | `data-status="ALERT"` · A-ทั่วไป | M | UI | A |
| TC-R3-3 | R3 สูงกว่าเส้น truck 8 | FR-05 · R3 | P0 · L(staff1) | S-SEND → S-WAIT | `c7_b0_t9.jpg` | `data-status="ALERT"` · A-ทั่วไป | M | UI | A |
| TC-R4-1 | R4 ต่ำกว่าเส้น S 320 | FR-03 · FR-05 · R4 | P0 · L(staff1) | S-SEND → S-WAIT · `GET /api/items` | `c5_b0_t0_s319.jpg` 640×319 | `data-status="INVALID"` · A-ทั่วไป · `/api/items` `width=640` `height=319` | M | UI | A |
| TC-R4-2 | R4 เท่ากับเส้น S 320 | FR-03 · FR-05 · R4 | P0 · L(staff1) | S-SEND → S-WAIT · `GET /api/items` | `c5_b0_t0_s320.jpg` 640×320 | `data-status="OK"` · A-ทั่วไป · `height=320` | M | UI | A |
| TC-R4-3 | R4 สูงกว่าเส้น S 320 | FR-03 · FR-05 · R4 | P0 · L(staff1) | S-SEND → S-WAIT · `GET /api/items` | `c5_b0_t0_s321.jpg` 640×321 | `data-status="OK"` · A-ทั่วไป · `height=321` | M | UI | A |
| TC-R4-4 | R4 ด้านสั้นเป็นด้านกว้าง (แนวตั้ง) และ PNG · ตรวจจากภาพจริง (ข้อมูลเสริม R4-4 · R4-5 · R4-6) | FR-05 · R4 · G2 | P0 · L(staff1) | S-SEND ทีละไฟล์ 3 ชุด → S-WAIT ทั้ง 3 | `c5_b0_t0_p319.jpg` 319×640 · `c5_b0_t0_p320.jpg` 320×640 · `c5_b0_t0_s319.png` 640×319 | `INVALID` · `OK` · `INVALID` ตามลำดับ · A-ทั่วไป | M | UI | A |
| TC-PRI-1 | G7: R4 + R3 → `INVALID` ชนะ `ALERT` | FR-05 · G7 · R4 · R3 | P0 · L(staff1) | S-SEND → S-WAIT | `c2_b0_t8_s319.jpg` 640×319 | `data-status="INVALID"` (ไม่ใช่ `ALERT`) · A-ทั่วไป | M | UI | A |
| TC-PRI-2 | G7 ชนกันในภาพปกติ: R3 + R2 → `ALERT` · R1 + R2 ทั้งคู่ `WARN` · R1 `ALERT` + R2 + R3 (ข้อมูลเสริม PRI-2 · PRI-3 · PRI-4) | FR-05 · G7 · R1 · R2 · R3 | P0 · L(staff1) | S-SEND ทีละไฟล์ 3 ชุด → S-WAIT ทั้ง 3 | `c2_b0_t8.jpg` · `c9_b0_t7.jpg` · `c11_b10_t10.jpg` (T 31) | `ALERT` · `WARN` · `ALERT` ตามลำดับ · A-ทั่วไป | M | UI | A |
| TC-MOCK-1 | ชื่อไฟล์ไม่ตรงรูปแบบ → ค่าตั้งต้น `c5_b0_t0` | FR-12 · FR-05 · R1 | P0 · L(staff1) | S-SEND → S-WAIT · `GET /api/items` | `photo.jpg` 640×640 | `data-status="OK"` · `car 5 bus 0 truck 0` · A-ทั่วไป | M | UI | A |
| TC-MOCK-2 | ส่วนต่อท้ายชื่อ และค่าเกิน 999 (ข้อมูลเสริม MOCK-2 · MOCK-3) | FR-12 · FR-05 · R1 | P0 · L(staff1) | S-SEND ทีละไฟล์ 2 ชุด → S-WAIT · `GET /api/items` | `c16_b0_t0_a.jpg` · `c1000_b0_t0.jpg` | `c16_b0_t0_a` → `WARN` (`car 16`) · `c1000_b0_t0` → `OK` (`car 5 bus 0 truck 0` ค่าตั้งต้น ไม่ใช่ 1000/ALERT) · A-ทั่วไป | M | UI | A |

### 5.2 กลุ่ม B · การส่งชุด คิว Dispatcher และ upstream (12 ข้อ)

| รหัส | ชื่อ | FR/BR | เงื่อนไขก่อน | ขั้นตอน | ข้อมูล | ผลที่คาด | ระดับ | ช่องทาง | กลุ่ม |
|---|---|---|---|---|---|---|---|---|---|
| TC-G1-1 | G1 ขนาดชุด 0 · 1 · 2 · 29 · 30 · 31 | FR-02 · FR-03 · G1 | P0 · L(staff1) | S-COUNT → S-SEND ชุดปกติขนาด 0 (กดส่งโดยไม่เลือกไฟล์) · 1 · 2 · 29 · 30 · 31 แยกกัน · S-COUNT หลังแต่ละชุด · ยิงซ้ำชุด 0 และ 31 ผ่าน `POST /api/submit` | `c5_b0_t0_b01…b31.jpg` (ชุด n ใช้ `b01…bNN`) | จำนวนแถวเพิ่ม +0 · +1 · +2 · +29 · +30 · +0 · ชุด 0 และ 31 แสดง `submit-error` · API ตอบ 4xx (ไม่ใช่ 2xx · ไม่ใช่ 429) · แถวที่รับได้ `data-status` สุดท้าย `OK` ครบ | M | UI + API | B |
| TC-G2-1 | G2 ขนาดไฟล์ 5,242,879 · 5,242,880 · 5,242,881 ไบต์ | FR-02 · G2 | P0 · L(staff1) | S-COUNT → S-SEND ทีละไฟล์ 3 ชุด → S-COUNT หลังแต่ละชุด | `c5_b0_t0_sz5242879.jpg` · `c5_b0_t0_sz5242880.jpg` · `c5_b0_t0_sz5242881.jpg` | +1 · +1 · +0 · ชุดที่ 3 แสดง `submit-error` (API 4xx) · 2 แถวที่รับได้ `OK` | M | UI + API | B |
| TC-G2-2 | G2 ชนิดไฟล์จาก magic bytes · ปฏิเสธทั้งชุด (atomic) | FR-02 · G2 | P0 · L(staff1) | S-COUNT → (ก) PNG จริง 1 ไฟล์ (ข) `fake.jpg` + JPEG ปกติ 2 ไฟล์ในชุดเดียว (ค) GIF 1 ไฟล์ (ง) GIF + JPEG 1 ไฟล์ · S-COUNT หลังแต่ละชุด | `c5_b0_t0_png.png` · `c5_b0_t0_fake.jpg` + `c5_b0_t0_b01.jpg` `c5_b0_t0_b02.jpg` · `c5_b0_t0_gif.gif` (+ `c5_b0_t0_b03.jpg`) | (ก) +1 ได้ `OK` · (ข) (ค) (ง) +0 ทุกชุด (ไฟล์ปกติในชุดก็ไม่ถูกบันทึก) · แสดง `submit-error` · API 4xx | M | UI + API | B |
| TC-G3-1 | G3 ชุดด่วน 4 · 5 · 6 และ `data-urgent` | FR-02 · FR-03 · FR-06 · G3 | P0 · L(staff1) | S-SEND(ด่วน) ชุด 4 · 5 · 6 แยกกัน · S-COUNT · S-WAIT · ส่งชุดปกติ 1 ไฟล์เปรียบเทียบ | `c5_b0_t0_d01…d04` · `d01…d05` · `d01…d06` · ปกติ `c5_b0_t0_b01.jpg` | +4 · +5 · +0 (ชุด 6 แสดง `submit-error` · API 4xx) · แถวด่วนทุกแถว `data-urgent="true"` · แถวปกติ `data-urgent="false"` · ทุกแถว `OK` | M | UI + API | B |
| TC-G4-1 | G4 ลำดับ 4 : 1 (V9) และกรณีไม่มีปกติรอ · สถานะ Outbox ก่อนหยิบ | FR-03 · FR-04 · FR-06 · FR-12 · G4 | P0-หยุด · L(staff1) | (1) ส่งปกติ 10 → ด่วน 5 → ด่วน 5 (ชุดละ 1 คำขอ) · ตรวจแถวขณะหยุด · `{"paused":false}` · S-WAIT ทั้ง 20 (2) P0-หยุด · ด่วน 5 + ด่วน 5 → เปิด → S-WAIT ทั้ง 10 | ปกติ `c5_b0_t0_n01…n10` · ด่วน `c5_b0_t0_u01…u05` · `u06…u10` | ขณะหยุด: ทุกแถว `data-status="QUEUED"` · `data-seq=""` · `data-attempts="0"` · (1) `data-seq` 1–4 = `u01–u04` · 5 = `n01` · 6–9 = `u05–u08` · 10 = `n02` · 11–12 = `u09–u10` · 13–20 = `n03–n10` · ไม่มีด่วนติดกันเกิน 4 ขณะมีปกติรอ · seq ของด่วนทุกแถว < seq ของ `n03` · seq ไม่ซ้ำและต่อเนื่อง 1…20 (2) `data-seq` 1–10 = `u01…u10` ตามลำดับรับ | M | UI + API | B |
| TC-G5-1 | G5 ลองซ้ำ ≤ 3 ครั้ง: `ok` · `fail2` · `poison` · ส่ง `poison` ซ้ำ | FR-04 · FR-12 · G5 | P0 · L(staff1) · จดจำนวนบรรทัด `nginx_access.log` ก่อนเริ่ม | S-SEND ชุดปกติ 3 ไฟล์ → S-WAIT ทั้ง 3 → นับบรรทัดล็อกใหม่ → S-SEND `poison` อีกชุด → S-WAIT | `c5_b0_t0_ok.jpg` · `c5_b0_t0_fail2.jpg` · `c5_b0_t0_poison.jpg` | `ok` → `OK` · `data-attempts="1"` · `fail2` → `OK` · `"3"` · `poison` → `ERROR` · `"3"` (ไม่มีครั้งที่ 4) · บรรทัดล็อกใหม่ของชุดแรก = 7 โดย status 500 = 5 (`fail2` 2 + `poison` 3) · `poison` ชุดที่ 2 ได้แถวใหม่ (2 แถว `data-item` เดียวกัน) `ERROR`/`3` · seq ใหม่ · แถวเดิมไม่เปลี่ยน · `/api/items` ของแถว ERROR มี `lastError` ไม่ว่าง | M | UI + API | B |
| TC-G6-1 | G6 คิวปกติ 199 · 200 · 201 → 429 `Retry-After: 60` · ด่วนยังรับ (V11) | FR-02 · FR-03 · FR-09 · G6 · G3 | P0-หยุด · cookie ของ `staff1` และ `staff2` | ส่งปกติผ่าน `POST /api/submit` 6 × 30 + 19 = 199 สลับ `staff1`/`staff2` → ส่งปกติ 1 (รวม 200) → ส่งปกติ 1 (รวม 201) ทั้งผ่าน API และ UI (`staff2`) → ส่งด่วน 5 → L(admin1) เปิด `/telemetry` | `c5_b0_t0_b01…b30` (ใช้ซ้ำทุกชุด) · `b31` · ด่วน `c5_b0_t0_d01…d05` | 199 รับ (2xx) · 200 รับ · 201 → HTTP **429** + header `Retry-After: 60` · UI แสดง `submit-error` · S-COUNT ไม่เพิ่ม · ด่วน 5 รับ (2xx · +5) · `telemetry-pending` = `200` (ด่วนไม่นับ) · หลังทดสอบ `{"paused":false}` | M | API + UI | B |
| TC-G6-2 | G6 สูตร `Retry-After` ที่ส่วนเกิน 8 · 9 · 16 · 17 | FR-02 · G6 | P0-หยุด · เติมคิวปกติให้ P = 200 (เหมือน TC-G6-1) | ส่งปกติ n = 8 · 9 · 16 · 17 แยกกันผ่าน `POST /api/submit` · S-COUNT ทุกครั้ง | `c5_b0_t0_b01…b17` | HTTP 429 ทุกครั้ง · `Retry-After` = `60` · `120` · `120` · `180` ตามลำดับ (max(60, ⌈(P+n−200)÷8⌉×60)) · บันทึก 0 แถวทุกครั้ง | M | API | B |
| TC-TEL-1 | `/telemetry` นับคิวปกติสด · อัปเดตเอง · ชื่อ upstream ตรง `X-Upstream` | FR-09 · G6 · G12 | P0-หยุด · L(staff1) ในแท็บ 1 · L(admin1) เปิด `/telemetry` แท็บ 2 | staff1 ส่งปกติ 5 + ด่วน 2 → ดูแท็บ admin1 โดยไม่ reload → `{"paused":false}` → ดูอีกครั้งโดยไม่ reload → ตรวจ `upstream-row` (จำนวนแถว · `data-state` · `data-count`) แยกจาก `result-row` (`data-upstream` เทียบ `X-Upstream` ในล็อกตาม `data-request-id`) | ปกติ `c5_b0_t0_b01…b05` · ด่วน `c5_b0_t0_d01…d02` | `telemetry-pending` = `5` ภายใน ≤ 4 วินาที (รอบอัปเดต 2 วินาที) · หลังเปิด Dispatcher เป็น `0` ภายใน ≤ 10 วินาที · `upstream-row` = 2 แถว · `data-state="up"` ทั้งคู่ · ผลรวม `data-count` = 7 และ `data-count` แต่ละแถวเท่าจำนวนคำขอ status 200 ของ upstream นั้นในล็อกช่วงทดสอบ (จับคู่ตามลำดับ `mock-ai-0/1` ↔ IP ในล็อก ถ้าจับคู่ไม่ได้ ตรวจเฉพาะผลรวม) · `result-row` `data-upstream` ทุกแถวเป็น `ip:port` และตรงช่อง upstream ของบรรทัดล็อก `request_id` เดียวกัน · **ไม่** เทียบ string ของ `upstream-row` กับ `result-row` · ถ้าชื่อใน `upstream-row` ไม่ใช่ `ip:port` บันทึกเป็นข้อสงสัย Q-1 (ไม่นับเป็น fail ของ TC) | S | UI | B |
| TC-LB-1 | V15 กระจาย 2 upstream + ความเร็วชุด 30 ภาพ ≤ 60 วินาที | FR-04 · FR-09 · FR-12 · FR-15 · G4 | P0 · L(staff1) · จดจำนวนบรรทัดล็อกก่อนส่ง | S-SEND ชุดปกติ 30 → จับเวลาจากคลิก `submit-send` จนทั้ง 30 แถวได้สถานะสุดท้าย → L(admin1) `/telemetry` → อ่านบรรทัดล็อกใหม่ | `c5_b0_t0_lb01…lb30.jpg` | 30 แถว `OK` · `data-attempts="1"` · `data-seq` 1…30 ไม่ซ้ำ · เวลาถึงสถานะสุดท้ายครบ ≤ **60 วินาที** · `data-upstream` ของ `result-row` มี 2 ค่า · `upstream-row` 2 แถว `data-count` > 0 ทั้งคู่ (ผลรวม 30) · `telemetry-pending` = `0` · ล็อกมีบรรทัดใหม่ status 200 ≥ 30 บรรทัด ช่อง upstream 2 ที่อยู่ และช่องท้ายเป็น tag `hw-2a-…` ตรงกับ `build-stamp` | M | UI + log | B |
| TC-FO-1 | V16 Failover: หยุด `mock-ai-1` แล้วส่ง 20 ภาพ | FR-04 · FR-09 · FR-12 · G5 | P0 · ได้รับอนุญาตคำสั่ง `docker compose stop/start mock-ai-1` ในบล็อกที่รัน · รันเป็นข้อสุดท้ายของกลุ่ม B | `docker compose stop mock-ai-1` → รอ 10 วินาที → L(staff1) S-SEND ชุดปกติ 20 → S-WAIT ทั้ง 20 → L(admin1) `/telemetry` (รอ ≤ 35 วินาที) → `finally`: `docker compose start mock-ai-1` + P0 → รอให้ NGINX เห็น 2 upstream → L(staff1) ส่ง 10 ภาพผ่าน UI และ S-WAIT ทั้ง 10 | `c5_b0_t0_fo01…fo20.jpg` และ `c5_b0_t0_fo01…fo10.jpg` หลังคืนระบบ | ครบ 20 แถวสถานะสุดท้าย **ไม่มี `ERROR`** (ทั้งหมด `OK`) ภายใน ≤ 60 วินาที · `data-attempts` ≤ 3 · `data-upstream` ของทั้ง 20 แถวเป็น upstream ที่ยังทำงาน (1 ค่า) · `upstream-row` ของ `mock-ai-1` `data-state="down"` อีกแถว `up` · หลังเปิดคืนครบ 10 แถวสถานะ `OK` และ `data-upstream` รวม 2 ค่า | M | UI + CLI | B |
| TC-SEC-1 | NGINX ตรวจ `Authorization: Bearer` · `X-Request-Id`/`X-Upstream` ตรงกับล็อกและแถวผล | FR-04 · FR-12 · G5 | P0 · L(staff1) | `curl POST :8080/v1/detect` (ก) ไม่มี header (ข) `Bearer wrong` (ค) `X-API-Key: hw-mock-key` อย่างเดียว (ง) `Bearer hw-mock-key` → ค้น `X-Request-Id` ในล็อก · แล้ว S-SEND ผ่านเว็บ → S-WAIT → ค้น `data-request-id` ในล็อก | `c7_b3_t0.jpg` | (ก)(ข)(ค) HTTP 401 · (ง) 200 · body `answer = {"car":7,"bus":3,"truck":0}` · header `X-Request-Id` 32 hex · `X-Upstream` `ip:port` · ล็อกมีบรรทัด `request_id` เดียวกัน status 200 upstream เดียวกับ header · แถวเว็บ: `data-request-id` พบในล็อก 1 บรรทัด status 200 และช่อง upstream = `data-upstream` · `data-status="OK"` | M | API + CLI + UI | B |

### 5.3 กลุ่ม C · ล็อกอิน สิทธิ์ แก้ผล รายงาน หน้าผล และฝั่ง AI (15 ข้อ)

| รหัส | ชื่อ | FR/BR | เงื่อนไขก่อน | ขั้นตอน | ข้อมูล | ผลที่คาด | ระดับ | ช่องทาง | กลุ่ม |
|---|---|---|---|---|---|---|---|---|---|
| TC-LOGIN-1 | V1 health · ล็อกอินครบ 4 บัญชี · `build-stamp` ทุกหน้า · ออกจากระบบ | FR-01 · FR-11 · G12 | P0 | `GET /api/health` → L(แต่ละบัญชี) → เปิดหน้าที่บัญชีนั้นเข้าได้ อ่าน `build-stamp` · `GET /api/auth/me` · อ่าน cookie · `POST /api/auth/logout` → `GET /api/auth/me` | บัญชี `staff1` `staff2` `reviewer1` `admin1` รหัส `Hw-test-pass` | health 200 `{"status":"ok"}` · ล็อกอินแล้วออกจาก `/login` ไปหน้าหลักของบทบาท (`staff*` → `/submit` · `admin1` → `/telemetry`) · `/api/auth/me` 200 ชื่อผู้ใช้ตรง · cookie session `HttpOnly` และ `SameSite=Lax` · `build-stamp` บน `/login` `/submit` `/results` `/report` `/telemetry` มี `hw-2a-` · `mock` · short commit (`nogit` หรือ 7 hex) · เวลา UTC ห่างเวลาเครื่องทดสอบ ≤ 5 นาที · หลัง logout `/api/auth/me` 401 | M | UI + API | C |
| TC-LOGIN-2 | รหัสผิด · ผู้ใช้ไม่มี · ไม่ล็อกอิน | FR-01 · FR-10 · G12 | P0 · ไม่มี cookie | ล็อกอิน `staff1`/`hw-test-pass` (จงใจเปลี่ยน H เป็นตัวพิมพ์เล็กจากรหัสจริง `Hw-test-pass` เพื่อให้เป็นรหัสผิด ไม่ใช่ typo) · `staff9`/`Hw-test-pass` · เปิด `/results` `/submit` โดยไม่ล็อกอิน · `GET /api/items` · `POST /api/submit` ไม่มี cookie | — | 2 กรณีแรก: อยู่ `/login` + `login-error` มองเห็น · ไม่มี session cookie · `/results` `/submit` → พากลับ `/login` (หรือ 403) · `GET /api/items` → 401 · `POST /api/submit` → 401 | M | UI + API | C |
| TC-G12-1 | V14 แยกเขต: `staff2` ไม่เห็น `U1` · `reviewer1` เห็นทั้ง 2 เขต | FR-06 · FR-10 · G12 | P0 · L(staff1) ส่ง 1 ภาพ · L(staff2) ส่ง 1 ภาพ · รอสถานะสุดท้าย | เปิด `/results` และ `GET /api/items` ด้วย `staff2` · `staff1` · `reviewer1` | `staff1`: `c5_b0_t0_b01.jpg` · `staff2`: `c5_b0_t0_b02.jpg` | `staff2` เห็น 1 แถว `data-unit="U2"` ไม่มี `data-item="c5_b0_t0_b01.jpg"` (UI และ API) · `staff1` เห็นเฉพาะ `U1` 1 แถว · `reviewer1` เห็น 2 แถว (`U1` + `U2`) | M | UI + API | C |
| TC-G12-2 | V14 เมทริกซ์สิทธิ์หน้าและ API (รวม G8 สิทธิ์) | FR-07 · FR-10 · G12 · G8 | P0 · มีแถว `WARN` ของ `staff1` 1 แถว (`id` จาก `/api/items` ของ reviewer1) | ต่อบัญชี: เปิด `/submit` `/results` `/report` `/telemetry` · `POST /api/submit` · `POST /api/items/:id/override` · `GET /api/report/csv?date=<วันนี้>` | แถว `c16_b0_t0.jpg` · ไฟล์ส่ง `c5_b0_t0_b01.jpg` · เหตุผล `แก้ไขทดสอบสิทธิ์` | `staff1`/`staff2`: `/report` `/telemetry` → 403 · ไม่มีปุ่ม `override-open` (0 ปุ่ม) · override API 403 · CSV API 403 · `admin1`: `/submit` `/results` `/report` → 403 (หรือ `/login`) · `/telemetry` 200 · `POST /api/submit` 403 · override API 403 · `reviewer1`: `/telemetry` 403 · `/submit` 403 · `POST /api/submit` 403 · `/results` `/report` 200 · ไม่มีแถวใหม่และสถานะแถว `WARN` ไม่เปลี่ยนหลังคำขอที่ถูกปฏิเสธ | M | UI + API | C |
| TC-G8-1 | V12 เหตุผล 9 · 10 (trim) · 11 code point ไทย · ช่องว่างล้วน · สถานะเดิมคงอยู่ | FR-07 · G8 | P0 · L(staff1) ส่ง 2 ภาพ `WARN` · L(reviewer1) | `override-open` แถวที่ 1 → `override-status=OK` → `override-reason` = `123456789` → `override-submit` → ตรวจ → ปุ่ม "ยกเลิก" · ซ้ำด้วยช่องว่าง 10 ตัว · ซ้ำด้วย `  1234567890  ` · แถวที่ 2 ใช้ `นับรถบัสเกิน` · ยิง API ด้วยเหตุผล 9 ตัว · หลัง override สำเร็จ: ตรวจคำตอบของ override API (ช่องทางดูประวัติตาม Q-2) หาฟิลด์ประวัติ (ผู้แก้ `reviewer1` · เวลา · เหตุผล · สถานะก่อน `WARN`/หลัง `OK`) assert ทุกฟิลด์ (บันทึกเวลาที่ส่งคำขอไว้เทียบ) | `c16_b0_t0.jpg` · `c17_b0_t0.jpg` | 9 ตัว และช่องว่างล้วน → `override-error` มองเห็น · `data-status` ยัง `WARN` · API 4xx · 10 ตัวหลัง trim → รับ: แถว 1 `data-status="OK"` `data-original-status="WARN"` · 11 code point → รับ: แถว 2 `OK`/`WARN` · `/api/items` `status=OK` `originalStatus=WARN` · reload แล้วค่าคงเดิม · ผลตอบของ override ที่สำเร็จมี `editedBy` = `reviewer1` · `editedAt` เป็นเวลา UTC (ISO) ไม่เกิน 60 วินาทีจากเวลาที่ส่ง · `reason` = ค่าหลัง trim (เช่น `1234567890`) · `statusBefore` = `WARN` (สถานะหลัง = `OK`) | M | UI + API | C |
| TC-G9-1 | V13 อัตรา OK รายวัน · ไม่นับ INVALID/ERROR · ตัวหาร 0 = `NA` | FR-08 · G9 · G10 · G12 | P0 · L(staff1) ส่ง U1 ครบ 14 · L(staff2) ส่ง U2 2 · รอสถานะสุดท้ายครบ · L(reviewer1) | เปิด `/report` (ไม่เปลี่ยนวันที่) → อ่าน `report-row` → เปลี่ยน `report-date` เป็นเมื่อวาน → อ่านอีกครั้ง | U1: OK 7 `c5_b0_t0_b01…b07` · WARN 2 `c16_b0_t0.jpg` `c16_b0_t0_a.jpg` · ALERT 1 `c31_b0_t0.jpg` · INVALID 3 `c5_b0_t0_s319.jpg` `c5_b0_t0_s319.png` `c5_b0_t0_p319.jpg` · ERROR 1 `c5_b0_t0_poison.jpg` · U2: `c5_b0_t0_s319.jpg` + `c5_b0_t0_poison.jpg` | `report-date` = วันนี้ Asia/Bangkok · U1: `data-ok-rate="70.0"` `data-alert="none"` `data-total="14"` `n-ok 7` `n-warn 2` `n-alert 1` `n-invalid 3` `n-error 1` · U2: `data-ok-rate="NA"` `data-alert="none"` `data-total="2"` `n-invalid 1` `n-error 1` · วันเมื่อวาน: ไม่มีแถวหรือ `data-total="0"` (ไม่มีรายการของวันนี้ปน) | M | UI | C |
| TC-G9-2 | V13 อัตราเปลี่ยนตามการแก้ผล · ปัดครึ่งขึ้น 1/16 → 6.3 · 2/3 → 66.7 | FR-07 · FR-08 · G9 · G8 · G10 | (ก) ข้อมูลเดียวกับ TC-G9-1 (ข) P0 · OK 1 + WARN 15 (ค) P0 · OK 2 + ALERT 1 | (ก) reviewer1 แก้ WARN `c16_b0_t0.jpg` → OK เหตุผล `ตรวจภาพแล้วปกติ` → `/report` (ข)(ค) ส่งข้อมูล → `/report` | (ข) `c5_b0_t0_b01.jpg` + WARN 15 = `c16_b0_t0.jpg` คัดลอกเป็น `test/fixtures/gen/c16_b0_t0_w01…w15.jpg` (ค) `c5_b0_t0_b01…b02` + `c31_b0_t0.jpg` | (ก) U1 `data-ok-rate="80.0"` (8 ÷ 10) `n-ok 8` `n-warn 1` `data-total="14"` คงเดิม (ข) `6.3` · `data-alert="red"` (ค) `66.7` · `red` | M | UI | C |
| TC-G10-1 | V13 สีแดงที่ค่าขอบ 69.9 · 70.0 · 70.1 | FR-08 · G10 · G9 | P0 ก่อนแต่ละกรณี · ส่งผ่าน API ด้วย `staff1` ชุดละ ≤ 30 · รอสถานะสุดท้ายครบ · L(reviewer1) | 3 กรณีแยกกัน → `/report` อ่านแถว U1 | (1) OK 51 + WARN 22 (2) OK 7 + WARN 3 (3) OK 47 + WARN 20 · OK ใช้ `c5_b0_t0_b01…b31` + `lb01…lb30` · WARN ใช้สำเนา `test/fixtures/gen/c16_b0_t0_wNN.jpg` | (1) `data-ok-rate="69.9"` `data-alert="red"` `data-total="73"` (2) `70.0` · `none` · `10` (3) `70.1` · `none` · `67` | M | UI + API | C |
| TC-G11-1 | V13 CSV: หัวคอลัมน์ลำดับเป๊ะ · ตัวเลขตรง `report-row` | FR-08 · G11 · G9 | ข้อมูลเดียวกับ TC-G9-1 (ก่อนแก้ผล) · L(reviewer1) | `/report` → คลิก `report-export-csv` (รอ download) · `GET /api/report/csv?date=<วันนี้>` · เทียบกับ `report-row` ทุกช่อง | — | ไฟล์ `roadcount-report-<วันนี้>.csv` · HTTP 200 · บรรทัด 1 = `date,unit,total,ok,warn,alert,invalid,error,ok_rate` ตรงทุกตัวอักษร · แถว `<วันนี้>,U1,14,7,2,1,3,1,70.0` · `<วันนี้>,U2,2,0,0,0,1,1,NA` · ทุกตัวเลขเท่ากับ `data-total` `data-n-*` `data-ok-rate` ของแถวเขตเดียวกัน · จำนวนแถวข้อมูล = จำนวน `report-row` | M | UI + API | C |
| TC-RES-1 | หน้า `/results` ≥ 300 แถวหน้าเดียว · ใหม่อยู่บน · ครบ `data-*` · ตัวกรองของผู้ตรวจทาน | FR-06 · G12 | P0 · L(staff1) ส่งปกติ 10 ชุด × 30 · ส่ง `c31_b0_t0.jpg` 1 · รอสถานะสุดท้ายครบ | L(reviewer1) `/results` รอแถว → นับ → ตรวจแถวบนสุด/ล่างสุด → ตั้งตัวกรองสถานะ `ALERT` → คืนค่าเริ่มต้น | `c5_b0_t0_lb01…lb30.jpg` × 10 ชุด · `c31_b0_t0.jpg` | `result-row` = 301 ในหน้าเดียว (ไม่มีปุ่มแบ่งหน้า) · แถวแรกคือ `c31_b0_t0.jpg` (ส่งล่าสุด) · ทุกแถวมีแอตทริบิวต์ครบ 9 ตัว (`data-item` `data-unit` `data-urgent` `data-status` `data-original-status` `data-seq` `data-attempts` `data-upstream` `data-request-id`) · ข้อความแถวแสดงจำนวน car bus truck · ตัวกรอง `ALERT` → 1 แถว · ค่าเริ่มต้นแสดงทั้งหมด 301 | S | UI | C |
| TC-AI-1 | FR-15 ตัวคำนวณ `status_agreement`/WAPE ตรงตัวอย่างคำนวณมือ (โจทย์หัวข้อ 6) | FR-15 · FR-14 · R1 · R2 · R3 · G7 | `python3` · ไม่ต้องใช้ GPU | (1) `python3 sut/ai/train/train.py selftest` (2) `PYTHONPATH=sut/ai/train python3 -c` เรียก `train.compute_metrics` กับ 4 ภาพตัวอย่าง แล้วเพิ่มภาพที่ 5 `answer=null` เฉลย (5,0,0) (3) `train.status_of` กับ 10 ค่าขอบ | ข้อมูลในคำสั่ง (4 ภาพของหัวข้อ 6) | (1) exit 0 · พิมพ์ `{"status_agreement": 50.0, "wape_car": 7.5, "wape_bus": 0.0, "wape_truck": 9.1}` และ `SELFTEST PASS` (2) 4 ภาพ → `50.0` · `7.5` · `0.0` · `9.1` · เพิ่มภาพ null → `40.0` · `17.8` · `0.0` · `9.1` (3) `c15` OK · `c16` WARN · `c30` WARN · `c31` ALERT · `c6_b4` OK · `c5_b5` WARN · `c9_b0_t7` WARN · `c8_b0_t8` ALERT · `c0_b0_t0` OK · `c0_b1_t0` WARN | M | CLI | C |
| TC-AI-2 | FR-15 `summarize.py` กับ latency สังเคราะห์: p95 nearest-rank · error rate เทียบ SLO · ความจุ · ช่วง Failover | FR-15 | สคริปต์สร้าง `test/fixtures/ai/loadgen_raw_synth.jsonl` และ `failover_timeline_synth.json` ตามสเปกข้อมูลในหัวข้อ 5.4 | `python3 sut/ai/loadgen/summarize.py test/fixtures/ai/loadgen_raw_synth.jsonl --timeline test/fixtures/ai/failover_timeline_synth.json --output test/evidence/ai/summary_synth.json` · ทำซ้ำกับ timeline ชุด B | `test/fixtures/ai/*_synth.*` (หัวข้อ 5.4) | exit 0 · `c1.levels`: n=1 `requests 20` `errors 0` `p95_ms 190.0` `pass true` · n=2 `p95_ms 600.0` `pass false` · n=4 `requests 100` `errors 1` `error_rate_pct 1.0` `pass false` (1% ไม่ < 1%) · `c1.capacity = 1` · แถว warm-up (t=5 s) · t=70 s และ `run=2` ไม่ถูกนับ · `c2`/`c3` `capacity 0` · failover ชุด A `errors_0_30 1` `errors_30_40 2` `errors_40_90 0` `pass true` · ชุด B (error ที่ t=40.0 s) `errors_40_90 1` `pass false` · ไฟล์ raw เสีย → exit 2 | M | CLI | C |
| TC-AI-3 | FR-15 `loadgen.py` และ `eval_hidden.py` ยิง NGINX จำลอง `:8080` | FR-15 · FR-12 · R1 | NGINX `:8080` ทำงาน · manifest สังเคราะห์ `test/fixtures/ai/manifest.csv` (`id` = `c7_b3_t0.jpg` `c8_b0_t8.jpg` `c16_b0_t0.jpg` `photo.jpg`) · `NONCE=testnonce001` · ป้ายเครื่อง `<TAG>` = ส่วนแรกของ `build-stamp` (ขั้น 0) | (0) อ่าน `build-stamp` จากหน้าเว็บ (หรือ `/login`) แล้วตัดส่วนแรกก่อน ` · ` เป็น `<TAG>` (รูป `hw-2a-<nonce6>`) · จดจำนวนบรรทัด `nginx_access.log` ก่อนยิง (1) `python3 sut/ai/loadgen/loadgen.py --config c3 --levels 1,2 --warmup 1 --duration 5 --manifest test/fixtures/ai/manifest.csv --images test/fixtures/files --nonce testnonce001 --tag <TAG> --output test/evidence/ai/loadgen_raw.jsonl` (2) `summarize.py` บนไฟล์นั้น `--warmup 1 --duration 5` (3) `python3 sut/ai/eval/eval_hidden.py --model trained` (manifest/images/nonce/tag เดียวกัน · `--output test/evidence/ai/predictions.jsonl`) (4) `--help` ของ `loadgen.py` `failover.py` `eval_hidden.py` | `test/fixtures/files/` 4 ไฟล์ | (1) exit 0 · ทุกบรรทัด `status 200` `error null` `tag` = `<TAG>` · `x_upstream` มี 2 ค่า (2) `c3` ทั้ง n=1, 2 `errors 0` `p95_ms` ≤ 500 `pass true` `capacity 2` (3) `wrote 4 ordered predictions` `errors=0` · ลำดับตาม sha256(nonce:id) = `c16_b0_t0` · `c7_b3_t0` · `c8_b0_t8` · `photo` · `answer` = (16,0,0) · (7,3,0) · (8,0,8) · (5,0,0) (4) exit 0 ทั้ง 3 · ใน `nginx_access.log` (อ่านอย่างเดียว · เฉพาะบรรทัดใหม่) บรรทัดที่ `request_id` ตรงกับ raw output ของ (1) และ (3) มี tag ท้ายบรรทัด = `<TAG>` ทุกบรรทัด · tag ใน raw output · tag ในล็อก · ป้ายใน `build-stamp` เป็นค่าเดียวกัน (ป้ายเครื่องคงที่ ไม่ใช่ค่าต่อคำขอ) | M | CLI | C |
| TC-AI-4 | FR-14 เตรียมข้อมูล: ตัวเลือกคำสั่ง · ตารางแปลง 12 → 3 คลาส · ไม่แตะ split `test` · ตรวจจำนวนขั้นต่ำ | FR-14 | `python3` · ไม่ดาวน์โหลด dataset (ต้องส่ง `--source` ที่มีอยู่จริงเสมอ เพราะ source ที่ไม่มีจะเรียก `load_dataset`) | (1) `prepare_data.py --help` · `train.py train --help` · `eval_val.py --help` (2) `PYTHONPATH=sut/ai/train python3 -c` อ่าน `CATEGORY_TO_CLASS` `TRAIN_COUNT` `VALIDATION_COUNT` (3) สร้าง source จิ๋ว `test/fixtures/ai/vehicles-mini/{train,validation,test}/images/*.jpg` (+ labels) แล้วเรียก `discover_images` (4) `prepare_data.py --source test/fixtures/ai/vehicles-mini --output test/evidence/ai/prep` | source จิ๋ว: train 4 · validation 2 · test 3 ภาพ 32×32 | (1) exit 0 · มี `--source` `--output` · `--dry-run` `--budget-min` (2) `5→0` · `1 3 4 7→1` · `2 6 8 9 10 11 12→2` (ตรง TEST-DATA หัวข้อ 4) · `2634` · `458` (3) ได้ 6 path ไม่มี path ใดอยู่ใต้ `test/` (4) exit ≠ 0 ข้อความ `Need at least 3092 eligible train/validation images; found 6` (นับไม่รวม `test`) · ไม่มีการดาวน์โหลด | M | CLI | C |
| TC-AI-5 | FR-16 Dashboard เปิดได้และมี 4 ช่อง | FR-16 | `DASHBOARD_PORT=18765` `TRAIN_RESULTS=test/fixtures/ai/train-mini` (มี `train-log.csv` `val-log.csv` สังเคราะห์ 3 แถว) | เปิด `python3 sut/dashboard/server.py` เบื้องหลัง → Playwright viewport 1280×720 เปิด `/` → `GET /api/live` → `GET /nope` → ปิด process | `test/fixtures/ai/train-mini/` | `/` 200 · `article.card` = 4 หัวข้อ `Vast.ai instance` · `GPU telemetry` · `Training curves` · `Evaluation progress` · มี `#utc` (นาฬิกา UTC เดินทุกวินาที) `#tag` `#phase` · `/api/live` 200 JSON มีคีย์ `latest` `gpus` `eval` `instance` `phase` `tag` · ค่า step/loss ตรงแถวสุดท้ายของ CSV สังเคราะห์ · `gpus.available=false` (ไม่มี nvidia-smi) ไม่ทำให้หน้าเสีย · `/nope` 404 | M | CLI + UI | C |

### 5.4 ข้อมูลสังเคราะห์ของ TC-AI-2 (เขียนลงไฟล์ตอนรัน)

- `level_start` ของแต่ละขั้นเป็นเวลา UTC คงที่ · ช่วงนับ [start + 10, start + 70) วินาที
- **c1 n=1 run=1:** 20 คำขอ `t_start` = 10, 12, …, 48 วินาที · latency 10, 20, …, 190 ms (19 คำขอ) + 600 ms (1 คำขอ) · status 200 ทุกคำขอ · เพิ่ม 1 คำขอ error ที่ t = 5 วินาที (warm-up) และ 1 คำขอ 200 ที่ t = 70 วินาที (นอกช่วง)
- **c1 n=1 run=2:** 1 คำขอ error (ต้องไม่ถูกนับเพราะใช้รอบแรก)
- **c1 n=2:** 20 คำขอ latency 100 ms × 18 + 600 ms × 2 → ค่าลำดับที่ ceil(0.95 × 20) = 19 คือ 600
- **c1 n=4:** 100 คำขอ latency 100 ms · 1 คำขอ status 500 → error rate 1.0% (ไม่ผ่านเพราะต้อง < 1%)
- **failover ชุด A:** `t0_utc` + `n_users 2` · คำขอที่ t = 5 (200) · 29.9 (500) · 30.0 (500) · 39.9 (500) · 45 (200) · 89 (200) **ชุด B:** ชุด A + คำขอ 500 ที่ t = 40.0
- ตรวจแล้วกับ `summarize.py` จริง (ระยะ D2) ได้ค่าตามคอลัมน์ผลที่คาดของส่วน c1

### 5.5 รายการ Test Case ขั้นต่ำ 17 ข้อของโจทย์ (หัวข้อ 9) · ครบ

| รหัสโจทย์ | อยู่ในแผน | ผลที่คาด |
|---|---|---|
| TC-R1-1 … TC-R1-6 | ✓ 6 ข้อ (กลุ่ม A) | `OK` · `WARN` · `WARN` · `WARN` · `ALERT` · `ALERT` |
| TC-R2-1 … TC-R2-3 | ✓ 3 ข้อ | `OK` · `OK` · `WARN` |
| TC-R3-1 … TC-R3-3 | ✓ 3 ข้อ | `WARN` · `ALERT` · `ALERT` |
| TC-R4-1 … TC-R4-3 | ✓ 3 ข้อ | `INVALID` · `OK` · `OK` |
| TC-PRI-1 | ✓ | `INVALID` |
| TC-MOCK-1 | ✓ | `OK` (ค่าตั้งต้น `c5_b0_t0`) |

ข้อมูลเสริมของ TEST-DATA หัวข้อ 2 รวมไว้ครบ: R2-4 + R2-5 → TC-R2-4 · R4-4 + R4-5 + R4-6 → TC-R4-4 · PRI-2 + PRI-3 + PRI-4 → TC-PRI-2 · MOCK-2 + MOCK-3 → TC-MOCK-2 (ทุกจุดข้อมูลเป็นขั้นตอนแยกที่ assert แยกกันใน TC นั้น)

---

## 6. ตาราง Traceability

### 6.1 Functional Requirements (FR-01 … FR-16)

| FR | ชื่อ | Test Case |
|---|---|---|
| FR-01 | เข้าสู่ระบบ | TC-LOGIN-1 · TC-LOGIN-2 |
| FR-02 | ส่งภาพเป็นชุด (atomic · 429) | TC-G1-1 · TC-G2-1 · TC-G2-2 · TC-G3-1 · TC-G6-1 · TC-G6-2 |
| FR-03 | Outbox (`QUEUED` · `attempts 0` · `seq` ว่าง · `urgent` · ขนาดภาพจริง) | TC-G4-1 · TC-G1-1 · TC-G3-1 · TC-G6-1 · TC-R4-1 · TC-R4-2 · TC-R4-3 |
| FR-04 | Dispatcher (ลำดับ · seq · Bearer · X-Request-Id/X-Upstream · ลองซ้ำ) | TC-G4-1 · TC-G5-1 · TC-SEC-1 · TC-LB-1 · TC-FO-1 |
| FR-05 | ตัวคิดสถานะ R1–R4 + G7 | TC-R1-1…TC-R1-6 · TC-R2-1…TC-R2-4 · TC-R3-1…TC-R3-3 · TC-R4-1…TC-R4-4 · TC-PRI-1 · TC-PRI-2 · TC-MOCK-1 · TC-MOCK-2 |
| FR-06 | หน้า `/results` | TC-RES-1 · TC-G12-1 · TC-G3-1 · TC-G4-1 |
| FR-07 | แก้ผล | TC-G8-1 · TC-G9-2 · TC-G12-2 |
| FR-08 | รายงานรายวัน + CSV | TC-G9-1 · TC-G9-2 · TC-G10-1 · TC-G11-1 |
| FR-09 | `/telemetry` | TC-TEL-1 · TC-LB-1 · TC-FO-1 · TC-G6-1 |
| FR-10 | สิทธิ์ G12 ระดับหน้าและ API | TC-G12-1 · TC-G12-2 · TC-LOGIN-2 |
| FR-11 | `build-stamp` และ health | TC-LOGIN-1 |
| FR-12 | โหมดจำลองและ API ทดสอบ | TC-MOCK-1 · TC-MOCK-2 · TC-G5-1 · TC-G4-1 · TC-SEC-1 · TC-FO-1 · TC-AI-3 |
| FR-13 | `BUG_MODE=1` | ชุดล่าบั๊ก D5 (หัวข้อ 7): TC-R1-1…TC-R1-6 · TC-R2-1…TC-R2-4 · TC-R3-1…TC-R3-3 · TC-R4-1…TC-R4-4 · TC-PRI-1 · TC-G3-1 · TC-G4-1 · TC-G5-1 · TC-G6-1 · TC-G6-2 |
| FR-14 | เตรียมข้อมูลและเทรน | TC-AI-4 · TC-AI-1 |
| FR-15 | Serving และการวัด | TC-AI-1 · TC-AI-2 · TC-AI-3 · TC-LB-1 |
| FR-16 | Live Training Dashboard | TC-AI-5 |

### 6.2 Business Rules (G1–G12 · R1–R4)

| BR | เรื่อง | Test Case |
|---|---|---|
| G1 | ขนาดชุด 1–30 | TC-G1-1 |
| G2 | ขนาด/ชนิดรายการ | TC-G2-1 · TC-G2-2 · TC-R4-4 |
| G3 | ชุดด่วน ≤ 5 | TC-G3-1 · TC-G6-1 |
| G4 | ลำดับ 4 : 1 | TC-G4-1 · TC-LB-1 |
| G5 | ลองซ้ำ ≤ 3 ครั้ง | TC-G5-1 · TC-FO-1 · TC-SEC-1 |
| G6 | เพดาน 200 + 429 | TC-G6-1 · TC-G6-2 · TC-TEL-1 |
| G7 | ลำดับสถานะ | TC-PRI-1 · TC-PRI-2 · TC-R3-1 · TC-AI-1 |
| G8 | การแก้ผล | TC-G8-1 · TC-G9-2 · TC-G12-2 |
| G9 | อัตราปกติรายวัน | TC-G9-1 · TC-G9-2 · TC-G10-1 · TC-G11-1 |
| G10 | สีแดง < 70.0 | TC-G10-1 · TC-G9-1 · TC-G9-2 |
| G11 | CSV | TC-G11-1 |
| G12 | สิทธิ์ | TC-G12-1 · TC-G12-2 · TC-LOGIN-1 · TC-LOGIN-2 · TC-TEL-1 · TC-G9-1 · TC-RES-1 |
| R1 | ความหนาแน่น | TC-R1-1…TC-R1-6 · TC-R2-4 · TC-PRI-2 · TC-MOCK-1 · TC-MOCK-2 · TC-AI-1 |
| R2 | สัดส่วนรถใหญ่ | TC-R2-1…TC-R2-4 · TC-PRI-2 · TC-AI-1 |
| R3 | รถบรรทุก ≥ 8 | TC-R3-1…TC-R3-3 · TC-PRI-1 · TC-PRI-2 · TC-AI-1 |
| R4 | ภาพเล็กเกิน | TC-R4-1…TC-R4-4 · TC-PRI-1 |

### 6.3 ความครอบคลุมชุดทดสอบของผู้สอน (V1–V17)

| V | เรื่อง | Test Case ในแผน |
|---|---|---|
| V1 | เปิดระบบ · health · 4 บัญชี · รหัสผิด · รายการปกติ `OK` | TC-LOGIN-1 · TC-LOGIN-2 · TC-MOCK-1 |
| V2 · V3 · V4 · V5 | R1 · R2 · R3 · R4 ที่ค่าขอบ | TC-R1-* · TC-R2-* · TC-R3-* · TC-R4-* |
| V6 | G7 | TC-PRI-1 · TC-PRI-2 |
| V7 | G1 30/31 · G2 ขีดจำกัดพอดีและเกิน | TC-G1-1 · TC-G2-1 · TC-G2-2 |
| V8 | ด่วน 5 รับ · 6 ปฏิเสธ · `data-urgent` | TC-G3-1 |
| V9 | ลำดับ 4 : 1 | TC-G4-1 |
| V10 | `fail2` · `poison` · รายการอื่นครบ | TC-G5-1 |
| V11 | 200 รับ · 201 → 429 + `Retry-After: 60` · ด่วนยังรับ | TC-G6-1 · TC-G6-2 |
| V12 | แก้ผล: สิทธิ์ · 9/10/11 · สถานะเดิม | TC-G8-1 · TC-G12-2 |
| V13 | อัตรา/สีแดง/INVALID/แก้ผล · CSV | TC-G9-1 · TC-G9-2 · TC-G10-1 · TC-G11-1 |
| V14 | `staff2` ไม่เห็น U1 · `admin1` ส่ง/แก้ไม่ได้ · `staff1` เปิด `/telemetry` ไม่ได้ | TC-G12-1 · TC-G12-2 |
| V15 | 30 รายการกระจาย 2 upstream | TC-LB-1 |
| V16 | หยุด `mock-ai-1` แล้ว 20 รายการไม่มี `ERROR` | TC-FO-1 |
| V17 | `BUG_MODE=1` ไม่ผ่าน ≥ 3 กติกา | ชุดล่าบั๊ก D5 (หัวข้อ 7) |

NFR ที่ตรวจได้ในโหมดจำลอง: NFR-01 (สูตร) TC-AI-2 · TC-AI-3 · NFR-03 TC-FO-1 · NFR-04 TC-LB-1 · NFR-05 TC-SEC-1 · TC-LOGIN-1 · NFR-06 TC-SEC-1 · TC-G8-1 · NFR-08 กลุ่ม A ทั้งหมด + GIF (Exit Criteria ข้อ 5)

---

## 7. ชุดล่าบั๊ก D5 (FR-13 · V17)

ใช้ TC เดิมไม่แก้ผลที่คาด รันกับเว็บที่เปิด `BUG_MODE=1` (ไม่เปิดดู `BUGS-SECRET.md`) · เน้นค่าขอบที่ off-by-one ได้ (`>` กับ `>=`)

| กติกา | Test Case | จุดที่ไวต่อบั๊ก |
|---|---|---|
| R1 | TC-R1-1 … TC-R1-6 | เส้น 16 และ 31 ทั้ง 2 ฝั่ง |
| R2 | TC-R2-1 … TC-R2-4 | 40% พอดี (`c6_b4_t0`) · T = 0 |
| R3 | TC-R3-1 … TC-R3-3 · TC-PRI-1 | truck 7/8 |
| R4 | TC-R4-1 … TC-R4-4 | 319/320 · แนวตั้ง · อ่านจากภาพจริง |
| G3 | TC-G3-1 | ด่วน 5/6 |
| G4 | TC-G4-1 | ด่วนติดกัน 4/5 |
| G5 | TC-G5-1 | attempts 3 / ครั้งที่ 4 |
| G6 | TC-G6-1 · TC-G6-2 | 200/201 · `Retry-After` 60/120/180 |

ผลบนเว็บปกติ (D4) ต้องผ่านทุกข้อในตารางนี้ก่อน · ผลบน `BUG_MODE=1` บันทึกใน `test/BUG-HUNT.md` พร้อมรหัส TC ที่จับได้

---

## 8. เกณฑ์ออก (Exit Criteria · ตัวเลข)

| # | เกณฑ์ | วัดจาก |
|---|---|---|
| EC-1 | TC ระดับ Must ผ่าน **100%** (46/46) ในรอบตัดสิน · หรือข้อที่ไม่ผ่านทุกข้อถูกจัดเป็น "เว็บผิด" และมีรายงานข้อบกพร่อง | `test/TEST-REPORT.md` |
| EC-2 | TC ทั้งหมดผ่าน **≥ 95%** (≥ 46 จาก 48) | `test/TEST-REPORT.md` |
| EC-3 | ข้อบกพร่องรุนแรงสูง (Critical/High) ที่ค้าง = **0** · ข้อบกพร่องรุนแรงกลางค้าง **≤ 2** และมีวิธีเลี่ยง | รายการข้อบกพร่องใน `TEST-REPORT.md` |
| EC-4 | ชุด 30 รายการ (TC-LB-1) ได้สถานะสุดท้ายครบภายใน **≤ 60 วินาที** ทุกรอบจาก 3 รอบ | เวลาที่สคริปต์บันทึก |
| EC-5 | GIF ครบ **48/48** TC ที่ `evidence/gif/TC-*.gif` · ทุกไฟล์ **≤ 3 MB** · ยาว **≤ 20 วินาที** · กว้าง 960 px · รวม **≤ 90 MB** | `ls -l` + `ffprobe` |
| EC-6 | รันทั้งชุด **3 รอบ** ติดกัน (แต่ละรอบเริ่มด้วย reset) แล้ว TC ที่ผลไม่คงที่ (ผ่านบ้างไม่ผ่านบ้าง) **≤ 2 ข้อ** และเป็น 0 ข้อในกลุ่ม A | ผลรัน 3 รอบ |
| EC-7 (D4) | Traceability: FR-01…FR-12 และ FR-14…FR-16 (**15/16**) และ BR **16/16** มี TC ที่ **ถูกรันจริงในรอบ D4** (เว็บปกติ) ≥ 1 ข้อ · TC ขั้นต่ำของโจทย์ **17/17** ถูกรัน · FR-13 มี TC อ้างอิงครบในหัวข้อ 6.1 (**16/16** ครอบคลุมเชิงเอกสาร) | หัวข้อ 6 + ผลรัน D4 |
| EC-7b (D5) | FR-13 ถูกวัดด้วยการรันชุดล่าบั๊กหัวข้อ 7 บนเว็บ `BUG_MODE=1` (ผลรวมกับ EC-9) · หลักฐานรอบ D5 = `test/BUG-HUNT.md` · ถ้ายังไม่มีเว็บโหมดบั๊ก ให้ระบุ "รอ D5" ใน TEST-REPORT ไม่นับเป็นความล้มเหลวของ D4 | `test/BUG-HUNT.md` |
| EC-8 | รันทั้งชุด 1 รอบเสร็จภายใน **≤ 30 นาที** และทุก TC ต้องไม่ทิ้ง Dispatcher ไว้ที่ `paused=true` หรือ `mock-ai-1` หยุดค้าง (ตรวจหลังจบ: `/telemetry` 2 upstream `up`) | log ของ runner |
| EC-9 (D5) | ชุดล่าบั๊กบนเว็บ `BUG_MODE=1` มี TC ไม่ผ่าน **≥ 3 กติกาต่างกัน** ในกลุ่ม R1–R4 · G3–G6 (V17) | `test/BUG-HUNT.md` · `test/evidence/bughunt/` |

---

## 9. การแบ่งกลุ่มสำหรับเขียนสคริปต์ (D4)

| กลุ่ม | ขอบเขต | Test Case | จำนวน | ไฟล์สคริปต์ที่แนะนำ |
|---|---|---|---|---|
| **A** | กติกาสถานะ R1–R4 · G7 · mock | TC-R1-1 · TC-R1-2 · TC-R1-3 · TC-R1-4 · TC-R1-5 · TC-R1-6 · TC-R2-1 · TC-R2-2 · TC-R2-3 · TC-R2-4 · TC-R3-1 · TC-R3-2 · TC-R3-3 · TC-R4-1 · TC-R4-2 · TC-R4-3 · TC-R4-4 · TC-PRI-1 · TC-PRI-2 · TC-MOCK-1 · TC-MOCK-2 | 21 | `test/e2e/tests/a-status.spec.ts` (data-driven จากตารางหัวข้อ 5.1) |
| **B** | การส่งชุดและคิว G1–G6 · ขนาด/ชนิดไฟล์ · ชุดด่วน · ลำดับ Dispatcher · retry · 429 · telemetry · 2 upstream · failover · NGINX | TC-G1-1 · TC-G2-1 · TC-G2-2 · TC-G3-1 · TC-G4-1 · TC-G5-1 · TC-G6-1 · TC-G6-2 · TC-TEL-1 · TC-SEC-1 · TC-LB-1 · TC-FO-1 | 12 | `test/e2e/tests/b-queue.spec.ts` (TC-FO-1 ข้อสุดท้าย) |
| **C** | ล็อกอิน · build-stamp · สิทธิ์ G12 · แก้ผล G8 · รายงาน/CSV G9–G11 · `/results` · ฝั่ง AI ผ่าน CLI | TC-LOGIN-1 · TC-LOGIN-2 · TC-G12-1 · TC-G12-2 · TC-G8-1 · TC-G9-1 · TC-G9-2 · TC-G10-1 · TC-G11-1 · TC-RES-1 · TC-AI-1 · TC-AI-2 · TC-AI-3 · TC-AI-4 · TC-AI-5 | 15 | `test/e2e/tests/c-access-report.spec.ts` · `test/e2e/tests/c-ai-cli.spec.ts` |
| รวม | | | **48** | Must 46 · Should 2 (TC-TEL-1 · TC-RES-1) |

ลำดับรันที่แนะนำ: กลุ่ม C ฝั่ง CLI (ไม่แตะเว็บ) → กลุ่ม A → กลุ่ม C ฝั่งเว็บ → กลุ่ม B (TC-FO-1 ท้ายสุด) · ทุก TC เริ่มด้วย P0 จึงรันแยกข้อได้

---

## 10. ประวัติการแก้

| วันที่ | รุ่น | สิ่งที่แก้ | ที่มา |
|---|---|---|---|
| 2026-12-12 | D2 | จัดทำแผนครั้งแรก 48 TC | T-D2 |
| 2026-12-12 | D3-fix | TC-TEL-1 · RK-3: แยกตรวจ `upstream-row` (`data-count` เทียบล็อก) กับ `result-row` (`ip:port` เทียบ `X-Upstream`) เลิกเทียบ string ข้ามตาราง · ความต่างของชื่อเป็นข้อสงสัย Q-1 | PR-1 (สูง) |
| 2026-12-12 | D3-fix | EC-7 แยกเป็น EC-7 (D4 · เว็บปกติ) กับ EC-7b (D5 · FR-13 ด้วยชุดล่าบั๊ก `BUG_MODE=1`) · ไม่ลบ TC ใด | PR-2 (สูง) |
| 2026-12-12 | D3-fix | TC-G8-1 · หัวข้อ 1.2: เพิ่มขั้นตรวจหาฟิลด์ประวัติ override ผ่านช่องทางผู้ใช้ และบันทึก "ตรวจประวัติไม่ได้" เป็นข้อจำกัดของ FR-07 หากไม่พบ | PR-3 (กลาง) |
| 2026-12-12 | D3-fix | TC-LOGIN-2: ระบุว่ารหัสผิดจงใจเปลี่ยนตัวพิมพ์ | PR-4 (ต่ำ) |
| 2026-12-12 | รอบ 2 | TC-AI-3: อ่านป้ายเครื่องจากส่วนแรกของ `build-stamp` ก่อน ส่งเป็น `--tag` และคาดว่า tag ใน raw output · ท้ายบรรทัด `nginx_access.log` (`request_id` ตรงกัน) · `build-stamp` เป็นค่าเดียวกัน (ตามโจทย์: ป้ายเครื่องคงที่ ไม่ใช่ค่าต่อคำขอ · รอบ 1 พบล็อกเป็นข้อความคงที่ ผู้พัฒนาแก้ให้อ่านจาก `STUDENT_TAG`) | TC-AI-3 รอบ 1 ไม่ผ่าน |
| 2026-12-12 | รอบ 2 | TC-G8-1: ตรวจประวัติจริงจากผลตอบ override (`editedBy` · `editedAt` ≤ 60 วินาที · `reason` หลัง trim · `statusBefore`=`WARN`) ตัดเงื่อนไข "ถ้าไม่มีให้บันทึก" · Q-2 ตอบแล้ว: ดูประวัติได้จากผลตอบของ override · หัวข้อ 1.2 ไม่ใช่ข้อกำหนดที่ตรวจไม่ได้อีก | ผู้พัฒนาเพิ่มฟิลด์ประวัติหลังรอบ 1 · PR-3 |
| 2026-12-12 | รอบ 3 | TC-FO-1: หลังเปิด `mock-ai-1` คืน รอจน NGINX เห็น 2 upstream แล้วส่ง 10 ภาพผ่าน UI; ทุกแถวต้อง `OK` และมี `data-upstream` ครบ 2 ค่า (แทน assertion 2 ภาพที่ขึ้นกับจังหวะ least_conn) | ยืนยันซ้ำพบ assertion เดิมไม่คงที่ทั้งโหมดบั๊กและปกติ: `test/evidence/bughunt/fo1-recheck/` |

จำนวน TC ยังคง 48 ข้อ (A 21 · B 12 · C 15) · FR-01…FR-16 และ BR ทุกข้อยังมี TC
