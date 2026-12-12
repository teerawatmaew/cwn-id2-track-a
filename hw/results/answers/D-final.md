# ระยะ D รอบ 2–3 และสรุประยะ D · คำตอบของ AI (RoadCount)

เวลา: 2026-12-12T15:10:00Z · ไฟล์หลัก: [test/](../../test/) · [evidence/gif/](../../evidence/gif/) · บันทึกทีม: [D-run/agent-team/](D-run/agent-team/)

## รอบที่รัน

| รอบ | run id | บล็อก (บัญชี · วินาที) | ผล |
|---|---|---|---|
| 1 | `roadcount-test-20261212-114146` | T01–T10 (ดู [D-round1.md](D-round1.md)) | ok 10/10 · ผ่าน 46/48 ×3 · แก้ระบบ 3 จุด |
| 2 | `roadcount-test2-20261212-133255` | R01 yolo1 38 · R02 cyolo2 431 · R03 cyolo2 2,069 · R04 yolo1 290 | ok 4/4 · ผ่าน 48/48 ×3 · ล่าบั๊กล้ม 6 TC (รวม TC-FO-1) |
| 3 | `roadcount-test3-20261212-142528` | R05 cyolo2 1,231 · R06 yolo1 975 | ok 2/2 · TC-FO-1 ผ่าน 5/5 · ผ่าน 48/48 ×3 · ล่าบั๊กล้ม 5 TC |

- ตรวจผลรอบ 2 เอง: TC-FO-1 ล้มเฉพาะในโหมดบั๊ก จึงรันซ้ำเฉพาะข้อ → โหมดบั๊ก 3/3 ผ่าน · โหมดปกติ 2/3 ผ่าน = TC ไม่คงที่ (assertion ส่ง 2 ภาพแล้วต้องได้ 2 upstream ขึ้นกับจังหวะ least_conn) → รอบ 3 ให้ทีมแก้สคริปต์ (ส่ง 10 ภาพ) รันใหม่ทั้งชุด และแก้ผลล่าบั๊ก
- ตรวจผลรอบ 3 เอง: GIF 3 ไฟล์ถูกลด fps (2 · 5 · 8 fps) ขัดข้อกำหนด GIF 10 fps → แก้ `test/e2e/tools/to_gif.sh` ให้คง 10 fps (ลดสี/เร่งความเร็วแทน) สร้าง 3 ไฟล์ใหม่จากวิดีโอเดิม · แก้ตัวเลข GIF ใน TEST-REPORT

## ผลสุดท้ายเทียบเกณฑ์ D

| เกณฑ์ | ผล | ไฟล์ |
|---|---|---|
| D1 Charter ≥ 4 · บันทึกสำรวจครบทุกใบ | 5 Charter · EXPLORATION ครบ 5 ใบ | [CHARTERS.md](../../test/CHARTERS.md) · [EXPLORATION.md](../../test/EXPLORATION.md) |
| D2 TC ≥ 30 · ขั้นต่ำครบ · ทุก FR/BR มี TC · Exit Criteria ตัวเลข | 48 TC · ขั้นต่ำ 17/17 · FR-01–16 และ G1–G12 R1–R4 มี TC ทุกข้อ · Exit Criteria 9 ข้อ (+EC-7b) | [TEST-PLAN.md](../../test/TEST-PLAN.md) |
| D3 ตรวจไขว้ต่างค่าย | ผู้ตรวจ cyolo2 · Codex CLI · OpenAI / ผู้เขียน yolo1 · Claude Code · Anthropic · สูง 2 กลาง 1 ต่ำ 1 แก้ครบ | [PLAN-REVIEW.md](../../test/PLAN-REVIEW.md) · ledger รอบ 1 |
| D4 ผลรายข้อ + GIF ทุก TC | 48/48 ผ่าน × 3 การรัน · GIF 48 ไฟล์ 960 px 10 fps · ใหญ่สุด 2,939,297 ไบต์ · ยาวสุด 19.0 วินาที · รวม 58,412,131 ไบต์ · ข้อที่เคยล้มจัดสาเหตุครบ (เว็บผิด 1 · แผนผิดร่วมกับระบบผิด 1 · สคริปต์ผิด 1) | [TEST-REPORT.md](../../test/TEST-REPORT.md) · [results.json](../../test/e2e/results/results.json) |
| D5 ล่าบั๊ก | ไม่ดูเฉลย: 5 TC ล้มในโหมดบั๊ก (TC-R2-2 · TC-R3-2 · TC-PRI-2 · TC-G6-1 · TC-G6-2) · เทียบเฉลย: **จับได้ 3 จาก 3** | [BUG-HUNT.md](../../test/BUG-HUNT.md) · [evidence/bughunt/](../../test/evidence/bughunt/) |

## ลำดับ commit

1. `51bcf2c` ผลแบบไม่ดูเฉลย (ก่อนเปิด BUGS-SECRET)
2. commit ถัดไป: เติมส่วน "เทียบกับ BUGS-SECRET.md" ใน BUG-HUNT.md + บันทึกนี้

## หมายเหตุ

- ไม่เก็บไฟล์ทดสอบขนาด 5 MB 3 ไฟล์ (`fixtures/files/c5_b0_t0_sz52428*.jpg`) สร้างใหม่ได้ด้วย `python3 fixtures/make_fixtures.py`
- สแกนแล้วไม่มีอีเมล คีย์ `.env` หรือ storage state ใน `test/`
- เว็บกลับเป็น BUG_MODE=0 · health 200 · ข้อสังเกตที่ยังไม่แก้: `upstream-row` ใช้ชื่อ `mock-ai-0/1` แทนค่า `X-Upstream` (DESIGN เลือกไว้สำหรับโหมดจำลอง · ไม่กระทบ V15)
