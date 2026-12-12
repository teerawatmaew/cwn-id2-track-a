# D0 · คำตอบของ AI · เตรียมระยะ D (RoadCount)

เวลา: 2026-12-12T11:41:46Z · ไฟล์: [D-run/](D-run/) (make_graph.py · graph.json · blocks-d.json · env-check.txt · run_id.txt)

## เตรียมสภาพแวดล้อม

- ลบสำเนา BUGS-SECRET ของข้อ 1 ออกจาก container (ตรวจ sha256 แล้วตรงกับไฟล์ใน repo) · ค้นใต้ `/workspace/plans` เหลือ 0 ไฟล์
- หยุดเว็บของ Track B (`docker compose stop` · ไม่ลบ container หรือข้อมูล) เพราะใช้พอร์ต 3430 และ 8080 เหมือนกัน
- เปิดเว็บ RoadCount ด้วยชื่อโปรเจกต์ `roadcount` (เพิ่ม `COMPOSE_PROJECT_NAME=roadcount` ใน `.env` ของ container) จึงไม่ชนกับ container ของ Track B · health 200
- เครื่องมือทดสอบใช้ชุดเดิมจาก Track B: ffmpeg · Playwright 1.65.0 · Google Chrome · playwright-cli

## ข้อบกพร่องที่พบก่อนเริ่ม และแก้แล้ว

| อาการ | สาเหตุ | การแก้ |
|---|---|---|
| `POST /api/test/reset` ตอบ 500 เกือบทุกครั้ง (9 ใน 10 ครั้ง) | deadlock ใน PostgreSQL: reset ล็อกตาราง items (TRUNCATE) ก่อนแถว dispatcher_state แต่ Dispatcher ล็อกกลับลำดับ | [route.ts](../../app/web/app/api/test/reset/route.ts) ล็อกแถว dispatcher_state ก่อน TRUNCATE ให้ลำดับเดียวกับ Dispatcher · build ใหม่ · reset 30/30 ครั้ง = 200 รวมขณะมีงานค้าง 30 รายการ |

- ตรวจผลหลังแก้: ส่ง `c16_b0_t0` → `WARN` · `c6_b4_t0` → `OK` · `c8_b0_t8` → `ALERT`

## พื้นที่ทำงานแยกสำหรับทีมทดสอบ

- `/workspace/plans/roadcount-test/work`: docs/ (USER-STORIES · REQUIREMENTS · DESIGN · TEST-DATA) · spec/ (01_roadcount.md · README.md) · sut/ (สำเนาสคริปต์ฝั่ง AI และ dashboard สำหรับทดสอบ FR-14–16 ผ่าน CLI) · ไม่มีซอร์สโค้ดเว็บ · ไม่มี BUGS-SECRET
- กติกาในพรอมต์ทุกบล็อก: ทดสอบแบบกล่องดำ · ห้ามอ่านซอร์สเว็บหรือไฟล์นอกพื้นที่ทำงาน · ห้ามค้น/เปิด BUGS-SECRET · คำสั่ง docker ใช้ได้เฉพาะที่ระบุ

## แผน 10 บล็อก (ใส่บทเรียนจาก Track B ไว้ตั้งแต่รอบแรก)

| บล็อก | งาน | บัญชี |
|---|---|---|
| T01 | Charter ≥ 4 ใบ + สำรวจด้วย playwright-cli (D1) | yolo1 · Claude |
| T02 | Test Plan ≥ 30 TC + Traceability ทุก FR-01–16 + Exit Criteria (D2) | yolo1 · Claude |
| T03 | ตรวจไขว้ Test Plan (D3) | cyolo2 · Codex (ต่างค่าย) |
| T04 | แก้ข้อรุนแรงสูง + เติมผลการแก้ (D3) | yolo1 · Claude |
| T05 | โครง Playwright + เครื่องมือ GIF | cyolo2 · Codex |
| T06 | สคริปต์กลุ่ม A (R1–R4 · G7 · MOCK) | cyolo2 · Codex |
| T07 | สคริปต์กลุ่ม B (G1–G6 · telemetry · upstream · failover) | yolo1 · Claude |
| T08 | สคริปต์กลุ่ม C (login · สิทธิ์ · แก้ผล · รายงาน · AI ผ่าน CLI) | cyolo2 · Codex |
| T09 | รันทุก TC 3 รอบ + GIF + TEST-REPORT (D4) | cyolo2 · Codex |
| T10 | ล่าบั๊ก BUG_MODE=1 แบบไม่ดูเฉลย (D5) | yolo1 · Claude |

บทเรียนจาก Track B ที่ใส่ในพรอมต์: ทุก FR ต้องมี TC (ห้ามตัด) · การรันทดลองต้องไม่เขียนทับ results.json · GIF ต้องเล็กกว่า 3,000,000 ไบต์ · แอตทริบิวต์ที่ไม่มีให้อ่านเป็น null · ยืนยันด้วยวิธีที่สองก่อนสรุปว่าเว็บผิด · รันทั้งชุด 3 รอบในบล็อกเดียว

- run: `roadcount-test-20261212-114146` · โควตาก่อนรัน: Claude (yolo1) สัปดาห์ 44% · Codex (cyolo2) สัปดาห์ 28% (ข้อมูลเก่า 08:57)
