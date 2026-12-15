# PROMPTS · พรอมต์ที่ใช้จริงทุกขั้น (RoadCount · แทร็ก A)

บันทึกตามลำดับเวลา (UTC) · คำตอบของ AI แต่ละขั้นอยู่ใน [results/answers/](results/answers/) · ลำดับงานทั้งหมดอยู่ใน [WORKLOG.md](WORKLOG.md)

| ขั้น | เวลา (UTC) | เครื่องมือ / บัญชี | ไฟล์คำตอบ |
|---|---|---|---|
| A0 ตั้งโครง repo | 2026-12-11T04:28Z | Claude Code (VS Code) · Claude Opus 5.5 | [answers/A0-setup.md](results/answers/A0-setup.md) |
| A1 User Story | 2026-12-11T04:29Z | Claude Code (VS Code) · Claude Opus 5.5 | [answers/A1-user-stories.md](results/answers/A1-user-stories.md) |
| A2 Requirement | 2026-12-11T04:30Z | Claude Code (VS Code) · Claude Opus 5.5 | [answers/A2-requirements.md](results/answers/A2-requirements.md) |
| A3 Design | 2026-12-11T04:38Z | Claude Code (VS Code) · Claude Opus 5.5 | [answers/A3-design.md](results/answers/A3-design.md) |
| A4 Test data + bugs | 2026-12-11T05:08Z | Claude Code (VS Code) · Claude Opus 5.5 | [answers/A4-test-data-bugs.md](results/answers/A4-test-data-bugs.md) |
| B1 แตกงานเป็นบล็อก (dag-planner) | 2026-12-11T06:24Z | Claude Code (VS Code) · Claude Opus 5.5 + สกิล dag-planner ใน container multi-account-devtool | [answers/B1-blocks.md](results/answers/B1-blocks.md) |
| B2 DAG + Gantt + What-if (dag-planner KC-QUEST) | 2026-12-11T06:24Z | Claude Code (VS Code) · Claude Opus 5.5 + สกิล dag-planner · agent-team ใน container multi-account-devtool | [answers/B2-plan.md](results/answers/B2-plan.md) |
| B3-r1 ทีม AI รันจริง รอบ 1 + แก้แผน | 2026-12-11T07:08Z | Claude Code (VS Code) · Claude Opus 5.5 + dag-planner/agent-team · ทีม: yolo1 (Claude) + cyolo2 (Codex) | [answers/B3-run1.md](results/answers/B3-run1.md) |
| B3 ทีม AI รันจริง รอบ 2 + REPORT | 2026-12-11T07:34Z | Claude Code (VS Code) · Claude Opus 5.5 + dag-planner/agent-team · ทีม: yolo1 (Claude) + cyolo2 (Codex) | [answers/B3-report.md](results/answers/B3-report.md) |
| D0 เตรียมระยะ D · แก้ reset deadlock · กราฟทีมทดสอบ 10 บล็อก | 2026-12-12T11:41Z | Claude Code (VS Code) · Claude Opus 5.5 + agent-team · ทีม: yolo1 (Claude) + cyolo2 (Codex) | [answers/D0-prep.md](results/answers/D0-prep.md) |
| D1-D5 รอบ 1 ทีมทดสอบรอบ 1 + แก้ระบบตามข้อบกพร่องที่พบ | 2026-12-12T13:33Z | Claude Code (VS Code) · Claude Opus 5.5 + agent-team · ทีม: yolo1 (Claude) + cyolo2 (Codex) | [answers/D-round1.md](results/answers/D-round1.md) |
| D1-D5 ทีมทดสอบรอบ 2–3 · สรุประยะ D · เทียบเฉลยบั๊ก | 2026-12-12T15:10Z | Claude Code (VS Code) · Claude Opus 5.5 + agent-team · ทีม: yolo1 (Claude) + cyolo2 (Codex) | [answers/D-final.md](results/answers/D-final.md) |
| E ระยะ E ฉบับระหว่างทาง · DELIVERY.md · ตรวจตัวเอง | 2026-12-12T16:30Z | Claude Code (VS Code) · Claude Opus 5.5 | [answers/E-delivery.md](results/answers/E-delivery.md) |
| M-prep เตรียมระยะ M/C · ตรวจและซ้อมรันสคริปต์ก่อนเช่าเครื่อง | 2026-12-12T17:30Z | Claude Code (VS Code) · Claude Opus 5.5 + subagent | [answers/M-prep.md](results/answers/M-prep.md) |
| PUB เผยแพร่ repository แบบ Public | 2026-12-13T02:00Z | Claude Code (VS Code) · Claude Opus 5.5 | [answers/PUB-public-repo.md](results/answers/PUB-public-repo.md) |
| T0-nonce รับ nonce · ใส่ป้ายเครื่อง · สร้าง evidence-live | 2026-12-15T00:00Z | Claude Code (VS Code) · Claude Opus 5.5 | [answers/T0-nonce.md](results/answers/T0-nonce.md) |
| C-prep-1 ตรวจเว็บจาก GitHub ด้วยป้ายจริง | 2026-12-15T05:00Z | Claude Code (VS Code) · Claude Opus 5.5 | [answers/C-prep-1-fresh-github.md](results/answers/C-prep-1-fresh-github.md) |
| FALLBACK แผนสำรอง recorder / ชุดวัดผล · ราคาเครื่อง | 2026-12-15T06:00Z | Claude Code (VS Code) · Claude Opus 5.5 | [answers/FALLBACK-prep.md](results/answers/FALLBACK-prep.md) |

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

## A3 · Design

พรอมต์จากผู้ใช้ (ข้อความจริง): "ทำ A3 DESIGN.md ต่อเลย"

งานที่สั่งต่อให้ AI ทำ:

> เขียน docs/DESIGN.md จาก REQUIREMENTS.md และหัวข้อ "ระบบที่ต้องสร้าง" · "การวัด Serving" · "ข้อกำหนดของเว็บเพื่อการตรวจ" ใน README โจทย์กลาง: Mermaid 4 ภาพ (Architecture · ER · Sequence · State) ที่ GitHub แสดงผลได้ · API contract ระหว่าง Dispatcher กับ NGINX (request · response · header · error) ตาม schema แทร็ก A · การออกแบบ Outbox และ Dispatcher ที่บอกวิธีทำ G3 · G4 · G5 · G6 ครบ · ข้อกำหนดของเว็บเพื่อการตรวจครบ 5 ส่วน · ห้ามระบุว่า BUG_MODE ทำให้กติกาไหนผิด (เก็บไว้ใน BUGS-SECRET.md เท่านั้น) · จากนั้น render Mermaid ทั้ง 4 ภาพด้วย mermaid@11 ในเบราว์เซอร์เพื่อยืนยันว่าแสดงผลได้ แล้วเก็บภาพหน้าจอ

## A4 · Test data และ BUG_MODE

พรอมต์จากผู้ใช้ (ข้อความจริง): "ทำ A4 ต่อเลย"

งานที่สั่งต่อให้ AI ทำ:

> เขียน docs/TEST-DATA.md: ข้อมูลทดสอบของทุกค่าขอบของ R1–R4 (ตามตารางค่าขอบของโจทย์ + Test Case ขั้นต่ำ TC-R1-1…TC-MOCK-1 ในหัวข้อ 9) · G7 · รูปแบบจำลอง · กติกากลาง G1–G12 (รวมชุดที่ทำให้อัตราปกติเป็น 69.9 / 70.0 / 70.1 ด้วยจำนวนรายการน้อยที่สุด) · ข้อมูลโหลด/Failover/Dataset · วิธีสร้างไฟล์ทดสอบ · ตรวจทุกตัวเลขด้วยสคริปต์ก่อนบันทึก
> เขียน docs/BUGS-SECRET.md: BUG_MODE=1 ทำให้ 3 กติกาในกลุ่ม R1–R4 และ G3–G6 ผิดที่ค่าขอบพอดี (เลือกไม่ซ้ำกับข้อตัวอย่าง) · ระบุค่าขอบที่ผิด ค่าขอบที่ยังถูก และ Test Case ที่ควรจับได้

## B1 · แตกงานเป็นบล็อก (dag-planner)

พรอมต์จากผู้ใช้ (ข้อความจริง): "ทำ B1/B2 ของข้อ 1 ต่อเลย"

งานที่สั่งต่อให้ AI ทำ:

> แตกงาน RoadCount เป็น 10–14 บล็อกตามกติกาของสกิล dag-planner (บล็อกแรก = โครงโปรเจกต์ · บล็อกสุดท้าย = รวม + ทดสอบ exclusive · ใช้ ≥ 4 สกิล · มีบล็อก review ≥ 1) โครงไฟล์ตรงกับ DESIGN.md ข้อ 8 · copy docs + spec เข้า /workspace/plans/roadcount/ (BUGS-SECRET แยกไว้ใน secret/ ให้เฉพาะบล็อกกติกาใช้) · รัน doctor และ dag จนไม่มี ERROR

## B2 · DAG + Gantt + What-if (dag-planner KC-QUEST)

พรอมต์จากผู้ใช้ (ข้อความจริง): "ทำ B1/B2 ของข้อ 1 ต่อเลย"

งานที่สั่งต่อให้ AI ทำ:

> ตรวจความพร้อมเฉพาะบัญชีของผู้สอบ (team.py check --workers yolo1,cyolo2) · วางแผน KC-QUEST จากโควตาจริง (dagplan.py plan roadcount --accounts yolo1,cyolo2) → PLAN.md · dag.png · gantt-plan.png · What-if บัญชี Claude โควตาเหลือ 10% (--accounts yolo1:10,cyolo2) แล้วรันแผนจริงซ้ำเพื่อคืนค่า · เพิ่มใน PLAN.md: ทีม (งานเดี่ยว + ใช้บัญชีร่วมกับข้อ 6) · บล็อกที่เสี่ยงที่สุดพร้อมเหตุผล · ผล What-if และแผนรับมือ · ยังไม่ export/run (ใช้โทเค็น)

## B3-r1 · ทีม AI รันจริง รอบ 1 + แก้แผน

พรอมต์จากผู้ใช้ (ข้อความจริง): "เริ่ม B3 ของข้อ 1 เลย"

งานที่สั่งต่อให้ AI ทำ:

> export graph.json · dry-run ยืนยันใช้เฉพาะ yolo1,cyolo2 · dagplan.py run roadcount --detach · เฝ้าดูสถานะและโควตาจริง · วิเคราะห์บล็อกที่ล้ม/ไม่ครบ · เตรียมแผนแก้โดยไม่ใช้โทเค็น

## B3 · ทีม AI รันจริง รอบ 2 + REPORT

พรอมต์จากผู้ใช้ (ข้อความจริง): "รันใหม่ได้เลยตอนนี้ claude สามารถใช้ให้หมดได้เลย"

งานที่สั่งต่อให้ AI ทำ:

> รันทีมรอบ 2 ด้วย graph.json ที่แก้แล้ว (team.py run --workers cyolo2,yolo1 --threshold 98 · บันทึกใน run.json) · เมื่อจบตรวจไฟล์ครบตามรายการของแต่ละบล็อก · dagplan.py report → REPORT.md gantt-actual.png compare.png calib.json · คัดลอก agent-team/ (board.md state.json ledger.jsonl) และ app/ เข้า repo (ไม่รวม node_modules .next .env) · ตรวจว่าไม่มี email/key/ข้อความจาก BUGS-SECRET · เพิ่มใน REPORT.md: รอบการรันทั้งหมด · บล็อกที่คลาดจากแผนมากที่สุด · ผลทดสอบ B13

## D0 · เตรียมระยะ D · แก้ reset deadlock · กราฟทีมทดสอบ 10 บล็อก

พรอมต์จากผู้ใช้ (ข้อความจริง): "เริ่มระยะ D ของ Track A ต่อเลย"

งานที่สั่งต่อให้ AI ทำ:

> ลบ BUGS-SECRET ของข้อ 1 ใน container · หยุดเว็บ Track B (พอร์ตชน) · เปิดเว็บ RoadCount ชื่อโปรเจกต์ roadcount · ตรวจ API ทดสอบ พบ reset deadlock → แก้ลำดับล็อก · สร้างพื้นที่ทำงานแยก · เขียนกราฟ 10 บล็อกพร้อมบทเรียนจาก Track B · dry-run · เริ่มรัน

## D1-D5 รอบ 1 · ทีมทดสอบรอบ 1 + แก้ระบบตามข้อบกพร่องที่พบ

พรอมต์จากผู้ใช้ (ข้อความจริง): "รอผลแล้วสรุปต่อเลย"

งานที่สั่งต่อให้ AI ทำ:

> ตรวจผลรอบ 1 (T01–T10): ผ่าน 46/48 ×3 · ไม่ผ่าน TC-G2-1 (NGINX 413) และ TC-AI-3 (tag ในล็อก) · ตรวจกับโจทย์แล้วแก้ nginx.conf (ขนาด body · tag จาก STUDENT_TAG) และผลตอบการแก้ผล (ผู้แก้/เวลา) · build ใหม่ ตรวจผล · เก็บผลรอบ 1 · เริ่มรอบ 2 (R01–R04)

## D1-D5 · ทีมทดสอบรอบ 2–3 · สรุประยะ D · เทียบเฉลยบั๊ก

พรอมต์จากผู้ใช้ (ข้อความจริง): "รอผลแล้วสรุปต่อเลย"

งานที่สั่งต่อให้ AI ทำ:

> ตรวจผลรอบ 2 · รันซ้ำ TC-FO-1 ยืนยันว่าไม่คงที่ → รอบ 3 แก้สคริปต์ รันใหม่ ล่าบั๊กใหม่ · ตรวจผลรอบ 3 · แก้ GIF 3 ไฟล์ให้เป็น 10 fps · คัดลอกเข้า repo · สแกนข้อมูลลับ · commit ผลแบบไม่ดูเฉลยก่อน แล้วเติมการเทียบ BUGS-SECRET

## E · ระยะ E ฉบับระหว่างทาง · DELIVERY.md · ตรวจตัวเอง

พรอมต์จากผู้ใช้ (ข้อความจริง): "เริ่มระยะ E กับ DELIVERY.md ต่อเลย"

งานที่สั่งต่อให้ AI ทำ:

> อ่านข้อกำหนดระยะ E และเกณฑ์ E3a/E3b · สร้างตาราง US → Requirement → TC → ผลด้วยสคริปต์ · เขียน DELIVERY.md · ตรวจตัวเองจาก clone ใหม่แทน hw_checker ที่ยังไม่ได้แจก · บันทึกขั้นที่ยังทำไม่ได้

## M-prep · เตรียมระยะ M/C · ตรวจและซ้อมรันสคริปต์ก่อนเช่าเครื่อง

พรอมต์จากผู้ใช้ (ข้อความจริง): "เริ่มเตรียมสคริปต์ M/C ทั้งสองข้อเลย"

งานที่สั่งต่อให้ AI ทำ:

> ตรวจสคริปต์ใน hw/app/ai และ hw/app/dashboard เทียบสเปกกลาง (บรรทัด 242-336 · 381-393 · 415-505 · 589-723 · 810-850) และไฟล์โจทย์ · ซ้อมรันบน CPU ใน container ชั่วคราวด้วย nonce ปลอม · ห้ามเขียนผลลง results/train quality serving · แก้ข้อบกพร่องโดยค่าเริ่มต้นเท่าสเปก · คำนวณ summary.json ซ้ำเองเพื่อเทียบ · รายงานคำสั่งวันเช่าเครื่อง

## PUB · เผยแพร่ repository แบบ Public

พรอมต์จากผู้ใช้ (ข้อความจริง): "ขอ readme หน่อยสำหรับแต่ละตัว · เปลี่ยนเป็น public แล้ว เช็กให้หน่อย"

งานที่สั่งต่อให้ AI ทำ:

> ตรวจข้อมูลลับด้วย gitleaks · ปรับ README ใต้ส่วนหัวบังคับ · push main · ตรวจว่าเปิดได้จากภายนอก

## T0-nonce · รับ nonce · ใส่ป้ายเครื่อง · สร้าง evidence-live

พรอมต์จากผู้ใช้ (ข้อความจริง): "ข้อ1 anrv0jf5b9kf ข้อ6 hnatbhhwby9n recheck ให้ด้วย แล้วจัดการได้เลย"

งานที่สั่งต่อให้ AI ทำ:

> ตรวจรูปแบบ nonce · คำนวณป้ายเครื่องและ SEED · แทนค่าชั่วคราวในไฟล์ · สร้าง branch evidence-live ที่มีไฟล์ TAG แล้ว push

## C-prep-1 · ตรวจเว็บจาก GitHub ด้วยป้ายจริง

พรอมต์จากผู้ใช้ (ข้อความจริง): "เริ่ม C → A → B → D → E ได้เลย"

งานที่สั่งต่อให้ AI ทำ:

> clone repo สาธารณะ เปิดด้วย 3 คำสั่ง ตรวจ build-stamp และ log_format ของ NGINX ว่าเป็นป้ายจริง

## FALLBACK · แผนสำรอง recorder / ชุดวัดผล · ราคาเครื่อง

พรอมต์จากผู้ใช้ (ข้อความจริง): "เริ่ม C → A → B → D → E ได้เลย"

งานที่สั่งต่อให้ AI ทำ:

> D: ค้นราคาเครื่อง 2 GPU บน Vast.ai (ค้นอย่างเดียว) · E: เขียนตัวบันทึก heartbeat สำรองตามรูปแบบในข้อตัวอย่าง และตัวสร้างชุดวัดผลแทนด้วยวิธีเดียวกับข้อตัวอย่างของผู้สอน แล้วตรวจไม่ซ้ำกับชุดเทรน
