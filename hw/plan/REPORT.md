# REPORT · roadcount

**run:** `roadcount-20261211-071526` · `/workspace/.agent-team/roadcount-20261211-071526` · โจทย์: สร้างระบบ RoadCount ครบชุด (โจทย์ 1 · แทร็ก A · ผู้สอบเลข 2 · ป้ายเครื่องอ่านจาก env STUDENT_TAG = hw-2a-<nonce6> · nonce อ่านจาก env NONCE หรือไฟล์ hw/nonce.txt ห้าม hard-code): เว็บ Next.js + TypeScript พอร์ต 3430 + PostgreSQL Outbox + Dispatcher + โหมดจำลอง nginx/mock-ai-0/mock-ai-1 (POST /v1/detect) ใน docker compose, ชุดเตรียมข้อมูลและ fine-tune YOLO11s (3 คลาส car/bus/truck) ใต้ ai/train/, ชุด Serving FastAPI micro-batching 4 process ต่อ GPU × 2 GPU + NGINX ใต้ ai/serve/, ชุดวัดผล/loadgen/failover ใต้ ai/eval/ และ ai/loadgen/ และ Live Training Dashboard ใต้ dashboard/ · เอกสารอ้างอิงอยู่ที่ /workspace/plans/roadcount/docs/ (USER-STORIES.md · REQUIREMENTS.md · DESIGN.md · TEST-DATA.md) และโจทย์ที่ /workspace/plans/roadcount/spec/ (README.md โจทย์กลาง · 01_roadcount.md) · ทำตาม DESIGN.md ข้อ 5–8 เป็นหลัก

## ตารางบล็อก (แผน vs จริง)

| บล็อก | สกิล | บัญชีแผน | บัญชีจริง | นาทีแผน | นาทีจริง | tokens (ไม่รวม cache read) | ครั้ง | สถานะ | ไฟล์ผล |
|---|---|---|---|---|---|---|---|---|---|
| **B01** | ⚙️ cyolo | cyolo2(ทำ) | cyolo2(ทำ) | 7.50 | 1.82 | 45,551 | 1 | ok | ✅ docker-compose.yml |
| B02 | 🖼️ image | cyolo2(ทำ) | cyolo2(ทำ) | 7.50 | 1.00 | 10,575 | 1 | ok | ✅ web/public/logo.png |
| **B03** | 🔍 review | yolo1(ทำ), cyolo2(ตรวจ) | yolo1(ทำ), cyolo2(ตรวจ) | 18.12 | 1.90 | 116,421 | 2 | ok | ✅ web/lib/rules.ts |
| B04 | ⚙️ cyolo | cyolo2(ทำ) | cyolo2(ทำ) | 18.75 | 0.85 | 24,274 | 1 | ok | ✅ mock-ai/server.mjs |
| B05 | 🔍 review | yolo1(ทำ), cyolo2(ตรวจ) | yolo1(ทำ), cyolo2(ตรวจ) | 18.12 | 5.87 | 138,276 | 2 | ok | ✅ web/dispatcher/index.ts |
| **B06** | 🧠 yolo | yolo1(ทำ) | yolo1(ทำ) | 25.00 | 3.47 | 88,648 | 1 | ok | ✅ web/app/api/health/route.ts |
| **B07** | 🧠 yolo | yolo1(ทำ) | yolo1(ทำ) | 25.00 | 1.77 | 62,733 | 1 | ok | ✅ web/app/layout.tsx |
| B08 | ⚙️ cyolo | cyolo2(ทำ) | cyolo2(ทำ) | 18.75 | 1.95 | 36,544 | 1 | ok | ✅ ai/train/prepare_data.py |
| B09 | 🔍 review | yolo1(ทำ), cyolo2(ตรวจ) | yolo1(ทำ), cyolo2(ตรวจ) | 36.25 | 2.53 | 122,785 | 2 | ok | ✅ ai/train/train.py |
| B10 | ⚙️ cyolo | cyolo2(ทำ) | cyolo2(ทำ) | 18.75 | 1.40 | 34,182 | 1 | ok | ✅ ai/serve/server.py |
| B11 | ⚙️ cyolo | cyolo2(ทำ) | cyolo2(ทำ) | 18.75 | 5.85 | 76,134 | 1 | ok | ✅ ai/loadgen/loadgen.py |
| B12 | ⚙️ cyolo | cyolo2(ทำ) | cyolo2(ทำ) | 18.75 | 2.67 | 78,045 | 1 | ok | ✅ dashboard/server.py |
| **B13** | ⚙️ cyolo | cyolo2(ทำ) | cyolo2(ทำ) | 18.75 | 6.68 | 103,627 | 1 | ok | ✅ TEST.md |

- tokens รวมของบล็อก **937,795** = ผลรวมจาก ledger ของ run (16 การเรียก) **937,795** ✅ ตรงกัน
- การเรียกที่ไม่ใช่บล็อก (ตรวจความพร้อม ฯลฯ): 0 ครั้ง · 0 tokens (ไม่นับในตาราง)
- เวลารวม: แผน 113.1 นาที · จริง 16.3 นาที
- บล็อกเสร็จ 13/13

## ภาพ

![Gantt จริง](gantt-actual.png)

![แผน vs จริง](compare.png)

## ความต่างระหว่างแผนกับของจริง

- บัญชีจริงตรงกับแผนทุกบล็อก
- (export ส่งเป็นฝั่ง yolo/cyolo ไม่ผูกบัญชี เพื่อให้ failover ของ agent-team ทำงาน → agent-team เลือกบัญชีในฝั่งเองตามโหลด/โควตา ดู references/run.md)

## ตัวปรับเวลา k (calib.json)

`/workspace/plans/calib.json`: {"cyolo": 0.1768, "image": 0.1333, "review": 0.1421, "yolo": 0.1047}

k = นาทีจริง ÷ นาทีแผน (ก่อนคูณ k) แยกตามสกิล · `plan` ครั้งถัดไปคูณเวลาแต่ละบล็อกด้วย k ของสกิลนั้น

---

## รอบการรันทั้งหมด (ทีม = `yolo1` Claude + `cyolo2` Codex ของผู้สอบ)

| รอบ | run_id | เวลา | ผล | tokens (ไม่รวม cache read) | ครั้งที่เรียกโมเดล | โควตาหลังรอบ |
|---|---|---|---|---|---|---|
| 1 | `roadcount-20261211-134523` | 13:45–14:04 (19 นาที) | ok 9 · bad_output 2 (B02 · B09) · blocked 3 (B07 · B12 · B13) | 1,042,755 | 17 | Codex เดือน 7% · Claude 5 ชม. 34% (หลังรีเซ็ต 13:49) |
| 2 | `roadcount-20261211-071526` (เลขเวลาในชื่อเป็น UTC) | 14:15–14:32 (17 นาที) | **ok 13/13** | 937,795 | 16 | Codex เดือน 17% · Claude 5 ชม. 57% · สัปดาห์ 30% |

- รวม 2 รอบ: 36 นาที · 1,980,550 tokens · 33 ครั้ง · หลักฐานรอบ 1 อยู่ที่ `results/answers/B3-run1/` (state.json · ledger.jsonl · board.md · out/)
- ตารางด้านบนและ `gantt-actual.png` `compare.png` `calib.json` คิดจากรอบ 2 (รอบที่ `run.json` ชี้) · `agent-team/` ใน repo = ไฟล์ของรอบ 2
- รอบ 2 รันด้วย `team.py run ... --workers cyolo2,yolo1 --threshold 98` ตามรูปแบบใน `references/run.md` ของ dag-planner (ผู้สอบอนุญาตให้ใช้โควตา Claude เต็ม · `dagplan.py run` ตั้ง threshold ไม่ได้) และบันทึกรอบใน `run.json` แบบเดียวกับ `dagplan.py run`

## บล็อกที่คลาดจากแผนมากที่สุด

**ตามเวลา: B09 สคริปต์เทรน** แผน 36.25 นาที · จริง 2.53 นาที (รอบ 2) คลาด 33.7 นาที มากที่สุดในทุกบล็อก · **ตามผล: B09 ก็เป็นบล็อกเดียวที่ล้มซ้ำเพราะเกณฑ์** (รอบ 1 ทำ 2 รอบแก้ 4 ครั้งเรียก 306,040 tokens แล้วยังไม่ APPROVED)

| สาเหตุ | รายละเอียด |
|---|---|
| ขนาดในแผนสูงเกินจริง | แผนคิดจากขนาด L = 3M token · ของจริงรอบ 2 ใช้ 122,785 tokens (≈ 4%) · ทุกบล็อกเร็วกว่าแผน k = 0.10–0.18 แต่ B09 เป็นบล็อกยาวที่สุดในแผนจึงคลาดเป็นนาทีมากที่สุด |
| เกณฑ์ done ตรวจไม่ได้ (รอบ 1) | ผมเขียนว่า "เทรนบน 2 GPU หยุดเองก่อน 60 นาที" ซึ่งตรวจใน container ไม่มี GPU ไม่ได้ → ผู้ตรวจ (`cyolo2`) ตอบ CHANGES ทั้ง 2 รอบ · รอบ 2 เปลี่ยนเป็น "รองรับ 2 GPU + ตัวตัดเวลา (ตรวจจากโค้ด) + dry-run CPU ด้วย NONCE ทดสอบ" → APPROVED รอบแรก |
| ขึ้นกับไฟล์ของบล็อกอื่นที่ขาด (รอบ 1) | dry-run ล้มเพราะ B08 ไม่ได้สร้าง `ai/train/common.py` — prompt ที่ export มีบรรทัด "เขียนเฉพาะ <output>" ทำให้บล็อกที่ต้องเขียนหลายไฟล์เขียนแค่ไฟล์เดียว (B01 · B04 · B08 · B10 · B11) |

**สิ่งที่แก้ระหว่างรอบ:** `blocks.json` ระบุ "ไฟล์ของบล็อกนี้" ทุกบล็อก · `graph.json` หลัง export เปลี่ยนบรรทัด "เขียนเฉพาะ <output>" เป็น "ห้ามแก้ไฟล์ที่บล็อกอื่นรับผิดชอบ · เขียนได้ทุกไฟล์ของบล็อกนี้" (ต้นฉบับ export เก็บที่ `graph.export.json`) · B02 ให้วาดโลโก้ด้วย Python + Pillow เพราะ Codex แพลน free ไม่มี `image_gen`

**ข้อควรระวังของ k:** รอบ 2 เขียนต่อจากไฟล์ที่รอบ 1 สร้างไว้แล้ว เวลาจริงรอบ 2 จึงต่ำกว่างานที่เริ่มจากศูนย์ · ถ้าใช้ `calib.json` วางแผนข้อ 6 ควรคิดเวลารวม 2 รอบ (36 นาที เทียบแผน 113.1 นาที → k ≈ 0.32)

## ผลทดสอบของบล็อกรวมระบบ (B13 · `app/TEST.md`)

`docker compose up -d --build` ผ่าน · `/api/health` 200 ใน ≈ 5 วินาที · ชุด 30 ภาพครบ `OK` ใน 1.92 วินาที · ค่าขอบ R1–R4 + G7 ตรงตาม TEST-DATA.md · G5 (`fail2` OK 3 ครั้ง · `poison` ERROR 3 ครั้ง) · upstream ทั้ง 2 มี count 28 · ยังไม่มี nonce (รอวัน T0) จึงยังไม่ได้ตรวจป้ายเครื่องจริง
