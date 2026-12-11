# PROMPTS · พรอมต์ที่ใช้จริงทุกขั้น (RoadCount · แทร็ก A)

บันทึกตามลำดับเวลา (UTC) · คำตอบของ AI แต่ละขั้นอยู่ใน [results/answers/](results/answers/) · ลำดับงานทั้งหมดอยู่ใน [WORKLOG.md](WORKLOG.md)

| ขั้น | เวลา (UTC) | เครื่องมือ / บัญชี | ไฟล์คำตอบ |
|---|---|---|---|
| A0 ตั้งโครง repo | 2026-12-11T04:28Z | Claude Code (VS Code) · Claude Opus 5.5 | [answers/A0-setup.md](results/answers/A0-setup.md) |
| A1 User Story | 2026-12-11T04:29Z | Claude Code (VS Code) · Claude Opus 5.5 | [answers/A1-user-stories.md](results/answers/A1-user-stories.md) |
| A2 Requirement | 2026-12-11T04:30Z | Claude Code (VS Code) · Claude Opus 5.5 | [answers/A2-requirements.md](results/answers/A2-requirements.md) |

---

## A0 · ตั้งโครง repository

พรอมต์จากผู้ใช้ (ข้อความจริง):

> เลขผู้สอบ 2 ธีรวัฒน์ ผ่องสกุล รหัสพนักงาน 33267
> ใช้ github owner teerawatmaew ได้เลย แล้วเริ่มงานได้ ติดอะไรแจ้งเลย

งานที่สั่งต่อให้ AI ทำ: สร้าง `cwn-id2-track-a` และ `cwn-id2-track-b` ตาม "โครงของ repository ที่ส่ง" ใน README โจทย์กลาง · เขียน README.md บนสุดตามแบบที่กำหนด · `submission.json` · `.gitignore` ที่กันไฟล์ลับ

## A1 · User Story

> อ่านบทสัมภาษณ์ลูกค้าในหัวข้อ 1.1 ของ problems/01_roadcount.md (บรรทัด 22–96) แล้วเขียน docs/USER-STORIES.md: User Story ≥ 15 เรื่อง · ทุกเรื่องมี Must / Should / Could · ผู้ใช้ในเรื่องเป็น 1 ใน 3 บทบาทของโจทย์ (ผู้ส่งงาน · ผู้ตรวจทาน · ผู้ดูแลระบบ) · อ้างบทพูดพร้อมเลขบรรทัดที่เป็นที่มาของแต่ละเรื่อง · Acceptance Criteria แบบ Given/When/Then ที่ใช้ค่าขอบจากตารางค่าขอบของโจทย์ · ใช้รูปแบบเดียวกับ example/A_sitefleet/docs/USER-STORIES.md

## A2 · Requirement

> เขียน docs/REQUIREMENTS.md จาก USER-STORIES.md, problems/01_roadcount.md และ README โจทย์กลาง: FR ครบทุกส่วนของระบบ (เว็บ · Outbox · Dispatcher · โหมดจำลอง · เทรน · Serving · Dashboard) · BR ครบ 16 ข้อ (G1–G12 และ R1–R4) ทุกกติกาที่มีตัวเลขมีค่าขอบ 3 จุดตรงกับโจทย์ · NFR ≥ 6 ข้อ ที่มีค่า SLO (p95 ≤ 500 ms · error < 1%) และเกณฑ์คุณภาพ (status_agreement ≥ 75.0 · ดีกว่า Baseline ≥ 5.0) ตัวเลขเดียวกับโจทย์ · ตาราง User Story → Requirement ที่ทุกเรื่อง Must มี Requirement ≥ 1 ข้อ
