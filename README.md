```text
แบบทดสอบจบการศึกษา Teaching CWN

ชื่อ-นามสกุล: ธีรวัฒน์ ผ่องสกุล
รหัสพนักงาน: 33267
เลขผู้สอบ: 2
repository นี้: แทร็ก A ข้อ 1 RoadCount

แทร็ก A: ข้อ 1 RoadCount
github.com/teerawatmaew/cwn-id2-track-a

แทร็ก B: ข้อ 6 StormEye
github.com/teerawatmaew/cwn-id2-track-b
```

## RoadCount · ภาพรวม

ระบบนับรถจากภาพถนน: ผู้ใช้ส่งภาพ (ชุดละ 1–30 ภาพ) → Dispatcher ส่งเข้าโมเดลผ่าน NGINX → นับ `car` · `bus` · `truck` → เว็บคิดสถานะ `OK` / `WARN` / `ALERT` / `INVALID` ตามกติกา R1–R4 และ G1–G12

| ส่วน | รายละเอียด |
|---|---|
| เครื่องเรา | Next.js (พอร์ต 3430) · PostgreSQL (Outbox) · Dispatcher |
| เครื่องที่เช่า | 1 เครื่อง × 2 GPU · FastAPI + Micro-batching · 4 process ต่อ GPU · GPU 0 พอร์ต 8101–8104 · GPU 1 พอร์ต 8201–8204 · NGINX `least_conn` + Failover |
| โมเดล | `yolo11s.pt` Fine-tune 3 คลาส · Dataset `Francesco/vehicles-q0x2v` (train 2,634 · validation 458 · ไม่ใช้ split test) |
| เป้าหมาย | `status_agreement` ≥ 75.0 และดีกว่า Baseline ≥ 5.0 · Serving p95 latency ≤ 500 ms · error < 1% |

## เปิดโหมดจำลอง (ไม่ต้องใช้ GPU)

```bash
cd hw/app
cp .env.example .env
docker compose up -d --build
```

จากนั้นเปิด http://127.0.0.1:3430 · `GET /api/health` → `{"status":"ok"}` · บัญชีทดสอบ `staff1` · `staff2` · `reviewer1` · `admin1` รหัสผ่าน `Hw-test-pass` (เฉพาะโหมดจำลอง)

## สถานะงาน

| ระยะ | สถานะ | ไฟล์ |
|---|---|---|
| A · Requirement และ Design | เสร็จ | [USER-STORIES](hw/docs/USER-STORIES.md) · [REQUIREMENTS](hw/docs/REQUIREMENTS.md) · [DESIGN](hw/docs/DESIGN.md) · [TEST-DATA](hw/docs/TEST-DATA.md) · [BUGS-SECRET](hw/docs/BUGS-SECRET.md) |
| B · Planning และ Build | เสร็จ (ทีม AI 2 บัญชี · 13 บล็อก) | [PLAN](hw/plan/PLAN.md) · [REPORT](hw/plan/REPORT.md) · [blocks.json](hw/plan/blocks.json) · [agent-team/](hw/agent-team/) · [app/](hw/app/) |
| D · Verification (โหมดจำลอง) | เสร็จ · 48 Test Case ผ่าน 48/48 ทั้ง 3 รอบ · GIF 48 ไฟล์ · BUG_MODE จับได้ 3/3 ข้อ | [TEST-PLAN](hw/test/TEST-PLAN.md) · [PLAN-REVIEW](hw/test/PLAN-REVIEW.md) · [TEST-REPORT](hw/test/TEST-REPORT.md) · [BUG-HUNT](hw/test/BUG-HUNT.md) · [GIF](hw/evidence/gif/) |
| M · Model Training | เตรียมสคริปต์และซ้อมรันบน CPU แล้ว · รอเช่า GPU | [คู่มือรันวันเช่าเครื่อง](hw/results/answers/M-prep/RUNBOOK.md) · ผลจริงจะอยู่ที่ `hw/results/train/` |
| C · Deploy และวัดผลบน GPU | รอเช่า GPU | ผลจริงจะอยู่ที่ `hw/results/quality/` · `hw/results/serving/` · `hw/results/deploy/E2E.md` |
| E · ปิดงาน | ฉบับระหว่างทาง | [DELIVERY.md](hw/DELIVERY.md) · `hw/results/cost.md` (หลังลบเครื่อง) |

พรอมต์ทุกขั้นอยู่ใน [hw/PROMPTS.md](hw/PROMPTS.md) · บันทึกการทำงานอยู่ใน [hw/WORKLOG.md](hw/WORKLOG.md) · คำตอบของ AI แต่ละขั้นอยู่ใน [hw/results/answers/](hw/results/answers/)

## หลักฐานและไฟล์ส่ง

- หลักฐานเครื่องที่เช่าอยู่ที่ branch `evidence-live` (สร้างในวันเช่าเครื่อง)
- weights อยู่ใน Release `hw-final`: `best.pt`
- ข้อมูลผู้สอบอยู่ใน [submission.json](submission.json)
