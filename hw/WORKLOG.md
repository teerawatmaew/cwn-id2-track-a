# WORKLOG · บันทึกการทำงานพร้อมหลักฐาน (RoadCount · แทร็ก A)

ทุกขั้นบันทึก: เวลา UTC · ทำอะไร · หลักฐานที่เก็บ · commit ที่เกี่ยว · ใครเป็นคนทำ (AI / เจ้าของงาน)

| # | เวลา (UTC) | ขั้น | ทำอะไร | หลักฐาน |
|---|---|---|---|---|
| 1 | 2026-12-11T04:28:21Z | A0 | AI สร้างโครง repo · README · submission.json · .gitignore | [answers/A0-setup.md](results/answers/A0-setup.md) · commit A0 |
| 2 | 2026-12-11T04:29:54Z | A1 | AI เขียน USER-STORIES.md (20 เรื่อง) | [answers/A1-user-stories.md](results/answers/A1-user-stories.md) · commit A1 |
| 3 | 2026-12-11T04:30:59Z | A2 | AI เขียน REQUIREMENTS.md | [answers/A2-requirements.md](results/answers/A2-requirements.md) · commit A2 |
| 4 | 2026-12-11T04:31:45Z | — | ตั้ง `.gitattributes` ให้ไฟล์ข้อความเป็น LF (กัน sha256 ไม่ตรงกับ heartbeat) · เปลี่ยนผู้ commit เป็น GitHub noreply ของ `teerawatmaew` ก่อน push ครั้งแรก | commit "Keep LF line endings…" |
| 5 | 2026-12-11T04:38:42Z | A3 | AI เขียน DESIGN.md · render Mermaid 4 ภาพผ่านทั้งหมด | [answers/A3-design.md](results/answers/A3-design.md) · [ภาพ render](results/answers/A3-mermaid/design-mermaid-render.png) · commit A3 |
| 6 | 2026-12-11T05:08:26Z | A4 | AI เขียน TEST-DATA.md · ตรวจตัวเลข 23 กรณีด้วยสคริปต์ (ผ่านทั้งหมด) | [answers/A4-test-data-bugs.md](results/answers/A4-test-data-bugs.md) · commit A4 |
| 7 | 2026-12-11T05:08:43Z | A4 | AI เขียน BUGS-SECRET.md (R2 · R3 · G6) | [answers/A4-test-data-bugs.md](results/answers/A4-test-data-bugs.md) · commit A4 |
| 8 | 2026-12-11T06:24:22Z | B1 | แตก 13 บล็อก · dag ผ่าน | [answers/B1-blocks.md](results/answers/B1-blocks.md) · [plan/dag.png](plan/dag.png) · commit B1 |
| 9 | 2026-12-11T06:24:23Z | B2 | ตรวจบัญชี yolo1 + cyolo2 · วางแผน KC-QUEST · What-if yolo1 10% · เขียนบล็อกเสี่ยงสุด | [answers/B2-plan.md](results/answers/B2-plan.md) · [plan/PLAN.md](plan/PLAN.md) · commit B2 |
| 10 | 2026-12-11T07:08:06Z | B3-r1 | ทีม AI รันรอบ 1 (ok 9/13) · พบไฟล์ไม่ครบจาก prompt "เขียนเฉพาะ output" · แก้ blocks/graph เตรียมรอบ 2 | [answers/B3-run1.md](results/answers/B3-run1.md) · [B3-run1/](results/answers/B3-run1/) · commit B3-r1 |
| 11 | 2026-12-11T07:34:18Z | B3 | ทีม AI รันรอบ 2 ok 13/13 · report · คัดลอก agent-team/ และ app/ | [answers/B3-report.md](results/answers/B3-report.md) · [plan/REPORT.md](plan/REPORT.md) · commit B3 |
| 12 | 2026-12-12T11:41:46Z | D0 | ลบ BUGS-SECRET ใน container · หยุดเว็บ Track B · เปิดเว็บ RoadCount (โปรเจกต์ roadcount) · พบและแก้ reset deadlock | [answers/D0-prep.md](results/answers/D0-prep.md) · [D-run/env-check.txt](results/answers/D-run/env-check.txt) · [app/web/app/api/test/reset/route.ts](app/web/app/api/test/reset/route.ts) |
| 13 | 2026-12-12T11:41:46Z | D0 | เขียนกราฟระยะ D 10 บล็อก (ใส่บทเรียนจาก Track B) · dry-run · เริ่มรันทีมทดสอบ | [D-run/graph.json](results/answers/D-run/graph.json) · [D-run/make_graph.py](results/answers/D-run/make_graph.py) · commit D0 |
| 14 | 2026-12-12T13:33:24Z | D1-D5 รอบ 1 | ทีมทดสอบรอบ 1 ok 10/10 · ผ่าน 46/48 × 3 การรัน · GIF 48 ไฟล์ · ล่าบั๊กจับได้ 5 TC | [answers/D-round1.md](results/answers/D-round1.md) · [D-run/round1/run.log](results/answers/D-run/round1/run.log) |
| 15 | 2026-12-12T13:33:24Z | D1-D5 รอบ 1 | แก้ NGINX (เพดาน 6m · tag จาก STUDENT_TAG) และผลการแก้ผล (ผู้แก้/เวลา) · build ใหม่ · เริ่มรอบ 2 | [app/nginx/nginx.conf](app/nginx/nginx.conf) · [D-run/graph-r2.json](results/answers/D-run/graph-r2.json) · commit D รอบ 1 |
| 16 | 2026-12-12T15:10:00Z | D1-D5 | ทีมทดสอบรอบ 2 ok 4/4 · ผ่าน 48/48 × 3 · รันซ้ำ TC-FO-1 พบไม่คงที่ (โหมดปกติ 2/3) | [D-run/round2/run-r2.log](results/answers/D-run/round2/run-r2.log) · [test/evidence/round2/bughunt/fo1-recheck/](test/evidence/round2/bughunt/fo1-recheck/) |
| 17 | 2026-12-12T15:10:00Z | D1-D5 | ทีมทดสอบรอบ 3 ok 2/2 · TC-FO-1 5/5 · ผ่าน 48/48 × 3 · แก้ GIF ให้ 10 fps ครบ 48 ไฟล์ · ล่าบั๊กจับได้ 5 TC | [test/TEST-REPORT.md](test/TEST-REPORT.md) · [test/BUG-HUNT.md](test/BUG-HUNT.md) · commit 51bcf2c |
| 18 | 2026-12-12T15:10:00Z | D1-D5 | เทียบ BUGS-SECRET หลัง commit ผล: จับได้ 3 จาก 3 · สรุประยะ D | [answers/D-final.md](results/answers/D-final.md) · commit D เทียบเฉลย |
| 19 | 2026-12-12T16:30:00Z | E | ตรวจตัวเองแทน precheck: เปิดจากโค้ดที่ commit ในโฟลเดอร์ใหม่ · health 88 วินาที · ผ่าน 30/30 | [answers/E-run/selfcheck.txt](results/answers/E-run/selfcheck.txt) |
| 20 | 2026-12-12T16:30:00Z | E | DELIVERY.md ฉบับระหว่างทาง: ตาราง US → Requirement → TC → ผล · ผล Serving รอระยะ C · ข้อสรุปตาม Exit Criteria | [DELIVERY.md](DELIVERY.md) · [answers/E-delivery.md](results/answers/E-delivery.md) · commit E |
| 21 | 2026-12-12T17:30:00Z | M-prep | เตรียมระยะ M/C: ตรวจสคริปต์เทียบสเปก แก้ 24 ข้อ ซ้อมรันบน CPU ด้วย nonce ปลอม ผ่านทุกขั้น · ชุดทดสอบเดิมกลุ่ม TC-AI-1 ถึง TC-AI-5 รันซ้ำกับสคริปต์ใหม่ ผ่าน 5/5 | [answers/M-prep.md](results/answers/M-prep.md) · [M-prep/dryrun/](results/answers/M-prep/dryrun/) |
| 22 | 2026-12-12T17:30:00Z | M-prep | คู่มือรันวันเช่าเครื่องตามระยะ setup → teardown | [M-prep/RUNBOOK.md](results/answers/M-prep/RUNBOOK.md) |
| 23 | 2026-12-13T02:00:00Z | PUB | repository เป็น public · push main a36358b · ตรวจข้อมูลลับก่อน push และตรวจเปิดได้จากภายนอก | [answers/PUB-public-repo.md](results/answers/PUB-public-repo.md) · https://github.com/teerawatmaew/cwn-id2-track-a |
| 24 | 2026-12-15T00:00:00Z | T0-nonce | ได้ nonce `anrv0jf5b9kf` · ป้าย `hw-2a-anrv0j` · SEED 686155665 · ใส่ใน .env.example และ submission.json · สร้างและ push branch evidence-live (TAG) | [answers/T0-nonce.md](results/answers/T0-nonce.md) |
| 25 | 2026-12-15T05:00:00Z | C-prep-1 | ตรวจเว็บจากโค้ดบน GitHub ด้วยป้าย `hw-2a-anrv0j` · ผ่าน ไม่ต้องแก้ | [answers/C-prep-1-fresh-github.md](results/answers/C-prep-1-fresh-github.md) |
| 26 | 2026-12-15T06:00:00Z | FALLBACK | แผนสำรอง: ตัวบันทึก heartbeat (ทดสอบผ่าน) + ชุดวัดผลแทน (ชุดแทน 200 ภาพจาก split `test` · sha256 ซ้ำกับ train/val 0) · ราคา 2× 5090 ราว $1/ชม. | [answers/FALLBACK-prep.md](results/answers/FALLBACK-prep.md) · [app/ai/fallback/](app/ai/fallback/) |
| 27 | 2026-12-15T13:00:00Z | T0-kit | ได้ชุดแจก T0: recorder sha256 ตรง · hidden_eval ข้อ 1 200 ภาพ sha ตรง 200/200 · ปรับตามโจทย์ที่แก้ (body 32m · นับ failover · RUNBOOK) · รวมงานซ้อม C1 โหมด GPU | [answers/T0-kit.md](results/answers/T0-kit.md) |
| 28 | 2026-12-15T16:00:00Z | C-prep-2 | ซ้อม recorder ตัวจริง (ลูกโซ่ครบ · final_push=ok) · ตัวจับภาพกับหน้า Vast จริง: แก้การรอหน้า · ทดสอบเว็บซ้ำ: ตรวจตัวเอง 30/30 · แก้สคริปต์ e2e (ที่อยู่ตายตัว · จังหวะ TC-FO-1) ตรวจซ้ำผ่าน | [answers/C-prep-2-recorder-capture.md](results/answers/C-prep-2-recorder-capture.md) |
