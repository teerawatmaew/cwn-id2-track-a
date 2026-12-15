# ซ้อมระยะ C1 และฉาก GPU 3 ไฟล์บน CPU (ไม่ใช่หลักฐานจริง)

เวลา: 2026-12-15T04:54Z–05:01Z · ไฟล์ในโฟลเดอร์นี้ขึ้นต้นด้วย `rehearsal-` ทั้งหมด · **ห้ามย้ายไป `hw/evidence/gif/`**

| เรื่อง | ค่า |
|---|---|
| เว็บ | clone ใหม่จาก GitHub (commit `3fc4ff9`) + แก้ในรอบนี้ · `.env`: `AI_MODE=gpu` · `AI_BASE_URL=http://mc-gpu-a:8080` · `AI_API_KEY=<ค่าสุ่มทดสอบ>` · `VAST_INSTANCE_ID=dryrun-0000` · `GIT_COMMIT=3fc4ff9` |
| ฝั่ง serving | container ชั่วคราว python:3.11-slim · `cluster.sh up c3` จริง · `DEVICE=cpu` · `PROCS_PER_GPU=2` (8101 8102 / 8201 8202) · NGINX 1.26.3 · ultralytics 8.4.239 · torch 2.15.0+cpu · โมเดล `yolo11s.pt` ทั้ง trained และ baseline · `conf_threshold=0.25` |
| ชุดวัดผลลับจำลอง | ภาพ validation 30 ภาพ เปลี่ยนชื่อเป็น id สุ่ม 8 hex + `manifest.csv` · `ORDER` จาก NONCE `anrv0jf5b9kf` (ตรวจซ้ำด้วย Python ตรงกับสคริปต์ node) |

| ขั้น | ผล |
|---|---|
| C1 · `gpu-e2e.mjs --reset` | 10/10 ได้สถานะสุดท้ายจากโมเดลจริง (OK 7 · WARN 2 · ALERT 1) · `request_id` 32 hex ทุกรายการ · `x_upstream` GPU 0 = 2 · GPU 1 = 8 · `/telemetry` 4 แถว `up` ทั้ง 2 กลุ่ม · GIF 1.24 MB · 16.6 วินาที · 960 px |
| `e2e_report.py --access-log` | 10/10 `request_id` พบใน `nginx_access.log` 1 ครั้ง · upstream ตรง · ป้ายท้ายบรรทัด `hw-2a-anrv0j` · exit 0 → [rehearsal-E2E.md](rehearsal-E2E.md) |
| `gpu-load.mjs` (ขณะ `loadgen.py --config c3` รัน) | ส่งผ่านเว็บ 60 รายการ · ตัวนับ GPU 0 5→10 · GPU 1 9→14 · GIF 0.59 MB · 18.2 วินาที |
| `failover.py --start-at T0` + `gpu-failover.mjs --t0 T0` (เวลาเต็มตามสเปก 90 วินาที) | `t0_utc` ห่าง T0 −0.005 วินาที · หยุด GPU 1 ที่ 30.003 วินาที · errors 0/0/0 · pass · เปิดกลับที่ 90.1 วินาที · ในคลิป t0+25 ทุกแถว `up` → t0+45 แถว 8201 8202 `down` · 8101 8102 `up` นับ 31→153 · รายการผ่านเว็บไม่มี ERROR (NGINX ส่งต่อไป 81xx) · GIF 0.67 MB · 19.0 วินาที |

ข้อบกพร่องที่พบและแก้ในรอบนี้

1. `build-stamp` แสดง `nogit` เพราะ compose ไม่ส่ง `GIT_COMMIT` ให้ web → เพิ่ม `GIT_COMMIT: ${GIT_COMMIT:-}` ใน `hw/app/docker-compose.yml` และ `GIT_COMMIT=` ใน `.env.example`
2. โหมด GPU หน้า `/telemetry` มีแถว `mock-ai-0` `mock-ai-1` สถานะ `down` (migrate ใส่แถว mock เสมอ) → `db/migrate.mjs` ใส่แถว mock เฉพาะโหมดจำลอง โหมด GPU ลบทิ้ง
3. โหมด GPU หลัง `/api/test/reset` แถว upstream เดิมค้างด้วยตัวนับ 0 และกลายเป็น `down` ถ้าไม่ได้งานใน 30 วินาที → reset ในโหมด GPU ลบแถวทั้งหมด (โหมดจำลองทำเหมือนเดิม)
4. โลโก้หน้าเว็บไม่ขึ้น (Dockerfile ไม่คัดลอก `public/`) → เพิ่ม `COPY --from=builder /app/public ./public`
5. ไม่มีวิธีให้ GIF failover ตรงวินาทีที่ 25–45 → `failover.py --start-at <UTC>` (ไม่ใส่ = ทำงานเหมือนเดิม)

ข้อจำกัด: ความเร็วบน CPU ใช้แทน GPU ไม่ได้ · บน GPU จริงมี 8 upstream แต่ C1 มี 10 รายการ อาจมีบาง upstream ไม่ได้งาน (ไม่แสดงแถว ไม่ใช่ `down`) · นาฬิกาเครื่องเราและเครื่องที่เช่าต้องตรงกัน
