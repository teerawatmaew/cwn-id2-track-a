# ฉาก GPU 3 ไฟล์ (`evidence/gif/`) · สคริปต์อัดวันเช่าเครื่อง

สเปกขั้นที่ 6: `gpu-e2e.gif` (ช่วง `serve`) · `gpu-load.gif` (ช่วง `load` แบบที่ 3) · `gpu-failover.gif` (ช่วง `failover` วินาทีที่ 25–45)
ทุกไฟล์: GIF 10 fps · กว้าง 960 px · ≤ 3 MB · ≤ 20 วินาที (แปลงด้วย `../tools/to_gif.sh`) · เห็น `build-stamp` ที่ขอบล่างทุกเฟรม

รันบน **เครื่องเรา** กับเว็บโหมด GPU (`.env`: `AI_MODE=gpu` · `AI_BASE_URL=http://<ip>:<port ที่ map 8080>` · `AI_API_KEY` · `VAST_INSTANCE_ID` · `GIT_COMMIT`)
ต้องมี: node + `@playwright/test` ใน `hw/test/e2e/node_modules` (`cd hw/test/e2e && npm ci && npx playwright install chromium`) · `ffmpeg` · `bash`
ชุดวัดผลลับ (`hidden_eval/` + `manifest.csv`) ต้องอยู่บนเครื่องเราด้วย (`--hidden`)

| สคริปต์ | ทำอะไร | ตรวจเองก่อนจบ (exit 1 ถ้าไม่ผ่าน) |
|---|---|---|
| `gpu-e2e.mjs` | staff1 เลือก 10 รายการแรกของ `ORDER` ที่หน้า `/submit` → `/results` จนได้สถานะครบ → admin1 เปิด `/telemetry` · เขียน `c1-items.json` ให้ `e2e_report.py` | `data-upstream` มีทั้ง 81xx และ 82xx · `/telemetry` มีทั้ง 2 กลุ่มเป็น `up` · `request_id` 32 hex |
| `gpu-load.mjs` | ส่งรายการของ `ORDER` ผ่านเว็บต่อเนื่อง (staff1/staff2 ชุดละ 20 · คิวค้าง ~40) แล้วอัด `/telemetry` 18 วินาที | ผลรวม `data-count` ของทั้ง 2 กลุ่มเพิ่มขึ้นระหว่างคลิป |
| `gpu-failover.mjs` | รอเวลา `--t0` เดียวกับ `failover.py --start-at` · ส่งงานผ่านเว็บตั้งแต่ t0+10 · อัด `/telemetry` t0+25 → t0+45 พร้อมป้ายวินาทีมุมขวาบน | ท้ายคลิปแถว 82xx ทุกแถว `down` · 81xx ยัง `up` และนับเพิ่ม |

`/telemetry` นับเฉพาะงานที่ผ่านเว็บ (Dispatcher) ไม่นับ loadgen สคริปต์ load และ failover จึงส่งงานผ่านเว็บเองระหว่างอัด

## คำสั่งวันเช่าเครื่อง

```bash
cd hw/test/e2e/gpu-scenes
export BASE_URL=http://localhost:3430 HIDDEN_EVAL=~/hw/hidden_eval NONCE=<nonce>

# C1 (serve) · หลัง `cluster.sh up c3` · --reset ล้างรายการเก่าและตัวนับ upstream ของเว็บก่อน (ใช้ ENABLE_TEST_API=1 · TEST_KEY ใน .env)
node gpu-e2e.mjs --reset
ssh -p <port> root@<host> cat hw/results/serving/nginx_access.log > /tmp/nginx_access.c1.log   # อ่านอย่างเดียว
python3 ../../../app/ai/deploy/e2e_report.py --base-url $BASE_URL --access-log /tmp/nginx_access.c1.log
#   → hw/results/deploy/E2E.md (exit 0 = ทุก request_id พบใน log · มีทั้ง 2 กลุ่ม GPU)

# C3 (load) · ระหว่าง `loadgen.py --config c3` กำลังรันบนเครื่องที่เช่า
node gpu-load.mjs

# C4 (failover) · ตกลงเวลา t0 ล่วงหน้า ~2 นาที แล้วเริ่มทั้ง 2 ฝั่งด้วยค่าเดียวกัน
T0=$(date -u -d '+120 sec' +%Y-%m-%dT%H:%M:%SZ); echo $T0
ssh -p <port> root@<host> "cd ~ && nohup python3 \$A/ai/loadgen/failover.py --start-at $T0 > hw/logs/failover.log 2>&1 &"
node gpu-failover.mjs --t0 $T0
```

ผลอยู่ที่ `hw/evidence/gif/gpu-e2e.gif` · `gpu-load.gif` · `gpu-failover.gif` (เปลี่ยนด้วย `--out`) · ซ้อมใช้ `--out <อื่น> --prefix rehearsal-` เพื่อไม่ปนกับหลักฐานจริง
ตัวเลือกอื่น: `--keep-video` เก็บ `.webm` ต้นฉบับ · `--timeout` (e2e) · `--duration` `--lead` `--batch` `--target` (load) · `--from` `--to` `--stop-at` `--drive-from` (failover)

นาฬิกาเครื่องเรากับเครื่องที่เช่าต้องตรงกัน (NTP) ตรวจด้วย `date -u; ssh ... date -u` ต่างกันไม่เกิน 1 วินาที · หลัง failover ตรวจ `stop_offset_s` และ `t0_utc` ใน `failover_timeline.json` ว่า t0 ตรงกับ `--t0`
