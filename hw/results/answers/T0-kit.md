# T0-kit · ชุดแจกวัน T0 และการปรับตามโจทย์ที่แก้ (15 ธ.ค. 2569)

## 1. ตรวจชุดแจก (บนเครื่องเรา · repository ของวิชา commit `85e83085`)

| รายการ | ค่าที่ได้ | ผล |
|---|---|---|
| `t0_kit/recorder.py` (1.0-rc1) | sha256 `954d3c36115e00a9f0d90f5f1024283e3d6addc6126e3ac0ead50517545d4f3a` · ไม่มี CRLF | ตรงกับประกาศ · `recorder.py.sha256` · `SHA256SUMS.txt` |
| `hidden_eval_p01_roadcount.zip` | sha256 `1904c4ee0cff1a464a3b640a87bb73a853f6646b315e35ba7f38cb66c48e444c` | ตรงกับ `SHA256SUMS.txt` |
| เนื้อใน zip | 201 ไฟล์ใต้ `hidden_eval/` (ไม่มี path อันตราย) · `manifest.csv` คอลัมน์ `id,sha256` 200 แถว · ภาพชื่อ `<id>.jpg` 200 ไฟล์ | sha256 ตรง 200/200 · id ไม่ซ้ำ · ตรงกับตาราง "200 ภาพ" ใน `t0_kit/README.md` |
| สคริปต์ของเราอ่านชุดจริง | `eval_hidden.load_order` 200 รายการ (ตรวจ sha ทุกไฟล์) · `loadgen.ordered_items` 200 รายการ ลำดับเดียวกัน · ORDER[0] = `8df7e56d` | ผ่าน (หาไฟล์ `<id>.*` ได้) |

แตก zip ไว้นอก repository เท่านั้น · ไม่ commit ภาพ · `manifest.csv` จะ commit ลง `results/quality/` ในวันเช่าเครื่องตามโจทย์

## 2. โจทย์ที่แก้ (`t0_kit/README.md` หัวข้อ "สิ่งที่แก้ใน README") กับผลต่องานแทร็ก A

| เรื่องที่แก้ | ของเราก่อนแก้ | ทำอะไร |
|---|---|---|
| `client_max_body_size 32m;` | 6m | แก้ `app/ai/serve/nginx.conf` · `nginx_c1.conf` · `nginx_c2.conf` เป็น 32m |
| Failover: คำขอที่ค้างตอนหยุด upstream นับเป็นช่วง [30, 40) | นับตาม `t_start` อย่างเดียว | แก้ `loadgen/summarize.py` (ฟังก์ชัน `failover_window`) และ `loadgen/failover.py` ให้ใช้กติกาเดียวกัน · ทดสอบ 8 กรณีผ่าน · ผล dry-run เดิมไม่เปลี่ยน (error 0/0/0 · pass) |
| `hw_checker precheck` ยกเลิก | DELIVERY.md อ้างว่ารอแจก | แก้ข้อความใน `DELIVERY.md` |
| M4b: ระบุไม่เกิน 10 `id` (อย่างน้อย 3) ผิดจริง ≥ 80% | — | เพิ่มใน RUNBOOK ขั้นที่ 8 |
| NGINX รุ่น 1.18 ขึ้นไป | RUNBOOK ให้ลง 1.27 จาก nginx.org | RUNBOOK ใช้ `apt-get install nginx` |
| ข้อควรระวังบนเครื่องที่เช่า (image `pytorch/pytorch` · `libgl1` · `torch.cuda` ต้อง `True 2`) | — | เพิ่มใน RUNBOOK ขั้นที่ 0.6 และ 1 |
| ล็อกเกิน 50 MB → `.gz` | — | เพิ่มใน RUNBOOK ขั้นที่ 8 |
| ปิด recorder ด้วย `kill <pid>` รอ `final_push=ok` · ตรวจ `instance_id=None` | — | เพิ่มใน RUNBOOK ขั้นที่ 1 และ 9 |
| `proxy_next_upstream error timeout non_idempotent` · API key ห้ามอยู่ในไฟล์ที่ commit · `x_upstream` หลายที่อยู่ | มีอยู่แล้ว · key อยู่ในไฟล์แยกที่สร้างตอนรัน | ไม่ต้องแก้ |
| Ultralytics `time=` · Baseline epoch 3 | ไม่ใช้ `time=` · Baseline ข้อ 1 คือ `yolo11s.pt` ที่ไม่เทรน (ไฟล์โจทย์ข้อ 1 บรรทัด 132) | ไม่ต้องแก้ |

## 3. งานจาก agent ซ้อม C1 โหมด GPU (บน CPU) ที่ commit รวมในรอบนี้

- `test/e2e/gpu-scenes/` สคริปต์อัด `gpu-e2e.gif` · `gpu-load.gif` · `gpu-failover.gif` · `app/ai/deploy/e2e_report.py` สร้าง `E2E.md`
- แก้ 5 จุด: ส่ง `GIT_COMMIT` เข้าเว็บ · `/telemetry` โหมด GPU ไม่แสดงแถว mock · `/api/test/reset` โหมด GPU ลบแถว upstream · คัดลอก `public/` (โลโก้) · `failover.py --start-at`
- ผลซ้อม: [C-prep/rehearsal-a/NOTES.md](C-prep/rehearsal-a/NOTES.md) · C1 10/10 · failover error 0/0/0
- โฟลเดอร์ `app/ai/fallback/` ไม่ใช้แล้ว (ได้ recorder และชุดวัดผลจริง) · เก็บไว้เป็นหลักฐานการเตรียมแผนสำรอง
