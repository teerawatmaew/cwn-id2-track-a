# คู่มือรันวันเช่าเครื่อง · แทร็ก A ข้อ 1 RoadCount (ร่าง · ซ้อมบน CPU แล้ว)

ของวัน T0 ได้ครบแล้ว (15 ธ.ค. 2569): nonce `anrv0jf5b9kf` · ชุดแจก `05_Final_Homework/t0_kit/` ใน repository ของวิชา (`recorder.py` 1.0-rc1 · `hidden_eval_p01_roadcount.zip` 200 ภาพ) · `hw_checker precheck` ยกเลิกแล้ว ใช้รายการ "ตรวจตัวเองก่อนส่ง" แทน
ทุกคำสั่งในหน้านี้ซ้อมด้วย nonce ปลอม `dryrun000000` แล้ว ผลซ้อมอยู่ที่ [dryrun/](dryrun/) · ค่าความเร็วบน CPU ใช้แทนค่าบน GPU ไม่ได้

## 0 · ก่อนเช่า (เครื่องเรา)

| ลำดับ | ทำอะไร | ตรวจว่า |
|---|---|---|
| 0.1 | สร้าง branch `evidence-live` แบบ orphan มีไฟล์ `evidence/live/TAG` = `hw-2a-<nonce6>` แล้ว push 1 ครั้ง | เห็น branch บน GitHub |
| 0.2 | สร้าง fine-grained token `hw-evidence-2a` (7 วัน · repository นี้เท่านั้น · Contents: Read and write) เก็บใน `.env` นอก repo ชื่อ `GH_EVIDENCE_TOKEN` | ไม่อยู่ใน `git status` |
| 0.3 | คัดลอก `t0_kit/recorder.py` และ `t0_kit/hidden_eval/hidden_eval_p01_roadcount.zip` · ตรวจ `sha256sum` กับ `t0_kit/SHA256SUMS.txt` | recorder `954d3c36…f4d3a` · zip `1904c4ee…e444c` (ตรวจบนเครื่องเราแล้ว 15 ธ.ค. ตรงทั้งคู่ · zip มี 200 ภาพ `<id>.jpg` + `manifest.csv` sha ตรง 200/200) |
| 0.4 | ล็อกอิน Vast.ai ด้วยตัวเองใน Playwright แล้วเก็บ storage state นอก repo (ใช้กับช่อง 1 ของ dashboard และวิดีโอย้อนตรวจ) | ไม่อยู่ใน repo |
| 0.5 | ตั้ง `.env` ของเว็บ: `STUDENT_TAG=hw-2a-<nonce6>` · `AI_API_KEY=<ค่าลับใหม่>` | เว็บแสดงป้ายใหม่ใน `build-stamp` |
| 0.6 | เลือกเครื่อง: 1 เครื่อง GPU รุ่นเดียวกัน 2 ใบ VRAM ≥ 24 GB · เปิดพอร์ต 8080 · label = `hw-2a-anrv0j` · image `pytorch/pytorch:<รุ่น>-cuda12.x-cudnn9-runtime` (ไม่ใช้ `vastai/pytorch` เพราะ CUDA Error 804 บน GeForce) · ราคา `dph_total` ยังไม่รวมค่า disk | ต้องให้ผู้ใช้อนุมัติก่อนเช่า |

## 1 · เปิดเครื่องและ recorder (`setup` · ~15 นาที)

```bash
# เก็บ vast_instance_start.json (ลบ extra_env · jupyter_token · onstart · ssh_key ก่อน)
export GH_EVIDENCE_TOKEN=github_pat_...      # พิมพ์ใน shell เท่านั้น
git clone --branch evidence-live --single-branch \
  https://x-access-token:${GH_EVIDENCE_TOKEN}@github.com/teerawatmaew/cwn-id2-track-a.git ~/evidence
mkdir -p ~/hw/results && echo setup > ~/hw/PHASE
nohup python3 recorder.py --nonce "$NONCE" --examinee 2a \
  --repo ~/evidence --watch ~/hw/results --phase-file ~/hw/PHASE > ~/recorder.log 2>&1 &
echo $! > ~/recorder.pid; sleep 5; head -1 ~/recorder.log   # ถ้าขึ้น instance_id=None ให้ kill แล้วเปิดใหม่พร้อม --instance-id <id>
cp vast_instance_start.json ~/evidence/evidence/live/

git clone https://github.com/teerawatmaew/cwn-id2-track-a.git ~/repo   # หรือ scp โฟลเดอร์ hw/app
export A=~/repo/hw/app NONCE=anrv0jf5b9kf STUDENT_TAG=hw-2a-${NONCE:0:6} AI_API_KEY=<ค่าเดียวกับ .env ของเว็บ>
echo $NONCE > ~/hw/nonce.txt; mkdir -p ~/hw/work ~/hw/logs
apt-get update && apt-get install -y nginx libgl1 libglib2.0-0     # NGINX 1.18 ขึ้นไปใช้ได้ (แก้ 15 ธ.ค.) · libgl1 กัน import cv2 ล้ม
python3 -c "import torch;print(torch.cuda.is_available(), torch.cuda.device_count())"   # ต้องได้ True 2 ก่อนเข้าช่วง train
pip install -r $A/ai/train/requirements.txt -r $A/ai/serve/requirements.txt
python $A/ai/train/eval_val.py --selftest            # ต้องได้ 50.0 / 7.5 / 0.0 / 9.1
python $A/ai/train/prepare_data.py | tail -3          # train 2634 · val 458 · ไม่ดาวน์โหลด split test
# scp hidden_eval_p01_roadcount.zip ขึ้นเครื่อง แล้วแตกที่ ~/hw/ → ~/hw/hidden_eval/ (ภาพ <id>.jpg 200 ไฟล์ + manifest.csv · นอก results/)
cd ~/hw && sha256sum hidden_eval_p01_roadcount.zip && unzip -q hidden_eval_p01_roadcount.zip && ls hidden_eval | wc -l   # 1904c4ee… · 201
mkdir -p ~/hw/results/quality && cp ~/hw/hidden_eval/manifest.csv ~/hw/results/quality/   # commit เฉพาะ manifest.csv ไม่ commit ภาพ
nohup python $A/dashboard/server.py > ~/hw/logs/dashboard.log 2>&1 &
```

ไฟล์ที่ได้: `results/train/split.json` · `class-map.json` · `DATA-CARD.md`

เครื่องเรา: `ssh -L 8765:127.0.0.1:8765 ...` แล้วเปิดตัวจับภาพ

```bash
node hw/app/dashboard/capture.js --phase train --out frames --vast-state <storage state นอก repo> \
  --upload-cmd 'scp -P <port> {file} root@<host>:~/evidence/evidence/live/timelapse/frames/'
```

ดูภาพแรกด้วยตาว่าเบลออีเมล ยอดเงิน และ API key แล้ว (ทดสอบกับหน้า Vast.ai จริงแล้ว 15 ธ.ค.: ยอดเครดิตเบลอ ไม่มีอีเมลในภาพ · [ภาพทดสอบ](../C-prep/capture-test/dashboard-with-vast-blurred.jpg))

## 2 · เทรน (`train` · ≤ 60 นาที · สคริปต์หยุดเองราว 52 นาที ตัดแข็งที่ 56)

```bash
echo train > ~/hw/PHASE
cd ~/hw/work && python $A/ai/train/train.py train 2>&1 | tee ~/hw/logs/train-stdout.log
```

ไฟล์ที่ได้: `train-log.csv` · `val-log.csv` · `train-config.json` · `curves.png` · `model-card.json` · `weights/best.pt`

## 3 · วัด validation (`eval` · ~3 นาที · ตัวจับภาพเปลี่ยนเป็น `--phase eval`)

```bash
echo eval > ~/hw/PHASE
python $A/ai/train/eval_val.py        # เลือก conf_threshold บน validation แล้วเขียนลง train-config.json
```

ไฟล์ที่ได้: `train/val_predictions.jsonl` · `val-metrics.json`

## 4 · เปิดระบบและต่อเว็บ (`serve` · C1)

```bash
echo serve > ~/hw/PHASE
bash $A/ai/serve/cluster.sh up c3      # 4 process ต่อ GPU · 8101-8104 / 8201-8204 · NGINX :8080
```

เครื่องเรา: `.env` ของเว็บ `AI_MODE=gpu` · `AI_BASE_URL=http://<ip>:<พอร์ตที่ Vast map ให้ 8080>` · `AI_API_KEY` ค่าเดียวกัน · `VAST_INSTANCE_ID=<id>` · `GIT_COMMIT=$(git rev-parse --short HEAD)` → `docker compose up -d` → ส่ง 10 รายการแรกของ `ORDER` ผ่านเว็บ → อัด `evidence/gif/gpu-e2e.gif` (เห็น `build-stamp` และ `/telemetry` upstream 2 กลุ่ม `up`) → เขียน `results/deploy/E2E.md`

สคริปต์ (ซ้อมบน CPU แล้ว · วิธีใช้เต็มใน [hw/test/e2e/gpu-scenes/README.md](../../../test/e2e/gpu-scenes/README.md)): ขั้นส่ง 10 รายการกับขั้นอัด GIF เป็นคำสั่งเดียวกัน

```bash
cd hw/test/e2e/gpu-scenes
export BASE_URL=http://localhost:3430 HIDDEN_EVAL=<โฟลเดอร์ hidden_eval ที่แตกบนเครื่องเรา> NONCE=anrv0jf5b9kf
node gpu-e2e.mjs --reset                       # → evidence/gif/gpu-e2e.gif + results/deploy/c1-items.json
ssh -p <port> root@<host> cat hw/results/serving/nginx_access.log > /tmp/nginx_access.c1.log
python3 ../../../app/ai/deploy/e2e_report.py --base-url $BASE_URL --access-log /tmp/nginx_access.c1.log   # → results/deploy/E2E.md · exit 0 = ผ่าน
```

## 5 · วัดชุดวัดผลลับ (`eval` · ~3 นาที)

```bash
echo eval > ~/hw/PHASE
python $A/ai/eval/eval_hidden.py --model baseline && python $A/ai/eval/eval_hidden.py --model trained
```

ไฟล์ที่ได้: `results/quality/baseline_predictions.jsonl` · `predictions.jsonl` · `manifest.csv`

## 6 · วัดความจุ 3 แบบ (`load` · ~30-40 นาที)

```bash
echo load > ~/hw/PHASE
C=$A/ai/serve/cluster.sh; L=$A/ai/loadgen
bash $C up c1 && python $L/loadgen.py --config c1
bash $C up c2 && python $L/loadgen.py --config c2
bash $C up c3 && python $L/loadgen.py --config c3     # ระหว่างนี้ส่งงานผ่านเว็บแล้วอัด gpu-load.gif
python $L/summarize.py
```

ไฟล์ที่ได้: `results/serving/loadgen_raw.jsonl` · `nginx_access.log` · `nginx_error.log` · `nginx_c1.conf` · `nginx_c2.conf` · `nginx.conf` · `summary.json`

`/telemetry` นับเฉพาะงานที่ผ่านเว็บ ไม่นับ loadgen จึงต้องส่งงานผ่านเว็บระหว่างอัด `gpu-load.gif` · สคริปต์ส่งงานผ่านเว็บให้เอง: ระหว่าง `loadgen.py --config c3` รันอยู่ ที่เครื่องเรา `node gpu-load.mjs` (อัด 18 วินาที · ตรวจว่าตัวนับ 2 กลุ่มเพิ่ม)

## 7 · Failover (`failover` · ~3 นาที)

```bash
echo failover > ~/hw/PHASE
# เครื่องเรา: ตกลง t0 ล่วงหน้า ~2 นาที (ตรวจนาฬิกา 2 เครื่องต่างกัน ≤ 1 วินาที)
T0=$(date -u -d '+120 sec' +%Y-%m-%dT%H:%M:%SZ); echo $T0
# เครื่องที่เช่า: failover.py รอถึง T0 แล้วเริ่ม
python $L/failover.py --start-at $T0 && python $L/summarize.py     # หยุด 82xx ทั้งหมดวินาทีที่ 30 · เปิดกลับหลัง 90 วินาที
# เครื่องเรา (พร้อมกัน): อัด /telemetry t0+25 → t0+45 และส่งงานผ่านเว็บตั้งแต่ t0+10
cd hw/test/e2e/gpu-scenes && node gpu-failover.mjs --t0 $T0
```

ไฟล์ที่ได้: `failover_timeline.json` และ `summary.json` ส่วน failover · `evidence/gif/gpu-failover.gif` (ตรวจ `t0_utc` ใน timeline ตรงกับ `$T0`)

## 8 · ก่อนปิดเครื่อง

- เขียน `results/train/COMPARE.md` และ `results/serving/SERVING.md` **บนเครื่องที่เช่า** ให้ sha256 อยู่ใน heartbeat
- รวม timelapse เป็น `train.mp4` / `eval.mp4` (คำสั่ง ffmpeg ในสเปกขั้นที่ 4) วางที่ `~/evidence/evidence/live/timelapse/`
- `bash $C down`
- `loadgen_raw.jsonl` · `nginx_access.log` · `nginx_error.log` ที่เกิน 50 MB ให้ `gzip -k` ก่อน commit (sha256 ใน heartbeat ยังเป็นของไฟล์ดิบ)
- `COMPARE.md` ระบุ `id` ของชุดวัดผลลับที่ดูด้วยตาแล้วโมเดลตอบผิด ไม่เกิน 10 และอย่างน้อย 3 (เกณฑ์ M4b ใหม่: ≥ 80% ต้องผิดจริง ให้เลือกเฉพาะที่มั่นใจ)

## 9 · ปิดงาน (`teardown`) ตามสเปกขั้นที่ 7

`echo teardown > ~/hw/PHASE` → `vast_instance_end.json` → คัดลอก `~/hw/results/` กลับโดยไม่แก้ → ปิด recorder ด้วย `kill <pid>` (ห้าม `kill -9`) แล้วรอ `~/recorder.log` ขึ้น `exit on signal ... final_push=ok` → ลบเครื่อง → `instances_empty.txt` → วิดีโอย้อนตรวจภายใน 60 นาที → บิล CSV หลัง 1-24 ชั่วโมง → push ไฟล์ปิดงาน → ลบ token → `results/cost.md` → tag `hw-final` + Release `best.pt`

## ความเสี่ยงที่ยังทดสอบไม่ได้

- เส้นทาง CUDA: เทรน 1 GPU (AMP · batch 32) และ process 4 ตัว × 2 โมเดลต่อ GPU ยังไม่เคยรันจริง
- ตัวเลข p95 และความจุบน GPU · loadgen ที่ 256 ผู้ใช้อาจเป็นคอขวดเอง
- พอร์ตที่ Vast map ให้ 8080 · หน้า Vast ตอนมีเครื่องรันอยู่ (ทดสอบแล้วเฉพาะตอนไม่มีเครื่อง)
